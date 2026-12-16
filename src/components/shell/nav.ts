import type { DoodleName } from "@/components/icons/Icon";

// The pages, in navigation order (PRODUCT.md). `also`: other sections shown under that entry
// (the aisle order belongs to Mon Kaddy).
// TRANSITION (V2 step 1 → step 7): "Liste de courses" stays reachable until Mon Kaddy V2 takes
// over its list mode; it has no doodle icon (icon: null) and goes away with /liste.
export const NAV_LINKS: {
  href: string;
  label: string;
  short: string;
  also?: string[];
  icon: DoodleName | null;
}[] = [
  { href: "/menu", label: "Menu", short: "Menu", icon: "menu" },
  { href: "/recettes", label: "Recettes", short: "Recettes", icon: "recettes" },
  { href: "/kaddy", label: "Mon Kaddy", short: "Mon Kaddy", also: ["/reglages"], icon: "kaddy" },
  { href: "/liste", label: "Liste de courses", short: "Liste", icon: null },
];

const under = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

export const isActive = (pathname: string, link: { href: string; also?: string[] }) =>
  [link.href, ...(link.also ?? [])].some((href) => under(pathname, href));
