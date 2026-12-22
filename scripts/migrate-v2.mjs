// Move every household to the V2 data model (docs/data-model.md, « Migration V1 → V2 », decided 16/12/2026).
// Usage: node scripts/migrate-v2.mjs [--dry] [--household <id>]
//   --dry          prints what would change, writes nothing
//   --household    only this household (e.g. a test household first)
// (reads ./service-account.json, or the key named by GOOGLE_APPLICATION_CREDENTIALS)
//
// Per household:
// - households/{hid}: defaultServings: 4
// - recipes/*: type "plat", servings 4, timeMinutes / photo / plateTags null; each ingredient gets an id
//   and group null; units converted (kg → g ×1000, l → cl ×100, CC → càc, CS → càs, a quantity with no
//   unit → pièce, an unknown unit → pièce with a warning)
// - weeks/*: slots recipe/simple → meal with dishes, leftovers get servings 0; listOverrides deleted
// - weeks/*/extras/*: units converted
// - weeks/{current}/checks/*: a tick whose unit was converted moves to the new itemKey (qty converted)
// Idempotent: a document already in V2 shape is left as it is, so the script can run twice.

import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { initializeApp, cert } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const dry = process.argv.includes('--dry');
const onlyIndex = process.argv.indexOf('--household');
const only = onlyIndex > 0 ? process.argv[onlyIndex + 1] : null;
if (onlyIndex > 0 && !only) throw new Error('--household needs an id');

const DEFAULT_SERVINGS = 4;
const V2_UNITS = new Set(['g', 'cl', 'ml', 'càc', 'càs', 'cm', 'pincée', 'pièce', 'boîte', 'petite boîte', 'grosse boîte']);
const CONVERT = { kg: ['g', 1000], l: ['cl', 100], CC: ['càc', 1], CS: ['càs', 1] };

const warnings = [];

/** V2 { qty, unit } of a V1 pair; same values when nothing changes. */
function convertUnit(qty, unit, where) {
  if (unit == null) return { qty, unit: qty == null ? null : 'pièce' };
  if (V2_UNITS.has(unit)) return { qty, unit };
  const c = CONVERT[unit];
  if (c) return { qty: qty == null ? null : Math.round(qty * c[1] * 1000) / 1000, unit: c[0] };
  warnings.push(`${where}: unknown unit "${unit}" → pièce`);
  return { qty, unit: 'pièce' };
}

const newId = () => randomBytes(6).toString('base64url').slice(0, 8);

// Same week arithmetic as src/lib/weeks.ts (ISO weeks, local time).
function weekIdOf(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const thursday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - ((d.getDay() + 6) % 7), 12);
  const jan4 = new Date(thursday.getFullYear(), 0, 4, 12);
  const monday1 = new Date(jan4.getFullYear(), 0, 4 - ((jan4.getDay() + 6) % 7), 12);
  const week = 1 + Math.round((thursday - monday1) / 6048e5);
  return `${thursday.getFullYear()}-W${String(week).padStart(2, '0')}`;
}
const currentWeek = weekIdOf(new Date());

function migrateRecipe(data, path) {
  const changes = [];
  const out = {};
  if (data.type === undefined) {
    out.type = 'plat';
    changes.push('type plat');
  }
  if (data.servings === undefined) {
    out.servings = DEFAULT_SERVINGS;
    changes.push(`servings ${DEFAULT_SERVINGS}`);
  }
  if (data.timeMinutes === undefined) out.timeMinutes = null;
  if (data.photo === undefined) out.photo = null;
  if (data.plateTags === undefined) out.plateTags = null;
  let touched = false;
  const ingredients = (data.ingredients ?? []).map((ing) => {
    const next = { ...ing };
    if (!next.id) {
      next.id = newId();
      touched = true;
    }
    if (next.group === undefined) {
      next.group = null;
      touched = true;
    }
    const { qty, unit } = convertUnit(ing.qty ?? null, ing.unit ?? null, `${path} ${ing.name}`);
    if (qty !== (ing.qty ?? null) || unit !== (ing.unit ?? null)) {
      changes.push(`${ing.name}: ${ing.qty ?? ''} ${ing.unit ?? '—'} → ${qty ?? ''} ${unit}`);
      next.qty = qty;
      next.unit = unit;
      touched = true;
    }
    return next;
  });
  if (touched) out.ingredients = ingredients;
  return Object.keys(out).length ? { out, changes } : null;
}

function migrateSlot(slot) {
  if (!slot || typeof slot !== 'object') return null;
  const done = slot.done ? { done: true } : {};
  if (slot.kind === 'recipe') return { kind: 'meal', dishes: [{ recipeId: slot.recipeId }], ...done };
  if (slot.kind === 'simple') return { kind: 'meal', dishes: [{ name: slot.name }], ...done };
  if (slot.kind === 'leftover' && slot.servings === undefined) return { ...slot, servings: 0 };
  return null; // already V2
}

// Same key as scripts/deploy-rules.mjs: GOOGLE_APPLICATION_CREDENTIALS, or ./service-account.json.
const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? './service-account.json';
initializeApp({ credential: cert(JSON.parse(await readFile(keyPath, 'utf8'))) });
const db = getFirestore();
const writer = db.bulkWriter();
let changes = 0;
const log = (path, label) => console.log(`${dry ? '[dry] ' : ''}${path}: ${label}`);
const update = (ref, data, label) => {
  changes++;
  log(ref.path, label);
  if (!dry) writer.update(ref, data);
};

const households = only
  ? [await db.collection('households').doc(only).get()]
  : (await db.collection('households').get()).docs;

for (const household of households) {
  if (!household.exists) throw new Error(`no household ${household.id}`);
  console.log(`\n== ${household.id} (${household.get('name')})`);
  if (household.get('defaultServings') === undefined)
    update(household.ref, { defaultServings: DEFAULT_SERVINGS }, `defaultServings ${DEFAULT_SERVINGS}`);

  for (const recipe of (await household.ref.collection('recipes').get()).docs) {
    const m = migrateRecipe(recipe.data(), recipe.ref.path);
    if (m) update(recipe.ref, m.out, `${recipe.get('title')} · ${m.changes.join(', ') || 'ids et champs V2'}`);
  }

  for (const week of (await household.ref.collection('weeks').get()).docs) {
    const data = {};
    const labels = [];
    for (const [day, meals] of Object.entries(week.get('slots') ?? {})) {
      for (const [meal, slot] of Object.entries(meals ?? {})) {
        const next = migrateSlot(slot);
        if (next) {
          data[`slots.${day}.${meal}`] = next;
          labels.push(`${day}.${meal} ${slot.kind} → ${next.kind}`);
        }
      }
    }
    if (week.get('listOverrides') !== undefined) {
      data.listOverrides = FieldValue.delete();
      labels.push(`listOverrides supprimés (${Object.keys(week.get('listOverrides') ?? {}).length})`);
    }
    if (labels.length) update(week.ref, data, labels.join(', '));

    for (const extra of (await week.ref.collection('extras').get()).docs) {
      const was = { qty: extra.get('qty') ?? null, unit: extra.get('unit') ?? null };
      const now = convertUnit(was.qty, was.unit, extra.ref.path);
      if (now.qty !== was.qty || now.unit !== was.unit)
        update(extra.ref, now, `${extra.get('name')}: ${was.qty ?? ''} ${was.unit ?? '—'} → ${now.qty ?? ''} ${now.unit}`);
    }

    // Ticks of the current week follow their item to its new key; older weeks are history.
    if (week.id !== currentWeek) continue;
    for (const check of (await week.ref.collection('checks').get()).docs) {
      const sep = check.id.lastIndexOf('__');
      if (sep < 0) continue;
      const key = check.id.slice(0, sep);
      const unit = check.id.slice(sep + 2);
      const qty = check.get('qty');
      const hadUnit = unit !== '-';
      if (!hadUnit && typeof qty !== 'number') continue; // no unit, no quantity: unchanged
      const now = convertUnit(typeof qty === 'number' ? qty : null, hadUnit ? unit : null, check.ref.path);
      const newKey = `${key}__${now.unit ?? '-'}`;
      if (newKey === check.id) continue;
      changes++;
      log(check.ref.path, `→ ${newKey}${typeof qty === 'number' ? ` (qty ${qty} → ${now.qty})` : ''}`);
      if (!dry) {
        const moved = { ...check.data(), ...(typeof qty === 'number' ? { qty: now.qty } : {}) };
        writer.set(week.ref.collection('checks').doc(newKey), moved);
        writer.delete(check.ref);
      }
    }
  }
}

await writer.close();
for (const w of warnings) console.warn(`! ${w}`);
console.log(`\n${changes} change(s)${dry ? ' to make (dry run, nothing written)' : ' written'}.`);
