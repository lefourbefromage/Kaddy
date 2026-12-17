import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = { title: "Mot de passe oublié" };

// Figma « Mobile · Auth · Mot de passe oublié ».
export default function MotDePasseOubliePage() {
  return (
    <AuthFrame title="Mot de passe oublié ?" intro="Ça arrive aux meilleurs chefs." compact backHref="/connexion" art="cuisiner">
      <Suspense>
        <ForgotForm />
      </Suspense>
    </AuthFrame>
  );
}
