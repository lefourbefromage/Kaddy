import { Suspense } from "react";
import type { Metadata } from "next";
import { SignUpForm } from "./SignUpForm";

export const metadata: Metadata = { title: "Rejoindre ton foyer" };

// Figma « Mobile · Auth · Rejoindre ton foyer (inscription) » / Desktop: the household code first.
export default function InscriptionPage() {
  return (
    <Suspense>
      <SignUpForm mode="join" />
    </Suspense>
  );
}
