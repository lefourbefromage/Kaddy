"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sendResetLink, type AuthError } from "@/lib/auth";
import { AuthField } from "@/components/auth/AuthField";
import { useLeaveWhenSignedIn } from "@/components/auth/useLeaveWhenSignedIn";
import { Bouton } from "@/components/ui/Bouton";
import styles from "@/components/auth/authForm.module.css";

type FormError = AuthError | "empty";

const MESSAGES: Partial<Record<FormError, string>> = {
  empty: "Renseigne l’e-mail de ton compte.",
  invalidEmail: "Cette adresse e-mail n’a pas l’air complète. Vérifie-la.",
  tooMany: "Trop de demandes d’affilée. Patiente quelques minutes avant de réessayer.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "L’envoi n’a pas abouti. Réessaie dans un instant.",
};

/** ?email= comes from the sign-in form. */
export function ForgotForm() {
  useLeaveWhenSignedIn();
  const [email, setEmail] = useState(useSearchParams().get("email") ?? "");
  const [error, setError] = useState<FormError | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setError("empty");
      setAttempt((n) => n + 1);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await sendResetLink(email);
    setBusy(false);
    if (result) {
      setError(result);
      setAttempt((n) => n + 1);
    } else {
      setSentTo(email.trim());
    }
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <p className={styles.text}>Donne l’e-mail de ton compte&nbsp;: on t’envoie un lien pour choisir un nouveau mot de passe.</p>

      <div id="oubli-erreur" className={styles.errorSlot}>
        {error && (
          <p key={attempt} className={styles.error} role="alert">
            {MESSAGES[error] ?? MESSAGES.unknown}
          </p>
        )}
      </div>

      <AuthField
        label="E-mail"
        type="email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setError(null);
          setSentTo(null);
        }}
        invalid={error === "empty" || error === "invalidEmail"}
        describedBy="oubli-erreur oubli-envoye"
      />

      <div id="oubli-envoye" role="status" className={styles.errorSlot}>
        {sentTo && (
          <p className={styles.info}>
            Si un compte existe pour {sentTo}, un lien arrive dans quelques minutes. Il est valable 1&nbsp;heure. Pense
            aux indésirables.
          </p>
        )}
      </div>

      <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
        {busy ? "Envoi…" : sentTo ? "Renvoyer le lien" : "Envoyer le lien"}
      </Bouton>

      <Link href={`/connexion${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""}`} className={`${styles.link} ${styles.linkCentred}`}>
        Retour à la connexion
      </Link>
    </form>
  );
}
