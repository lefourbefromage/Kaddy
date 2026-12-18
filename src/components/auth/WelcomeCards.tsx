"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import styles from "./AuthFrame.module.css";

type Card = { src: string; animated?: string; top: string; bottom: string };

// `animated`: loop played only while the card is active (4 s for Planifier, 2 s for Simplifier,
// 1.7 s for Cuisiner, repeated until the next card); `src` is its first frame.
const CARDS: Card[] = [
  {
    src: "/illustrations/connexion-planifier-fixe.webp",
    animated: "/illustrations/connexion-planifier-anime.webp",
    top: "Planifier",
    bottom: "le menu",
  },
  {
    src: "/illustrations/connexion-simplifier-fixe.webp",
    animated: "/illustrations/connexion-simplifier-anime.webp",
    top: "Simplifier",
    bottom: "les courses",
  },
  {
    src: "/illustrations/connexion-cuisiner-fixe.webp",
    animated: "/illustrations/connexion-cuisiner-anime.webp",
    top: "Cuisiner",
    bottom: "sereinement",
  },
];
const STEP_MS = 4000;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
function prefersReducedMotion() {
  return window.matchMedia(REDUCED_MOTION).matches;
}

/**
 * The three glass cards of the yellow panel. The active card (shadow, opaque) moves on slowly;
 * on a phone the row scrolls to it. Paused while touched, hovered or while a field of the page
 * has focus; no auto-advance under prefers-reduced-motion (the row stays scrollable by hand).
 */
export function WelcomeCards() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  // Index of the card whose animated illustration has loaded: its still frame is then hidden,
  // since both are transparent and the still pose would show through the moving one.
  const [animatedReady, setAnimatedReady] = useState<number | null>(null);
  // Animated illustrations stay on their first frame under prefers-reduced-motion
  // (and on the server, where the preference is unknown).
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, () => true);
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
    if (paused || reducedMotion) return;
    const id = window.setInterval(() => {
      setActive((i) => (i + 1) % CARDS.length);
      setAnimatedReady(null); // the next loop is a fresh mount: keep its still frame until it loads
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [paused, reducedMotion]);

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
      {CARDS.map((card, i) => {
        const playing = Boolean(card.animated) && i === active && !reducedMotion;
        return (
          <li key={card.top} className={styles.card} data-active={i === active || undefined}>
            <span className={styles.cardArt}>
              <Image
                src={card.src}
                alt=""
                width={420}
                height={280}
                className={styles.cardArtImage}
                data-hidden={(playing && animatedReady === i) || undefined}
              />
              {playing && card.animated && (
                // Mounted only while active, over the still frame, so it never shows a blank card.
                <Image
                  src={card.animated}
                  alt=""
                  width={492}
                  height={328}
                  unoptimized
                  onLoad={() => setAnimatedReady(i)}
                  className={`${styles.cardArtImage} ${styles.cardArtAnimated}`}
                />
              )}
            </span>
            <span className={styles.cardText}>
              <strong>{card.top}</strong> {card.bottom}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
