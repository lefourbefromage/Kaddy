"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onIdTokenChanged, type User } from "firebase/auth";
import { doc, onSnapshot, type Timestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useDailyVisit } from "@/lib/useDailyVisit";

export type Household = {
  name: string;
  slug?: string;
  aisleOrder: string[];
  defaultServings?: number;
  /** « Allergies et intolérances »: ids of src/lib/allergens.ts, and the household's own words */
  allergens?: string[];
  customAllergens?: string[];
  /** The member who created the household (the owner). */
  createdBy?: string;
  memberCount?: number;
  invite?: { code: string; expiresAt: Timestamp };
};

/** The signed-in person (their Auth account, not a Firestore document). */
export type Account = {
  uid: string;
  firstName: string;
  email: string;
  emailVerified: boolean;
  /** The `admin` claim: shows the link to /admin (the server checks it again). */
  isAdmin: boolean;
};

type HouseholdState =
  | { status: "loading" }
  | { status: "signedOut" }
  /** Signed in, but in no household yet: /bienvenue (create or join one). */
  | { status: "noHousehold"; account: Account }
  | { status: "signedIn"; account: Account; householdId: string; household: Household | null };

const HouseholdContext = createContext<HouseholdState>({ status: "loading" });

// The household of the signed-in Auth user, for an offline start (storage may be unavailable).
const storageKey = (uid: string) => `kaddy.household.${uid}`;
function remember(uid: string, hid: string | null) {
  try {
    if (hid) localStorage.setItem(storageKey(uid), hid);
    else localStorage.removeItem(storageKey(uid));
  } catch {}
}
function recall(uid: string) {
  try {
    return localStorage.getItem(storageKey(uid));
  } catch {
    return null;
  }
}

const accountOf = (user: User, isAdmin: boolean): Account => ({
  uid: user.uid,
  firstName: user.displayName ?? "",
  email: user.email ?? "",
  emailVerified: user.emailVerified,
  isAdmin,
});

/**
 * The household the app shows, from the token's `households` claim, set by the route handlers
 * (docs/data-model.md). One household per account for now: the first one.
 */
function householdFromClaims(claims: Record<string, unknown>): string | null {
  const list = claims.households;
  return Array.isArray(list) && typeof list[0] === "string" ? list[0] : null;
}

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HouseholdState>({ status: "loading" });
  const householdId = state.status === "signedIn" ? state.householdId : null;

  useDailyVisit("account" in state ? state.account.uid : null);

  // Who is signed in, and in which household.
  useEffect(
    () =>
      onIdTokenChanged(auth, async (user) => {
        if (!user) {
          setState({ status: "signedOut" });
          return;
        }
        let hid: string | null;
        let isAdmin = false;
        try {
          const { claims } = await user.getIdTokenResult();
          hid = householdFromClaims(claims);
          isAdmin = claims.admin === true;
          remember(user.uid, hid);
        } catch {
          // Offline with an expired token (it lasts an hour): keep the last known household,
          // Firestore serves its cache meanwhile.
          hid = recall(user.uid);
        }
        const account = accountOf(user, isAdmin);
        if (!hid) {
          setState({ status: "noHousehold", account });
          return;
        }
        setState((s) =>
          s.status === "signedIn" && s.householdId === hid
            ? { ...s, account }
            : { status: "signedIn", account, householdId: hid, household: null },
        );
      }),
    [],
  );

  // The household document (name, aisle order), kept in sync.
  useEffect(() => {
    if (!householdId) return;
    return onSnapshot(
      doc(db, "households", householdId),
      (snap) => {
        const household = snap.exists() ? (snap.data() as Household) : null;
        setState((s) =>
          s.status === "signedIn" && s.householdId === householdId ? { ...s, household } : s,
        );
      },
      // Signing out revokes access before this listener is torn down: nothing to report.
      () => {},
    );
  }, [householdId]);

  return <HouseholdContext.Provider value={state}>{children}</HouseholdContext.Provider>;
}

export const useHousehold = () => useContext(HouseholdContext);

/** The signed-in household's id, for screens rendered inside RequireHousehold. */
export function useHouseholdId() {
  const state = useContext(HouseholdContext);
  if (state.status !== "signedIn") throw new Error("useHouseholdId outside RequireHousehold");
  return state.householdId;
}
