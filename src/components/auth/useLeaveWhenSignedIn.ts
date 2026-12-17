"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useHousehold } from "@/components/HouseholdProvider";

/**
 * On the signed-out pages (connexion, inscription, mot de passe oublié): an account already
 * signed in moves on, to the menu or, without a household, to /bienvenue.
 * `paused` holds it while a form moves on by itself (sign-up goes to /verifier-email).
 */
export function useLeaveWhenSignedIn(paused = false) {
  const state = useHousehold();
  const router = useRouter();
  useEffect(() => {
    if (paused) return;
    if (state.status === "signedIn") router.replace("/menu");
    if (state.status === "noHousehold") router.replace("/bienvenue");
  }, [state.status, paused, router]);
  return state;
}
