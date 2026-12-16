"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useHousehold, useHouseholdId } from "@/components/HouseholdProvider";
import { Icon } from "@/components/icons/Icon";
import { Bouton } from "@/components/ui/Bouton";
import { AISLES, AISLE_BY_ID, aisleColor, fitArt, fullOrder } from "@/lib/aisles";
import { setAisleOrder } from "@/lib/household";
import styles from "./rayons.module.css";

const DEFAULT_ORDER = AISLES.map((a) => a.id);
const MOVED_MS = 800;
// Near the top or bottom of the screen, a drag scrolls the page (the list is taller than a phone).
const EDGE = 96;

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

export function AisleOrderScreen() {
  const householdId = useHouseholdId();
  const state = useHousehold();
  const saved = fullOrder(state.status === "signedIn" ? (state.household?.aisleOrder ?? []) : []);

  // While dragging, the order lives here; it is written once, on release.
  const [drag, setDrag] = useState<{ id: string; order: string[] } | null>(null);
  const [moved, setMoved] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const listRef = useRef<HTMLOListElement>(null);
  const refocus = useRef<{ id: string; to: number; dir: "up" | "down" } | null>(null);
  const movedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(movedTimer.current), []);

  const order = drag?.order ?? saved;
  const isDefault = saved.join() === DEFAULT_ORDER.join();

  function save(next: string[], id: string) {
    setAisleOrder(householdId, next);
    setMoved(id);
    setAnnounce(`${AISLE_BY_ID.get(id)?.label}, position ${next.indexOf(id) + 1} sur ${next.length}`);
    clearTimeout(movedTimer.current);
    movedTimer.current = window.setTimeout(() => setMoved(null), MOVED_MS);
  }

  function move(from: number, to: number, dir: "up" | "down") {
    if (to < 0 || to >= saved.length) return;
    const next = [...saved];
    const [id] = next.splice(from, 1);
    next.splice(to, 0, id);
    save(next, id);
    refocus.current = { id, to, dir };
  }

  // Once the row has moved in the DOM, keep the focus on its arrow (the other one at either end).
  useEffect(() => {
    const r = refocus.current;
    const row = r && listRef.current?.children[r.to];
    if (!r || row?.getAttribute("data-aisle") !== r.id) return;
    refocus.current = null;
    const wanted = row.querySelector<HTMLButtonElement>(`[data-dir="${r.dir}"]`);
    const other = row.querySelector<HTMLButtonElement>(`[data-dir="${r.dir === "up" ? "down" : "up"}"]`);
    (wanted && !wanted.disabled ? wanted : other)?.focus();
  });

  /* ---------- Pointer drag (mouse, finger, pen) on the handle ---------- */

  function onDragStart(e: PointerEvent<HTMLSpanElement>, id: string) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    setDrag({ id, order: saved });
  }

  // The rest of the gesture is followed on the window, not with pointer capture on the handle:
  // the row moves in the DOM as it is reordered, which drops the capture.
  const latest = useRef({ saved, save });
  useEffect(() => {
    latest.current = { saved, save };
  });
  useEffect(() => {
    if (!drag) return;
    const move = (e: globalThis.PointerEvent) => {
      const list = listRef.current;
      if (!list) return;
      if (e.clientY < EDGE) window.scrollBy(0, -12);
      else if (e.clientY > window.innerHeight - EDGE) window.scrollBy(0, 12);
      // New place = number of other rows whose middle is above the pointer.
      let to = 0;
      [...list.children].forEach((row, i) => {
        if (drag.order[i] === drag.id) return;
        const r = row.getBoundingClientRect();
        if (e.clientY > r.top + r.height / 2) to++;
      });
      if (drag.order.indexOf(drag.id) === to) return;
      const next = drag.order.filter((id) => id !== drag.id);
      next.splice(to, 0, drag.id);
      setDrag({ ...drag, order: next });
    };
    const drop = () => {
      const { saved, save } = latest.current;
      if (drag.order.join() !== saved.join()) save(drag.order, drag.id);
      setDrag(null);
    };
    // An interrupted gesture (call, notification, the browser taking over) drops the drag.
    const cancel = () => setDrag(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
    };
  }, [drag]);

  return (
    <div className={styles.page}>
      <div className={styles.main}>
        <Link href="/kaddy" className={styles.back}>
          <Icon name="chevron_gauche" size={18} />
          Mon Kaddy
        </Link>
        <h1 className={styles.title}>Ordre des rayons</h1>
        <p className={styles.intro}>Range les rayons dans l’ordre où tu les croises au magasin. Mon Kaddy suivra cet ordre.</p>

        <ol ref={listRef} aria-label="Ordre des rayons" className={styles.list}>
          {order.map((id, i) => {
            const aisle = AISLE_BY_ID.get(id)!;
            const art = fitArt(aisle.illustration, 22, 22);
            return (
              <li
                key={id}
                data-aisle={id}
                className={cx(styles.row, drag?.id === id && styles.dragging, moved === id && !drag && styles.moved)}
              >
                <span
                  className={styles.handle}
                  aria-hidden="true"
                  title="Glisser pour déplacer"
                  onPointerDown={(e) => onDragStart(e, id)}
                >
                  <svg width="16" height="20" viewBox="0 0 16 20">
                    <circle cx="5" cy="4" r="1.5" />
                    <circle cx="11" cy="4" r="1.5" />
                    <circle cx="5" cy="10" r="1.5" />
                    <circle cx="11" cy="10" r="1.5" />
                    <circle cx="5" cy="16" r="1.5" />
                    <circle cx="11" cy="16" r="1.5" />
                  </svg>
                </span>
                <span className={styles.pos} aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className={styles.art} style={{ background: aisleColor(id) }} aria-hidden="true">
                  <Image src={art.src} alt="" width={art.width} height={art.height} />
                </span>
                <span className={styles.name}>{aisle.label}</span>
                <button
                  type="button"
                  data-dir="up"
                  className={styles.arrow}
                  disabled={i === 0 || !!drag}
                  aria-label={`Monter ${aisle.label}`}
                  onClick={() => move(i, i - 1, "up")}
                >
                  <Icon name="chevron_bas" size={18} className={styles.up} />
                </button>
                <button
                  type="button"
                  data-dir="down"
                  className={styles.arrow}
                  disabled={i === order.length - 1 || !!drag}
                  aria-label={`Descendre ${aisle.label}`}
                  onClick={() => move(i, i + 1, "down")}
                >
                  <Icon name="chevron_bas" size={18} />
                </button>
              </li>
            );
          })}
        </ol>

        <div role="status" aria-live="polite" className={styles.srOnly}>
          {announce}
        </div>
      </div>

      <aside className={styles.help} aria-labelledby="rayons-aide">
        <Image
          src="/illustrations/titre-ordre-des-rayons.webp"
          alt=""
          width={600}
          height={374}
          preload
          className={styles.helpArt}
        />
        <h2 id="rayons-aide" className={styles.helpTitle}>
          Comment ça marche
        </h2>
        <ul className={styles.helpList}>
          <li>Glisse un rayon avec la poignée, ou utilise les flèches.</li>
          <li>L’ordre vaut pour tout le foyer.</li>
          <li>Un nouveau produit va dans son rayon tout seul. S’il n’en a pas, il passe dans « Ingrédients à classer ».</li>
        </ul>
        <Bouton
          variante="secondaire"
          taille="M"
          disabled={isDefault}
          onClick={() => {
            setAisleOrder(householdId, DEFAULT_ORDER);
            setAnnounce("Ordre par défaut rétabli");
          }}
        >
          Revenir à l’ordre par défaut
        </Bouton>
      </aside>
    </div>
  );
}
