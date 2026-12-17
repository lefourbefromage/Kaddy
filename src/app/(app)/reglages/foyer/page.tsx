import type { Metadata } from "next";
import { HouseholdSettings } from "./HouseholdSettings";

export const metadata: Metadata = { title: "Mon foyer" };

// Figma « Mobile · Réglages · Mon foyer ».
export default function MonFoyerPage() {
  return <HouseholdSettings />;
}
