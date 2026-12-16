import type { Metadata } from "next";
import { RecipePage } from "./RecipePage";

export const metadata: Metadata = { title: "Recette" };

export default function RecettePage() {
  return <RecipePage />;
}
