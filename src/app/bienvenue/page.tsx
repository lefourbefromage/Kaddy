import type { Metadata } from "next";
import { Welcome } from "./Welcome";

export const metadata: Metadata = { title: "Bienvenue" };

// Figma « Mobile · Foyer · Bienvenue (choisir) »: an account in no household yet.
export default function BienvenuePage() {
  return <Welcome />;
}
