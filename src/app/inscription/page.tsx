import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { SignUpForm } from "./SignUpForm";

export const metadata: Metadata = { title: "Créer un compte" };

// Figma « Mobile · Auth · Créer un compte » / « Desktop · Auth · Créer un compte ».
export default function InscriptionPage() {
  return (
    <AuthFrame title="Créer ton compte" intro="Ton compte à toi, ton foyer en commun." compact backHref="/connexion" art="planifier">
      <Suspense>
        <SignUpForm />
      </Suspense>
    </AuthFrame>
  );
}
