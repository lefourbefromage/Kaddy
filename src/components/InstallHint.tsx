"use client";

import { useSyncExternalStore } from "react";
import Image from "next/image";
import { Icon } from "@/components/icons/Icon";
import styles from "./InstallHint.module.css";

/**
 * « Installer Kaddy » card (PRODUCT.md, Installation on iPhone): Safari on iOS never offers to
 * install a web app, so this card says how. Shown only on an iPhone or iPad, in Safari, while
 * Kaddy is not already open from the home screen. Placed on /connexion and in the Réglages sheet.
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
        <ol className={styles.steps}>
          <li>
            Touche <Icon name="partager" size={18} className={styles.inline} label="Partager" /> en bas de Safari
            (dans le menu «&nbsp;…&nbsp;» si tu ne le vois pas).
          </li>
          <li>Choisis «&nbsp;Sur l’écran d’accueil&nbsp;», puis «&nbsp;Ajouter&nbsp;».</li>
        </ol>
        <p className={styles.note}>Kaddy s’ouvrira en plein écran, comme une app.</p>
      </div>
    </aside>
  );
}

function noop() {
  return () => {};
}

function shouldShow() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const installed = nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  if (installed) return false;
  const ua = nav.userAgent;
  // iPadOS presents itself as a Mac: tell it apart by its touch screen.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  // Other iOS browsers (Chrome, Firefox, Edge…) carry their own tag in the user agent.
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|DuckDuckGo/.test(ua);
  return ios && safari;
}
