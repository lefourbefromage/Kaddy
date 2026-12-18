import {
  applyActionCode,
  browserLocalPersistence,
  browserSessionPersistence,
  checkActionCode,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  deleteUser,
  getAdditionalUserInfo,
  isSignInWithEmailLink,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signOut,
  updatePassword,
  updateProfile,
  verifyPasswordResetCode,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { clearIndexedDbPersistence, terminate } from "firebase/firestore";
import { auth, db } from "./firebase";

// Personal email/password accounts (PRODUCT.md, « Accounts and households »; docs/data-model.md).

/** 10 characters minimum, checked here: Firebase alone only asks for 6. */
export const PASSWORD_MIN = 10;

export type AuthError =
  | "bad" // wrong email or password (one message for both: email enumeration protection)
  | "emailInUse"
  | "invalidEmail"
  | "weakPassword"
  | "expired" // an email link that is expired, already used or malformed
  | "recentLogin" // setting a password needs a sign-in less than ~5 minutes old
  | "tooMany"
  | "network"
  | "unknown";

function errorKind(e: unknown): AuthError {
  const code = e instanceof FirebaseError ? e.code : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/user-disabled":
      return "bad";
    case "auth/email-already-in-use":
      return "emailInUse";
    case "auth/invalid-email":
    case "auth/missing-email":
      return "invalidEmail";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "weakPassword";
    case "auth/expired-action-code":
    case "auth/invalid-action-code":
      return "expired";
    case "auth/requires-recent-login":
      return "recentLogin";
    case "auth/too-many-requests":
      return "tooMany";
    case "auth/network-request-failed":
      return "network";
    default:
      return "unknown";
  }
}

/**
 * The account e-mails are sent by Kaddy (src/app/api/emails, Resend), in its own design: Firebase's
 * templates cannot be redesigned. Their links open Kaddy directly (/auth/action, /inscription/finaliser).
 * `token`: the signed-in account's ID token, for the routes that need one.
 */
async function sendAccountEmail(path: string, body: object, token?: string): Promise<AuthError | null> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (res.ok) return null;
    const { error } = await res.json().catch(() => ({ error: "unknown" }));
    return error === "tooMany" || error === "invalidEmail" ? error : "unknown";
  } catch {
    return navigator.onLine ? "unknown" : "network";
  }
}

/** Signs in. Resolves to null on success, or the error kind. */
export async function signIn(email: string, password: string, remember: boolean): Promise<AuthError | null> {
  try {
    // "Rester connecté": survives closing the browser, otherwise this tab only.
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    await signInWithEmailAndPassword(auth, email.trim(), password);
    return null;
  } catch (e) {
    const kind = errorKind(e);
    return kind === "invalidEmail" ? "bad" : kind;
  }
}

// ---- Sign-up by email link: code foyer + email first, first name and password after the link ----

const SIGNUP_EMAIL_KEY = "kaddy.inscription.email";

/**
 * Sends the sign-up link. `next` is the Kaddy page the link opens (/inscription/finaliser?…).
 * The address is kept on this device so the link opens without typing it again.
 */
export async function sendSignUpLink(email: string, next: string): Promise<AuthError | null> {
  const error = await sendAccountEmail("/api/emails/inscription", { email: email.trim(), next });
  if (!error) window.localStorage.setItem(SIGNUP_EMAIL_KEY, email.trim());
  return error;
}

/** Whether the current page was opened from a sign-up link. */
export const isSignUpLink = () => isSignInWithEmailLink(auth, window.location.href);

/** The address the link was sent to from this device, if it was. */
export const rememberedSignUpEmail = () => window.localStorage.getItem(SIGNUP_EMAIL_KEY) ?? "";

/**
 * Signs in with the link (creates the account the first time). `isNew` says whether the account
 * still needs its first name and password; an existing account that has them just signs in.
 */
export async function openSignUpLink(email: string): Promise<{ isNew: boolean } | { error: AuthError }> {
  try {
    await setPersistence(auth, browserLocalPersistence);
    const credential = await signInWithEmailLink(auth, email.trim(), window.location.href);
    window.localStorage.removeItem(SIGNUP_EMAIL_KEY);
    const isNew = Boolean(getAdditionalUserInfo(credential)?.isNewUser) || !credential.user.displayName;
    return { isNew };
  } catch (e) {
    const kind = errorKind(e);
    return { error: kind === "bad" ? "expired" : kind };
  }
}

/** Gives the account opened by the link its first name and password (signing in later uses them). */
export async function finishAccount(firstName: string, password: string): Promise<AuthError | null> {
  const user = auth.currentUser;
  if (!user) return "expired";
  if (password.length < PASSWORD_MIN) return "weakPassword";
  try {
    await updatePassword(user, password);
    await updateProfile(user, { displayName: firstName.trim() });
    return null;
  } catch (e) {
    console.error("finishAccount", e);
    return errorKind(e);
  }
}

/** Creates the account, stores the first name and sends the verification link (not awaited for the result). */
export async function signUp(firstName: string, email: string, password: string): Promise<AuthError | null> {
  if (password.length < PASSWORD_MIN) return "weakPassword";
  try {
    await setPersistence(auth, browserLocalPersistence);
    const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(user, { displayName: firstName.trim() });
    // The account works without it: a failed send is offered again on /verifier-email.
    user
      .getIdToken()
      .then((token) => sendAccountEmail("/api/emails/verification", {}, token))
      .then((error) => error && console.error("verification e-mail", error));
    return null;
  } catch (e) {
    return errorKind(e);
  }
}

/** Sends the verification link again to the signed-in account. */
export async function resendVerification(): Promise<AuthError | null> {
  const user = auth.currentUser;
  if (!user) return "unknown";
  try {
    return await sendAccountEmail("/api/emails/verification", {}, await user.getIdToken());
  } catch (e) {
    return errorKind(e);
  }
}

/**
 * Deletes the account that was just created (wrong address typed at sign-up). Firebase only
 * allows it right after signing in, which is the case on /verifier-email.
 */
export async function discardNewAccount(): Promise<AuthError | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    await deleteUser(user);
    return null;
  } catch (e) {
    return errorKind(e);
  }
}

/**
 * Sends the reset link. Resolves to null whether or not an account exists for this address
 * (the route answers the same either way: email enumeration protection).
 */
export const sendResetLink = (email: string) => sendAccountEmail("/api/emails/mot-de-passe", { email: email.trim() });

// ---- Links of the emails, opened on /auth/action ----

/** Confirms the email address. */
export async function confirmEmail(oobCode: string): Promise<AuthError | null> {
  try {
    await applyActionCode(auth, oobCode);
    // The open session still has emailVerified = false until its user is reloaded.
    await auth.currentUser?.reload().catch(() => {});
    return null;
  } catch (e) {
    // Already used (twice opened, or used on Firebase's page): fine if the address is now verified.
    await auth.currentUser?.reload().catch(() => {});
    if (auth.currentUser?.emailVerified) return null;
    return errorKind(e);
  }
}

/** Checks a reset link: resolves to the account's email, or the error kind. */
export async function checkResetLink(oobCode: string): Promise<{ email: string } | { error: AuthError }> {
  try {
    return { email: await verifyPasswordResetCode(auth, oobCode) };
  } catch (e) {
    return { error: errorKind(e) };
  }
}

export async function setNewPassword(oobCode: string, password: string): Promise<AuthError | null> {
  if (password.length < PASSWORD_MIN) return "weakPassword";
  try {
    await confirmPasswordReset(auth, oobCode, password);
    return null;
  } catch (e) {
    return errorKind(e);
  }
}

/** Undoes an email change (the link sent to the former address). Resolves to the restored address. */
export async function restoreEmail(oobCode: string): Promise<{ email: string } | { error: AuthError }> {
  try {
    const info = await checkActionCode(auth, oobCode);
    await applyActionCode(auth, oobCode);
    return { email: info.data.email ?? "" };
  } catch (e) {
    return { error: errorKind(e) };
  }
}

/** Signs out and leaves nothing of the household on this device, the offline copy included. */
export async function signOutAccount() {
  await signOut(auth);
  await terminate(db);
  // Refused while another tab still has the database open: that tab keeps its copy.
  await clearIndexedDbPersistence(db).catch(() => {});
  // A terminated Firestore cannot be reopened: a fresh page, which sends to /connexion.
  window.location.reload();
}
