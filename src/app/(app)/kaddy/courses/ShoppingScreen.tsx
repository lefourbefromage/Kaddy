"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { useHouseholdId } from "@/components/HouseholdProvider";
import { useKaddy } from "@/components/KaddyProvider";
import { AllergenNote, useAllergenPrefs } from "@/components/AllergenAlert";
import { Icon } from "@/components/icons/Icon";
import { allergensIn } from "@/lib/allergens";
import { Modal } from "@/components/Modal";
import { Bouton } from "@/components/ui/Bouton";
import { Qty } from "@/components/Qty";
import { showQty } from "@/lib/recipes";
import { showQtyOf } from "@/lib/spoons";
import { checkOf, setCheck, type KaddyAisle, type KaddyItem } from "@/lib/kaddy";
import { DESKTOP, useMediaQuery } from "@/lib/useMediaQuery";
import { AddProduct } from "../AddProduct";
import { AisleIcon, aisleTitle, sourcesLabel } from "../KaddyScreen";
import styles from "../kaddy.module.css";
import { ArrivalsToast, showRow, useArrivals } from "./Arrivals";

const RECAP_LIMIT = 5; // rows per aisle in the recap before « … et N autres »
const SINK_DELAY = 700; // ms between the last tick of an aisle and the aisle moving down (the tick reads first)
const CELEBRATION_MS = 1800; // « Tout est dans le caddie ! » before the recap
const REDUCED = "(prefers-reduced-motion: reduce)";

const rayonVars = (a: KaddyAisle) =>
  ({ "--rayon": `var(--kd-aisle-${a.id})`, viewTransitionName: `rayon-${a.id}` }) as React.CSSProperties;

const isDone = (a: KaddyAisle, checked: Set<string>) => a.items.length > 0 && a.items.every((i) => checked.has(i.itemKey));

/** Moves the aisles with a view transition where there is one (none under reduced motion). */
function moveAisles(apply: () => void) {
  if (!document.startViewTransition || window.matchMedia(REDUCED).matches) return apply();
  document.startViewTransition(() => flushSync(apply));
}

const CONFETTI_COLOURS = [
  "--kd-violet-casquette",
  "--kd-jaune-cta",
  "--kd-aisle-viandes-volailles-dot",
  "--kd-aisle-fruits-legumes-dot",
  "--kd-aisle-boissons-dot",
  "--kd-aisle-friandises-dot",
];
const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  "--a": `${i * 20 + (i % 2) * 7}deg`,
  "--d": `${120 + (i % 3) * 45}px`,
  "--r": `${(i * 67) % 360}deg`,
  "--c": `var(${CONFETTI_COLOURS[i % CONFETTI_COLOURS.length]})`,
})) as React.CSSProperties[];

/** The whole list is ticked: mascot, confetti in aisle colours, then the recap. */
function Celebration({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, CELEBRATION_MS);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className={styles.fete} role="status">
      <div className={styles.feteStage}>
        <span className={styles.feteBurst} aria-hidden="true">
          {CONFETTI.map((style, i) => (
            <span key={i} className={styles.confetti} style={style} />
          ))}
        </span>
        <Image src="/illustrations/kaddy-termine.webp" alt="" width={480} height={320} loading="eager" className={styles.feteArt} />
      </div>
      <p className={styles.feteTitle}>Tout est dans le caddie !</p>
    </div>
  );
}

/**
 * Mon Kaddy, shopping mode and recap (Figma « Desktop · Mon Kaddy · Courses » 67:1346,
 * « · Récap » 67:1516, « Mobile · Mon Kaddy · Courses » 142:1429). Ticks are shared live
 * (one document per item, see lib/kaddy.ts); a ticked row stays in place, struck through.
 */
export function ShoppingScreen() {
  const householdId = useHouseholdId();
  const { weekId, aisles, checked, total, done, catalog, own } = useKaddy();
  const allergenPrefs = useAllergenPrefs();
  const desktop = useMediaQuery(DESKTOP);
  const calm = useMediaQuery(REDUCED);
  const [recap, setRecap] = useState(false);
  const [party, setParty] = useState(false);
  const [adding, setAdding] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const chips = useRef<HTMLDivElement>(null);
  // An aisle picked in the nav stays current until the user scrolls by hand: the last aisles
  // may already be in view (the page cannot scroll further), so the observer would never pick them.
  const picked = useRef<string | null>(null);
  // Rows another member (or the menu) adds while this phone is in the shop.
  const news = useArrivals(aisles, checked);

  // Finished aisles sink to the bottom of the list, a beat after their last tick (and come back
  // up if a row is unticked). On opening, the list is sorted at once.
  const doneNow = (aisles ?? []).filter((a) => isDone(a, checked)).map((a) => a.id).join(" ");
  const allDone = !!aisles && aisles.every((a) => isDone(a, checked));
  const [sunk, setSunk] = useState<string | null>(null);
  // On opening, and on the last tick of the list: at once. The celebration then covers the
  // screen, and a view transition would draw the aisles above it.
  if (aisles && sunk !== doneNow && (sunk === null || allDone)) setSunk(doneNow);
  useEffect(() => {
    if (sunk === null || sunk === doneNow || allDone) return;
    const t = setTimeout(() => moveAisles(() => setSunk(doneNow)), SINK_DELAY);
    return () => clearTimeout(t);
  }, [doneNow, sunk, allDone]);
  const ordered = useMemo(() => {
    if (!aisles) return null;
    const down = new Set(sunk?.split(" "));
    return [...aisles.filter((a) => !down.has(a.id)), ...aisles.filter((a) => down.has(a.id))];
  }, [aisles, sunk]);

  // The last tick (here or on another phone) completes the list: celebration, then the recap.
  const complete = total > 0 && done === total;
  const [wasComplete, setWasComplete] = useState<boolean | null>(null);
  if (aisles && wasComplete !== complete) {
    setWasComplete(complete);
    if (wasComplete === false && complete && !recap) {
      if (calm) setRecap(true);
      else setParty(true);
    }
  }
  const endParty = useCallback(() => {
    setParty(false);
    setRecap(true);
  }, []);
  // The recap opens at its top, whatever the scroll of the list.
  useEffect(() => {
    if (recap) window.scrollTo(0, 0);
  }, [recap]);

  // The aisle in view drives the aisle list / chips.
  useEffect(() => {
    if (!ordered || recap) return;
    const seen = new Set<string>();
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = e.target.id.replace("rayon-", "");
          if (e.isIntersecting) seen.add(id);
          else seen.delete(id);
        }
        const first = ordered.find((a) => seen.has(a.id));
        if (first && !picked.current) setCurrent(first.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    for (const a of ordered) {
      const el = document.getElementById(`rayon-${a.id}`);
      if (el) obs.observe(el);
    }
    const release = () => (picked.current = null);
    const events = ["wheel", "touchmove", "keydown"] as const;
    for (const ev of events) window.addEventListener(ev, release, { passive: true });
    return () => {
      obs.disconnect();
      for (const ev of events) window.removeEventListener(ev, release);
    };
  }, [ordered, recap]);

  useEffect(() => {
    if (!current || desktop) return;
    chips.current?.querySelector(`[data-rayon="${current}"]`)?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [current, desktop]);

  const pick = (id: string) => {
    picked.current = id;
    setCurrent(id);
  };

  const toggle = (item: KaddyItem) =>
    setCheck(householdId, weekId, item.itemKey, checked.has(item.itemKey) ? { checked: false, at: null } : checkOf(item));

  const qtyOf = (item: KaddyItem) => (!checked.has(item.itemKey) ? item.topUp?.more : undefined) ?? item.qty;
  const countIn = (a: KaddyAisle) => a.items.filter((i) => checked.has(i.itemKey)).length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  const checkbox = (item: KaddyItem, compact = false) => {
    const toBuy = qtyOf(item);
    const qty = showQty(toBuy, item.unit);
    const on = checked.has(item.itemKey);
    const isNew = !compact && news.fresh.has(item.itemKey);
    return (
      <label
        className={compact ? styles.recapRow : styles.checkRow}
        data-checked={on || undefined}
        data-nouveau={isNew || undefined}
        data-item={compact ? undefined : item.itemKey}
      >
        <input
          type="checkbox"
          className={styles.checkInput}
          checked={on}
          onChange={() => toggle(item)}
          aria-label={[item.name, showQtyOf(item.name, toBuy, item.unit), isNew && "nouveau"].filter(Boolean).join(", ")}
        />
        <span className={styles.checkBox} aria-hidden="true">
          <Icon name="coche" size={16} />
        </span>
        <span className={styles.rowText}>
          <span className={styles.rowName}>
            {item.name}
            {isNew && (
              <span className={styles.newTag} aria-hidden="true">
                nouveau
              </span>
            )}
          </span>
          {!compact && (
            <span className={item.sources.every((s) => s.id.startsWith("extra:")) ? styles.rowExtra : styles.rowSrc}>
              {item.topUp && !on ? `encore ${qty} · déjà ${showQty(item.topUp.takenQty, item.unit) || "pris"}` : sourcesLabel(item)}
            </span>
          )}
          <AllergenNote hits={allergensIn([item.name], allergenPrefs)} />
        </span>
        {qty && <span className={styles.checkQty}><Qty name={item.name} qty={toBuy} unit={item.unit} /></span>}
      </label>
    );
  };

  if (!aisles || !ordered) return <p className={styles.loading}>Chargement de la liste…</p>;

  // Always mounted, so the announcement is read even while the toast appears.
  const alert = (
    <>
      <p className={styles.srOnly} role="status" aria-live="polite">
        {news.announce}
      </p>
      <ArrivalsToast
        aisles={aisles}
        pending={news.pending}
        onClose={news.acknowledge}
        onShow={(itemKey) => {
          news.acknowledge();
          setRecap(false);
          // after the list is back on screen (from the recap)
          requestAnimationFrame(() => requestAnimationFrame(() => showRow(itemKey)));
        }}
      />
    </>
  );

  if (recap) {
    const all = done === total;
    return (
      <div className={styles.recap}>
        <section className={styles.recapBanner} aria-labelledby="recap-titre">
          <div>
            <p className={styles.recapCount}>
              {done} / {total}
            </p>
            <h1 id="recap-titre" className={styles.recapTitle}>
              {all ? "Tout est dans le caddie !" : `Encore ${total - done} à prendre`}
            </h1>
            <p className={styles.recapText}>
              Jette un œil à la liste avant la caisse : une case cochée par erreur se décoche ici.
            </p>
          </div>
          <Image src="/illustrations/kaddy-termine.webp" alt="" width={480} height={320} className={styles.recapArt} />
        </section>
        <div className={styles.recapGrid}>
          {aisles.map((a) => {
            const rows = a.items.filter((i) => checked.has(i.itemKey));
            const missing = a.items.filter((i) => !checked.has(i.itemKey));
            if (!rows.length && !missing.length) return null;
            const shown = [...missing, ...rows].slice(0, RECAP_LIMIT);
            const rest = a.items.length - shown.length;
            return (
              <section key={a.id} className={styles.recapAisle} aria-label={aisleTitle(a)}>
                <h2 className={styles.recapAisleHead}>
                  <AisleIcon aisle={a} size={28} />
                  {aisleTitle(a)}
                </h2>
                <ul>
                  {shown.map((item) => (
                    <li key={item.itemKey}>{checkbox(item, true)}</li>
                  ))}
                </ul>
                {rest > 0 && <p className={styles.recapMore}>… et {rest} autre{rest > 1 ? "s" : ""}</p>}
              </section>
            );
          })}
        </div>
        {/* fixed at the bottom, on one line: short labels on a phone */}
        <div className={styles.recapActions}>
          <Bouton variante="secondaire" taille="L" icone="chevron_gauche" onClick={() => setRecap(false)} className={styles.recapAction}>
            {desktop ? "Retour aux courses" : "Retour"}
          </Bouton>
          <Bouton variante="primaire" taille="L" icone="coche" href="/kaddy" className={styles.recapAction}>
            {desktop ? "C’est bon, terminer" : "Terminer"}
          </Bouton>
        </div>
        {alert}
      </div>
    );
  }

  const nav = desktop ? (
    <nav className={styles.shopNav} aria-label="Rayons">
      {ordered.map((a) => {
        const n = countIn(a);
        return (
          <a
            key={a.id}
            href={`#rayon-${a.id}`}
            className={styles.shopNavItem}
            aria-current={current === a.id ? "location" : undefined}
            onClick={() => pick(a.id)}
            data-done={n === a.items.length || undefined}
            style={{ viewTransitionName: `nav-${a.id}` }}
          >
            <AisleIcon aisle={a} size={28} />
            <span className={styles.shopNavName}>{aisleTitle(a)}</span>
            <span className={styles.shopNavCount}>
              {n}/{a.items.length}
            </span>
          </a>
        );
      })}
    </nav>
  ) : (
    <nav className={styles.chips} aria-label="Rayons" ref={chips}>
      {ordered.map((a) => (
        <a
          key={a.id}
          href={`#rayon-${a.id}`}
          data-rayon={a.id}
          className={styles.chip}
          aria-current={current === a.id ? "location" : undefined}
          onClick={() => pick(a.id)}
        >
          {aisleTitle(a)}
        </a>
      ))}
    </nav>
  );

  const progress = (
    <div
      role="progressbar"
      aria-label="Articles dans le caddie"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      className={styles.track}
    >
      <span className={styles.bar} style={{ width: `${pct}%` }} />
    </div>
  );

  const blocks = (
    <div className={styles.shopAisles}>
      {ordered.map((a) => (
        <section key={a.id} id={`rayon-${a.id}`} className={styles.shopAisle} aria-labelledby={`rayon-${a.id}-t`} style={rayonVars(a)}>
          <h2 id={`rayon-${a.id}-t`} className={styles.shopAisleHead}>
            <AisleIcon aisle={a} size={32} />
            <span className={styles.aisleName}>{aisleTitle(a)}</span>
            {isDone(a, checked) ? (
              <span className={styles.shopAisleCount} data-done="">
                <Icon name="coche" size={14} />
                <span className={styles.srOnly}>terminé</span>
              </span>
            ) : (
              <span className={styles.shopAisleCount}>
                {countIn(a)} / {a.items.length}
              </span>
            )}
          </h2>
          <ul className={styles.rows}>
            {a.items.map((item) => (
              <li key={item.itemKey}>{checkbox(item)}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );

  const finish = (
    <Bouton variante="primaire" taille="L" icone="coche" onClick={() => setRecap(true)} className={styles.finish}>
      Terminer les courses
    </Bouton>
  );

  const addDialog = adding && (
    <Modal labelledBy="ajout-titre" onClose={() => setAdding(false)} sheet>
      <div className={styles.addSheet}>
        <div className={styles.addSheetHead}>
          <h2 id="ajout-titre" className={styles.addSheetTitle}>
            Ajouter un produit
          </h2>
          <button type="button" className={styles.addSheetClose} aria-label="Fermer" onClick={() => setAdding(false)}>
            <Icon name="fermer" size={18} />
          </button>
        </div>
        <AddProduct
          householdId={householdId}
          weekId={weekId}
          catalog={catalog}
          own={own}
          placeholder="« 2 pots de crème », « papier toilette »…"
          onAdded={(_, itemKey) => {
            news.ownAdded(itemKey);
            setAdding(false);
          }}
        />
      </div>
    </Modal>
  );

  if (desktop) {
    return (
      <div className={styles.shop}>
        <aside className={styles.shopSide}>
          <h1 className={styles.title}>En courses</h1>
          <p className={styles.shopScore}>
            <span>
              {done} / {total}
            </span>
            {progress}
          </p>
          {nav}
          <Bouton variante="primaire" taille="L" icone="ajouter" onClick={() => setAdding(true)} className={styles.shopAdd}>
            Ajouter un produit
          </Bouton>
        </aside>
        <div className={styles.shopMain}>
          <div className={styles.shopTop}>
            <p className={styles.sub}>{pct} % dans le caddie</p>
            <Link href="/kaddy" className={styles.roundButton} aria-label="Quitter le mode courses">
              <Icon name="fermer" size={18} />
            </Link>
          </div>
          {blocks}
          <div className={styles.finishBar}>{finish}</div>
        </div>
        {addDialog}
        {alert}
        {party && <Celebration onDone={endParty} />}
      </div>
    );
  }

  return (
    <div className={styles.shopMobile}>
      <div className={styles.shopHead}>
        <div className={styles.head}>
          <div>
            <h1 className={styles.title}>En courses</h1>
            <p className={styles.sub}>
              {done} sur {total} · encore {total - done}
            </p>
          </div>
          <span className={styles.headActions}>
            <button type="button" className={styles.roundButton} aria-label="Ajouter un produit" onClick={() => setAdding(true)}>
              <Icon name="ajouter" size={20} />
            </button>
            <Link href="/kaddy" className={styles.roundButton} aria-label="Quitter le mode courses">
              <Icon name="fermer" size={18} />
            </Link>
          </span>
        </div>
        {progress}
        {nav}
      </div>
      {blocks}
      <div className={styles.bottomBar}>{finish}</div>
      {addDialog}
      {alert}
      {party && <Celebration onDone={endParty} />}
    </div>
  );
}
