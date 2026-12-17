import { Suspense } from "react";
import type { Metadata } from "next";
import { EditRecipePage } from "@/components/recipes/RecipeEditorPage";

export const metadata: Metadata = { title: "Modifier la recette" };

export default function ModifierRecettePage() {
  return (
    <Suspense>
      <EditRecipePage />
    </Suspense>
  );
}
