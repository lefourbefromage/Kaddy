"use client";

import { deleteObject, getDownloadURL, getStorage, ref, uploadBytes } from "firebase/storage";
import { app } from "./firebase";
import type { RecipePhoto } from "./recipes";

// Recipe photos live in Firebase Storage under households/{householdId}/recipes/{recipeId}/
// (storage.rules: household members only, images under 5 MB).

const MAX_SIDE = 1600;

/** Shrinks a picked picture to 1600 px on its longest side, re-encoded as WebP (JPEG if unsupported). */
async function shrink(file: File): Promise<{ blob: Blob; width: number; height: number; type: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const encode = (type: string) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, 0.82));
  const webp = await encode("image/webp");
  if (webp && webp.type === "image/webp") return { blob: webp, width, height, type: "image/webp" };
  const jpeg = await encode("image/jpeg");
  if (!jpeg) throw new Error("encode");
  return { blob: jpeg, width, height, type: "image/jpeg" };
}

/** Uploads the photo of a recipe and returns what the recipe stores. */
export async function uploadRecipePhoto(householdId: string, recipeId: string, file: File): Promise<RecipePhoto> {
  const { blob, width, height, type } = await shrink(file);
  const ext = type === "image/webp" ? "webp" : "jpg";
  const path = `households/${householdId}/recipes/${recipeId}/${Date.now().toString(36)}.${ext}`;
  const target = ref(getStorage(app), path);
  await uploadBytes(target, blob, { contentType: type, cacheControl: "public, max-age=31536000, immutable" });
  return { path, width, height, url: await getDownloadURL(target) };
}

/** Removes a photo that is no longer used (a failure only leaves an orphan file). */
export function deleteRecipePhoto(path: string) {
  return deleteObject(ref(getStorage(app), path)).catch((e) => console.warn("deleteRecipePhoto", e));
}
