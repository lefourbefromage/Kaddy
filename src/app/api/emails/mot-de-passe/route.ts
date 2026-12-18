import { adminAuth } from "@/lib/server/admin";
import { ApiError, bodyOf, respond } from "@/lib/server/api";
import { resetEmail } from "@/lib/server/emails";
import { assetsOrigin, authCode, ipOf, isEmailShape, kaddyLink, sendEmail, takeSend } from "@/lib/server/mailer";

/**
 * The forgotten-password link: `{ email }`. Answers the same whether or not the address has an
 * account (email enumeration protection): nothing is sent when it has none.
 */
export async function POST(req: Request) {
  return respond(async () => {
    const body = await bodyOf(req);
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (!isEmailShape(email)) throw new ApiError(400, "invalidEmail");

    const origin = new URL(req.url).origin;
    await takeSend(email, ipOf(req));
    let firebaseLink: string;
    try {
      firebaseLink = await adminAuth().generatePasswordResetLink(email, { url: `${origin}/auth/action`, handleCodeInApp: true });
    } catch (e) {
      const code = authCode(e);
      if (code === "auth/user-not-found" || code === "auth/email-not-found") return { ok: true };
      if (code === "auth/invalid-email") throw new ApiError(400, "invalidEmail");
      throw e;
    }
    const link = kaddyLink(firebaseLink, origin, `/connexion?email=${encodeURIComponent(email)}`);
    await sendEmail(email, resetEmail(assetsOrigin(origin), email, link), link);
  });
}
