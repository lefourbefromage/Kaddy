import { caller, respond } from "@/lib/server/api";
import { previewCode } from "@/lib/server/households";

/** « Foyer trouvé »: the household a code opens (name, members' first names). A wrong code counts as an attempt. */
export async function GET(req: Request, { params }: RouteContext<"/api/foyers/code/[code]">) {
  return respond(async () => {
    const token = await caller(req);
    const { code } = await params;
    return previewCode(token.uid, code);
  });
}
