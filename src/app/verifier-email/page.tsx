import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { VerifyEmail } from "./VerifyEmail";

export const metadata: Metadata = { title: "Vérifie ta boîte mail" };

// Figma « Mobile · Auth · Vérifie ton e-mail ». Right after sign-up.
export default function VerifierEmailPage() {
  return (
    <AuthFrame title="Vérifie ta boîte mail" intro="Un dernier clic et c’est parti." compact art="simplifier">
      <Suspense>
        <VerifyEmail />
      </Suspense>
    </AuthFrame>
  );
}
