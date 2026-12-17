import { bodyOf, caller, householdsOf, respond } from "@/lib/server/api";
import { joinHousehold } from "@/lib/server/households";

/** Joins the household of a code: `{ code }`. */
export async function POST(req: Request) {
  return respond(async () => {
    const token = await caller(req);
    const { code } = await bodyOf(req);
    return joinHousehold(token.uid, householdsOf(token), code);
  });
}
