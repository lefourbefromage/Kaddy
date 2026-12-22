// Add a recipe (V2) to a household's recipes (households/{hid}/recipes), from a JSON file,
// with an optional photo, or correct one already added (--update). Used by the
// « ajouter-recette » skill (.claude/skills/ajouter-recette).
// Usage:
//   node scripts/add-recipe.mjs <householdId|"Nom du foyer"> <recipe.json> [--photo <image>] [--dry] [--force]
//   node scripts/add-recipe.mjs <householdId|"Nom du foyer"> <recipe.json> --update <recipeId> [--photo <image>] [--dry]
// (reads ./service-account.json, or the key named by GOOGLE_APPLICATION_CREDENTIALS)
//
// JSON input (see data/recipes/*.json):
//   {
//     "title": "Poulet tikka masala",
//     "sourceUrl": "https://… (optional, http(s) only)",
//     "type": "plat",                      // entree | plat | dessert | autre (default plat)
//     "servings": 4,                       // people the quantities are written for (default 4)
//     "timeMinutes": 45,                   // total time, preparation + cooking (optional)
//     "ingredients": [
//       { "id": "poulet", "name": "Cuisses de poulet", "qty": 4, "unit": "pièce", "group": "Pour la marinade" },
//       { "name": "Poivre" }
//     ],
//     "steps": ["Couvrir @[poulet] de jus de citron.", "Mélanger @{Pour la marinade}…"]
//   }
// unit: g, cl, ml, càc, càs, cm, pincée, pièce, boîte, petite boîte, grosse boîte, or omitted/null. V1 units are converted like
// scripts/migrate-v2.mjs (kg → g ×1000, l → cl ×100, CC → càc, CS → càs).
// id: optional, letters/digits/_/- only; lets a step mention the ingredient with @[id] (see
// src/lib/mentions.ts: @[id], @[id]/50%, @[id]/3, @[id]=20g, @{Group}). Missing ids are generated.
//
// --photo  a picture of the dish: stored like src/lib/photos.ts (WebP data URLs, a ~400 px
//          thumbnail in recipe.photo, a ~800 px picture in households/{hid}/recipePhotos/{id}).
// --dry    prints what would be written, writes nothing (no credentials needed).
// --force  adds the recipe even when a recipe with a close title already exists.
// --update <recipeId>  rewrites households/{hid}/recipes/{recipeId} (the id printed when the
//          recipe was added) instead of creating a recipe: title/titleWords, sourceUrl, type,
//          timeMinutes, servings, ingredients, steps, status and updatedAt. photo, createdAt,
//          plateTags and dismissedDuplicates are kept, unless --photo is given: then the
//          recipePhotos doc and recipe.photo are replaced too. The recipe must exist; no
//          close-title check. Ingredients without an "id" get a new one, as on creation.
//
// The stored shape follows src/lib/recipes.ts (toFields + createRecipe). The
// normalisation helpers below copy src/lib/normalize.ts: keep them identical.

import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import sharp from 'sharp';

const UNITS = ['g', 'cl', 'ml', 'càc', 'càs', 'cm', 'pincée', 'pièce', 'boîte', 'petite boîte', 'grosse boîte'];
const CONVERT = { kg: ['g', 1000], l: ['cl', 100], CC: ['càc', 1], CS: ['càs', 1] };
const TYPES = ['entree', 'plat', 'dessert', 'autre'];
const DEFAULT_SERVINGS = 4;
// Same sizes as src/lib/photos.ts
const FULL_SIDE = 800;
const THUMB_SIDE = 400;
const FULL_MAX = 300_000; // characters of the data URL
const THUMB_MAX = 60_000;

const SMALL_WORDS = new Set([
  'a', 'au', 'aux', 'de', 'des', 'du', 'd', 'la', 'le', 'les', 'l',
  'et', 'en', 'avec', 'sans', 'un', 'une', 'sur', 'facon',
]);

const stripAccents = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const fold = (s) => stripAccents(s).toLowerCase();
const keyOf = (s) =>
  stripAccents(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, ' ').trim()
    .split(' ').map((w) => w.replace(/[sx]$/, '')).join('-');
const titleWords = (title) => [
  ...new Set(
    fold(title).replace(/[^a-z0-9]+/g, ' ').split(' ')
      .filter((w) => w && !SMALL_WORDS.has(w))
      .map((w) => w.replace(/[sx]$/, '')),
  ),
];
const areClose = (a, b) => {
  if (!a.length || !b.length) return false;
  const common = a.filter((w) => b.includes(w)).length;
  return Math.max(common / a.length, common / b.length) > 0.8;
};
const newId = () => randomBytes(6).toString('base64url').slice(0, 8);

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

const args = process.argv.slice(2);
/** The value following an option such as --photo <image>, and its index in args. */
function option(name, what) {
  const index = args.indexOf(name);
  if (index < 0) return { index, value: null };
  const value = args[index + 1];
  if (!value || value.startsWith('--')) fail(`${name} needs ${what}.`);
  return { index, value };
}
const { index: photoIndex, value: photoPath } = option('--photo', 'an image path');
const { index: updateIndex, value: updateId } = option('--update', 'a recipe id');
if (updateId !== null && !/^[\w-]+$/.test(updateId)) fail(`Bad recipe id "${updateId}".`);
const valueIndexes = new Set([photoIndex, updateIndex].filter((i) => i >= 0).map((i) => i + 1));
const positional = args.filter((a, i) => !a.startsWith('--') && !valueIndexes.has(i));
const flags = new Set(args.filter((a) => a.startsWith('--')));
const [target, file] = positional;
if (!target || !file) {
  fail(
    'Usage: node scripts/add-recipe.mjs <householdId|name> <recipe.json> [--photo <image>] [--dry] [--force]\n' +
      '       node scripts/add-recipe.mjs <householdId|name> <recipe.json> --update <recipeId> [--photo <image>] [--dry]',
  );
}

const input = JSON.parse(await readFile(file, 'utf8'));
if (!input.title?.trim()) fail('The recipe needs a "title".');

const type = input.type ?? 'plat';
if (!TYPES.includes(type)) fail(`Unknown type "${type}". Allowed: ${TYPES.join(', ')}.`);
const servings = input.servings ?? DEFAULT_SERVINGS;
if (!(Number.isInteger(servings) && servings > 0)) fail(`Bad servings: ${input.servings}.`);
const timeMinutes = input.timeMinutes ?? null;
if (timeMinutes !== null && !(Number.isInteger(timeMinutes) && timeMinutes > 0)) fail(`Bad timeMinutes: ${input.timeMinutes}.`);

const ids = new Set();
const ingredients = (input.ingredients ?? [])
  .map((i) => ({ ...i, name: String(i.name ?? '').trim() }))
  .filter((i) => i.name)
  .map((i) => {
    let qty = i.qty ?? null;
    let unit = i.unit ?? null;
    if (qty !== null && !(Number.isFinite(qty) && qty > 0)) fail(`Bad quantity for "${i.name}".`);
    if (unit !== null && !UNITS.includes(unit)) {
      const c = CONVERT[unit];
      if (!c) fail(`Unknown unit "${unit}" for "${i.name}". Allowed: ${UNITS.join(', ')}.`);
      unit = c[0];
      if (qty !== null) qty = Math.round(qty * c[1] * 1000) / 1000;
    }
    const id = i.id ?? newId();
    if (!/^[\w-]+$/.test(id)) fail(`Bad id "${id}" for "${i.name}": letters, digits, _ and - only.`);
    if (ids.has(id)) fail(`Duplicate ingredient id "${id}".`);
    ids.add(id);
    return { id, name: i.name, key: keyOf(i.name), qty, unit, group: String(i.group ?? '').trim() || null };
  });

const steps = (input.steps ?? []).map((s) => String(s).trim()).filter(Boolean);
const groups = new Set(ingredients.map((i) => i.group?.toLowerCase()).filter(Boolean));
for (const step of steps) {
  for (const m of step.matchAll(/@\[([\w-]+)\]/g))
    if (!ids.has(m[1])) fail(`Step mentions @[${m[1]}], which is no ingredient id: "${step}"`);
  for (const m of step.matchAll(/@\{([^}]+)\}/g))
    if (!groups.has(m[1].trim().toLowerCase())) fail(`Step mentions @{${m[1]}}, which is no ingredient group: "${step}"`);
}

let sourceUrl = null;
if (input.sourceUrl) {
  try {
    const url = new URL(input.sourceUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error();
    sourceUrl = url.href;
  } catch {
    fail(`Invalid sourceUrl: ${input.sourceUrl}`);
  }
}

/** A WebP data URL of the picture, at most `side` px on its longest side and `max` characters. */
async function encode(buffer, side, max) {
  for (const quality of [80, 70, 60, 50, 40]) {
    const { data, info } = await sharp(buffer)
      .rotate()
      .resize(side, side, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality })
      .toBuffer({ resolveWithObject: true });
    const url = `data:image/webp;base64,${data.toString('base64')}`;
    if (url.length <= max) return { data: url, width: info.width, height: info.height };
  }
  fail(`Photo too large even at low quality: ${photoPath}`);
}

let photo = null;
let full = null;
if (photoPath) {
  const buffer = await readFile(photoPath);
  full = await encode(buffer, FULL_SIDE, FULL_MAX);
  const thumb = await encode(buffer, THUMB_SIDE, THUMB_MAX);
  photo = { thumb: thumb.data, width: thumb.width, height: thumb.height };
}

const fields = {
  title: input.title.trim(),
  titleWords: titleWords(input.title),
  description: '',
  sourceUrl,
  type,
  photo,
  timeMinutes,
  servings,
  plateTags: null, // deduced from the ingredients by the app
  ingredients,
  steps,
  status: ingredients.length ? 'complete' : 'todo',
  dismissedDuplicates: [],
};

// --update: only what the JSON describes. photo only with --photo; createdAt, plateTags and
// dismissedDuplicates (set by the app) stay as they are.
const KEPT_ON_UPDATE = ['description', 'plateTags', 'dismissedDuplicates', ...(photo ? [] : ['photo'])];
const written = updateId
  ? Object.fromEntries(Object.entries(fields).filter(([k]) => !KEPT_ON_UPDATE.includes(k)))
  : fields;

if (flags.has('--dry')) {
  const shown = written.photo
    ? { ...written, photo: { ...written.photo, thumb: `<${written.photo.thumb.length} chars>` } }
    : written;
  if (updateId) {
    console.log(`Would update recipe ${updateId} of household "${target}" (neither checked by --dry).`);
    console.log(`Kept as they are: createdAt, ${KEPT_ON_UPDATE.join(', ')}.`);
  }
  console.log(JSON.stringify(updateId ? shown : { household: target, ...shown }, null, 2));
  if (full) console.log(`Full photo${updateId ? ` (replaces recipePhotos/${updateId})` : ''}: ${full.width}×${full.height}, ${full.data.length} chars.`);
  process.exit(0);
}

// Same key as scripts/migrate-v2.mjs: GOOGLE_APPLICATION_CREDENTIALS, or ./service-account.json.
const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? './service-account.json';
initializeApp({ credential: cert(JSON.parse(await readFile(keyPath, 'utf8'))) });
const db = getFirestore();

// The household: its id, or its name (households created in the app have an auto id).
let hh = await db.doc(`households/${target}`).get();
if (!hh.exists) {
  const all = await db.collection('households').select('name').get();
  const named = all.docs.filter((d) => fold(String(d.get('name') ?? '')).trim() === fold(target).trim());
  if (named.length !== 1) fail(named.length ? `Several households are named "${target}": give its id.` : `No household "${target}".`);
  hh = named[0];
}
const householdId = hh.id;

const recipesRef = db.collection(`households/${householdId}/recipes`);

if (updateId) {
  const ref = recipesRef.doc(updateId);
  const current = await ref.get();
  if (!current.exists) fail(`No recipe "${updateId}" in household "${householdId}". Check the id printed when it was added.`);
  // The full photo first, like the editor: the recipe never points to a picture that is missing.
  if (full) await db.doc(`households/${householdId}/recipePhotos/${updateId}`).set(full);
  await ref.update({ ...written, updatedAt: FieldValue.serverTimestamp() });
  console.log(
    `Recipe updated in ${householdId}: "${fields.title}" (${updateId}, was "${current.data().title}"), ` +
      `${ingredients.length} ingredients, ${servings} pers., ${timeMinutes ?? '?'} min, ` +
      `photo ${photo ? 'replaced' : 'kept'}, status ${fields.status}.`,
  );
  process.exit(0);
}

const existing = await recipesRef.get();
const dup = existing.docs.find((d) => {
  const words = d.data().titleWords ?? titleWords(d.data().title ?? '');
  return areClose(fields.titleWords, words);
});
if (dup && !flags.has('--force')) {
  fail(`A close recipe already exists: "${dup.data().title}" (${dup.id}). Use --force to add anyway.`);
}

const ref = recipesRef.doc();
// The full photo first, like the editor: the recipe never points to a picture that is missing.
if (full) await db.doc(`households/${householdId}/recipePhotos/${ref.id}`).set(full);
await ref.set({ ...fields, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
console.log(
  `Recipe added to ${householdId}: "${fields.title}" (${ref.id}), ${ingredients.length} ingredients, ` +
    `${servings} pers., ${timeMinutes ?? '?'} min, photo ${photo ? 'yes' : 'no'}, status ${fields.status}.`,
);
