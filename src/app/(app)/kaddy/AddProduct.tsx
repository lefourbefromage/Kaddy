"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/icons/Icon";
import { Highlight } from "@/components/Highlight";
import { AISLE_BY_ID, aisleDot, knownAisle } from "@/lib/aisles";
import type { Catalog } from "@/lib/catalog";
import { aisleOf, type HouseholdIngredients } from "@/lib/ingredients";
import { itemKeyOf } from "@/lib/kaddy";
import { addExtra, searchProducts } from "@/lib/list";
import { fold, keyOf } from "@/lib/normalize";
import { formatQty } from "@/lib/recipes";
import { parseTyped } from "./kaddyModel";
import styles from "./kaddy.module.css";

type Option = { name: string; key: string; aisleId: string | null; matched?: string; create?: true };

/**
 * « Ajouter un produit » (Hors menu, this week only): « 2 pots de crème » or « 500 g farine »
 * keep their quantity, the name is completed from the catalogue and the household's products.
 * WAI-ARIA combobox; Enter adds the highlighted product, or what is typed.
 * With `onPick` (Mon placard), no quantity is read and the product goes to `onPick` instead.
 */
export function AddProduct({
  householdId,
  weekId,
  catalog,
  own,
  placeholder,
  onAdded,
  onPick,
  label = "Ajouter un produit hors menu",
}: {
  householdId: string;
  weekId: string;
  catalog: Catalog | null;
  own: HouseholdIngredients | null;
  placeholder: string;
  /** `itemKey`: the list row the product lands in (shopping mode does not alert on its own additions) */
  onAdded?: (label: string, itemKey: string) => void;
  onPick?: (product: { name: string; key: string; aisleId: string | null }) => void;
  label?: string;
}) {
  const uid = useId();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const parsed = onPick ? { qty: null, unit: null, name: text.trim() } : parseTyped(text);

  const options = useMemo<Option[]>(() => {
    const q = parsed.name.trim();
    if (!q) return [];
    let found: Option[] = searchProducts(q, catalog, own, { limit: 5 });
    // « pots de crème », « boîte de thon »: the product is what follows « de »
    const after = q.match(/\s(?:de|d’|d')\s*(.+)$/i)?.[1];
    if (!found.length && after) found = searchProducts(after, catalog, own, { limit: 5 });
    if (!found.some((o) => fold(o.name) === fold(q))) found.push({ name: q, key: keyOf(q), aisleId: null, create: true });
    return found;
  }, [parsed.name, catalog, own]);
  const expanded = open && options.length > 0;
  const current = Math.min(active, options.length - 1);

  function add(o: Option | undefined) {
    if (!o) return;
    const aisleId = knownAisle(o.aisleId) ?? aisleOf(o.key, own, catalog);
    const name = o.name.charAt(0).toUpperCase() + o.name.slice(1);
    if (onPick) onPick({ name, key: o.key, aisleId });
    else addExtra(householdId, weekId, {
      name,
      key: o.key,
      qty: parsed.qty,
      unit: parsed.unit,
      aisleId,
      ...(fold(parsed.name) !== fold(o.name) ? { typed: parsed.name } : {}),
    });
    onAdded?.(`${o.name}${parsed.qty ? ` (${formatQty(parsed.qty, parsed.unit)})` : ""}`, itemKeyOf(o.key, onPick ? null : parsed.unit));
    setText("");
    setOpen(false);
    setActive(0);
    input.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && options.length) {
      e.preventDefault();
      setOpen(true);
      setActive((current + 1) % options.length);
    } else if (e.key === "ArrowUp" && options.length) {
      e.preventDefault();
      setOpen(true);
      setActive((current - 1 + options.length) % options.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      add(options[current]);
    } else if (e.key === "Escape" && expanded) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div className={styles.add}>
      <label htmlFor={`${uid}-input`} className={styles.srOnly}>
        {label}
      </label>
      <input
        ref={input}
        id={`${uid}-input`}
        data-autofocus
        type="text"
        role="combobox"
        aria-expanded={expanded}
        aria-controls={`${uid}-list`}
        aria-autocomplete="list"
        aria-activedescendant={expanded ? `${uid}-opt-${current}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        className={styles.addInput}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      <button
        type="button"
        className={styles.addButton}
        aria-label="Ajouter"
        disabled={!parsed.name.trim()}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => add(options[current])}
      >
        <Icon name="ajouter" size={20} />
      </button>
      {expanded && (
        <ul id={`${uid}-list`} role="listbox" aria-label="Produits" className={styles.addList}>
          {options.map((o, i) => (
            <li
              key={`${o.key}-${o.create ? "new" : ""}`}
              id={`${uid}-opt-${i}`}
              role="option"
              aria-selected={i === current}
              className={styles.addOption}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => add(o)}
            >
              {o.create ? (
                <span className={styles.addCreate}>
                  Ajouter « {o.name} »{parsed.qty ? ` · ${formatQty(parsed.qty, parsed.unit)}` : ""}
                </span>
              ) : (
                <>
                  <span className={styles.addDot} style={{ background: o.aisleId ? aisleDot(o.aisleId) : "transparent" }} aria-hidden="true" />
                  <span className={styles.addName}>
                    <Highlight text={o.name} query={parsed.name} />
                    {parsed.qty ? <span className={styles.addQty}> · {formatQty(parsed.qty, parsed.unit)}</span> : null}
                  </span>
                  {o.aisleId && <span className={styles.addAisle}>{AISLE_BY_ID.get(o.aisleId)?.label}</span>}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
