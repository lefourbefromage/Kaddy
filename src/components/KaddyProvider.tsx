"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useHousehold, useHouseholdId } from "./HouseholdProvider";
import { useCatalog, type Catalog } from "@/lib/catalog";
import { useHouseholdIngredients, type HouseholdIngredients } from "@/lib/ingredients";
import { applyChecks, byAisle, kaddyItems, nextWeekOf, useChecks, type Check, type KaddyAisle } from "@/lib/kaddy";
import { useExtras } from "@/lib/list";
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
};

const KaddyContext = createContext<Kaddy | null>(null);

/**
 * This week's shopping list, computed once for the whole shell: Mon Kaddy shows it and the
 * navigation badge counts what is left. Firestore shares the listeners with the other screens.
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

  const value = useMemo<Kaddy>(() => {
    const stored = checks ?? new Map<string, Check>();
    // Without the catalogue and the household's aisles, every product would land in "Autres".
    if (!recipes || !weeks || !extras || !checks || !catalog || !own)
      return { weekId, week: weeks?.get(weekId), aisles: null, checked: new Set<string>(), checks: stored, total: 0, done: 0, catalog, own };
    const items = kaddyItems(
      weeks.get(weekId),
      nextWeekOf(weeks, weekId),
      new Map(recipes.map((r) => [r.id, r])),
      extras,
      own,
      catalog,
      defaultServings,
    );
    const checked = applyChecks(items, stored);
    const aisles = byAisle(items, aisleOrder ?? []);
    return { weekId, week: weeks.get(weekId), aisles, checked, checks: stored, total: items.length, done: checked.size, catalog, own };
  }, [weekId, recipes, weeks, extras, checks, own, catalog, aisleOrder, defaultServings]);

  return <KaddyContext.Provider value={value}>{children}</KaddyContext.Provider>;
}

export function useKaddy() {
  const kaddy = useContext(KaddyContext);
  if (!kaddy) throw new Error("useKaddy outside KaddyProvider");
  return kaddy;
}
