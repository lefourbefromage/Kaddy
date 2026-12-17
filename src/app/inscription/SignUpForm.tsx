"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sendSignUpLink, type AuthError } from "@/lib/auth";
import { formatCode, isCodeShape, normalizeCode } from "@/lib/householdCode";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { AuthField } from "@/components/auth/AuthField";
import { useLeaveWhenSignedIn } from "@/components/auth/useLeaveWhenSignedIn";
import { Bouton } from "@/components/ui/Bouton";
import styles from "@/components/auth/authForm.module.css";

type FormError = AuthError | "empty" | "code";

const RESEND_WAIT_S = 60;

const MESSAGES: Partial<Record<FormError, string>> = {
  invalidEmail: "Cette adresse e-mail n’a pas l’air complète. Vérifie-la.",
  code: "Un code foyer a 8 caractères, comme 7Q4M-X2KP. Vérifie celui qu’on t’a envoyé.",
  tooMany: "Trop d’envois d’affilée. Patiente quelques minutes avant de redemander un lien.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "L’envoi du lien n’a pas abouti. Réessaie dans un instant.",
};


/**
 * Sign-up, step 1 (Figma « Auth · Créer un compte (e-mail + code facultatif) »): the email and,
 * if someone invited you, the household code. Kaddy sends a link; it opens /inscription/finaliser,
 * which asks the first name and password, then joins the household or creates one.
 * ?code= prefills the code (invitation link).
 */
export function SignUpForm() {
  useLeaveWhenSignedIn();
  const initialCode = useSearchParams().get("code") ?? "";
  const [code, setCode] = useState(formatCode(normalizeCode(initialCode)));
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [resent, setResent] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const stored = normalizeCode(code);
  const next = stored ? `/inscription/finaliser?code=${stored}` : "/inscription/finaliser";

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  const fail = (kind: FormError) => {
    setError(kind);
    setAttempt((n) => n + 1);
  };

  async function send() {
    setBusy(true);
    setError(null);
    const result = await sendSignUpLink(email, next);
    setBusy(false);
    if (result) return fail(result);
    setSentTo(email.trim());
    setWait(RESEND_WAIT_S);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return fail("empty");
    if (stored && !isCodeShape(stored)) return fail("code");
    await send();
  }

  async function resend() {
    setResent(false);
    await send();
    setResent(true);
  }

  if (sentTo) {
    return (
      <AuthFrame title="Vérifie ta boîte mail" intro="Ton lien t’attend." compact art="simplifier">
        <div className={styles.form}>
          <p className={styles.text}>
            On vient d’envoyer un lien à
            <br />
            <span className={styles.value}>{sentTo}</span>
          </p>
          <p className={styles.text}>
            Ouvre-le sur cet appareil pour finaliser ton compte&nbsp;: prénom et mot de passe. Pense à regarder dans les
            indésirables.
          </p>
          <p className={styles.info}>
            Le lien reste valable 1&nbsp;heure. Ouvert sur un autre appareil, Kaddy te redemandera ton e-mail.
          </p>
          <div role="status" className={styles.errorSlot}>
            {error && <p className={styles.error}>{MESSAGES[error] ?? MESSAGES.unknown}</p>}
            {resent && !error && <p className={styles.note}>Nouveau lien envoyé.</p>}
          </div>
          <Bouton variante="secondaire" taille="L" className={styles.submit} onClick={resend} disabled={wait > 0 || busy}>
            {wait > 0 ? `Renvoyer l’e-mail (${wait} s)` : "Renvoyer l’e-mail"}
          </Bouton>
          <button
            type="button"
            className={`${styles.link} ${styles.linkCentred}`}
            onClick={() => {
              setSentTo(null);
              setResent(false);
              setError(null);
            }}
          >
            Changer d’adresse e-mail
          </button>
        </div>
      </AuthFrame>
    );
  }

  const missing = error === "empty";

  return (
    <AuthFrame
      title="Créer ton compte"
      intro="Ton e-mail, et le code foyer si on t’en a donné un."
      compact
      backHref="/connexion"
      art="planifier"
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        <div id="inscription-erreur" className={styles.errorSlot}>
          {error && (
            <p key={attempt} className={styles.error} role="alert">
              {error === "empty" ? "Renseigne ton e-mail." : (MESSAGES[error] ?? MESSAGES.unknown)}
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
          hint="On t’envoie un lien pour finaliser ton compte."
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          invalid={(missing && !email.trim()) || error === "invalidEmail"}
          describedBy="inscription-erreur"
        />

        <AuthField
          label="Code foyer (facultatif)"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ex. 7Q4M-X2KP"
          maxLength={11}
          hint="Si on t’a invité. Sinon, tu créeras ton foyer à l’étape suivante."
          value={code}
          onChange={(e) => {
            setCode(formatCode(normalizeCode(e.target.value)));
            setError(null);
          }}
          invalid={error === "code"}
          describedBy="inscription-erreur"
        />

        <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
          {busy ? "Envoi du lien…" : "Recevoir mon lien"}
        </Bouton>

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
