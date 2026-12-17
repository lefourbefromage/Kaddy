import { Suspense } from "react";
import type { Metadata } from "next";
import { NewRecipePage } from "@/components/recipes/RecipeEditorPage";

export const metadata: Metadata = { title: "Nouvelle recette" };

export default function NouvelleRecettePage() {
  return (
    <Suspense>
      <NewRecipePage />
    </Suspense>
  );
}
