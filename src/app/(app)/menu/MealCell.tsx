"use client";

import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import Image from "next/image";
import { AllergenAlert, AllergenMark } from "@/components/AllergenAlert";
import { Icon } from "@/components/icons/Icon";
import { Bouton } from "@/components/ui/Bouton";
import type { AllergenHit } from "@/lib/allergens";
import type { GroupId } from "@/lib/foodGroups";
import type { Recipe } from "@/lib/recipes";
import {
  DAY_LABELS,
  DEFAULT_LEFTOVER_SERVINGS,
  MEAL_LABELS,
  dishRecipeId,
  isLeftover,
  mealDishes,
  parseSlotKey,
  slotKey,
  type Dish,
  type Slot,
  type SlotRef,
} from "@/lib/weeks";
import { startDragGhost } from "./dragGhost";
import { DRAG_DISH, DRAG_RECIPE, DRAG_SLOT, dishName, groupDot, shortSlot, sortedDishes } from "./menuModel";
import { Dots } from "./RecipesPanel";
import styles from "./menu.module.css";

export type CellActions = {
  onOpenRecipe: (id: string) => void;
  /** Ticks one dish of the meal (a leftover too). */
  onToggleDish: (index: number) => void;
  /** « Repas cuisiné »: every dish of the meal. */
  onMealDone: (done: boolean) => void;
  /** « Déplacer… »: one dish of the meal (a leftover too). */
  onAskMove: (dishIndex: number) => void;
  onAdd: () => void;
  onRemoveDish: (index: number) => void;
  /** « Modifier le texte »: a dish without a recipe. */
  onRenameDish: (index: number, name: string) => void;
  onClear: () => void;
  /** People of the meal's cooked dishes (null: back to the household default). */
  onServings: (n: number | null) => void;
  /** People eating one leftover of the meal. */
  onLeftoverServings: (index: number, n: number) => void;
  onDropSlot: (from: SlotRef) => void;
  onDropDish: (from: SlotRef, index: number) => void;
  onDropRecipe: (recipeId: string) => void;
};

type Props = CellActions & {
  /** desktop: a calendar cell (photo on the card); row: a cell of the list view (one line, photo on
   *  hover); mobile: the phone's day list. */
  layout: "desktop" | "row" | "mobile";
  slotRef: SlotRef;
  /** A day before today: nothing is added to it any more. */
  past: boolean;
  /** Today or before: the meal can be ticked « cuisiné » from its foot. */
  cookable: boolean;
  slot: Slot | undefined;
  recipesById: Map<string, Recipe>;
  groups: Map<string, GroupId[]>;
  /** The household's allergens found in each recipe (Réglages › Mon foyer): a warning, never a filter. */
  allergens: Map<string, AllergenHit[]>;
  defaultServings: number;
  /** Desktop: the add popover open in this cell. */
  picker?: ReactNode;
};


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

/** "jeu. midi": the meal a leftover comes from (last Sunday: "dim. soir"). */
const sourceOf = (of: string) => shortSlot(parseSlotKey(of.includes("/") ? of.split("/")[1] : of));

/**
 * The « … » menu of one dish card (Figma « Menu · Repas · nombre de personnes » 134:1074):
 * Personnes − N + (a cooked dish: the meal's people; a leftover: its own, « ajoutés à jeu. midi »),
 * Plat / Repas cuisiné, Modifier le texte (a dish without a recipe), Déplacer…, then the removal: « Retirer cette recette » (or « Retirer ce reste ») and
 * « Retirer tout le repas » when the meal has several dishes, else Retirer le repas / le reste.
 * « Ajouter un plat » is the button at the foot of the meal, not a menu row.
 */
function SlotMenu({
  slot,
  slotRef,
  defaultServings,
  dishIndex,
  actions,
  alert,
  onClose,
}: {
  slot: Slot;
  slotRef: SlotRef;
  defaultServings: number;
  dishIndex: number;
  actions: CellActions;
  /** « Attention, Carbonara contient des œufs », at the top of the menu */
  alert: { subject: string; hits: AllergenHit[] } | null;
  onClose: () => void;
}) {
  const dishes = mealDishes(slot);
  const dish = dishes[dishIndex];
  const leftover = dish && isLeftover(dish) ? dish.leftover : null;
  const people = leftover ? leftover.servings : (slot.servings ?? defaultServings);
  const min = leftover ? 0 : 1;
  const setPeople = (n: number) => {
    if (n < min || n > 20) return;
    if (leftover) actions.onLeftoverServings(dishIndex, n);
    else actions.onServings(n === defaultServings ? null : n);
  };
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  const several = dishes.length > 1;
  const dishDone = !!dish?.done;
  const label = `${slotRef.meal === "lunch" ? "Midi" : "Soir"}`;
  const plainName = dish && "name" in dish ? dish.name : null;
  // « Modifier le texte »: the menu becomes a field to change the dish's text
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(plainName ?? "");

  if (editing && plainName != null) {
    const save = () => {
      const t = text.trim();
      onClose();
      if (t && t !== plainName) actions.onRenameDish(dishIndex, t);
    };
    return (
      <form
        className={`${styles.slotMenu} ${styles.renameForm}`}
        role="dialog"
        aria-label="Modifier le texte du plat"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label className={styles.searchField}>
          <span className={styles.srOnly}>Texte du plat</span>
          <input
            autoFocus
            value={text}
            maxLength={80}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setEditing(false);
              }
            }}
          />
        </label>
        <div className={styles.renameActions}>
          <Bouton taille="S" type="button" onClick={() => setEditing(false)}>
            Annuler
          </Bouton>
          <Bouton taille="S" variante="primaire" type="submit" disabled={!text.trim()}>
            Enregistrer
          </Bouton>
        </div>
      </form>
    );
  }

  return (
    <div className={styles.slotMenu} role="dialog" aria-label={`Actions : ${label.toLowerCase()}`}>
      {alert && alert.hits.length > 0 && <AllergenAlert subject={alert.subject} hits={alert.hits} className={styles.menuAllergens} />}
      <div className={styles.peopleRow}>
        <span className={styles.peopleText}>
          <span className={styles.peopleTitle}>Personnes</span>
          <span className={styles.peopleSub}>{leftover ? `ajoutés à ${sourceOf(leftover.of)}` : `par défaut : ${defaultServings}`}</span>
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
      {several && (
        <button type="button" className={styles.menuItem} onClick={run(() => actions.onToggleDish(dishIndex))}>
          {leftover ? (dishDone ? "Reste pas encore mangé" : "Reste mangé") : dishDone ? "Plat pas encore cuisiné" : "Plat cuisiné"}
        </button>
      )}
      <button type="button" className={styles.menuItem} onClick={run(() => actions.onMealDone(!slot.done))}>
        {slot.done ? "Repas pas encore cuisiné" : "Repas cuisiné"}
      </button>
      {plainName != null && (
        <button type="button" className={styles.menuItem} onClick={() => setEditing(true)}>
          Modifier le texte
        </button>
      )}
      {!dishDone && (
        <button type="button" className={styles.menuItem} onClick={run(() => actions.onAskMove(dishIndex))}>
          {several ? (leftover ? "Déplacer ce reste…" : "Déplacer ce plat…") : "Déplacer…"}
        </button>
      )}
      <div className={styles.menuRule} />
      {several ? (
        <>
          {/* the dish's own menu removes the dish; the whole meal only when it says so */}
          <button type="button" className={`${styles.menuItem} ${styles.menuDanger}`} onClick={run(() => actions.onRemoveDish(dishIndex))}>
            {leftover ? "Retirer ce reste" : "Retirer cette recette"}
          </button>
          <button type="button" className={`${styles.menuItem} ${styles.menuDanger}`} onClick={run(actions.onClear)}>
            Retirer tout le repas
          </button>
        </>
      ) : (
        <button type="button" className={`${styles.menuItem} ${styles.menuDanger}`} onClick={run(actions.onClear)}>
          {leftover ? "Retirer le reste" : "Retirer le repas"}
        </button>
      )}
    </div>
  );
}

/** One meal of the agenda: its dish cards (leftovers included), the actions, the « Ajouter » button. */
export function MealCell(props: Props) {
  const { layout, slotRef, slot, recipesById, groups, allergens, defaultServings } = props;
  const [menu, setMenu] = useState<number | null>(null);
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

  // the allergens of a dish's recipe (a leftover's too: it is the same dish)
  const hitsOf = (dish: Dish | undefined) => {
    const id = dish && dishRecipeId(dish);
    return id ? (allergens.get(id) ?? []) : [];
  };
  const alertOf = (index: number) => {
    const dish = slot ? mealDishes(slot)[index] : undefined;
    return dish ? { subject: dishName(dish, recipesById), hits: hitsOf(dish) } : null;
  };

  const moreButton = (index: number, name: string) => (
    <div className={styles.moreWrap} ref={menu === index ? menuRef : undefined}>
      <button
        type="button"
        className={`${styles.moreButton} kd-hit`}
        aria-label={`Actions : ${name}`}
        aria-expanded={menu === index}
        onClick={() => setMenu((m) => (m === index ? null : index))}
      >
        <Icon name="plus_actions" size={18} />
      </button>
      {menu === index && slot && (
        <SlotMenu slot={slot} slotRef={slotRef} defaultServings={defaultServings} dishIndex={index} actions={props} alert={alertOf(index)} onClose={() => setMenu(null)} />
      )}
    </div>
  );

  // « + Ajouter un plat » at the foot of a meal (desktop: empty or filled; phone: filled); never on a past day
  const addFoot = props.past ? null : (
    <button type="button" className={styles.addFoot} onClick={props.onAdd} aria-label="Ajouter un plat" title={layout === "row" ? "Ajouter un plat" : undefined}>
      <Icon name="ajouter" size={16} />
      <span>
        Ajouter<span className={styles.addFootMore}> un plat</span>
      </span>
    </button>
  );
  // « ✓ Repas cuisiné » at the foot of a meal of today or before that is not ticked yet
  const cookedFoot =
    slot && !slot.done && props.cookable ? (
      <button type="button" className={`${styles.addFoot} ${styles.cookedFoot}`} onClick={() => props.onMealDone(true)} aria-label="Repas cuisiné" title={layout === "row" ? "Repas cuisiné" : undefined}>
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

  // A dish card drags that dish alone (a leftover too). A cooked one stays put.
  const dragProps = (name: string, locked: boolean, dishIndex: number) =>
    mobile || locked
      ? {}
      : {
          draggable: true,
          onDragStart: (e: DragEvent) => {
            e.dataTransfer.setData(DRAG_DISH, `${slotKey(slotRef)}|${dishIndex}`);
            e.dataTransfer.effectAllowed = "move";
            startDragGhost(e as DragEvent<HTMLElement>, styles.dragGhost);
          },
          "aria-roledescription": `plat déplaçable, ${name}`,
        };

  const dishes = sortedDishes(mealDishes(slot), recipesById);
  // the meal's people, on its first cooked dish, only when set by hand in its « … » menu (servings
  // stored); the people of its leftovers are not added here (they only count in Mon Kaddy)
  const firstCooked = dishes.find(({ dish }) => !isLeftover(dish))?.index;

  return (
    <div className={`${styles.cell} ${over ? styles.cellOver : ""}`} {...dropProps}>
      {dishes.map(({ dish, index }, i) => {
        const recipeId = dishRecipeId(dish);
        const recipe = recipeId ? recipesById.get(recipeId) : undefined;
        const name = dishName(dish, recipesById);
        const g = recipe ? (groups.get(recipe.id) ?? []) : [];
        const dishDone = !!dish.done;
        const menuName = isLeftover(dish) ? `reste de ${name}` : name;
        const actions = mobile ? (
          moreButton(index, menuName)
        ) : (
          // desktop: each dish has its own bar, shown on hover of that dish only
          <ActionBar {...props} done={dishDone} index={index} name={name} menu={moreButton(index, menuName)} recipeId={recipe?.id} />
        );

        // ---- Leftover: « reste » tag, never a photo, its own people when changed by hand ----
        if (isLeftover(dish)) {
          const servings = dish.leftover.servings;
          return (
            <div key={`${index}-${keyOf(dish)}`} className={`${styles.card} ${styles.cardLeftover} ${dishDone ? styles.cardDone : ""}`} {...dragProps(name, dishDone, index)}>
              <span className={styles.tag}>
                <Icon name={dishDone ? "coche" : "reste"} variant="full" size={12} />
                {dishDone ? "cuisiné" : "reste"}
              </span>
              <CardBody mobile={mobile} name={name} groups={g} hits={hitsOf(dish)} recipeId={recipe?.id} onOpen={props.onOpenRecipe} strong={i === 0} />
              {servings !== DEFAULT_LEFTOVER_SERVINGS && <PeoplePill text={`${servings} pers.`} />}
              {actions}
            </div>
          );
        }

        const main = i === 0;
        const pill = index === firstCooked && slot.servings != null ? `${slot.servings} pers.` : null;
        const photo = layout === "desktop" && recipe?.photo;
        // list view: the photo floats above the dish while it is hovered
        const peek = layout === "row" && recipe?.photo;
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
            {peek && (
              <span className={styles.cardPeek} aria-hidden="true">
                <Image src={peek.thumb} alt="" width={peek.width} height={peek.height} unoptimized />
              </span>
            )}
            {dishDone && (
              <span className={styles.tag}>
                <Icon name="coche" size={12} />
                cuisiné
              </span>
            )}
            <div className={styles.cardInner}>
              <CardBody mobile={mobile} name={name} groups={g} hits={hitsOf(dish)} recipeId={recipe?.id} onOpen={props.onOpenRecipe} strong={main} />
              {pill && <PeoplePill text={pill} />}
            </div>
            {actions}
          </div>
        );
      })}
      {/* at the foot of the meal, phone and desktop: « Repas cuisiné » and « Ajouter un plat » are not actions of one dish */}
      {foot}
      {props.picker}
    </div>
  );
}

const keyOf = (d: Dish) => ("name" in d ? d.name : isLeftover(d) ? `reste:${d.leftover.recipeId}:${d.leftover.of}` : d.recipeId);

/** Name of a dish: a button opening its recipe when it has one. Desktop: one dot; mobile: dots below. */
function CardBody({
  mobile,
  name,
  groups,
  hits,
  recipeId,
  onOpen,
  strong,
}: {
  mobile: boolean;
  name: string;
  groups: GroupId[];
  hits: AllergenHit[];
  recipeId?: string;
  onOpen: (id: string) => void;
  strong: boolean;
}) {
  const text = (
    <>
      {!mobile && (
        <span className={styles.cardDot} style={groups[0] ? { background: groupDot(groups[0]) } : undefined} aria-hidden="true" />
      )}
      {/* one line: a long name ends with « … », the whole name in the tooltip */}
      <span className={strong ? styles.cardName : styles.cardNameSide} title={name}>
        {name}
      </span>
      <AllergenMark subject={name} hits={hits} />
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
