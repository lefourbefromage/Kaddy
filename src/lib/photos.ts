"use client";

import { useEffect, useState } from "react";
import { deleteDoc, doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import type { RecipePhoto } from "./recipes";

// Recipe photos are stored in Firestore, without Firebase Storage (which needs the paid Blaze plan):
// - a ~400 px thumbnail inline in the recipe (photo.thumb), for the cards and the Menu;
// - a ~800 px picture in households/{hid}/recipePhotos/{recipeId} ({ data, width, height }),
//   read only by the recipe page and the editor.
// Both are WebP data URLs (JPEG where the browser cannot encode WebP), kept far below the
// 1 MiB document limit.

const FULL_SIDE = 800;
const THUMB_SIDE = 400;
const FULL_MAX = 300_000; // characters of the data URL
const THUMB_MAX = 60_000;

export type PhotoData = { data: string; width: number; height: number };

const photoDoc = (householdId: string, recipeId: string) => doc(db, "households", householdId, "recipePhotos", recipeId);

async function encode(bitmap: ImageBitmap, side: number, max: number): Promise<PhotoData> {
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  const webp = canvas.toDataURL("image/webp", 0.8).startsWith("data:image/webp");
  const type = webp ? "image/webp" : "image/jpeg";
  for (const quality of [0.8, 0.7, 0.6, 0.5, 0.4]) {
    const data = canvas.toDataURL(type, quality);
    if (data.length <= max) return { data, width, height };
  }
  throw new Error("photo too large");
}

/** Shrinks a picked picture into the recipe's thumbnail and its full-size picture. */
export async function preparePhoto(file: File): Promise<{ photo: RecipePhoto; full: PhotoData }> {
  const bitmap = await createImageBitmap(file);
  try {
    const full = await encode(bitmap, FULL_SIDE, FULL_MAX);
    const thumb = await encode(bitmap, THUMB_SIDE, THUMB_MAX);
    return { photo: { thumb: thumb.data, width: thumb.width, height: thumb.height }, full };
  } finally {
    bitmap.close();
  }
}

export const saveFullPhoto = (householdId: string, recipeId: string, full: PhotoData) =>
  setDoc(photoDoc(householdId, recipeId), full);

export const removeFullPhoto = (householdId: string, recipeId: string) =>
  deleteDoc(photoDoc(householdId, recipeId)).catch((e) => console.warn("removeFullPhoto", e));

/** The full-size picture of a recipe that has a photo (null until loaded, or without photo). */
export function useFullPhoto(householdId: string, recipeId: string | null, hasPhoto: boolean) {
  const [loaded, setLoaded] = useState<{ id: string; data: PhotoData | null } | null>(null);
  useEffect(() => {
    if (!recipeId || !hasPhoto) return;
    return onSnapshot(
      photoDoc(householdId, recipeId),
      (snap) => setLoaded({ id: recipeId, data: snap.exists() ? (snap.data() as PhotoData) : null }),
      () => setLoaded({ id: recipeId, data: null }),
    );
  }, [householdId, recipeId, hasPhoto]);
  return hasPhoto && loaded?.id === recipeId ? loaded.data : null;
}
