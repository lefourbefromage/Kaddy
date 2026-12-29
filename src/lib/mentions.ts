// @mentions in recipe steps (docs/data-model.md, « Mentions in steps »):
// `@[id]` whole quantity, `@[id]/50%` a share, `@[id]/3` divided by N, `@[id]=20g` exact quantity;
// `@{Group name}` a whole ingredient group → « marinade (huile d'olive, sel, poivre) ».

import { CAN_PATTERN, UNITS, roundRecipeQty, showQty, unitOf, type Ingredient, type Unit } from "./recipes";

export type StepPart =
  | { kind: "text"; text: string }
  | { kind: "mention"; name: string; qty: string | null; id: string };

const MENTION = new RegExp(
  String.raw`@\{([^}]+)\}|@\[([\w-]+)\](?:\/(\d+(?:[.,]\d+)?)(%)?|=(\d+(?:[.,]\d+)?)\s*(${CAN_PATTERN}|\p{L}+)?)?`,
  "giu",
);

const num = (s: string) => parseFloat(s.replace(",", "."));

/**
 * Splits a stored step into text and mentions, quantities scaled by `ratio` (chosen people /
 * recipe servings) and rounded by `roundRecipeQty`. A mention of a deleted ingredient reads as plain text.
 */
export function stepParts(step: string, ingredients: Ingredient[], ratio: number): StepPart[] {
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const parts: StepPart[] = [];
  let last = 0;
  for (const m of step.matchAll(MENTION)) {
    if (m.index > last) parts.push({ kind: "text", text: step.slice(last, m.index) });
    last = m.index + m[0].length;
    if (m[1] != null) {
      // a group: its name, then its ingredients in parentheses; a removed group reads as its name
      const name = m[1].trim();
      const items = ingredients.filter((i) => i.group?.trim().toLowerCase() === name.toLowerCase() && i.name.trim());
      parts.push(
        items.length
          ? { kind: "mention", id: `group:${name}`, name: name.toLowerCase(), qty: items.map((i) => i.name.trim().toLowerCase()).join(", ") }
          : { kind: "text", text: name.toLowerCase() },
      );
      continue;
    }
    const ing = byId.get(m[2]);
    if (!ing) {
      parts.push({ kind: "text", text: m[0].replace(/^@\[[^\]]+\]/, "") });
      continue;
    }
    let qty: number | null = ing.qty;
    let unit: Unit | null = ing.unit;
    if (m[5]) {
      qty = num(m[5]);
      unit = (m[6] && unitOf(m[6])) || unit;
    } else if (m[3] && qty != null) {
      qty = m[4] ? (qty * num(m[3])) / 100 : qty / num(m[3]);
    }
    const scaled = qty == null ? null : roundRecipeQty(qty * ratio, unit);
    parts.push({ kind: "mention", id: ing.id, name: ing.name.toLowerCase(), qty: scaled == null ? null : showQty(scaled, unit) });
  }
  if (last < step.length) parts.push({ kind: "text", text: step.slice(last) });
  return parts;
}

/** A recipe quantity for `people` instead of the recipe's servings. */
export const scaledQty = (ing: Ingredient, ratio: number) =>
  ing.qty == null || ratio === 1 ? ing.qty : roundRecipeQty(ing.qty * ratio, ing.unit);

/* ---------- Editing: « @crème fraîche/50% » on screen, « @[id]/50% » stored ---------- */

/** An ingredient (id = its id, stored `@[id]`) or a group (stored `@{id}`, id = what the caller keys it by). */
export type MentionTarget = { id: string; name: string; group?: boolean };

const stored = (t: MentionTarget) => (t.group ? `@{${t.id}}` : `@[${t.id}]`);

const isLetter = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);
const MODIFIER = new RegExp(`^(?:\\/\\d+(?:[.,]\\d+)?%?|=\\d+(?:[.,]\\d+)?\\s?(?:${CAN_PATTERN}|(?:${UNITS.join("|")})s?)?)`, "iu");

/** The ingredient named right after an « @ » at `at` (longest name first, whole words only). */
function nameAt(text: string, at: number, targets: MentionTarget[]) {
  const rest = text.slice(at + 1).toLowerCase();
  let best: MentionTarget | null = null;
  for (const t of targets) {
    const n = t.name.trim().toLowerCase();
    if (n && rest.startsWith(n) && !isLetter(rest[n.length]) && (!best || n.length > best.name.trim().length)) best = t;
  }
  return best;
}

/** Stored step → the text the editor shows (a mention of a deleted ingredient keeps its raw form). */
export function toEditable(step: string, targets: MentionTarget[]) {
  const key = (t: MentionTarget) => (t.group ? "{" : "[") + t.id;
  const byId = new Map(targets.map((t) => [key(t), t]));
  return step.replace(/@\[([\w-]+)\]|@\{([^}]+)\}/g, (raw, id: string | undefined, gid: string | undefined) => {
    const t = byId.get(id != null ? `[${id}` : `{${gid}`);
    return t?.name.trim() ? `@${t.name.trim().toLowerCase()}` : raw;
  });
}

/** Editor text → stored step: every « @name » of a recipe ingredient becomes « @[id] ». */
export function fromEditable(text: string, targets: MentionTarget[]) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const t = text[i] === "@" && !isLetter(text[i - 1]) ? nameAt(text, i, targets) : null;
    if (t) {
      out += stored(t);
      i += 1 + t.name.trim().length;
    } else {
      out += text[i];
      i += 1;
    }
  }
  return out;
}

/** Editor text split for its highlight layer: mentions (with /50%, =20g) apart from plain text. */
export function editableParts(text: string, targets: MentionTarget[]) {
  const parts: { text: string; mention: boolean }[] = [];
  let plain = "";
  let i = 0;
  while (i < text.length) {
    const t = text[i] === "@" && !isLetter(text[i - 1]) ? nameAt(text, i, targets) : null;
    if (t) {
      const end = i + 1 + t.name.trim().length;
      const mod = t.group ? "" : (text.slice(end).match(MODIFIER)?.[0] ?? "");
      if (plain) parts.push({ text: plain, mention: false });
      plain = "";
      parts.push({ text: text.slice(i, end + mod.length), mention: true });
      i = end + mod.length;
    } else {
      plain += text[i];
      i += 1;
    }
  }
  if (plain) parts.push({ text: plain, mention: false });
  return parts;
}

/** « @cr » being typed just before the caret: the query and where its « @ » is, else null. */
export function mentionQuery(text: string, caret: number) {
  const before = text.slice(0, caret);
  const m = before.match(/(?:^|[^\p{L}\p{N}])@([\p{L}\p{N}' -]{0,30})$/u);
  if (!m) return null;
  return { query: m[1], at: caret - m[1].length - 1 };
}
