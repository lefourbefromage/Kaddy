// Shared helpers of the Menu V2 screen (Figma « Desktop · Menu » 58:2065, « Mobile · Menu » 156:3936).

import { fold } from "@/lib/normalize";
import { RECIPE_TYPES, type Recipe } from "@/lib/recipes";
import {
  DAY_LABELS,
  MEAL_LABELS,
  dateOf,
  dishRecipeId,
  isoDaysAgo,
  slotKey,
  type CookStats,
  type Dish,
  type SlotRef,
} from "@/lib/weeks";

export { GROUP_SHORT, groupDot, groupVars, recipeGroups } from "@/lib/plate";

/** A meal's dishes in the order shown: entrée, plat, dessert, autre (a plain name counts as a plat). */
export function sortedDishes(dishes: Dish[], recipesById: Map<string, Recipe>) {
  const rank = (d: Dish) => {
    const id = dishRecipeId(d);
    return RECIPE_TYPES.indexOf(id ? (recipesById.get(id)?.type ?? "plat") : "plat");
  };
  return dishes.map((dish, index) => ({ dish, index })).sort((a, b) => rank(a.dish) - rank(b.dish) || a.index - b.index);
}

/** The name of a dish (a leftover: its recipe's, the « reste » tag says the rest). */
export const dishName = (d: Dish, recipesById: Map<string, Recipe>) =>
  "name" in d ? d.name : (recipesById.get(dishRecipeId(d)!)?.title ?? "Recette supprimée");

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
export const DRAG_SLOT = "application/x-kaddy-slot"; // a whole meal: "tue.dinner"
export const DRAG_DISH = "application/x-kaddy-dish"; // one dish of a meal: "tue.dinner|1"


/**
 * Recipes whose title or an ingredient matches what is typed (accents ignored), best first:
 * title starting with it, then a title word starting with it, then title containing it, then
 * ingredient only. Ties keep the order given (e.g. last cooked).
 */
export function matchRecipes(recipes: Recipe[], query: string) {
  const q = fold(query.trim());
  if (!q) return recipes;
  const rank = (r: Recipe) => {
    const t = fold(r.title);
    if (t.startsWith(q)) return 0;
    if (t.split(/[^a-z0-9]+/).some((w) => w.startsWith(q))) return 1;
    if (t.includes(q)) return 2;
    return r.ingredients.some((i) => fold(i.name).includes(q)) ? 3 : -1;
  };
  return recipes
    .map((r) => ({ r, k: rank(r) }))
    .filter((x) => x.k >= 0)
    .sort((a, b) => a.k - b.k)
    .map((x) => x.r);
}

/** Splits a title around the typed text, to underline the match. */
export function highlight(title: string, query: string): [string, string, string] | null {
  const q = fold(query.trim());
  if (!q) return null;
  const i = fold(title).indexOf(q);
  if (i < 0) return null;
  return [title.slice(0, i), title.slice(i, i + q.length), title.slice(i + q.length)];
}
