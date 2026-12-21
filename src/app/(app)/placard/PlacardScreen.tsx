"use client";

import { useId, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useHousehold, useHouseholdId } from "@/components/HouseholdProvider";
import { useKaddy } from "@/components/KaddyProvider";
import { Icon } from "@/components/icons/Icon";
import { Bouton } from "@/components/ui/Bouton";
import { AislePicker } from "@/components/AislePicker";
import { AISLE_BY_ID, AISLES, fullOrder, knownAisle, type AisleArt } from "@/lib/aisles";
import { setIngredientAisle } from "@/lib/list";
import {
  addToPantry,
  menuLine,
  pantryAisle,
  removeFromPantry,
  restorePantry,
  setPantryAisle,
  type PantryItem,
} from "@/lib/pantry";
import { DESKTOP, useMediaQuery } from "@/lib/useMediaQuery";
import { AddProduct } from "../kaddy/AddProduct";
import { AisleIcon } from "../kaddy/KaddyScreen";
import k from "../kaddy/kaddy.module.css";
import styles from "./placard.module.css";

type PantryRow = PantryItem & { unclassified: boolean };
type PantryAisle = { id: string; label: string; illustration: AisleArt | null; unclassified: boolean; items: PantryRow[] };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/** Mon placard: what the household always has at home, kept out of Mon Kaddy (PRODUCT.md). */
export function PlacardScreen() {
  const householdId = useHouseholdId();
  const state = useHousehold();
  const aisleOrder = state.status === "signedIn" ? state.household?.aisleOrder : undefined;
  const { pantry, pantryUses, catalog, own } = useKaddy();
  const desktop = useMediaQuery(DESKTOP);
  const uid = useId();
  const [status, setStatus] = useState("");
  // Taken out during this visit, for « Remettre ».
  const [removed, setRemoved] = useState<PantryItem[]>([]);

  const uses = useMemo(() => new Map(pantryUses.map((u) => [u.key, u])), [pantryUses]);
  const heldThisWeek = pantryUses.filter((u) => !u.rebuy).length;

  const aisles = useMemo<PantryAisle[]>(() => {
    if (!pantry) return [];
    const byAisle = new Map<string, PantryRow[]>();
    for (const p of pantry.values()) {
      const aisleId = knownAisle(pantryAisle(p, own, catalog));
      // No aisle yet: « Autres », shown as « Ingrédients à classer » like Mon Kaddy.
      const id = aisleId ?? "autres";
      byAisle.set(id, [...(byAisle.get(id) ?? []), { ...p, unclassified: !aisleId }]);
    }
    return fullOrder(aisleOrder ?? [])
      .filter((id) => byAisle.has(id))
      .map((id) => {
        const aisle = AISLES.find((a) => a.id === id);
        const items = byAisle.get(id)!.sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }));
        return {
          id,
          label: aisle?.label ?? id,
          illustration: aisle?.illustration ?? null,
          unclassified: items.some((p) => p.unclassified),
          items,
        };
      });
  }, [pantry, own, catalog, aisleOrder]);

  const count = pantry?.size ?? 0;

  function remove(p: PantryItem) {
    removeFromPantry(householdId, p.key);
    setRemoved((r) => [...r.filter((x) => x.key !== p.key), p]);
    setStatus(`${p.name} retiré du placard : il revient dans Mon Kaddy si le menu en a besoin.`);
  }

  /** The household's choice (Mon Kaddy follows it too), and the pantry entry's own aisle. */
  function classify(p: PantryItem, aisleId: string) {
    setIngredientAisle(householdId, p.key, p.name, aisleId);
    setPantryAisle(householdId, p.key, aisleId);
    setStatus(`${p.name} rangé dans le rayon ${AISLE_BY_ID.get(aisleId)?.label ?? aisleId}.`);
  }

  const header = (
    <header className={k.head}>
      <div>
        <h1 className={k.title}>Mon placard</h1>
        <p className={k.sub}>
          {plural(count, "ingrédient")}
          {desktop && " toujours à la maison"} · {plural(aisles.length, "rayon")}
        </p>
      </div>
    </header>
  );

  const content = !pantry ? (
    <p className={k.loading}>Chargement du placard…</p>
  ) : (
    <>
      {heldThisWeek > 0 && desktop && (
        <p className={styles.banner}>
          <span>
            Cette semaine, {plural(heldThisWeek, "ingrédient")} du menu {heldThisWeek > 1 ? "sont" : "est"} déjà dans ton
            placard : {heldThisWeek > 1 ? "ils ne sont" : "il n’est"} pas dans Mon Kaddy.
          </span>
          <Link href="/kaddy#placard" className={styles.bannerLink}>
            Voir
          </Link>
        </p>
      )}

      <AddProduct
        householdId={householdId}
        weekId=""
        catalog={catalog}
        own={own}
        label="Ajouter au placard"
        placeholder={desktop ? "Ajouter au placard (ex. « farine », « sauce soja »)" : "Ajouter au placard…"}
        onPick={(p) => {
          addToPantry(householdId, p);
          setRemoved((r) => r.filter((x) => x.key !== p.key));
          setStatus(
            p.aisleId
              ? `${p.name} rangé dans ton placard.`
              : `${p.name} rangé dans ton placard, dans « Ingrédients à classer » : choisis-lui un rayon.`,
          );
        }}
      />

      {heldThisWeek > 0 && !desktop && (
        <Link href="/kaddy#placard" className={styles.usesCard}>
          <span>
            <span className={styles.usesTitle}>
              {plural(heldThisWeek, "ingrédient")} du menu déjà là
            </span>
            <span className={styles.usesSub}>
              {heldThisWeek > 1 ? "Ils ne sont" : "Il n’est"} pas dans Mon Kaddy cette semaine
            </span>
          </span>
          <Icon name="chevron_droite" size={20} />
        </Link>
      )}

      {count === 0 ? (
        <div className={styles.emptyCard}>
          {!desktop && (
            <Image src="/illustrations/titre-ordre-des-rayons.webp" alt="" width={600} height={374} className={styles.emptyArt} />
          )}
          <p className={styles.emptyTitle}>Ton placard est vide</p>
          <p className={styles.emptyText}>
            Ajoute ce que tu as toujours à la maison : farine, sel, huile, sauce soja… Kaddy ne te les proposera plus dans
            Mon Kaddy.{" "}
            {desktop
              ? "Depuis Mon Kaddy, le menu « … » d’un article propose aussi « Je l’ai déjà »."
              : "Depuis Mon Kaddy, glisse un article vers la gauche pour le ranger ici."}
          </p>
        </div>
      ) : (
        <div className={k.aisles}>
          {aisles.map((a) => (
            <section key={a.id} id={a.unclassified ? "a-classer" : undefined} className={k.aisle} aria-labelledby={`${uid}-${a.id}`}>
              <h2 id={`${uid}-${a.id}`} className={k.aisleHead} style={{ "--rayon": `var(--kd-aisle-${a.id})` } as React.CSSProperties}>
                <AisleIcon aisle={a} />
                <span className={k.aisleName}>{a.unclassified ? "Ingrédients à classer" : a.label}</span>
                <span className={k.aisleCount}>{a.items.length}</span>
              </h2>
              <ul className={k.rows}>
                {a.items.map((p) => {
                  const use = uses.get(p.key);
                  return (
                    <li key={p.key} className={k.row}>
                      <span className={k.rowText}>
                        <span className={k.rowName}>{p.name}</span>
                        {use && <span className={desktop ? styles.rowMenu : k.rowSrc}>{menuLine(use)}</span>}
                        {p.unclassified && <AislePicker name={p.name} onPick={(id) => classify(p, id)} />}
                      </span>
                      <button
                        type="button"
                        className={`${k.remove} kd-hit`}
                        aria-label={`Retirer ${p.name} du placard`}
                        onClick={() => remove(p)}
                      >
                        <Icon name="fermer" size={16} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {removed.length > 0 && (
        <p className={k.removed}>
          <Icon name="reste" size={16} />
          {removed.length === 1 ? "1 retiré" : `${removed.length} retirés`} du placard ·
          <button
            type="button"
            className={k.textButton}
            onClick={() => {
              restorePantry(householdId, removed);
              setStatus(`${plural(removed.length, "ingrédient")} remis dans le placard.`);
              setRemoved([]);
            }}
          >
            Remettre
          </button>
        </p>
      )}
    </>
  );

  return (
    <div className={k.page}>
      <p role="status" className={k.srOnly}>
        {status}
      </p>
      {desktop ? (
        <div className={styles.layout}>
          <div className={k.mainCol}>
            {header}
            {content}
          </div>
          <aside className={`${styles.help} ${styles.side}`} aria-labelledby={`${uid}-aide`}>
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
              <li>Ce qui est dans ton placard n’arrive pas dans Mon Kaddy, même si une recette du menu en a besoin.</li>
              <li>Le placard vaut pour tout le foyer.</li>
              <li>Bientôt à court ? Retire-le avec × : il revient dans Mon Kaddy.</li>
            </ul>
            <Bouton href="/kaddy" variante="secondaire" taille="M">
              Voir Mon Kaddy
            </Bouton>
          </aside>
        </div>
      ) : (
        <>
          {header}
          {content}
        </>
      )}
    </div>
  );
}
