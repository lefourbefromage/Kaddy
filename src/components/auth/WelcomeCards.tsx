"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./AuthFrame.module.css";

const CARDS = [
  { src: "/illustrations/connexion-planifier.webp", top: "Planifier", bottom: "le menu" },
  { src: "/illustrations/connexion-simplifier.webp", top: "Simplifier", bottom: "les courses" },
  { src: "/illustrations/connexion-cuisiner.webp", top: "Cuisiner", bottom: "sereinement" },
];
const STEP_MS = 4000;

/**
 * The three glass cards of the yellow panel. The active card (shadow, opaque) moves on slowly;
 * on a phone the row scrolls to it. Paused while touched, hovered or while a field of the page
 * has focus; no auto-advance under prefers-reduced-motion (the row stays scrollable by hand).
 */
export function WelcomeCards() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const rowRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const focusIn = (e: FocusEvent) => {
      if (e.target instanceof HTMLInputElement) setPaused(true);
    };
    const focusOut = (e: FocusEvent) => {
      if (e.target instanceof HTMLInputElement) setPaused(false);
    };
    document.addEventListener("focusin", focusIn);
    document.addEventListener("focusout", focusOut);
    return () => {
      document.removeEventListener("focusin", focusIn);
      document.removeEventListener("focusout", focusOut);
    };
  }, []);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setActive((i) => (i + 1) % CARDS.length), STEP_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  // On a phone the row overflows: bring the active card to the centre, without moving the page.
  useEffect(() => {
    const row = rowRef.current;
    const card = row?.children[active] as HTMLElement | undefined;
    if (!row || !card || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  return (
    <ul
      ref={rowRef}
      className={styles.cards}
      aria-label="Ce que fait Kaddy"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      {CARDS.map((card, i) => (
        <li key={card.top} className={styles.card} data-active={i === active || undefined}>
          <Image src={card.src} alt="" width={420} height={280} className={styles.cardArt} />
          <span className={styles.cardText}>
            <strong>{card.top}</strong> {card.bottom}
          </span>
        </li>
      ))}
    </ul>
  );
}
