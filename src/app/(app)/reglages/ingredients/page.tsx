import type { Metadata } from "next";
import { IngredientsScreen } from "./IngredientsScreen";

export const metadata: Metadata = { title: "Ingrédients" };

export default function IngredientsPage() {
  return <IngredientsScreen />;
}
