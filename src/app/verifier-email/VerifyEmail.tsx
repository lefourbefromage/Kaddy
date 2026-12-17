"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { discardNewAccount, resendVerification, type AuthError } from "@/lib/auth";
import { useHousehold } from "@/components/HouseholdProvider";
import { isCodeShape, normalizeCode } from "@/lib/householdCode";
import { Bouton } from "@/components/ui/Bouton";
import styles from "@/components/auth/authForm.module.css";

const RESEND_WAIT_S = 60;

const MESSAGES: Partial<Record<AuthError, string>> = {
  tooMany: "Trop d’envois d’affilée. Patiente quelques minutes avant de redemander un lien.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "Ça n’a pas abouti. Réessaie dans un instant.",
};

/** ?code= is the household code typed on the sign-up form, passed on to « Rejoindre un foyer ». */
export function VerifyEmail() {
  const typed = normalizeCode(useSearchParams().get("code") ?? "");
  const code = isCodeShape(typed) ? typed : null;
  const state = useHousehold();
  const router = useRouter();
  const [wait, setWait] = useState(RESEND_WAIT_S); // a link was just sent with the sign-up
  const [resent, setResent] = useState(false);
  const [error, setError] = useState<AuthError | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state.status === "signedOut") router.replace("/connexion");
  }, [state.status, router]);

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  if (state.status !== "noHousehold" && state.status !== "signedIn") return null;
  const { email, emailVerified } = state.account;
  const next =
    state.status === "signedIn" ? "/menu" : code ? `/foyer/rejoindre?code=${code}` : "/bienvenue";

  async function resend() {
    setError(null);
    setResent(false);
    const result = await resendVerification();
    if (result) setError(result);
    else setResent(true);
    setWait(RESEND_WAIT_S);
  }

  async function wrongAddress() {
    setBusy(true);
    setError(null);
    const result = await discardNewAccount();
    if (result) {
      setError(result);
      setBusy(false);
      return;
    }
    router.replace("/inscription");
  }

  if (emailVerified) {
    return (
      <div className={styles.form}>
        <p className={styles.info} role="status">
          Ton adresse <span className={styles.value}>{email}</span> est confirmée.
        </p>
        <Bouton href={next} variante="primaire" taille="L" className={styles.submit}>
          Continuer
        </Bouton>
      </div>
    );
  }

  return (
    <div className={styles.form}>
      <p className={styles.text}>
        On vient d’envoyer un lien à
        <br />
        <span className={styles.value}>{email}</span>
      </p>
      <p className={styles.text}>Ouvre-le pour confirmer ton adresse. Pense à regarder dans les indésirables.</p>
      <p className={styles.info}>
        En attendant, tu peux déjà {code ? "rejoindre ton foyer" : "créer ou rejoindre ton foyer"}. La confirmation
        protège ton compte (mot de passe oublié, changement d’e-mail).
      </p>

      <div role="status" className={styles.errorSlot}>
        {error && <p className={styles.error}>{MESSAGES[error] ?? MESSAGES.unknown}</p>}
        {resent && !error && <p className={styles.note}>Nouveau lien envoyé.</p>}
      </div>

      <Bouton href={next} variante="primaire" taille="L" className={styles.submit}>
        Continuer
      </Bouton>
      <Bouton variante="secondaire" taille="L" className={styles.submit} onClick={resend} disabled={wait > 0}>
        {wait > 0 ? `Renvoyer l’e-mail (${wait} s)` : "Renvoyer l’e-mail"}
      </Bouton>
      {state.status === "noHousehold" && (
        <button type="button" className={`${styles.link} ${styles.linkCentred}`} onClick={wrongAddress} disabled={busy}>
          Je me suis trompé d’adresse
        </button>
      )}
    </div>
  );
}
