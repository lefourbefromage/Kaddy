"use client";

import { useSyncExternalStore } from "react";
import Image from "next/image";
import { InstallSteps } from "@/components/InstallSteps";
import { isIos, openedFromHomeScreen } from "@/lib/install";
import styles from "./InstallHint.module.css";

/**
 * « Installer Kaddy » card (PRODUCT.md, Installation on iPhone): no browser on iOS offers to
 * install a web app on its own, so this card says how. Shown only on an iPhone or iPad, in any
 * browser (Safari, Chrome, Firefox, Edge… all add to the home screen from their Partager menu),
 * while Kaddy is not already open from the home screen. Placed on /connexion, below the white
 * block, and in the Réglages sheet.
 */
export function InstallHint({ className }: { className?: string }) {
  const show = useSyncExternalStore(noop, shouldShow, () => false);
  if (!show) return null;

  return (
    <aside className={`${styles.card} ${className ?? ""}`} aria-labelledby="installer-titre">
      <Image src="/illustrations/app-icon.webp" alt="" width={128} height={128} className={styles.icon} />
      <div className={styles.text}>
        <h2 id="installer-titre" className={styles.title}>
          Installe Kaddy sur ton iPhone
        </h2>
        <InstallSteps />
        <p className={styles.note}>Kaddy s’ouvrira en plein écran, comme une app.</p>
      </div>
    </aside>
  );
}

function noop() {
  return () => {};
}

const shouldShow = () => isIos() && !openedFromHomeScreen();
