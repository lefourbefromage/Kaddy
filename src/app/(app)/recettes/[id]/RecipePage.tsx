"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useHousehold, useHouseholdId } from "@/components/HouseholdProvider";
import { AllergenAlert, AllergenMark, useAllergenPrefs } from "@/components/AllergenAlert";
import { Icon } from "@/components/icons/Icon";
import { RecipeImage } from "@/components/recipes/RecipeImage";
import { Bouton } from "@/components/ui/Bouton";
import { allergensIn } from "@/lib/allergens";
import { useCatalog } from "@/lib/catalog";
import { Qty } from "@/components/Qty";
import { scaledQty, stepParts } from "@/lib/mentions";
import { useFullPhoto } from "@/lib/photos";
import { GROUP_SHORT, groupVars, recipeGroups } from "@/lib/plate";
import { recipeArt } from "@/lib/recipeArt";
import { sinceShort, timeLabel } from "@/lib/recipeLabels";
import { DEFAULT_SERVINGS, RECIPE_TYPE_LABELS, deleteRecipe, findDuplicate, useRecipes, type Ingredient } from "@/lib/recipes";
import { copySharedRecipe, useSharedRecipe } from "@/lib/sharing";
import { DESKTOP, useMediaQuery } from "@/lib/useMediaQuery";
import {
  addDish,
  cookStats,
  getSlot,
  relativeWeek,
  shiftWeek,
  slotTitle,
  useWeeks,
  weekIdOf,
  whenLabel,
} from "@/lib/weeks";
import { SlotPicker } from "../../menu/MenuDialogs";
import styles from "./recette.module.css";

/** "marmiton.org/gnocchi-courgette" from a source URL. */
function shortUrl(url: string) {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/$/, "");
    const text = `${u.hostname.replace(/^www\./, "")}${path}`;
    return text.length > 42 ? `${text.slice(0, 41)}…` : text;
  } catch {
    return url;
  }
}

/** Ingredients without a group first, then each group under its violet étiquette. */
function grouped(ingredients: Ingredient[]) {
  const out: { group: string | null; items: Ingredient[] }[] = [{ group: null, items: [] }];
  for (const ing of ingredients) {
    const name = ing.group?.trim() || null;
    let bucket = out.find((b) => b.group === name);
    if (!bucket) out.push((bucket = { group: name, items: [] }));
    bucket.items.push(ing);
  }
  return out.filter((b) => b.items.length);
}

function Stepper({ people, setPeople }: { people: number; setPeople: (n: number) => void }) {
  return (
    <span className={styles.stepper} role="group" aria-label="Nombre de personnes">
      <button type="button" aria-label="Une personne de moins" disabled={people <= 1} onClick={() => setPeople(people - 1)}>
        <Icon name="moins" size={16} />
      </button>
      <output aria-live="polite">{people} pers.</output>
      <button type="button" aria-label="Une personne de plus" disabled={people >= 20} onClick={() => setPeople(people + 1)}>
        <Icon name="plus" size={16} />
      </button>
    </span>
  );
}

/**
 * Full-page recipe (Figma « Desktop · Recette » 64:1204, « Mobile · Recette · Ingrédients » 139:1416).
 * With ?foyer=…, a recipe another household shares: read only, « Ajouter à mes recettes » copies it.
 */
export function RecipePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  // Opened from the Menu (?depuis=menu): « Retour » goes back there, also after « Modifier ».
  const params = useSearchParams();
  const fromMenu = params.get("depuis") === "menu";
  const back = fromMenu ? { href: "/menu", label: "Menu", aria: "Retour au menu" } : { href: "/recettes", label: "Recettes", aria: "Retour aux recettes" };
  const keep = fromMenu ? "?depuis=menu" : "";
  const householdId = useHouseholdId();
  const household = useHousehold();
  const defaultServings = (household.status === "signedIn" && household.household?.defaultServings) || DEFAULT_SERVINGS;
  const recipes = useRecipes(householdId);
  const weeks = useWeeks(householdId);
  const catalog = useCatalog();
  const desktop = useMediaQuery(DESKTOP);
  const owner = params.get("foyer");
  const ownerId = owner && owner !== householdId ? owner : null;
  const shared = useSharedRecipe(ownerId, id);
  const recipe = (ownerId ? shared : recipes?.find((r) => r.id === id)) ?? null;
  const stats = useMemo(() => cookStats(weeks), [weeks]);
  const fullPhoto = useFullPhoto(ownerId ?? householdId, id, !!recipe?.photo);
  const groups = useMemo(() => recipeGroups(recipe ? [recipe] : [], catalog).get(id) ?? [], [recipe, catalog, id]);
  const allergenPrefs = useAllergenPrefs();
  const allergens = useMemo(() => allergensIn(recipe?.ingredients.map((i) => i.name) ?? [], allergenPrefs), [recipe, allergenPrefs]);

  const [people, setPeople] = useState(defaultServings);
  const [tab, setTab] = useState<"ingredients" | "steps">("ingredients");
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [planWeek, setPlanWeek] = useState<string | null>(null);
  const [planned, setPlanned] = useState("");
  const [copying, setCopying] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const away = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirming(false);
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setConfirming(false);
      }
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [menuOpen]);

  if (recipes === null || shared === undefined) return <p className={styles.loading}>Chargement de la recette…</p>;
  if (!recipe) {
    return (
      <div className={styles.missing}>
        <p className={styles.missingTitle}>{ownerId ? "Cette recette n’est plus partagée." : "Cette recette n’existe plus."}</p>
        <Bouton href="/recettes" variante="secondaire" icone="chevron_gauche">
          Retour aux recettes
        </Bouton>
      </div>
    );
  }

  const ratio = people / (recipe.servings || DEFAULT_SERVINGS);
  const time = timeLabel(recipe.timeMinutes);
  const since = sinceShort(stats, recipe.id);
  const todo = recipe.status === "todo";
  const sections = grouped(recipe.ingredients);

  // A shared recipe this household already has (a link opened again): no second copy.
  const owned = shared && !copying ? findDuplicate(shared.title, recipes, null, []) : null;
  const copy = async () => {
    if (!shared) return;
    setCopying(true);
    setCopyFailed(false);
    try {
      const { id: copyId, saved } = copySharedRecipe(householdId, shared);
      await saved;
      router.replace(`/recettes/${copyId}`);
      setCopying(false);
    } catch {
      setCopyFailed(true);
      setCopying(false);
    }
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: recipe.title, url });
      else await navigator.clipboard.writeText(url);
    } catch {
      /* closed share sheet: nothing to do */
    }
  };

  const actionsMenu = (
    <div className={styles.moreWrap} ref={menuRef}>
      <button
        type="button"
        className={styles.roundButton}
        aria-label="Plus d’actions"
        aria-expanded={menuOpen}
        onClick={() => {
          setMenuOpen((o) => !o);
          setConfirming(false);
        }}
      >
        <Icon name="plus_actions" size={20} />
      </button>
      {menuOpen && (
        <div className={styles.menu} role="dialog" aria-label="Actions de la recette">
          {!desktop && (
            <Link href={`/recettes/${recipe.id}/modifier${keep}`} className={styles.menuItem}>
              {todo ? "Compléter" : "Modifier"}
            </Link>
          )}
          {confirming ? (
            <div className={styles.confirm} role="group" aria-label="Supprimer la recette ?">
              <p>Supprimer « {recipe.title} » ?</p>
              <button
                type="button"
                className={`${styles.menuItem} ${styles.danger}`}
                onClick={() => {
                  deleteRecipe(householdId, recipe.id);
                  router.replace("/recettes");
                }}
              >
                Oui, supprimer
              </button>
              <button type="button" className={styles.menuItem} onClick={() => setConfirming(false)}>
                Garder
              </button>
            </div>
          ) : (
            <button type="button" className={`${styles.menuItem} ${styles.danger}`} onClick={() => setConfirming(true)}>
              Supprimer
            </button>
          )}
        </div>
      )}
    </div>
  );

  const ingredientsBlock = (
    <section className={styles.ingredients} aria-labelledby="titre-ingredients" id="panneau-ingredients">
      {/* phone: the tab shows the title, a hidden h2 keeps the outline h1 → h2 → h3 */}
      {!desktop && (
        <h2 id="titre-ingredients" className={styles.srOnly}>
          Ingrédients
        </h2>
      )}
      <div className={styles.sectionHead}>
        {desktop ? (
          <h2 id="titre-ingredients" className={styles.sectionTitle}>
            Ingrédients
          </h2>
        ) : (
          <span className={styles.forLabel}>
            Pour
          </span>
        )}
        <Stepper people={people} setPeople={setPeople} />
      </div>
      {recipe.ingredients.length ? (
        sections.map((s) => (
          <div key={s.group ?? ""}>
            {s.group && <h3 className={styles.groupTitle}>{s.group}</h3>}
            <ul className={styles.ingredientList}>
              {s.items.map((ing) => (
                <li key={ing.id} className={styles.ingredient}>
                  <span className={styles.ingredientName}>
                    {ing.name}
                    <AllergenMark subject={ing.name} hits={allergens.filter((h) => h.ingredients.includes(ing.name))} />
                  </span>
                  <span className={styles.qty}><Qty qty={scaledQty(ing, ratio)} unit={ing.unit} /></span>
                </li>
              ))}
            </ul>
          </div>
        ))
      ) : (
        <p className={styles.muted}>Aucun ingrédient pour l’instant. Complète la recette pour qu’elle compte dans Mon Kaddy.</p>
      )}
    </section>
  );

  const stepsBlock = (
    <section className={styles.steps} aria-labelledby="titre-etapes" id="panneau-etapes">
      <h2 id="titre-etapes" className={desktop ? styles.sectionTitle : styles.srOnly}>
        Préparation
      </h2>
      {recipe.steps.length ? (
        <ol className={styles.stepList}>
          {recipe.steps.map((step, i) => (
            <li key={i} className={styles.step}>
              <span className={styles.stepNumber} aria-hidden="true">
                {i + 1}
              </span>
              <p className={styles.stepText}>
                {stepParts(step, recipe.ingredients, ratio).map((p, j) =>
                  p.kind === "text" ? (
                    <span key={j}>{p.text}</span>
                  ) : (
                    <span key={j} className={styles.mention}>
                      {p.name}
                      {p.qty && (
                        <span className={p.id.startsWith("group:") ? styles.mentionList : styles.mentionQty}> ({p.qty})</span>
                      )}
                    </span>
                  ),
                )}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.muted}>Pas encore d’étapes.</p>
      )}
    </section>
  );

  const addButton = owned ? (
    <Bouton variante="primaire" taille="L" icone="recettes" href={`/recettes/${owned.id}`} className={styles.addButton}>
      Voir dans mes recettes
    </Bouton>
  ) : shared ? (
    <Bouton variante="primaire" taille="L" icone="ajouter" onClick={copy} disabled={copying} className={styles.addButton}>
      {copying ? "Ajout…" : "Ajouter à mes recettes"}
    </Bouton>
  ) : (
    <Bouton variante="primaire" taille="L" icone="menu" onClick={() => setPlanWeek(weekIdOf(new Date()))} className={styles.addButton}>
      Ajouter au menu
    </Bouton>
  );

  const status = copyFailed ? "Ça n’a pas abouti. Réessaie dans un instant." : planned;

  return (
    // Opened from the Menu, the recipe is already planned: no « Ajouter au menu » (nor its bottom bar).
    <article className={`${styles.page} ${fromMenu ? styles.pageNoBar : ""}`}>
      {desktop && (
        <div className={styles.topBar}>
          <Link href={back.href} className={styles.back} aria-label={back.aria}>
            <Icon name="chevron_gauche" size={18} />
            {back.label}
          </Link>
          {!shared && (
            <div className={styles.topActions}>
              <Bouton variante="primaire" href={`/recettes/${recipe.id}/modifier${keep}`}>
                {todo ? "Compléter" : "Modifier"}
              </Bouton>
              {actionsMenu}
            </div>
          )}
        </div>
      )}

      <div className={styles.hero}>
        <div className={styles.photoWrap}>
          <RecipeImage art={recipeArt(recipe, catalog)} photo={recipe.photo} full={fullPhoto} sizes="(min-width: 900px) 620px, 100vw" className={styles.photo} preload />
          {!desktop && (
            <div className={styles.photoActions}>
              <Link href={back.href} className={styles.roundButton} aria-label={back.aria}>
                <Icon name="chevron_gauche" size={20} />
              </Link>
              <span className={styles.photoActionsEnd}>
                <button type="button" className={styles.roundButton} aria-label="Partager la recette" onClick={share}>
                  <Icon name="partager" size={20} />
                </button>
                {!shared && actionsMenu}
              </span>
            </div>
          )}
        </div>

        <div className={styles.info}>
          <p className={styles.type}>{RECIPE_TYPE_LABELS[recipe.type]}{shared && " · partagée par un autre foyer"}</p>
          <h1 className={styles.title}>{recipe.title}</h1>
          {desktop ? (
            <dl className={styles.facts}>
              <div>
                <dt>temps</dt>
                <dd>{time ?? "—"}</dd>
              </div>
              <div>
                <dt>personnes</dt>
                <dd>{recipe.servings}</dd>
              </div>
              {!shared && (
                <div>
                  <dt>dernière fois</dt>
                  <dd>{since ?? "jamais"}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className={styles.factsLine}>{[time, shared ? null : (since ?? "pas encore cuisinée")].filter(Boolean).join(" · ")}</p>
          )}
          {groups.length > 0 && (
            <ul className={styles.tags} aria-label="Dans l’assiette">
              {groups.map((g) => (
                <li key={g} style={groupVars(g)}>
                  {GROUP_SHORT[g].toLowerCase()}
                </li>
              ))}
            </ul>
          )}
          <AllergenAlert subject={recipe.title} hits={allergens} className={styles.allergens} />
          {recipe.sourceUrl && (
            <a href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer" className={styles.source}>
              <Icon name="partager" size={14} />
              {shortUrl(recipe.sourceUrl)}
              <span className={styles.srOnly}> (nouvel onglet)</span>
            </a>
          )}
          {todo && (
            <p className={styles.todo}>
              <span className={styles.todoDot} aria-hidden="true" />À compléter : ajoute les ingrédients pour qu’elle compte dans Mon Kaddy.
            </p>
          )}
          {desktop && !fromMenu && (
            <div className={styles.addRow}>
              {addButton}
              <span role="status" className={styles.planned}>
                {status}
              </span>
            </div>
          )}
        </div>
      </div>

      {desktop ? (
        <div className={styles.columns}>
          {ingredientsBlock}
          {stepsBlock}
        </div>
      ) : (
        <>
          <div className={styles.tabs} role="tablist" aria-label="Recette">
            {(
              [
                ["ingredients", "Ingrédients", recipe.ingredients.length],
                ["steps", "Préparation", recipe.steps.length],
              ] as const
            ).map(([key, label, n]) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`onglet-${key}`}
                aria-selected={tab === key}
                aria-controls={key === "ingredients" ? "panneau-ingredients" : "panneau-etapes"}
                className={styles.tab}
                onClick={() => setTab(key)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    const next = tab === "ingredients" ? "steps" : "ingredients";
                    setTab(next);
                    document.getElementById(`onglet-${next}`)?.focus();
                  }
                }}
                tabIndex={tab === key ? 0 : -1}
              >
                {label}
                <span className={styles.tabCount}>{n}</span>
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-labelledby={`onglet-${tab}`}>
            {tab === "ingredients" ? ingredientsBlock : stepsBlock}
          </div>
          {!fromMenu && (
            <div className={styles.bottomBar}>
              <span role="status" className={styles.planned}>
                {status}
              </span>
              {addButton}
            </div>
          )}
        </>
      )}

      {planWeek && (
        <SlotPicker
          etiquette={`${recipe.title} · ${people} pers.`}
          title="Pour quel repas ?"
          weekId={planWeek}
          weekNav={{
            label: relativeWeek(planWeek),
            onPrev: () => setPlanWeek(shiftWeek(planWeek, -1)),
            onNext: () => setPlanWeek(shiftWeek(planWeek, 1)),
          }}
          describe={(ref) => {
            const s = getSlot(weeks?.get(planWeek), ref);
            if (!s) return "libre";
            return `avec ${slotTitle(s, (rid) => recipes.find((r) => r.id === rid)?.title)}`;
          }}
          onPick={(ref) => {
            addDish(householdId, planWeek, weeks?.get(planWeek), ref, { recipeId: recipe.id }, people !== defaultServings ? people : undefined);
            setPlanned(`Ajoutée au menu : ${whenLabel(planWeek, ref)}`);
            setPlanWeek(null);
          }}
          onClose={() => setPlanWeek(null)}
        />
      )}

    </article>
  );
}
