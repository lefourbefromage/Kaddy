import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { InstallHint } from "@/components/InstallHint";
import { SignInForm } from "./SignInForm";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "Connexion" };

// Figma « Mobile · Auth · Connexion » / « Desktop · Auth · Connexion » (section « Tunnel connexion & foyer »).
export default function ConnexionPage() {
  return (
    <AuthFrame title="Se connecter" intro="Content de te revoir.">
      <Suspense>
        <SignInForm />
      </Suspense>
      <InstallHint className={styles.install} />
    </AuthFrame>
  );
}
