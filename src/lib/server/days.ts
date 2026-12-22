// Calendar days ("2026-12-22") in France, whatever the server's time zone (Vercel runs in UTC).

export const DAY_MS = 24 * 60 * 60 * 1000;

const paris = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });

export const parisDay = (ms: number) => paris.format(ms);
export const shiftDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
