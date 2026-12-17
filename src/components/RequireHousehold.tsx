"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useHousehold } from "./HouseholdProvider";
import { LoadingScreen } from "./LoadingCards";

/**
 * Renders its children only for an account in a household. Signed out → /connexion;
 * signed in without a household → /bienvenue (create or join one).
 */
export function RequireHousehold({ children }: { children: ReactNode }) {
  const state = useHousehold();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "signedOut") router.replace("/connexion");
    if (state.status === "noHousehold") router.replace("/bienvenue");
  }, [state.status, router]);

  if (state.status === "loading") return <LoadingScreen label="Ouverture de ton foyer…" />;
  return state.status === "signedIn" ? children : null;
}
