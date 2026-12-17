// Short labels of the recipe grid and page (Figma « Desktop · Recettes » 63:1198, « Recette » 64:1204).

import type { CookStats } from "./weeks";

/** "25 min", "1 h", "1 h 15". */
export function timeLabel(minutes: number | null) {
  if (!minutes) return null;
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

function daysSince(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const now = new Date();
  return Math.round(
    (new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime() - new Date(y, m - 1, d, 12).getTime()) / 864e5,
  );
}

/** "il y a 3 j", "il y a 9 sem.", "hier", "aujourd’hui"; null when never cooked. */
export function sinceShort(stats: CookStats, id: string) {
  const last = stats.get(id)?.last;
  if (!last) return null;
  const days = daysSince(last);
  if (days <= 0) return "aujourd’hui";
  if (days === 1) return "hier";
  if (days < 7) return `il y a ${days} j`;
  return `il y a ${Math.floor(days / 7)} sem.`;
}

/** Under a card: "cuisinée il y a 9 sem.", "cuisinée hier", "pas encore cuisinée". */
export function cookedShort(stats: CookStats, id: string) {
  const s = sinceShort(stats, id);
  return s ? `cuisinée ${s}` : "pas encore cuisinée";
}
