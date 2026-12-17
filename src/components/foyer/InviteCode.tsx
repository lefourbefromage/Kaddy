"use client";

import { useEffect, useState } from "react";
import { formatCode } from "@/lib/householdCode";
import { inviteLink } from "@/lib/householdApi";
import { Bouton } from "@/components/ui/Bouton";
import styles from "./foyer.module.css";

const dateFr = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });

/**
 * The household code and its actions (Figma « Foyer créé » and « Réglages · Mon foyer »).
 * « Partager » opens the system share sheet with the invitation link; without one (most computers)
 * it becomes « Copier le lien ». The left button copies the code, or makes a new one in Réglages.
 */
export function InviteCode({
  code,
  expiresAt,
  householdName,
  onRenew,
  renewing = false,
}: {
  code: string;
  expiresAt?: Date;
  householdName: string;
  onRenew?: () => void;
  renewing?: boolean;
}) {
  // Rendered only in the browser (after the account is known), so navigator is there.
  const [canShare] = useState(() => typeof navigator !== "undefined" && typeof navigator.share === "function");
  const [now] = useState(Date.now);
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!feedback) return;
    const id = window.setTimeout(() => setFeedback(""), 2500);
    return () => window.clearTimeout(id);
  }, [feedback]);

  const expired = expiresAt ? expiresAt.getTime() < now : false;

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback(done);
    } catch {
      setFeedback("La copie n’a pas marché. Sélectionne le code à la main.");
    }
  }

  async function share() {
    const url = inviteLink(code);
    if (!canShare) return copy(url, "Lien d’invitation copié.");
    try {
      await navigator.share({
        title: `Rejoins ${householdName} sur Kaddy`,
        text: `Rejoins ${householdName} sur Kaddy pour partager le menu et la liste de courses. Code foyer : ${formatCode(code)}`,
        url,
      });
    } catch {
      // closed by the person: nothing to say
    }
  }

  return (
    <div className={styles.invite}>
      <div className={styles.codeBox} data-expired={expired || undefined}>
        <span className={styles.codeLabel}>Code foyer</span>
        <span className={styles.code} aria-label={`Code foyer : ${[...code].join(" ")}`}>
          {formatCode(code)}
        </span>
      </div>
      {expiresAt && (
        <p className={styles.validity}>
          {expired ? "Ce code a expiré : génère un nouveau code." : `Valable jusqu’au ${dateFr.format(expiresAt)}.`}
        </p>
      )}
      <div className={styles.actions}>
        {onRenew ? (
          <Bouton variante="secondaire" taille="L" onClick={onRenew} disabled={renewing}>
            {renewing ? "Nouveau code…" : "Nouveau code"}
          </Bouton>
        ) : (
          <Bouton variante="secondaire" taille="L" onClick={() => copy(formatCode(code), "Code copié.")}>
            Copier
          </Bouton>
        )}
        <Bouton variante="primaire" taille="L" onClick={share} disabled={expired}>
          {canShare ? "Partager" : "Copier le lien"}
        </Bouton>
      </div>
      <p role="status" className={styles.feedback}>
        {feedback}
      </p>
    </div>
  );
}
