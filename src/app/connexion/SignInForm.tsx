"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { signInHousehold, type SignInError } from "@/lib/auth";
import { useHousehold } from "@/components/HouseholdProvider";
import { Icon } from "@/components/icons/Icon";
import { Bouton } from "@/components/ui/Bouton";
import styles from "./connexion.module.css";

type FormError = SignInError | "empty";

const MESSAGES: Record<FormError, string> = {
  empty: "Renseigne le nom du foyer et son mot de passe.",
  bad: "Nom du foyer ou mot de passe incorrect. Vérifie l’orthographe du foyer et les majuscules du mot de passe.",
  tooMany: "Trop d’essais d’affilée. Patiente quelques minutes avant de réessayer.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "La connexion n’a pas abouti. Réessaie dans un instant.",
};

export function SignInForm() {
  const router = useRouter();
  const state = useHousehold();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<FormError | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0); // replays the shake on each failure

  // Already signed in (or just signed in): straight to the menu.
  useEffect(() => {
    if (state.status === "signedIn") router.replace("/menu");
  }, [state.status, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !password) {
      setError("empty");
      setAttempt((n) => n + 1);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await signInHousehold(name, password, remember);
    if (result) {
      setError(result);
      setAttempt((n) => n + 1);
      setBusy(false);
    }
  }

  const nameInvalid = error === "bad" || (error === "empty" && !name.trim());
  const passwordInvalid = error === "bad" || (error === "empty" && !password);

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className={styles.field}>
        <label htmlFor="foyer" className={styles.label}>
          Nom du foyer
        </label>
        <div className={styles.input} data-invalid={nameInvalid || undefined}>
          <input
            id="foyer"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="famille-martin"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            aria-invalid={nameInvalid}
            aria-describedby="connexion-erreur"
          />
        </div>
      </div>

      <div className={styles.field}>
        <label htmlFor="mot-de-passe" className={styles.label}>
          Mot de passe
        </label>
        <div className={styles.input} data-invalid={passwordInvalid || undefined}>
          <input
            id="mot-de-passe"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            aria-invalid={passwordInvalid}
            aria-describedby="connexion-erreur"
          />
          <button
            type="button"
            className={styles.eye}
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            aria-pressed={showPassword}
          >
            <Icon name="oeil" size={22} />
            {showPassword && <span className={styles.eyeSlash} aria-hidden="true" />}
          </button>
        </div>
      </div>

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

      <div id="connexion-erreur" className={styles.errorSlot}>
        {error && (
          <p key={attempt} className={styles.error} role="alert">
            {MESSAGES[error]}
          </p>
        )}
      </div>

      <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
        {busy ? "Connexion…" : "Se connecter"}
      </Bouton>
    </form>
  );
}
