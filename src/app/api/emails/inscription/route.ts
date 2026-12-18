import { adminAuth } from "@/lib/server/admin";
import { ApiError, bodyOf, respond } from "@/lib/server/api";
import { signUpEmail } from "@/lib/server/emails";
import { assetsOrigin, authCode, ipOf, isEmailShape, kaddyLink, sendEmail, takeSend } from "@/lib/server/mailer";
import { formatCode, isCodeShape, normalizeCode } from "@/lib/householdCode";

const FINISH = "/inscription/finaliser";

/**
 * The sign-up link: `{ email, next }` → an e-mail whose link signs the account in and opens
 * /inscription/finaliser (with ?code= when a household code was typed). No account needed.
 */
export async function POST(req: Request) {
  return respond(async () => {
    const body = await bodyOf(req);
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (!isEmailShape(email)) throw new ApiError(400, "invalidEmail");

    // Only /inscription/finaliser, and only its household code, whatever the body says.
    const origin = new URL(req.url).origin;
    const asked = new URL(typeof body.next === "string" ? body.next : FINISH, origin);
    const code = normalizeCode(asked.searchParams.get("code") ?? "");
    const next = isCodeShape(code) ? `${FINISH}?code=${code}` : FINISH;

    await takeSend(email, ipOf(req));
    let firebaseLink: string;
    try {
      firebaseLink = await adminAuth().generateSignInWithEmailLink(email, { url: `${origin}${next}`, handleCodeInApp: true });
    } catch (e) {
      if (authCode(e) === "auth/invalid-email") throw new ApiError(400, "invalidEmail");
      throw e;
    }
    const link = kaddyLink(firebaseLink, origin, next);
    await sendEmail(email, signUpEmail(assetsOrigin(origin), email, link, isCodeShape(code) ? formatCode(code) : null), link);
  });
}
