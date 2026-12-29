"use client";

import { useEffect, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import { areClose, keyOf, titleWords } from "./normalize";
import type { GroupId } from "./foodGroups";

/** Closed list of units (V2). V1 also had kg, l, CC and CS: converted by scripts/migrate-v2.mjs. */
export const UNITS = ["g", "cl", "ml", "càc", "càs", "cm", "pincée", "pièce", "boîte", "petite boîte", "grosse boîte"] as const;
export type Unit = (typeof UNITS)[number];

/** The cans: « boîte » is the medium one (~265 g drained), the norm; the small (~130 g) and big (~530 g) count from it. */
export const CAN_UNITS = ["petite boîte", "boîte", "grosse boîte"] as const satisfies readonly Unit[];
export const isCan = (unit: Unit | null): unit is (typeof CAN_UNITS)[number] =>
  (CAN_UNITS as readonly (Unit | null)[]).includes(unit);
/** The size alone: the « Conserve » heading or the can icon says the rest. */
export const CAN_SIZES: Record<(typeof CAN_UNITS)[number], string> = {
  "petite boîte": "petite",
  boîte: "moyenne",
  "grosse boîte": "grosse",
};
/** How many « boîte » one of this unit is worth: ½ for a small can, 2 for a big one, 1 for everything else. */
export const canFactor = (unit: Unit | null) => (unit === "petite boîte" ? 0.5 : unit === "grosse boîte" ? 2 : 1);

export const RECIPE_TYPES = ["entree", "plat", "dessert", "autre"] as const;
export type RecipeType = (typeof RECIPE_TYPES)[number];
export const RECIPE_TYPE_LABELS: Record<RecipeType, string> = {
  entree: "Entrée",
  plat: "Plat",
  dessert: "Dessert",
  autre: "Autre",
};

/** People a recipe is written for when nothing says otherwise (and every migrated V1 recipe). */
export const DEFAULT_SERVINGS = 4;

export type Ingredient = {
  id: string; // short random id, stable across renames: the target of @mentions in the steps
  name: string;
  key: string;
  qty: number | null;
  unit: Unit | null;
  group: string | null; // "Pour la marinade"; null = ungrouped (listed first)
};

/** A recipe photo (src/lib/photos.ts): its ~400 px thumbnail as a data URL; the full picture is in recipePhotos/{id}. */
export type RecipePhoto = { thumb: string; width: number; height: number };

export type Recipe = {
  id: string;
  title: string;
  titleWords: string[];
  description: string;
  sourceUrl: string | null;
  type: RecipeType;
  photo: RecipePhoto | null;
  timeMinutes: number | null;
  servings: number; // people the quantities are written for
  plateTags: GroupId[] | null; // "Dans l'assiette" set by hand; null = deduced from the ingredients
  ingredients: Ingredient[];
  steps: string[];
  status: "complete" | "todo";
  dismissedDuplicates: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

/** What the form edits; everything else is derived or kept. An ingredient without id gets one. */
export type RecipeInput = {
  title: string;
  sourceUrl: string | null;
  type?: RecipeType;
  timeMinutes?: number | null;
  servings?: number;
  plateTags?: GroupId[] | null;
  photo?: RecipePhoto | null;
  ingredients: { id?: string; name: string; qty: number | null; unit: Unit | null; group?: string | null }[];
  steps: string[];
  dismissedDuplicates: string[];
};

/** 8 random base-36 characters: unique enough inside one recipe. */
export const newIngredientId = () => Math.random().toString(36).slice(2, 10).padEnd(8, "0");

const recipesOf = (householdId: string) => collection(db, "households", householdId, "recipes");

/** All the household's recipes, kept in sync (local writes show up immediately). */
export function useRecipes(householdId: string) {
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  useEffect(
    () =>
      onSnapshot(
        recipesOf(householdId),
        (snap) =>
          setRecipes(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Recipe, "id">) }))),
        () => setRecipes((r) => r ?? []),
      ),
    [householdId],
  );
  return recipes;
}

// A recipe without ingredients is "à compléter" (PRODUCT.md). Optional V2 fields left out of the
// input are not written, so an older form keeps what another screen set.
function toFields(input: RecipeInput) {
  const ingredients: Ingredient[] = input.ingredients
    .map((i) => ({ ...i, name: i.name.trim() }))
    .filter((i) => i.name)
    .map((i) => ({
      id: i.id ?? newIngredientId(),
      name: i.name,
      key: keyOf(i.name),
      qty: i.qty,
      unit: i.unit,
      group: i.group?.trim() || null,
    }));
  const optional: Partial<Pick<Recipe, "type" | "timeMinutes" | "servings" | "plateTags" | "photo">> = {};
  if (input.type !== undefined) optional.type = input.type;
  if (input.timeMinutes !== undefined) optional.timeMinutes = input.timeMinutes;
  if (input.servings !== undefined) optional.servings = input.servings;
  if (input.plateTags !== undefined) optional.plateTags = input.plateTags;
  if (input.photo !== undefined) optional.photo = input.photo;
  return {
    title: input.title.trim(),
    titleWords: titleWords(input.title),
    sourceUrl: input.sourceUrl,
    ...optional,
    ingredients,
    steps: input.steps.map((s) => s.trim()).filter(Boolean),
    status: ingredients.length ? ("complete" as const) : ("todo" as const),
    dismissedDuplicates: input.dismissedDuplicates,
    updatedAt: serverTimestamp(),
  };
}

/**
 * Creates a recipe. The id is known at once, so a caller can use it without waiting for the
 * server (the Menu fills a slot with it straight away); `saved` resolves once it is stored.
 * "Cuisinée N fois" is not stored: it is derived from the weeks (cookStats in weeks.ts).
 */
export function createRecipe(householdId: string, input: RecipeInput, id = newRecipeId(householdId)) {
  const ref = doc(recipesOf(householdId), id);
  const saved = setDoc(ref, {
    type: "plat",
    photo: null,
    timeMinutes: null,
    servings: DEFAULT_SERVINGS,
    plateTags: null,
    ...toFields(input),
    description: "",
    createdAt: serverTimestamp(),
  });
  return { id: ref.id, saved };
}

/** Id of a recipe not created yet (its full photo is stored under it before the recipe is saved). */
export const newRecipeId = (householdId: string) => doc(recipesOf(householdId)).id;

export const updateRecipe = (householdId: string, id: string, input: RecipeInput) =>
  updateDoc(doc(recipesOf(householdId), id), toFields(input));

/** Adds an ingredient to the recipe itself (from the list): a recipe "à compléter" becomes complete. */
export function appendIngredient(householdId: string, recipe: Recipe, name: string, qty: number | null = null, unit: Unit | null = null) {
  const ingredients: Ingredient[] = [
    ...recipe.ingredients,
    { id: newIngredientId(), name: name.trim(), key: keyOf(name), qty, unit, group: null },
  ];
  return updateDoc(doc(recipesOf(householdId), recipe.id), {
    ingredients,
    status: "complete",
    updatedAt: serverTimestamp(),
  }).catch((e) => console.error("appendIngredient", e));
}

/** Deletes a recipe and its full-size photo (recipePhotos/{id}, see photos.ts). */
export function deleteRecipe(householdId: string, id: string) {
  deleteDoc(doc(db, "households", householdId, "recipePhotos", id)).catch(() => {});
  return deleteDoc(doc(recipesOf(householdId), id));
}

/** First other recipe whose title is close, ignoring the ones declared "not a duplicate". */
export function findDuplicate(title: string, recipes: Recipe[], exceptId: string | null, dismissed: string[]) {
  const words = titleWords(title);
  return (
    recipes.find(
      (r) => r.id !== exceptId && !dismissed.includes(r.id) && areClose(words, r.titleWords ?? titleWords(r.title)),
    ) ?? null
  );
}

/* ---------- Display helpers ---------- */

const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

/** "2 pièces", "3 pincées", "2 petites boîtes"; the other units never take an s. */
export const unitLabel = (unit: Unit, qty: number | null) =>
  (unit === "pièce" || unit === "pincée" || isCan(unit)) && (qty ?? 0) > 1 ? unit.replace(/\p{L}+/gu, "$&s") : unit;

/** A can as typed: « boîte », « petite boîte », « boîtes moyennes », « grande boite » (regex source, no capture). */
const CAN_SIZE = "(?:petite|moyenne|grosse|grande)s?";
export const CAN_PATTERN = `(?:${CAN_SIZE}\\s+bo[iî]tes?|bo[iî]tes?\\s+${CAN_SIZE}|bo[iî]tes?)(?!\\p{L})`;

/** The unit a typed text names, singular or plural (« pièces », « grandes boîtes »), else null. */
export function unitOf(typed: string): Unit | null {
  const text = typed.trim().toLowerCase();
  if (new RegExp(`^${CAN_PATTERN}$`, "u").test(text))
    return text.includes("petite") ? "petite boîte" : /gros|grand/.test(text) ? "grosse boîte" : "boîte";
  const word = text.replace(/s$/, "");
  return UNITS.find((u) => u === text || u === word || (u === "pièce" && word === "piece")) ?? null;
}

export const formatQty = (qty: number | null, unit: Unit | null) => {
  if (qty == null) return "";
  const u = unit && unitLabel(unit, qty);
  return u ? `${number.format(qty)} ${u}` : number.format(qty);
};

/** As few cans as possible, the biggest first: 5 « boîte » (10 small ones) → 2 grosse boîte, 1 boîte. */
export function splitCans(qty: number, unit: Unit | null) {
  let halves = Math.round(qty * canFactor(unit) * 2);
  return ([["grosse boîte", 4], ["boîte", 2], ["petite boîte", 1]] as const).flatMap(([size, worth]) => {
    const n = Math.floor(halves / worth);
    halves -= n * worth;
    return n ? [{ n, size }] : [];
  });
}

/** Cans to convert (2 petites → 1 moyenne); a share of a small one is left as written. */
export const isWholeCans = (qty: number | null, unit: Unit | null): qty is number =>
  qty != null && isCan(unit) && qty * canFactor(unit) >= 0.5;

/** A quantity as shown in the list and in a recipe, in words: « 2 grosses boîtes + 1 boîte » (Qty draws it with the can icon). */
export const showQty = (qty: number | null, unit: Unit | null) =>
  isWholeCans(qty, unit) ? splitCans(qty, unit).map((c) => formatQty(c.n, c.size)).join(" + ") : formatQty(qty, unit);

/** Rounding of a scaled quantity: pièce and cans to the half, g / cl / ml to the unit, the others to a tenth. */
export function roundQty(qty: number, unit: Unit | null) {
  if (unit === "pièce" || isCan(unit)) return Math.max(0.5, Math.round(qty * 2) / 2);
  if (unit === "g" || unit === "cl" || unit === "ml") return Math.max(1, Math.round(qty));
  return Math.max(0.1, Math.round(qty * 10) / 10);
}

/** The same on the recipe page and in its steps: under one pièce, to the quarter (a quarter of an onion is cooked, not bought). */
export const roundRecipeQty = (qty: number, unit: Unit | null) =>
  unit === "pièce" && qty < 1 ? Math.max(0.25, Math.round(qty * 4) / 4) : roundQty(qty, unit);

export const cookedLabel = (n: number) =>
  n === 0 ? "Jamais cuisinée" : n === 1 ? "Cuisinée 1 fois" : `Cuisinée ${n} fois`;

/** Only http(s) links are kept (a pasted "javascript:" link must never become an href). */
export function safeUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export type SourceKind = "YouTube" | "Instagram" | "Site de recette";

export function sourceKind(url: string | null): SourceKind | null {
  if (!url) return null;
  if (/youtu\.?be/i.test(url)) return "YouTube";
  if (/instagram/i.test(url)) return "Instagram";
  return "Site de recette";
}

export const sourceLabel = (kind: SourceKind) =>
  kind === "Site de recette" ? "Voir la recette" : `Voir sur ${kind}`;

export const parseQty = (raw: string) => {
  const n = Number.parseFloat(raw.replace(",", ".").trim());
  return Number.isFinite(n) && n > 0 ? n : null;
};
