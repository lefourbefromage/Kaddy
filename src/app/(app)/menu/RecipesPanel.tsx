"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { Icon } from "@/components/icons/Icon";
import type { GroupId } from "@/lib/foodGroups";
import type { Art } from "@/lib/recipeArt";
import type { Recipe, RecipePhoto } from "@/lib/recipes";
import type { CookStats } from "@/lib/weeks";
import {
  DRAG_RECIPE,
  GROUP_SHORT,
  byLastCooked,
  groupDot,
  groupVars,
  isToRediscover,
  lastCookedLabel,
  matchRecipes,
} from "./menuModel";
import { startDragGhost } from "./dragGhost";
import styles from "./menu.module.css";

/** Recipes shown at first; the next ones come as the list's end scrolls into view. */
const PAGE = 10;

const CHIPS: GroupId[] = ["veg", "protein", "pulses", "starch", "dairy", "fruit"];
type Filter = GroupId | "rediscover" | "leftovers";

/** Deterministic shuffle: the same draw until « Aléatoire » is pressed again. */
function shuffled<T>(list: T[], seed: number) {
  const out = [...list];
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Small square picture of a recipe: its photo, else the aisle illustration. */
export function Thumb({ art, photo, size }: { art: Art; photo?: RecipePhoto | null; size: number }) {
  if (photo?.thumb) {
    return (
      <span className={styles.thumb} style={{ width: size, height: size }}>
        <Image src={photo.thumb} alt="" width={photo.width} height={photo.height} unoptimized />
      </span>
    );
  }
  return (
    <span className={styles.thumb} style={{ width: size, height: size, background: art.background }}>
      <Image src={art.src} alt="" width={art.width} height={art.height} sizes={`${size}px`} />
    </span>
  );
}

export function Dots({ groups }: { groups: GroupId[] }) {
  if (!groups.length) return null;
  return (
    <span className={styles.dots} aria-label={groups.map((g) => GROUP_SHORT[g].toLowerCase()).join(", ")} role="img">
      {groups.map((g) => (
        <span key={g} className={styles.dot} style={{ background: groupDot(g) }} />
      ))}
    </span>
  );
}

/**
 * The recipe list of the Menu: the right-hand panel on a desktop (rows dragged into a meal, or
 * chosen with a click / Entrée), the « Choisir une recette » sheet on a phone (« + » adds).
 */
export function RecipesPanel({
  mode,
  recipes,
  groups,
  stats,
  artOf,
  onPick,
  leftovers,
  after,
  autoFocus = false,
}: {
  mode: "panel" | "sheet";
  recipes: Recipe[];
  groups: Map<string, GroupId[]>;
  stats: CookStats;
  artOf: (r: Recipe) => Art;
  /** Desktop: asks which meal; sheet: adds to the target meal (or asks). */
  onPick: (recipe: Recipe) => void;
  /** Sheet only: the leftovers the target meal can take, behind the « Restes · N » filter. */
  leftovers?: { count: number; rows: (query: string) => ReactNode };
  after?: (query: string, count: number) => ReactNode;
  autoFocus?: boolean;
}) {
  const uid = useId();
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filter[]>([]);
  const [seed, setSeed] = useState(0);
  const [announce, setAnnounce] = useState("");

  const list = useMemo(() => {
    let out = matchRecipes(byLastCooked(recipes, stats), query);
    const wanted = filters.filter((f): f is GroupId => f !== "rediscover");
    if (wanted.length) out = out.filter((r) => wanted.some((g) => groups.get(r.id)?.includes(g)));
    if (filters.includes("rediscover")) out = out.filter((r) => isToRediscover(stats, r.id));
    return seed ? shuffled(out, seed) : out;
  }, [recipes, stats, query, filters, groups, seed]);

  // A new search, filter or draw starts again at the first page.
  const listKey = `${query}|${filters.join(",")}|${seed}`;
  const [page, setPage] = useState({ key: listKey, count: PAGE });
  const count = page.key === listKey ? page.count : PAGE;
  const shown = list.slice(0, count);
  const more = list.length > count;
  const endRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const end = endRef.current;
    if (!more || !end) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setPage({ key: listKey, count: count + PAGE });
      },
      { rootMargin: "0px 0px 200px 0px" },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [more, listKey, count]);

  // « Restes » stands alone: it swaps the recipes for the leftovers; any other chip leaves it.
  const showLeftovers = filters.includes("leftovers") && !!leftovers?.count;
  const toggle = (f: Filter) =>
    setFilters((fs) =>
      f === "leftovers"
        ? fs.includes(f) ? [] : [f]
        : fs.includes(f) ? fs.filter((x) => x !== f) : [...fs.filter((x) => x !== "leftovers"), f],
    );
  const filterNames = filters
    .filter((f) => f !== "leftovers")
    .map((f) => (f === "rediscover" ? "à redécouvrir" : GROUP_SHORT[f].toLowerCase()));

  return (
    <div className={`${styles.recipes} ${mode === "sheet" ? styles.recipesSheet : ""}`}>
      <div className={styles.recipesSearch}>
        <label className={styles.searchField}>
          <Icon name="chercher" size={18} />
          <span className={styles.srOnly}>Chercher une recette</span>
          <input
            type="search"
            placeholder="Chercher…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-autofocus={autoFocus || undefined}
            aria-controls={`${uid}-list`}
          />
        </label>
        <button
          type="button"
          className={styles.randomButton}
          aria-label="Aléatoire"
          title="Aléatoire : mélange les recettes filtrées"
          onClick={() => {
            setSeed(Math.floor(Math.random() * 2147483646) + 1);
            setAnnounce(`Recettes mélangées (${list.length})`);
          }}
        >
          <Icon name="melanger" size={20} />
        </button>
      </div>

      <div className={styles.chips} role="group" aria-label="Filtrer les recettes">
        <button type="button" className={styles.chip} aria-pressed={!filters.length} onClick={() => setFilters([])}>
          Toutes
        </button>
        {!!leftovers?.count && (
          <button
            type="button"
            className={`${styles.chip} ${styles.chipIcon}`}
            aria-pressed={showLeftovers}
            onClick={() => toggle("leftovers")}
          >
            <Icon name="reste" variant="full" size={14} />
            Restes · {leftovers.count}
          </button>
        )}
        {CHIPS.map((g) => (
          <button
            key={g}
            type="button"
            className={`${styles.chip} ${styles.chipGroup}`}
            style={groupVars(g)}
            aria-pressed={filters.includes(g)}
            onClick={() => toggle(g)}
          >
            {GROUP_SHORT[g]}
          </button>
        ))}
        <button type="button" className={styles.chip} aria-pressed={filters.includes("rediscover")} onClick={() => toggle("rediscover")}>
          À redécouvrir
        </button>
      </div>

      {mode === "panel" ? (
        <p className={styles.recipesHint}>Glisse une recette dans un repas. « Aléatoire » mélange les recettes filtrées.</p>
      ) : (
        <p className={styles.recipesCount} aria-live="polite">
          {showLeftovers
            ? `${leftovers!.count} reste${leftovers!.count > 1 ? "s" : ""}`
            : `${list.length} recette${list.length > 1 ? "s" : ""}${filterNames.length ? ` · ${filterNames.join(", ")}` : ""}`}
        </p>
      )}
      <span className={styles.srOnly} role="status" aria-live="polite">
        {announce}
      </span>

      <ul id={`${uid}-list`} className={styles.recipeList}>
        {showLeftovers && leftovers!.rows(query)}
        {!showLeftovers && shown.map((r) => (
          <li
            key={r.id}
            className={styles.recipeRow}
            draggable={mode === "panel" || undefined}
            onDragStart={(e) => {
              e.dataTransfer.setData(DRAG_RECIPE, r.id);
              e.dataTransfer.effectAllowed = "copy";
              startDragGhost(e, styles.dragGhost);
            }}
          >
            {mode === "panel" && (
              <span className={styles.grip} aria-hidden="true">
                <svg width="8" height="14" viewBox="0 0 8 14">
                  {[2, 7, 12].flatMap((y) => [<circle key={`a${y}`} cx="2" cy={y} r="1.2" />, <circle key={`b${y}`} cx="6" cy={y} r="1.2" />])}
                </svg>
              </span>
            )}
            <button
              type="button"
              className={styles.recipeButton}
              onClick={() => onPick(r)}
              aria-label={mode === "panel" ? `Ajouter ${r.title} au menu` : `Ajouter ${r.title}`}
            >
              <Thumb art={artOf(r)} photo={r.photo} size={mode === "panel" ? 40 : 44} />
              <span className={styles.recipeText}>
                <span className={styles.recipeTitle}>{r.title}</span>
                <span className={styles.recipeWhen}>{lastCookedLabel(stats, r.id)}</span>
              </span>
              {mode === "sheet" && (
                <span className={styles.plusRound} aria-hidden="true">
                  <Icon name="ajouter" size={18} />
                </span>
              )}
            </button>
          </li>
        ))}
        {!showLeftovers && more && <li ref={endRef} className={styles.recipesMore} aria-hidden="true" />}
        {!showLeftovers && after?.(query, list.length)}
      </ul>
      {!showLeftovers && !list.length && !after && <p className={styles.recipesEmpty}>Aucune recette ne correspond.</p>}
    </div>
  );
}
