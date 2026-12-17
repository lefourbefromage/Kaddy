import { Suspense } from "react";
import type { Metadata } from "next";
import { JoinHousehold } from "./JoinHousehold";

export const metadata: Metadata = { title: "Rejoindre un foyer" };

// Figma « Mobile · Foyer · Rejoindre (code) ». ?code= comes from sign-up or the invitation link.
export default function RejoindreFoyerPage() {
  return (
    <Suspense>
      <JoinHousehold />
    </Suspense>
  );
}
