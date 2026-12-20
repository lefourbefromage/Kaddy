import { getImageProps } from "next/image";
import styles from "./LoadingCards.module.css";

/**
 * Placeholder cards while a screen waits for Firestore (slow on a phone network):
 * the page never looks empty or broken, and the line says what is coming.
 */
export function LoadingCards({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <p className={styles.label}>
        <span className={styles.spinner} aria-hidden="true" />
        {label}
      </p>
      <div className={styles.cards} aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className={styles.card} style={{ animationDelay: `${i * 160}ms` }}>
            <span className={styles.lineTitle} />
            <span className={styles.lineSub} />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Whole-page wait, before any screen can draw (the signed-in household is being checked):
 * the Kaddy cart doing the shopping, above the line. Under prefers-reduced-motion the
 * <picture> serves the still first frame instead, so the 1 MB loop is never fetched.
 */
export function LoadingScreen({ label }: { label: string }) {
  const common = { alt: "", width: 246, height: 164, unoptimized: true };
  const { props: still } = getImageProps({ ...common, src: "/illustrations/connexion-simplifier-fixe.webp" });
  const { props: moving } = getImageProps({ ...common, src: "/illustrations/connexion-simplifier-anime.webp" });
  return (
    <div className={styles.screen} role="status" aria-live="polite">
      <div className={styles.screenInner}>
        <picture>
          <source media="(prefers-reduced-motion: reduce)" srcSet={still.src} />
          {/* eslint-disable-next-line jsx-a11y/alt-text -- alt="" comes from the props */}
          <img {...moving} className={styles.screenArt} />
        </picture>
        <p className={styles.screenLabel}>{label}</p>
      </div>
    </div>
  );
}
