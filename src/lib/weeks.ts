"use client";

import { useEffect, useState } from "react";
import { FieldPath, collection, deleteField, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { noteMealAdded } from "./install";

/* ---------- Week & day arithmetic (ISO weeks, local time) ---------- */

export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const MEALS = ["lunch", "dinner"] as const;
export type Day = (typeof DAYS)[number];
export type Meal = (typeof MEALS)[number];
export type SlotRef = { day: Day; meal: Meal };

export const DAY_LABELS: Record<Day, string> = {
  mon: "lundi", tue: "mardi", wed: "mercredi", thu: "jeudi", fri: "vendredi", sat: "samedi", sun: "dimanche",
};
export const MEAL_LABELS: Record<Meal, string> = { lunch: "midi", dinner: "soir" };

const atNoon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

/** "2026-W43" for the ISO week containing `date`. */
export function weekIdOf(date: Date): string {
  const d = atNoon(date);
  const thursday = addDays(d, 3 - ((d.getDay() + 6) % 7));
  const jan4 = new Date(thursday.getFullYear(), 0, 4, 12);
  const week = 1 + Math.round((thursday.getTime() - addDays(jan4, -((jan4.getDay() + 6) % 7)).getTime()) / 6048e5);
  return `${thursday.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** Monday (noon, local) of an ISO week. */
export function mondayOf(weekId: string): Date {
  const [y, w] = weekId.split("-W").map(Number);
  const jan4 = new Date(y, 0, 4, 12);
  return addDays(jan4, -((jan4.getDay() + 6) % 7) + (w - 1) * 7);
}

export const shiftWeek = (weekId: string, n: number) => weekIdOf(addDays(mondayOf(weekId), 7 * n));
export const dateOf = (weekId: string, day: Day) => addDays(mondayOf(weekId), DAYS.indexOf(day));
export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const todayIso = () => isoDate(new Date());
export const isoDaysAgo = (n: number) => {
  const d = new Date();
  return isoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 12));
};

/** Chronological index of a slot in its week (0 = Monday lunch … 13 = Sunday dinner). */
export const slotIndex = ({ day, meal }: SlotRef) => DAYS.indexOf(day) * 2 + MEALS.indexOf(meal);
export const slotLabel = ({ day, meal }: SlotRef) => `${DAY_LABELS[day]} ${MEAL_LABELS[meal]}`;
export const slotKey = ({ day, meal }: SlotRef) => `${day}.${meal}`;
export const parseSlotKey = (key: string): SlotRef => {
  const [day, meal] = key.split(".") as [Day, Meal];
  return { day, meal };
};
export const ALL_SLOTS: SlotRef[] = DAYS.flatMap((day) => MEALS.map((meal) => ({ day, meal })));

/* ---------- Firestore ---------- */

/** A leftover eaten in a meal: a dish cooked earlier, whose people add to that meal's quantities. */
export type Leftover = {
  recipeId: string;
  of: string; // "tue.dinner" (same week), or "2026-W42/sun.dinner" on a Monday (last Sunday)
  servings: number; // people eating the leftover, added to the source meal's quantity to cook
};

/**
 * A dish of a meal: one of the household's recipes, a plain name ("Indien", "Picnic plage"), or a
 * leftover (« Reste », next to cooked dishes: a leftover and a dessert).
 * done: this dish was cooked (each dish of a meal is ticked on its own).
 */
export type Dish = ({ recipeId: string } | { name: string } | { leftover: Leftover }) & { done?: true };

export type MealSlot = {
  kind: "meal";
  dishes: Dish[]; // order of addition; shown sorted by recipe type
  servings?: number; // people of the cooked dishes; absent = household.defaultServings
};

/** Before leftovers became dishes, a slot held one leftover alone. Read only: see normalizeSlot. */
type LegacyLeftoverSlot = Leftover & { kind: "leftover"; done?: boolean };

// done: every dish was cooked. Kept equal to « every dish done »; a meal ticked before dishes had
// their own flag has only this one (see mealDishes).
export type Slot = MealSlot & { done?: boolean };

/** A slot as stored: a legacy leftover slot becomes a meal of one leftover dish. */
export function normalizeSlot(stored: Slot | LegacyLeftoverSlot): Slot {
  if (stored.kind !== "leftover") return stored;
  const { recipeId, of, servings, done } = stored;
  return { kind: "meal", dishes: [done ? { leftover: { recipeId, of, servings }, done: true } : { leftover: { recipeId, of, servings } }] };
}

export const isLeftover = (d: Dish): d is { leftover: Leftover } & { done?: true } => "leftover" in d;
/** The recipe a dish serves: its own, or the leftover's (none for a plain name). */
export const dishRecipeId = (d: Dish): string | null => ("recipeId" in d ? d.recipeId : "leftover" in d ? d.leftover.recipeId : null);
/** Leftovers of a slot, with their index among its dishes. */
export const slotLeftovers = (slot: Slot | undefined) =>
  (slot?.dishes ?? []).flatMap((d, index) => (isLeftover(d) ? [{ index, leftover: d.leftover }] : []));

/** A Mon Kaddy list edit for this week only, on a merged item (`itemKey`). */
export type ItemOverride = { qty?: number | null; removed?: true };

export type Week = {
  id: string;
  slots: Partial<Record<Day, Partial<Record<Meal, Slot>>>>;
  itemOverrides?: Record<string, ItemOverride>;
  /** Mon placard this week (src/lib/pantry.ts, WeekPantry). */
  pantryRebuy?: Record<string, true>;
  pantryChecked?: Record<string, true>;
};

/** People of a new leftover until the menu asks. */
export const DEFAULT_LEFTOVER_SERVINGS = 2;

export const recipeDish = (recipeId: string): MealSlot => ({ kind: "meal", dishes: [{ recipeId }] });
export const namedDish = (name: string): MealSlot => ({ kind: "meal", dishes: [{ name }] });

/** Recipe ids of a meal's cooked dishes (plain names and leftovers left out): what is shopped for. */
export const recipeIdsOf = (slot: Slot | undefined): string[] =>
  (slot?.dishes ?? []).flatMap((d) => ("recipeId" in d ? [d.recipeId] : []));

/** Every recipe a slot serves: its cooked dishes and its leftovers. */
export const slotRecipeIds = (slot: Slot | undefined): string[] =>
  (slot?.dishes ?? []).flatMap((d) => {
    const id = dishRecipeId(d);
    return id ? [id] : [];
  });

/** A slot made only of leftovers (nothing cooked there). */
export const onlyLeftovers = (slot: Slot | undefined) => !!slot?.dishes.length && slot.dishes.every(isLeftover);

/** "Gnocchi + Salade verte": the names of a slot's dishes (a deleted recipe says so). */
export function slotTitle(slot: Slot | undefined, titleOf: (recipeId: string) => string | undefined): string {
  if (!slot) return "";
  return slot.dishes
    .map((d) => {
      if ("name" in d) return d.name;
      const title = titleOf(dishRecipeId(d)!) ?? "Recette supprimée";
      return isLeftover(d) ? `Reste : ${title}` : title;
    })
    .join(" + ");
}

/** "of" of a leftover pointing at a slot of `weekId`, seen from a slot of `fromWeekId`. */
export const leftoverOf = (weekId: string, ref: SlotRef, fromWeekId: string) =>
  weekId === fromWeekId ? slotKey(ref) : `${weekId}/${slotKey(ref)}`;

export const getSlot = (week: Week | undefined, ref: SlotRef) => week?.slots?.[ref.day]?.[ref.meal];

/** The week's slots with every legacy leftover slot read as a meal (useWeeks). */
function normalizeSlots(slots: Week["slots"] | undefined): Week["slots"] {
  const out: Week["slots"] = {};
  for (const [day, meals] of Object.entries(slots ?? {}) as [Day, Partial<Record<Meal, Slot | LegacyLeftoverSlot>>][]) {
    out[day] = {};
    for (const [meal, slot] of Object.entries(meals ?? {}) as [Meal, Slot | LegacyLeftoverSlot][]) {
      if (slot) out[day]![meal] = normalizeSlot(slot);
    }
  }
  return out;
}

const weeksOf = (householdId: string) => collection(db, "households", householdId, "weeks");

/**
 * Every week document of the household, kept in sync. A few dozen small documents a year:
 * one listener serves the menu, the cooking stats and the grocery list.
 */
export function useWeeks(householdId: string) {
  const [weeks, setWeeks] = useState<Map<string, Week> | null>(null);
  useEffect(
    () =>
      onSnapshot(
        weeksOf(householdId),
        (snap) =>
          setWeeks(
            new Map(
              snap.docs.map((d) => {
                const data = d.data() as Omit<Week, "id">;
                return [d.id, { ...data, id: d.id, slots: normalizeSlots(data.slots) }];
              }),
            ),
          ),
        () => setWeeks((w) => w ?? new Map()),
      ),
    [householdId],
  );
  return weeks;
}

/** Fills a slot. Not awaited by the UI: the local write shows up at once (latency compensation). */
export function setSlot(householdId: string, weekId: string, ref: SlotRef, slot: Slot) {
  // mergeFields, not merge: the new meal replaces the old one whole (no stray dish, of or done).
  return setDoc(
    doc(weeksOf(householdId), weekId),
    { slots: { [ref.day]: { [ref.meal]: slot } }, updatedAt: serverTimestamp() },
    { mergeFields: [slotPath(ref), "updatedAt"] },
  ).catch((e) => console.error("setSlot", e));
}

const slotPath = ({ day, meal }: SlotRef) => `slots.${day}.${meal}`;

/** A meal's dishes with their own done flag (a meal ticked whole before V2 has every dish done). */
export const mealDishes = (slot: MealSlot & { done?: boolean }): Dish[] =>
  slot.done ? slot.dishes.map((d) => ({ ...d, done: true as const })) : slot.dishes;

export const isDishDone = (slot: Slot, index: number) => !!mealDishes(slot)[index]?.done;

/** A meal rebuilt from its dishes: done when every dish is (Firestore takes no undefined field). */
function withDishes(slot: MealSlot & { done?: boolean }, dishes: Dish[]): Slot {
  const clean = dishes.map((d) => {
    const { done, ...rest } = d;
    return (done ? { ...rest, done: true } : rest) as Dish;
  });
  const { done: _done, ...rest } = slot;
  void _done;
  return clean.length && clean.every((d) => d.done) ? { ...rest, dishes: clean, done: true } : { ...rest, dishes: clean };
}

/** Ticks or unticks every dish of a meal (« Repas cuisiné »). Writes the slot whole (a legacy one too). */
export function setSlotDone(householdId: string, weekId: string, week: Week | undefined, ref: SlotRef, done: boolean) {
  const slot = getSlot(week, ref);
  if (!slot) return;
  return setSlot(householdId, weekId, ref, withDishes(slot, slot.dishes.map((d) => ({ ...d, done: done ? true : undefined }))));
}

/** Ticks or unticks one dish of a meal; the meal is done once all its dishes are. */
export function setDishDone(householdId: string, weekId: string, week: Week | undefined, ref: SlotRef, index: number, done: boolean) {
  const slot = getSlot(week, ref);
  if (!slot) return;
  const dishes = mealDishes(slot).map((d, i) => (i === index ? { ...d, done: done ? (true as const) : undefined } : d));
  return setSlot(householdId, weekId, ref, withDishes(slot, dishes));
}

/**
 * Leftovers stay after their dish: once a move changed the week's slots, each leftover pointing at a
 * renamed slot follows it, and one that would come before (or on) its dish is removed.
 * `renamed`: old slot key → new slot key of the moved meals; `follow`: a moved dish
 * (`${oldKey}|${recipeId}` → new key) whose leftovers follow it alone.
 */
function fixLeftovers(slots: Map<string, Slot | undefined>, renamed: Map<string, string>, follow?: { from: string; recipeId: string; to: string }) {
  const order = ALL_SLOTS.map(slotKey);
  for (const [here, slot] of slots) {
    if (!slot || !slotLeftovers(slot).length) continue;
    const dishes = slot.dishes.flatMap((d) => {
      if (!isLeftover(d) || d.leftover.of.includes("/")) return [d];
      const { of, recipeId } = d.leftover;
      const newOf = follow ? (of === follow.from && recipeId === follow.recipeId ? follow.to : of) : (renamed.get(of) ?? of);
      if (order.indexOf(newOf) >= order.indexOf(here)) return [];
      return newOf === of ? [d] : [{ ...d, leftover: { ...d.leftover, of: newOf } }];
    });
    if (dishes.length === slot.dishes.length && dishes.every((d, i) => d === slot.dishes[i])) continue;
    slots.set(here, dishes.length ? withDishes(slot, dishes) : undefined);
  }
}

/** Writes the slots that changed between `before` and `after` (whole, or deleted when emptied). */
function writeSlots(householdId: string, weekId: string, before: Map<string, Slot | undefined>, after: Map<string, Slot | undefined>, label: string) {
  const fields: Record<string, unknown> = { updatedAt: serverTimestamp() };
  for (const [key, slot] of after) {
    if (slot === before.get(key)) continue;
    fields[slotPath(parseSlotKey(key))] = slot ?? deleteField();
  }
  if (Object.keys(fields).length === 1) return;
  return updateDoc(doc(weeksOf(householdId), weekId), fields).catch((e) => console.error(label, e));
}

const slotsOf = (week: Week | undefined) => new Map(ALL_SLOTS.map((r) => [slotKey(r), getSlot(week, r)]));

/**
 * Moves a meal to another slot of the same week; a meal already there takes the freed place
 * (swap). Leftovers pointing at a moved meal follow it.
 */
export function moveSlot(householdId: string, weekId: string, week: Week | undefined, from: SlotRef, to: SlotRef) {
  const moving = getSlot(week, from);
  const other = getSlot(week, to);
  // A ticked meal was eaten: it never moves, neither dragged nor swapped away.
  if (!moving || moving.done || other?.done || slotKey(from) === slotKey(to)) return;
  const before = slotsOf(week);
  const after = new Map(before);
  after.set(slotKey(to), moving);
  after.set(slotKey(from), other);
  const renamed = new Map<string, string>([[slotKey(from), slotKey(to)]]);
  if (other) renamed.set(slotKey(to), slotKey(from));
  fixLeftovers(after, renamed);
  return writeSlots(householdId, weekId, before, after, "moveSlot");
}

/**
 * Adds a dish to a slot: appended to the meal already there (a leftover too), or a new meal.
 * Not awaited by the UI.
 */
export function addDish(
  householdId: string,
  weekId: string,
  week: Week | undefined,
  ref: SlotRef,
  dish: Dish,
  /** People of a new meal (the recipe page's « N pers. »); a meal already cooking keeps its own. */
  servings?: number,
) {
  noteMealAdded();
  const slot = getSlot(week, ref);
  if (slot) {
    // a meal of leftovers only had nothing cooked yet: the first cooked dish brings its people
    const withPeople = servings && onlyLeftovers(slot) && !isLeftover(dish) ? { ...slot, servings } : slot;
    return setSlot(householdId, weekId, ref, withDishes(withPeople, [...mealDishes(slot), dish]));
  }
  return setSlot(householdId, weekId, ref, { kind: "meal", dishes: [dish], ...(servings ? { servings } : {}) });
}

/** Removes one dish of a meal; the last one empties the slot (its leftovers stay, pointing at nothing). */
export function removeDish(householdId: string, weekId: string, week: Week | undefined, ref: SlotRef, index: number) {
  const slot = getSlot(week, ref);
  if (!slot) return;
  const dishes = mealDishes(slot).filter((_, i) => i !== index);
  if (!dishes.length) return clearSlot(householdId, weekId, ref);
  return setSlot(householdId, weekId, ref, withDishes(slot, dishes));
}

/** Changes the text of a dish without a recipe (« Indien », « Picnic plage »); a recipe or a leftover keeps its name. */
export function renameDish(householdId: string, weekId: string, week: Week | undefined, ref: SlotRef, index: number, name: string) {
  const slot = getSlot(week, ref);
  const text = name.trim();
  if (!slot || !text) return;
  const dishes = mealDishes(slot).map((d, i) => (i === index && "name" in d ? { ...d, name: text } : d));
  return setSlot(householdId, weekId, ref, withDishes(slot, dishes));
}

/**
 * Moves one dish of a meal to another meal of the same week: added to the meal there, never onto a
 * cooked meal. A meal of a single dish going to a free meal moves whole (its people and leftovers
 * follow). Leftovers of the moved recipe follow it; a leftover never goes before (or on) its dish.
 */
export function moveDish(householdId: string, weekId: string, week: Week | undefined, from: SlotRef, index: number, to: SlotRef) {
  const source = getSlot(week, from);
  const target = getSlot(week, to);
  if (!source || slotKey(from) === slotKey(to) || target?.done) return;
  const dishes = mealDishes(source);
  const dish = dishes[index];
  if (!dish || dish.done) return;
  const order = ALL_SLOTS.map(slotKey);
  if (isLeftover(dish) && !dish.leftover.of.includes("/") && order.indexOf(dish.leftover.of) >= order.indexOf(slotKey(to))) return;
  if (!target && dishes.length === 1) return moveSlot(householdId, weekId, week, from, to);

  const { done: _done, ...moved } = dish;
  void _done;
  const rest = dishes.filter((_, i) => i !== index);
  const before = slotsOf(week);
  const after = new Map(before);
  after.set(slotKey(from), rest.length ? withDishes(source, rest) : undefined);
  after.set(slotKey(to), target ? withDishes(target, [...mealDishes(target), moved as Dish]) : { kind: "meal", dishes: [moved as Dish] });
  if ("recipeId" in moved) fixLeftovers(after, new Map(), { from: slotKey(from), recipeId: moved.recipeId, to: slotKey(to) });
  return writeSlots(householdId, weekId, before, after, "moveDish");
}

/** People of a meal's cooked dishes; null (back to the household default) removes the field. */
export function setSlotServings(householdId: string, weekId: string, week: Week | undefined, ref: SlotRef, servings: number | null) {
  const slot = getSlot(week, ref);
  if (!slot) return;
  const { servings: _old, ...rest } = slot;
  void _old;
  return setSlot(householdId, weekId, ref, servings == null ? rest : { ...rest, servings });
}

/** People eating one leftover of a meal (0 to 20). */
export function setLeftoverServings(householdId: string, weekId: string, week: Week | undefined, ref: SlotRef, index: number, servings: number) {
  const slot = getSlot(week, ref);
  const dish = slot?.dishes[index];
  if (!slot || !dish || !isLeftover(dish)) return;
  const dishes = slot.dishes.map((d, i) => (i === index ? { ...dish, leftover: { ...dish.leftover, servings } } : d));
  return setSlot(householdId, weekId, ref, { ...slot, dishes });
}

/** Mon Kaddy list edit of this week (null removes it). setDoc: the week may not exist yet. */
export function setItemOverride(householdId: string, weekId: string, itemKey: string, value: ItemOverride | null) {
  const ref = doc(weeksOf(householdId), weekId);
  const write = value
    ? setDoc(ref, { itemOverrides: { [itemKey]: value }, updatedAt: serverTimestamp() }, { mergeFields: [new FieldPath("itemOverrides", itemKey), "updatedAt"] })
    : updateDoc(ref, new FieldPath("itemOverrides", itemKey), deleteField(), "updatedAt", serverTimestamp());
  return write.catch((e) => console.error("setItemOverride", e));
}

export function clearSlot(householdId: string, weekId: string, ref: SlotRef) {
  return updateDoc(doc(weeksOf(householdId), weekId), {
    [slotPath(ref)]: deleteField(),
    updatedAt: serverTimestamp(),
  }).catch((e) => console.error("clearSlot", e));
}

/** First empty slot from now on (today's slots included), this week then the next ones. */
export function firstFreeSlot(weeks: Map<string, Week>, from = new Date()): { weekId: string; ref: SlotRef } {
  const today = isoDate(from);
  for (let n = 0; n < 52; n++) {
    const weekId = shiftWeek(weekIdOf(from), n);
    const week = weeks.get(weekId);
    for (const ref of ALL_SLOTS) {
      if (isoDate(dateOf(weekId, ref.day)) < today) continue;
      if (!getSlot(week, ref)) return { weekId, ref };
    }
  }
  return { weekId: shiftWeek(weekIdOf(from), 52), ref: ALL_SLOTS[0] };
}

/* ---------- Cooking stats, derived from the weeks ---------- */

export type CookStats = Map<string, { count: number; last: string }>;

/** How often each recipe was planned up to today (leftovers excluded) and when last. */
export function cookStats(weeks: Map<string, Week> | null): CookStats {
  const stats: CookStats = new Map();
  if (!weeks) return stats;
  const today = todayIso();
  for (const week of weeks.values()) {
    for (const ref of ALL_SLOTS) {
      const ids = recipeIdsOf(getSlot(week, ref));
      if (!ids.length) continue;
      const date = isoDate(dateOf(week.id, ref.day));
      if (date > today) continue;
      for (const id of ids) {
        const s = stats.get(id);
        if (!s) stats.set(id, { count: 1, last: date });
        else {
          s.count++;
          if (date > s.last) s.last = date;
        }
      }
    }
  }
  return stats;
}

/* ---------- French labels ---------- */

const dayMonthFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });
/** "19 octobre", "1er novembre". */
export const dayMonth = { format: (d: Date) => dayMonthFormat.format(d).replace(/^1 /, "1er ") };
const shortMonth = new Intl.DateTimeFormat("fr-FR", { month: "short" });

/** "Semaine du 19 au 25 octobre" / "du 28 septembre au 4 octobre". */
export function weekTitle(weekId: string) {
  const mon = mondayOf(weekId);
  const sun = dateOf(weekId, "sun");
  return mon.getMonth() === sun.getMonth()
    ? `Semaine du ${mon.getDate() === 1 ? "1er" : mon.getDate()} au ${dayMonth.format(sun)}`
    : `Semaine du ${dayMonth.format(mon)} au ${dayMonth.format(sun)}`;
}

/** "19 – 25 oct." / "28 sept. – 4 oct." */
export function weekRange(weekId: string) {
  const mon = mondayOf(weekId);
  const sun = dateOf(weekId, "sun");
  return mon.getMonth() === sun.getMonth()
    ? `${mon.getDate()} – ${sun.getDate()} ${shortMonth.format(sun)}`
    : `${mon.getDate()} ${shortMonth.format(mon)} – ${sun.getDate()} ${shortMonth.format(sun)}`;
}

export function relativeWeek(weekId: string) {
  const current = weekIdOf(new Date());
  const diff = Math.round((mondayOf(weekId).getTime() - mondayOf(current).getTime()) / 6048e5);
  if (diff === 0) return "Cette semaine";
  if (diff === 1) return "Semaine prochaine";
  if (diff === -1) return "Semaine dernière";
  return diff > 0 ? `Dans ${diff} semaines` : `Il y a ${-diff} semaines`;
}

/** "jeudi soir" in the current week, "jeudi 29 octobre soir" otherwise. */
export function whenLabel(weekId: string, ref: SlotRef) {
  if (weekId === weekIdOf(new Date())) return slotLabel(ref);
  return `${DAY_LABELS[ref.day]} ${dayMonth.format(dateOf(weekId, ref.day))} ${MEAL_LABELS[ref.meal]}`;
}

/** "Il y a 5 semaines" from an ISO date. */
export function since(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const days = Math.round((atNoon(new Date()).getTime() - new Date(y, m - 1, d, 12).getTime()) / 864e5);
  if (days < 7) return days <= 0 ? "Aujourd’hui" : days === 1 ? "Hier" : `Il y a ${days} jours`;
  const w = Math.floor(days / 7);
  return w === 1 ? "Il y a 1 semaine" : `Il y a ${w} semaines`;
}
