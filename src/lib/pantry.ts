"use client";

import { useEffect, useState } from "react";
import { FieldPath, collection, deleteDoc, deleteField, doc, onSnapshot, serverTimestamp, setDoc, updateDoc, writeBatch, type Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import type { Catalog } from "./catalog";
import { aisleOf, type HouseholdIngredients } from "./ingredients";
import type { KaddyItem } from "./kaddy";

/* ---------- Mon placard (households/{hid}/pantry/{key}, docs/data-model.md) ---------- */

/**
 * A product the household always has at home: no quantity, just « j'en ai ». The id is the
 * product key, the same as the recipes' ingredients, so « sauce soja » in a recipe finds it.
 */
export type PantryItem = { key: string; name: string; aisleId: string | null; addedAt: Date | null };
export type Pantry = Map<string, PantryItem>;

const pantryOf = (householdId: string) => collection(db, "households", householdId, "pantry");

export function usePantry(householdId: string) {
  const [pantry, setPantry] = useState<Pantry | null>(null);
  useEffect(
    () =>
      onSnapshot(
        pantryOf(householdId),
        (snap) =>
          setPantry(
            new Map(
              snap.docs.map((d) => {
                const data = d.data();
                const item: PantryItem = {
                  key: d.id,
                  name: typeof data.name === "string" ? data.name : d.id,
                  aisleId: typeof data.aisleId === "string" ? data.aisleId : null,
                  addedAt: (data.addedAt as Timestamp | null)?.toDate() ?? null,
                };
                return [d.id, item];
              }),
            ),
          ),
        () => setPantry((p) => p ?? new Map()),
      ),
    [householdId],
  );
  return pantry;
}

/** Not awaited: the local write reaches the listener at once (optimistic), then the other phones. */
export const addToPantry = (householdId: string, p: { key: string; name: string; aisleId: string | null }) =>
  setDoc(doc(pantryOf(householdId), p.key), { name: p.name, aisleId: p.aisleId, addedAt: serverTimestamp() }).catch((e) =>
    console.error("addToPantry", e),
  );

export const removeFromPantry = (householdId: string, key: string) =>
  deleteDoc(doc(pantryOf(householdId), key)).catch((e) => console.error("removeFromPantry", e));

/** « Choisir un rayon » on a pantry product: kept with it, so « Remettre » and the list agree. */
export const setPantryAisle = (householdId: string, key: string, aisleId: string) =>
  updateDoc(doc(pantryOf(householdId), key), { aisleId }).catch((e) => console.error("setPantryAisle", e));

/** Puts back products taken out of the pantry (« Remettre »), with their first date. */
export function restorePantry(householdId: string, items: PantryItem[]) {
  const batch = writeBatch(db);
  for (const p of items)
    batch.set(doc(pantryOf(householdId), p.key), { name: p.name, aisleId: p.aisleId, addedAt: p.addedAt ?? serverTimestamp() });
  return batch.commit().catch((e) => console.error("restorePantry", e));
}

/** Aisle of a pantry product: the household's choice, the catalogue, then the one stored with it. */
export const pantryAisle = (p: PantryItem, own: HouseholdIngredients | null, catalog: Catalog | null) =>
  aisleOf(p.key, own, catalog) ?? p.aisleId;

/* ---------- This week (fields of weeks/{weekId}) ---------- */

/**
 * `pantryRebuy`: pantry products to buy anyway this week (« Plus assez », « Racheter »): they stay
 * in the pantry and come back in the list. `pantryChecked`: pantry products someone has checked
 * this week (« Tout est là », « Plus assez »): « Vérifie ton placard » only asks about the others.
 */
export type WeekPantry = { pantryRebuy?: Record<string, true>; pantryChecked?: Record<string, true> };

const weekRef = (householdId: string, weekId: string) => doc(db, "households", householdId, "weeks", weekId);

function setWeekFlags(householdId: string, weekId: string, field: keyof WeekPantry, keys: string[], on: boolean) {
  if (keys.length === 0) return Promise.resolve();
  const ref = weekRef(householdId, weekId);
  const write = on
    ? setDoc(
        ref,
        { [field]: Object.fromEntries(keys.map((k) => [k, true])), updatedAt: serverTimestamp() },
        { mergeFields: [...keys.map((k) => new FieldPath(field, k)), "updatedAt"] },
      )
    : updateDoc(
        ref,
        new FieldPath(field, keys[0]),
        deleteField(),
        ...keys.slice(1).flatMap((k) => [new FieldPath(field, k), deleteField()]),
        "updatedAt",
        serverTimestamp(),
      );
  return write.catch((e) => console.error("setWeekFlags", field, e));
}

/** « Plus assez » / « Racheter »: back in this week's list, still in the pantry; checked too. */
export function rebuy(householdId: string, weekId: string, key: string, on = true) {
  setWeekFlags(householdId, weekId, "pantryRebuy", [key], on);
  if (on) setWeekFlags(householdId, weekId, "pantryChecked", [key], true);
}

/** « Tout est là »: every product asked about is checked for this week. */
export const checkPantry = (householdId: string, weekId: string, keys: string[]) =>
  setWeekFlags(householdId, weekId, "pantryChecked", keys, true);

export const uncheckPantry = (householdId: string, weekId: string, keys: string[]) =>
  setWeekFlags(householdId, weekId, "pantryChecked", keys, false);

/* ---------- The list, split (docs/data-model.md, « Mon Kaddy computation ») ---------- */

/** A menu item the pantry holds: kept out of the list unless rebought this week. */
export type PantryUse = KaddyItem & { rebuy: boolean; checked: boolean };

/**
 * Splits the week's items: what to buy, and what the pantry already holds. An item is the
 * pantry's when its product is in it (any unit), the week does not rebuy it, and nobody added it
 * by hand as Hors menu (asking for it on purpose wins).
 */
export function splitPantry(items: KaddyItem[], pantry: Pantry, week: WeekPantry | undefined) {
  const toBuy: KaddyItem[] = [];
  const held: PantryUse[] = [];
  for (const item of items) {
    const offMenu = item.sources.some((s) => s.id.startsWith("extra:"));
    if (!pantry.has(item.key) || offMenu) {
      toBuy.push(item);
      continue;
    }
    const rebought = !!week?.pantryRebuy?.[item.key];
    // One line per product: the same product in two units is asked about once.
    const same = held.find((h) => h.key === item.key);
    if (same) same.sources = [...same.sources, ...item.sources.filter((s) => !same.sources.some((x) => x.id === s.id))];
    else held.push({ ...item, sources: [...item.sources], rebuy: rebought, checked: !!week?.pantryChecked?.[item.key] });
    if (rebought) toBuy.push(item);
  }
  held.sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }));
  return { toBuy, held };
}

/** « au menu : poulet tikka · nouilles sautées »: the recipes behind a pantry product, in lower case. */
export const menuLine = (use: KaddyItem) =>
  `au menu : ${[...new Set(use.sources.filter((s) => s.id.startsWith("recipe:")).map((s) => s.label.toLowerCase()))].join(" · ")}`;
