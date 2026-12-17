import { Suspense } from "react";
import type { Metadata } from "next";
import { FinishSignUp } from "./FinishSignUp";

export const metadata: Metadata = { title: "Finalise ton compte" };

// Figma « Mobile · Auth · Finalise ton compte (rejoindre / créer) »: opened by the sign-up email link.
export default function FinaliserPage() {
  return (
    <Suspense>
      <FinishSignUp />
    </Suspense>
  );
}
