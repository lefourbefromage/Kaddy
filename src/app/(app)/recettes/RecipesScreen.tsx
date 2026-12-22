"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useHouseholdId } from "@/components/HouseholdProvider";
import { Icon } from "@/components/icons/Icon";
import { LoadingCards } from "@/components/LoadingCards";
import { RecipeImage } from "@/components/recipes/RecipeImage";
import { Bouton } from "@/components/ui/Bouton";
import { useCatalog } from "@/lib/catalog";
import { GROUPS, type GroupId } from "@/lib/foodGroups";
import { fold } from "@/lib/normalize";
import { GROUP_SHORT, groupDot, groupVars, recipeGroups } from "@/lib/plate";
import { recipeArt } from "@/lib/recipeArt";
import { cookedShort, timeLabel } from "@/lib/recipeLabels";
import { RECIPE_TYPE_LABELS, findDuplicate, useRecipes, type Recipe, type RecipeType } from "@/lib/recipes";
import { copySharedRecipe, useSharedRecipes, type SharedRecipe } from "@/lib/sharing";
import { DESKTOP, useMediaQuery } from "@/lib/useMediaQuery";
import { cookStats, useWeeks } from "@/lib/weeks";
import styles from "./recettes.module.css";

type Sort = "title" | "added" | "used";
const SORTS: Record<Sort, string> = {
  title: "ordre alphabétique",
  added: "date d’ajout",
  used: "utilisation",
};
/** The two ways of each sort: [ascending, descending] (`desc` picks the second). */
const ORDERS: Record<Sort, [string, string]> = {
  title: ["A → Z", "Z → A"],
  added: ["moins récentes d’abord", "plus récentes d’abord"],
  used: ["moins récentes d’abord", "plus récentes d’abord"],
};
const TYPE_CHIPS: [RecipeType, string][] = [
  ["entree", "Entrées"],
  ["plat", "Plats"],
  ["dessert", "Desserts"],
];
const TIMES = [15, 30, 60] as const;

const created = (r: Recipe) => r.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER; // just added: not yet stamped

/** Deterministic shuffle for « Aléatoire » (mobile). */
function shuffled<T>(list: T[], seed: number) {
  const out = [...list];
  let s = seed;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A dropdown of filter options (« Dans l'assiette », « Temps »): a button and a small panel. */
function FilterMenu({ label, active, children }: { label: string; active: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div className={styles.filterMenu} ref={ref}>
      <button
        type="button"
        className={`${styles.chip} ${styles.chipMenu}`}
        aria-expanded={open}
        aria-pressed={active}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
        <Icon name="chevron_bas" size={16} />
      </button>
      {open && (
        <div className={styles.filterPanel} role="group" aria-label={label}>
          {children}
        </div>
      )}
    </div>
  );
}

export function RecipesScreen() {
  const householdId = useHouseholdId();
  const recipes = useRecipes(householdId);
  const catalog = useCatalog();
  const weeks = useWeeks(householdId);
  const desktop = useMediaQuery(DESKTOP);
  const stats = useMemo(() => cookStats(weeks), [weeks]);
  const groups = useMemo(() => recipeGroups(recipes, catalog), [recipes, catalog]);

  const [query, setQuery] = useState("");
  const [type, setType] = useState<RecipeType | null>(null);
  const [plate, setPlate] = useState<GroupId[]>([]);
  const [maxTime, setMaxTime] = useState<number | null>(null);
  const [todoOnly, setTodoOnly] = useState(false);
  // Default: the recipes not cooked for the longest time first
  const [sort, setSort] = useState<Sort>("used");
  const [desc, setDesc] = useState(false);
  const [seed, setSeed] = useState(0);
  // « Mes recettes » / « Toutes »: Toutes adds the recipes other households share
  const [scope, setScope] = useState<"mes" | "toutes">("toutes");
  const sharedAll = useSharedRecipes(householdId);

  const all = useMemo(() => recipes ?? [], [recipes]);
  // Other households' recipes, minus those close to one already in the catalogue, once each.
  const others = useMemo(() => {
    const seen = new Set<string>();
    return (sharedAll ?? [])
      .filter((r) => {
        if (findDuplicate(r.title, all, null, [])) return false;
        const k = fold(r.title);
        if (seen.has(k)) return false; // the same recipe shared by two households: once
        seen.add(k);
        return true;
      })
      .sort((a, b) => a.title.localeCompare(b.title, "fr", { sensitivity: "base" }));
  }, [sharedAll, all]);
  const withOthers = scope === "toutes" && others.length > 0;
  // A type chip shows only when the recipes in view have that type (or it is the one selected).
  const typesInView = new Set([...all, ...(withOthers ? others : [])].map((r) => r.type));
  const othersShown = useMemo(() => {
    if (!withOthers) return [];
    const q = fold(query.trim());
    return others.filter((r) => {
      if (type && r.type !== type) return false;
      if (maxTime && (r.timeMinutes == null || r.timeMinutes > maxTime)) return false;
      return !q || fold(r.title).includes(q) || r.ingredients.some((i) => fold(i.name).includes(q));
    });
  }, [withOthers, others, query, type, maxTime]);
  const todoCount = all.filter((r) => r.status === "todo").length;

  const list = useMemo(() => {
    const q = fold(query.trim());
    let out = (recipes ?? []).filter((r) => {
      if (todoOnly && r.status !== "todo") return false;
      if (type && r.type !== type) return false;
      if (plate.length && !plate.some((g) => groups.get(r.id)?.includes(g))) return false;
      if (maxTime && (r.timeMinutes == null || r.timeMinutes > maxTime)) return false;
      return !q || fold(r.title).includes(q) || r.ingredients.some((i) => fold(i.name).includes(q));
    });
    const byTitle = (a: Recipe, b: Recipe) => a.title.localeCompare(b.title, "fr", { sensitivity: "base" });
    const last = (r: Recipe) => stats.get(r.id)?.last ?? "";
    const flip = desc ? -1 : 1;
    out = out.sort((a, b) => {
      if (sort === "title") return flip * byTitle(a, b);
      if (sort === "added") return flip * (created(a) - created(b)) || byTitle(a, b);
      // used: by the last time cooked; a recipe never cooked comes last either way
      const la = last(a);
      const lb = last(b);
      if (!la || !lb) return la ? -1 : lb ? 1 : byTitle(a, b);
      return flip * la.localeCompare(lb) || byTitle(a, b);
    });
    return seed ? shuffled(out, seed) : out;
  }, [recipes, query, type, plate, maxTime, todoOnly, sort, desc, stats, groups, seed]);

  const togglePlate = (g: GroupId) => setPlate((p) => (p.includes(g) ? p.filter((x) => x !== g) : [...p, g]));
  const filtered = !!(type || plate.length || maxTime || todoOnly || query.trim());

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>
          Recettes
          {recipes && <span className={styles.titleCount}>{all.length}</span>}
        </h1>
        {desktop && (
          <label className={styles.search}>
            <Icon name="chercher" size={18} />
            <span className={styles.srOnly}>Chercher une recette</span>
            <input
              type="search"
              placeholder="Chercher une recette, un ingrédient…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        )}
        {desktop ? (
          <Bouton variante="primaire" icone="ajouter" href="/recettes/nouvelle">
            Nouvelle recette
          </Bouton>
        ) : (
          <Link href="/recettes/nouvelle" className={styles.newRound} aria-label="Nouvelle recette">
            <Icon name="ajouter" size={24} />
          </Link>
        )}
      </header>

      {!desktop && (
        <div className={styles.searchRow}>
          <label className={styles.search}>
            <Icon name="chercher" size={18} />
            <span className={styles.srOnly}>Chercher une recette</span>
            <input type="search" placeholder="Chercher une recette…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <button
            type="button"
            className={styles.randomButton}
            aria-label="Aléatoire : mélanger les recettes"
            onClick={() => setSeed(Math.floor(Math.random() * 2147483646) + 1)}
          >
            <Icon name="melanger" size={20} />
          </button>
        </div>
      )}

      <div className={styles.filters} role="group" aria-label="Filtrer les recettes">
        {others.length > 0 && (
          <>
            <div className={styles.scope} role="radiogroup" aria-label="Recettes affichées">
              {(
                [
                  ["mes", "Mes recettes"],
                  ["toutes", "Toutes"],
                ] as const
              ).map(([v, label]) => (
                <label key={v} className={styles.scopeOption}>
                  <input type="radio" name="recettes-portee" value={v} checked={scope === v} onChange={() => setScope(v)} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <span className={styles.filterRule} aria-hidden="true" />
          </>
        )}
        <button
          type="button"
          className={`${styles.chip} ${styles.chipAll}`}
          aria-pressed={!type && !plate.length && !todoOnly && !maxTime}
          onClick={() => {
            setType(null);
            setPlate([]);
            setMaxTime(null);
            setTodoOnly(false);
          }}
        >
          Toutes
        </button>
        {desktop ? (
          <>
            {TYPE_CHIPS.filter(([t]) => typesInView.has(t) || type === t).map(([t, label]) => (
              <button key={t} type="button" className={styles.chip} aria-pressed={type === t} onClick={() => setType(type === t ? null : t)}>
                {label}
              </button>
            ))}
            <span className={styles.filterRule} aria-hidden="true" />
            <FilterMenu label={plate.length ? `Dans l’assiette · ${plate.length}` : "Dans l’assiette"} active={plate.length > 0}>
              {GROUPS.map((g) => (
                <label key={g.id} className={styles.filterOption}>
                  <input type="checkbox" checked={plate.includes(g.id)} onChange={() => togglePlate(g.id)} />
                  <span className={styles.filterDot} style={{ background: groupDot(g.id) }} />
                  {GROUP_SHORT[g.id]}
                </label>
              ))}
            </FilterMenu>
            <FilterMenu label={maxTime ? `≤ ${timeLabel(maxTime)}` : "Temps"} active={maxTime != null}>
              {[null, ...TIMES].map((t) => (
                <label key={t ?? "all"} className={styles.filterOption}>
                  <input type="radio" name="temps" checked={maxTime === t} onChange={() => setMaxTime(t)} />
                  {t ? `${timeLabel(t)} ou moins` : "Peu importe"}
                </label>
              ))}
            </FilterMenu>
          </>
        ) : (
          GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`${styles.chip} ${styles.chipGroup}`}
              style={groupVars(g.id)}
              aria-pressed={plate.includes(g.id)}
              onClick={() => togglePlate(g.id)}
            >
              {GROUP_SHORT[g.id]}
            </button>
          ))
        )}
        {todoCount > 0 && (
          <button type="button" className={`${styles.chip} ${styles.chipTodo}`} aria-pressed={todoOnly} onClick={() => setTodoOnly((t) => !t)}>
            <span className={styles.todoDot} aria-hidden="true" />À compléter · {todoCount}
          </button>
        )}
        {desktop && (
          <label className={styles.sort}>
            <span>Tri :</span>
            <select
              value={sort}
              onChange={(e) => {
                const next = e.target.value as Sort;
                setSort(next);
                setDesc(next === "added"); // date d’ajout: the newest first
                setSeed(0);
              }}
            >
              {(Object.keys(SORTS) as Sort[]).map((k) => (
                <option key={k} value={k}>
                  {SORTS[k]}
                </option>
              ))}
            </select>
            <Icon name="chevron_bas" size={16} />
          </label>
        )}
        {desktop && (
          <button
            type="button"
            className={`${styles.sortOrder} kd-hit`}
            aria-label={`Ordre : ${ORDERS[sort][desc ? 1 : 0]}. Inverser`}
            onClick={() => {
              setDesc((d) => !d);
              setSeed(0);
            }}
          >
            {ORDERS[sort][desc ? 1 : 0]}
          </button>
        )}
      </div>

      {!desktop && recipes && (
        <p className={styles.count} aria-live="polite">
          {list.length} recette{list.length > 1 ? "s" : ""}
        </p>
      )}
      {desktop && filtered && recipes && (
        <p className={styles.srOnly} aria-live="polite">
          {list.length} recette{list.length > 1 ? "s" : ""}
        </p>
      )}

      {recipes === null ? (
        <LoadingCards label="Chargement du catalogue…" />
      ) : list.length ? (
        <ul className={styles.grid}>
          {list.map((r) => {
            const g = groups.get(r.id) ?? [];
            const time = timeLabel(r.timeMinutes);
            return (
              <li key={r.id}>
                <Link href={`/recettes/${r.id}`} className={styles.card} data-recipe={r.id}>
                  <span className={styles.cardImage}>
                    <RecipeImage art={recipeArt(r, catalog)} photo={r.photo} sizes="(min-width: 900px) 260px, 45vw" className={styles.cardArt} />
                    <span className={styles.badges}>
                      {time && <span className={styles.badge}>{time}</span>}
                      {r.status === "todo" && <span className={`${styles.badge} ${styles.badgeTodo}`}>à compléter</span>}
                    </span>
                  </span>
                  {desktop && (
                    <span className={styles.cardMeta}>
                      <span>{RECIPE_TYPE_LABELS[r.type]}</span>
                      <Dots groups={g} />
                    </span>
                  )}
                  <span className={styles.cardTitle}>{r.title}</span>
                  <span className={styles.cardWhen}>
                    {!desktop && <Dots groups={g} />}
                    {desktop ? cookedShort(stats, r.id) : cookedShort(stats, r.id).replace(/^cuisinée /, "")}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={styles.empty}>
          {all.length === 0 ? (
            <>
              <p className={styles.emptyTitle}>Ton catalogue est encore vide.</p>
              <p>Ajoute ta première recette avec « Nouvelle recette ».</p>
            </>
          ) : (
            <>
              <p className={styles.emptyTitle}>Aucune recette ne correspond.</p>
              <p>Essaie un autre mot ou enlève un filtre.</p>
            </>
          )}
        </div>
      )}

      {recipes && othersShown.length > 0 && <SharedRecipes householdId={householdId} list={othersShown} desktop={desktop} />}
    </div>
  );
}

/**
 * « Recettes des autres foyers »: the recipes other households share (Réglages › Mon foyer), minus
 * those close to one already in the catalogue. « Ajouter » copies one into the household and opens it.
 */
function SharedRecipes({ householdId, list, desktop }: { householdId: string; list: SharedRecipe[]; desktop: boolean }) {
  const catalog = useCatalog();
  const router = useRouter();
  const [adding, setAdding] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  if (!list.length) return null;

  async function add(r: SharedRecipe) {
    setAdding(r.id);
    setFailed(false);
    try {
      const id = await copySharedRecipe(householdId, r);
      router.push(`/recettes/${id}`);
    } catch {
      setFailed(true);
      setAdding(null);
    }
  }

  return (
    <section className={styles.shared} aria-labelledby="autres-foyers-titre">
      <div className={styles.sharedHead}>
        <h2 id="autres-foyers-titre" className={styles.sharedTitle}>
          Recettes des autres foyers
          <span className={styles.titleCount}>{list.length}</span>
        </h2>
        <p className={styles.sharedNote}>Partagées par d’autres foyers. Ajoute celles qui te plaisent à ton catalogue.</p>
      </div>
      {failed && (
        <p className={styles.sharedError} role="alert">
          Ça n’a pas abouti. Réessaie dans un instant.
        </p>
      )}
      <ul className={styles.grid}>
        {list.map((r) => {
          const time = timeLabel(r.timeMinutes);
          return (
            <li key={`${r.householdId}/${r.id}`} className={styles.card}>
              <span className={styles.cardImage}>
                <RecipeImage art={recipeArt(r, catalog)} photo={r.photo} sizes="(min-width: 900px) 260px, 45vw" className={styles.cardArt} />
                {time && (
                  <span className={styles.badges}>
                    <span className={styles.badge}>{time}</span>
                  </span>
                )}
              </span>
              {desktop && (
                <span className={styles.cardMeta}>
                  <span>{RECIPE_TYPE_LABELS[r.type]}</span>
                </span>
              )}
              <span className={styles.cardTitle}>{r.title}</span>
              <Bouton
                variante="doux"
                taille="S"
                icone="ajouter"
                className={styles.sharedAdd}
                onClick={() => add(r)}
                disabled={adding !== null}
                aria-label={`Ajouter « ${r.title} » à mes recettes`}
              >
                {adding === r.id ? "Ajout…" : "Ajouter"}
              </Bouton>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Dots({ groups }: { groups: GroupId[] }) {
  if (!groups.length) return null;
  return (
    <span className={styles.dots} role="img" aria-label={groups.map((g) => GROUP_SHORT[g].toLowerCase()).join(", ")}>
      {groups.map((g) => (
        <span key={g} style={{ background: groupDot(g) }} />
      ))}
    </span>
  );
}
