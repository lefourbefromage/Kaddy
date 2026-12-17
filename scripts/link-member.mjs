// Links a personal account to an existing household (migration from the shared household
// accounts, docs/data-model.md « Migration: household password → personal accounts »).
// Usage:
//   node --env-file=.env.local scripts/link-member.mjs --email camille@exemple.fr --household froon --role owner [--dry]
// (GOOGLE_APPLICATION_CREDENTIALS defaults to ./service-account.json, never committed)
//
// Writes households/{hid}/members/{uid}, users/{uid}, the household's createdBy (owner),
// memberCount and first invitation code when it has none, and the `households` claim.
// The account must exist (created on /inscription) and belong to no other household.

import { readFile } from 'node:fs/promises';
import { randomInt } from 'node:crypto';
import { parseArgs } from 'node:util';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';

const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    household: { type: 'string' },
    role: { type: 'string', default: 'member' },
    dry: { type: 'boolean', default: false },
  },
});
const { email, household: hid, role, dry } = values;
if (!email || !hid || !['owner', 'member'].includes(role)) {
  console.error('Usage: node scripts/link-member.mjs --email <email> --household <id> [--role owner|member] [--dry]');
  process.exit(1);
}

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? './service-account.json';
initializeApp({ credential: cert(JSON.parse(await readFile(keyPath, 'utf8'))) });
const auth = getAuth();
const db = getFirestore();

// Same alphabet and length as src/lib/householdCode.ts
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const drawCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

const user = await auth.getUserByEmail(email);
const claims = user.customClaims ?? {};
const current = Array.isArray(claims.households) ? claims.households : [];
if (current.length && !current.includes(hid)) {
  console.error(`${email} already belongs to ${current.join(', ')}: one household per account for now.`);
  process.exit(1);
}
if (claims.householdId) {
  console.error(`${email} is a shared household account (householdId=${claims.householdId}), not a personal one.`);
  process.exit(1);
}

const householdRef = db.doc(`households/${hid}`);
const household = await householdRef.get();
if (!household.exists) {
  console.error(`The household "${hid}" does not exist.`);
  process.exit(1);
}

const displayName = (user.displayName ?? '').trim() || 'Membre';
const members = await householdRef.collection('members').get();
const already = members.docs.some((d) => d.id === user.uid);
const invite = household.get('invite');

console.log(`${dry ? '[dry] ' : ''}${displayName} <${email}> (${user.uid}) → ${hid} as ${role}`);
console.log(`  members: ${members.size}${already ? ' (already one of them)' : ` → ${members.size + 1}`}`);
console.log(`  invite: ${invite ? `kept (${invite.code})` : 'new code, valid 7 days'}`);
if (dry) process.exit(0);

await db.runTransaction(async (tx) => {
  const now = FieldValue.serverTimestamp();
  const update = { memberCount: already ? members.size : members.size + 1, updatedAt: now };
  if (role === 'owner' && !household.get('createdBy')) update.createdBy = user.uid;
  if (!invite) {
    const code = drawCode();
    const expiresAt = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000);
    tx.set(db.doc(`inviteCodes/${code}`), { householdId: hid, createdBy: user.uid, expiresAt });
    update.invite = { code, expiresAt };
  }
  tx.update(householdRef, update);
  tx.set(householdRef.collection('members').doc(user.uid), { displayName, role, joinedAt: now }, { merge: true });
  tx.set(
    db.doc(`users/${user.uid}`),
    { displayName, email, householdIds: [hid], activeHouseholdId: hid, createdAt: now, updatedAt: now },
    { merge: true },
  );
});
await auth.setCustomUserClaims(user.uid, { ...claims, households: [hid] });

const code = (await householdRef.get()).get('invite.code');
console.log(`Done. ${displayName} sees ${hid} at their next sign-in (or within the hour). Household code: ${code}`);
