"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { AislePicker } from "@/components/AislePicker";
import { useHousehold, useHouseholdId } from "@/components/HouseholdProvider";
import { useKaddy } from "@/components/KaddyProvider";
import { Icon } from "@/components/icons/Icon";
import { Bouton } from "@/components/ui/Bouton";
import {
  AISLES,
  AISLE_BY_ID,
  aisleColor,
  fitArt,
  fullOrder,
} from "@/lib/aisles";
import { removeIngredient, setIngredientAisle } from "@/lib/list";
import { keyOf } from "@/lib/normalize";
import { useRecipes } from "@/lib/recipes";
import { deleteIngredient, renameIngredient } from "@/lib/renameIngredient";
import { IconEdit, IconMove } from "./icons";
import {
  ingredientRows,
  matches,
  type IngredientRow,
} from "./ingredientsModel";
import styles from "./ingredients.module.css";

type Tab = "a-classer" | "mes-ajouts" | "tous";

/** Ingrédients (Gestion): the products without an aisle to classify, every product, and adding one. */
export function IngredientsScreen() {
  const householdId = useHouseholdId();
  const state = useHousehold();
  const aisleOrder =
    state.status === "signedIn" ? state.household?.aisleOrder : undefined;
  const { catalog, own, pantry, aisles, extras, weekId } = useKaddy();
  const recipes = useRecipes(householdId);
  const uid = useId();
  const [tab, setTab] = useState<Tab | null>(null);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [aisleId, setAisleId] = useState("");
  const [status, setStatus] = useState<{
    text: string;
    undo?: () => void;
  } | null>(null);
  // « Modifier »: the row being renamed, what is typed, and « XX existe déjà »
  const [editing, setEditing] = useState<{
    key: string;
    name: string;
    error: string;
  } | null>(null);
  // × on a product of the household: the row asking « Supprimer … ? »
  const [deleting, setDeleting] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setCollapsed((c) => {
      const next = new Set(c);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const rows = useMemo(
    () =>
      catalog && own && recipes && pantry && aisles
        ? ingredientRows(catalog, own, recipes, pantry, aisles)
        : null,
    [catalog, own, recipes, pantry, aisles],
  );
  const toClassify = rows?.filter((r) => !r.aisleId) ?? [];
  // Opens on « À classer » while there is something to classify.
  const current: Tab = tab ?? (toClassify.length ? "a-classer" : "tous");
  // « Mes ajouts »: what the household added (not in the catalogue) or filed itself
  const mine = rows?.filter((r) => r.own || !r.inCatalog) ?? [];
  const shown = (
    current === "a-classer" ? toClassify : current === "mes-ajouts" ? mine : (rows ?? [])
  ).filter((r) => matches(r, query));

  const groups = useMemo(() => {
    if (current === "a-classer") return [{ id: null, rows: shown }];
    return [null, ...fullOrder(aisleOrder ?? [])]
      .map((id) => ({
        id: id as string | null,
        rows: shown.filter((r) => r.aisleId === id),
      }))
      .filter((g) => g.rows.length > 0);
  }, [current, shown, aisleOrder]);

  function classify(row: IngredientRow, id: string) {
    setIngredientAisle(householdId, row.key, row.name, id);
    setStatus({
      text: `${row.name} rangé dans ${AISLE_BY_ID.get(id)?.label}.`,
    });
  }

  /** Takes out the household's choice; « Annuler » writes it back as it was. */
  function remove(row: IngredientRow) {
    const was = row.own;
    if (!was) return;
    removeIngredient(householdId, row.key);
    setStatus({
      text: row.inCatalog
        ? `${row.name} revient dans le rayon proposé par Kaddy.`
        : `${row.name} retiré de tes ingrédients.`,
      undo: () => {
        setIngredientAisle(householdId, row.key, was.name, was.aisleId);
        setStatus({ text: `${row.name} remis.` });
      },
    });
  }

  /** Deletes a product of the household from its recipes, Mon placard and Hors menu. */
  function erase(row: IngredientRow) {
    setDeleting(null);
    if (!own || !recipes || !pantry) return;
    deleteIngredient(householdId, row.key, recipes, own, pantry, { id: weekId, extras })
      .then((restore) =>
        setStatus({
          text: `${row.name} supprimé.`,
          undo: () => {
            restore().catch((err) => console.error("restoreIngredient", err));
            setStatus({ text: `${row.name} remis.` });
          },
        }),
      )
      .catch((err) => {
        console.error("deleteIngredient", err);
        setStatus({ text: `${row.name} n’a pas pu être supprimé. Réessaie.` });
      });
  }

  function rename(e: FormEvent, row: IngredientRow) {
    e.preventDefault();
    if (!editing || !own || !recipes || !pantry) return;
    const label = editing.name.trim().replace(/\s+/g, " ");
    if (!label || label === row.name) return setEditing(null);
    const key = keyOf(label);
    const taken =
      key !== row.key &&
      (rows?.find((r) => r.key === key) ?? catalog?.byKey.get(key));
    if (taken)
      return setEditing({ ...editing, error: `${taken.name} existe déjà.` });
    renameIngredient(householdId, row.key, label, recipes, own, pantry).catch(
      (err) => console.error("renameIngredient", err),
    );
    setEditing(null);
    setStatus({ text: `${row.name} s’appelle maintenant ${label}.` });
  }

  function add(e: FormEvent) {
    e.preventDefault();
    const label = name.trim();
    if (!label || !aisleId) return;
    const key = keyOf(label);
    const existing = rows?.find((r) => r.key === key);
    const written =
      existing?.name ?? label.charAt(0).toUpperCase() + label.slice(1);
    setIngredientAisle(householdId, key, written, aisleId);
    const aisle = AISLE_BY_ID.get(aisleId)?.label;
    setStatus({
      text: existing
        ? `${written} est maintenant dans ${aisle}.`
        : `${written} ajouté dans ${aisle}.`,
    });
    setName("");
  }

  return (
    <div className={styles.page}>
      <div className={styles.main}>
        <Link href="/kaddy" className={styles.back}>
          <Icon name="chevron_gauche" size={18} />
          Mon Kaddy
        </Link>
        <h1 className={styles.title}>Ingrédients</h1>
        <p className={styles.intro}>
          Le rayon de chaque produit décide où il tombe dans Mon Kaddy. Range
          ceux qui n’en ont pas encore.
        </p>

        <form
          className={styles.add}
          onSubmit={add}
          aria-labelledby={`${uid}-add`}
        >
          <h2 id={`${uid}-add`} className={styles.addTitle}>
            Ajouter un ingrédient
          </h2>
          <div className={styles.addFields}>
            <label className={styles.field}>
              <span>Nom</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ex. Sauce d’huître"
                autoComplete="off"
                required
              />
            </label>
            <label className={styles.field}>
              <span>Rayon</span>
              <select
                value={aisleId}
                onChange={(e) => setAisleId(e.target.value)}
                required
              >
                <option value="" disabled>
                  Choisir un rayon
                </option>
                {AISLES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <Bouton
              type="submit"
              variante="primaire"
              taille="L"
              icone="plus"
              className={styles.addButton}
            >
              Ajouter
            </Bouton>
          </div>
        </form>

        <p role="status" className={status ? styles.status : styles.srOnly}>
          {status?.text}
          {status?.undo && (
            <button
              type="button"
              className={`${styles.undo} kd-hit`}
              onClick={status.undo}
            >
              Annuler
            </button>
          )}
        </p>

        <div className={styles.tools}>
          <div
            role="tablist"
            aria-label="Ingrédients affichés"
            className={styles.tabs}
          >
            {(
              [
                ["a-classer", "À classer", toClassify.length],
                ["mes-ajouts", "Mes ajouts", mine.length],
                ["tous", "Tous", rows?.length ?? 0],
              ] as const
            ).map(([id, label, n]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={current === id}
                className={styles.tab}
                onClick={() => setTab(id)}
              >
                {label}
                <span className={styles.tabCount}>{n}</span>
              </button>
            ))}
          </div>
          <label className={styles.search}>
            <Icon name="chercher" size={18} />
            <span className={styles.srOnly}>Chercher un ingrédient</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Chercher un ingrédient"
            />
          </label>
        </div>

        {!rows ? (
          <p className={styles.empty}>Chargement des ingrédients…</p>
        ) : shown.length === 0 ? (
          <p className={styles.empty}>
            {query
              ? `Aucun ingrédient ne correspond à « ${query.trim()} ».`
              : current === "mes-ajouts"
                ? "Ton foyer n’a encore ajouté ni rangé aucun ingrédient."
                : "Tout est rangé : chaque ingrédient a son rayon."}
          </p>
        ) : (
          <div className={styles.groups}>
            {groups.map((g) => {
              const aisle = g.id ? AISLE_BY_ID.get(g.id) : null;
              const art = aisle && fitArt(aisle.illustration, 22, 22);
              const gid = g.id ?? "a-classer";
              const headId = `${uid}-${gid}`;
              // a search shows its matches even in a folded aisle
              const open = !!query.trim() || !collapsed.has(gid);
              return (
                <section
                  key={gid}
                  aria-labelledby={headId}
                  className={styles.group}
                >
                  <h2 className={styles.groupTitle}>
                    <button
                      type="button"
                      id={headId}
                      className={styles.groupHead}
                      aria-expanded={open}
                      aria-controls={`${headId}-rows`}
                      onClick={() => toggle(gid)}
                    >
                      <span
                        className={styles.groupArt}
                        style={{ background: aisleColor(g.id ?? "autres") }}
                        aria-hidden="true"
                      >
                        {art ? (
                          <Image
                            src={art.src}
                            alt=""
                            width={art.width}
                            height={art.height}
                          />
                        ) : (
                          <Icon name="kaddy" size={16} />
                        )}
                      </span>
                      <span className={styles.groupName}>
                        {aisle?.label ?? "Ingrédients à classer"}
                      </span>
                      <span className={styles.groupCount}>{g.rows.length}</span>
                      <Icon
                        name="chevron_bas"
                        size={18}
                        className={styles.chevron}
                      />
                    </button>
                  </h2>
                  <ul
                    id={`${headId}-rows`}
                    className={styles.rows}
                    hidden={!open}
                  >
                    {g.rows.map((r) =>
                      deleting === r.key ? (
                        <li
                          key={r.key}
                          className={`${styles.row} ${styles.confirm}`}
                          role="alertdialog"
                          aria-labelledby={`${uid}-sup-${r.key}`}
                        >
                          <span className={styles.rowText}>
                            <span
                              id={`${uid}-sup-${r.key}`}
                              className={styles.rowName}
                            >
                              Supprimer « {r.name} » ?
                            </span>
                            {r.uses.length > 0 && (
                              <span className={styles.rowUses}>
                                Retiré de : {r.uses.join(" · ")}
                              </span>
                            )}
                          </span>
                          <Bouton
                            variante="secondaire"
                            taille="M"
                            autoFocus
                            onClick={() => setDeleting(null)}
                          >
                            Annuler
                          </Bouton>
                          <Bouton
                            variante="primaire"
                            taille="M"
                            onClick={() => erase(r)}
                          >
                            Supprimer
                          </Bouton>
                        </li>
                      ) : editing?.key === r.key ? (
                        <li key={r.key} className={styles.row}>
                          <form
                            className={styles.renameForm}
                            onSubmit={(e) => rename(e, r)}
                          >
                            <label
                              className={styles.srOnly}
                              htmlFor={`${uid}-nom-${r.key}`}
                            >
                              Nouveau nom de {r.name}
                            </label>
                            <input
                              id={`${uid}-nom-${r.key}`}
                              className={styles.renameInput}
                              value={editing.name}
                              autoFocus
                              autoComplete="off"
                              aria-invalid={!!editing.error}
                              aria-describedby={
                                editing.error
                                  ? `${uid}-err-${r.key}`
                                  : undefined
                              }
                              onChange={(e) =>
                                setEditing({
                                  ...editing,
                                  name: e.target.value,
                                  error: "",
                                })
                              }
                              onKeyDown={(e) =>
                                e.key === "Escape" && setEditing(null)
                              }
                            />
                            <Bouton
                              type="submit"
                              variante="primaire"
                              taille="M"
                            >
                              Enregistrer
                            </Bouton>
                            <Bouton
                              variante="secondaire"
                              taille="M"
                              onClick={() => setEditing(null)}
                            >
                              Annuler
                            </Bouton>
                            {editing.error && (
                              <p
                                id={`${uid}-err-${r.key}`}
                                role="alert"
                                className={styles.renameError}
                              >
                                {editing.error}
                              </p>
                            )}
                          </form>
                        </li>
                      ) : (
                        <li key={r.key} className={styles.row}>
                          <span className={styles.rowText}>
                            <span className={styles.rowName}>{r.name}</span>
                            {r.uses.length > 0 && (
                              <span className={styles.rowUses}>
                                {r.uses.join(" · ")}
                              </span>
                            )}
                          </span>
                          {r.aisleId ? (
                            <AislePicker
                              name={r.name}
                              icon={<IconMove />}
                              label={`Déplacer ${r.name} dans un autre rayon`}
                              onPick={(id) => classify(r, id)}
                            />
                          ) : (
                            <AislePicker
                              name={r.name}
                              onPick={(id) => classify(r, id)}
                            />
                          )}
                          {!r.inCatalog && (
                            <button
                              type="button"
                              className={styles.remove}
                              aria-label={`Modifier le nom de ${r.name}`}
                              title="Modifier"
                              onClick={() =>
                                setEditing({
                                  key: r.key,
                                  name: r.name,
                                  error: "",
                                })
                              }
                            >
                              <IconEdit />
                            </button>
                          )}
                          {(r.own || !r.inCatalog) && (
                            <button
                              type="button"
                              className={styles.remove}
                              aria-label={
                                r.inCatalog
                                  ? `Remettre ${r.name} dans le rayon proposé par Kaddy`
                                  : `Supprimer ${r.name}`
                              }
                              title={
                                r.inCatalog
                                  ? "Revenir au rayon de Kaddy"
                                  : "Supprimer"
                              }
                              onClick={() =>
                                r.inCatalog ? remove(r) : setDeleting(r.key)
                              }
                            >
                              <Icon name="fermer" size={16} />
                            </button>
                          )}
                        </li>
                      ),
                    )}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>

      <aside className={styles.help} aria-labelledby={`${uid}-aide`}>
        <Image
          src="/illustrations/titre-ordre-des-rayons.webp"
          alt=""
          width={600}
          height={374}
          preload
          className={styles.helpArt}
        />
        <h2 id={`${uid}-aide`} className={styles.helpTitle}>
          Comment ça marche
        </h2>
        <ul className={styles.helpList}>
          <li>Kaddy connaît déjà des centaines de produits et leur rayon.</li>
          <li>
            Un produit qu’il ne connaît pas passe dans « Ingrédients à classer »
            : choisis-lui un rayon une fois, il s’en souviendra.
          </li>
          <li>
            Ton choix vaut pour tout le foyer, et passe avant celui de Kaddy.
          </li>
          <li>
            Déplacer change le rayon. Modifier renomme un ingrédient de ton
            foyer partout, dans ses recettes aussi ; les produits de Kaddy
            gardent leur nom.
          </li>
          <li>
            × supprime un ingrédient de ton foyer partout : ses recettes, Mon
            placard et le hors menu, après confirmation. Sur un produit de
            Kaddy, il le remet dans son rayon d’origine.
          </li>
        </ul>
      </aside>
    </div>
  );
}
