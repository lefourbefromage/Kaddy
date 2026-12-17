import type { Metadata } from "next";
import { PlacardScreen } from "./PlacardScreen";

export const metadata: Metadata = { title: "Mon placard" };

export default function PlacardPage() {
  return <PlacardScreen />;
}
