"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Highlight } from "@/components/Highlight";
import { AISLE_BY_ID } from "@/lib/aisles";
import { ALLERGENS, CUSTOM_LENGTH } from "@/lib/allergens";
import type { Catalog } from "@/lib/catalog";
import type { HouseholdIngredients } from "@/lib/ingredients";
import { searchProducts } from "@/lib/list";
import { fold } from "@/lib/normalize";
import { useDropdownSpace } from "@/lib/useDropdownSpace";
import styles from "./recipes/IngredientNameInput.module.css";

/** A pick: one of the known allergens (by id), or a word of the household's own (an ingredient or free text). */
export type AllergenPick = { kind: "allergen"; id: string } | { kind: "word"; word: string };

type Option = { key: string; label: string; note: string; pick: AllergenPick };

const clean = (s: string) => s.trim().replace(/\s+/g, " ").slice(0, CUSTOM_LENGTH);

/**
 * « Allergies et intolérances » field (WAI-ARIA combobox): suggests the known allergens not yet
 * chosen (all of them on an empty field), the catalogue's and the household's products, and
 * « Ajouter « … » » for a word Kaddy does not know.
 */
export function AllergenInput({
  id,
  chosen,
  custom,
  catalog,
  own,
  disabled,
  className,
  wrapClassName,
  onPick,
}: {
  id: string;
  chosen: string[];
  custom: string[];
  catalog: Catalog | null;
  own: HouseholdIngredients | null;
  disabled?: boolean;
  className?: string;
  /** the field's box (width) */
  wrapClassName?: string;
  onPick: (pick: AllergenPick) => void;
}) {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const options = useMemo<Option[]>(() => {
    const q = fold(value.trim());
    const taken = new Set(custom.map(fold));
    const allergens = ALLERGENS.filter((a) => !chosen.includes(a.id) && (!q || fold(a.label).includes(q))).map((a) => ({
      key: `a:${a.id}`,
      label: a.label,
      note: "Allergène",
      pick: { kind: "allergen", id: a.id } as AllergenPick,
    }));
    if (!q) return allergens;
    const labels = new Set(ALLERGENS.map((a) => fold(a.label)));
    const products = searchProducts(value, catalog, own, { limit: 6, forRecipe: true })
      .filter((p) => !taken.has(fold(p.name)) && !labels.has(fold(p.name)))
      .map((p) => ({
        key: `p:${p.key}`,
        label: p.name,
        note: (p.aisleId && AISLE_BY_ID.get(p.aisleId)?.label) || "Ingrédient",
        pick: { kind: "word", word: p.name } as AllergenPick,
      }));
    const word = clean(value);
    const known = [...allergens, ...products].some((o) => fold(o.label) === fold(word)) || labels.has(fold(word));
    const free: Option[] =
      word && !known && !taken.has(fold(word))
        ? [{ key: "libre", label: `Ajouter « ${word} »`, note: "Mot libre", pick: { kind: "word", word } }]
        : [];
    return [...allergens, ...products, ...free];
  }, [value, chosen, custom, catalog, own]);

  const expanded = open && options.length > 0;
  const current = active < options.length ? active : -1;

  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // about six options: the list stays short under the field
  useDropdownSpace(wrapRef, listRef, expanded, 300);
  useEffect(() => {
    if (expanded && current >= 0) document.getElementById(`${id}-opt-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [expanded, current, id]);

  function pick(o: Option) {
    onPick(o.pick);
    setValue("");
    setActive(-1);
    setOpen(false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && options.length) {
      e.preventDefault();
      setOpen(true);
      setActive((current + 1) % options.length);
    } else if (e.key === "ArrowUp" && options.length) {
      e.preventDefault();
      setOpen(true);
      setActive(current <= 0 ? options.length - 1 : current - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      // the highlighted option, else the exact match, else what is typed
      const word = clean(value);
      const exact = options.find((o) => fold(o.label) === fold(word));
      const chosenOption = current >= 0 && expanded ? options[current] : (exact ?? options.find((o) => o.key === "libre"));
      if (chosenOption) pick(chosenOption);
    } else if (e.key === "Escape" && expanded) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div ref={wrapRef} className={`${styles.wrap} ${wrapClassName ?? ""}`}>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={expanded}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={expanded && current >= 0 ? `${id}-opt-${current}` : undefined}
        autoComplete="off"
        maxLength={CUSTOM_LENGTH}
        placeholder="Ajouter une allergie ou un aliment (ex. gluten, kiwi)"
        value={value}
        disabled={disabled}
        className={className}
        onChange={(e) => {
          setValue(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      {expanded && (
        <ul ref={listRef} id={`${id}-list`} role="listbox" aria-label="Suggestions" className={styles.list}>
          {options.map((o, i) => (
            <li
              key={o.key}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === current}
              className={styles.option}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(o)}
            >
              <span className={styles.dot} style={{ background: o.pick.kind === "allergen" ? "var(--kd-violet)" : "transparent" }} aria-hidden="true" />
              <span className={styles.name}>
                {o.key === "libre" ? o.label : <Highlight text={o.label} query={value} />}
              </span>
              <span className={styles.aisle}>{o.note}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
