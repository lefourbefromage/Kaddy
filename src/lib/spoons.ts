// Spoon measures in ml or g (PRODUCT.md, « Units »): 1 càs = 15 ml, 1 càc = 5 ml.
// What is poured reads in ml; what is weighed (powders, pastes, grains) in g, from the usual weight of a level spoon.
import { fold } from "./normalize";
import { showQty, type Unit } from "./recipes";

/** Poured, whatever comes after: « lait d'amande », « vinaigre de riz », « sauce au poivre ». */
const LIQUID = /^(eau|lait|huile|vinaigre|vinaigrette|sauce|jus|bouillon|sirop|extrait|arome|vin|creme (liquide|fleurette|fraiche liquide|de soja|d.avoine))\b/;
const POWDER = /\b(poudre|moulue?s?)\b/;

/** Grams in one level càs (15 ml), first match wins; a name found nowhere stays in ml, always true. */
const GRAMS_PER_CAS: [RegExp, number][] = [
  [/\blevure maltee\b/, 5],
  [/\b(poudre d.amandes?|amandes? en poudre|noisettes? en poudre)\b/, 6],
  [/\bcacao\b/, 6],
  [/\bcafe (moulu|soluble)\b/, 5],
  [/\bcacahuetes?\b/, 16],
  [/\b(beurre|margarine|ghee|saindoux)\b/, 14],
  [/\bmayonnaise\b/, 14],
  [/\b(moutarde|pesto|harissa|tahini?|houmous|pate de curry|wasabi)\b/, 15],
  [/\b(ketchup|miso|concentre de tomates?)\b/, 16],
  [/\bmiel\b/, 21],
  [/\b(confiture|gelee|marmelade)\b/, 20],
  [/\b(pate a tartiner|creme de marrons?)\b/, 18],
  [/\b(creme fraiche|creme epaisse|yaourts?|fromage blanc|skyr|mascarpone|ricotta|fromage frais)\b/, 15],
  [/\bsucre glace\b/, 9],
  [/\b(sucre|cassonade|vergeoise)\b/, 12],
  [/\bbicarbonate\b/, 14],
  [/\blevure\b/, 11],
  [/\bfarine\b/, 9],
  [/\b(fecule|maizena)\b/, 8],
  [/\b(chapelure|panko)\b/, 7],
  [/\bcoco rapee?\b/, 5],
  [/\bflocons?\b/, 6],
  [/\bsel\b/, 18],
  [POWDER, 7],
  [/\bgraines?\b|\bsesame\b|\bpignons?\b|\bcapres?\b|\braisins? secs?\b/, 9],
  [/\b(cumin|curcuma|curry|paprika|cannelle|muscade|poivre|piment|garam masala|ras el.hanout|quatre.epices|epices?)\b/, 7],
  [/\b(origan|thym|herbes?|romarin|basilic|persil|coriandre|ciboulette|menthe|aneth|estragon)\b/, 3],
  [/\b(parmesan|gruyere|emmental|comte|pecorino|fromage rape)\b/, 6],
  [/\b(gingembre|ail)\b/, 8],
  [/\b(oignons?|echalotes?)\b/, 10],
  [/\bpepites?\b/, 11],
  [/\b(riz|semoule|quinoa|boulgour|lentilles?)\b/, 12],
  [/\b(amandes?|noix|noisettes?|pistaches?)\b/, 8],
];

/** To the half under 10, to the unit above. */
const round = (n: number) => (n < 10 ? Math.max(0.5, Math.round(n * 2) / 2) : Math.round(n));

const gramsPerCas = (name: string) => {
  const n = fold(name).replace(/œ/g, "oe").trim();
  return LIQUID.test(n) && !POWDER.test(n) ? undefined : GRAMS_PER_CAS.find(([re]) => re.test(n))?.[1];
};

export const isSpoon = (unit: Unit | null): unit is "càs" | "càc" => unit === "càs" || unit === "càc";

/** Units a spoon can be added up in. */
export const MEASURES = ["g", "ml", "cl"] as const satisfies readonly Unit[];
export type Measure = (typeof MEASURES)[number];

/** Which of a product's measured units its spoons join: g first for what is weighed, ml then cl for what is poured. */
export const measureFor = (name: string, units: ReadonlySet<Unit | null>): Measure | undefined =>
  (gramsPerCas(name) ? MEASURES : (["ml", "cl", "g"] as const)).find((u) => units.has(u));

/** What one spoon is worth in `to`, not rounded. A product with no known weight counts 1 g per ml. */
export function spoonWorth(name: string, spoon: "càs" | "càc", to: Measure) {
  const ml = spoon === "càs" ? 15 : 5;
  if (to === "g") return (ml * (gramsPerCas(name) ?? 15)) / 15;
  return to === "cl" ? ml / 10 : ml;
}

/** « 30 ml » for 2 càs of olive oil, « 12 g » for 1 càs of sugar; null for any other unit. */
export function spoonEquivalent(name: string, qty: number | null, unit: Unit | null): string | null {
  if (qty == null || !isSpoon(unit)) return null;
  const to = gramsPerCas(name) ? "g" : "ml";
  return showQty(round(qty * spoonWorth(name, unit, to)), to);
}

/** showQty with the equivalent of a spoon measure: « 2 càs · 30 ml ». */
export const showQtyOf = (name: string, qty: number | null, unit: Unit | null) =>
  [showQty(qty, unit), spoonEquivalent(name, qty, unit)].filter(Boolean).join(" · ");
