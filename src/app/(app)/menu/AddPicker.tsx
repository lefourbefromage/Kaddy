"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/icons/Icon";
import type { GroupId } from "@/lib/foodGroups";
import type { Art } from "@/lib/recipeArt";
import type { Recipe } from "@/lib/recipes";
import type { CookStats } from "@/lib/weeks";
import { byLastCooked, highlight, isToRediscover, lastCookedLabel, matchRecipes } from "./menuModel";
import { Dots, Thumb } from "./RecipesPanel";
import styles from "./menu.module.css";

/** A dish earlier in the week (or last Sunday, for Monday) this meal can be the leftovers of. */
export type LeftoverSource = { recipeId: string; title: string; of: string; when: string };

type Option =
  | { kind: "recipe"; recipe: Recipe }
  | { kind: "leftover"; source: LeftoverSource }
  | { kind: "name"; name: string }
  | { kind: "create" };

const MAX_RESULTS = 6;
const FORGOTTEN = 3;

/**
 * « Ajouter » on a desktop meal (Figma « Menu · Ajouter un repas »): a popover with a search field
 * (focused), then the possible leftovers and recipes not cooked for long; typing lists matching
 * recipes (title or ingredient) and « Ajouter « … » » without a recipe. ↑ ↓ choose, Entrée adds.
 */
export function AddPicker({
  etiquette,
  recipes,
  groups,
  stats,
  artOf,
  leftovers,
  onRecipe,
  onName,
  onLeftover,
  onCreate,
  onClose,
}: {
  etiquette: string;
  recipes: Recipe[];
  groups: Map<string, GroupId[]>;
  stats: CookStats;
  artOf: (r: Recipe) => Art;
  leftovers: LeftoverSource[];
  onRecipe: (id: string) => void;
  onName: (name: string) => void;
  onLeftover: (source: LeftoverSource) => void;
  /** « Créer une recette » for this meal, always the last row. */
  onCreate: () => void;
  onClose: () => void;
}) {
  const uid = useId();
  const ref = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const q = query.trim();

  const sections = useMemo(() => {
    if (!q) {
      const forgotten = byLastCooked(recipes, stats)
        .filter((r) => r.status === "complete" && isToRediscover(stats, r.id))
        .slice(0, FORGOTTEN);
      return [
        { title: "Restes possibles", options: leftovers.map((source): Option => ({ kind: "leftover", source })) },
        { title: "Pas cuisinées depuis longtemps", options: forgotten.map((recipe): Option => ({ kind: "recipe", recipe })) },
        { title: "", options: [{ kind: "create" } as Option] },
      ].filter((s) => s.options.length);
    }
    const found = matchRecipes(recipes, q).slice(0, MAX_RESULTS);
    return [
      {
        title: `${found.length} recette${found.length > 1 ? "s" : ""}`,
        options: found.map((recipe): Option => ({ kind: "recipe", recipe })),
      },
      { title: "", options: [{ kind: "name", name: q } as Option, { kind: "create" } as Option] },
    ];
  }, [q, recipes, stats, leftovers]);
  const options = sections.flatMap((s) => s.options);
  const current = Math.min(active, Math.max(options.length - 1, 0));

  useEffect(() => {
    input.current?.focus();
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [onClose]);

  const choose = (o: Option | undefined) => {
    if (!o) return;
    if (o.kind === "recipe") onRecipe(o.recipe.id);
    else if (o.kind === "leftover") onLeftover(o.source);
    else if (o.kind === "create") onCreate();
    else onName(o.name);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((current + 1) % Math.max(options.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((current - 1 + options.length) % Math.max(options.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(options[current]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  let n = -1;
  return (
    <div ref={ref} className={styles.picker} role="dialog" aria-label={`Ajouter au repas : ${etiquette.toLowerCase()}`}>
      <p className={styles.pickerEtiquette}>{etiquette}</p>
      <label className={`${styles.searchField} ${styles.pickerSearch}`}>
        <Icon name="chercher" size={18} />
        <span className={styles.srOnly}>Chercher une recette ou un plat</span>
        <input
          ref={input}
          role="combobox"
          aria-expanded="true"
          aria-controls={`${uid}-list`}
          aria-activedescendant={options.length ? `${uid}-o${current}` : undefined}
          aria-autocomplete="list"
          placeholder="Recette, ingrédient, plat…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKey}
        />
      </label>
      <div id={`${uid}-list`} role="listbox" aria-label="Suggestions" className={styles.pickerList}>
        {sections.map((s, si) => (
          <div key={si} role="group" aria-label={s.title || undefined} className={styles.pickerSection}>
            {s.title && (
              <p className={styles.pickerSectionTitle} aria-hidden="true">
                {s.title}
              </p>
            )}
            {s.options.map((o) => {
              n++;
              const i = n;
              const parts = o.kind === "recipe" ? highlight(o.recipe.title, q) : null;
              return (
                <div
                  key={o.kind === "recipe" ? o.recipe.id : o.kind === "leftover" ? `${o.source.of}|${o.source.recipeId}` : o.kind}
                  id={`${uid}-o${i}`}
                  role="option"
                  aria-selected={i === current}
                  className={styles.pickerOption}
                  onPointerMove={() => setActive(i)}
                  onClick={() => choose(o)}
                >
                  {o.kind === "recipe" && (
                    <>
                      <Thumb art={artOf(o.recipe)} photo={o.recipe.photo} size={36} />
                      <span className={styles.pickerText}>
                        <span className={styles.pickerTitle}>
                          {parts ? (
                            <>
                              {parts[0]}
                              <u>{parts[1]}</u>
                              {parts[2]}
                            </>
                          ) : (
                            o.recipe.title
                          )}
                        </span>
                        {q ? <Dots groups={groups.get(o.recipe.id) ?? []} /> : <span className={styles.pickerSub}>{lastCookedLabel(stats, o.recipe.id)}</span>}
                      </span>
                    </>
                  )}
                  {o.kind === "leftover" && (
                    <>
                      <span className={styles.pickerIcon}>
                        <Icon name="reste" variant="full" size={18} />
                      </span>
                      <span className={styles.pickerText}>
                        <span className={styles.pickerTitle}>Reste : {o.source.title}</span>
                        <span className={styles.pickerSub}>{o.source.when}</span>
                      </span>
                    </>
                  )}
                  {o.kind === "name" && (
                    <>
                      <span className={styles.pickerIcon}>
                        <Icon name="ajouter" size={18} />
                      </span>
                      <span className={styles.pickerText}>
                        <span className={styles.pickerTitle}>Ajouter « {o.name} »</span>
                        <span className={styles.pickerSub}>repas sans recette</span>
                      </span>
                    </>
                  )}
                  {o.kind === "create" && (
                    <>
                      <span className={styles.pickerIcon}>
                        <Icon name="recettes" size={18} />
                      </span>
                      <span className={styles.pickerText}>
                        <span className={styles.pickerTitle}>Créer une recette</span>
                        <span className={styles.pickerSub}>ajoutée à ce repas une fois enregistrée</span>
                      </span>
                    </>
                  )}
                  {i === current && (
                    <span className={styles.pickerEnter} aria-hidden="true">
                      ↵
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
        {!options.length && <p className={styles.pickerEmpty}>Tape le nom d’une recette ou d’un plat.</p>}
      </div>
      <p className={styles.pickerKeys} aria-hidden="true">
        ↑ ↓ choisir · ↵ ajouter · échap fermer
      </p>
    </div>
  );
}
