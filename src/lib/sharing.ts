"use client";

import { useEffect, useMemo, useState } from "react";
import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db } from "./firebase";
import { fold } from "./normalize";
import { saveFullPhoto, type PhotoData } from "./photos";
import { createRecipe, findDuplicate, type Recipe } from "./recipes";

// Sharing recipes with the other households, in two steps (decided 21/12/2026):
// 1. Réglages › Mon foyer turns the option on (`enabled`); off by default.
// 2. While it is on, each recipe's editor has « Partager avec les autres foyers », which adds the
//    recipe to `recipeIds`.
// Turning the option off makes every recipe private again but keeps `recipeIds`, so turning it back
// on shares the same recipes again. The document sharedCatalogs/{hid} keeps both; the security rules
// let any signed-in account read the listed recipes and their photos while `enabled` (read only).
// Other households copy a shared recipe into their own catalogue (« Ajouter à mes recettes »): the
// copy is theirs, so the Menu, Mon Kaddy and the editor work unchanged, and only the creator edits
// the original.

const sharedDoc = (householdId: string) => doc(db, "sharedCatalogs", householdId);

/** Whether the option is on, and the recipes the household chose to share. */
export type Sharing = { enabled: boolean; recipeIds: string[] };
const NONE: Sharing = { enabled: false, recipeIds: [] };

const sharingOf = (data: Record<string, unknown> | undefined): Sharing =>
  data
    ? { enabled: data.enabled === true, recipeIds: Array.isArray(data.recipeIds) ? (data.recipeIds as string[]) : [] }
    : NONE;

/** What the household shares (null while loading). */
export function useSharing(householdId: string) {
  const [sharing, setSharing] = useState<Sharing | null>(null);
  useEffect(
    () =>
      onSnapshot(
        sharedDoc(householdId),
        (snap) => setSharing(sharingOf(snap.data())),
        () => setSharing((s) => s ?? NONE),
      ),
    [householdId],
  );
  return sharing;
}

/** Whether the household's sharing option is on (null while loading). */
export function useSharesRecipes(householdId: string) {
  const sharing = useSharing(householdId);
  return sharing && sharing.enabled;
}

/** Turns the option on or off; the chosen recipes are kept for next time. */
export const setSharesRecipes = (householdId: string, enabled: boolean) =>
  setDoc(sharedDoc(householdId), { sharedAt: serverTimestamp(), enabled }, { merge: true }).catch((e) =>
    console.error("setSharesRecipes", e),
  );

/** Shares one recipe with the other households, or stops (the editor's « Partager avec les autres foyers »). */
export const setRecipeShared = (householdId: string, recipeId: string, share: boolean) =>
  setDoc(sharedDoc(householdId), { recipeIds: share ? arrayUnion(recipeId) : arrayRemove(recipeId) }, { merge: true });

export type SharedRecipe = Recipe & { householdId: string };

/** The complete recipes the other households share (null while loading). Read once per visit. */
export function useSharedRecipes(householdId: string) {
  const [recipes, setRecipes] = useState<SharedRecipe[] | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const catalogs = (await getDocs(collection(db, "sharedCatalogs"))).docs.filter((d) => d.id !== householdId);
      const toRecipe = (hid: string, d: { id: string; data: () => unknown }): SharedRecipe => ({
        id: d.id,
        householdId: hid,
        ...(d.data() as Omit<Recipe, "id">),
      });
      const lists = await Promise.all(
        catalogs.map((c) => {
          const hid = c.id;
          const { enabled, recipeIds } = sharingOf(c.data());
          if (!enabled) return [] as SharedRecipe[];
          // A recipe deleted since is just skipped.
          return Promise.all(
            recipeIds.map((rid) =>
              getDoc(doc(db, "households", hid, "recipes", rid))
                .then((d) => (d.exists() ? [toRecipe(hid, d)] : []))
                .catch(() => [] as SharedRecipe[]),
            ),
          ).then((found) => found.flat());
        }),
      );
      if (live) setRecipes(lists.flat().filter((r) => r.status === "complete"));
    })().catch(() => live && setRecipes([]));
    return () => {
      live = false;
    };
  }, [householdId]);
  return recipes;
}

/** The address of a shared recipe's page: read only, until « Ajouter à mes recettes ». */
export const sharedRecipeHref = (r: SharedRecipe) => `/recettes/${r.id}?foyer=${encodeURIComponent(r.householdId)}`;

/**
 * One recipe another household shares: undefined while loading, null when it is not shared (any
 * more) or `ownerId` is null. Read once, as the list is.
 */
export function useSharedRecipe(ownerId: string | null, recipeId: string): SharedRecipe | null | undefined {
  const key = `${ownerId}/${recipeId}`;
  const [loaded, setLoaded] = useState<{ key: string; recipe: SharedRecipe | null } | null>(null);
  useEffect(() => {
    if (!ownerId) return;
    let live = true;
    getDoc(doc(db, "households", ownerId, "recipes", recipeId))
      .then((d) => {
        const recipe = d.exists() ? { id: d.id, householdId: ownerId, ...(d.data() as Omit<Recipe, "id">) } : null;
        if (live) setLoaded({ key, recipe: recipe?.status === "complete" ? recipe : null });
      })
      .catch(() => live && setLoaded({ key, recipe: null })); // refused by the rules: not shared any more
    return () => {
      live = false;
    };
  }, [ownerId, recipeId, key]);
  if (!ownerId) return null;
  return loaded?.key === key ? loaded.recipe : undefined;
}

/**
 * The recipes of the other households this one can take: minus those close to one already in its
 * catalogue, once each, in alphabetical order. Null while either side loads.
 */
export function useOthersRecipes(householdId: string, own: Recipe[] | null) {
  const shared = useSharedRecipes(householdId);
  return useMemo(() => {
    if (!shared || !own) return null;
    const seen = new Set<string>();
    return shared
      .filter((r) => {
        if (findDuplicate(r.title, own, null, [])) return false;
        const k = fold(r.title);
        if (seen.has(k)) return false; // the same recipe shared by two households: once
        seen.add(k);
        return true;
      })
      .sort((a, b) => a.title.localeCompare(b.title, "fr", { sensitivity: "base" }));
  }, [shared, own]);
}

/**
 * Copies a shared recipe into the household. Ingredient ids are kept, so the @mentions of the
 * steps still point at them. The full-size photo is copied too when there is one.
 * The id is known at once (the Menu fills a meal with it straight away); `saved` resolves once stored.
 */
export function copySharedRecipe(householdId: string, recipe: SharedRecipe) {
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
  return { id, saved };
}
