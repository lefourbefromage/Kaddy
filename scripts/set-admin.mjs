// Gives (or takes back) access to the admin dashboard (/admin): the `admin` claim of an account.
// Usage: node scripts/set-admin.mjs <email> [--remove]
// (reads ./service-account.json, or the key named by GOOGLE_APPLICATION_CREDENTIALS)
// The other claims (households) are kept. Opening /admin picks the new claim up at once.

import { readFile } from 'node:fs/promises';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const args = process.argv.slice(2);
const remove = args.includes('--remove');
const email = args.find((a) => !a.startsWith('--'));
if (!email) {
  console.error('Usage : node scripts/set-admin.mjs <email> [--remove]');
  process.exit(1);
}

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? './service-account.json';
initializeApp({ credential: cert(JSON.parse(await readFile(keyPath, 'utf8'))) });
const auth = getAuth();

const user = await auth.getUserByEmail(email).catch(() => null);
if (!user) {
  console.error(`Aucun compte Kaddy pour ${email}.`);
  process.exit(1);
}
const claims = { ...user.customClaims };
if (remove) delete claims.admin;
else claims.admin = true;
await auth.setCustomUserClaims(user.uid, claims);
console.log(remove ? `${email} n'est plus admin (effectif sous 1 h).` : `${email} est admin : ouvre /admin.`);
