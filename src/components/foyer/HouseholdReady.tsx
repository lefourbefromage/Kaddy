import type { CreatedHousehold } from "@/lib/foyerTypes";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { InviteCode } from "@/components/foyer/InviteCode";
import { Bouton } from "@/components/ui/Bouton";
import styles from "@/components/auth/authForm.module.css";

/**
 * « Ton foyer est prêt ! » (Figma « Foyer · Foyer créé (code) »): shown once a household is created,
 * from « Créer ton foyer » or right after « Crée ton foyer » at sign-up (`justSignedUp` adds the email note).
 */
export function HouseholdReady({ created, justSignedUp = false }: { created: CreatedHousehold; justSignedUp?: boolean }) {
  return (
    <AuthFrame title="Ton foyer est prêt !" intro={`${created.name} · invite les autres avec ce code.`} compact art="cuisiner">
      <div className={styles.form}>
        <InviteCode code={created.invite.code} householdName={created.name} />
        <p className={styles.note}>
          Le lien d’invitation ouvre Kaddy avec le code déjà rempli. Le code reste valable 7&nbsp;jours&nbsp;; tu peux en
          générer un nouveau à tout moment dans Réglages › Mon foyer, l’ancien ne marche alors plus.
        </p>
        <p className={styles.info}>
          Partage-le seulement avec les personnes de ton foyer&nbsp;: avec ce code, on voit et on modifie votre menu et
          votre liste.
        </p>
        {justSignedUp && (
          <p className={styles.note}>
            On t’a aussi envoyé un e-mail pour confirmer ton adresse. Tu peux le faire plus tard.
          </p>
        )}
        <Bouton href="/menu" variante="primaire" taille="L" className={styles.submit}>
          Aller à mon menu
        </Bouton>
      </div>
    </AuthFrame>
  );
}
