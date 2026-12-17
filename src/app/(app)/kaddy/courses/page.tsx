import type { Metadata } from "next";
import { ShoppingScreen } from "./ShoppingScreen";

export const metadata: Metadata = { title: "En courses" };

export default function CoursesPage() {
  return <ShoppingScreen />;
}
