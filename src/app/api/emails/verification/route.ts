import { adminAuth } from "@/lib/server/admin";
import { ApiError, caller, respond } from "@/lib/server/api";
import { verificationEmail } from "@/lib/server/emails";
import { assetsOrigin, ipOf, kaddyLink, sendEmail, takeSend } from "@/lib/server/mailer";

/** Sends the verification link to the signed-in account (nothing when its address is already verified). */
export async function POST(req: Request) {
  return respond(async () => {
    const token = await caller(req);
    const user = await adminAuth().getUser(token.uid);
    if (!user.email) throw new ApiError(400, "invalidEmail");
    if (user.emailVerified) return { ok: true };

    const origin = new URL(req.url).origin;
    await takeSend(user.email, ipOf(req));
    const firebaseLink = await adminAuth().generateEmailVerificationLink(user.email, {
      url: `${origin}/auth/action`,
      handleCodeInApp: true,
    });
    const link = kaddyLink(firebaseLink, origin, "/");
    await sendEmail(user.email, verificationEmail(assetsOrigin(origin), user.email, link), link);
  });
}
