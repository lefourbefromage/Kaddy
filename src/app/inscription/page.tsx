import { Suspense } from "react";
import type { Metadata } from "next";
import { SignUpForm } from "./SignUpForm";

export const metadata: Metadata = { title: "Créer un compte" };

// Figma « Auth · Créer un compte (e-mail + code facultatif) », Mobile and Desktop.
export default function InscriptionPage() {
  return (
    <Suspense>
      <SignUpForm />
    </Suspense>
  );
}
