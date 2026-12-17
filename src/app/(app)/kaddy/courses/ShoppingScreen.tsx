"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useHouseholdId } from "@/components/HouseholdProvider";
import { useKaddy } from "@/components/KaddyProvider";
import { Icon } from "@/components/icons/Icon";
import { Modal } from "@/components/Modal";
import { Bouton } from "@/components/ui/Bouton";
import { checkOf, setCheck, type KaddyAisle, type KaddyItem } from "@/lib/kaddy";
import { formatQty } from "@/lib/recipes";
import { DESKTOP, useMediaQuery } from "@/lib/useMediaQuery";
import { AddProduct } from "../AddProduct";
import { AisleIcon, aisleTitle, sourcesLabel } from "../KaddyScreen";
import styles from "../kaddy.module.css";

const RECAP_LIMIT = 5; // rows per aisle in the recap before « … et N autres »

const rayonVars = (a: KaddyAisle) => ({ "--rayon": `var(--kd-aisle-${a.id})` }) as React.CSSProperties;

/**
 * Mon Kaddy, shopping mode and recap (Figma « Desktop · Mon Kaddy · Courses » 67:1346,
 * « · Récap » 67:1516, « Mobile · Mon Kaddy · Courses » 142:1429). Ticks are shared live
 * (one document per item, see lib/kaddy.ts); a ticked row stays in place, struck through.
 */
export function ShoppingScreen() {
  const householdId = useHouseholdId();
  const router = useRouter();
  const { weekId, aisles, checked, total, done, catalog, own } = useKaddy();
  const desktop = useMediaQuery(DESKTOP);
  const [recap, setRecap] = useState(false);
  const [adding, setAdding] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const chips = useRef<HTMLDivElement>(null);
  // An aisle picked in the nav stays current until the user scrolls by hand: the last aisles
  // may already be in view (the page cannot scroll further), so the observer would never pick them.
  const picked = useRef<string | null>(null);

  // The aisle in view drives the aisle list / chips.
  useEffect(() => {
    if (!aisles || recap) return;
    const seen = new Set<string>();
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = e.target.id.replace("rayon-", "");
          if (e.isIntersecting) seen.add(id);
          else seen.delete(id);
        }
        const first = aisles.find((a) => seen.has(a.id));
        if (first && !picked.current) setCurrent(first.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    for (const a of aisles) {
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
  }, [aisles, recap]);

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

  const qtyOf = (item: KaddyItem) => {
    const more = !checked.has(item.itemKey) ? item.topUp?.more : undefined;
    return formatQty(more ?? item.qty, item.unit);
  };
  const countIn = (a: KaddyAisle) => a.items.filter((i) => checked.has(i.itemKey)).length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  const checkbox = (item: KaddyItem, compact = false) => {
    const qty = qtyOf(item);
    const on = checked.has(item.itemKey);
    return (
      <label className={compact ? styles.recapRow : styles.checkRow} data-checked={on || undefined}>
        <input
          type="checkbox"
          className={styles.checkInput}
          checked={on}
          onChange={() => toggle(item)}
          aria-label={qty ? `${item.name}, ${qty}` : item.name}
        />
        <span className={styles.checkBox} aria-hidden="true">
          <Icon name="coche" size={16} />
        </span>
        <span className={styles.rowText}>
          <span className={styles.rowName}>{item.name}</span>
          {!compact && (
            <span className={item.sources.every((s) => s.id.startsWith("extra:")) ? styles.rowExtra : styles.rowSrc}>
              {item.topUp && !on ? `encore ${qty} · déjà ${formatQty(item.topUp.takenQty, item.unit) || "pris"}` : sourcesLabel(item)}
            </span>
          )}
        </span>
        {qty && <span className={styles.checkQty}>{qty}</span>}
      </label>
    );
  };

  if (!aisles) return <p className={styles.loading}>Chargement de la liste…</p>;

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
          <Image src="/illustrations/titre-mon-kaddy.webp" alt="" width={401} height={280} className={styles.recapArt} />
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
        <div className={styles.recapActions}>
          <Bouton variante="secondaire" taille="L" onClick={() => setRecap(false)}>
            Retour aux courses
          </Bouton>
          <Bouton variante="primaire" taille="L" icone="coche" onClick={() => router.push("/kaddy")}>
            C’est bon, terminer
          </Bouton>
        </div>
      </div>
    );
  }

  const nav = desktop ? (
    <nav className={styles.shopNav} aria-label="Rayons">
      {aisles.map((a) => {
        const n = countIn(a);
        return (
          <a
            key={a.id}
            href={`#rayon-${a.id}`}
            className={styles.shopNavItem}
            aria-current={current === a.id ? "location" : undefined}
            onClick={() => pick(a.id)}
            data-done={n === a.items.length || undefined}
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
      {aisles.map((a) => (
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
      {aisles.map((a) => (
        <section key={a.id} id={`rayon-${a.id}`} className={styles.shopAisle} aria-labelledby={`rayon-${a.id}-t`} style={rayonVars(a)}>
          <h2 id={`rayon-${a.id}-t`} className={styles.shopAisleHead}>
            <AisleIcon aisle={a} size={32} />
            <span className={styles.aisleName}>{aisleTitle(a)}</span>
            <span className={styles.shopAisleCount}>
              {countIn(a)} / {a.items.length}
            </span>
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
          onAdded={() => setAdding(false)}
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
    </div>
  );
}
