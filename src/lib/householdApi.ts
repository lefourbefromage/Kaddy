import { auth } from "./firebase";
import type { AdminStats } from "./adminTypes";
import type {
  CreatedHousehold,
  FoyerErrorCode,
  HouseholdPreview,
  Invite,
  JoinedHousehold,
} from "./foyerTypes";

// Client of the household route handlers (src/app/api/foyers, docs/data-model.md).

export type Result<T> = { ok: true; data: T } | { ok: false; error: FoyerErrorCode };

async function call<T>(method: "GET" | "POST" | "DELETE", path: string, body?: object): Promise<Result<T>> {
  const user = auth.currentUser;
  if (!user) return { ok: false, error: "unauthenticated" };
  try {
    const token = await user.getIdToken();
    const res = await fetch(path, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: (json.error as FoyerErrorCode) ?? "unknown" };
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, error: navigator.onLine ? "unknown" : "network" };
  }
}

/**
 * Picks up the new `households` claim after a membership change: the provider's
 * onIdTokenChanged listener then moves the app to the household (or out of it).
 */
export async function refreshMembership() {
  await auth.currentUser?.getIdToken(true).catch(() => {});
}

export const createHousehold = (name: string, shareRecipes = false) =>
  call<CreatedHousehold>("POST", "/api/foyers", { name, shareRecipes });

export const previewCode = (code: string) =>
  call<HouseholdPreview>("GET", `/api/foyers/code/${encodeURIComponent(code)}`);

export const joinHousehold = (code: string) => call<JoinedHousehold>("POST", "/api/foyers/rejoindre", { code });

export const renewCode = (householdId: string) =>
  call<Invite>("POST", `/api/foyers/${encodeURIComponent(householdId)}/code`);

export const removeMember = (householdId: string, uid: string) =>
  call<{ ok: true }>("DELETE", `/api/foyers/${encodeURIComponent(householdId)}/membres/${encodeURIComponent(uid)}`);

/** The admin dashboard's numbers (refused without the `admin` claim). */
export const fetchAdminStats = () => call<AdminStats>("GET", "/api/admin/stats");

/** Counts the account among today's active ones (src/lib/useDailyVisit.ts). */
export const sendVisit = () => call<{ ok: true }>("POST", "/api/visites");

/** The invitation link: opens Kaddy with the code filled in (/rejoindre sends each case to the right screen). */
export const inviteLink = (code: string) => `${window.location.origin}/rejoindre?code=${code}`;
