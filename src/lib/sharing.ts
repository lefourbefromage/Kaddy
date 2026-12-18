"use client";

import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { saveFullPhoto, type PhotoData } from "./photos";
import { createRecipe, type Recipe } from "./recipes";

// « Partager mes recettes avec les autres foyers » (Réglages › Mon foyer), off by default.
// A household shares its recipes while sharedCatalogs/{hid} exists: the security rules then let any
// signed-in account read households/{hid}/recipes and recipePhotos (read only, never write).
// Other households copy a shared recipe into their own catalogue (« Ajouter à mes recettes »): the
// copy is theirs, so the Menu, Mon Kaddy and the editor work unchanged, and only the creator edits
// the original.

const sharedDoc = (householdId: string) => doc(db, "sharedCatalogs", householdId);

/** Whether the household shares its recipes (null while loading). */
export function useSharesRecipes(householdId: string) {
  const [shares, setShares] = useState<boolean | null>(null);
  useEffect(
    () =>
      onSnapshot(
        sharedDoc(householdId),
        (snap) => setShares(snap.exists()),
        () => setShares((s) => s ?? false),
      ),
    [householdId],
  );
  return shares;
}

export const setSharesRecipes = (householdId: string, share: boolean) =>
  (share ? setDoc(sharedDoc(householdId), { sharedAt: serverTimestamp() }) : deleteDoc(sharedDoc(householdId))).catch(
    (e) => console.error("setSharesRecipes", e),
  );

export type SharedRecipe = Recipe & { householdId: string };

/** The complete recipes the other households share (null while loading). Read once per visit. */
export function useSharedRecipes(householdId: string) {
  const [recipes, setRecipes] = useState<SharedRecipe[] | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const households = (await getDocs(collection(db, "sharedCatalogs"))).docs
        .map((d) => d.id)
        .filter((id) => id !== householdId);
      const lists = await Promise.all(
        households.map((hid) =>
          getDocs(collection(db, "households", hid, "recipes"))
            .then((snap) =>
              snap.docs.map((d) => ({ id: d.id, householdId: hid, ...(d.data() as Omit<Recipe, "id">) })),
            )
            .catch(() => [] as SharedRecipe[]),
        ),
      );
      if (live) setRecipes(lists.flat().filter((r) => r.status === "complete"));
    })().catch(() => live && setRecipes([]));
    return () => {
      live = false;
    };
  }, [householdId]);
  return recipes;
}

/**
 * Copies a shared recipe into the household. Ingredient ids are kept, so the @mentions of the
 * steps still point at them. The full-size photo is copied too when there is one.
 */
export async function copySharedRecipe(householdId: string, recipe: SharedRecipe) {
  const { id, saved } = createRecipe(householdId, {
    title: recipe.title,
    sourceUrl: recipe.sourceUrl,
    type: recipe.type,
    timeMinutes: recipe.timeMinutes,
    servings: recipe.servings,
    plateTags: recipe.plateTags,
    photo: recipe.photo,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
    dismissedDuplicates: [],
  });
  if (recipe.photo) {
    getDoc(doc(db, "households", recipe.householdId, "recipePhotos", recipe.id))
      .then((snap) => (snap.exists() ? saveFullPhoto(householdId, id, snap.data() as PhotoData) : undefined))
      .catch((e) => console.warn("copySharedRecipe photo", e));
  }
  await saved;
  return id;
}
