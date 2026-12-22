"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useHousehold, useHouseholdId } from "./HouseholdProvider";
import { useCatalog, type Catalog } from "@/lib/catalog";
import { useHouseholdIngredients, type HouseholdIngredients } from "@/lib/ingredients";
import { applyChecks, byAisle, kaddyItems, nextWeekOf, splitCanRows, useChecks, type Check, type KaddyAisle } from "@/lib/kaddy";
import { useExtras, type Extra } from "@/lib/list";
import { splitPantry, usePantry, type Pantry, type PantryUse } from "@/lib/pantry";
import { useRecipes } from "@/lib/recipes";
import { useWeeks, weekIdOf, type Week } from "@/lib/weeks";

type Kaddy = {
  weekId: string;
  /** this week's document (meals, list edits) */
  week: Week | undefined;
  /** null while loading */
  aisles: KaddyAisle[] | null;
  /** itemKeys in the cart: ticked, and nothing asked for since (see checkState) */
  checked: Set<string>;
  /** the week's tick documents, as stored */
  checks: Map<string, Check>;
  total: number;
  done: number;
  catalog: Catalog | null;
  own: HouseholdIngredients | null;
  /** Mon placard; null while loading */
  pantry: Pantry | null;
  /** the menu's products the pantry holds this week, one per product (rebought ones included) */
  pantryUses: PantryUse[];
  /** this week's « Hors menu » products, as stored */
  extras: Extra[];
};

const KaddyContext = createContext<Kaddy | null>(null);

/**
 * This week's shopping list, computed once for the whole shell: Mon Kaddy shows it and the
 * navigation badge counts what is left. Firestore shares the listeners with the other screens.
 * What Mon placard holds is left out of the list (PRODUCT.md, Mon placard).
 */
export function KaddyProvider({ children }: { children: ReactNode }) {
  const householdId = useHouseholdId();
  const state = useHousehold();
  const aisleOrder = state.status === "signedIn" ? state.household?.aisleOrder : undefined;
  const defaultServings = state.status === "signedIn" ? state.household?.defaultServings : undefined;
  const weekId = weekIdOf(new Date());
  const recipes = useRecipes(householdId);
  const weeks = useWeeks(householdId);
  const extras = useExtras(householdId, weekId);
  const checks = useChecks(householdId, weekId);
  const catalog = useCatalog();
  const own = useHouseholdIngredients(householdId);
  const pantry = usePantry(householdId);

  const value = useMemo<Kaddy>(() => {
    const stored = checks ?? new Map<string, Check>();
    const week = weeks?.get(weekId);
    // Without the catalogue and the household's aisles, every product would land in "Autres".
    if (!recipes || !weeks || !extras || !checks || !catalog || !own || !pantry)
      return { weekId, week, aisles: null, checked: new Set<string>(), checks: stored, total: 0, done: 0, catalog, own, pantry, pantryUses: [], extras: extras ?? [] };
    const all = kaddyItems(week, nextWeekOf(weeks, weekId), new Map(recipes.map((r) => [r.id, r])), extras, own, catalog, defaultServings);
    const { toBuy, held } = splitPantry(all, pantry, week);
    const items = splitCanRows(toBuy);
    const checked = applyChecks(items, stored);
    const aisles = byAisle(items, aisleOrder ?? []);
    return { weekId, week, aisles, checked, checks: stored, total: items.length, done: checked.size, catalog, own, pantry, pantryUses: held, extras };
  }, [weekId, recipes, weeks, extras, checks, own, catalog, pantry, aisleOrder, defaultServings]);

  return <KaddyContext.Provider value={value}>{children}</KaddyContext.Provider>;
}

export function useKaddy() {
  const kaddy = useContext(KaddyContext);
  if (!kaddy) throw new Error("useKaddy outside KaddyProvider");
  return kaddy;
}
