import { createHash } from "node:crypto";
import { adminDb } from "./admin";
import { ApiError } from "./api";
import type { Email } from "./emails";

// Sending the account e-mails (docs/data-model.md, « Account e-mails »): the Admin SDK makes the
// link, Kaddy rewrites it to its own domain, limits the sends and hands the e-mail to Resend.

/**
 * The link of the e-mail, on Kaddy's domain instead of Firebase's page. The Admin SDK link is
 * https://<project>.firebaseapp.com/__/auth/action?mode=&oobCode=&apiKey=&continueUrl=…; only
 * its code is kept.
 * - signIn: the page itself (/inscription/finaliser…), with the parameters isSignInWithEmailLink reads.
 * - verifyEmail, resetPassword: /auth/action?mode=&oobCode=&next=, read by ActionHandler.
 */
export function kaddyLink(firebaseLink: string, origin: string, next: string): string {
  const from = new URL(firebaseLink).searchParams;
  const mode = from.get("mode") ?? "";
  const oobCode = from.get("oobCode") ?? "";
  if (!mode || !oobCode) throw new Error(`unexpected action link (mode ${mode || "missing"})`);
  if (mode === "signIn") {
    const url = new URL(next, origin);
    url.searchParams.set("apiKey", from.get("apiKey") ?? "");
    url.searchParams.set("oobCode", oobCode);
    url.searchParams.set("mode", "signIn");
    url.searchParams.set("lang", "fr");
    return url.toString();
  }
  const url = new URL("/auth/action", origin);
  url.searchParams.set("mode", mode);
  url.searchParams.set("oobCode", oobCode);
  url.searchParams.set("next", next);
  return url.toString();
}

/**
 * Where the e-mail pictures (public/email/*.png) are fetched from. Gmail and the others load them
 * through their own servers, which cannot reach localhost: the production site, even for an
 * e-mail sent from a local server. EMAIL_ASSETS_URL overrides it.
 */
export function assetsOrigin(origin: string): string {
  if (process.env.EMAIL_ASSETS_URL) return process.env.EMAIL_ASSETS_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return origin;
}

// ---- Limits (emailLimits/*, server only) ----

const ADDRESS_GAP_MS = 30 * 1000; // the forms already wait 60 s before « Renvoyer »
const ADDRESS_PER_HOUR = 5;
const IP_PER_HOUR = 20;
/** Resend's free plan stops at 100 e-mails a day: keep a margin for the rest of the day. */
const PER_DAY = 90;
const HOUR_MS = 60 * 60 * 1000;

const hash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 40);
const limitRef = (id: string) => adminDb().doc(`emailLimits/${id}`);

/** The caller's IP as Vercel passes it (first address of x-forwarded-for). */
export function ipOf(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
}

/**
 * Counts one send for the address and the IP, or refuses with `tooMany`: 30 s between two sends
 * to an address, 5 an hour per address, 20 an hour per IP, 90 a day in all.
 */
export async function takeSend(email: string, ip: string): Promise<void> {
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  const refs = {
    address: limitRef(`a_${hash(email.toLowerCase())}`),
    ip: limitRef(`i_${hash(ip)}`),
    day: limitRef(`d_${day}`),
  };
  await adminDb().runTransaction(async (tx) => {
    const [address, byIp, today] = await Promise.all([tx.get(refs.address), tx.get(refs.ip), tx.get(refs.day)]);
    const recent = (snap: typeof address) =>
      ((snap.get("sends") as number[] | undefined) ?? []).filter((t) => now - t < HOUR_MS);
    const addressSends = recent(address);
    const ipSends = recent(byIp);
    const dayCount = (today.get("count") as number | undefined) ?? 0;
    const last = addressSends.length ? Math.max(...addressSends) : 0;
    if (
      now - last < ADDRESS_GAP_MS ||
      addressSends.length >= ADDRESS_PER_HOUR ||
      ipSends.length >= IP_PER_HOUR ||
      dayCount >= PER_DAY
    ) {
      throw new ApiError(429, "tooMany");
    }
    tx.set(refs.address, { sends: [...addressSends, now], updatedAt: new Date(now) });
    tx.set(refs.ip, { sends: [...ipSends, now], updatedAt: new Date(now) });
    tx.set(refs.day, { count: dayCount + 1, updatedAt: new Date(now) });
  });
}

// ---- Resend ----

/**
 * Sends through Resend (RESEND_API_KEY, EMAIL_FROM, optional EMAIL_REPLY_TO). In development
 * without a key, the link is written to the server log instead, so the flow can be tried.
 */
export async function sendEmail(to: string, email: Email, link: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[emails] no RESEND_API_KEY: « ${email.subject} » to ${to}\n${link}`);
      return;
    }
    throw new Error("RESEND_API_KEY or EMAIL_FROM is missing");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      subject: email.subject,
      html: email.html,
      text: email.text,
      ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text().catch(() => "")}`);
}

/** A plausible address (Firebase checks it again when it makes the link). */
export const isEmailShape = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/** The Firebase Auth error code of an Admin SDK failure, if it is one. */
export const authCode = (e: unknown) =>
  typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : "";
