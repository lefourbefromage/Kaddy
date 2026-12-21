import { doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "./firebase";
import type { HouseholdIngredients } from "./ingredients";
import { keyOf } from "./normalize";
import type { Pantry } from "./pantry";
import type { Recipe } from "./recipes";
import type { Extra } from "./list";

/**
 * Renames a product of the household (Ingrédients › Modifier) everywhere it is written: the
 * ingredients of its recipes, its own aisle choice and Mon placard, in one batch. The new key
 * comes from the new name (keyOf); the caller checks it is not taken.
 */
export function renameIngredient(
  householdId: string,
  from: string,
  name: string,
  recipes: Recipe[],
  own: HouseholdIngredients,
  pantry: Pantry,
) {
  const key = keyOf(name);
  const hh = (...path: string[]) => doc(db, "households", householdId, ...path);
  const batch = writeBatch(db);
  for (const r of recipes) {
    if (!r.ingredients.some((i) => i.key === from)) continue;
    batch.update(hh("recipes", r.id), {
      ingredients: r.ingredients.map((i) => (i.key === from ? { ...i, name, key } : i)),
      updatedAt: serverTimestamp(),
    });
  }
  const mine = own.get(from);
  if (mine) {
    if (key !== from) batch.delete(hh("ingredients", from));
    batch.set(hh("ingredients", key), { name, aisleId: mine.aisleId });
  }
  const held = pantry.get(from);
  if (held) {
    if (key !== from) batch.delete(hh("pantry", from));
    batch.set(hh("pantry", key), { name, aisleId: held.aisleId, addedAt: held.addedAt ?? serverTimestamp() });
  }
  return batch.commit();
}

/**
 * Deletes a product of the household (Ingrédients › ×) everywhere it is written: its lines in
 * the recipes, its own aisle choice, Mon placard and this week's « Hors menu », in one batch.
 * Returns what « Annuler » writes back: the same documents as they were.
 */
export async function deleteIngredient(
  householdId: string,
  key: string,
  recipes: Recipe[],
  own: HouseholdIngredients,
  pantry: Pantry,
  week: { id: string; extras: Extra[] },
) {
  const hh = (...path: string[]) => doc(db, "households", householdId, ...path);
  const batch = writeBatch(db);
  const used = recipes.filter((r) => r.ingredients.some((i) => i.key === key));
  for (const r of used)
    batch.update(hh("recipes", r.id), {
      ingredients: r.ingredients.filter((i) => i.key !== key),
      updatedAt: serverTimestamp(),
    });
  const mine = own.get(key);
  if (mine) batch.delete(hh("ingredients", key));
  const held = pantry.get(key);
  if (held) batch.delete(hh("pantry", key));
  const extras = week.extras.filter((x) => x.key === key);
  for (const x of extras) batch.delete(hh("weeks", week.id, "extras", x.id));
  await batch.commit();

  return () => {
    const back = writeBatch(db);
    for (const r of used) back.update(hh("recipes", r.id), { ingredients: r.ingredients, updatedAt: serverTimestamp() });
    if (mine) back.set(hh("ingredients", key), { name: mine.name, aisleId: mine.aisleId });
    if (held) back.set(hh("pantry", key), { name: held.name, aisleId: held.aisleId, addedAt: held.addedAt ?? serverTimestamp() });
    for (const { id, ...x } of extras) back.set(hh("weeks", week.id, "extras", id), x);
    return back.commit();
  };
}
