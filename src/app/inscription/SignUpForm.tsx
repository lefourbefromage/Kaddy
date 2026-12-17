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

type Mode = "join" | "create";
type FormError = AuthError | "empty" | "code";

const RESEND_WAIT_S = 60;

const MESSAGES: Partial<Record<FormError, string>> = {
  invalidEmail: "Cette adresse e-mail n’a pas l’air complète. Vérifie-la.",
  code: "Un code foyer a 8 caractères, comme 7Q4M-X2KP. Vérifie celui qu’on t’a envoyé.",
  tooMany: "Trop d’envois d’affilée. Patiente quelques minutes avant de redemander un lien.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "L’envoi du lien n’a pas abouti. Réessaie dans un instant.",
};

const EMPTY: Record<Mode, string> = {
  join: "Renseigne le code foyer et ton e-mail.",
  create: "Renseigne ton e-mail.",
};

/**
 * Sign-up, step 1 (Figma « Auth · Rejoins ton foyer » / « Auth · Crée ton foyer »): the household code
 * and the email only. Kaddy sends a link; it opens /inscription/finaliser, which asks the first name
 * and password and then joins or creates the household. ?code= prefills the code (invitation link).
 */
export function SignUpForm({ mode }: { mode: Mode }) {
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

  const join = mode === "join";
  const stored = normalizeCode(code);
  const next = join ? `/inscription/finaliser?code=${stored}` : "/inscription/finaliser?foyer=nouveau";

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
    if ((join && !stored) || !email.trim()) return fail("empty");
    if (join && !isCodeShape(stored)) return fail("code");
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
      title={join ? "Rejoins ton foyer" : "Crée ton foyer"}
      intro={join ? "Ton code foyer et ton e-mail, c’est tout." : "Commence par ton e-mail."}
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
          label="E-mail"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          hint={join ? "On t’envoie un lien pour finaliser ton compte." : "On t’envoie un lien pour finaliser ton compte et ton foyer."}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          invalid={(missing && !email.trim()) || error === "invalidEmail"}
          describedBy="inscription-erreur"
        />

        <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
          {busy ? "Envoi du lien…" : "Recevoir mon lien"}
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
