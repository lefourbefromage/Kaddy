// Creates a test account and its household, filled with the recipes of a local backup
// (default: the 28 recipes of Froon, backups/2026-12-17-foyers). For checking screens with real
// data without touching a real household.
// Usage:
//   node scripts/create-test-household.mjs [--email kaddy-test@example.com] [--household "Foyer test"]
//                                          [--backup backups/2026-12-17-foyers] [--recipes-only <hid>]
// (reads ./service-account.json, or the key named by GOOGLE_APPLICATION_CREDENTIALS)
//
// The account gets a random password and a verified e-mail; both are written to .env.test.local
// (ignored by git: .env*.local), never printed. The household is written like createHousehold in
// src/lib/server/households.ts (household, owner member, first code, users/{uid}, `households` claim).
// --recipes-only <hid>: only (re)imports the recipes into that household (same ids: overwritten).

import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes, randomInt } from 'node:crypto';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const email = opt('--email', 'kaddy-test@example.com');
const householdName = opt('--household', 'Foyer test');
const backup = opt('--backup', 'backups/2026-12-17-foyers');
const recipesOnly = opt('--recipes-only', null);

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? './service-account.json';
initializeApp({ credential: cert(JSON.parse(await readFile(keyPath, 'utf8'))) });
const db = getFirestore();
const auth = getAuth();

// Same as src/lib/householdCode.ts
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;
const CODE_DAYS = 7;
const DEFAULT_SERVINGS = 4;

/** {"__timestamp": ISO} (backup format) → Firestore Timestamp, recursively. */
function revive(value) {
  if (Array.isArray(value)) return value.map(revive);
  if (value && typeof value === 'object') {
    if (typeof value.__timestamp === 'string') return Timestamp.fromDate(new Date(value.__timestamp));
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, revive(v)]));
  }
  return value;
}

async function importRecipes(hid) {
  const recipes = JSON.parse(await readFile(`${backup}/recipes-froon.json`, 'utf8'));
  let photos = [];
  try {
    photos = JSON.parse(await readFile(`${backup}/recipes-froon-photos.json`, 'utf8'));
  } catch {
    // no photos in this backup
  }
  const batch = db.batch();
  for (const { id, ...data } of recipes) batch.set(db.doc(`households/${hid}/recipes/${id}`), revive(data));
  for (const { id, ...data } of photos) batch.set(db.doc(`households/${hid}/recipePhotos/${id}`), revive(data));
  await batch.commit();
  console.log(`${recipes.length} recettes et ${photos.length} photos importées dans ${hid}.`);
}

if (recipesOnly) {
  await importRecipes(recipesOnly);
  process.exit(0);
}

const existing = await auth.getUserByEmail(email).catch(() => null);
if (existing) {
  console.error(`Le compte ${email} existe déjà (${existing.uid}). Utilise --recipes-only <hid> pour réimporter.`);
  process.exit(1);
}

const password = randomBytes(12).toString('base64url');
const user = await auth.createUser({ email, password, emailVerified: true, displayName: 'Testeur' });
const uid = user.uid;
const hid = db.collection('households').doc().id;
const aisleOrder = JSON.parse(await readFile('data/aisles.json', 'utf8')).map((a) => a.id);

await db.runTransaction(async (tx) => {
  let code;
  for (let i = 0; i < 5 && !code; i++) {
    let c = '';
    for (let j = 0; j < CODE_LENGTH; j++) c += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    if (!(await tx.get(db.doc(`inviteCodes/${c}`))).exists) code = c;
  }
  if (!code) throw new Error('no free invitation code');
  const expiresAt = Timestamp.fromMillis(Date.now() + CODE_DAYS * 24 * 60 * 60 * 1000);
  const now = FieldValue.serverTimestamp();
  tx.set(db.doc(`inviteCodes/${code}`), { householdId: hid, createdBy: uid, expiresAt });
  tx.create(db.doc(`households/${hid}`), {
    name: householdName,
    createdBy: uid,
    memberCount: 1,
    invite: { code, expiresAt },
    aisleOrder,
    defaultServings: DEFAULT_SERVINGS,
    createdAt: now,
    updatedAt: now,
  });
  tx.set(db.doc(`households/${hid}/members/${uid}`), { displayName: 'Testeur', role: 'owner', joinedAt: now });
  tx.set(db.doc(`users/${uid}`), {
    displayName: 'Testeur',
    email,
    householdIds: [hid],
    activeHouseholdId: hid,
    createdAt: now,
    updatedAt: now,
  });
});
await auth.setCustomUserClaims(uid, { households: [hid] });
await importRecipes(hid);

await writeFile(
  '.env.test.local',
  `# Test account made by scripts/create-test-household.mjs (never commit)\nKADDY_TEST_EMAIL=${email}\nKADDY_TEST_PASSWORD=${password}\nKADDY_TEST_UID=${uid}\nKADDY_TEST_HOUSEHOLD_ID=${hid}\n`,
);
console.log(`Compte ${email} et foyer « ${householdName} » (${hid}) créés. Identifiants : .env.test.local`);
