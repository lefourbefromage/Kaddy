"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useHousehold, useHouseholdId } from "@/components/HouseholdProvider";
import { Icon } from "@/components/icons/Icon";
import { useCatalog } from "@/lib/catalog";
import { GROUPS, type GroupId } from "@/lib/foodGroups";
import { aisleOf, useHouseholdIngredients } from "@/lib/ingredients";
import { leftoverPeople } from "@/lib/kaddy";
import { recipeArt } from "@/lib/recipeArt";
import { DEFAULT_SERVINGS, useRecipes, type Recipe } from "@/lib/recipes";
import { DESKTOP, useMediaQuery } from "@/lib/useMediaQuery";
import {
  ALL_SLOTS,
  DAYS,
  DAY_LABELS,
  DEFAULT_LEFTOVER_SERVINGS,
  MEALS,
  addDish,
  clearSlot,
  cookStats,
  dateOf,
  dayMonth,
  getSlot,
  isoDate,
  leftoverOf,
  mondayOf,
  mealDishes,
  moveDish,
  moveSlot,
  parseSlotKey,
  recipeIdsOf,
  relativeWeek,
  removeDish,
  setDishDone,
  setSlot,
  setSlotDone,
  setSlotServings,
  shiftWeek,
  slotIndex,
  slotKey,
  slotRecipeIds,
  slotTitle,
  todayIso,
  useWeeks,
  weekIdOf,
  weekRange,
  weekTitle,
  type Day,
  type Dish,
  type SlotRef,
} from "@/lib/weeks";
import { AddPicker, type LeftoverSource } from "./AddPicker";
import { Bilan, CeSoir, type BilanData } from "./Bilan";
import { MealCell, type CellActions } from "./MealCell";
import { ChooseSheet, SlotPicker } from "./MenuDialogs";
import type { ShareMeal, ShareWeek } from "./menuImage";
import { RecipesPanel } from "./RecipesPanel";
import { ShareMenuButton } from "./ShareMenuButton";
import { recipeGroups, shortSlot, slotEtiquette, sortedDishes } from "./menuModel";
import styles from "./menu.module.css";

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const PANEL_KEY = "kaddy.menu.recettes";
/** Width of the Menu below which the Recettes panel floats over the week instead of narrowing it:
 *  room for 7 day columns of 100px + the meal labels (744px), the gap and the 240px panel. */
const PANEL_ROOM = 1008;

export function MenuScreen() {
  const householdId = useHouseholdId();
  const router = useRouter();
  const household = useHousehold();
  const defaultServings = (household.status === "signedIn" && household.household?.defaultServings) || DEFAULT_SERVINGS;
  const recipes = useRecipes(householdId);
  const weeks = useWeeks(householdId);
  const catalog = useCatalog();
  const ownIngredients = useHouseholdIngredients(householdId);
  const desktop = useMediaQuery(DESKTOP);

  const thisWeek = weekIdOf(new Date());
  const today = todayIso();
  const todayDay = DAYS.find((d) => isoDate(dateOf(thisWeek, d)) === today) ?? "mon";
  const [weekId, setWeekId] = useState(thisWeek);
  const [panelOpen, setPanelOpen] = useState(true);
  // Medium screens: the panel is a drawer over the week, opened on demand, hidden while a recipe is dragged out of it
  const screenRef = useRef<HTMLDivElement>(null);
  const [roomy, setRoomy] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [draggingOut, setDraggingOut] = useState(false);
  const [picker, setPicker] = useState<string | null>(null); // desktop: slotKey of the open « Ajouter »
  const [choose, setChoose] = useState<{ ref: SlotRef | null } | null>(null); // mobile sheet
  const [placing, setPlacing] = useState<Dish | null>(null); // a recipe chosen without a meal
  // « Déplacer… »: a leftover (no index) or one dish of a meal
  const [moving, setMoving] = useState<{ ref: SlotRef; index?: number } | null>(null);
  const [announce, setAnnounce] = useState("");

  useEffect(() => {
    // Restores the « Recettes » panel as it was left (open by default).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (localStorage.getItem(PANEL_KEY) === "0") setPanelOpen(false);
  }, []);
  useEffect(() => {
    const el = screenRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setRoomy(entry.contentRect.width >= PANEL_ROOM));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!drawer) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) setDrawer(false);
    };
    const end = () => setDraggingOut(false);
    document.addEventListener("keydown", key);
    document.addEventListener("dragend", end);
    document.addEventListener("drop", end);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("dragend", end);
      document.removeEventListener("drop", end);
    };
  }, [drawer]);
  const togglePanel = () => {
    if (!roomy) {
      setDrawer((d) => !d);
      return;
    }
    setPanelOpen((o) => {
      localStorage.setItem(PANEL_KEY, o ? "0" : "1");
      return !o;
    });
  };
  const inlinePanel = desktop && roomy && panelOpen;
  const floatingPanel = desktop && !roomy && drawer;

  const recipesById = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes]);
  const groups = useMemo(() => recipeGroups(recipes, catalog), [recipes, catalog]);
  const stats = useMemo(() => cookStats(weeks), [weeks]);
  const artOf = useCallback((r: Recipe) => recipeArt(r, catalog), [catalog]);
  const week = weeks?.get(weekId);
  const nextWeek = weeks?.get(shiftWeek(weekId, 1));
  const people = useMemo(() => leftoverPeople(week, nextWeek), [week, nextWeek]);
  const titleOf = useCallback((id: string) => recipesById.get(id)?.title, [recipesById]);
  const filled = ALL_SLOTS.filter((r) => getSlot(week, r)).length;

  const goToWeek = (id: string) => {
    setWeekId(id);
    setPicker(null);
  };
  const say = (text: string) => setAnnounce(text);

  // ---- Writes ----
  const addTo = (ref: SlotRef, dish: Dish, wk = weekId) => {
    addDish(householdId, wk, weeks?.get(wk), ref, dish);
    const name = "name" in dish ? dish.name : (titleOf(dish.recipeId) ?? "");
    say(`${name} ajouté : ${DAY_LABELS[ref.day]} ${ref.meal === "lunch" ? "midi" : "soir"}`);
  };
  const addLeftover = (ref: SlotRef, s: LeftoverSource) => {
    setSlot(householdId, weekId, ref, { kind: "leftover", recipeId: s.recipeId, of: s.of, servings: DEFAULT_LEFTOVER_SERVINGS });
    say(`Reste de ${s.title} ajouté`);
  };
  const actionsFor = (ref: SlotRef): CellActions => ({
    onOpenRecipe: (id) => router.push(`/recettes/${id}?depuis=menu`),
    onToggleDish: (i) => {
      const s = getSlot(week, ref);
      const done = s?.kind === "meal" ? !!mealDishes(s)[i]?.done : !!s?.done;
      setDishDone(householdId, weekId, week, ref, i, !done);
    },
    onMealDone: (done) => {
      setSlotDone(householdId, weekId, week, ref, done);
      if (done) say(`${slotTitle(getSlot(week, ref), titleOf)} : cuisiné`);
    },
    onAskMove: (index) => setMoving({ ref, index }),
    onAdd: () => (desktop ? setPicker(slotKey(ref)) : setChoose({ ref })),
    onRemoveDish: (i) => removeDish(householdId, weekId, week, ref, i),
    onClear: () => clearSlot(householdId, weekId, ref),
    onServings: (n) => setSlotServings(householdId, weekId, ref, n),
    onDropSlot: (from) => moveSlot(householdId, weekId, week, from, ref),
    onDropDish: (from, i) => moveDish(householdId, weekId, week, from, i, ref),
    onDropRecipe: (id) => addTo(ref, { recipeId: id }),
  });

  // The dishes earlier in the week, most recent first; on Monday, last week's Sunday too.
  const leftoverSourcesFor = (ref: SlotRef): LeftoverSource[] => {
    const from = (wk: string, r: SlotRef, when: string): LeftoverSource[] =>
      recipeIdsOf(getSlot(weeks?.get(wk), r)).flatMap((id) => {
        const recipe = recipesById.get(id);
        return recipe ? [{ recipeId: id, title: recipe.title, of: leftoverOf(wk, r, weekId), when }] : [];
      });
    const here = ALL_SLOTS.filter((r) => slotIndex(r) < slotIndex(ref))
      .reverse()
      .flatMap((r) => from(weekId, r, capitalize(shortSlot(r))));
    if (ref.day !== "mon") return here.slice(0, 4);
    const prev = shiftWeek(weekId, -1);
    const sunday = dayMonth.format(dateOf(prev, "sun"));
    return (["dinner", "lunch"] as const).flatMap((meal) =>
      from(prev, { day: "sun", meal }, `Dimanche ${sunday} ${meal === "lunch" ? "midi" : "soir"}`),
    );
  };

  const sourceLabelOf = (ref: SlotRef) => {
    const s = getSlot(week, ref);
    if (s?.kind !== "leftover") return null;
    return shortSlot(parseSlotKey(s.of.includes("/") ? s.of.split("/")[1] : s.of));
  };
  const peopleOf = (ref: SlotRef) => {
    const out = new Map<string, number>();
    for (const id of recipeIdsOf(getSlot(week, ref))) {
      const n = people.get(`${slotKey(ref)}|${id}`);
      if (n) out.set(id, n);
    }
    return out;
  };

  // ---- Summary ----
  const bilan: BilanData = useMemo(() => {
    const groupCounts = Object.fromEntries(GROUPS.map((g) => [g.id, 0])) as Record<GroupId, number>;
    const meals = new Set<string>();
    const unknown = new Set<string>();
    let dishes = 0;
    let leftovers = 0;
    for (const ref of ALL_SLOTS) {
      const slot = getSlot(week, ref);
      if (!slot) continue;
      if (slot.kind === "leftover") {
        leftovers++;
        continue;
      }
      for (const dish of slot.dishes) {
        if ("name" in dish) {
          meals.add(`nom:${dish.name.toLowerCase()}`);
          continue;
        }
        meals.add(dish.recipeId);
        const recipe = recipesById.get(dish.recipeId);
        if (!recipe) continue;
        dishes++;
        (groups.get(recipe.id) ?? []).forEach((g) => groupCounts[g]++);
        if (catalog && ownIngredients) {
          for (const ing of recipe.ingredients) if (!aisleOf(ing.key, ownIngredients, catalog)) unknown.add(ing.key);
        }
      }
    }
    const start = mondayOf(weekId).getTime() - 12 * 36e5;
    const end = start + 7 * 864e5;
    const newRecipes = (recipes ?? []).filter((r) => {
      const t = r.createdAt?.toMillis();
      return t != null && t >= start && t < end;
    }).length;
    return { dishes, groupCounts, newRecipes, toClassify: unknown.size, different: meals.size, leftovers, filled };
  }, [week, weekId, recipes, recipesById, groups, catalog, ownIngredients, filled]);

  // ---- Ce soir (always today, whatever week is shown) ----
  const tonightRef: SlotRef = { day: todayDay, meal: "dinner" };
  const tonight = getSlot(weeks?.get(thisWeek), tonightRef);
  const tonightIds = slotRecipeIds(tonight);
  const tonightGroups = GROUPS.map((g) => g.id).filter((g) => tonightIds.some((id) => groups.get(id)?.includes(g)));
  const tonightMain = tonight?.kind === "meal" ? sortedDishes(tonight.dishes, recipesById).find(({ dish }) => "recipeId" in dish) : null;
  const tonightRecipe = tonight?.kind === "leftover" ? tonight.recipeId : tonightMain ? (tonightMain.dish as { recipeId: string }).recipeId : null;

  // ---- Share picture ----
  const shareWeek: ShareWeek = useMemo(() => {
    const meal = (ref: SlotRef): ShareMeal => {
      const slot = getSlot(week, ref);
      if (!slot) return { kind: "empty" };
      return { kind: slot.kind === "leftover" ? "leftover" : "dish", name: slotTitle(slot, titleOf) };
    };
    return {
      subtitle: weekTitle(weekId),
      days: DAYS.map((day) => {
        const ids = MEALS.flatMap((m) => slotRecipeIds(getSlot(week, { day, meal: m })));
        return {
          day,
          name: capitalize(DAY_LABELS[day]),
          date: dateOf(weekId, day).getDate(),
          groups: GROUPS.map((g) => g.id).filter((g) => ids.some((id) => groups.get(id)?.includes(g))),
          lunch: meal({ day, meal: "lunch" }),
          dinner: meal({ day, meal: "dinner" }),
        };
      }),
    };
  }, [week, weekId, titleOf, groups]);

  // ---- Mobile: day strip follows the scroll, tap scrolls to the day ----
  const [visibleDay, setVisibleDay] = useState<Day>(todayDay);
  const dayRefs = useRef(new Map<Day, HTMLElement>());
  useEffect(() => {
    if (desktop) return;
    // Entries only report the sections that changed: keep every section's state, pick the first visible.
    const visible = new Set<Day>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const day = (e.target as HTMLElement).dataset.day as Day;
          if (e.isIntersecting) visible.add(day);
          else visible.delete(day);
        }
        const first = DAYS.find((d) => visible.has(d));
        if (first) setVisibleDay(first);
      },
      { rootMargin: "-190px 0px -55% 0px" },
    );
    dayRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [desktop, weekId, weeks]);
  const scrolledFor = useRef<string | null>(null);
  useEffect(() => {
    // On open (and when coming back to this week), the list starts at today.
    if (desktop || window.matchMedia(DESKTOP).matches || !weeks || scrolledFor.current === weekId) return;
    scrolledFor.current = weekId;
    const el = dayRefs.current.get(weekId === thisWeek ? todayDay : "mon");
    if (weekId === thisWeek && todayDay !== "mon") el?.scrollIntoView({ block: "start" });
    else window.scrollTo({ top: 0 });
  }, [desktop, weeks, weekId, thisWeek, todayDay]);
  const goToDay = (day: Day) => {
    setVisibleDay(day);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    dayRefs.current.get(day)?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  };

  const subtitleCount = `${filled} repas sur 14`;
  const weekNav = (
    <div className={styles.weekNav} role="group" aria-label="Semaine affichée">
      <button type="button" className={`${styles.weekArrow} kd-hit`} aria-label="Semaine précédente" onClick={() => goToWeek(shiftWeek(weekId, -1))}>
        <Icon name="chevron_gauche" size={18} />
      </button>
      <span className={styles.weekLabel} aria-live="polite">
        {relativeWeek(weekId)}
      </span>
      <button type="button" className={`${styles.weekArrow} kd-hit`} aria-label="Semaine suivante" onClick={() => goToWeek(shiftWeek(weekId, 1))}>
        <Icon name="chevron_droite" size={18} />
      </button>
    </div>
  );
  const share = (
    <ShareMenuButton
      week={shareWeek}
      filename={`menu-${isoDate(mondayOf(weekId))}.png`}
      ready={recipes != null && weeks != null}
      compact={!desktop}
    />
  );

  const cell = (ref: SlotRef, layout: "desktop" | "mobile") => {
    const key = slotKey(ref);
    return (
      <MealCell
        key={`${weekId}/${key}`}
        layout={layout}
        slotRef={ref}
        past={isoDate(dateOf(weekId, ref.day)) < today}
        cookable={isoDate(dateOf(weekId, ref.day)) <= today}
        slot={getSlot(week, ref)}
        recipesById={recipesById}
        groups={groups}
        defaultServings={defaultServings}
        leftoverPeople={peopleOf(ref)}
        sourceLabel={sourceLabelOf(ref)}
        picker={
          layout === "desktop" && picker === key ? (
            <AddPicker
              etiquette={slotEtiquette(weekId, ref)}
              recipes={recipes ?? []}
              groups={groups}
              stats={stats}
              artOf={artOf}
              leftovers={getSlot(week, ref) ? [] : leftoverSourcesFor(ref)}
              onRecipe={(id) => {
                setPicker(null);
                addTo(ref, { recipeId: id });
              }}
              onName={(name) => {
                setPicker(null);
                addTo(ref, { name });
              }}
              onLeftover={(s) => {
                setPicker(null);
                addLeftover(ref, s);
              }}
              onCreate={() => router.push(`/recettes/nouvelle?semaine=${weekId}&jour=${ref.day}&repas=${ref.meal}`)}
              onClose={() => setPicker(null)}
            />
          ) : undefined
        }
        {...actionsFor(ref)}
      />
    );
  };

  const panel = (
        <aside
          className={`${styles.panel} ${floatingPanel ? styles.panelFloating : ""} ${floatingPanel && draggingOut ? styles.panelDragging : ""}`}
          aria-label="Recettes"
          onDragStartCapture={floatingPanel ? () => setDraggingOut(true) : undefined}
        >
          {floatingPanel && (
            <button type="button" className={`${styles.panelClose} kd-hit`} aria-label="Fermer les recettes" onClick={() => setDrawer(false)}>
              <Icon name="fermer" size={18} />
            </button>
          )}
          <RecipesPanel
            mode="panel"
            recipes={recipes ?? []}
            groups={groups}
            stats={stats}
            artOf={artOf}
            onPick={(r) => setPlacing({ recipeId: r.id })}
          />
        </aside>
  );

  const chooseRef = choose?.ref ?? null;

  return (
    <div ref={screenRef} className={`${styles.screen} ${inlinePanel ? styles.withPanel : ""}`}>
      <div className={styles.main}>
        <header className={styles.header}>
          <div className={styles.titleBlock}>
            <h1 className={styles.title}>Menu</h1>
            <p className={styles.subtitle}>
              {desktop ? `${weekTitle(weekId)} · ${subtitleCount}` : `${weekRange(weekId)} · ${subtitleCount}`}
            </p>
          </div>
          {desktop && (
            <div className={styles.toolbar}>
              {weekNav}
              {share}
              <button type="button" className={styles.toolButton} aria-pressed={roomy ? panelOpen : drawer} onClick={togglePanel}>
                <Icon name="recettes" size={18} />
                Recettes
              </button>
            </div>
          )}
        </header>

        {!desktop && (
          <div className={styles.sticky}>
            <div className={styles.stickyRow}>
              {weekNav}
              <button type="button" className={styles.roundButton} aria-label="Chercher une recette" onClick={() => setChoose({ ref: null })}>
                <Icon name="chercher" size={20} />
              </button>
              {share}
            </div>
            <div className={styles.dayStrip} role="group" aria-label="Aller au jour">
              {DAYS.map((day) => {
                const date = dateOf(weekId, day);
                const isToday = isoDate(date) === today;
                return (
                  <button
                    key={day}
                    type="button"
                    className={`${styles.dayChip} ${isToday ? styles.dayChipToday : ""} ${visibleDay === day ? styles.dayChipOn : ""}`}
                    aria-current={visibleDay === day ? "true" : undefined}
                    aria-label={`${capitalize(DAY_LABELS[day])} ${dayMonth.format(date)}${isToday ? ", aujourd’hui" : ""}`}
                    onClick={() => goToDay(day)}
                  >
                    <span className={styles.dayChipName}>{DAY_LABELS[day].slice(0, 3)}</span>
                    <span className={styles.dayChipNum}>{date.getDate()}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {desktop ? (
          <div className={styles.agendaWrap}>
          <div className={styles.agenda} role="grid" aria-label={`Menu, ${weekTitle(weekId).toLowerCase()}`}>
            <div role="row" className={styles.agendaHead}>
              <span role="columnheader" className={styles.mealLabelCorner} />
              {DAYS.map((day) => {
                const date = dateOf(weekId, day);
                const isToday = isoDate(date) === today;
                return (
                  <span
                    key={day}
                    role="columnheader"
                    className={styles.dayHead}
                    aria-label={`${capitalize(DAY_LABELS[day])} ${dayMonth.format(date)}${isToday ? ", aujourd’hui" : ""}`}
                  >
                    <span className={isToday ? styles.todayPill : undefined}>
                      {DAY_LABELS[day].slice(0, 3)} {date.getDate()}
                    </span>
                  </span>
                );
              })}
            </div>
            {MEALS.map((meal) => (
              <div key={meal} role="row" className={styles.agendaRow}>
                <span role="rowheader" className={styles.mealLabel}>
                  {meal === "lunch" ? "midi" : "soir"}
                </span>
                {DAYS.map((day) => (
                  <div
                    key={day}
                    role="gridcell"
                    className={`${styles.agendaCell} ${isoDate(dateOf(weekId, day)) === today ? styles.agendaToday : ""}`}
                    aria-label={`${capitalize(DAY_LABELS[day])} ${meal === "lunch" ? "midi" : "soir"}`}
                  >
                    {cell({ day, meal }, "desktop")}
                  </div>
                ))}
              </div>
            ))}
          </div>
          </div>
        ) : (
          <div className={styles.days}>
            {DAYS.map((day) => {
              const date = dateOf(weekId, day);
              const isToday = isoDate(date) === today;
              return (
                <section
                  key={day}
                  data-day={day}
                  ref={(el) => {
                    if (el) dayRefs.current.set(day, el);
                    else dayRefs.current.delete(day);
                  }}
                  className={`${styles.day} ${isToday ? styles.dayToday : ""}`}
                  aria-labelledby={`jour-${day}`}
                >
                  <h2 id={`jour-${day}`} className={styles.dayTitle}>
                    {DAY_LABELS[day]} {date.getDate()}
                    {isToday && " · aujourd’hui"}
                  </h2>
                  {MEALS.map((meal) => (
                    <div key={meal} className={styles.dayMeal}>
                      <span className={styles.mealLabel}>{meal === "lunch" ? "midi" : "soir"}</span>
                      {cell({ day, meal }, "mobile")}
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        )}

        <div className={styles.bottom}>
          <Bilan data={bilan} />
          <CeSoir
            title={tonight ? slotTitle(tonight, titleOf) : null}
            groups={tonightGroups}
            onRecipe={tonightRecipe ? () => router.push(`/recettes/${tonightRecipe}?depuis=menu`) : undefined}
            onAdd={() => {
              goToWeek(thisWeek);
              if (desktop) setPicker(slotKey(tonightRef));
              else setChoose({ ref: tonightRef });
            }}
          />
        </div>
      </div>

      {(inlinePanel || floatingPanel) &&
        // the drawer is fixed to the window: out of the page, whose containers would hold it
        (floatingPanel ? createPortal(panel, document.body) : panel)}

      <span className={styles.srOnly} role="status" aria-live="polite">
        {announce}
      </span>

      {choose && (
        <ChooseSheet etiquette={chooseRef ? slotEtiquette(weekId, chooseRef) : "Ajouter au menu"} onClose={() => setChoose(null)}>
          <RecipesPanel
            mode="sheet"
            recipes={recipes ?? []}
            groups={groups}
            stats={stats}
            artOf={artOf}
            onPick={(r) => {
              setChoose(null);
              if (chooseRef) addTo(chooseRef, { recipeId: r.id });
              else setPlacing({ recipeId: r.id });
            }}
            leftovers={
              chooseRef && !getSlot(week, chooseRef) && leftoverSourcesFor(chooseRef).length
                ? {
                    count: leftoverSourcesFor(chooseRef).length,
                    rows: (q) =>
                      leftoverSourcesFor(chooseRef)
                        .filter((s) => !q.trim() || s.title.toLowerCase().includes(q.trim().toLowerCase()))
                        .map((s) => (
                    <li key={`${s.of}|${s.recipeId}`} className={styles.recipeRow}>
                      <button
                        type="button"
                        className={styles.recipeButton}
                        onClick={() => {
                          setChoose(null);
                          addLeftover(chooseRef, s);
                        }}
                      >
                        <span className={styles.leftoverIcon}>
                          <Icon name="reste" variant="full" size={18} />
                        </span>
                        <span className={styles.recipeText}>
                          <span className={styles.recipeTitle}>Reste : {s.title}</span>
                          <span className={styles.recipeWhen}>{s.when}</span>
                        </span>
                        <span className={styles.plusRound} aria-hidden="true">
                          <Icon name="ajouter" size={18} />
                        </span>
                      </button>
                    </li>
                  ))
                  }
                : undefined
            }
            after={(q) =>
              q.trim() ? (
                <li className={styles.recipeRow}>
                  <button
                    type="button"
                    className={styles.recipeButton}
                    onClick={() => {
                      setChoose(null);
                      if (chooseRef) addTo(chooseRef, { name: q.trim() });
                      else setPlacing({ name: q.trim() });
                    }}
                  >
                    <span className={styles.leftoverIcon}>
                      <Icon name="ajouter" size={18} />
                    </span>
                    <span className={styles.recipeText}>
                      <span className={styles.recipeTitle}>Ajouter « {q.trim()} »</span>
                      <span className={styles.recipeWhen}>repas sans recette</span>
                    </span>
                  </button>
                </li>
              ) : null
            }
          />
        </ChooseSheet>
      )}

      {placing && (
        <SlotPicker
          etiquette={"name" in placing ? placing.name : (titleOf(placing.recipeId) ?? "")}
          title="Pour quel repas ?"
          weekId={weekId}
          describe={(ref) => {
            const s = getSlot(week, ref);
            if (!s) return "libre";
            if (s.kind === "leftover") return `remplace le reste`;
            return `avec ${slotTitle(s, titleOf)}`;
          }}
          onPick={(ref) => {
            const dish = placing;
            setPlacing(null);
            addTo(ref, dish);
          }}
          onClose={() => setPlacing(null)}
        />
      )}

      {moving && (
        <SlotPicker
          etiquette={slotEtiquette(weekId, moving.ref)}
          title="Déplacer vers quel repas ?"
          weekId={weekId}
          from={moving.ref}
          describe={(ref) => {
            const s = getSlot(week, ref);
            if (s?.done) return null;
            // one dish joins the meal there; a leftover swaps places
            if (moving.index != null) return !s ? "libre" : s.kind === "leftover" ? "remplace le reste" : `avec ${slotTitle(s, titleOf)}`;
            return s ? `échanger avec ${slotTitle(s, titleOf)}` : "libre";
          }}
          onPick={(to) => {
            if (moving.index != null) moveDish(householdId, weekId, week, moving.ref, moving.index, to);
            else moveSlot(householdId, weekId, week, moving.ref, to);
            setMoving(null);
          }}
          onClose={() => setMoving(null)}
        />
      )}

    </div>
  );
}
