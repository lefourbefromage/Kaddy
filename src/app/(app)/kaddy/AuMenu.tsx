"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useHouseholdId } from "@/components/HouseholdProvider";
import { useKaddy } from "@/components/KaddyProvider";
import { Icon } from "@/components/icons/Icon";
import { recipeArt } from "@/lib/recipeArt";
import { recipeGroups } from "@/lib/plate";
import { useRecipes, type Recipe } from "@/lib/recipes";
import { DAYS, DAY_LABELS, MEALS, MEAL_LABELS, dateOf, getSlot, isLeftover, useWeeks, type Day } from "@/lib/weeks";
import { Dots, Thumb } from "../menu/RecipesPanel";
import { dishName, sortedDishes } from "../menu/menuModel";
import styles from "./kaddy.module.css";

const todayDay = (): Day => DAYS[(new Date().getDay() + 6) % 7];

/**
 * « Au menu »: the week's meals day by day from today on (past days are of no use in the shop), ‹ › and dots to move (Figma 66:1287 right panel,
 * 149:1327 sheet). Read only: the Menu is where meals change.
 */
export function AuMenu({ headingId, compact = false }: { headingId: string; compact?: boolean }) {
  const householdId = useHouseholdId();
  const { weekId, catalog } = useKaddy();
  const weeks = useWeeks(householdId);
  const recipes = useRecipes(householdId);
  const [picked, setDay] = useState<Day>(todayDay);
  const days = DAYS.slice(DAYS.indexOf(todayDay()));
  const day = days.includes(picked) ? picked : days[0]; // left open past midnight
  const week = weeks?.get(weekId);
  const byId = useMemo(() => new Map((recipes ?? []).map((r) => [r.id, r])), [recipes]);
  const groups = useMemo(() => recipeGroups(recipes, catalog), [recipes, catalog]);
  const i = days.indexOf(day);
  const meals = MEALS.filter((m) => getSlot(week, { day, meal: m }));
  const isToday = day === todayDay();
  const date = dateOf(weekId, day).getDate();

  const thumb = (r: Recipe | undefined) =>
    r ? <Thumb art={recipeArt(r, catalog)} photo={r.photo} size={36} /> : <span className={styles.menuBlank} aria-hidden="true" />;

  return (
    <div className={styles.auMenu}>
      <Image
        src="/illustrations/au-menu.webp"
        alt=""
        width={600}
        height={400}
        className={compact ? styles.auMenuArtSmall : styles.auMenuArt}
      />
      <h2 id={headingId} className={styles.auMenuTitle}>
        Au menu
      </h2>
      <div className={styles.dayNav}>
        {days.length > 1 && (
          <button
            type="button"
            className={styles.roundSmall}
            aria-label="Jour précédent"
            disabled={i === 0}
            onClick={() => setDay(days[i - 1])}
          >
            <Icon name="chevron_gauche" size={18} />
          </button>
        )}
        <p className={styles.dayTitle} aria-live="polite">
          <span>
            {DAY_LABELS[day].charAt(0).toUpperCase() + DAY_LABELS[day].slice(1)} {date}
          </span>
          <span className={styles.daySub}>
            {[isToday && "aujourd’hui", meals.length === 0 ? "rien de prévu" : `${meals.length} repas`].filter(Boolean).join(" · ")}
          </span>
        </p>
        {days.length > 1 && (
          <button
            type="button"
            className={styles.roundSmall}
            aria-label="Jour suivant"
            disabled={i === days.length - 1}
            onClick={() => setDay(days[i + 1])}
          >
            <Icon name="chevron_droite" size={18} />
          </button>
        )}
      </div>

      {meals.length === 0 && <p className={styles.menuEmpty}>Aucun repas prévu ce jour-là.</p>}
      {meals.map((meal) => {
        const slot = getSlot(week, { day, meal })!;
        return (
          <section key={meal} className={styles.menuMeal} aria-label={MEAL_LABELS[meal]}>
            <h3 className={styles.menuMealTitle}>{MEAL_LABELS[meal]}</h3>
            <ul className={styles.menuDishes}>
              {sortedDishes(slot.dishes, byId).map(({ dish, index }) => {
                  if (isLeftover(dish)) {
                    const l = dish.leftover;
                    return (
                      <li key={index} className={styles.menuDish}>
                        {thumb(byId.get(l.recipeId))}
                        <span className={styles.menuDishText}>
                          <span>Reste : {byId.get(l.recipeId)?.title ?? "recette supprimée"}</span>
                          <span className={styles.menuDishMeta}>{l.servings} pers. · compté avec son repas</span>
                        </span>
                      </li>
                    );
                  }
                  const r = "recipeId" in dish ? byId.get(dish.recipeId) : undefined;
                  return (
                    <li key={index} className={styles.menuDish}>
                      {thumb(r)}
                      <span className={styles.menuDishText}>
                        <span>{dishName(dish, byId)}</span>
                        {r ? (
                          <Dots groups={groups.get(r.id) ?? []} />
                        ) : (
                          <span className={styles.menuDishMeta}>sans recette · ne compte pas</span>
                        )}
                      </span>
                    </li>
                  );
                })}
            </ul>
          </section>
        );
      })}

      {days.length > 1 && (
        <div className={styles.pager} role="group" aria-label="Jours de la semaine">
          {days.map((d) => (
            <button
              key={d}
              type="button"
              className={styles.pagerDot}
              aria-label={DAY_LABELS[d]}
              aria-current={d === day ? "true" : undefined}
              onClick={() => setDay(d)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
