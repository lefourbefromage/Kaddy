"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PASSWORD_MIN, signUp, type AuthError } from "@/lib/auth";
import { createHousehold, joinHousehold, refreshMembership } from "@/lib/householdApi";
import type { CreatedHousehold } from "@/lib/foyerTypes";
import { formatCode, isCodeShape, normalizeCode } from "@/lib/householdCode";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { AuthField } from "@/components/auth/AuthField";
import { useLeaveWhenSignedIn } from "@/components/auth/useLeaveWhenSignedIn";
import { HouseholdReady } from "@/components/foyer/HouseholdReady";
import { Bouton } from "@/components/ui/Bouton";
import styles from "@/components/auth/authForm.module.css";

const NAME_MAX = 40;

type Mode = "join" | "create";
type FormError = AuthError | "empty" | "code";

const MESSAGES: Partial<Record<FormError, string>> = {
  emailInUse: "Un compte existe déjà avec cet e-mail. Connecte-toi, ou choisis un nouveau mot de passe s’il t’échappe.",
  invalidEmail: "Cette adresse e-mail n’a pas l’air complète. Vérifie-la.",
  weakPassword: `Ton mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`,
  code: "Un code foyer a 8 caractères, comme 7Q4M-X2KP. Vérifie celui qu’on t’a envoyé.",
  tooMany: "Trop d’essais d’affilée. Patiente quelques minutes avant de réessayer.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "La création du compte n’a pas abouti. Réessaie dans un instant.",
};

const EMPTY: Record<Mode, string> = {
  join: "Renseigne le code foyer, ton prénom, ton e-mail et un mot de passe.",
  create: "Renseigne ton prénom, ton e-mail, un mot de passe et le nom du foyer.",
};

/**
 * Sign-up (Figma « Auth · Rejoins ton foyer » / « Auth · Crée ton foyer »).
 * join: the household code comes first; the account is created, then joins the household.
 * create: the account and its household are created together, then the code to invite the others.
 * ?code= prefills the code (the invitation link of a household).
 */
export function SignUpForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const initialCode = useSearchParams().get("code") ?? "";
  const [done, setDone] = useState(false);
  useLeaveWhenSignedIn(done); // after sign-up this form moves on by itself
  const [code, setCode] = useState(formatCode(normalizeCode(initialCode)));
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [householdName, setHouseholdName] = useState("");
  const [created, setCreated] = useState<CreatedHousehold | null>(null);
  const [error, setError] = useState<FormError | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const join = mode === "join";
  const stored = normalizeCode(code);

  const fail = (kind: FormError) => {
    setError(kind);
    setAttempt((n) => n + 1);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const missingHousehold = join ? !stored : !householdName.trim();
    if (missingHousehold || !firstName.trim() || !email.trim() || !password) return fail("empty");
    if (join && !isCodeShape(stored)) return fail("code");
    if (password.length < PASSWORD_MIN) return fail("weakPassword");
    setBusy(true);
    setError(null);
    setDone(true);
    const result = await signUp(firstName, email, password);
    if (result) {
      setDone(false);
      setBusy(false);
      return fail(result);
    }
    if (join) {
      // The code can only be checked once the account exists: no lookups without an account.
      const joined = await joinHousehold(stored);
      if (!joined.ok) return router.replace(`/foyer/rejoindre?code=${stored}`); // says why, lets you fix it
      await refreshMembership();
      return router.replace("/verifier-email");
    }
    const household = await createHousehold(householdName.trim());
    if (!household.ok) return router.replace("/foyer/creer");
    setCreated(household.data);
    await refreshMembership();
  }

  if (created) return <HouseholdReady created={created} justSignedUp />;

  const missing = error === "empty";
  const submitLabel = join
    ? busy
      ? "On rejoint ton foyer…"
      : "Rejoindre le foyer"
    : busy
      ? "Création du foyer…"
      : "Créer mon foyer";

  return (
    <AuthFrame
      title={join ? "Rejoins ton foyer" : "Crée ton foyer"}
      intro={join ? "Avec le code qu’on t’a envoyé." : "Ton compte, puis ton foyer à inviter."}
      compact
      backHref="/connexion"
      art={join ? "simplifier" : "planifier"}
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        <div id="inscription-erreur" className={styles.errorSlot}>
          {error && (
            <p key={attempt} className={styles.error} role="alert">
              {error === "empty" ? EMPTY[mode] : (MESSAGES[error] ?? MESSAGES.unknown)}
            </p>
          )}
        </div>

        {join && (
          <AuthField
            label="Code foyer"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="ex. 7Q4M-X2KP"
            maxLength={11}
            hint="Foyer privé : seuls ses membres voient son menu et sa liste."
            value={code}
            onChange={(e) => {
              setCode(formatCode(normalizeCode(e.target.value)));
              setError(null);
            }}
            invalid={(missing && !stored) || error === "code"}
            describedBy="inscription-erreur"
          />
        )}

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

        {!join && (
          <AuthField
            label="Nom du foyer"
            autoComplete="off"
            autoCapitalize="words"
            maxLength={NAME_MAX}
            placeholder="Les Martin"
            hint="Le nom que verront les membres. Modifiable plus tard."
            value={householdName}
            onChange={(e) => {
              setHouseholdName(e.target.value);
              setError(null);
            }}
            invalid={missing && !householdName.trim()}
            describedBy="inscription-erreur"
          />
        )}

        <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
          {submitLabel}
        </Bouton>

        {join ? (
          <>
            <div className={styles.separator} aria-hidden="true" />
            <div className={styles.alt}>
              <h2 className={styles.altTitle}>Pas de code&nbsp;?</h2>
              <p className={styles.text}>Crée ton foyer&nbsp;: tu pourras ensuite inviter les autres avec un code.</p>
              <Bouton href="/inscription/nouveau-foyer" variante="secondaire" taille="L" className={styles.submit}>
                Créer mon foyer
              </Bouton>
            </div>
          </>
        ) : (
          <p className={styles.centred}>
            Tu as un code foyer&nbsp;?
            <Link href="/inscription" className={styles.link}>
              Rejoindre ton foyer
            </Link>
          </p>
        )}

        <p className={styles.centred}>
          Déjà un compte&nbsp;?
          <Link href="/connexion" className={styles.link}>
            Se connecter
          </Link>
        </p>
      </form>
    </AuthFrame>
  );
}
