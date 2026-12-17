import { Suspense } from "react";
import type { Metadata } from "next";
import { SignUpForm } from "../SignUpForm";

export const metadata: Metadata = { title: "Créer ton foyer" };

// Figma « Mobile · Auth · Créer ton foyer (inscription) » / Desktop: the account and its household together.
export default function NouveauFoyerPage() {
  return (
    <Suspense>
      <SignUpForm mode="create" />
    </Suspense>
  );
}
