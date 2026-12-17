"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PASSWORD_MIN, signUp, type AuthError } from "@/lib/auth";
import { formatCode, isCodeShape, normalizeCode } from "@/lib/householdCode";
import { AuthField } from "@/components/auth/AuthField";
import { useLeaveWhenSignedIn } from "@/components/auth/useLeaveWhenSignedIn";
import { Icon } from "@/components/icons/Icon";
import { Bouton } from "@/components/ui/Bouton";
import styles from "@/components/auth/authForm.module.css";

type FormError = AuthError | "empty" | "code";

const MESSAGES: Partial<Record<FormError, string>> = {
  empty: "Renseigne ton prénom, ton e-mail et un mot de passe.",
  emailInUse: "Un compte existe déjà avec cet e-mail. Connecte-toi, ou choisis un nouveau mot de passe s’il t’échappe.",
  invalidEmail: "Cette adresse e-mail n’a pas l’air complète. Vérifie-la.",
  weakPassword: `Ton mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`,
  code: "Un code foyer a 8 caractères, comme 7Q4M-X2KP. Corrige-le, ou laisse le champ vide.",
  tooMany: "Trop d’essais d’affilée. Patiente quelques minutes avant de réessayer.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "La création du compte n’a pas abouti. Réessaie dans un instant.",
};

/** ?code= prefills the household code (the invitation link of a household). */
export function SignUpForm() {
  const router = useRouter();
  const initialCode = useSearchParams().get("code") ?? "";
  const [done, setDone] = useState(false);
  useLeaveWhenSignedIn(done); // after sign-up this form moves on to /verifier-email itself
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState(formatCode(normalizeCode(initialCode)));
  const [error, setError] = useState<FormError | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const fail = (kind: FormError) => {
    setError(kind);
    setAttempt((n) => n + 1);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!firstName.trim() || !email.trim() || !password) return fail("empty");
    if (password.length < PASSWORD_MIN) return fail("weakPassword");
    const stored = normalizeCode(code);
    if (stored && !isCodeShape(stored)) return fail("code");
    setBusy(true);
    setError(null);
    setDone(true);
    const result = await signUp(firstName, email, password);
    if (result) {
      setDone(false);
      setBusy(false);
      return fail(result);
    }
    // The code is checked on « Rejoindre un foyer », after the email step.
    router.replace(`/verifier-email${stored ? `?code=${stored}` : ""}`);
  }

  const missing = error === "empty";

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div id="inscription-erreur" className={styles.errorSlot}>
        {error && (
          <p key={attempt} className={styles.error} role="alert">
            {MESSAGES[error] ?? MESSAGES.unknown}
          </p>
        )}
      </div>

      <AuthField
        label="Prénom"
        autoComplete="given-name"
        autoCapitalize="words"
        hint="Affiché aux autres membres du foyer."
        value={firstName}
        onChange={(e) => {
          setFirstName(e.target.value);
          setError(null);
        }}
        invalid={missing && !firstName.trim()}
        describedBy="inscription-erreur"
      />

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
        invalid={(missing && !email.trim()) || error === "emailInUse" || error === "invalidEmail"}
        describedBy="inscription-erreur"
      />

      <AuthField
        label="Mot de passe"
        password
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        hint={`${PASSWORD_MIN} caractères minimum. Une phrase marche très bien : « tomates-du-jardin-2026 ».`}
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          setError(null);
        }}
        invalid={(missing && !password) || error === "weakPassword"}
        describedBy="inscription-erreur"
      />

      <div className={styles.box}>
        <p className={styles.boxTitle}>
          <Icon name="personnes" size={22} />
          Tu as un code foyer&nbsp;?
        </p>
        <p className={styles.note}>
          Si quelqu’un de ton foyer t’a invité, colle son code&nbsp;: tu rejoindras son menu et sa liste. Sinon, laisse
          vide, tu créeras ton foyer juste après.
        </p>
        <AuthField
          label="Code foyer (facultatif)"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ex. 7Q4M-X2KP"
          maxLength={11}
          value={code}
          onChange={(e) => {
            setCode(formatCode(normalizeCode(e.target.value)));
            setError(null);
          }}
          invalid={error === "code"}
          describedBy="inscription-erreur"
        />
      </div>

      <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
        {busy ? "Création du compte…" : "Créer mon compte"}
      </Bouton>

      <p className={styles.centred}>
        Déjà un compte&nbsp;?
        <Link href="/connexion" className={styles.link}>
          Se connecter
        </Link>
      </p>
    </form>
  );
}
