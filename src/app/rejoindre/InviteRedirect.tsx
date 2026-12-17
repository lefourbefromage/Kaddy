"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { isCodeShape, normalizeCode } from "@/lib/householdCode";
import { useHousehold } from "@/components/HouseholdProvider";
import { LoadingScreen } from "@/components/LoadingCards";

/**
 * Sends an invitation link to the right screen with the code filled in: no account → sign-up,
 * an account with no household → « Rejoindre un foyer », already in a household → the menu.
 */
export function InviteRedirect() {
  const state = useHousehold();
  const router = useRouter();
  const typed = normalizeCode(useSearchParams().get("code") ?? "");
  const query = isCodeShape(typed) ? `?code=${typed}` : "";

  useEffect(() => {
    if (state.status === "signedOut") router.replace(`/inscription${query}`);
    if (state.status === "noHousehold") router.replace(`/foyer/rejoindre${query}`);
    if (state.status === "signedIn") router.replace("/menu");
  }, [state.status, query, router]);

  return <LoadingScreen label="Ouverture de l’invitation…" />;
}
