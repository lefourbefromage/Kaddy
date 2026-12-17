import type { Metadata } from "next";
import Image from "next/image";
import { SignInForm } from "./SignInForm";
import { WelcomeCards } from "./WelcomeCards";
import styles from "./connexion.module.css";

export const metadata: Metadata = { title: "Connexion" };

// Figma « Desktop · Connexion » (63:1158) and « Mobile · Connexion » (143:1312).
export default function ConnexionPage() {
  return (
    <div className={styles.page}>
      <div className={styles.logo}>
        <Image src="/illustrations/app-icon.webp" alt="" width={128} height={128} preload className={styles.logoIcon} />
        <span className={styles.logoName}>Kaddy</span>
      </div>

      <div className={styles.frame}>
        <section className={styles.panel} aria-labelledby="accroche">
          <Image src="/illustrations/connexion-gribouillis-gauche.webp" alt="" width={600} height={600} className={styles.scribbleLeft} />
          <Image src="/illustrations/connexion-gribouillis-droite.webp" alt="" width={1060} height={706} className={styles.scribbleRight} />
          <Image src="/illustrations/connexion-gribouillis-bas.webp" alt="" width={1000} height={333} className={styles.scribbleBottom} />
          <div className={styles.pitch}>
            <p className={styles.badge}>
              Bienvenue sur <strong>Kaddy</strong>
            </p>
            <p id="accroche" className={styles.tagline}>
              On mange quoi ce soir&nbsp;?
            </p>
            <p className={styles.lede}>Le menu de la semaine, la liste de courses qui suit, partagée en direct avec le foyer.</p>
          </div>
          <WelcomeCards />
        </section>

        <main className={styles.formSide}>
          <h1 className={styles.title}>Se connecter</h1>
          <p className={styles.intro}>Un compte pour tout le foyer.</p>
          <SignInForm />
          <p className={styles.note}>Pas encore de foyer&nbsp;? Demande le mot de passe à qui l’a créé.</p>
        </main>
      </div>

      <p className={styles.footer}>Kaddy · le menu de la semaine, la liste qui suit</p>
    </div>
  );
}
