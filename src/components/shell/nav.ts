import type { DoodleName } from "@/components/icons/Icon";

// The pages, in navigation order (PRODUCT.md). `also`: other sections shown under that entry
// (the aisle order belongs to Mon Kaddy).
export const NAV_LINKS: {
  href: string;
  label: string;
  short: string;
  also?: string[];
  icon: DoodleName;
}[] = [
  { href: "/menu", label: "Menu", short: "Menu", icon: "menu" },
  { href: "/recettes", label: "Recettes", short: "Recettes", icon: "recettes" },
  { href: "/kaddy", label: "Mon Kaddy", short: "Mon Kaddy", also: ["/reglages"], icon: "kaddy" },
];

const under = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

export const isActive = (pathname: string, link: { href: string; also?: string[] }) =>
  [link.href, ...(link.also ?? [])].some((href) => under(pathname, href));
