import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icons/Icon";
import { WelcomeCards } from "./WelcomeCards";
import styles from "./AuthFrame.module.css";

export type HeadArt = "planifier" | "simplifier" | "cuisiner";

type Props = {
  title: string;
  intro?: ReactNode;
  /**
   * Phone only: the compact yellow header (back, title, illustration) instead of the big one
   * with the pitch and the cards. Every page but /connexion.
   */
  compact?: boolean;
  /** Back button of the compact header (phone). */
  backHref?: string;
  /** Illustration of the compact header (phone). */
  art?: HeadArt;
  /** Below the white block, outside it (the « Installer Kaddy » card on /connexion). */
  after?: ReactNode;
  children: ReactNode;
};

/**
 * The frame shared by the sign-in pages (Figma « Tunnel connexion & foyer · déc. 2026 »).
 * The yellow panel (pitch, three cards) is the same on every page on a desktop.
 */
export function AuthFrame({ title, intro, compact = false, backHref, art, after, children }: Props) {
  return (
    <div className={styles.page} data-compact={compact || undefined}>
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
          <div className={styles.head}>
            {compact && backHref && (
              <Link href={backHref} className={styles.back} aria-label="Retour">
                <Icon name="chevron_gauche" size={22} />
              </Link>
            )}
            <div className={styles.headRow}>
              <div className={styles.headText}>
                <h1 className={styles.title}>{title}</h1>
                {intro && <p className={styles.intro}>{intro}</p>}
              </div>
              {compact && art && (
                <Image
                  src={`/illustrations/connexion-${art}.webp`}
                  alt=""
                  width={420}
                  height={280}
                  preload
                  sizes="120px"
                  className={styles.headArt}
                />
              )}
            </div>
          </div>
          <div className={styles.body}>{children}</div>
        </main>
      </div>

      {after && <div className={styles.after}>{after}</div>}

      <p className={styles.footer}>Kaddy · le menu de la semaine, la liste qui suit</p>
    </div>
  );
}
