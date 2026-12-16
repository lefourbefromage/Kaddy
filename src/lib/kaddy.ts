"use client";

import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, serverTimestamp, setDoc, writeBatch, type Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import { AISLES, fullOrder, knownAisle, type AisleArt } from "./aisles";
import type { Catalog } from "./catalog";
import { aisleOf, type HouseholdIngredients } from "./ingredients";
import { overrideKey, type Extra } from "./list";
import type { Recipe, Unit } from "./recipes";
import { ALL_SLOTS, getSlot, type Week } from "./weeks";

/* ---------- The shopping list of a week (docs/data-model.md, "Mon Kaddy computation") ---------- */

export type KaddyItem = {
  itemKey: string; // `${key}__${unit ?? "-"}`, id of its weeks/{weekId}/checks document
  key: string;
  name: string;
  qty: number | null;
  unit: Unit | null;
  aisleId: string; // "autres" when the product has no aisle yet
  unclassified: boolean;
  sources: { id: string; label: string; qty: number | null }[]; // id: "recipe:<id>" or "extra:<id>"; label: recipe title or "Hors menu"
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

export const itemKeyOf = (key: string, unit: Unit | null) => `${key}__${unit ?? "-"}`;
const UNCLASSIFIED = "autres";

/**
 * Recipes of the week's `recipe` slots (once per recipe, as in the Liste de courses; leftovers add
 * nothing), with the week's overrides, plus the Hors menu items, merged by key + unit.
 */
export function kaddyItems(
  week: Week | undefined,
  recipesById: Map<string, Recipe>,
  extras: Extra[],
  own: HouseholdIngredients | null,
  catalog: Catalog | null,
): KaddyItem[] {
  const items = new Map<string, KaddyItem>();
  const add = (
    key: string,
    name: string,
    qty: number | null,
    unit: Unit | null,
    aisleId: string | null,
    sourceId: string,
    source: string,
  ) => {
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
    item.sources.push({ id: sourceId, label: source, qty });
    items.set(itemKey, item);
  };

  const planned = new Set<string>();
  for (const ref of ALL_SLOTS) {
    const slot = getSlot(week, ref);
    if (slot?.kind === "recipe") planned.add(slot.recipeId);
  }
  const overrides = week?.listOverrides ?? {};
  for (const id of planned) {
    const recipe = recipesById.get(id);
    if (!recipe) continue;
    for (const ing of recipe.ingredients) {
      const o = overrides[overrideKey(recipe.id, ing.key)];
      if (o?.removed) continue;
      const qty = o && o.qty !== undefined ? o.qty : ing.qty;
      const unit = o && o.unit !== undefined ? o.unit : ing.unit;
      add(ing.key, ing.name, qty, unit, aisleOf(ing.key, own, catalog), `recipe:${recipe.id}`, recipe.title);
    }
  }
  for (const x of extras) add(x.key, x.name, x.qty, x.unit, knownAisle(x.aisleId) ?? aisleOf(x.key, own, catalog), `extra:${x.id}`, "Hors menu");
  return [...items.values()];
}

/** "2 Gnocchi + 3 One pot" when several sources add up, "Hors menu" for an off-menu product. */
export function sourceLine(item: KaddyItem) {
  if (item.sources.length === 1) return item.sources[0].label === "Hors menu" ? "Hors menu" : "";
  return item.sources.map((s) => (s.qty != null ? `${number.format(s.qty)} ${s.label}` : s.label)).join(" + ");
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

/** Effective ticks of the week's items; items to top up get their `topUp`. */
export function applyChecks(items: KaddyItem[], checks: Map<string, Check>) {
  const checked = new Set<string>();
  for (const item of items) {
    const { taken, topUp } = checkState(item, checks.get(item.itemKey));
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
