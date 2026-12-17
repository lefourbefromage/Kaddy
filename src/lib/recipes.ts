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
export const UNITS = ["g", "cl", "ml", "càc", "càs", "cm", "pincée", "pièce"] as const;
export type Unit = (typeof UNITS)[number];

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

/** "2 pièces", "3 pincées"; the other units never take an s. */
export const unitLabel = (unit: Unit, qty: number | null) =>
  (unit === "pièce" || unit === "pincée") && (qty ?? 0) > 1 ? `${unit}s` : unit;

export const formatQty = (qty: number | null, unit: Unit | null) => {
  if (qty == null) return "";
  const u = unit && unitLabel(unit, qty);
  return u ? `${number.format(qty)} ${u}` : number.format(qty);
};

/** Rounding of a scaled quantity: pièce to the half, g / cl / ml to the unit, the others to a tenth. */
export function roundQty(qty: number, unit: Unit | null) {
  if (unit === "pièce") return Math.max(0.5, Math.round(qty * 2) / 2);
  if (unit === "g" || unit === "cl" || unit === "ml") return Math.max(1, Math.round(qty));
  return Math.max(0.1, Math.round(qty * 10) / 10);
}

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
