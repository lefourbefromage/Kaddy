import type { DoodleName } from "@/components/icons/Icon";

// The pages, in navigation order (PRODUCT.md). `also`: other sections shown under that entry
// (the aisle order belongs to Mon Kaddy). `icon` "placard" is the provisional jar (JarIcon).
// The phone bar puts Mon placard before Mon Kaddy (Figma « Barre de navigation » 137:1150).
export type NavLink = {
  href: string;
  label: string;
  short: string;
  also?: string[];
  icon: DoodleName | "placard";
};

export const NAV_LINKS: NavLink[] = [
  { href: "/menu", label: "Menu", short: "Menu", icon: "menu" },
  { href: "/recettes", label: "Recettes", short: "Recettes", icon: "recettes" },
  { href: "/kaddy", label: "Mon Kaddy", short: "Mon Kaddy", also: ["/reglages"], icon: "kaddy" },
  { href: "/placard", label: "Mon placard", short: "Mon placard", icon: "placard" },
];

const MOBILE_ORDER = ["/menu", "/recettes", "/placard", "/kaddy"];
export const MOBILE_LINKS = MOBILE_ORDER.map((href) => NAV_LINKS.find((l) => l.href === href)!);

const under = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

export const isActive = (pathname: string, link: { href: string; also?: string[] }) =>
  [link.href, ...(link.also ?? [])].some((href) => under(pathname, href));
