// Choose a new password for an existing household (when it is forgotten).
// The household's email is technical (<id>@foyers.kaddy.app, no mailbox), so Firebase's
// « reset password » email cannot work: the password is set here with the Admin SDK.
// The password is typed at a hidden prompt, so it stays out of the shell history.
// PowerShell:
//   $env:GOOGLE_APPLICATION_CREDENTIALS="C:/code/kaddy/service-account.json"; node scripts/set-household-password.mjs froon
// Add --check to only confirm the household account exists, without changing anything.

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const args = process.argv.slice(2);
const check = args.includes('--check');
const householdId = args.find((a) => !a.startsWith('--'));
if (!householdId) {
  console.error('Usage: node scripts/set-household-password.mjs <household-id> [--check]');
  process.exit(1);
}

initializeApp({ credential: applicationDefault() });
const auth = getAuth();
const email = `${householdId}@foyers.kaddy.app`;

let user;
try {
  user = await auth.getUserByEmail(email);
} catch {
  console.error(`No household account for "${householdId}" (${email}).`);
  process.exit(1);
}
console.log(`Household account found: ${user.displayName ?? householdId}.`);
if (check) process.exit(0);

/** Reads one line from the terminal without echoing it. */
function askHidden(question) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(question);
    let value = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (ch) => {
      if (ch === '\r' || ch === '\n') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off('data', onData);
        process.stdout.write('\n');
        resolve(value);
      } else if (ch === '\u0003') {
        process.stdout.write('\n');
        process.exit(130);
      } else if (ch === '\u007f' || ch === '\b') {
        value = value.slice(0, -1);
      } else {
        value += ch;
      }
    };
    stdin.on('data', onData);
  });
}

if (!process.stdin.isTTY) {
  console.error('Run this in a terminal: the password is typed at a hidden prompt.');
  process.exit(1);
}
const password = await askHidden('New household password (8 characters or more): ');
if (password.length < 8) {
  console.error('The password must be at least 8 characters long. Nothing changed.');
  process.exit(1);
}
const again = await askHidden('Type it again: ');
if (again !== password) {
  console.error('The two passwords differ. Nothing changed.');
  process.exit(1);
}

await auth.updateUser(user.uid, { password });
console.log(`Password changed for ${user.displayName ?? householdId}. Sign in with the household name and this password.`);
