"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  PASSWORD_MIN,
  checkResetLink,
  confirmEmail,
  restoreEmail,
  setNewPassword,
  type AuthError,
} from "@/lib/auth";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { AuthField } from "@/components/auth/AuthField";
import { Bouton } from "@/components/ui/Bouton";
import styles from "@/components/auth/authForm.module.css";

export type ActionMode = "verifyEmail" | "resetPassword" | "recoverEmail";

type View =
  | { kind: "working" }
  | { kind: "emailConfirmed" }
  | { kind: "newPassword"; email: string }
  | { kind: "passwordChanged"; email: string }
  | { kind: "emailRestored"; email: string }
  | { kind: "failed"; error: AuthError };

const FAILED: Partial<Record<AuthError, string>> = {
  expired: "Ce lien a expiré ou a déjà servi. Demande-en un nouveau.",
  network: "Pas de connexion internet. Rouvre le lien dès que le réseau revient.",
  unknown: "Ce lien n’a pas pu être ouvert. Demande-en un nouveau.",
};

/** The page to open afterwards, kept only when it is a page of Kaddy (no open redirect). */
function safeNext(next: string) {
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin && !url.pathname.startsWith("/auth/") ? `${url.pathname}${url.search}` : "/";
  } catch {
    return "/";
  }
}

const MODES: ActionMode[] = ["verifyEmail", "resetPassword", "recoverEmail"];

/** Reads ?mode=&oobCode= as Firebase hands them over, and ?next= (or Firebase's own continueUrl). */
export function ActionHandler() {
  const params = useSearchParams();
  const mode = MODES.find((m) => m === params.get("mode")) ?? null;
  const oobCode = params.get("oobCode") ?? "";
  const next = params.get("next") ?? params.get("continueUrl") ?? "/";
  const [view, setView] = useState<View>(() =>
    mode && oobCode ? { kind: "working" } : { kind: "failed", error: "unknown" },
  );
  const started = useRef(false);

  // The link is used once, as soon as the page opens (a second run would find it spent).
  useEffect(() => {
    if (!mode || !oobCode || started.current) return;
    started.current = true;
    (async () => {
      if (mode === "verifyEmail") {
        const error = await confirmEmail(oobCode);
        setView(error ? { kind: "failed", error } : { kind: "emailConfirmed" });
      } else if (mode === "resetPassword") {
        const result = await checkResetLink(oobCode);
        setView("error" in result ? { kind: "failed", error: result.error } : { kind: "newPassword", email: result.email });
      } else {
        const result = await restoreEmail(oobCode);
        setView("error" in result ? { kind: "failed", error: result.error } : { kind: "emailRestored", email: result.email });
      }
    })();
  }, [mode, oobCode]);

  switch (view.kind) {
    case "working":
      return (
        <AuthFrame title="Un instant…" compact art="simplifier">
          <p className={styles.text} role="status">
            On vérifie ton lien.
          </p>
        </AuthFrame>
      );

    case "emailConfirmed":
      return (
        <AuthFrame title="Adresse confirmée !" intro="Merci, ton compte est protégé." compact art="planifier">
          <div className={styles.form}>
            <p className={styles.text}>Tu pourras changer ton mot de passe par e-mail si tu l’oublies.</p>
            <Bouton href={safeNext(next)} variante="primaire" taille="L" className={styles.submit}>
              Ouvrir Kaddy
            </Bouton>
          </div>
        </AuthFrame>
      );

    case "newPassword":
      return (
        <AuthFrame title="Nouveau mot de passe" intro="Choisis-en un que tu retiendras." compact art="cuisiner">
          <NewPasswordForm
            email={view.email}
            oobCode={oobCode}
            onDone={() => setView({ kind: "passwordChanged", email: view.email })}
            onExpired={(error) => setView({ kind: "failed", error })}
          />
        </AuthFrame>
      );

    case "passwordChanged":
      return (
        <AuthFrame title="C’est noté !" intro="Ton mot de passe est changé." compact art="cuisiner">
          <div className={styles.form}>
            <p className={styles.text}>Connecte-toi avec ton nouveau mot de passe.</p>
            <Bouton href={`/connexion?email=${encodeURIComponent(view.email)}`} variante="primaire" taille="L" className={styles.submit}>
              Se connecter
            </Bouton>
          </div>
        </AuthFrame>
      );

    case "emailRestored":
      return (
        <AuthFrame title="Adresse rétablie" intro="Ton compte reprend son ancienne adresse." compact art="simplifier">
          <div className={styles.form}>
            <p className={styles.text}>
              Ton compte utilise de nouveau <span className={styles.value}>{view.email}</span>. Si tu n’es pas à
              l’origine du changement, choisis aussi un nouveau mot de passe.
            </p>
            <Bouton href={`/mot-de-passe-oublie?email=${encodeURIComponent(view.email)}`} variante="primaire" taille="L" className={styles.submit}>
              Changer de mot de passe
            </Bouton>
            <Bouton href="/connexion" variante="secondaire" taille="L" className={styles.submit}>
              Se connecter
            </Bouton>
          </div>
        </AuthFrame>
      );

    case "failed":
      return (
        <AuthFrame title="Lien périmé" intro="Pas de panique, on t’en renvoie un." compact backHref="/connexion" art="simplifier">
          <div className={styles.form}>
            <p className={styles.error} role="alert">
              {FAILED[view.error] ?? FAILED.unknown}
            </p>
            {mode === "resetPassword" ? (
              <Bouton href="/mot-de-passe-oublie" variante="primaire" taille="L" className={styles.submit}>
                Recevoir un nouveau lien
              </Bouton>
            ) : (
              <Bouton href="/verifier-email" variante="primaire" taille="L" className={styles.submit}>
                Renvoyer un e-mail de confirmation
              </Bouton>
            )}
            <Bouton href="/connexion" variante="secondaire" taille="L" className={styles.submit}>
              Retour à la connexion
            </Bouton>
          </div>
        </AuthFrame>
      );
  }
}

function NewPasswordForm({
  email,
  oobCode,
  onDone,
  onExpired,
}: {
  email: string;
  oobCode: string;
  onDone: () => void;
  onExpired: (error: AuthError) => void;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<AuthError | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < PASSWORD_MIN) {
      setError("weakPassword");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await setNewPassword(oobCode, password);
    setBusy(false);
    if (!result) onDone();
    else if (result === "expired") onExpired(result);
    else setError(result);
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {/* The address, for the browser's password manager */}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <p className={styles.text}>
        Pour <span className={styles.value}>{email}</span>
      </p>
      <AuthField
        label="Nouveau mot de passe"
        password
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        hint={`${PASSWORD_MIN} caractères minimum. Une phrase marche très bien : « tomates-du-jardin-2026 ».`}
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          setError(null);
        }}
        invalid={error === "weakPassword"}
        describedBy="nouveau-erreur"
      />
      <div id="nouveau-erreur" className={styles.errorSlot}>
        {error && error !== "weakPassword" && (
          <p className={styles.error} role="alert">
            {error === "network" ? "Pas de connexion internet. Réessaie dès que le réseau revient." : "Ça n’a pas abouti. Réessaie dans un instant."}
          </p>
        )}
      </div>
      <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
        {busy ? "Enregistrement…" : "Enregistrer le mot de passe"}
      </Bouton>
    </form>
  );
}
