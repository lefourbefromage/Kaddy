import { bodyOf, caller, householdsOf, respond } from "@/lib/server/api";
import { createHousehold } from "@/lib/server/households";

/**
 * Creates a household for an account that has none: `{ name, shareRecipes? }` → the household and
 * its first code. `shareRecipes` turns on « Partager des recettes avec les autres foyers ».
 */
export async function POST(req: Request) {
  return respond(async () => {
    const token = await caller(req);
    const { name, shareRecipes } = await bodyOf(req);
    return createHousehold(token.uid, householdsOf(token), name, shareRecipes === true);
  });
}
