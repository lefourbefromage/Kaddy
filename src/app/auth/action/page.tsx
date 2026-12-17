import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { ActionHandler } from "./ActionHandler";

export const metadata: Metadata = { title: "Ton compte", robots: { index: false } };

/**
 * Opens the links of the emails sent by Firebase Auth (confirm the address, new password,
 * undo an email change), in Kaddy's design instead of Firebase's page. Needs the action URL
 * of the email templates set to https://<domain>/auth/action in the Firebase console.
 */
export default function AuthActionPage() {
  return (
    <Suspense fallback={<AuthFrame title="Un instant…" compact art="simplifier">{null}</AuthFrame>}>
      <ActionHandler />
    </Suspense>
  );
}
