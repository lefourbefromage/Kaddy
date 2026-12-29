"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons/Icon";
import { JarIcon } from "@/components/icons/JarIcon";
import { Modal } from "@/components/Modal";
import { Bouton } from "@/components/ui/Bouton";
import type { KaddyItem } from "@/lib/kaddy";
import { showQtyOf } from "@/lib/spoons";
import { checkPantry, menuLine, rebuy, uncheckPantry, type PantryUse } from "@/lib/pantry";
import styles from "./kaddy.module.css";

/**
 * « Vérifie ton placard » (Figma 261:1734 / 261:2675): the menu's pantry products nobody has
 * checked this week. « Plus assez » puts one back in the list (it stays in the pantry),
 * « Tout est là » checks the rest. Once a week per household; it never blocks the list.
 * `answered`: keys answered here during this visit, kept on screen with « ✓ Dans ta liste ».
 */
export function PantryCheck({
  householdId,
  weekId,
  uses,
  answered,
  onAnswer,
  onDone,
  onStatus,
}: {
  householdId: string;
  weekId: string;
  uses: PantryUse[];
  answered: Set<string>;
  onAnswer: (key: string, on: boolean) => void;
  onDone: () => void;
  onStatus: (text: string) => void;
}) {
  const uid = useId();
  const rows = uses.filter((u) => !u.checked || answered.has(u.key));
  const left = rows.filter((u) => !u.rebuy && !u.checked);

  return (
    <section id="placard" className={styles.pantryCheck} aria-labelledby={`${uid}-titre`}>
      <h2 id={`${uid}-titre`} className={`${styles.aisleHead} ${styles.pantryCheckHead}`}>
        <span className={styles.pantryJar}>
          <JarIcon size={22} />
        </span>
        <span className={styles.aisleName}>Vérifie ton placard</span>
        <span className={styles.aisleCount}>{left.length}</span>
      </h2>
      <p className={styles.pantryIntro}>Ces ingrédients du menu sont dans ton placard. Il en reste assez ?</p>
      <ul className={styles.rows}>
        {rows.map((u) => (
          <li key={u.key} className={styles.row}>
            <span className={styles.rowText}>
              <span className={styles.rowName}>{u.name}</span>
              <span className={styles.rowSrc}>{menuLine(u)}</span>
            </span>
            {u.rebuy ? (
              <button
                type="button"
                className={`${styles.pantryChip} ${styles.pantryChipOn}`}
                aria-pressed="true"
                onClick={() => {
                  rebuy(householdId, weekId, u.key, false);
                  uncheckPantry(householdId, weekId, [u.key]);
                  onAnswer(u.key, false);
                  onStatus(`${u.name} retiré de ta liste : il reste dans ton placard.`);
                }}
              >
                <Icon name="coche" size={14} />
                Dans ta liste
              </button>
            ) : (
              <button
                type="button"
                className={styles.pantryChip}
                aria-pressed="false"
                onClick={() => {
                  rebuy(householdId, weekId, u.key);
                  onAnswer(u.key, true);
                  onStatus(`${u.name} ajouté à ta liste pour cette semaine.`);
                }}
              >
                Plus assez
                <span className={styles.srOnly}> de {u.name}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className={styles.pantryFoot}>
        <button
          type="button"
          className={styles.pantryDone}
          onClick={() => {
            checkPantry(householdId, weekId, left.map((u) => u.key));
            onDone();
            onStatus("Placard vérifié pour cette semaine.");
          }}
        >
          Tout est là
        </button>
        <p className={styles.pantryNote}>une personne suffit pour tout le foyer</p>
      </div>
    </section>
  );
}

/**
 * « Déjà dans ton placard » (Figma 212:1610 folded, 212:2115 open): the menu's products the
 * pantry holds this week, at the foot of the list. « Racheter » puts one back in the list.
 */
export function PantryHeld({
  householdId,
  weekId,
  uses,
  desktop,
  onStatus,
}: {
  householdId: string;
  weekId: string;
  uses: PantryUse[];
  desktop: boolean;
  onStatus: (text: string) => void;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  // « Voir » from Mon placard lands here open.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of the URL after mount
    if (window.location.hash === "#placard") setOpen(true);
  }, []);
  const held = uses.filter((u) => !u.rebuy);
  if (held.length === 0) return null;
  const title = desktop ? "Dans ton placard" : "Déjà dans ton placard";

  return (
    <section id="placard" className={styles.pantryHeld} aria-labelledby={`${uid}-titre`}>
      <h2 className={styles.pantryHeldTitle}>
        <button
          type="button"
          id={`${uid}-titre`}
          className={styles.pantryHeldHead}
          aria-expanded={open}
          aria-controls={`${uid}-liste`}
          onClick={() => setOpen((o) => !o)}
        >
          <JarIcon size={20} />
          <span className={styles.pantryHeldName}>{title}</span>
          <span className={styles.pantryHeldCount}>{held.length}</span>
          {!open && desktop && (
            <span className={styles.pantryHeldPreview} aria-hidden="true">
              {held.map((u) => u.name.toLowerCase()).join(", ")}
            </span>
          )}
          <Icon name="chevron_bas" size={18} className={styles.pantryChevron} data-open={open || undefined} />
        </button>
      </h2>
      <div id={`${uid}-liste`} hidden={!open}>
        <ul className={styles.rows}>
          {held.map((u) => (
            <li key={u.key} className={styles.row}>
              <span className={styles.rowText}>
                <span className={styles.rowName}>{u.name}</span>
                <span className={styles.rowSrc}>{menuLine(u)}</span>
              </span>
              <Bouton
                variante="doux"
                taille="S"
                icone="plus"
                onClick={() => {
                  rebuy(householdId, weekId, u.key);
                  onStatus(`${u.name} ajouté à ta liste pour cette semaine. Il reste dans ton placard.`);
                }}
              >
                Racheter
                <span className={styles.srOnly}> {u.name}</span>
              </Bouton>
            </li>
          ))}
        </ul>
        <div className={styles.pantryHeldFoot}>
          <p className={styles.pantryNoteText}>« Racheter » ajoute l’ingrédient à ta liste pour cette semaine. Il reste dans ton placard.</p>
          <Link href="/placard" className={styles.pantryManage}>
            Gérer mon placard →
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Long press on a phone row (Figma 247:1686): the row's two actions in a bottom sheet. */
export function ItemSheet({
  item,
  sources,
  onHaveIt,
  onRemove,
  onClose,
}: {
  item: KaddyItem;
  sources: string;
  onHaveIt: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const uid = useId();
  const qty = showQtyOf(item.name, item.qty, item.unit);
  return (
    <Modal labelledBy={`${uid}-titre`} onClose={onClose} sheet>
      <div className={styles.itemSheet}>
        <div className={styles.itemSheetHead}>
          <h2 id={`${uid}-titre`} className={styles.itemSheetTitle}>
            {item.name}
          </h2>
          <p className={styles.itemSheetSub}>{[qty, sources].filter(Boolean).join(" · ")}</p>
        </div>
        <button
          type="button"
          className={`${styles.itemSheetAction} ${styles.itemSheetHave}`}
          data-autofocus
          onClick={() => {
            onClose();
            onHaveIt();
          }}
        >
          <JarIcon size={22} />
          <span>
            Je l’ai déjà
            <span className={styles.itemSheetActionSub}>Ranger au placard, Kaddy ne le proposera plus</span>
          </span>
        </button>
        <button
          type="button"
          className={styles.itemSheetAction}
          onClick={() => {
            onClose();
            onRemove();
          }}
        >
          <Icon name="fermer" size={20} />
          <span>
            Retirer cette semaine
            <span className={styles.itemSheetActionSub}>Il reviendra la semaine prochaine si le menu en a besoin</span>
          </span>
        </button>
      </div>
    </Modal>
  );
}

/** « Parmesan rangé dans ton placard · Annuler » (Figma 228:1997), a few seconds. */
export function PantryToast({ text, sub, onUndo, onEnd }: { text: string; sub: string; onUndo: () => void; onEnd: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onEnd, 6000);
    return () => clearTimeout(t);
  }, [text, onEnd]);
  return (
    <div className={styles.toast} role="status">
      <span className={styles.toastText}>
        <strong>{text}</strong>
        <span>{sub}</span>
      </span>
      <button
        type="button"
        className={styles.toastUndo}
        onClick={() => {
          onUndo();
          onEnd();
        }}
      >
        Annuler
      </button>
    </div>
  );
}
