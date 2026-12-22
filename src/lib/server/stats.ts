import { FieldPath, type Timestamp } from "firebase-admin/firestore";
import type { UserRecord } from "firebase-admin/auth";
import type { AdminStats, DayCount, HouseholdStats, WeekCount } from "@/lib/adminTypes";
import { adminAuth, adminDb } from "./admin";
import { DAY_MS, parisDay, shiftDays } from "./days";
import { isTestHousehold } from "./testHouseholds";

// The numbers of the admin dashboard, counted on each request from what Kaddy already stores, plus
// the daily totals of src/lib/server/visits.ts. One Firestore read per household, recipe, week and day.

const WEEKS = 12;
const RECENT_WEEKS = 4;
const DAYS = 30;

/** Monday of the week holding a calendar day ("2026-12-22" → "2026-12-21"). */
const mondayOfDay = (day: string) => shiftDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
/** Monday of the week holding an instant, in France. */
const mondayOfInstant = (ms: number) => mondayOfDay(parisDay(ms));

/** Monday of an ISO week id: "2026-W52" → "2026-12-21". */
function mondayOfWeekId(weekId: string) {
  const [year, week] = weekId.split("-W").map(Number);
  return shiftDays(mondayOfDay(`${year}-01-04`), (week - 1) * 7);
}

/** Meals holding at least one dish (or an old leftover slot, see normalizeSlot in src/lib/weeks.ts). */
function plannedMeals(slots: unknown): number {
  type Stored = { kind?: string; dishes?: unknown[] } | null;
  return Object.values((slots ?? {}) as Record<string, Record<string, Stored> | null>)
    .flatMap((day) => Object.values(day ?? {}))
    .filter((slot) => slot?.kind === "leftover" || !!slot?.dishes?.length).length;
}

async function allUsers(): Promise<UserRecord[]> {
  const users: UserRecord[] = [];
  let page: string | undefined;
  do {
    const res = await adminAuth().listUsers(1000, page);
    users.push(...res.users);
    page = res.pageToken;
  } while (page);
  return users;
}

/** Last time the account had Kaddy open: its token renews every hour while it does. 0 = never. */
const seenAt = ({ metadata }: UserRecord) =>
  Math.max(Date.parse(metadata.lastRefreshTime ?? "") || 0, Date.parse(metadata.lastSignInTime) || 0);

const householdIdsOf = (user: UserRecord): string[] =>
  Array.isArray(user.customClaims?.households) ? user.customClaims.households : [];

export async function adminStats(): Promise<AdminStats> {
  const db = adminDb();
  const now = Date.now();
  const firstDay = shiftDays(parisDay(now), 1 - DAYS);
  // select(): never the photos, the steps or the ingredients.
  const [everyone, allHouseholds, allRecipes, allWeeks, visits] = await Promise.all([
    allUsers(),
    db.collection("households").select("name", "memberCount", "createdAt").get(),
    db.collectionGroup("recipes").select("createdAt").get(),
    db.collectionGroup("weeks").select("slots").get(),
    db.collection("dailyVisits").where(FieldPath.documentId(), ">=", firstDay).orderBy(FieldPath.documentId()).get(),
  ]);

  // The test households, their content and their accounts do not count.
  const users = everyone.filter((u) => !householdIdsOf(u).some(isTestHousehold));
  const households = allHouseholds.docs.filter((d) => !isTestHousehold(d.id));
  const recipes = allRecipes.docs.filter((d) => !isTestHousehold(d.ref.parent.parent?.id));
  const weekDocs = allWeeks.docs.filter((d) => !isTestHousehold(d.ref.parent.parent?.id));

  // No total on a day nobody came: 0 once the counting has started, unknown before.
  const accountsOn = new Map(visits.docs.map((d) => [d.id, d.get("accounts") as number]));
  const countedFrom = visits.docs[0]?.id;
  const days: DayCount[] = Array.from({ length: DAYS }, (_, i) => {
    const day = shiftDays(firstDay, i);
    return { day, accounts: countedFrom && day >= countedFrom ? (accountsOn.get(day) ?? 0) : null };
  });

  const thisMonday = mondayOfInstant(now);
  const weeks: WeekCount[] = Array.from({ length: WEEKS }, (_, i) => ({
    monday: shiftDays(thisMonday, (i - WEEKS + 1) * 7),
    signUps: 0,
    recipes: 0,
    meals: 0,
  }));
  const byMonday = new Map(weeks.map((w) => [w.monday, w]));
  const recentFrom = shiftDays(thisMonday, -(RECENT_WEEKS - 1) * 7);

  const perHousehold = new Map<string, HouseholdStats>(
    households.map((d) => [
      d.id,
      { id: d.id, name: d.get("name") ?? "", members: d.get("memberCount") ?? 0, recipes: 0, recentMeals: 0, lastSeen: null },
    ]),
  );

  for (const user of users) {
    const week = byMonday.get(mondayOfInstant(Date.parse(user.metadata.creationTime)));
    if (week) week.signUps++;
    const seen = seenAt(user);
    for (const hid of householdIdsOf(user)) {
      const household = perHousehold.get(hid);
      if (household && seen > Date.parse(household.lastSeen ?? "1970-01-01")) household.lastSeen = new Date(seen).toISOString();
    }
  }

  for (const doc of recipes) {
    const household = perHousehold.get(doc.ref.parent.parent?.id ?? "");
    if (household) household.recipes++;
    const createdAt = doc.get("createdAt") as Timestamp | null | undefined;
    const week = createdAt && byMonday.get(mondayOfInstant(createdAt.toMillis()));
    if (week) week.recipes++;
  }

  for (const doc of weekDocs) {
    const monday = mondayOfWeekId(doc.id);
    const meals = plannedMeals(doc.get("slots"));
    const week = byMonday.get(monday);
    if (week) week.meals += meals;
    const household = perHousehold.get(doc.ref.parent.parent?.id ?? "");
    if (household && monday >= recentFrom && monday <= thisMonday) household.recentMeals += meals;
  }

  const activeWithin = (days: number) => users.filter((u) => seenAt(u) > now - days * DAY_MS).length;
  const newHousehold = (createdAt: Timestamp | undefined) => !!createdAt && createdAt.toMillis() > now - 7 * DAY_MS;

  return {
    at: new Date(now).toISOString(),
    accounts: {
      total: users.length,
      withoutHousehold: users.filter((u) => householdIdsOf(u).length === 0).length,
      active7: activeWithin(7),
      active30: activeWithin(30),
    },
    households: { total: households.length, new7: households.filter((d) => newHousehold(d.get("createdAt"))).length },
    recipes: { total: recipes.length },
    days,
    weeks,
    perHousehold: [...perHousehold.values()].sort((a, b) => (b.lastSeen ?? "").localeCompare(a.lastSeen ?? "")),
  };
}
