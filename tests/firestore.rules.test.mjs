// Tests of firestore.rules, on the Firestore emulator only.
// Usage:
//   npm run test:rules
// (starts the emulator with a demo project id, runs this file, stops the emulator; needs Java)

import { after, before, beforeEach, describe, it } from 'node:test';
import { readFile } from 'node:fs/promises';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  documentId,
  query,
  where,
  setDoc,
  setLogLevel,
  updateDoc,
} from 'firebase/firestore';

// A "demo-" project id never reaches a real Firebase project.
const PROJECT_ID = 'demo-kaddy';

const A = 'foyer-a'; // Alice's household; shares the recipe "shared", not "secret"
const B = 'foyer-b'; // Bob's household; never touched the sharing option

let env;
let alice; // member of A
let bob; // member of B
let newcomer; // signed in, no `households` claim yet
let visitor; // signed out

const at = (db, path) => doc(db, path);
const list = (db, path) => getDocs(collection(db, path));

/** Writes with the rules off, as the Admin SDK does. */
const seed = (docs) =>
  env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all(Object.entries(docs).map(([path, data]) => setDoc(doc(db, path), data)));
  });

const household = (name) => ({
  name,
  createdBy: 'someone',
  memberCount: 1,
  invite: { code: 'ABCDEFGH' },
  aisleOrder: ['legumes'],
  defaultServings: 4,
});

before(async () => {
  const address = process.env.FIRESTORE_EMULATOR_HOST;
  if (!address) throw new Error('No Firestore emulator: run these tests with "npm run test:rules".');
  const { hostname, port } = new URL(`http://${address}`);

  setLogLevel('silent'); // the SDK logs every refusal, and most tests expect one
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: hostname,
      port: Number(port),
      rules: await readFile(new URL('../firestore.rules', import.meta.url), 'utf8'),
    },
  });
  alice = env.authenticatedContext('alice', { households: [A] }).firestore();
  bob = env.authenticatedContext('bob', { households: [B] }).firestore();
  newcomer = env.authenticatedContext('newcomer').firestore();
  visitor = env.unauthenticatedContext().firestore();
});

after(() => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await seed({
    'catalog/tomate': { name: 'Tomates', aisleId: 'legumes' },
    'inviteCodes/ABCDEFGH': { householdId: A },
    'emailLimits/a_hash': { sends: [] },
    'users/alice': { displayName: 'Alice', householdIds: [A], activeHouseholdId: A },
    'users/alice/private/limits': { count: 0 },
    [`sharedCatalogs/${A}`]: { enabled: true, recipeIds: ['shared'] },
    [`households/${A}`]: household('Foyer A'),
    [`households/${A}/members/alice`]: { displayName: 'Alice', role: 'owner' },
    [`households/${A}/recipes/shared`]: { title: 'Gratin' },
    [`households/${A}/recipes/secret`]: { title: 'Blanquette' },
    [`households/${A}/recipePhotos/shared`]: { data: 'photo' },
    [`households/${A}/recipePhotos/secret`]: { data: 'photo' },
    [`households/${A}/ingredients/tomate`]: { name: 'Tomates', aisleId: 'legumes' },
    [`households/${A}/pantry/sel`]: { name: 'Sel' },
    [`households/${A}/weeks/2026-W52`]: { slots: {} },
    [`households/${A}/weeks/2026-W52/checks/tomate__-`]: { checked: true },
    [`households/${A}/weeks/2026-W52/extras/pq`]: { name: 'Papier toilette' },
    [`households/${B}`]: household('Foyer B'),
    [`households/${B}/members/bob`]: { displayName: 'Bob', role: 'owner' },
    [`households/${B}/recipes/curry`]: { title: 'Curry' },
  });
});

describe('isolation between households', () => {
  const collections = {
    recipes: 'secret',
    recipePhotos: 'secret',
    ingredients: 'tomate',
    pantry: 'sel',
    weeks: '2026-W52',
    'weeks/2026-W52/checks': 'tomate__-',
    'weeks/2026-W52/extras': 'pq',
  };

  for (const [name, id] of Object.entries(collections)) {
    const path = `households/${A}/${name}`;

    it(`${name}: a member reads, lists and writes`, async () => {
      await assertSucceeds(getDoc(at(alice, `${path}/${id}`)));
      await assertSucceeds(list(alice, path));
      await assertSucceeds(setDoc(at(alice, `${path}/new`), { name: 'x' }));
      await assertSucceeds(updateDoc(at(alice, `${path}/${id}`), { name: 'x' }));
      await assertSucceeds(deleteDoc(at(alice, `${path}/${id}`)));
    });

    it(`${name}: nobody else reads, lists or writes`, async () => {
      for (const db of [bob, newcomer, visitor]) {
        await assertFails(getDoc(at(db, `${path}/${id}`)));
        await assertFails(list(db, path));
        await assertFails(setDoc(at(db, `${path}/new`), { name: 'x' }));
        await assertFails(updateDoc(at(db, `${path}/${id}`), { name: 'x' }));
        await assertFails(deleteDoc(at(db, `${path}/${id}`)));
      }
    });
  }

  it('the household document is read by its members only', async () => {
    await assertSucceeds(getDoc(at(alice, `households/${A}`)));
    for (const db of [bob, newcomer, visitor]) await assertFails(getDoc(at(db, `households/${A}`)));
  });

  it('nobody lists the households or queries across them', async () => {
    for (const db of [alice, visitor]) {
      await assertFails(list(db, 'households'));
      for (const name of ['recipes', 'recipePhotos', 'members', 'checks']) {
        await assertFails(getDocs(collectionGroup(db, name)));
      }
    }
  });

  it('an account in two households reaches both', async () => {
    const both = env.authenticatedContext('zoe', { households: [A, B] }).firestore();
    await assertSucceeds(list(both, `households/${A}/recipes`));
    await assertSucceeds(list(both, `households/${B}/recipes`));
  });

  it('a members document or a householdIds list gives no access without the claim', async () => {
    await seed({
      [`households/${A}/members/newcomer`]: { role: 'member' },
      'users/newcomer': { householdIds: [A] },
    });
    await assertFails(getDoc(at(newcomer, `households/${A}`)));
    await assertFails(list(newcomer, `households/${A}/recipes`));
  });
});

describe('server-only documents', () => {
  it('members: read by the members of the household only', async () => {
    await assertSucceeds(getDoc(at(alice, `households/${A}/members/alice`)));
    await assertSucceeds(list(alice, `households/${A}/members`));
    for (const db of [bob, newcomer, visitor]) {
      await assertFails(getDoc(at(db, `households/${A}/members/alice`)));
      await assertFails(list(db, `households/${A}/members`));
    }
  });

  it('members: written by nobody, not even below a member', async () => {
    for (const db of [alice, bob, newcomer, visitor]) {
      await assertFails(setDoc(at(db, `households/${A}/members/intruder`), { role: 'owner' }));
      await assertFails(updateDoc(at(db, `households/${A}/members/alice`), { role: 'member' }));
      await assertFails(deleteDoc(at(db, `households/${A}/members/alice`)));
      await assertFails(setDoc(at(db, `households/${A}/members/alice/notes/x`), { a: 1 }));
    }
  });

  for (const [path, parent] of [
    ['inviteCodes/ABCDEFGH', 'inviteCodes'],
    ['emailLimits/a_hash', 'emailLimits'],
    ['users/alice/private/limits', 'users/alice/private'],
  ]) {
    it(`${parent}: no client access`, async () => {
      for (const db of [alice, bob, newcomer, visitor]) {
        await assertFails(getDoc(at(db, path)));
        await assertFails(list(db, parent));
        await assertFails(setDoc(at(db, `${parent}/new`), { count: 0 }));
        await assertFails(updateDoc(at(db, path), { count: 0 }));
        await assertFails(deleteDoc(at(db, path)));
      }
    });
  }
});

describe('households/{hid}: what a member may update', () => {
  const update = (db, data) => updateDoc(at(db, `households/${A}`), data);
  const words = (n) => Array.from({ length: n }, (_, i) => `mot-${i}`);

  for (const [label, data] of [
    ['name, 1 character', { name: 'A' }],
    ['name, 40 characters', { name: 'a'.repeat(40) }],
    ['aisleOrder', { aisleOrder: ['fruits', 'legumes'] }],
    ['defaultServings, 1', { defaultServings: 1 }],
    ['defaultServings, 20', { defaultServings: 20 }],
    ['allergens, 20', { allergens: words(20) }],
    ['customAllergens, 20', { customAllergens: words(20) }],
    ['updatedAt', { updatedAt: new Date() }],
    ['several allowed fields', { name: 'Chez nous', defaultServings: 2, updatedAt: new Date() }],
  ]) {
    it(`allowed: ${label}`, () => assertSucceeds(update(alice, data)));
  }

  for (const [label, data] of [
    ['name, empty', { name: '' }],
    ['name, 41 characters', { name: 'a'.repeat(41) }],
    ['name, not a string', { name: 12 }],
    ['defaultServings, 0', { defaultServings: 0 }],
    ['defaultServings, 21', { defaultServings: 21 }],
    ['defaultServings, 2.5', { defaultServings: 2.5 }],
    ['defaultServings, a string', { defaultServings: '4' }],
    ['allergens, 21', { allergens: words(21) }],
    ['allergens, not a list', { allergens: 'gluten' }],
    ['customAllergens, 21', { customAllergens: words(21) }],
    ['customAllergens, not a list', { customAllergens: 'kiwi' }],
    ['memberCount', { memberCount: 9 }],
    ['createdBy', { createdBy: 'alice' }],
    ['invite', { invite: { code: 'AAAAAAAA' } }],
    ['one field inside invite', { 'invite.code': 'AAAAAAAA' }],
    ['removing invite', { invite: deleteField() }],
    ['an unknown field', { premium: true }],
    ['an allowed field with a server field', { name: 'Chez nous', memberCount: 9 }],
  ]) {
    it(`denied: ${label}`, () => assertFails(update(alice, data)));
  }

  it('denied to everyone outside the household', async () => {
    for (const db of [bob, newcomer, visitor]) await assertFails(update(db, { name: 'Pris' }));
  });

  it('created and deleted by the server only', async () => {
    const founder = env.authenticatedContext('founder', { households: ['foyer-c'] }).firestore();
    for (const db of [founder, newcomer, visitor]) {
      await assertFails(setDoc(at(db, 'households/foyer-c'), { name: 'Foyer C' }));
    }
    for (const db of [alice, bob, visitor]) await assertFails(deleteDoc(at(db, `households/${A}`)));
  });
});

describe('users/{uid}: ownership', () => {
  it('read by its owner only, never listed', async () => {
    await assertSucceeds(getDoc(at(alice, 'users/alice')));
    for (const db of [bob, newcomer, visitor]) await assertFails(getDoc(at(db, 'users/alice')));
    for (const db of [alice, bob, visitor]) await assertFails(list(db, 'users'));
  });

  it('created by its owner with the allowed fields', () =>
    assertSucceeds(
      setDoc(at(newcomer, 'users/newcomer'), {
        displayName: 'Nour',
        email: 'nour@example.com',
        activeHouseholdId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    ));

  it('installHintSeenAt: written by its owner only', async () => {
    await assertSucceeds(setDoc(at(alice, 'users/alice'), { installHintSeenAt: new Date() }, { merge: true }));
    await assertFails(setDoc(at(bob, 'users/alice'), { installHintSeenAt: new Date() }, { merge: true }));
  });

  it('never created with householdIds, nor for somebody else', async () => {
    await assertFails(setDoc(at(newcomer, 'users/newcomer'), { displayName: 'Nour', householdIds: [A] }));
    await assertFails(setDoc(at(newcomer, 'users/other'), { displayName: 'Nour' }));
    await assertFails(setDoc(at(visitor, 'users/visitor'), { displayName: 'Nour' }));
  });

  it('updated by its owner only', async () => {
    await assertSucceeds(updateDoc(at(alice, 'users/alice'), { displayName: 'Alix', updatedAt: new Date() }));
    for (const db of [bob, newcomer, visitor]) {
      await assertFails(updateDoc(at(db, 'users/alice'), { displayName: 'Pris' }));
    }
  });

  it('householdIds and unknown fields are never written by the owner', async () => {
    await assertFails(updateDoc(at(alice, 'users/alice'), { householdIds: [A, B] }));
    await assertFails(updateDoc(at(alice, 'users/alice'), { householdIds: deleteField() }));
    await assertFails(updateDoc(at(alice, 'users/alice'), { admin: true }));
  });

  it('activeHouseholdId is null or a household of the token', async () => {
    await assertSucceeds(updateDoc(at(alice, 'users/alice'), { activeHouseholdId: null }));
    await assertSucceeds(updateDoc(at(alice, 'users/alice'), { activeHouseholdId: A }));
    await assertFails(updateDoc(at(alice, 'users/alice'), { activeHouseholdId: B }));
    await assertFails(setDoc(at(newcomer, 'users/newcomer'), { activeHouseholdId: A }));
  });

  it('never deleted from the app', async () => {
    for (const db of [alice, bob, visitor]) await assertFails(deleteDoc(at(db, 'users/alice')));
  });
});

describe('catalog: read-only', () => {
  it('read and listed by every signed-in account, not signed out', async () => {
    for (const db of [alice, newcomer]) {
      await assertSucceeds(getDoc(at(db, 'catalog/tomate')));
      await assertSucceeds(list(db, 'catalog'));
    }
    await assertFails(getDoc(at(visitor, 'catalog/tomate')));
    await assertFails(list(visitor, 'catalog'));
  });

  it('written by nobody', async () => {
    for (const db of [alice, newcomer, visitor]) {
      await assertFails(setDoc(at(db, 'catalog/new'), { name: 'x' }));
      await assertFails(updateDoc(at(db, 'catalog/tomate'), { name: 'x' }));
      await assertFails(deleteDoc(at(db, 'catalog/tomate')));
    }
  });
});

describe('recipe sharing', () => {
  const shared = `sharedCatalogs/${A}`;

  it('sharedCatalogs: read and listed by every signed-in account, not signed out', async () => {
    for (const db of [alice, bob, newcomer]) {
      await assertSucceeds(getDoc(at(db, shared)));
      await assertSucceeds(list(db, 'sharedCatalogs'));
    }
    await assertFails(getDoc(at(visitor, shared)));
    await assertFails(list(visitor, 'sharedCatalogs'));
  });

  it('sharedCatalogs: created, updated and deleted by a member', async () => {
    await assertSucceeds(
      setDoc(at(bob, `sharedCatalogs/${B}`), { enabled: true, recipeIds: ['curry'], sharedAt: new Date() }),
    );
    await assertSucceeds(updateDoc(at(alice, shared), { enabled: false, sharedAt: new Date() }));
    await assertSucceeds(updateDoc(at(alice, shared), { recipeIds: ['shared', 'secret'] }));
    await assertSucceeds(deleteDoc(at(alice, shared)));
  });

  it('sharedCatalogs: no other field', async () => {
    await assertFails(updateDoc(at(alice, shared), { name: 'Foyer A' }));
    await assertFails(setDoc(at(bob, `sharedCatalogs/${B}`), { enabled: true, name: 'Foyer B' }));
  });

  it('sharedCatalogs: never written from outside', async () => {
    for (const db of [bob, newcomer, visitor]) {
      await assertFails(setDoc(at(db, shared), { enabled: true, recipeIds: ['secret'] }));
      await assertFails(updateDoc(at(db, shared), { recipeIds: ['shared', 'secret'] }));
      await assertFails(deleteDoc(at(db, shared)));
      await assertFails(setDoc(at(db, 'sharedCatalogs/foyer-c'), { enabled: true }));
    }
  });

  for (const name of ['recipes', 'recipePhotos']) {
    const path = `households/${A}/${name}`;

    it(`${name}: a shared one is read from outside, signed in only`, async () => {
      for (const db of [bob, newcomer]) await assertSucceeds(getDoc(at(db, `${path}/shared`)));
      await assertFails(getDoc(at(visitor, `${path}/shared`)));
    });

    it(`${name}: one that is not in recipeIds stays private`, () =>
      assertFails(getDoc(at(bob, `${path}/secret`))));

    it(`${name}: private when the option is off, missing, or the document is gone`, async () => {
      for (const data of [{ enabled: false, recipeIds: ['shared'] }, { recipeIds: ['shared'] }, { enabled: true }]) {
        await seed({ [shared]: data });
        await assertFails(getDoc(at(bob, `${path}/shared`)));
      }
      await assertSucceeds(deleteDoc(at(alice, shared)));
      await assertFails(getDoc(at(bob, `${path}/shared`)));
    });

    it(`${name}: never listed or written from outside, even shared`, async () => {
      for (const db of [bob, newcomer, visitor]) {
        await assertFails(list(db, path));
        await assertFails(setDoc(at(db, `${path}/shared`), { title: 'Pris' }));
        await assertFails(updateDoc(at(db, `${path}/shared`), { title: 'Pris' }));
        await assertFails(deleteDoc(at(db, `${path}/shared`)));
        await assertFails(setDoc(at(db, `${path}/new`), { title: 'Pris' }));
      }
    });
  }

  for (const name of ['recipes', 'recipePhotos']) {
    it(`${name}: not listed from outside when every one is shared, nor queried by id`, async () => {
      const path = `households/${A}/${name}`;
      await assertSucceeds(updateDoc(at(alice, shared), { recipeIds: ['shared', 'secret'] }));
      for (const db of [bob, newcomer, visitor]) {
        await assertFails(list(db, path));
        await assertFails(getDocs(query(collection(db, path), where(documentId(), '==', 'shared'))));
      }
    });
  }

  it('sharing recipes opens nothing else in the household', async () => {
    await assertFails(getDoc(at(bob, `households/${A}`)));
    await assertFails(getDoc(at(bob, `households/${A}/members/alice`)));
    await assertFails(getDoc(at(bob, `households/${A}/weeks/2026-W52`)));
    await assertFails(getDoc(at(bob, `households/${A}/recipes/shared/notes/x`)));
  });
});
