"use client";

import { Icon } from "@/components/icons/Icon";
import styles from "@/components/auth/authForm.module.css";

/**
 * « Partager des recettes avec les autres foyers » when creating a household: the same option as
 * Réglages › Mon foyer, shown here so it is not hidden away. Off by default.
 */
export function ShareRecipesOption({ checked, onChange }: { checked: boolean; onChange: (share: boolean) => void }) {
  return (
    <div className={styles.share}>
      <label className={styles.remember}>
        <input
          type="checkbox"
          className={styles.rememberInput}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby="partage-recettes-note"
        />
        <span className={styles.rememberBox} aria-hidden="true">
          <Icon name="coche" size={16} />
        </span>
        Partager des recettes avec les autres foyers
      </label>
      <p id="partage-recettes-note" className={styles.shareNote}>
        Tu choisiras ensuite, recette par recette, celles que les autres foyers peuvent voir et copier. Modifiable dans Mon
        foyer.
      </p>
    </div>
  );
}
