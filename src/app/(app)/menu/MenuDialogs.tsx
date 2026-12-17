"use client";

import { useId, type ReactNode } from "react";
import { Modal } from "@/components/Modal";
import { Icon } from "@/components/icons/Icon";
import { DAYS, DAY_LABELS, MEALS, MEAL_LABELS, dateOf, slotKey, type SlotRef } from "@/lib/weeks";
import styles from "./menu.module.css";

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Head of a V2 sheet or dialog: mono context, title, round close button. */
export function SheetHead({ id, etiquette, title, onClose }: { id: string; etiquette: string; title: string; onClose: () => void }) {
  return (
    <div className={styles.sheetHead}>
      <div>
        <p className={styles.sheetEtiquette}>{etiquette}</p>
        <h2 id={id} className={styles.sheetTitle}>
          {title}
        </h2>
      </div>
      <button type="button" className={styles.sheetClose} aria-label="Fermer" onClick={onClose}>
        <Icon name="fermer" size={20} />
      </button>
    </div>
  );
}

/**
 * Picks one of the week's 14 meals, day by day: « Déplacer… » (a ticked meal is not offered, a
 * filled one is swapped) and a recipe chosen without a meal (it joins the dishes already there).
 */
export function SlotPicker({
  etiquette,
  title,
  weekId,
  from,
  describe,
  onPick,
  onClose,
  weekNav,
}: {
  etiquette: string;
  title: string;
  weekId: string;
  /** Recipe page: the week can be changed (« ‹ Cette semaine › »). */
  weekNav?: { label: string; onPrev: () => void; onNext: () => void };
  /** Déplacer: the meal being moved (left out of the list). */
  from?: SlotRef;
  /** What picking this meal does ("Libre", "Échanger avec …"), or null when it can't be picked. */
  describe: (ref: SlotRef) => string | null;
  onPick: (ref: SlotRef) => void;
  onClose: () => void;
}) {
  const uid = useId();
  return (
    <Modal labelledBy={`${uid}-t`} onClose={onClose} sheet>
      <SheetHead id={`${uid}-t`} etiquette={etiquette} title={title} onClose={onClose} />
      {weekNav && (
        <div className={`${styles.weekNav} ${styles.slotPickerWeek}`} role="group" aria-label="Semaine">
          <button type="button" className={`${styles.weekArrow} kd-hit`} aria-label="Semaine précédente" onClick={weekNav.onPrev}>
            <Icon name="chevron_gauche" size={18} />
          </button>
          <span className={styles.weekLabel} aria-live="polite">
            {weekNav.label}
          </span>
          <button type="button" className={`${styles.weekArrow} kd-hit`} aria-label="Semaine suivante" onClick={weekNav.onNext}>
            <Icon name="chevron_droite" size={18} />
          </button>
        </div>
      )}
      <div className={styles.slotPicker}>
        {DAYS.map((day) => (
          <section key={day} aria-label={capitalize(DAY_LABELS[day])} className={styles.slotPickerDay}>
            <p className={styles.slotPickerDayName} aria-hidden="true">
              {DAY_LABELS[day].slice(0, 3)} {dateOf(weekId, day).getDate()}
            </p>
            <div className={styles.slotPickerMeals}>
              {MEALS.map((meal) => {
                const ref = { day, meal };
                const hint = from && slotKey(from) === slotKey(ref) ? null : describe(ref);
                return (
                  <button
                    key={meal}
                    type="button"
                    className={styles.slotPickerOption}
                    disabled={hint == null}
                    onClick={() => onPick(ref)}
                    aria-label={`${capitalize(DAY_LABELS[day])} ${MEAL_LABELS[meal]}${hint ? ` : ${hint}` : " : indisponible"}`}
                  >
                    <span className={styles.slotPickerMeal}>{MEAL_LABELS[meal]}</span>
                    <span className={styles.slotPickerHint}>{hint ?? (from && slotKey(from) === slotKey(ref) ? "ce repas" : "cuisiné")}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </Modal>
  );
}

/** Mobile « Choisir une recette » sheet (Figma 163:1205): the recipe list with « + » rows. */
export function ChooseSheet({ etiquette, onClose, children }: { etiquette: string; onClose: () => void; children: ReactNode }) {
  const uid = useId();
  return (
    <Modal labelledBy={`${uid}-t`} onClose={onClose} sheet>
      <SheetHead id={`${uid}-t`} etiquette={etiquette} title="Choisir une recette" onClose={onClose} />
      {children}
    </Modal>
  );
}
