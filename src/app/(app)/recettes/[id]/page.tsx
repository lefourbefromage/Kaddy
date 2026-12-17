import { Suspense } from "react";
import type { Metadata } from "next";
import { RecipePage } from "./RecipePage";

export const metadata: Metadata = { title: "Recette" };

export default function RecettePage() {
  return (
    <Suspense>
      <RecipePage />
    </Suspense>
  );
}
