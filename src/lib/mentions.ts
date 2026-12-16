// @mentions in recipe steps (docs/data-model.md, « Mentions in steps »):
// `@[id]` whole quantity, `@[id]/50%` a share, `@[id]/3` divided by N, `@[id]=20g` exact quantity.

import { UNITS, formatQty, roundQty, type Ingredient, type Unit } from "./recipes";

export type StepPart =
  | { kind: "text"; text: string }
  | { kind: "mention"; name: string; qty: string | null; id: string };

const MENTION = /@\[([\w-]+)\](?:\/(\d+(?:[.,]\d+)?)(%)?|=(\d+(?:[.,]\d+)?)\s*(\p{L}+)?)?/gu;

const num = (s: string) => parseFloat(s.replace(",", "."));

/**
 * Splits a stored step into text and mentions, quantities scaled by `ratio` (chosen people /
 * recipe servings) and rounded like the list. A mention of a deleted ingredient reads as plain text.
 */
export function stepParts(step: string, ingredients: Ingredient[], ratio: number): StepPart[] {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const parts: StepPart[] = [];
  let last = 0;
  for (const m of step.matchAll(MENTION)) {
    const ing = byId.get(m[1]);
    if (m.index > last) parts.push({ kind: "text", text: step.slice(last, m.index) });
    last = m.index + m[0].length;
    if (!ing) {
      parts.push({ kind: "text", text: m[0].replace(/^@\[[^\]]+\]/, "") });
      continue;
    }
    let qty: number | null = ing.qty;
    let unit: Unit | null = ing.unit;
    if (m[4]) {
      qty = num(m[4]);
      const u = m[5]?.toLowerCase();
      if (u && (UNITS as readonly string[]).includes(u)) unit = u as Unit;
    } else if (m[2] && qty != null) {
      qty = m[3] ? (qty * num(m[2])) / 100 : qty / num(m[2]);
    }
    const scaled = qty == null ? null : roundQty(qty * ratio, unit);
    parts.push({ kind: "mention", id: ing.id, name: ing.name.toLowerCase(), qty: scaled == null ? null : formatQty(scaled, unit) });
  }
  if (last < step.length) parts.push({ kind: "text", text: step.slice(last) });
  return parts;
}

/** A recipe quantity for `people` instead of the recipe's servings. */
export const scaledQty = (ing: Ingredient, ratio: number) =>
  ing.qty == null ? "" : formatQty(ratio === 1 ? ing.qty : roundQty(ing.qty * ratio, ing.unit), ing.unit);
