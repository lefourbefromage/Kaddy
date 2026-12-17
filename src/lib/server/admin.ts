import { readFileSync } from "node:fs";
import { cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

/**
 * The Admin SDK for the route handlers (docs/data-model.md, « Route handlers »).
 * Credentials: FIREBASE_SERVICE_ACCOUNT (the service account JSON, on Vercel), else the file
 * named by GOOGLE_APPLICATION_CREDENTIALS, else ./service-account.json (local, gitignored).
 */
function credentials(): ServiceAccount {
  const json = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (json) return JSON.parse(json);
  const path = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? "./service-account.json";
  // Local only (Vercel uses the variable): kept out of the deployment's file tracing.
  return JSON.parse(readFileSync(/*turbopackIgnore: true*/ path, "utf8"));
}

function app() {
  return getApps()[0] ?? initializeApp({ credential: cert(credentials()) });
}

export const adminAuth = () => getAuth(app());
export const adminDb = () => getFirestore(app());
