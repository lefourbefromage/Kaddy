"use client";

import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import Image from "next/image";
import { Icon } from "@/components/icons/Icon";
import type { GroupId } from "@/lib/foodGroups";
import type { Recipe } from "@/lib/recipes";
import { DAY_LABELS, MEAL_LABELS, mealDishes, parseSlotKey, slotKey, type Dish, type Slot, type SlotRef } from "@/lib/weeks";
import { startDragGhost } from "./dragGhost";
import { DRAG_DISH, DRAG_RECIPE, DRAG_SLOT, dishName, groupDot, sortedDishes } from "./menuModel";
import { Dots } from "./RecipesPanel";
import styles from "./menu.module.css";

export type CellActions = {
  onOpenRecipe: (id: string) => void;
  /** Ticks one dish of the meal (a leftover: the leftover). */
  onToggleDish: (index: number) => void;
  /** « Repas cuisiné »: every dish of the meal, or the leftover. */
  onMealDone: (done: boolean) => void;
  /** « Déplacer… »: one dish of a meal, or the whole leftover (no index). */
  onAskMove: (dishIndex?: number) => void;
  onAdd: () => void;
  onRemoveDish: (index: number) => void;
  onClear: () => void;
  onServings: (n: number | null) => void;
  onDropSlot: (from: SlotRef) => void;
  onDropDish: (from: SlotRef, index: number) => void;
  onDropRecipe: (recipeId: string) => void;
};

type Props = CellActions & {
  layout: "desktop" | "mobile";
  slotRef: SlotRef;
  /** A day before today: nothing is added to it any more. */
  past: boolean;
  /** Today or before: the meal can be ticked « cuisiné » from its foot. */
  cookable: boolean;
  slot: Slot | undefined;
  recipesById: Map<string, Recipe>;
  groups: Map<string, GroupId[]>;
  defaultServings: number;
  /** People added by the leftovers of each recipe of this meal (recipeId → people). */
  leftoverPeople: Map<string, number>;
  /** "jeu. midi": the meal a leftover comes from. */
  sourceLabel: string | null;
  /** Desktop: the add popover open in this cell. */
  picker?: ReactNode;
};

/** "6 pers." when it differs from the household's default, "4 + 2 pers." when leftovers add to it. */
function peopleLabel(own: number, extra: number, showOwn: boolean) {
  if (extra > 0) return `${own} + ${extra} pers.`;
  return showOwn ? `${own} pers.` : null;
}

function PeoplePill({ text }: { text: string }) {
  return (
    <span className={styles.people}>
      <Icon name="personnes" size={12} />
      {text}
    </span>
  );
}

/** Close a popover on Échap or a press outside it. */
function useDismiss(open: boolean, ref: React.RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open, ref, close]);
}

/**
 * The « … » menu of a meal or a leftover (Figma « Menu · Repas · nombre de personnes » 134:1074):
 * Personnes − N +, Plat / Repas cuisiné, Déplacer…, then the removal: in a dish's menu « Retirer ce
 * plat » first (the dish alone) and « Retirer tout le repas »; else Retirer le repas / le reste.
 * « Ajouter un plat » is the button at the foot of the meal, not a menu row.
 */
function SlotMenu({
  slot,
  slotRef,
  recipesById,
  defaultServings,
  sourceLabel,
  dishIndex,
  actions,
  onClose,
}: {
  slot: Slot;
  slotRef: SlotRef;
  recipesById: Map<string, Recipe>;
  defaultServings: number;
  sourceLabel: string | null;
  /** The menu of one dish card (its « … », phone and desktop) offers « Retirer ce plat ». */
  dishIndex?: number;
  actions: CellActions;
  onClose: () => void;
}) {
  const [removing, setRemoving] = useState(false);
  const isMeal = slot.kind === "meal";
  const people = isMeal ? (slot.servings ?? defaultServings) : slot.servings;
  const min = isMeal ? 1 : 0;
  const setPeople = (n: number) => {
    if (n < min || n > 20) return;
    actions.onServings(isMeal && n === defaultServings ? null : n);
  };
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  const dishes = isMeal ? sortedDishes(mealDishes(slot), recipesById) : [];
  const dishDone = isMeal && dishIndex != null ? !!mealDishes(slot)[dishIndex]?.done : !!slot.done;
  const label = `${slotRef.meal === "lunch" ? "Midi" : "Soir"}`;

  return (
    <div className={styles.slotMenu} role="dialog" aria-label={`Actions : ${label.toLowerCase()}`}>
      <div className={styles.peopleRow}>
        <span className={styles.peopleText}>
          <span className={styles.peopleTitle}>Personnes</span>
          <span className={styles.peopleSub}>
            {isMeal ? `par défaut : ${defaultServings}` : sourceLabel ? `ajoutés à ${sourceLabel}` : "reste"}
          </span>
        </span>
        <span className={styles.stepper} role="group" aria-label="Nombre de personnes">
          <button type="button" aria-label="Une personne de moins" disabled={people <= min} onClick={() => setPeople(people - 1)}>
            <Icon name="moins" size={16} />
          </button>
          <output aria-live="polite" aria-label={`${people} personne${people > 1 ? "s" : ""}`}>{people}</output>
          <button type="button" aria-label="Une personne de plus" disabled={people >= 20} onClick={() => setPeople(people + 1)}>
            <Icon name="plus" size={16} />
          </button>
        </span>
      </div>
      <div className={styles.menuRule} />
      {isMeal && dishIndex != null && dishes.length > 1 && (
        <button type="button" className={styles.menuItem} onClick={run(() => actions.onToggleDish(dishIndex))}>
          {dishDone ? "Plat pas encore cuisiné" : "Plat cuisiné"}
        </button>
      )}
      <button type="button" className={styles.menuItem} onClick={run(() => actions.onMealDone(!slot.done))}>
        {slot.done ? "Repas pas encore cuisiné" : "Repas cuisiné"}
      </button>
      {!dishDone && (
        <button type="button" className={styles.menuItem} onClick={run(() => actions.onAskMove(isMeal ? dishIndex : undefined))}>
          {isMeal && dishes.length > 1 ? "Déplacer ce plat…" : "Déplacer…"}
        </button>
      )}
      {isMeal && dishIndex == null && dishes.length > 1 && (
        <>
          <button type="button" className={styles.menuItem} aria-expanded={removing} onClick={() => setRemoving((r) => !r)}>
            Retirer un plat
            <Icon name={removing ? "chevron_bas" : "chevron_droite"} size={14} />
          </button>
          {removing &&
            dishes.map(({ dish, index }) => (
              <button
                key={index}
                type="button"
                className={`${styles.menuItem} ${styles.menuSub}`}
                onClick={run(() => actions.onRemoveDish(index))}
              >
                {dishName(dish, recipesById)}
              </button>
            ))}
        </>
      )}
      <div className={styles.menuRule} />
      {isMeal && dishIndex != null && dishes.length > 1 ? (
        <>
          {/* the dish's own menu removes the dish; the whole meal only when it says so */}
          <button type="button" className={`${styles.menuItem} ${styles.menuDanger}`} onClick={run(() => actions.onRemoveDish(dishIndex))}>
            Retirer ce plat
          </button>
          <button type="button" className={`${styles.menuItem} ${styles.menuDanger}`} onClick={run(actions.onClear)}>
            Retirer tout le repas
          </button>
        </>
      ) : (
        <button type="button" className={`${styles.menuItem} ${styles.menuDanger}`} onClick={run(actions.onClear)}>
          {isMeal ? "Retirer le repas" : "Retirer le reste"}
        </button>
      )}
    </div>
  );
}

/** One meal of the agenda: its dish cards (or leftover), the actions, the « Ajouter » button. */
export function MealCell(props: Props) {
  const { layout, slotRef, slot, recipesById, groups, defaultServings, leftoverPeople, sourceLabel } = props;
  const [menu, setMenu] = useState<number | "slot" | null>(null);
  const [over, setOver] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useDismiss(menu != null, menuRef, () => setMenu(null));
  const mobile = layout === "mobile";

  const onDragOver = (e: DragEvent) => {
    const types = e.dataTransfer.types;
    if (!types.includes(DRAG_SLOT) && !types.includes(DRAG_DISH) && !types.includes(DRAG_RECIPE)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = types.includes(DRAG_RECIPE) ? "copy" : "move";
    setOver(true);
  };
  const onDrop = (e: DragEvent) => {
    setOver(false);
    const recipe = e.dataTransfer.getData(DRAG_RECIPE);
    const from = e.dataTransfer.getData(DRAG_SLOT);
    const dish = e.dataTransfer.getData(DRAG_DISH);
    e.preventDefault();
    if (recipe) props.onDropRecipe(recipe);
    else if (dish) {
      const [key, index] = dish.split("|");
      props.onDropDish(parseSlotKey(key), Number(index));
    } else if (from) props.onDropSlot(parseSlotKey(from));
  };
  const dropProps = mobile
    ? {}
    : { onDragOver, onDragLeave: () => setOver(false), onDrop };

  const menuFor = (dishIndex?: number) =>
    slot && (
      <SlotMenu
        slot={slot}
        slotRef={slotRef}
        recipesById={recipesById}
        defaultServings={defaultServings}
        sourceLabel={sourceLabel}
        dishIndex={dishIndex}
        actions={props}
        onClose={() => setMenu(null)}
      />
    );

  const moreButton = (key: number | "slot", name: string) => (
    <div className={styles.moreWrap} ref={menu === key ? menuRef : undefined}>
      <button
        type="button"
        className={`${styles.moreButton} kd-hit`}
        aria-label={`Actions : ${name}`}
        aria-expanded={menu === key}
        onClick={() => setMenu((m) => (m === key ? null : key))}
      >
        <Icon name="plus_actions" size={18} />
      </button>
      {menu === key && menuFor(typeof key === "number" ? key : undefined)}
    </div>
  );

  // « + Ajouter un plat » at the foot of a meal (desktop: empty or filled; phone: filled); never on a past day
  const addFoot = props.past ? null : (
    <button type="button" className={styles.addFoot} onClick={props.onAdd} aria-label="Ajouter un plat">
      <Icon name="ajouter" size={16} />
      <span>
        Ajouter<span className={styles.addFootMore}> un plat</span>
      </span>
    </button>
  );
  // « ✓ Repas cuisiné » at the foot of a meal of today or before that is not ticked yet
  const cookedFoot =
    slot && !slot.done && props.cookable ? (
      <button type="button" className={`${styles.addFoot} ${styles.cookedFoot}`} onClick={() => props.onMealDone(true)} aria-label="Repas cuisiné">
        <Icon name="coche" size={16} />
        {/* a narrow day column keeps « ✓ cuisiné », like the tag of a cooked dish */}
        <span>
          <span className={styles.addFootMore}>Repas </span>cuisiné
        </span>
      </button>
    ) : null;
  const foot = (addFoot || cookedFoot) && (
    <div className={styles.footRow}>
      {cookedFoot}
      {addFoot}
    </div>
  );

  // ---- Empty ----
  if (!slot) {
    return (
      <div className={`${styles.cell} ${styles.cellEmpty} ${over ? styles.cellOver : ""}`} {...dropProps}>
        {props.past ? (
          mobile && <span className={styles.emptyPast}>Rien de prévu</span>
        ) : mobile ? (
          <button
            type="button"
            className={styles.addDashed}
            onClick={props.onAdd}
            aria-label={`Ajouter : ${DAY_LABELS[slotRef.day]} ${MEAL_LABELS[slotRef.meal]}`}
          >
            <Icon name="ajouter" size={18} />
            Ajouter
          </button>
        ) : (
          foot
        )}
        {props.picker}
      </div>
    );
  }

  const done = !!slot.done;
  // A dish card drags that dish alone; a leftover drags the leftover. A cooked one stays put.
  const dragProps = (name: string, locked: boolean, dishIndex?: number) =>
    mobile || locked
      ? {}
      : {
          draggable: true,
          onDragStart: (e: DragEvent) => {
            if (dishIndex == null) e.dataTransfer.setData(DRAG_SLOT, slotKey(slotRef));
            else e.dataTransfer.setData(DRAG_DISH, `${slotKey(slotRef)}|${dishIndex}`);
            e.dataTransfer.effectAllowed = "move";
            startDragGhost(e as DragEvent<HTMLElement>, styles.dragGhost);
          },
          "aria-roledescription": `plat déplaçable, ${name}`,
        };

  // ---- Leftover ----
  if (slot.kind === "leftover") {
    const recipe = recipesById.get(slot.recipeId);
    const name = recipe?.title ?? "Recette supprimée";
    const g = groups.get(slot.recipeId) ?? [];
    return (
      <div className={`${styles.cell} ${over ? styles.cellOver : ""}`} {...dropProps}>
        <div className={`${styles.card} ${styles.cardLeftover} ${done ? styles.cardDone : ""}`} {...dragProps(name, done)}>
          <span className={styles.tag}>
            <Icon name={done ? "coche" : "reste"} variant="full" size={12} />
            {done ? "cuisiné" : "reste"}
          </span>
          <CardBody mobile={mobile} name={name} groups={g} recipeId={recipe?.id} onOpen={props.onOpenRecipe} strong />
          {slot.servings > 0 && <PeoplePill text={`${slot.servings} pers.`} />}
          {mobile ? (
            moreButton("slot", `reste de ${name}`)
          ) : (
            <ActionBar {...props} done={done} index={0} name={name} menu={moreButton("slot", `reste de ${name}`)} recipeId={recipe?.id} />
          )}
        </div>
        {cookedFoot && <div className={styles.footRow}>{cookedFoot}</div>}
      </div>
    );
  }

  // ---- Meal ----
  const dishes = sortedDishes(mealDishes(slot), recipesById);
  const own = slot.servings ?? defaultServings;

  return (
    <div className={`${styles.cell} ${over ? styles.cellOver : ""}`} {...dropProps}>
      {dishes.map(({ dish, index }, i) => {
        const recipe = "recipeId" in dish ? recipesById.get(dish.recipeId) : undefined;
        const name = dishName(dish, recipesById);
        const g = recipe ? (groups.get(recipe.id) ?? []) : [];
        const main = i === 0;
        const extra = recipe ? (leftoverPeople.get(recipe.id) ?? 0) : 0;
        const pill = main ? peopleLabel(own, extra, own !== defaultServings) : extra ? peopleLabel(own, extra, false) : null;
        const dishDone = !!dish.done;
        const photo = !mobile && recipe?.photo;
        return (
          <div
            key={`${index}-${keyOf(dish)}`}
            className={`${styles.card} ${main ? "" : styles.cardSide} ${dishDone ? styles.cardDone : ""} ${photo ? styles.cardWithPhoto : ""}`}
            {...dragProps(name, dishDone, index)}
          >
            {photo && (
              <span className={styles.cardPhoto}>
                <Image src={photo.thumb} alt="" width={photo.width} height={photo.height} unoptimized />
              </span>
            )}
            {dishDone && (
              <span className={styles.tag}>
                <Icon name="coche" size={12} />
                cuisiné
              </span>
            )}
            <div className={styles.cardInner}>
              <CardBody mobile={mobile} name={name} groups={g} recipeId={recipe?.id} onOpen={props.onOpenRecipe} strong={main} />
              {pill && <PeoplePill text={pill} />}
            </div>
            {mobile ? (
              moreButton(index, name)
            ) : (
              // desktop: each dish has its own bar, shown on hover of that dish only
              <ActionBar {...props} done={dishDone} index={index} name={name} menu={moreButton(index, name)} recipeId={recipe?.id} />
            )}
          </div>
        );
      })}
      {/* at the foot of the meal, phone and desktop: « Repas cuisiné » and « Ajouter un plat » are not actions of one dish */}
      {foot}
      {props.picker}
    </div>
  );
}

const keyOf = (d: Dish) => ("recipeId" in d ? d.recipeId : d.name);

/** Name of a dish: a button opening its recipe when it has one. Desktop: one dot; mobile: dots below. */
function CardBody({
  mobile,
  name,
  groups,
  recipeId,
  onOpen,
  strong,
}: {
  mobile: boolean;
  name: string;
  groups: GroupId[];
  recipeId?: string;
  onOpen: (id: string) => void;
  strong: boolean;
}) {
  const text = (
    <>
      {!mobile && (
        <span className={styles.cardDot} style={groups[0] ? { background: groupDot(groups[0]) } : undefined} aria-hidden="true" />
      )}
      <span className={strong ? styles.cardName : styles.cardNameSide}>{name}</span>
    </>
  );
  return (
    <>
      {recipeId ? (
        <button type="button" className={styles.cardOpen} onClick={() => onOpen(recipeId)}>
          {text}
        </button>
      ) : (
        <span className={styles.cardOpen}>{text}</span>
      )}
      {mobile && <Dots groups={groups} />}
    </>
  );
}

/** Desktop: the floating bar over a dish on hover or focus — Valider (this dish), Recette, « … ». */
function ActionBar({
  done,
  index,
  name,
  menu,
  recipeId,
  onToggleDish,
  onOpenRecipe,
}: CellActions & { done: boolean; index: number; name: string; menu: ReactNode; recipeId?: string }) {
  return (
    <div className={styles.actionBar}>
      <button
        type="button"
        className={`${styles.actionButton} kd-hit`}
        aria-pressed={done}
        aria-label={done ? `Marquer ${name} comme pas encore cuisiné` : `Valider : ${name} cuisiné`}
        onClick={() => onToggleDish(index)}
      >
        <Icon name="coche" size={16} />
      </button>
      {recipeId && (
        <button type="button" className={`${styles.actionButton} kd-hit`} aria-label={`Recette : ${name}`} onClick={() => onOpenRecipe(recipeId)}>
          <Icon name="recettes" size={16} />
        </button>
      )}
      {menu}
    </div>
  );
}
