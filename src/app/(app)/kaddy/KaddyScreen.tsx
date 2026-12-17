"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AislePicker } from "@/components/AislePicker";
import { useHouseholdId } from "@/components/HouseholdProvider";
import { useKaddy } from "@/components/KaddyProvider";
import { Icon } from "@/components/icons/Icon";
import { Modal } from "@/components/Modal";
import { Bouton } from "@/components/ui/Bouton";
import { fitArt } from "@/lib/aisles";
import type { KaddyAisle, KaddyItem } from "@/lib/kaddy";
import { setIngredientAisle, updateExtra } from "@/lib/list";
import { formatQty } from "@/lib/recipes";
import { DESKTOP, useMediaQuery } from "@/lib/useMediaQuery";
import { ALL_SLOTS, getSlot, weekRange } from "@/lib/weeks";
import { AddProduct } from "./AddProduct";
import { AuMenu } from "./AuMenu";
import { removedKeys, restoreRemoved, setRowQty, stepQty, warnings } from "./kaddyModel";
import styles from "./kaddy.module.css";

/** « Gnocchi · risotto », « hors menu ». */
export const sourcesLabel = (item: KaddyItem) =>
  [...new Set(item.sources.map((s) => (s.id.startsWith("extra:") ? "hors menu" : s.label)))].join(" · ");

export const aisleTitle = (a: KaddyAisle) => (a.unclassified ? "Ingrédients à classer" : a.label);

export function AisleIcon({ aisle, size = 32 }: { aisle: KaddyAisle; size?: number }) {
  const art = aisle.illustration && fitArt(aisle.illustration, size - 8, size - 8);
  return (
    <span className={styles.aisleIcon} style={{ width: size, height: size }} aria-hidden="true">
      {art ? <Image src={art.src} alt="" width={art.width} height={art.height} /> : <Icon name="kaddy" size={size / 2} />}
    </span>
  );
}

/** Mon Kaddy, list mode (Figma « Desktop · Mon Kaddy » 66:1287, « Mobile · Mon Kaddy » 142:1276). */
export function KaddyScreen() {
  const householdId = useHouseholdId();
  const { weekId, week, aisles, total, catalog, own } = useKaddy();
  const desktop = useMediaQuery(DESKTOP);
  const [sheet, setSheet] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [status, setStatus] = useState("");
  const uid = useId();
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const away = (e: PointerEvent) => !moreRef.current?.contains(e.target as Node) && setMoreOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMoreOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [moreOpen]);

  const removed = removedKeys(week);
  const warn = aisles ? warnings(aisles) : null;
  const slots = ALL_SLOTS.map((r) => getSlot(week, r)).filter(Boolean);
  const meals = slots.filter((s) => s!.kind === "meal").length;
  const leftovers = slots.filter((s) => s!.kind === "leftover").length;
  const noRecipe = slots.reduce((n, s) => n + (s!.kind === "meal" ? s!.dishes.filter((d) => "name" in d).length : 0), 0);
  const notCounted = [leftovers && `${leftovers} reste${leftovers > 1 ? "s" : ""}`, noRecipe && `${noRecipe} sans recette`]
    .filter(Boolean)
    .join(" et ");

  function change(item: KaddyItem, dir: 1 | -1) {
    const next = stepQty(item, dir);
    setRowQty(householdId, weekId, item, next);
    setStatus(next == null ? `${item.name} retiré de la liste.` : `${item.name} : ${formatQty(next, item.unit)}`);
  }

  function classify(item: KaddyItem, aisleId: string) {
    setIngredientAisle(householdId, item.key, item.name, aisleId);
    for (const s of item.sources) if (s.id.startsWith("extra:")) updateExtra(householdId, weekId, s.id.slice(6), { aisleId });
  }

  const header = (
    <header className={styles.head}>
      <div>
        <h1 className={styles.title}>Mon Kaddy</h1>
        <p className={styles.sub}>
          {desktop && `semaine ${weekRange(weekId)} · `}
          {total} article{total > 1 ? "s" : ""} · {desktop ? `${aisles?.length ?? 0} rayons` : `${meals} repas`}
        </p>
      </div>
      {desktop ? (
        <Bouton href="/kaddy/courses" variante="primaire" taille="L" icone="kaddy">
          Lancer les courses
        </Bouton>
      ) : (
        <div className={styles.moreWrap} ref={moreRef}>
          <button
            type="button"
            className={styles.roundButton}
            aria-label="Plus d’actions"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((o) => !o)}
          >
            <Icon name="plus_actions" size={20} />
          </button>
          {moreOpen && (
            <div className={styles.menu} role="dialog" aria-label="Actions de Mon Kaddy">
              <Link href="/reglages/rayons" className={styles.menuItem}>
                Ordre des rayons
              </Link>
              {removed.length > 0 && (
                <button
                  type="button"
                  className={styles.menuItem}
                  onClick={() => {
                    restoreRemoved(householdId, weekId, removed);
                    setMoreOpen(false);
                  }}
                >
                  Remettre les {removed.length} retirés
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );

  const list = aisles && (
    <>
      {warn && warn.count > 0 && (
        <p className={styles.warning}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 4 2.5 20h19L12 4z" />
            <path d="M12 10v4.5M12 17.5v.01" />
          </svg>
          <span>{warn.text}</span>
          {warn.first && (
            <a href={`#ligne-${warn.first}`} className={`${styles.warningLink} kd-hit`}>
              Régler
            </a>
          )}
        </p>
      )}
      <AddProduct
        householdId={householdId}
        weekId={weekId}
        catalog={catalog}
        own={own}
        placeholder={desktop ? "Ajouter un produit (ex. « 2 pots de crème », « papier toilette »)" : "Ajouter un article hors menu…"}
        onAdded={(label) => setStatus(`Ajouté : ${label}`)}
      />
      {!desktop && (
        <button type="button" className={styles.auMenuCard} onClick={() => setSheet(true)}>
          <span>
            <span className={styles.auMenuCardTitle}>Au menu cette semaine</span>
            <span className={styles.auMenuCardSub}>
              {meals} repas{notCounted && ` · ${notCounted} ne comptent pas`}
            </span>
          </span>
          <Icon name="chevron_droite" size={20} />
        </button>
      )}

      {total === 0 ? (
        <p className={styles.empty}>
          Rien à acheter cette semaine pour l’instant. <Link href="/menu">Remplis le menu</Link> ou ajoute un produit hors
          menu.
        </p>
      ) : (
        <div className={styles.aisles}>
          {aisles.map((a) => (
            <section key={a.id} className={styles.aisle} aria-labelledby={`${uid}-${a.id}`}>
              <h2 id={`${uid}-${a.id}`} className={styles.aisleHead} style={{ "--rayon": `var(--kd-aisle-${a.id})` } as React.CSSProperties}>
                <AisleIcon aisle={a} />
                <span className={styles.aisleName}>{aisleTitle(a)}</span>
                <span className={styles.aisleCount}>{a.items.length}</span>
              </h2>
              <ul className={styles.rows}>
                {a.items.map((item) => (
                  <li key={item.itemKey} id={`ligne-${item.itemKey}`} className={styles.row}>
                    <span className={styles.rowText}>
                      <span className={styles.rowName}>{item.name}</span>
                      <span className={item.sources.every((s) => s.id.startsWith("extra:")) ? styles.rowExtra : styles.rowSrc}>
                        {sourcesLabel(item)}
                      </span>
                      {item.unclassified && <AislePicker name={item.name} onPick={(id) => classify(item, id)} />}
                    </span>
                    <span className={styles.stepper} role="group" aria-label={`Quantité de ${item.name}`}>
                      <button
                        type="button"
                        aria-label={stepQty(item, -1) == null ? `Retirer ${item.name}` : `Moins de ${item.name}`}
                        onClick={() => change(item, -1)}
                      >
                        <Icon name="moins" size={16} />
                      </button>
                      <output>{formatQty(item.qty, item.unit) || "—"}</output>
                      <button type="button" aria-label={`Plus de ${item.name}`} onClick={() => change(item, 1)}>
                        <Icon name="plus" size={16} />
                      </button>
                    </span>
                    {desktop && (
                      <button
                        type="button"
                        className={`${styles.remove} kd-hit`}
                        aria-label={`Retirer ${item.name} de la liste`}
                        onClick={() => {
                          setRowQty(householdId, weekId, item, null);
                          setStatus(`${item.name} retiré de la liste.`);
                        }}
                      >
                        <Icon name="fermer" size={16} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {removed.length > 0 && (
        <p className={styles.removed}>
          <Icon name="reste" size={16} />
          {removed.length === 1 ? "1 retiré" : `${removed.length} retirés`} cette semaine ·
          <button type="button" className={styles.textButton} onClick={() => restoreRemoved(householdId, weekId, removed)}>
            Remettre
          </button>
        </p>
      )}
    </>
  );

  return (
    <div className={styles.page}>
      <p role="status" className={styles.srOnly}>
        {status}
      </p>
      {desktop ? (
        <div className={styles.layout}>
          <div className={styles.mainCol}>
            {header}
            {aisles ? list : <p className={styles.loading}>Chargement de la liste…</p>}
          </div>
          <aside className={styles.side} aria-labelledby={`${uid}-aumenu`}>
            <AuMenu headingId={`${uid}-aumenu`} />
          </aside>
        </div>
      ) : (
        <>
          {header}
          <Bouton href="/kaddy/courses" variante="jaune" taille="L" icone="kaddy" className={styles.ctaMobile}>
            Lancer les courses
          </Bouton>
          {aisles ? list : <p className={styles.loading}>Chargement de la liste…</p>}
          {sheet && (
            <Modal labelledBy={`${uid}-aumenu-sheet`} onClose={() => setSheet(false)} sheet>
              <div className={styles.sheetBody}>
                <button type="button" className={styles.sheetClose} aria-label="Fermer" onClick={() => setSheet(false)}>
                  <Icon name="fermer" size={18} />
                </button>
                <AuMenu headingId={`${uid}-aumenu-sheet`} compact />
              </div>
            </Modal>
          )}
        </>
      )}
    </div>
  );
}
