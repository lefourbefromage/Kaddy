import { bodyOf, caller, householdsOf, respond } from "@/lib/server/api";
import { createHousehold } from "@/lib/server/households";

/** Creates a household for an account that has none: `{ name }` → the household and its first code. */
export async function POST(req: Request) {
  return respond(async () => {
    const token = await caller(req);
    const { name } = await bodyOf(req);
    return createHousehold(token.uid, householdsOf(token), name);
  });
}
