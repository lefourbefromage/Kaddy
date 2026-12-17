"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn, type AuthError } from "@/lib/auth";
import { AuthField } from "@/components/auth/AuthField";
import { useLeaveWhenSignedIn } from "@/components/auth/useLeaveWhenSignedIn";
import { Icon } from "@/components/icons/Icon";
import { Bouton } from "@/components/ui/Bouton";
import styles from "@/components/auth/authForm.module.css";

type FormError = AuthError | "empty";

const MESSAGES: Partial<Record<FormError, string>> = {
  empty: "Renseigne ton e-mail et ton mot de passe.",
  bad: "E-mail ou mot de passe incorrect. Vérifie les majuscules du mot de passe.",
  tooMany: "Trop d’essais d’affilée. Patiente quelques minutes, ou choisis un nouveau mot de passe.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "La connexion n’a pas abouti. Réessaie dans un instant.",
};

/** ?email= prefills the address (from « Mot de passe oublié » and the reset link). */
export function SignInForm() {
  useLeaveWhenSignedIn(); // signed in: the provider's state change moves on to the menu
  const [email, setEmail] = useState(useSearchParams().get("email") ?? "");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<FormError | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0); // replays the shake on each failure

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("empty");
      setAttempt((n) => n + 1);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await signIn(email, password, remember);
    if (result) {
      setError(result);
      setAttempt((n) => n + 1);
      setBusy(false);
    }
  }

  const emailInvalid = error === "bad" || (error === "empty" && !email.trim());
  const passwordInvalid = error === "bad" || (error === "empty" && !password);
  const forgotHref = `/mot-de-passe-oublie${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""}`;

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div id="connexion-erreur" className={styles.errorSlot}>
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
        }}
        invalid={emailInvalid}
        describedBy="connexion-erreur"
      />

      <AuthField
        label="Mot de passe"
        password
        autoComplete="current-password"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          setError(null);
        }}
        invalid={passwordInvalid}
        describedBy="connexion-erreur"
      />

      <div className={styles.row}>
        <label className={styles.remember}>
          <input
            type="checkbox"
            className={styles.rememberInput}
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
          />
          <span className={styles.rememberBox} aria-hidden="true">
            <Icon name="coche" size={16} />
          </span>
          Rester connecté
        </label>
        <Link href={forgotHref} className={styles.link}>
          Mot de passe oublié&nbsp;?
        </Link>
      </div>

      <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
        {busy ? "Connexion…" : "Se connecter"}
      </Bouton>

      <p className={styles.separator}>ou</p>

      <Bouton href="/inscription" variante="secondaire" taille="L" className={styles.submit}>
        Créer un compte
      </Bouton>
    </form>
  );
}
