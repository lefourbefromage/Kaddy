import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";

/* ---------- Which device, which browser ---------- */

/** Kaddy was opened from its home screen icon. (Not « is installed »: iOS never tells a browser.) */
export function openedFromHomeScreen() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
}

export function isIos() {
  const { userAgent, maxTouchPoints } = window.navigator;
  // iPadOS presents itself as a Mac: tell it apart by its touch screen.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export type IosBrowser = "chrome" | "safari" | "other";

/** The menus differ from one browser to the next; an unknown one (or an in-app one) gets the general steps. */
export function iosBrowser(userAgent = window.navigator.userAgent): IosBrowser {
  if (/CriOS\//.test(userAgent)) return "chrome";
  if (/FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|Ddg\/|YaBrowser|FBAN|FBAV|Instagram/.test(userAgent)) return "other";
  return /Version\/.*Safari\//.test(userAgent) ? "safari" : "other";
}

/* ---------- The « Retrouve Kaddy simplement ! » sheet, shown once per account ---------- */

const seenKey = (uid: string) => `kaddy.install.seen.${uid}`;
const firstDayKey = (uid: string) => `kaddy.install.firstDay.${uid}`;

// Storage may be unavailable (private browsing): the account document then decides alone.
function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

/** Seen on this device, or on another one by the same account. Offline and unsure: counts as seen. */
export async function installSheetSeen(uid: string): Promise<boolean> {
  if (read(seenKey(uid))) return true;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    if (!snap.data()?.installHintSeenAt) return false;
    write(seenKey(uid), "1");
    return true;
  } catch {
    return true;
  }
}

/** Kept on the account too: Safari may erase a site's storage after a week without a visit. */
export function markInstallSheetSeen(uid: string) {
  if (read(seenKey(uid))) return;
  write(seenKey(uid), "1");
  setDoc(doc(db, "users", uid), { installHintSeenAt: serverTimestamp() }, { merge: true }).catch((e) =>
    console.error("markInstallSheetSeen", e),
  );
}

/** True from the second day Kaddy is opened on this device. */
export function isReturningVisit(uid: string, today: string) {
  const first = read(firstDayKey(uid));
  if (!first) write(firstDayKey(uid), today);
  return !!first && first !== today;
}

/* A meal was just added: the moment Kaddy has proved useful. */
let mealAdded = false;
const listeners = new Set<() => void>();
export function noteMealAdded() {
  if (mealAdded) return;
  mealAdded = true;
  listeners.forEach((l) => l());
}
export function subscribeMealAdded(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
export const wasMealAdded = () => mealAdded;
