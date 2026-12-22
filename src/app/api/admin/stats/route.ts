import { connection } from "next/server";
import { ApiError, caller, respond } from "@/lib/server/api";
import { adminStats } from "@/lib/server/stats";

/** The admin dashboard's numbers. Only for an account with the `admin` claim (scripts/set-admin.mjs). */
export async function GET(req: Request) {
  await connection(); // per request: the build must not try to prerender it
  return respond(async () => {
    const token = await caller(req);
    if (token.admin !== true) throw new ApiError(403, "notAdmin");
    return adminStats();
  });
}
