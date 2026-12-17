"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useHousehold } from "@/components/HouseholdProvider";

/**
 * On the screens of an account with no household yet (Créer / Rejoindre un foyer):
 * signed out → /connexion; already in a household → the menu, unless `stay` (the screen
 * that just made the person a member shows its own next step).
 */
export function useNoHousehold(stay = false) {
  const state = useHousehold();
  const router = useRouter();
  useEffect(() => {
    if (state.status === "signedOut") router.replace("/connexion");
    if (state.status === "signedIn" && !stay) router.replace("/menu");
  }, [state.status, stay, router]);
  return state;
}
