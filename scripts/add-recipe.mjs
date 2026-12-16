// Add a recipe to a household's recipes (households/{hid}/recipes), from a JSON file.
// Usage:
//   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json \
//   node scripts/add-recipe.mjs <householdId|"Nom du foyer"> <recipe.json> [--dry] [--force]
// PowerShell:
//   $env:GOOGLE_APPLICATION_CREDENTIALS="./service-account.json"; node scripts/add-recipe.mjs froon data/recipes/mon-plat.json --dry
//
// JSON input (see data/recipes/*.json):
//   {
//     "title": "Mafaldine crémeuses",
//     "sourceUrl": "https://… (optional, http(s) only)",
//     "ingredients": [{ "name": "Mafaldine", "qty": 160, "unit": "g" }, { "name": "Poivre" }],
//     "steps": ["…", "…"]
//   }
// unit: one of g, kg, ml, cl, l, CC, CS, pincée, pièce, or omitted/null.
//
// --dry   prints the document that would be written, writes nothing.
// --force adds the recipe even when a recipe with a close title already exists.
//
// The stored shape follows src/lib/recipes.ts (toFields + createRecipe). The
// normalisation helpers below copy src/lib/normalize.ts: keep them identical.

import { readFile } from 'node:fs/promises';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const UNITS = ['g', 'kg', 'ml', 'cl', 'l', 'CC', 'CS', 'pincée', 'pièce'];
const SMALL_WORDS = new Set([
  'a', 'au', 'aux', 'de', 'des', 'du', 'd', 'la', 'le', 'les', 'l',
  'et', 'en', 'avec', 'sans', 'un', 'une', 'sur', 'facon',
]);

const stripAccents = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const fold = (s) => stripAccents(s).toLowerCase();
const slugify = (s) =>
  fold(s).trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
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

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const [target, file] = args.filter((a) => !a.startsWith('--'));
if (!target || !file) fail('Usage: node scripts/add-recipe.mjs <householdId|name> <recipe.json> [--dry] [--force]');

const input = JSON.parse(await readFile(file, 'utf8'));
if (!input.title?.trim()) fail('The recipe needs a "title".');

const ingredients = (input.ingredients ?? [])
  .map((i) => ({ name: String(i.name ?? '').trim(), qty: i.qty ?? null, unit: i.unit ?? null }))
  .filter((i) => i.name)
  .map((i) => {
    if (i.unit !== null && !UNITS.includes(i.unit)) fail(`Unknown unit "${i.unit}" for "${i.name}". Allowed: ${UNITS.join(', ')}.`);
    if (i.qty !== null && !(Number.isFinite(i.qty) && i.qty > 0)) fail(`Bad quantity for "${i.name}".`);
    return { name: i.name, key: keyOf(i.name), qty: i.qty, unit: i.unit };
  });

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

const householdId = slugify(target);
const steps = (input.steps ?? []).map((s) => String(s).trim()).filter(Boolean);
const fields = {
  title: input.title.trim(),
  titleWords: titleWords(input.title),
  description: '',
  sourceUrl,
  ingredients,
  steps,
  status: ingredients.length ? 'complete' : 'todo',
  dismissedDuplicates: [],
};

if (flags.has('--dry')) {
  console.log(JSON.stringify({ householdId, ...fields }, null, 2));
  process.exit(0);
}

initializeApp({ credential: applicationDefault() });
const db = getFirestore();

const hh = await db.doc(`households/${householdId}`).get();
if (!hh.exists) fail(`No household "${householdId}".`);

const recipesRef = db.collection(`households/${householdId}/recipes`);
const existing = await recipesRef.get();
const dup = existing.docs.find((d) => {
  const words = d.data().titleWords ?? titleWords(d.data().title ?? '');
  return areClose(fields.titleWords, words);
});
if (dup && !flags.has('--force')) {
  fail(`A close recipe already exists: "${dup.data().title}" (${dup.id}). Use --force to add anyway.`);
}

const ref = recipesRef.doc();
await ref.set({ ...fields, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
console.log(`Recipe added to ${householdId}: "${fields.title}" (${ref.id}), ${ingredients.length} ingredients, status ${fields.status}.`);
