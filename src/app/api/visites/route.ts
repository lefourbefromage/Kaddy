import { caller, householdsOf, respond } from "@/lib/server/api";
import { isTestHousehold } from "@/lib/server/testHouseholds";
import { countVisit } from "@/lib/server/visits";

/** Counts the caller among today's active accounts, once a day (docs/data-model.md, « Admin dashboard »). */
export async function POST(req: Request) {
  return respond(async () => {
    const token = await caller(req);
    if (!householdsOf(token).some(isTestHousehold)) await countVisit(token.uid);
  });
}
