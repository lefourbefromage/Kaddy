"use client";

import { Fragment, useMemo } from "react";
import { useHousehold } from "@/components/HouseholdProvider";
import { hitsText, type AllergenHit, type AllergenPrefs } from "@/lib/allergens";
import styles from "./AllergenAlert.module.css";

/** The household's « Allergies et intolérances » (Réglages › Mon foyer). */
export function useAllergenPrefs(): AllergenPrefs | null {
  const state = useHousehold();
  const h = state.status === "signedIn" ? state.household : null;
  const allergens = h?.allergens;
  const customAllergens = h?.customAllergens;
  // a stable object while the lists don't change, for the callers' useMemo
  return useMemo(() => (allergens || customAllergens ? { allergens, customAllergens } : null), [allergens, customAllergens]);
}

/** The warning triangle of Mon Kaddy's « à régler » banner. */
export function WarnIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.icon}>
      <path d="M12 4 2.5 20h19L12 4z" />
      <path d="M12 10v4.5M12 17.5v.01" />
    </svg>
  );
}

/** « Attention, Carbonara contient des **œufs** (jaunes d'œufs) et du **lait** (parmesan). » */
export function AllergenAlert({ subject, hits, className }: { subject: string; hits: AllergenHit[]; className?: string }) {
  if (!hits.length) return null;
  return (
    <p className={`${styles.alert} ${className ?? ""}`}>
      <WarnIcon />
      <span>
        Attention, {subject} contient{" "}
        {hits.map((h, i) => {
          const sep = i === 0 ? "" : i === hits.length - 1 ? " et " : ", ";
          // the ingredients, unless the only one is the allergen itself (« Moutarde »)
          const own = h.ingredients.length === 1 && h.ingredients[0].toLocaleLowerCase("fr").startsWith(h.noun.toLocaleLowerCase("fr"));
          return (
            <Fragment key={h.id}>
              {sep}
              {h.article && `${h.article} `}
              <strong>{h.noun}</strong>
              {!own && <span className={styles.from}> ({h.ingredients.join(", ")})</span>}
            </Fragment>
          );
        })}
        .
      </span>
    </p>
  );
}

/** Menu card: the triangle alone, the sentence as its tooltip and for screen readers. */
export function AllergenMark({ subject, hits }: { subject: string; hits: AllergenHit[] }) {
  if (!hits.length) return null;
  const text = `Attention, ${subject} contient ${hitsText(hits)}`;
  return (
    // one name for screen readers (role img), the same sentence as the tooltip
    <span className={styles.mark} role="img" aria-label={text} title={text}>
      <WarnIcon size={14} />
    </span>
  );
}

/** Mon Kaddy row: « contient du gluten » under the product name. */
export function AllergenNote({ hits }: { hits: AllergenHit[] }) {
  if (!hits.length) return null;
  return (
    <span className={styles.note}>
      <WarnIcon size={12} />
      <span>
        <span className={styles.srOnly}>Attention, </span>contient {hitsText(hits)}
      </span>
    </span>
  );
}
