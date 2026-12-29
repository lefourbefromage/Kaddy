// Mon Kaddy V2 helpers: list edits for this week only (PRODUCT.md « List (prepare) »), the
// « à régler » warnings and what is typed in « Ajouter un produit ».

import { productKeyOf, type KaddyAisle, type KaddyItem } from "@/lib/kaddy";
import { deleteExtra, updateExtra } from "@/lib/list";
import { CAN_PATTERN, canFactor, roundQty, unitOf, type Unit } from "@/lib/recipes";
import { setItemOverride, type Week } from "@/lib/weeks";

/** The − / + step of a quantity: 10 or 50 g / ml under or over 100, 5 cl, 1 for the rest. */
export function qtyStep(qty: number | null, unit: Unit | null) {
  if (unit === "g" || unit === "ml") return (qty ?? 0) > 100 ? 50 : 10;
  if (unit === "cl") return 5;
  return 1;
}

/** Next quantity after − or + ; null = the row is removed (it went to zero). */
export function stepQty(item: KaddyItem, dir: 1 | -1): number | null {
  const step = qtyStep(item.qty, item.unit);
  if (item.qty == null) return dir > 0 ? 1 : null;
  const next = roundQty(item.qty + dir * step, item.unit);
  return dir < 0 && item.qty - step <= 0 ? null : next;
}

/** The product's cans once the row of one size is at `qty`, in « boîte »; null = none left. */
export function cansAfter(item: KaddyItem, qty: number | null): number | null {
  if (!item.cans) return qty;
  const total = (item.cans.qty ?? 0) + ((qty ?? 0) - (item.qty ?? 0)) * canFactor(item.unit);
  return total > 0 ? total : null;
}

const extraIds = (item: KaddyItem) => item.sources.filter((s) => s.id.startsWith("extra:")).map((s) => s.id.slice(6));
const hasRecipe = (item: KaddyItem) => item.sources.some((s) => s.id.startsWith("recipe:"));

/**
 * Sets the row to `qty` for this week (null = remove it). The recipe part goes into the week's
 * itemOverrides, the Hors menu part into its extras: the recipes themselves never change.
 */
export function setRowQty(householdId: string, weekId: string, item: KaddyItem, qty: number | null): void {
  if (item.cans) return setRowQty(householdId, weekId, item.cans, cansAfter(item, qty));
  const extras = extraIds(item);
  const extraQty = item.sources.filter((s) => s.id.startsWith("extra:")).reduce((n, s) => n + (s.qty ?? 0), 0);
  if (qty == null) {
    // Spoons joined by Hors menu grams: those go, so the recipes' spoons are the row to remove.
    const keys = item.measuredByExtras && item.spoons ? item.spoons.map((s) => s.itemKey) : [item.itemKey];
    if (hasRecipe(item)) for (const k of keys) setItemOverride(householdId, weekId, k, { removed: true });
    for (const id of extras) deleteExtra(householdId, weekId, id);
    return;
  }
  if (hasRecipe(item)) {
    const own = qty - extraQty;
    if (own > 0) setItemOverride(householdId, weekId, item.itemKey, { qty: own });
    else if (item.measuredByExtras && extras.length) {
      // the Hors menu item gives the row its unit: it stays, with the whole quantity
      setItemOverride(householdId, weekId, item.itemKey, { qty: 0 });
      updateExtra(householdId, weekId, extras[0], { qty, unit: item.unit });
      for (const id of extras.slice(1)) deleteExtra(householdId, weekId, id);
    } else {
      setItemOverride(householdId, weekId, item.itemKey, { qty });
      for (const id of extras) deleteExtra(householdId, weekId, id);
    }
    return;
  }
  const [first, ...rest] = extras;
  if (first) updateExtra(householdId, weekId, first, { qty, unit: item.unit });
  for (const id of rest) deleteExtra(householdId, weekId, id);
}

/** itemKeys removed from this week's list (« 2 retirés cette semaine · Remettre »). */
export const removedKeys = (week: Week | undefined) =>
  Object.entries(week?.itemOverrides ?? {})
    .filter(([, o]) => o.removed)
    .map(([k]) => k);

export const restoreRemoved = (householdId: string, weekId: string, keys: string[]) =>
  keys.forEach((k) => setItemOverride(householdId, weekId, k, null));

/** « à régler avant les courses »: products without an aisle, products in two units. */
export function warnings(aisles: KaddyAisle[]) {
  // the can sizes of a product are one product, not two units
  const rows = aisles.flatMap((a) => a.items);
  const items = rows.filter((i, n) => rows.findIndex((r) => productKeyOf(r) === productKeyOf(i)) === n);
  const unclassified = items.filter((i) => i.unclassified);
  const byKey = new Map<string, KaddyItem[]>();
  for (const i of items) byKey.set(i.key, [...(byKey.get(i.key) ?? []), i]);
  const clashes = [...byKey.values()].filter((list) => list.length > 1);
  const parts = [
    // « » with no-break spaces: a guillemet never ends or starts a line alone
    ...unclassified.map((i) => `«\u00a0${i.name}\u00a0» n’a pas de rayon`),
    ...clashes.map((list) => `«\u00a0${list[0].name.toLowerCase()}\u00a0» est ${list.map((i) => (i.unit ? `en\u00a0${i.cans ? "conserve" : i.unit}` : "sans unité")).join(" et ")}`),
  ];
  return {
    count: parts.length,
    text: parts.length
      ? `${parts.length === 1 ? "1 chose" : `${parts.length} choses`} à régler avant les courses\u00a0: ${parts.join(", ")}.`
      : "",
    first: unclassified[0]?.itemKey ?? clashes[0]?.[0].itemKey ?? null,
  };
}

/**
 * « 2 pots de crème » → 2 + « pots de crème »; « 500 g farine » → 500 g + « farine » ;
 * « 2 petites boîtes de thon » → 2 petite boîte + « thon »; « 2 boîtes de thon » → 2 boîte (the medium one).
 */
export function parseTyped(text: string): { qty: number | null; unit: Unit | null; name: string } {
  const m = text.trim().match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!m) return { qty: null, unit: null, name: text.trim() };
  const qty = Number.parseFloat(m[1].replace(",", "."));
  let rest = m[2];
  let unit: Unit | null = null;
  const u = rest.match(new RegExp(`^(${CAN_PATTERN}|\\p{L}+)\\.?\\s+(.*)$`, "iu"));
  const found = u && unitOf(u[1]);
  if (found) {
    unit = found;
    rest = u[2];
  }
  rest = rest.replace(/^(de |d’|d')/i, "").trim();
  return rest ? { qty: qty > 0 ? qty : null, unit, name: rest } : { qty: null, unit: null, name: text.trim() };
}

/* ---------- Shopping mode: what arrives in the list while someone is in the shop ---------- */

/** itemKey → ticked, for every row of the list at one moment. */
export type ListMoment = Map<string, boolean>;

export const momentOf = (aisles: KaddyAisle[], checked: Set<string>): ListMoment =>
  new Map(aisles.flatMap((a) => a.items.map((i) => [i.itemKey, checked.has(i.itemKey)] as const)));

/**
 * Rows to buy that were not there before: a new product (Hors menu from home, a menu change),
 * or a ticked row that comes back to buy because the list asks for more (« a tick holds what
 * was taken »). A row unticked by hand has no topUp and does not count; rows that leave never do.
 */
export function arrivals(before: ListMoment, aisles: KaddyAisle[], checked: Set<string>): KaddyItem[] {
  return aisles.flatMap((a) =>
    a.items.filter((i) => !checked.has(i.itemKey) && (!before.has(i.itemKey) || (before.get(i.itemKey) && i.topUp))),
  );
}

/** « 1 nouvel article : Cotons-tiges », « 3 nouveaux articles : Feta, Lait et Œufs ». */
export function arrivalsText(names: string[]) {
  const n = names.length;
  const shown = n > 3 ? [...names.slice(0, 2), `${n - 2} autres`] : names;
  const list = shown.length > 1 ? `${shown.slice(0, -1).join(", ")} et ${shown.at(-1)}` : (shown[0] ?? "");
  return `${n === 1 ? "1 nouvel article" : `${n} nouveaux articles`}\u00a0: ${list}`;
}
