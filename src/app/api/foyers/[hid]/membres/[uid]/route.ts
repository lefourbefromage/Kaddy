import { caller, householdsOf, respond } from "@/lib/server/api";
import { removeMember } from "@/lib/server/households";

/** Leaves the household (uid = the caller) or removes a member (the owner only). */
export async function DELETE(req: Request, { params }: RouteContext<"/api/foyers/[hid]/membres/[uid]">) {
  return respond(async () => {
    const token = await caller(req);
    const { hid, uid } = await params;
    await removeMember(token.uid, householdsOf(token), hid, uid);
  });
}
