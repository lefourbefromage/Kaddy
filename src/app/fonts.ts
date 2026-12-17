import { Bricolage_Grotesque, Figtree, IBM_Plex_Mono } from "next/font/google";

// The three families of the system (DESIGN.md, Typography):
// Bricolage Grotesque for titles, Figtree for text, IBM Plex Mono for dates,
// quantities and counters. next/font exposes them as --font-bricolage /
// --font-figtree / --font-plex-mono; globals.css maps them onto
// --font-display / --font-body / --font-mono from tokens.css.
export const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-bricolage",
  display: "swap",
});

export const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
});

export const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});
