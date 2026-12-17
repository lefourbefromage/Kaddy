import type { DecodedIdToken } from "firebase-admin/auth";
import type { FoyerErrorCode } from "@/lib/foyerTypes";
import { adminAuth } from "./admin";

/** A refusal with its HTTP status; the route answers `{ error: code }`. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: FoyerErrorCode,
  ) {
    super(code);
  }
}

/** The caller, from `Authorization: Bearer <Firebase ID token>`. */
export async function caller(req: Request): Promise<DecodedIdToken> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new ApiError(401, "unauthenticated");
  try {
    return await adminAuth().verifyIdToken(token);
  } catch {
    throw new ApiError(401, "unauthenticated");
  }
}

/** The households the token gives access to: the `households` claim, or the legacy `householdId`. */
export function householdsOf(token: DecodedIdToken): string[] {
  const list = Array.isArray(token.households) ? (token.households as string[]) : [];
  const legacy = typeof token.householdId === "string" ? [token.householdId] : [];
  return [...new Set([...list, ...legacy])];
}

/** Runs a route body and turns its result or refusal into JSON (no-store: never cached). */
export async function respond(run: () => Promise<unknown>): Promise<Response> {
  const headers = { "cache-control": "no-store" };
  try {
    const body = await run();
    return Response.json(body ?? { ok: true }, { headers });
  } catch (e) {
    if (e instanceof ApiError) return Response.json({ error: e.code }, { status: e.status, headers });
    console.error("[api/foyers]", e);
    return Response.json({ error: "unknown" }, { status: 500, headers });
  }
}

/** The JSON body of a request, or {} when it has none or it is not JSON. */
export async function bodyOf(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}
