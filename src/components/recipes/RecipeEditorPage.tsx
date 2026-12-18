"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useHouseholdId } from "@/components/HouseholdProvider";
import { Bouton } from "@/components/ui/Bouton";
import { useCatalog } from "@/lib/catalog";
import { useRecipes } from "@/lib/recipes";
import { DESKTOP, useMediaQuery } from "@/lib/useMediaQuery";
import { DAYS, MEALS, type Day, type Meal } from "@/lib/weeks";
import { RecipeEditor } from "./RecipeEditor";
import styles from "./recipeEditor.module.css";

/**
 * A number that changes each time the page is left. With cacheComponents, Next keeps a visited
 * page mounted but hidden (React <Activity>) and shows it again with its state on the next visit:
 * the editor would come back with the last edit, or still « Enregistrement… » after a save. Hiding
 * runs the effects' cleanup, so the editor gets a new key while hidden and opens fresh.
 */
function useVisit() {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return visit;
}

/** /recettes/[id]/modifier: edits a recipe (« Compléter » when it has no ingredients yet). */
export function EditRecipePage() {
  const visit = useVisit();
  const { id } = useParams<{ id: string }>();
  const householdId = useHouseholdId();
  const recipes = useRecipes(householdId);
  const catalog = useCatalog();
  const desktop = useMediaQuery(DESKTOP);
  if (recipes === null) return <p className={styles.hint}>Chargement de la recette…</p>;
  const recipe = recipes.find((r) => r.id === id);
  if (!recipe) {
    return (
      <div className={styles.section}>
        <p>Cette recette n’existe plus.</p>
        <Bouton href="/recettes" variante="secondaire" icone="chevron_gauche">
          Retour aux recettes
        </Bouton>
      </div>
    );
  }
  return (
    <RecipeEditor
      key={`${recipe.id}-${visit}`}
      householdId={householdId}
      mode={recipe.status === "todo" ? "todo" : "edit"}
      recipe={recipe}
      recipes={recipes}
      catalog={catalog}
      desktop={desktop}
    />
  );
}

/**
 * /recettes/nouvelle: a new recipe. From the Menu: ?semaine=2026-W51&jour=fri&repas=dinner puts it
 * in that meal once saved, ?titre= starts its name.
 */
export function NewRecipePage() {
  const visit = useVisit();
  const params = useSearchParams();
  const householdId = useHouseholdId();
  const recipes = useRecipes(householdId);
  const catalog = useCatalog();
  const desktop = useMediaQuery(DESKTOP);
  const weekId = params.get("semaine");
  const day = params.get("jour") as Day | null;
  const meal = params.get("repas") as Meal | null;
  const forSlot =
    weekId && /^\d{4}-W\d{2}$/.test(weekId) && day && DAYS.includes(day) && meal && MEALS.includes(meal)
      ? { weekId, ref: { day, meal } }
      : null;
  if (recipes === null) return <p className={styles.hint}>Chargement…</p>;
  return (
    <RecipeEditor
      key={visit}
      householdId={householdId}
      mode="new"
      recipe={null}
      recipes={recipes}
      catalog={catalog}
      desktop={desktop}
      initialTitle={params.get("titre") ?? ""}
      forSlot={forSlot}
    />
  );
}
