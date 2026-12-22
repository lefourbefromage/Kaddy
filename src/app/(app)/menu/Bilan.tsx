"use client";

import Image from "next/image";
import Link from "next/link";
import { Bouton } from "@/components/ui/Bouton";
import { GROUPS, type GroupId } from "@/lib/foodGroups";
import { GROUP_SHORT, groupDot, groupVars } from "./menuModel";
import styles from "./menu.module.css";

export type BilanData = {
  /** recipe dishes of the meals (leftovers and plain names left out) */
  dishes: number;
  groupCounts: Record<GroupId, number>;
  newRecipes: number;
  /** this week's products without an aisle, in Mon Kaddy's list or in Mon placard */
  toClassify: number;
  /** where to classify them: the first row of the list, else Mon placard */
  classifyHref: string;
  different: number;
  leftovers: number;
  filled: number;
};

const LOW = 2; // a group under this many portions in a week of 4+ dishes is « un peu court »
const SHORT_OF: Partial<Record<GroupId, string>> = { veg: "légumes", pulses: "légumineuses", dairy: "laitiers" };
// Most recipes are mains or starters, so fruit would always read 0: the Bilan leaves it out.
const BILAN_GROUPS = GROUPS.filter((g) => g.id !== "fruit");

function headline(d: BilanData): [string, string?] {
  if (d.filled === 0) return ["Le bilan se remplit au fil des repas."];
  const first = d.different >= 6 ? "Belle semaine variée !" : d.filled >= 10 ? "Une semaine bien remplie." : "La semaine prend forme.";
  if (d.dishes < 4) return [first];
  const short = (Object.keys(SHORT_OF) as GroupId[])
    .filter((g) => d.groupCounts[g] < LOW)
    .sort((a, b) => d.groupCounts[a] - d.groupCounts[b])[0];
  return [first, short ? `Un peu court en ${SHORT_OF[short]}.` : "Rien ne manque dans l’assiette."];
}

/** « Bilan de la semaine » + « Dans l'assiette » (Figma « Desktop · Menu », bottom left). */
export function Bilan({ data }: { data: BilanData }) {
  const [a, b] = headline(data);
  const portions = BILAN_GROUPS.reduce((n, g) => n + data.groupCounts[g.id], 0);
  const present = BILAN_GROUPS.filter((g) => data.groupCounts[g.id] > 0);
  return (
    <div className={styles.bilanWrap}>
    <section className={styles.bilan} aria-labelledby="bilan-titre">
      <div className={styles.bilanWeek}>
        <h2 id="bilan-titre" className={styles.etiquette}>
          Bilan de la semaine
        </h2>
        <p className={styles.bilanHeadline}>
          {a}
          {b && (
            <>
              <br />
              {b}
            </>
          )}
        </p>
        <div className={styles.bilanProgress}>
          <span>Repas prévus</span>
          <span className={styles.mono}>{data.filled}/14</span>
        </div>
        <div className={styles.bar} role="img" aria-label={`${data.filled} repas prévus sur 14`}>
          <span style={{ width: `${(data.filled / 14) * 100}%` }} />
        </div>
        <dl className={styles.stats}>
          <div>
            <dt>différents</dt>
            <dd>{data.different}</dd>
          </div>
          <div>
            <dt>restes</dt>
            <dd>{data.leftovers}</dd>
          </div>
          <div>
            <dt>nouvelles</dt>
            <dd>{data.newRecipes}</dd>
          </div>
        </dl>
      </div>

      <div className={styles.bilanPlate}>
        <div className={styles.plateHead}>
          <h3 className={styles.plateTitle}>Dans l’assiette</h3>
          <span className={styles.mono}>
            {portions} portion{portions > 1 ? "s" : ""}
          </span>
        </div>
        <div className={styles.plateBar} aria-hidden="true">
          {present.map((g) => (
            <span key={g.id} style={{ flexGrow: data.groupCounts[g.id], background: groupDot(g.id) }} />
          ))}
          {!present.length && <span className={styles.plateBarEmpty} />}
        </div>
        <ul className={styles.plateLegend}>
          {BILAN_GROUPS.map((g) => {
            const n = data.groupCounts[g.id];
            const low = data.dishes >= 4 && n < LOW && g.id in SHORT_OF;
            return (
              <li key={g.id}>
                <span className={styles.legendDot} style={{ background: groupDot(g.id) }} />
                <span className={styles.legendName}>{GROUP_SHORT[g.id]}</span>
                <span className={`${styles.mono} ${low ? styles.legendLow : ""}`}>{n}</span>
              </li>
            );
          })}
        </ul>
        {data.toClassify > 0 && (
          <Link href={data.classifyHref} className={styles.classify}>
            <span>
              {data.toClassify} ingrédient{data.toClassify > 1 ? "s" : ""} à classer
            </span>
            <span>Classer →</span>
          </Link>
        )}
      </div>
    </section>
    </div>
  );
}

/** Over this many characters, tonight's meal is written smaller. */
const LONG_TITLE = 24;

/** « Ce soir »: tonight's meal, its groups and its recipe (Figma « Desktop · Menu », bottom right). */
export function CeSoir({
  title,
  groups,
  onRecipe,
  onAdd,
}: {
  title: string | null;
  groups: GroupId[];
  onRecipe?: () => void;
  onAdd: () => void;
}) {
  return (
    <section className={styles.ceSoir} aria-labelledby="ce-soir-titre">
      <h2 id="ce-soir-titre" className={styles.etiquette}>
        Ce soir
      </h2>
      <p className={`${styles.ceSoirTitle} ${title && title.length > LONG_TITLE ? styles.ceSoirLong : ""}`} title={title ?? undefined}>
        {title ?? "Rien de prévu"}
      </p>
      <div className={styles.ceSoirRow}>
        <div className={styles.ceSoirText}>
          {groups.length > 0 && (
            <ul className={styles.ceSoirTags} aria-label="Dans l’assiette">
              {groups.map((g) => (
                <li key={g} style={groupVars(g)}>
                  {GROUP_SHORT[g].toLowerCase()}
                </li>
              ))}
            </ul>
          )}
          {title ? (
            onRecipe && (
              <Bouton variante="primaire" icone="recettes" onClick={onRecipe} className={styles.ceSoirAction}>
                Voir la recette
              </Bouton>
            )
          ) : (
            <Bouton variante="doux" icone="ajouter" onClick={onAdd} className={styles.ceSoirAction}>
              Choisir le repas
            </Bouton>
          )}
        </div>
        <Image
          src="/illustrations/connexion-cuisiner.webp"
          alt=""
          width={420}
          height={280}
          className={styles.ceSoirArt}
          sizes="(min-width: 900px) 260px, 50vw"
        />
      </div>
    </section>
  );
}
