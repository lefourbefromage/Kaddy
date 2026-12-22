"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { FilterIcon } from "@/components/icons/FilterIcon";
import { Icon } from "@/components/icons/Icon";
import type { GroupId } from "@/lib/foodGroups";
import type { Art } from "@/lib/recipeArt";
import { timeLabel } from "@/lib/recipeLabels";
import type { Recipe, RecipePhoto } from "@/lib/recipes";
import type { SharedRecipe } from "@/lib/sharing";
import type { CookStats } from "@/lib/weeks";
import {
  DRAG_RECIPE,
  GROUP_SHORT,
  byLastCooked,
  groupDot,
  isToRediscover,
  lastCookedLabel,
  matchRecipes,
} from "./menuModel";
import { startDragGhost } from "./dragGhost";
import styles from "./menu.module.css";

/** Recipes shown at first; the next ones come as the list's end scrolls into view. */
const PAGE = 10;
/** Under this many recipes in the catalogue, the list opens on « Toutes » (theirs and the shared ones). */
const FEW_RECIPES = 10;

const CHIPS: GroupId[] = ["veg", "protein", "pulses", "starch", "dairy", "fruit"];
type Filter = GroupId | "rediscover" | "leftovers";

/** Whose recipes the list shows: everyone's, the household's, or those the other households share. */
type Source = "all" | "own" | "shared";
const SOURCES: [Source, string][] = [
  ["all", "Toutes"],
  ["own", "Miennes"],
  ["shared", "Partagées"],
];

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

/** « Filtres », next to the search: the plate groups and « À redécouvrir », ticked in a small panel. */
function FilterMenu({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  // Échap closes this panel only, not the drawer or the sheet around it.
  const onKey = (e: KeyboardEvent) => {
    if (!open || e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    setOpen(false);
    button.current?.focus();
  };
  return (
    <div className={styles.filterMenu} ref={ref} onKeyDown={onKey}>
      <button
        ref={button}
        type="button"
        className={`${styles.filterButton} ${count ? styles.filterButtonOn : ""}`}
        aria-label={count ? `Filtres, ${count} actif${count > 1 ? "s" : ""}` : "Filtres"}
        title="Filtres"
        aria-expanded={open}
        onClick={(e) => {
          e.currentTarget.focus(); // Safari does not focus a clicked button, and Échap is heard from here
          setOpen((o) => !o);
        }}
      >
        <FilterIcon size={20} />
        {count > 0 && <span className={styles.filterCount}>{count}</span>}
      </button>
      {open && (
        <div className={styles.filterPanel} role="group" aria-label="Filtrer les recettes">
          {children}
          {count > 0 && (
            <button
              type="button"
              className={styles.filterClear}
              onClick={() => {
                onClear();
                button.current?.focus();
              }}
            >
              Effacer les filtres
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The recipe list of the Menu: the right-hand panel on a desktop (rows dragged into a meal, or
 * chosen with a click / Entrée), the « Choisir une recette » sheet on a phone (« + » adds).
 * Tabs « Toutes / Miennes / Partagées » when other households share recipes; the caller copies a
 * shared one into the catalogue when it is picked (MenuScreen addTo).
 */
export function RecipesPanel({
  mode,
  recipes: own,
  others,
  groups,
  stats,
  artOf,
  onPick,
  leftovers,
  after,
  autoFocus = false,
}: {
  mode: "panel" | "sheet";
  /** The household's recipes (null while loading). */
  recipes: Recipe[] | null;
  /** What the other households share and this one does not have (null while loading). */
  others: SharedRecipe[] | null;
  /** Plate groups of both lists. */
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

  // The first tab depends on the size of the catalogue. Decided once, then left alone: the list
  // must not switch by itself when the 10th recipe is added.
  const [source, setSource] = useState<Source | null>(null);
  if (source === null && own) setSource(own.length < FEW_RECIPES ? "all" : "own");
  const showLeftovers = filters.includes("leftovers") && !!leftovers?.count; // stands alone
  const hasShared = !!others?.length;
  const tab: Source = hasShared && source ? source : "own";
  const sharedIds = useMemo(() => new Set((others ?? []).map((r) => r.id)), [others]);
  // An empty catalogue waits for the shared recipes before saying it is empty.
  const loading = !own || (!own.length && !others);

  const list = useMemo(() => {
    const mine = tab === "shared" ? [] : byLastCooked(own ?? [], stats);
    let out = matchRecipes(tab === "own" ? mine : [...mine, ...(others ?? [])], query);
    const wanted = filters.filter((f): f is GroupId => f !== "rediscover");
    if (wanted.length) out = out.filter((r) => wanted.some((g) => groups.get(r.id)?.includes(g)));
    if (filters.includes("rediscover")) out = out.filter((r) => isToRediscover(stats, r.id));
    return out;
  }, [own, others, tab, stats, query, filters, groups]);

  // A new search or filter starts again at the first page.
  const listKey = `${tab}|${query}|${filters.join(",")}`;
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

  // « Restes » stands alone: it swaps the recipes for the leftovers; any other filter leaves it.
  const toggle = (f: Filter) =>
    setFilters((fs) =>
      f === "leftovers"
        ? fs.includes(f) ? [] : [f]
        : fs.includes(f) ? fs.filter((x) => x !== f) : [...fs.filter((x) => x !== "leftovers"), f],
    );
  const chooseTab = (s: Source) => {
    setSource(s);
    // « À redécouvrir » is about dishes already cooked: no shared recipe is
    setFilters((fs) => fs.filter((f) => f !== "leftovers" && (s !== "shared" || f !== "rediscover")));
  };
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
        <FilterMenu count={filterNames.length} onClear={() => setFilters([])}>
          {CHIPS.map((g) => (
            <label key={g} className={styles.filterOption}>
              <input type="checkbox" checked={filters.includes(g)} onChange={() => toggle(g)} />
              <span className={styles.dot} style={{ background: groupDot(g) }} />
              {GROUP_SHORT[g]}
            </label>
          ))}
          {tab !== "shared" && (
            <label className={`${styles.filterOption} ${styles.filterApart}`}>
              <input type="checkbox" checked={filters.includes("rediscover")} onChange={() => toggle("rediscover")} />
              À redécouvrir
            </label>
          )}
        </FilterMenu>
      </div>

      {hasShared && (
        <div className={styles.sourceTabs} role="radiogroup" aria-label="Recettes affichées">
          {SOURCES.map(([s, label]) => (
            <label key={s} className={styles.sourceTab}>
              <input
                type="radio"
                name={`${uid}-source`}
                value={s}
                checked={tab === s}
                onChange={() => chooseTab(s)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      )}

      {!!leftovers?.count && (
        <div className={styles.chips}>
          <button
            type="button"
            className={`${styles.chip} ${styles.chipIcon}`}
            aria-pressed={showLeftovers}
            onClick={() => toggle("leftovers")}
          >
            <Icon name="reste" variant="full" size={14} />
            Restes · {leftovers.count}
          </button>
        </div>
      )}

      {mode === "panel" ? (
        tab !== "own" && (
          <p className={styles.recipesHint}>Une recette partagée mise au menu s’ajoute à ton catalogue.</p>
        )
      ) : (
        <p className={styles.recipesCount} aria-live="polite">
          {showLeftovers
            ? `${leftovers!.count} reste${leftovers!.count > 1 ? "s" : ""}`
            : `${list.length} recette${list.length > 1 ? "s" : ""}${filterNames.length ? ` · ${filterNames.join(", ")}` : ""}`}
        </p>
      )}

      <ul id={`${uid}-list`} className={styles.recipeList}>
        {showLeftovers && leftovers!.rows(query)}
        {!loading && !showLeftovers && shown.map((r) => (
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
                <span className={styles.recipeWhen}>
                  {sharedIds.has(r.id)
                    ? ["Partagée", timeLabel(r.timeMinutes)].filter(Boolean).join(" · ")
                    : lastCookedLabel(stats, r.id)}
                </span>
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
      {loading ? (
        <p className={styles.recipesEmpty}>Chargement des recettes…</p>
      ) : !showLeftovers && tab === "own" && !own.length ? (
        <div className={styles.recipesEmpty}>
          <p>Ton catalogue est encore vide.</p>
          <Link href="/recettes/nouvelle" className={styles.recipesCreate}>
            Créer une recette
          </Link>
        </div>
      ) : (
        !showLeftovers && !list.length && !after && <p className={styles.recipesEmpty}>Aucune recette ne correspond.</p>
      )}
    </div>
  );
}
