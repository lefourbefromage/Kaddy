import { caller, householdsOf, respond } from "@/lib/server/api";
import { renewCode } from "@/lib/server/households";

/** A new invitation code (any member); the old one stops working. */
export async function POST(req: Request, { params }: RouteContext<"/api/foyers/[hid]/code">) {
  return respond(async () => {
    const token = await caller(req);
    const { hid } = await params;
    return renewCode(token.uid, householdsOf(token), hid);
  });
}
