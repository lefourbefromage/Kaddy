import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./admin";
import { parisDay } from "./days";

/**
 * Counts an account once in today's total (dailyVisits/{day}). The total holds no uid; the account
 * keeps only its last counted day, overwritten each time, so no history of a person is stored.
 */
export async function countVisit(uid: string) {
  const db = adminDb();
  const day = parisDay(Date.now());
  const last = db.doc(`users/${uid}/private/visits`);
  await db.runTransaction(async (tx) => {
    if ((await tx.get(last)).get("lastDay") === day) return;
    tx.set(last, { lastDay: day });
    tx.set(db.doc(`dailyVisits/${day}`), { accounts: FieldValue.increment(1) }, { merge: true });
  });
}
