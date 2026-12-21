import { randomInt } from "node:crypto";
import { FieldValue, Timestamp, type Transaction } from "firebase-admin/firestore";
import aisleList from "../../../data/aisles.json";
import { CODE_ALPHABET, CODE_LENGTH, isCodeShape, normalizeCode } from "@/lib/householdCode";
import type { CreatedHousehold, HouseholdPreview, Invite, JoinedHousehold } from "@/lib/foyerTypes";
import { adminAuth, adminDb } from "./admin";
import { ApiError } from "./api";

// Household operations behind src/app/api/foyers (docs/data-model.md, « Route handlers »).
// Membership is written here only: members, inviteCodes, users.householdIds and the claim.

const CODE_DAYS = 7;
const NAME_MAX = 40;
const DEFAULT_SERVINGS = 4;
const FAILED_CODES_MAX = 10;
const FAILED_CODES_WINDOW_MS = 60 * 60 * 1000;
const DEFAULT_AISLES = (aisleList as { id: string }[]).map((a) => a.id);

const db = () => adminDb();
const userRef = (uid: string) => db().doc(`users/${uid}`);
const householdRef = (hid: string) => db().doc(`households/${hid}`);
const memberRef = (hid: string, uid: string) => db().doc(`households/${hid}/members/${uid}`);
const codeRef = (code: string) => db().doc(`inviteCodes/${code}`);
const limitsRef = (uid: string) => db().doc(`users/${uid}/private/limits`);

type Member = { displayName: string; role: "owner" | "member"; joinedAt: Timestamp };

function drawCode() {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

/** A fresh invitation code, written in the transaction; drawn again on the (rare) collision. */
async function newInvite(tx: Transaction, hid: string, uid: string): Promise<{ code: string; expiresAt: Timestamp }> {
  for (let i = 0; i < 5; i++) {
    const code = drawCode();
    if ((await tx.get(codeRef(code))).exists) continue;
    const expiresAt = Timestamp.fromMillis(Date.now() + CODE_DAYS * 24 * 60 * 60 * 1000);
    tx.set(codeRef(code), { householdId: hid, createdBy: uid, expiresAt });
    return { code, expiresAt };
  }
  throw new Error("no free invitation code");
}

const inviteOut = (i: { code: string; expiresAt: Timestamp }): Invite => ({
  code: i.code,
  expiresAt: i.expiresAt.toDate().toISOString(),
});

/** Sets the `households` claim from the list, keeping the other claims. */
async function setHouseholdsClaim(uid: string, households: string[]) {
  const auth = adminAuth();
  const claims: Record<string, unknown> = { ...((await auth.getUser(uid)).customClaims ?? {}), households };
  await auth.setCustomUserClaims(uid, claims);
}

/** The caller's first name, from the Auth profile (set at sign-up). */
async function firstNameOf(uid: string) {
  const user = await adminAuth().getUser(uid);
  return { displayName: (user.displayName ?? "").trim() || "Membre", email: user.email ?? "" };
}

function refuseSecondHousehold(current: string[]) {
  if (current.length > 0) throw new ApiError(409, "alreadyInHousehold");
}

export async function createHousehold(
  uid: string,
  current: string[],
  rawName: unknown,
  shareRecipes = false,
): Promise<CreatedHousehold> {
  refuseSecondHousehold(current);
  const name = typeof rawName === "string" ? rawName.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > NAME_MAX) throw new ApiError(400, "badName");
  const { displayName, email } = await firstNameOf(uid);
  const hid = db().collection("households").doc().id;

  const invite = await db().runTransaction(async (tx) => {
    const user = await tx.get(userRef(uid));
    refuseSecondHousehold((user.get("householdIds") as string[] | undefined) ?? []);
    const invite = await newInvite(tx, hid, uid);
    const now = FieldValue.serverTimestamp();
    tx.create(householdRef(hid), {
      name,
      createdBy: uid,
      memberCount: 1,
      invite,
      aisleOrder: DEFAULT_AISLES,
      defaultServings: DEFAULT_SERVINGS,
      createdAt: now,
      updatedAt: now,
    });
    tx.set(memberRef(hid, uid), { displayName, role: "owner", joinedAt: now });
    // « Partager des recettes avec les autres foyers », checked on the creation form (src/lib/sharing.ts)
    if (shareRecipes) tx.set(db().collection("sharedCatalogs").doc(hid), { sharedAt: now, enabled: true, recipeIds: [] });
    tx.set(
      userRef(uid),
      { displayName, email, householdIds: [hid], activeHouseholdId: hid, updatedAt: now, ...(user.exists ? {} : { createdAt: now }) },
      { merge: true },
    );
    return invite;
  });

  await setHouseholdsClaim(uid, [hid]);
  return { householdId: hid, name, invite: inviteOut(invite) };
}

/** Refuses when the account already failed 10 codes within the hour. */
async function checkAttempts(uid: string) {
  const snap = await limitsRef(uid).get();
  const { count = 0, windowStart } = (snap.data() ?? {}) as { count?: number; windowStart?: Timestamp };
  const open = windowStart && Date.now() - windowStart.toMillis() < FAILED_CODES_WINDOW_MS;
  if (open && count >= FAILED_CODES_MAX) throw new ApiError(429, "tooMany");
}

async function countFailure(uid: string) {
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(limitsRef(uid));
    const { count = 0, windowStart } = (snap.data() ?? {}) as { count?: number; windowStart?: Timestamp };
    const open = windowStart && Date.now() - windowStart.toMillis() < FAILED_CODES_WINDOW_MS;
    tx.set(limitsRef(uid), open ? { count: count + 1, windowStart } : { count: 1, windowStart: Timestamp.now() });
  });
}

/** The household a code opens, or a counted failure (unknown and expired give the same answer). */
async function householdOfCode(uid: string, raw: unknown): Promise<string> {
  await checkAttempts(uid);
  const code = typeof raw === "string" ? normalizeCode(raw) : "";
  const snap = isCodeShape(code) ? await codeRef(code).get() : null;
  const expiresAt = snap?.get("expiresAt") as Timestamp | undefined;
  if (!snap?.exists || !expiresAt || expiresAt.toMillis() < Date.now()) {
    await countFailure(uid);
    throw new ApiError(404, "badCode");
  }
  return snap.get("householdId") as string;
}

export async function previewCode(uid: string, raw: unknown): Promise<HouseholdPreview> {
  const hid = await householdOfCode(uid, raw);
  const [household, members] = await Promise.all([
    householdRef(hid).get(),
    householdRef(hid).collection("members").orderBy("joinedAt").get(),
  ]);
  if (!household.exists) throw new ApiError(404, "badCode");
  return {
    name: household.get("name") as string,
    memberCount: members.size,
    firstNames: members.docs.map((d) => (d.data() as Member).displayName),
  };
}

export async function joinHousehold(uid: string, current: string[], raw: unknown): Promise<JoinedHousehold> {
  refuseSecondHousehold(current);
  const hid = await householdOfCode(uid, raw);
  const { displayName, email } = await firstNameOf(uid);

  const name = await db().runTransaction(async (tx) => {
    const [user, household, member] = await Promise.all([
      tx.get(userRef(uid)),
      tx.get(householdRef(hid)),
      tx.get(memberRef(hid, uid)),
    ]);
    refuseSecondHousehold((user.get("householdIds") as string[] | undefined) ?? []);
    if (!household.exists) throw new ApiError(404, "badCode");
    const now = FieldValue.serverTimestamp();
    if (!member.exists) {
      tx.set(memberRef(hid, uid), { displayName, role: "member", joinedAt: now });
      tx.update(householdRef(hid), { memberCount: FieldValue.increment(1), updatedAt: now });
    }
    tx.set(
      userRef(uid),
      { displayName, email, householdIds: [hid], activeHouseholdId: hid, updatedAt: now, ...(user.exists ? {} : { createdAt: now }) },
      { merge: true },
    );
    return household.get("name") as string;
  });

  await setHouseholdsClaim(uid, [hid]);
  return { householdId: hid, name };
}

function requireMember(current: string[], hid: string) {
  if (!current.includes(hid)) throw new ApiError(403, "notMember");
}

/** A new code for the household; the old one stops working at once. */
export async function renewCode(uid: string, current: string[], hid: string): Promise<Invite> {
  requireMember(current, hid);
  const invite = await db().runTransaction(async (tx) => {
    const household = await tx.get(householdRef(hid));
    if (!household.exists) throw new ApiError(403, "notMember");
    const old = household.get("invite.code") as string | undefined;
    const invite = await newInvite(tx, hid, uid);
    if (old) tx.delete(codeRef(old));
    tx.update(householdRef(hid), { invite, updatedAt: FieldValue.serverTimestamp() });
    return invite;
  });
  return inviteOut(invite);
}

/**
 * Leaves the household (target = caller) or removes another member (owner only).
 * The oldest member becomes owner when the owner leaves; the last member leaving deletes the household.
 */
export async function removeMember(uid: string, current: string[], hid: string, target: string) {
  requireMember(current, hid);
  const self = target === uid;

  const outcome = await db().runTransaction(async (tx) => {
    const members = await tx.get(householdRef(hid).collection("members").orderBy("joinedAt"));
    const household = await tx.get(householdRef(hid));
    const byId = new Map(members.docs.map((d) => [d.id, d.data() as Member]));
    if (!self && byId.get(uid)?.role !== "owner") throw new ApiError(403, "notOwner");
    // Not in members: unknown target.
    const leaving = byId.get(target);
    if (!leaving) throw new ApiError(403, "notMember");

    const rest = members.docs.filter((d) => d.id !== target);
    const now = FieldValue.serverTimestamp();
    tx.set(userRef(target), { householdIds: [], activeHouseholdId: null, updatedAt: now }, { merge: true });
    if (rest.length === 0) return { last: true, inviteCode: household.get("invite.code") as string | undefined };

    tx.delete(memberRef(hid, target));
    if (leaving.role === "owner" && !rest.some((d) => (d.data() as Member).role === "owner")) {
      tx.update(rest[0].ref, { role: "owner" });
    }
    tx.update(householdRef(hid), { memberCount: rest.length, updatedAt: now });
    return { last: false, inviteCode: undefined };
  });

  if (outcome.last) {
    if (outcome.inviteCode) await codeRef(outcome.inviteCode).delete();
    await db().recursiveDelete(householdRef(hid));
    await db().doc(`sharedCatalogs/${hid}`).delete(); // its recipes are gone: stop listing it
  }
  await setHouseholdsClaim(target, []);
  // A removed member loses access now, not when their hour-long token runs out.
  if (!self) await adminAuth().revokeRefreshTokens(target);
}
