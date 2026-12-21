"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createHousehold, refreshMembership } from "@/lib/householdApi";
import type { CreatedHousehold, FoyerErrorCode } from "@/lib/foyerTypes";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { AuthField } from "@/components/auth/AuthField";
import { HouseholdReady } from "@/components/foyer/HouseholdReady";
import { useNoHousehold } from "@/components/foyer/useNoHousehold";
import { LoadingScreen } from "@/components/LoadingCards";
import { Icon } from "@/components/icons/Icon";
import { Bouton } from "@/components/ui/Bouton";
import { ShareRecipesOption } from "@/components/foyer/ShareRecipesOption";
import styles from "@/components/auth/authForm.module.css";

const NAME_MAX = 40;

const MESSAGES: Partial<Record<FoyerErrorCode | "empty", string>> = {
  empty: "Donne un nom à ton foyer.",
  badName: `Le nom du foyer fait ${NAME_MAX} caractères au plus.`,
  alreadyInHousehold: "Ton compte fait déjà partie d’un foyer.",
  network: "Pas de connexion internet. Réessaie dès que le réseau revient.",
  unknown: "La création du foyer n’a pas abouti. Réessaie dans un instant.",
};

const STARTS_WITH = [
  "un menu vide pour cette semaine",
  "une liste de courses et un Kaddy partagés",
  "l’ordre des rayons par défaut",
  "un code pour inviter ton foyer",
];

export function CreateHousehold() {
  const [created, setCreated] = useState<CreatedHousehold | null>(null);
  const state = useNoHousehold(created !== null);
  const [name, setName] = useState("");
  const [share, setShare] = useState(false);
  const [error, setError] = useState<FoyerErrorCode | "empty" | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("empty");
      setAttempt((n) => n + 1);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await createHousehold(trimmed, share);
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
      setAttempt((n) => n + 1);
      if (result.error === "alreadyInHousehold") await refreshMembership();
      return;
    }
    setCreated(result.data);
    await refreshMembership(); // the app now opens on this household
  }

  if (created) return <HouseholdReady created={created} />;

  if (state.status !== "noHousehold") return <LoadingScreen label="Ouverture de ton compte…" />;

  return (
    <AuthFrame title="Créer ton foyer" intro="Le nom que verront les membres." compact backHref="/bienvenue" art="planifier">
      <form className={styles.form} onSubmit={submit} noValidate>
        <div id="foyer-erreur" className={styles.errorSlot}>
          {error && (
            <p key={attempt} className={styles.error} role="alert">
              {MESSAGES[error] ?? MESSAGES.unknown}
            </p>
          )}
        </div>
        <AuthField
          label="Nom du foyer"
          autoComplete="off"
          autoCapitalize="words"
          maxLength={NAME_MAX}
          placeholder="Famille Martin"
          hint="Par exemple « Coloc rue Garibaldi » ou « Les Martin ». Modifiable plus tard."
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          invalid={error === "empty" || error === "badName"}
          describedBy="foyer-erreur"
        />
        <ShareRecipesOption checked={share} onChange={setShare} />
        <div className={styles.box}>
          <p className={styles.boxTitle}>Ton foyer démarre avec</p>
          <ul className={styles.checklist}>
            {STARTS_WITH.map((line) => (
              <li key={line}>
                <Icon name="coche" size={18} />
                {line}
              </li>
            ))}
          </ul>
        </div>
        <Bouton type="submit" variante="primaire" taille="L" className={styles.submit} disabled={busy}>
          {busy ? "Création du foyer…" : "Créer le foyer"}
        </Bouton>
        <Link href="/foyer/rejoindre" className={`${styles.link} ${styles.linkCentred}`}>
          J’ai plutôt un code foyer
        </Link>
      </form>
    </AuthFrame>
  );
}
