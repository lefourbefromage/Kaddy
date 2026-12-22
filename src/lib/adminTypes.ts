// Shapes shared by GET /api/admin/stats and the dashboard (src/app/(app)/admin). Types only.
// Totals and household names, never an e-mail or a first name (docs/data-model.md, « Admin dashboard »).

export type WeekCount = {
  /** Monday of the week, "2026-12-21" (Europe/Paris). */
  monday: string;
  signUps: number;
  recipes: number;
  meals: number;
};

export type DayCount = {
  /** "2026-12-22" (Europe/Paris). */
  day: string;
  /** Accounts that opened Kaddy that day; null before the counting started. */
  accounts: number | null;
};

export type HouseholdStats = {
  id: string;
  name: string;
  members: number;
  recipes: number;
  /** Meals planned over the last 4 weeks, the current one included. */
  recentMeals: number;
  /** Last time one of its members had Kaddy open (ISO), to the hour. */
  lastSeen: string | null;
};

export type AdminStats = {
  at: string; // ISO
  accounts: { total: number; withoutHousehold: number; active7: number; active30: number };
  households: { total: number; new7: number };
  recipes: { total: number };
  /** The last 30 days, oldest first; the last one is today. */
  days: DayCount[];
  /** Oldest first; the last one is the current week. */
  weeks: WeekCount[];
  /** Most recently seen first. */
  perHousehold: HouseholdStats[];
};
