"use client";

import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, serverTimestamp, setDoc, writeBatch, type Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import { AISLES, fullOrder, knownAisle, type AisleArt } from "./aisles";
import type { Catalog } from "./catalog";
import { aisleOf, type HouseholdIngredients } from "./ingredients";
import type { Extra } from "./list";
import { DEFAULT_SERVINGS, canFactor, isCan, roundQty, splitCans, type Recipe, type Unit } from "./recipes";
import { MEASURES, isSpoon, measureFor, spoonWorth } from "./spoons";
import { ALL_SLOTS, getSlot, recipeIdsOf, shiftWeek, slotKey, slotLeftovers, type Week } from "./weeks";

/* ---------- The shopping list of a week (docs/data-model.md, "Mon Kaddy computation") ---------- */

export type KaddyItem = {
  itemKey: string; // itemKeyOf(key, unit), id of its weeks/{weekId}/checks document
  key: string;
  name: string;
  qty: number | null;
  unit: Unit | null;
  aisleId: string; // "autres" when the product has no aisle yet
  unclassified: boolean;
  sources: { id: string; label: string; qty: number | null }[]; // id: "recipe:<id>" or "extra:<id>"; label: recipe title or "Hors menu"
  /** A row of one can size: the product's cans all together, counted in « boîte » (its edits are made on them). */
  cans?: KaddyItem;
  /** The spoon rows added up in this g / ml / cl row: their itemKey, and what one spoon is worth in `unit`. */
  spoons?: { itemKey: string; worth: number }[];
  /** With `spoons`: the g / ml / cl come from Hors menu only, the recipes ask for spoons alone. */
  measuredByExtras?: boolean;
  /** Ticked earlier, but the list has asked for more since: the row is to buy again (see checkState). */
  topUp?: TopUp;
};

/** What was taken at the last tick, and what the list asks for on top of it. */
export type TopUp = {
  takenQty: number | null;
  takenAt: Date;
  more: number | null; // null: the unit cannot be compared, a new source asks for some
  newSources: string[]; // labels of the sources added since the tick
};

export type KaddyAisle = { id: string; label: string; illustration: AisleArt | null; unclassified: boolean; items: KaddyItem[] };

/** One row per product and unit; the cans share one, whatever their size, counted in « boîte ». */
export const itemKeyOf = (key: string, unit: Unit | null) => `${key}__${isCan(unit) ? "boîte" : (unit ?? "-")}`;
const UNCLASSIFIED = "autres";

/** Every itemKey a row stands for: its own (the product's for a can size) and the spoons added up in it. */
export const rowKeysOf = (item: KaddyItem) => [productKeyOf(item), ...(item.spoons?.map((s) => s.itemKey) ?? [])];

/**
 * Leftover people per dish of a meal: the week's leftovers that point at `slot`, plus next
 * Monday's leftovers that point back at it (a Sunday meal). Key: `${slotKey}|${recipeId}`.
 */
export function leftoverPeople(week: Week | undefined, nextMonday: Week | undefined) {
  const people = new Map<string, number>();
  const count = (of: string, recipeId: string, servings: number) => {
    const k = `${of}|${recipeId}`;
    people.set(k, (people.get(k) ?? 0) + (servings || 0));
  };
  for (const ref of ALL_SLOTS) {
    for (const { leftover: l } of slotLeftovers(getSlot(week, ref))) if (!l.of.includes("/")) count(l.of, l.recipeId, l.servings);
  }
  if (week && nextMonday) {
    const prefix = `${week.id}/`;
    for (const ref of ALL_SLOTS.filter((r) => r.day === "mon")) {
      for (const { leftover: l } of slotLeftovers(getSlot(nextMonday, ref))) {
        if (l.of.startsWith(prefix)) count(l.of.slice(prefix.length), l.recipeId, l.servings);
      }
    }
  }
  return people;
}

/**
 * The week's shopping list (docs/data-model.md, "Mon Kaddy computation"): every recipe dish of
 * the meals, scaled by the meal's people (plus the leftovers it feeds) over the recipe's servings,
 * merged by key + unit; then the week's list edits; then the Hors menu items.
 * The sizes of a can add up in one row, counted in « boîte » (splitCanRows gives each size its row).
 * The spoons of a product also asked for in g, ml or cl add up in that row (100 g + 2 càs of sugar → 124 g).
 * A recipe planned in two meals counts twice. `nextWeek` brings the Monday leftovers of Sunday.
 */
export function kaddyItems(
  week: Week | undefined,
  nextWeek: Week | undefined,
  recipesById: Map<string, Recipe>,
  extras: Extra[],
  own: HouseholdIngredients | null,
  catalog: Catalog | null,
  defaultServings = DEFAULT_SERVINGS,
): KaddyItem[] {
  const items = new Map<string, KaddyItem>();
  const add = (
    key: string,
    name: string,
    ownQty: number | null,
    ownUnit: Unit | null,
    aisleId: string | null,
    sourceId: string,
    source: string,
  ): KaddyItem => {
    const unit = isCan(ownUnit) ? "boîte" : ownUnit;
    const qty = ownQty == null ? null : ownQty * canFactor(ownUnit);
    const itemKey = itemKeyOf(key, unit);
    const item = items.get(itemKey) ?? {
      itemKey,
      key,
      name,
      qty: null,
      unit,
      aisleId: aisleId ?? UNCLASSIFIED,
      unclassified: !aisleId,
      sources: [],
    };
    if (qty != null) item.qty = (item.qty ?? 0) + qty;
    // A recipe planned twice is one source with both quantities added up.
    const same = item.sources.find((s) => s.id === sourceId);
    if (same) same.qty = same.qty != null && qty != null ? same.qty + qty : (same.qty ?? qty);
    else item.sources.push({ id: sourceId, label: source, qty });
    items.set(itemKey, item);
    return item;
  };

  const leftovers = leftoverPeople(week, nextWeek);
  for (const ref of ALL_SLOTS) {
    const slot = getSlot(week, ref);
    if (!slot) continue;
    // the meal's people cook its recipe dishes; its leftovers add to their source meal instead
    const mealPeople = slot.servings ?? defaultServings;
    for (const id of recipeIdsOf(slot)) {
      const recipe = recipesById.get(id);
      if (!recipe) continue;
      const people = mealPeople + (leftovers.get(`${slotKey(ref)}|${id}`) ?? 0);
      const ratio = people / (recipe.servings || DEFAULT_SERVINGS);
      for (const ing of recipe.ingredients) {
        const qty = ing.qty == null ? null : ing.qty * ratio;
        add(ing.key, ing.name, qty, ing.unit, aisleOf(ing.key, own, catalog), `recipe:${recipe.id}`, recipe.title);
      }
    }
  }

  // Units each product is asked for with a quantity, recipes and Hors menu together.
  const units = new Map<string, Set<Unit | null>>();
  for (const { key, qty, unit } of [...items.values(), ...extras]) {
    if (qty != null) units.set(key, (units.get(key) ?? new Set<Unit | null>()).add(unit));
  }
  const measureOf = (key: string, name: string) => measureFor(name, units.get(key) ?? new Set());
  const joinSpoon = (item: KaddyItem, itemKey: string, worth: number) => {
    if (!item.spoons?.some((s) => s.itemKey === itemKey)) item.spoons = [...(item.spoons ?? []), { itemKey, worth }];
  };

  const overrides = week?.itemOverrides ?? {};
  const edit = (item: KaddyItem) => {
    const o = overrides[item.itemKey];
    if (o?.removed) items.delete(item.itemKey);
    else if (o?.qty !== undefined) item.qty = o.qty;
  };
  // The spoon rows first, with their own edits; then the rows they join, whose edits cover the whole.
  for (const item of [...items.values()].filter((i) => isSpoon(i.unit))) {
    edit(item);
    const to = measureOf(item.key, item.name);
    if (!to || !isSpoon(item.unit) || !items.delete(item.itemKey)) continue;
    const worth = spoonWorth(item.name, item.unit, to);
    const itemKey = itemKeyOf(item.key, to);
    const row = items.get(itemKey) ?? { ...item, itemKey, unit: to, qty: null, sources: [], measuredByExtras: true };
    if (item.qty != null) row.qty = (row.qty ?? 0) + item.qty * worth;
    for (const s of item.sources) {
      const qty = s.qty == null ? null : s.qty * worth;
      const same = row.sources.find((x) => x.id === s.id);
      if (same) same.qty = same.qty != null && qty != null ? same.qty + qty : (same.qty ?? qty);
      else row.sources.push({ ...s, qty });
    }
    joinSpoon(row, item.itemKey, worth);
    items.set(itemKey, row);
  }
  for (const item of [...items.values()]) {
    if (!isSpoon(item.unit)) edit(item);
    if (item.qty) item.qty = roundQty(item.qty, item.unit); // 0: the Hors menu part alone (setRowQty)
  }

  for (const x of extras) {
    const aisleId = knownAisle(x.aisleId) ?? aisleOf(x.key, own, catalog);
    const to = isSpoon(x.unit) ? measureOf(x.key, x.name) : undefined;
    if (to && isSpoon(x.unit)) {
      const worth = spoonWorth(x.name, x.unit, to);
      const row = add(x.key, x.name, x.qty == null ? null : x.qty * worth, to, aisleId, `extra:${x.id}`, "Hors menu");
      joinSpoon(row, itemKeyOf(x.key, x.unit), worth);
    } else add(x.key, x.name, x.qty, x.unit, aisleId, `extra:${x.id}`, "Hors menu");
  }
  for (const item of items.values()) if (item.spoons && item.qty) item.qty = roundQty(item.qty, item.unit);
  return [...items.values()];
}

/**
 * One row per can size, as few cans as possible, the biggest first: 10 small ones → 2 grosse boîte,
 * then 1 boîte. Each has its own tick; `cans` keeps the product's total and its itemKey.
 */
export const splitCanRows = (items: KaddyItem[]): KaddyItem[] =>
  items.flatMap((item) => {
    if (item.qty == null || !isCan(item.unit)) return [item];
    const cans = { ...item, qty: roundQty(item.qty, item.unit) };
    return splitCans(cans.qty, cans.unit).map(({ n, size }) => ({
      ...item,
      itemKey: size === "boîte" ? item.itemKey : `${item.itemKey}-${size.split(" ")[0]}`,
      qty: n,
      unit: size,
      cans,
    }));
  });

/** The itemKey of the product behind a row: the same for all its can sizes. */
export const productKeyOf = (item: KaddyItem) => item.cans?.itemKey ?? item.itemKey;

/** The week after `weekId`, for the Monday leftovers of its Sunday. */
export const nextWeekOf = (weeks: Map<string, Week>, weekId: string) => weeks.get(shiftWeek(weekId, 1));

/** "2 Gnocchi + 3 One pot" when several sources add up, "Hors menu" for an off-menu product. */
export function sourceLine(item: KaddyItem) {
  if (item.sources.length === 1) return item.sources[0].label === "Hors menu" ? "Hors menu" : "";
  return item.sources
    .map((s) => (s.qty != null ? `${number.format(roundQty(s.qty, item.unit))} ${s.label}` : s.label))
    .join(" + ");
}
const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/** Aisles in the household's order (unknown ones after), items sorted alphabetically inside. */
export function byAisle(items: KaddyItem[], aisleOrder: string[]): KaddyAisle[] {
  return fullOrder(aisleOrder)
    .map((id) => {
      const aisle = AISLES.find((a) => a.id === id);
      const inAisle = items
        .filter((i) => i.aisleId === id)
        .sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }));
      return {
        id,
        label: aisle?.label ?? id,
        illustration: aisle?.illustration ?? null,
        unclassified: inAisle.some((i) => i.unclassified),
        items: inAisle,
      };
    })
    .filter((a) => a.items.length > 0);
}

/* ---------- Ticks: one document per item (weeks/{weekId}/checks/{itemKey}) ---------- */

/**
 * A tick document. `qty` (the total shown when ticked, null when the item has no quantity) and
 * `sources` (ids of the recipes and Hors menu items behind it) are absent on ticks written
 * before they existed: those stay ticked whatever the list asks for since.
 */
export type Check = { checked: boolean; at: Date | null; qty?: number | null; sources?: string[] };

const checksOf = (householdId: string, weekId: string) =>
  collection(db, "households", householdId, "weeks", weekId, "checks");

/** The week's tick documents by itemKey, kept in sync across the household's devices. */
export function useChecks(householdId: string, weekId: string) {
  const [checks, setChecks] = useState<Map<string, Check> | null>(null);
  useEffect(
    () =>
      onSnapshot(
        checksOf(householdId, weekId),
        (snap) =>
          setChecks(
            new Map(
              snap.docs.map((d) => {
                const data = d.data();
                const check: Check = { checked: !!data.checked, at: (data.at as Timestamp | null)?.toDate() ?? null };
                if (data.qty !== undefined) check.qty = typeof data.qty === "number" ? data.qty : null;
                if (Array.isArray(data.sources)) check.sources = data.sources.filter((x): x is string => typeof x === "string");
                return [d.id, check];
              }),
            ),
          ),
        () => setChecks((c) => c ?? new Map()),
      ),
    [householdId, weekId],
  );
  return checks;
}

const EPSILON = 1e-6;

/**
 * Is the item in the cart? Ticked, and the list asks for no more than was taken: same key + unit
 * total at most the ticked `qty`; when the quantities cannot be compared (no quantity on either
 * side), no source added since. Otherwise it comes back to buy, with what is missing.
 */
export function checkState(item: KaddyItem, check: Check | undefined): { taken: boolean; topUp?: TopUp } {
  if (!check?.checked) return { taken: false };
  if (check.qty === undefined) return { taken: true }; // tick written before qty existed
  const takenAt = check.at ?? new Date();
  const known = new Set(check.sources ?? []);
  const newSources = item.sources.filter((s) => !known.has(s.id)).map((s) => s.label);
  if (item.qty != null && check.qty != null) {
    const more = Math.round((item.qty - check.qty) * 1000) / 1000;
    if (more <= EPSILON) return { taken: true };
    return { taken: false, topUp: { takenQty: check.qty, takenAt, more, newSources } };
  }
  if (newSources.length === 0) return { taken: true };
  return { taken: false, topUp: { takenQty: check.qty, takenAt, more: null, newSources } };
}

/**
 * The tick that counts for a row when its product goes from spoons to g / ml / cl or back during the
 * week: what was ticked under the other key is still in the cart, unless this row was touched since.
 */
function tickOf(item: KaddyItem, checks: Map<string, Check>): Check | undefined {
  const check = checks.get(item.itemKey);
  const time = (c: Check) => c.at?.getTime() ?? Infinity; // null: just written here
  if (item.spoons && item.unit) {
    if (check?.checked && check.qty == null) return check;
    let tick = check;
    for (const { itemKey, worth } of item.spoons) {
      const spoon = checks.get(itemKey);
      if (!spoon?.checked || spoon.qty == null) continue;
      const covered = !check?.checked || (spoon.sources ?? []).every((id) => check.sources?.includes(id));
      if (check && covered && time(check) >= time(spoon)) continue;
      const before = tick?.checked ? tick : undefined;
      tick = {
        checked: true,
        at: before && time(before) > time(spoon) ? before.at : spoon.at,
        qty: roundQty((before?.qty ?? 0) + spoon.qty * worth, item.unit),
        sources: [...new Set([...(before?.sources ?? []), ...(spoon.sources ?? [])])],
      };
    }
    return tick;
  }
  if (isSpoon(item.unit) && !check?.checked && item.qty != null) {
    for (const to of MEASURES) {
      const joined = checks.get(itemKeyOf(item.key, to));
      if (!joined?.checked || joined.qty == null || (check && time(check) >= time(joined))) continue;
      const enough = roundQty(item.qty * spoonWorth(item.name, item.unit, to), to) <= joined.qty;
      if (enough && item.sources.every((s) => joined.sources?.includes(s.id))) return { ...checkOf(item), at: joined.at };
    }
  }
  return check;
}

/** Effective ticks of the week's items; items to top up get their `topUp`. */
export function applyChecks(items: KaddyItem[], checks: Map<string, Check>) {
  const checked = new Set<string>();
  for (const item of items) {
    const { taken, topUp } = checkState(item, tickOf(item, checks));
    if (taken) checked.add(item.itemKey);
    if (topUp) item.topUp = topUp;
  }
  return checked;
}

/** The tick of an item as shown now: its total and its sources, to notice what the list adds later. */
export const checkOf = (item: KaddyItem): Check => ({
  checked: true,
  at: null,
  qty: item.qty,
  sources: [...new Set(item.sources.map((s) => s.id))],
});

/**
 * Not awaited: the local write reaches the listener at once (optimistic), then the other phones.
 * `at` null means now; a restored tick keeps its own date.
 */
export function setCheck(householdId: string, weekId: string, itemKey: string, check: Check) {
  const data: Record<string, unknown> = { checked: check.checked, at: check.at ?? serverTimestamp() };
  if (check.checked && check.qty !== undefined) data.qty = check.qty;
  if (check.checked && check.sources) data.sources = check.sources;
  return setDoc(doc(checksOf(householdId, weekId), itemKey), data).catch((e) => console.error("setCheck", e));
}

/** "Tout décocher": removes the week's tick documents. */
export function clearChecks(householdId: string, weekId: string, itemKeys: Iterable<string>) {
  const batch = writeBatch(db);
  for (const k of itemKeys) batch.delete(doc(checksOf(householdId, weekId), k));
  return batch.commit().catch((e) => console.error("clearChecks", e));
}
