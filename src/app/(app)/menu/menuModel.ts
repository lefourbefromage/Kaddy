// Shared helpers of the Menu V2 screen (Figma « Desktop · Menu » 58:2065, « Mobile · Menu » 156:3936).

import type { CSSProperties } from "react";
import type { Catalog } from "@/lib/catalog";
import { GROUPS, dishGroups, type GroupId } from "@/lib/foodGroups";
import { fold } from "@/lib/normalize";
import { RECIPE_TYPES, type Recipe } from "@/lib/recipes";
import {
  DAY_LABELS,
  MEAL_LABELS,
  dateOf,
  isoDaysAgo,
  slotKey,
  type CookStats,
  type Dish,
  type SlotRef,
} from "@/lib/weeks";

/** « Dans l'assiette » families (tokens.css V2) for a food group. */
const FAMILY: Record<GroupId, string> = {
  veg: "legumes",
  starch: "feculents",
  protein: "proteines",
  dairy: "laitiers",
  pulses: "legumineuses",
  fruit: "fruits",
};

/** Short labels of the filter chips and tags. */
export const GROUP_SHORT: Record<GroupId, string> = {
  veg: "Légumes",
  starch: "Féculents",
  protein: "Viande, poisson",
  dairy: "Laitiers",
  pulses: "Légumineuses",
  fruit: "Fruits",
};

export const groupDot = (g: GroupId) => `var(--kd-${FAMILY[g]})`;
/** CSS variables a chip or a tag of this group reads (--dot, --texte, --fond). */
export const groupVars = (g: GroupId) =>
  ({
    "--dot": `var(--kd-${FAMILY[g]})`,
    "--texte": `var(--kd-${FAMILY[g]}-texte)`,
    "--fond": `var(--kd-${FAMILY[g]}-fond)`,
  }) as CSSProperties;

/** Food groups of every recipe, in the GROUPS order. */
export function recipeGroups(recipes: Recipe[] | null, catalog: Catalog | null) {
  const out = new Map<string, GroupId[]>();
  for (const r of recipes ?? []) {
    const found = r.plateTags ?? [...dishGroups(r.ingredients, catalog)];
    out.set(
      r.id,
      GROUPS.map((g) => g.id).filter((id) => found.includes(id)),
    );
  }
  return out;
}

/** A meal's dishes in the order shown: entrée, plat, dessert, autre (a plain name counts as a plat). */
export function sortedDishes(dishes: Dish[], recipesById: Map<string, Recipe>) {
  const rank = (d: Dish) => RECIPE_TYPES.indexOf("recipeId" in d ? (recipesById.get(d.recipeId)?.type ?? "plat") : "plat");
  return dishes.map((dish, index) => ({ dish, index })).sort((a, b) => rank(a.dish) - rank(b.dish) || a.index - b.index);
}

export const dishName = (d: Dish, recipesById: Map<string, Recipe>) =>
  "name" in d ? d.name : (recipesById.get(d.recipeId)?.title ?? "Recette supprimée");

/** "LUNDI 19 · SOIR" */
export const slotEtiquette = (weekId: string, ref: SlotRef) =>
  `${DAY_LABELS[ref.day]} ${dateOf(weekId, ref.day).getDate()} · ${MEAL_LABELS[ref.meal]}`.toUpperCase();

/** "jeu. midi" */
export const shortSlot = (ref: SlotRef) => `${DAY_LABELS[ref.day].slice(0, 3)}. ${MEAL_LABELS[ref.meal]}`;

/** Leftover people per dish, as computed for Mon Kaddy: key `${slotKey}|${recipeId}`. */
export const leftoverKey = (ref: SlotRef, recipeId: string) => `${slotKey(ref)}|${recipeId}`;

/** Recipes not cooked for this many days are « À redécouvrir ». */
export const REDISCOVER_AFTER_DAYS = 28;

/** "Il y a 9 semaines", "Cette semaine", "Pas encore au menu". */
export function lastCookedLabel(stats: CookStats, id: string) {
  const last = stats.get(id)?.last;
  if (!last) return "Pas encore au menu";
  const [y, m, d] = last.split("-").map(Number);
  const now = new Date();
  const days = Math.round(
    (new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime() - new Date(y, m - 1, d, 12).getTime()) / 864e5,
  );
  if (days < 7) return days <= 0 ? "Aujourd’hui" : "Cette semaine";
  const w = Math.floor(days / 7);
  return w === 1 ? "Il y a 1 semaine" : `Il y a ${w} semaines`;
}

/** Recipes oldest-cooked first, never-cooked last (the panel's default order). */
export function byLastCooked(recipes: Recipe[], stats: CookStats) {
  return [...recipes].sort((a, b) => {
    const la = stats.get(a.id)?.last;
    const lb = stats.get(b.id)?.last;
    if (la && lb) return la.localeCompare(lb);
    if (la) return -1;
    if (lb) return 1;
    return a.title.localeCompare(b.title, "fr", { sensitivity: "base" });
  });
}

export const isToRediscover = (stats: CookStats, id: string) => {
  const last = stats.get(id)?.last;
  return !!last && last <= isoDaysAgo(REDISCOVER_AFTER_DAYS);
};

/** Drag payloads between the recipe panel and the agenda. */
export const DRAG_RECIPE = "application/x-kaddy-recipe";
export const DRAG_SLOT = "application/x-kaddy-slot";


/** Recipes whose title or an ingredient matches what is typed (accents ignored). */
export function matchRecipes(recipes: Recipe[], query: string) {
  const q = fold(query.trim());
  if (!q) return recipes;
  return recipes.filter((r) => fold(r.title).includes(q) || r.ingredients.some((i) => fold(i.name).includes(q)));
}

/** Splits a title around the typed text, to underline the match. */
export function highlight(title: string, query: string): [string, string, string] | null {
  const q = fold(query.trim());
  if (!q) return null;
  const i = fold(title).indexOf(q);
  if (i < 0) return null;
  return [title.slice(0, i), title.slice(i, i + q.length), title.slice(i + q.length)];
}
