import type { Metadata } from "next";
import { AdminScreen } from "./AdminScreen";

export const metadata: Metadata = { title: "Tableau de bord", robots: { index: false } };

// No Figma frame: a page for Vincent only (DESIGN.md, « Tableau de bord »).
export default function AdminPage() {
  return <AdminScreen />;
}
