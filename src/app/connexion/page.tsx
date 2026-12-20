import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { InstallHint } from "@/components/InstallHint";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Connexion" };

// Figma « Mobile · Auth · Connexion » / « Desktop · Auth · Connexion » (section « Tunnel connexion & foyer »).
export default function ConnexionPage() {
  return (
    <AuthFrame title="Se connecter" intro="Content de te revoir." after={<InstallHint />}>
      <Suspense>
        <SignInForm />
      </Suspense>
    </AuthFrame>
  );
}
