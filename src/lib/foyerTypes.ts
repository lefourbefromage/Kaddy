// Shapes shared by the household route handlers (src/app/api/foyers) and their client
// (src/lib/householdApi.ts). Types only: safe to import on both sides.

export type FoyerErrorCode =
  | "unauthenticated" // no or bad ID token
  | "alreadyInHousehold" // one household per account, for now
  | "badName"
  | "badCode" // unknown or expired: one answer for both
  | "tooMany" // 10 failed codes in an hour
  | "notMember"
  | "notOwner"
  | "notAdmin" // GET /api/admin/stats without the `admin` claim
  | "network"
  | "unknown";

/** Refusals of the e-mail route handlers (src/app/api/emails). */
export type EmailErrorCode = "unauthenticated" | "invalidEmail" | "tooMany" | "unknown";

export type Invite = { code: string; expiresAt: string /* ISO */ };

/** POST /api/foyers */
export type CreatedHousehold = { householdId: string; name: string; invite: Invite };

/** GET /api/foyers/code/{code}: what « Foyer trouvé » shows before joining. */
export type HouseholdPreview = { name: string; memberCount: number; firstNames: string[] };

/** POST /api/foyers/rejoindre */
export type JoinedHousehold = { householdId: string; name: string };
