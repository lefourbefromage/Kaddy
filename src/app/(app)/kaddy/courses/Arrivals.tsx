"use client";

import { useState } from "react";
import { Icon } from "@/components/icons/Icon";
import { rowKeysOf, type KaddyAisle } from "@/lib/kaddy";
import { aisleTitle } from "../KaddyScreen";
import { arrivals, arrivalsText, momentOf, type ListMoment } from "../kaddyModel";
import styles from "../kaddy.module.css";

const SEEN_MS = 10000; // a row stays highlighted this long after « Voir » or ×, unless ticked sooner

/**
 * Shopping mode: rows that reach the list after it was opened (a Hors menu item added from home,
 * a menu change, a tick that comes back to buy). Nothing on first load, nothing for rows that
 * leave, nothing for what this phone adds itself (`ownAdded`). Each list change from onSnapshot
 * gives new `aisles`, compared during render with the last ones (no effect, no extra paint).
 */
export function useArrivals(aisles: KaddyAisle[] | null, checked: Set<string>) {
  const [last, setLast] = useState<KaddyAisle[] | null>(null);
  const [before, setBefore] = useState<ListMoment | null>(null);
  const [own, setOwn] = useState<string[]>([]);
  /** highlighted rows */
  const [fresh, setFresh] = useState<string[]>([]);
  /** rows in the toast, not acknowledged yet */
  const [pending, setPending] = useState<string[]>([]);
  const [announce, setAnnounce] = useState("");

  if (aisles && aisles !== last) {
    setLast(aisles);
    const now = momentOf(aisles, checked);
    const toBuy = (k: string) => now.get(k) === false;
    if (before) {
      const got = arrivals(before, aisles, checked)
        .filter((i) => !rowKeysOf(i).some((k) => own.includes(k)))
        .map((i) => i.itemKey);
      const merge = (list: string[]) => [...list.filter(toBuy), ...got.filter((k) => !list.includes(k))];
      const nextPending = merge(pending);
      setFresh(merge(fresh));
      setPending(nextPending);
      if (got.length) {
        const names = new Map(aisles.flatMap((a) => a.items.map((i) => [i.itemKey, i.name] as const)));
        setAnnounce(`${arrivalsText(nextPending.map((k) => names.get(k) ?? k))}.`);
      }
    }
    // an addition of this phone is spent once its row is to buy (new, merged or back)
    const spent = new Set(aisles.flatMap((a) => a.items.filter((i) => toBuy(i.itemKey)).flatMap(rowKeysOf)));
    if (own.some((k) => spent.has(k))) setOwn(own.filter((k) => !spent.has(k)));
    setBefore(now);
  }

  const acknowledge = () => {
    const seen = pending;
    setPending([]);
    window.setTimeout(() => setFresh((f) => f.filter((k) => !seen.includes(k))), SEEN_MS);
  };

  return {
    fresh: new Set(fresh),
    pending,
    announce,
    acknowledge,
    ownAdded: (itemKey: string) => setOwn((o) => [...o, itemKey]),
  };
}

/** Scrolls to a row of the shopping list and focuses its checkbox. */
export function showRow(itemKey: string) {
  const row = document.querySelector<HTMLElement>(`[data-item="${CSS.escape(itemKey)}"]`);
  if (!row) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  row.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  row.querySelector("input")?.focus({ preventScroll: true });
}

/**
 * « 1 nouvel article : Cotons-tiges · Voir » (same look as the placard toast, Figma 228:1997).
 * It stays until « Voir », × or every new row is ticked or gone: the shopper may be busy.
 * The screen reader hears `announce` from the live region of ShoppingScreen, not this.
 */
export function ArrivalsToast({
  aisles,
  pending,
  onShow,
  onClose,
}: {
  aisles: KaddyAisle[];
  pending: string[];
  onShow: (itemKey: string) => void;
  onClose: () => void;
}) {
  const rows = aisles.flatMap((a) => a.items.filter((i) => pending.includes(i.itemKey)).map((item) => ({ item, aisle: a })));
  if (!rows.length) return null;
  const [first] = rows; // the first in the shop's aisle order
  const byArrival = pending.map((k) => rows.find((r) => r.item.itemKey === k)?.item.name).filter((n): n is string => !!n);
  const sub =
    rows.length === 1
      ? `${first.item.topUp ? "À reprendre" : "Ajouté à la liste"} · ${aisleTitle(first.aisle)}`
      : "Ajoutés pendant tes courses";
  return (
    <div className={`${styles.toast} ${styles.toastShop}`}>
      <span className={styles.toastText}>
        <strong>{arrivalsText(byArrival)}</strong>
        <span>{sub}</span>
      </span>
      <button type="button" className={styles.toastUndo} onClick={() => onShow(first.item.itemKey)}>
        Voir
      </button>
      <button type="button" className={styles.toastClose} aria-label="Masquer l’alerte" onClick={onClose}>
        <Icon name="fermer" size={16} />
      </button>
    </div>
  );
}
