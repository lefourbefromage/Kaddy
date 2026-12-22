"use client";

import { useCallback, useEffect, useState } from "react";
import { useHousehold } from "@/components/HouseholdProvider";
import { LoadingCards } from "@/components/LoadingCards";
import { Bouton } from "@/components/ui/Bouton";
import { fetchAdminStats, refreshMembership } from "@/lib/householdApi";
import type { AdminStats, DayCount, HouseholdStats, WeekCount } from "@/lib/adminTypes";
import styles from "./admin.module.css";

/**
 * Tableau de bord: accounts, households and what they do in Kaddy. The server refuses anyone
 * without the `admin` claim; this screen only avoids showing them an empty page.
 */
export function AdminScreen() {
  const state = useHousehold();
  const isAdmin = state.status === "signedIn" && state.account.isAdmin;
  const [checked, setChecked] = useState(false);

  // The claim may be newer than this session's token (scripts/set-admin.mjs just ran): renew it once.
  useEffect(() => {
    if (!isAdmin) refreshMembership().then(() => setChecked(true));
  }, [isAdmin]);

  if (isAdmin) return <Dashboard />;
  if (!checked) return <LoadingCards label="Ouverture du tableau de bord…" />;
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Cette page n’est pas pour toi</h1>
      <p className={styles.intro}>Elle est réservée à l’administration de Kaddy.</p>
      <Bouton href="/menu" taille="L" className={styles.start}>
        Retour au menu
      </Bouton>
    </div>
  );
}

function Dashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const result = await fetchAdminStats();
    if (result.ok) setStats(result.data);
    setFailed(!result.ok);
    setLoading(false);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the state changes once the server has answered
    load();
  }, [load]);
  const reload = () => {
    setLoading(true);
    load();
  };

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1 className={styles.title}>Tableau de bord</h1>
          <p className={styles.updated} role="status">
            {stats && (loading ? "Mise à jour…" : `Mis à jour à ${timeOf(stats.at)}`)}
          </p>
        </div>
        {(stats || failed) && (
          <Bouton onClick={reload} disabled={loading}>
            Actualiser
          </Bouton>
        )}
      </header>

      {failed && (
        <p className={styles.error} role="alert">
          Les chiffres n’ont pas pu être chargés. Vérifie ta connexion, puis réessaie avec « Actualiser ».
        </p>
      )}
      {!stats && loading && <LoadingCards label="Kaddy compte…" />}
      {stats && <Numbers stats={stats} />}
    </div>
  );
}

function Numbers({ stats }: { stats: AdminStats }) {
  const { accounts, households, recipes, days, weeks, perHousehold } = stats;
  const thisWeek = weeks[weeks.length - 1];
  return (
    <>
      <dl className={styles.tiles}>
        <Tile
          label="Comptes"
          value={accounts.total}
          note={accounts.withoutHousehold ? `dont ${accounts.withoutHousehold} sans foyer` : "tous dans un foyer"}
        />
        <Tile label="Actifs sur 7 jours" value={accounts.active7} note={`${accounts.active30} sur 30 jours`} />
        <Tile
          label="Foyers"
          value={households.total}
          note={households.new7 ? `+${households.new7} en 7 jours` : "aucun nouveau en 7 jours"}
        />
        <Tile
          label="Recettes"
          value={recipes.total}
          note={thisWeek.recipes ? `+${thisWeek.recipes} cette semaine` : "aucune nouvelle cette semaine"}
        />
      </dl>

      <section className={styles.section} aria-labelledby="jours-titre">
        <h2 id="jours-titre" className={styles.sectionTitle}>
          Les 30 derniers jours
        </h2>
        <DaysChart days={days} />
      </section>

      <section className={styles.section} aria-labelledby="semaines-titre">
        <h2 id="semaines-titre" className={styles.sectionTitle}>
          Les 12 dernières semaines
        </h2>
        <div className={styles.charts}>
          <WeekChart title="Inscriptions" weeks={weeks} measure="signUps" />
          <WeekChart title="Recettes ajoutées" weeks={weeks} measure="recipes" />
          <WeekChart title="Repas prévus au menu" weeks={weeks} measure="meals" />
        </div>
        <details className={styles.details}>
          <summary className={styles.summary}>Voir les chiffres semaine par semaine</summary>
          <WeeksTable weeks={weeks} />
        </details>
      </section>

      <section className={styles.section} aria-labelledby="foyers-titre">
        <h2 id="foyers-titre" className={styles.sectionTitle}>
          Foyers
        </h2>
        <HouseholdsTable households={perHousehold} />
      </section>
    </>
  );
}

function Tile({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className={styles.tile}>
      <dt className={styles.tileLabel}>{label}</dt>
      <dd className={styles.tileValue}>{value.toLocaleString("fr-FR")}</dd>
      <dd className={styles.tileNote}>{note}</dd>
    </div>
  );
}

type Measure = "signUps" | "recipes" | "meals";

/** Accounts that opened Kaddy each day, with the table of the counted days. */
function DaysChart({ days }: { days: DayCount[] }) {
  const counted = days.filter((d) => d.accounts !== null);
  const today = days[days.length - 1];
  return (
    <>
      <ColumnChart
        title="Comptes actifs par jour"
        summary={`Comptes actifs par jour : ${today.accounts ?? 0} aujourd’hui, ${Math.max(0, ...counted.map((d) => d.accounts ?? 0))} au plus en 30 jours.`}
        columns={days.map((d) => ({
          key: d.day,
          value: d.accounts,
          label: d === today ? "aujourd’hui" : d.accounts === null ? `le ${dayOf(d.day)}, pas encore compté` : `le ${dayOf(d.day)}`,
        }))}
        note={counted.length < days.length ? (counted.length ? `Compté depuis le ${dayOf(counted[0].day)}` : "Le comptage commence à la première visite") : undefined}
      />
      {counted.length > 0 && (
        <details className={styles.details}>
          <summary className={styles.summary}>Voir les chiffres jour par jour</summary>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Jour</th>
                <th scope="col">Comptes actifs</th>
              </tr>
            </thead>
            <tbody>
              {[...counted].reverse().map((d) => (
                <tr key={d.day}>
                  <th scope="row">{dayOf(d.day)}</th>
                  <td>{d.accounts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </>
  );
}

function WeekChart({ title, weeks, measure }: { title: string; weeks: WeekCount[]; measure: Measure }) {
  const last = weeks[weeks.length - 1];
  const total = weeks.reduce((sum, w) => sum + w[measure], 0);
  return (
    <ColumnChart
      title={title}
      summary={`${title} : ${total} en 12 semaines, dont ${last[measure]} cette semaine.`}
      columns={weeks.map((w) => ({
        key: w.monday,
        value: w[measure],
        label: w === last ? "cette semaine" : `semaine du ${dayOf(w.monday)}`,
      }))}
    />
  );
}

/** `key`: its day or its Monday. `value` null: not counted yet. */
type Column = { key: string; value: number | null; label: string };

/**
 * One column per day or week. The line under the title reads the column pointed at (the last one
 * otherwise); the table below gives every value without a pointer.
 */
function ColumnChart({ title, summary, columns, note }: { title: string; summary: string; columns: Column[]; note?: string }) {
  const last = columns.length - 1;
  const [pointed, setPointed] = useState<number | null>(null);
  const shown = pointed ?? last;
  const max = Math.max(...columns.map((c) => c.value ?? 0), 1);

  return (
    <figure className={styles.chart}>
      <figcaption className={styles.chartHead}>
        <span className={styles.chartTitle}>{title}</span>
        <span className={styles.readout}>
          <strong>{columns[shown].value ?? "–"}</strong>
          {columns[shown].label}
        </span>
      </figcaption>
      <div
        className={styles.plot}
        role="img"
        aria-label={summary}
        onPointerLeave={() => setPointed(null)}
      >
        {columns.map((c, i) => (
          <div key={c.key} className={styles.slot} data-shown={i === shown || undefined} onPointerEnter={() => setPointed(i)}>
            {!!c.value && <span className={styles.column} style={{ height: `${(c.value / max) * 100}%` }} />}
          </div>
        ))}
      </div>
      <div className={styles.axis} aria-hidden="true">
        <span>{dayOf(columns[0].key)}</span>
        <span>{dayOf(columns[last].key)}</span>
      </div>
      {note && <p className={styles.note}>{note}</p>}
    </figure>
  );
}

function WeeksTable({ weeks }: { weeks: WeekCount[] }) {
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">Semaine du</th>
          <th scope="col">Inscriptions</th>
          <th scope="col">Recettes</th>
          <th scope="col">Repas</th>
        </tr>
      </thead>
      <tbody>
        {[...weeks].reverse().map((w) => (
          <tr key={w.monday}>
            <th scope="row">{dayOf(w.monday)}</th>
            <td>{w.signUps}</td>
            <td>{w.recipes}</td>
            <td>{w.meals}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function HouseholdsTable({ households }: { households: HouseholdStats[] }) {
  if (households.length === 0) return <p className={styles.intro}>Aucun foyer pour l’instant.</p>;
  return (
    <table className={`${styles.table} ${styles.households}`}>
      <thead>
        <tr>
          <th scope="col">Foyer</th>
          <th scope="col">Membres</th>
          <th scope="col">Recettes</th>
          <th scope="col">Repas sur 4 semaines</th>
          <th scope="col">Dernière visite</th>
        </tr>
      </thead>
      <tbody>
        {households.map((h) => (
          <tr key={h.id}>
            <th scope="row">{h.name}</th>
            <td data-label="Membres">{h.members}</td>
            <td data-label="Recettes">{h.recipes}</td>
            <td data-label="Repas sur 4 semaines">{h.recentMeals}</td>
            <td data-label="Dernière visite">{h.lastSeen ? daysAgo(h.lastSeen) : "jamais"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

/** "2026-12-21" → « 21 déc. » */
const dayOf = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

/** « aujourd’hui », « hier », « il y a 5 jours » (calendar days). */
function daysAgo(iso: string) {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.max(0, Math.round((midnight(new Date()) - midnight(new Date(iso))) / 864e5));
  return new Intl.RelativeTimeFormat("fr", { numeric: "auto" }).format(-days, "day");
}
