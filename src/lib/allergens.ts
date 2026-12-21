import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { keyOf } from "./normalize";

// « Allergies et intolérances » (Réglages › Mon foyer, PRODUCT.md): Kaddy filters nothing, it warns
// « Attention, Carbonara contient des œufs ». The 14 allergens of EU regulation 1169/2011 plus lactose,
// found from the ingredient names; a household can add its own words (« champignons »).

type Known = {
  id: string;
  label: string;
  /** « du », « des », « de la »: « contient du gluten » */
  article: string;
  noun: string;
  /** words or phrases found in an ingredient name (singular, any accent) */
  words: string[];
  /** an ingredient name holding one of these is not counted (« lait de coco », « sans gluten ») */
  not?: string[];
  /** same, on the name as written: « pâté » and « pâtes » have the same words once accents are gone */
  notWritten?: RegExp;
};

const MILK = [
  "lait", "crème", "chantilly", "béchamel", "beurre", "ghee", "babeurre", "fromage", "yaourt", "yogourt", "skyr",
  "kéfir", "faisselle", "petit suisse", "parmesan", "grana padano", "pecorino", "mozzarella", "burrata", "ricotta",
  "mascarpone", "emmental", "gruyère", "comté", "beaufort", "abondance", "tomme", "morbier", "raclette", "reblochon",
  "camembert", "brie", "coulommiers", "munster", "maroilles", "roquefort", "gorgonzola", "fourme", "bleu d'auvergne",
  "feta", "chèvre", "halloumi", "cheddar", "boursin", "saint moret", "cancoillotte", "mont d'or", "ossau iraty", "glace",
];
const NOT_MILK = [
  "lait de coco", "lait d'amande", "lait de soja", "lait d'avoine", "lait de riz", "crème de coco", "crème de soja",
  "crème d'avoine", "crème de riz", "crème de marron", "crème de cassis", "crème de balsamique", "beurre de cacahuète",
  "beurre d'arachide", "beurre de cacao", "beurre de karité", "végétal", "végétale", "vegan",
];

export const ALLERGENS: Known[] = [
  {
    id: "gluten", label: "Gluten", article: "du", noun: "gluten",
    words: [
      "farine", "blé", "pâte", "spaghetti", "penne", "tagliatelle", "fusilli", "linguine", "macaroni", "coquillette",
      "lasagne", "gnocchi", "ravioli", "mafaldine", "rigatoni", "farfalle", "orecchiette", "conchiglie",
      "pappardelle", "orzo", "bucatini", "gemelli", "ditalini", "torsade", "cheveux d'ange", "pasta", "tortellini", "cannelloni", "nouille", "udon", "ramen", "vermicelle", "pain",
      "baguette", "brioche", "chapelure", "panure", "pané", "croûton", "semoule", "couscous", "boulgour", "seitan",
      "orge", "seigle", "épeautre", "avoine", "biscuit", "spéculoos", "cracker", "tortilla", "wrap", "pita", "naan",
      "crêpe", "pizza", "gâteau", "cookie", "sauce soja", "bière", "malt",
    ],
    not: [
      "sans gluten", "farine de riz", "farine de maïs", "farine de sarrasin", "farine de pois chiche", "farine de coco",
      "farine d'amande", "vermicelle de riz", "nouille de riz", "pâte de curry", "pâte à tartiner", "pâte de miso",
      "pâte d'amande", "pâte de fruit", "tortilla de maïs", "galette de sarrasin",
    ],
    notWritten: /pâtés?(?!\p{L})/iu,
  },
  { id: "lait", label: "Lait", article: "du", noun: "lait", words: MILK, not: NOT_MILK },
  { id: "lactose", label: "Lactose", article: "du", noun: "lactose", words: MILK, not: [...NOT_MILK, "sans lactose"] },
  {
    id: "oeufs", label: "Œufs", article: "des", noun: "œufs",
    words: ["œuf", "mayonnaise", "mayo", "aïoli", "meringue", "brioche", "pâte fraîche", "tagliatelle fraîche"],
  },
  {
    id: "arachides", label: "Arachides", article: "des", noun: "arachides",
    words: ["arachide", "cacahuète", "cacahouète", "satay"],
  },
  {
    id: "fruits-a-coque", label: "Fruits à coque", article: "des", noun: "fruits à coque",
    words: [
      "amande", "noisette", "noix", "cajou", "pécan", "pistache", "macadamia", "praliné", "pralin", "nutella",
      "pâte à tartiner", "frangipane", "massepain",
    ],
    not: ["noix de coco", "noix de muscade", "noix de saint jacques", "noix de veau"],
  },
  {
    id: "poisson", label: "Poisson", article: "du", noun: "poisson",
    words: [
      "poisson", "saumon", "thon", "cabillaud", "colin", "merlu", "lieu", "sardine", "maquereau", "truite", "anchois",
      "bar", "dorade", "daurade", "sole", "églefin", "haddock", "hareng", "merlan", "lotte", "flétan", "tilapia",
      "panga", "espadon", "rouget", "bonite", "surimi", "tarama", "nuoc mam", "caviar", "œufs de lump",
    ],
  },
  {
    id: "crustaces", label: "Crustacés", article: "des", noun: "crustacés",
    words: ["crevette", "gambas", "langoustine", "langouste", "homard", "crabe", "écrevisse", "tourteau", "bisque"],
  },
  {
    id: "mollusques", label: "Mollusques", article: "des", noun: "mollusques",
    words: [
      "moule", "huître", "calamar", "calmar", "encornet", "seiche", "poulpe", "saint jacques", "pétoncle", "escargot",
      "palourde", "coque", "bulot", "bigorneau",
    ],
  },
  {
    id: "soja", label: "Soja", article: "du", noun: "soja",
    words: ["soja", "tofu", "edamame", "miso", "tempeh", "tamari"],
    not: ["germe de soja", "pousse de soja"],
  },
  {
    id: "sesame", label: "Sésame", article: "du", noun: "sésame",
    words: ["sésame", "tahin", "tahini", "houmous", "hoummos", "gomasio"],
  },
  { id: "celeri", label: "Céleri", article: "du", noun: "céleri", words: ["céleri"] },
  { id: "moutarde", label: "Moutarde", article: "de la", noun: "moutarde", words: ["moutarde"] },
  {
    id: "sulfites", label: "Sulfites", article: "des", noun: "sulfites",
    words: [
      "vin", "porto", "madère", "xérès", "marsala", "cidre", "champagne", "vinaigre", "abricot sec", "raisin sec",
      "fruit sec",
    ],
  },
  { id: "lupin", label: "Lupin", article: "du", noun: "lupin", words: ["lupin"] },
];

const BY_ID = new Map(ALLERGENS.map((a) => [a.id, a]));

/** « Œufs de caille » → "-oeuf-de-caille-": singular words, no accents, œ spelt oe, between dashes. */
const words = (s: string) => `-${keyOf(s.replace(/œ/g, "oe").replace(/Œ/g, "Oe").replace(/æ/g, "ae"))}-`;
const has = (name: string, phrase: string) => name.includes(words(phrase));

type Matcher = { id: string; article: string; noun: string; words: string[]; not: string[]; notWritten?: RegExp };

const MATCHERS = new Map<string, Matcher>(
  ALLERGENS.map((a) => [a.id, { id: a.id, article: a.article, noun: a.noun, words: a.words, not: a.not ?? [], notWritten: a.notWritten }]),
);

/** The household's choice, as stored on households/{hid} (docs/data-model.md). */
export type AllergenPrefs = { allergens?: string[]; customAllergens?: string[] };

/** One allergen found in a dish: « des œufs » and the ingredients holding them. */
export type AllergenHit = { id: string; article: string; noun: string; ingredients: string[] };

const customMatcher = (text: string): Matcher => {
  const t = text.trim();
  return { id: `autre:${keyOf(t)}`, article: /[sx]$/i.test(t) ? "des" : "", noun: t.toLocaleLowerCase("fr"), words: [t], not: [] };
};

function matchersOf(prefs: AllergenPrefs | null | undefined): Matcher[] {
  if (!prefs) return [];
  const known = ALLERGENS.filter((a) => prefs.allergens?.includes(a.id)).map((a) => MATCHERS.get(a.id)!);
  const custom = (prefs.customAllergens ?? []).filter((t) => t.trim()).map(customMatcher);
  return [...known, ...custom];
}

/** The chosen allergens found in these ingredient names, in the order of the settings. */
export function allergensIn(names: string[], prefs: AllergenPrefs | null | undefined): AllergenHit[] {
  const matchers = matchersOf(prefs);
  if (!matchers.length || !names.length) return [];
  const normalised = names.map((n) => ({ name: n, w: words(n) }));
  const hits: AllergenHit[] = [];
  for (const m of matchers) {
    const found = normalised
      .filter(({ name, w }) => m.words.some((p) => has(w, p)) && !m.not.some((p) => has(w, p)) && !m.notWritten?.test(name))
      .map(({ name }) => name);
    if (found.length) hits.push({ id: m.id, article: m.article, noun: m.noun, ingredients: [...new Set(found)] });
  }
  return hits;
}

/** « du gluten et des œufs », for a label or aria-label. */
export function hitsText(hits: AllergenHit[]) {
  const parts = hits.map((h) => (h.article ? `${h.article} ${h.noun}` : h.noun));
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} et ${parts.at(-1)}` : (parts[0] ?? "");
}

export const allergenLabel = (id: string) => BY_ID.get(id)?.label ?? id;

export const CUSTOM_MAX = 20;
export const CUSTOM_LENGTH = 30;

/** Any member, for the whole household. Not awaited: the local write shows at once. */
export const setAllergens = (householdId: string, prefs: { allergens: string[]; customAllergens: string[] }) =>
  updateDoc(doc(db, "households", householdId), { ...prefs, updatedAt: serverTimestamp() }).catch((e) =>
    console.error("setAllergens", e),
  );
