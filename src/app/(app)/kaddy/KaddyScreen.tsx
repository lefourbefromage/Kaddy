"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AislePicker } from "@/components/AislePicker";
import { useHouseholdId } from "@/components/HouseholdProvider";
import { useKaddy } from "@/components/KaddyProvider";
import { AllergenNote, useAllergenPrefs } from "@/components/AllergenAlert";
import { Icon } from "@/components/icons/Icon";
import { allergensIn } from "@/lib/allergens";
import { Modal } from "@/components/Modal";
import { Bouton } from "@/components/ui/Bouton";
import { fitArt } from "@/lib/aisles";
import { Qty } from "@/components/Qty";
import { showQty } from "@/lib/recipes";
import type { KaddyAisle, KaddyItem } from "@/lib/kaddy";
import { addExtra, deleteExtra, setIngredientAisle, updateExtra } from "@/lib/list";
import { addToPantry, checkPantry, rebuy, removeFromPantry, uncheckPantry } from "@/lib/pantry";
import { DESKTOP, useMediaQuery } from "@/lib/useMediaQuery";
import { ALL_SLOTS, getSlot, isLeftover, onlyLeftovers, weekRange } from "@/lib/weeks";
import { AddProduct } from "./AddProduct";
import { AuMenu } from "./AuMenu";
import { ItemRow } from "./ItemRow";
import { ItemSheet, PantryCheck, PantryHeld, PantryToast } from "./PantrySections";
import { cansAfter, removedKeys, restoreRemoved, setRowQty, stepQty, warnings } from "./kaddyModel";
import styles from "./kaddy.module.css";

/** « Gnocchi · risotto », « hors menu ». */
/** « Maïs, grosse boîte »: tells the rows of a product's can sizes apart. */
const rowLabel = (item: KaddyItem) => (item.cans ? `${item.name}, ${item.unit}` : item.name);

export const sourcesLabel = (item: KaddyItem) =>
  [...new Set(item.sources.map((s) => (s.id.startsWith("extra:") ? "hors menu" : s.label)))].join(" · ");

export const aisleTitle = (a: KaddyAisle) => (a.unclassified ? "Ingrédients à classer" : a.label);

export function AisleIcon({ aisle, size = 32 }: { aisle: Pick<KaddyAisle, "illustration">; size?: number }) {
  const art = aisle.illustration && fitArt(aisle.illustration, size - 8, size - 8);
  return (
    <span className={styles.aisleIcon} style={{ width: size, height: size }} aria-hidden="true">
      {art ? <Image src={art.src} alt="" width={art.width} height={art.height} /> : <Icon name="kaddy" size={size / 2} />}
    </span>
  );
}

/** Mon Kaddy, list mode (Figma « Desktop · Mon Kaddy » 66:1287, « Mobile · Mon Kaddy » 142:1276). */
const BOUNCE_KEY = "kaddy.placard.rebond";

export function KaddyScreen() {
  const householdId = useHouseholdId();
  const { weekId, week, aisles, total, catalog, own, pantry, pantryUses } = useKaddy();
  const allergenPrefs = useAllergenPrefs();
  const desktop = useMediaQuery(DESKTOP);
  const [sheet, setSheet] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [status, setStatus] = useState("");
  const uid = useId();
  const moreRef = useRef<HTMLDivElement>(null);
  // Mon placard: the row whose actions are open, the long-press sheet, the « Annuler » toast,
  // and the products answered in « Vérifie ton placard » during this visit.
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [sheetItem, setSheetItem] = useState<KaddyItem | null>(null);
  const [toast, setToast] = useState<{ text: string; sub: string; undo: () => void } | null>(null);
  const [answered, setAnswered] = useState<Set<string>>(new Set());
  const endToast = useCallback(() => setToast(null), []);

  // Once per device, the first row slides a little to show the swipe (Figma 255:1741).
  const [bounce, setBounce] = useState(false);
  const hasRows = !!aisles?.length;
  useEffect(() => {
    if (desktop || !hasRows || localStorage.getItem(BOUNCE_KEY)) return;
    localStorage.setItem(BOUNCE_KEY, "vu");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- once, after the list is on screen
    setBounce(true);
    const t = window.setTimeout(() => setBounce(false), 2000);
    return () => clearTimeout(t);
  }, [desktop, hasRows]);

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
  // a meal of leftovers only cooks nothing: it is not one of the « N repas » of the list
  const meals = slots.filter((s) => !onlyLeftovers(s)).length;
  const leftovers = slots.reduce((n, s) => n + s!.dishes.filter(isLeftover).length, 0);
  const noRecipe = slots.reduce((n, s) => n + s!.dishes.filter((d) => "name" in d).length, 0);
  const notCounted = [leftovers && `${leftovers} reste${leftovers > 1 ? "s" : ""}`, noRecipe && `${noRecipe} sans recette`]
    .filter(Boolean)
    .join(" et ");

  function change(item: KaddyItem, dir: 1 | -1) {
    setRow(item, stepQty(item, dir));
  }

  /** Says the product's total: the cans may regroup in another size. */
  function setRow(item: KaddyItem, qty: number | null) {
    setRowQty(householdId, weekId, item, qty);
    const next = cansAfter(item, qty);
    setStatus(next == null ? `${item.name} retiré de la liste.` : `${item.name} : ${showQty(next, item.cans ? item.cans.unit : item.unit)}`);
  }

  /** « Je l'ai déjà »: into Mon placard for good, out of the list; « Annuler » puts it all back. */
  function haveIt(row: KaddyItem) {
    const item = row.cans ?? row;
    const wasInPantry = !!pantry?.has(item.key);
    const wasRebuy = !!week?.pantryRebuy?.[item.key];
    const wasChecked = !!week?.pantryChecked?.[item.key];
    const extras = item.sources.filter((s) => s.id.startsWith("extra:"));
    addToPantry(householdId, { key: item.key, name: item.name, aisleId: item.unclassified ? null : item.aisleId });
    if (wasRebuy) rebuy(householdId, weekId, item.key, false);
    checkPantry(householdId, weekId, [item.key]);
    // Asked for by hand (Hors menu): that ask goes too, the pantry has it.
    for (const s of extras) deleteExtra(householdId, weekId, s.id.slice(6));
    setStatus(`${item.name} rangé dans ton placard.`);
    setToast({
      text: `${item.name} rangé dans ton placard`,
      sub: "Kaddy ne te le proposera plus",
      undo: () => {
        if (!wasInPantry) removeFromPantry(householdId, item.key);
        if (wasRebuy) rebuy(householdId, weekId, item.key, true);
        else if (!wasChecked) uncheckPantry(householdId, weekId, [item.key]);
        for (const s of extras)
          addExtra(householdId, weekId, {
            name: item.name,
            key: item.key,
            qty: s.qty,
            unit: item.unit,
            aisleId: item.unclassified ? null : item.aisleId,
          });
        setStatus(`${item.name} remis dans ta liste.`);
      },
    });
  }

  function removeRow(item: KaddyItem) {
    setRow(item, null);
  }

  const showCheck = pantryUses.some((u) => !u.checked) || pantryUses.some((u) => answered.has(u.key));
  const pantryCheck = showCheck && (
    <PantryCheck
      householdId={householdId}
      weekId={weekId}
      uses={pantryUses}
      answered={answered}
      onAnswer={(key, on) =>
        setAnswered((a) => {
          const next = new Set(a);
          if (on) next.add(key);
          else next.delete(key);
          return next;
        })
      }
      onDone={() => setAnswered(new Set())}
      onStatus={setStatus}
    />
  );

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
      {pantryCheck}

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
                {a.items.map((item, i) => (
                  <ItemRow
                    key={item.itemKey}
                    id={`ligne-${item.itemKey}`}
                    name={item.name}
                    desktop={desktop}
                    open={openRow === item.itemKey}
                    onOpenChange={(o) => setOpenRow((cur) => (o ? item.itemKey : cur === item.itemKey ? null : cur))}
                    onHaveIt={() => haveIt(item)}
                    onRemove={() => removeRow(item)}
                    onLongPress={() => setSheetItem(item)}
                    bounce={bounce && i === 0 && a === aisles[0]}
                  >
                    <span className={styles.rowText}>
                      <span className={styles.rowName}>{item.name}</span>
                      <span className={item.sources.every((s) => s.id.startsWith("extra:")) ? styles.rowExtra : styles.rowSrc}>
                        {sourcesLabel(item)}
                      </span>
                      <AllergenNote hits={allergensIn([item.name], allergenPrefs)} />
                      {item.unclassified && <AislePicker name={item.name} onPick={(id) => classify(item, id)} />}
                    </span>
                    <span className={styles.stepper} role="group" aria-label={`Quantité de ${rowLabel(item)}`}>
                      <button
                        type="button"
                        aria-label={stepQty(item, -1) == null ? `Retirer ${rowLabel(item)}` : `Moins de ${rowLabel(item)}`}
                        onClick={() => change(item, -1)}
                      >
                        <Icon name="moins" size={16} />
                      </button>
                      <output>{item.qty == null ? "—" : <Qty name={item.name} qty={item.qty} unit={item.unit} />}</output>
                      <button type="button" aria-label={`Plus de ${rowLabel(item)}`} onClick={() => change(item, 1)}>
                        <Icon name="plus" size={16} />
                      </button>
                    </span>
                  </ItemRow>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {!showCheck && <PantryHeld householdId={householdId} weekId={weekId} uses={pantryUses} desktop={desktop} onStatus={setStatus} />}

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
      {sheetItem && (
        <ItemSheet
          item={sheetItem}
          sources={sourcesLabel(sheetItem)}
          onHaveIt={() => haveIt(sheetItem)}
          onRemove={() => removeRow(sheetItem)}
          onClose={() => setSheetItem(null)}
        />
      )}
      {toast && <PantryToast text={toast.text} sub={toast.sub} onUndo={toast.undo} onEnd={endToast} />}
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
