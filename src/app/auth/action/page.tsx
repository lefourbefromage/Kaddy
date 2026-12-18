import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { ActionHandler } from "./ActionHandler";

export const metadata: Metadata = { title: "Ton compte", robots: { index: false } };

/**
 * Opens the links of the account e-mails in Kaddy's design: confirm the address and new password
 * (e-mails sent by Kaddy, src/app/api/emails, whose links come here directly), undo an email change
 * (still sent by Firebase, handed over by its page thanks to handleCodeInApp).
 */
export default function AuthActionPage() {
  return (
    <Suspense fallback={<AuthFrame title="Un instant…" compact art="simplifier">{null}</AuthFrame>}>
      <ActionHandler />
    </Suspense>
  );
}
