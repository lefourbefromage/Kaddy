"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons/Icon";
import { drawMenuImage, shareMenuImage, type ShareOutcome, type ShareWeek } from "./menuImage";
import styles from "./menu.module.css";

const FEEDBACK: Partial<Record<ShareOutcome | "error", { short: string; spoken: string }>> = {
  copied: { short: "Image copiée", spoken: "Image du menu copiée, tu peux la coller dans ta conversation." },
  downloaded: { short: "Image téléchargée", spoken: "Image du menu téléchargée." },
  error: { short: "Partage impossible", spoken: "Le partage du menu n’a pas marché, réessaie." },
};

/**
 * "Partager": the displayed week as a picture, sent through the share sheet or the clipboard.
 * On success a little picture of the menu flies out of the icon, and once copied or downloaded
 * the icon turns into a tick and the label says so for 3 s; on failure the button shakes.
 */
export function ShareMenuButton({
  week,
  filename,
  ready,
  compact = false,
}: {
  week: ShareWeek;
  filename: string;
  ready: boolean;
  /** Mobile: round icon-only button (the feedback is still spoken). */
  compact?: boolean;
}) {
  const [feedback, setFeedback] = useState<ShareOutcome | "error" | null>(null);
  const [busy, setBusy] = useState(false);
  // Bumped on each success: a new key replays the flying picture even when the outcome repeats.
  const [sent, setSent] = useState(0);
  // The button shakes on a failure (a class, not a new key: remounting it would drop the focus).
  const [shaking, setShaking] = useState(false);
  // The label only rises once it has changed: not on the first render of the page.
  const [used, setUsed] = useState(false);
  // Drawn ahead of the click: Safari only shares or copies while the tap is still "fresh".
  const cache = useRef<{ week: ShareWeek; blob: Blob } | null>(null);

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const timer = setTimeout(() => {
      drawMenuImage(week)
        .then((blob) => {
          if (alive) cache.current = { week, blob };
        })
        .catch(() => {});
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [week, ready]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 3000);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function share() {
    setBusy(true);
    setUsed(true);
    try {
      const blob = cache.current?.week === week ? cache.current.blob : await drawMenuImage(week);
      const outcome = await shareMenuImage(blob, filename);
      if (outcome !== "cancelled") setSent((n) => n + 1);
      setFeedback(outcome);
    } catch {
      setShaking(true);
      setFeedback("error");
    } finally {
      setBusy(false);
    }
  }

  const message = feedback ? FEEDBACK[feedback] : undefined;
  const ok = feedback === "copied" || feedback === "downloaded";
  return (
    <>
      <button
        type="button"
        className={`${compact ? styles.roundButton : styles.toolButton} ${shaking ? styles.shareShake : ""}`}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) setShaking(false);
        }}
        onClick={share}
        disabled={!ready || busy}
        aria-label={compact ? "Partager le menu" : undefined}
      >
        <span className={styles.shareIcon}>
          {ok ? (
            <Icon key={`ok-${sent}`} name="coche" size={compact ? 20 : 18} className={styles.shareCheck} />
          ) : (
            <Icon name="partager" size={compact ? 20 : 18} />
          )}
          {sent > 0 && <span key={`fly-${sent}`} className={styles.shareFly} aria-hidden="true" />}
        </span>
        {!compact && (
          <span key={message?.short ?? "idle"} className={used ? styles.shareLabel : undefined} aria-hidden={message ? true : undefined}>
            {message?.short ?? "Partager"}
          </span>
        )}
        {!compact && message && <span className={styles.srOnly}>Partager</span>}
      </button>
      <span role="status" aria-live="polite" className={styles.srOnly}>
        {message?.spoken}
      </span>
    </>
  );
}
