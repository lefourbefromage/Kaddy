import { knownAisle } from "@/lib/aisles";
import type { Catalog } from "@/lib/catalog";
import { aisleOf, type HouseholdIngredients } from "@/lib/ingredients";
import type { KaddyAisle } from "@/lib/kaddy";
import { fold } from "@/lib/normalize";
import { pantryAisle, type Pantry } from "@/lib/pantry";
import type { Recipe } from "@/lib/recipes";

/**
 * A product of the Ingrédients page: its aisle (null = à classer), where the household uses it,
 * and whether the household added or filed it itself (`own`, the only rows it can take out) and
 * the catalogue has it (`inCatalog`: taking it out goes back to Kaddy's aisle).
 */
export type IngredientRow = {
  key: string;
  name: string;
  aisleId: string | null;
  uses: string[];
  own?: { name: string; aisleId: string | null };
  inCatalog: boolean;
};

/**
 * Every product the household can meet: the catalogue, its own aisle choices, and what its
 * recipes, Mon placard and this week's list name. The aisle is the one Mon Kaddy would use
 * (aisleOf; for a pantry product, its own aisle as a fallback, like Mon placard).
 */
export function ingredientRows(
  catalog: Catalog,
  own: HouseholdIngredients,
  recipes: Recipe[],
  pantry: Pantry,
  thisWeek: KaddyAisle[],
): IngredientRow[] {
  const rows = new Map<string, IngredientRow>();
  const meet = (written: string, name: string, aisleId: string | null, where?: string) => {
    // An alias of a catalogue product (« pâtes fraîches » → Pâtes) is that product's row.
    const alias = !rows.has(written) && !own.has(written) ? catalog.byKey.get(written) : undefined;
    const key = alias?.key ?? written;
    const row = rows.get(key) ?? { key, name, aisleId, uses: [], inCatalog: false };
    if (where && !row.uses.includes(where)) row.uses.push(where);
    rows.set(key, row);
  };

  for (const p of catalog.products) meet(p.key, p.name, knownAisle(p.aisleId));
  for (const [key, o] of own) meet(key, o.name, knownAisle(o.aisleId));
  // The household's choice wins over the catalogue (aisleOf).
  for (const p of catalog.products) rows.get(p.key)!.inCatalog = true;
  for (const [key, o] of own) Object.assign(rows.get(key)!, { aisleId: knownAisle(o.aisleId), own: o });

  for (const r of recipes) for (const ing of r.ingredients) meet(ing.key, ing.name, aisleOf(ing.key, own, catalog), r.title);
  for (const p of pantry.values()) meet(p.key, p.name, knownAisle(pantryAisle(p, own, catalog)), "Mon placard");
  for (const a of thisWeek)
    for (const item of a.items)
      if (item.sources.some((s) => s.id.startsWith("extra:"))) meet(item.key, item.name, item.unclassified ? null : item.aisleId, "Hors menu");

  // A pantry product without an aisle anywhere is still « à classer », even if a recipe found none either.
  for (const p of pantry.values()) {
    const row = rows.get(p.key);
    if (row && !row.aisleId) row.aisleId = knownAisle(pantryAisle(p, own, catalog));
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }));
}

export const matches = (row: IngredientRow, query: string) => !query || fold(row.name).includes(fold(query.trim()));
