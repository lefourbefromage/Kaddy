import { Suspense } from "react";
import type { Metadata } from "next";
import { InviteRedirect } from "./InviteRedirect";

export const metadata: Metadata = { title: "Invitation", robots: { index: false } };

// The invitation link /rejoindre?code=… (PRODUCT.md, « The household code »).
export default function RejoindrePage() {
  return (
    <Suspense>
      <InviteRedirect />
    </Suspense>
  );
}
