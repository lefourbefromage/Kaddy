import type { Metadata } from "next";
import { CreateHousehold } from "./CreateHousehold";

export const metadata: Metadata = { title: "Créer ton foyer" };

// Figma « Mobile · Foyer · Créer un foyer » then « Foyer créé (code) » / « Desktop · Foyer créé ».
export default function CreerFoyerPage() {
  return <CreateHousehold />;
}
