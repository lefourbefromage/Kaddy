// « Dans l'assiette »: food-group colours, labels and the groups of each recipe (V2 tokens).

import type { CSSProperties } from "react";
import type { Catalog } from "./catalog";
import { GROUPS, dishGroups, type GroupId } from "./foodGroups";
import type { Recipe } from "./recipes";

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

