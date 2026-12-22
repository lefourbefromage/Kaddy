// Line icons of the shell that the doodle set does not have (24 × 24, stroke = currentColor).
// The others come from src/components/icons/Icon.tsx.
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 20, strokeWidth = 2, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}






export const IconAisles = (p: IconProps) => (
  <Icon strokeWidth={2.2} {...p}>
    <path d="M8 6h12M8 12h12M8 18h12" />
    <path d="M3.5 5l1 1-1 1M3.5 11l1 1-1 1M3.5 17l1 1-1 1" />
  </Icon>
);

/** Ingrédients (Gestion): a price tag, the product and its place. */
export const IconIngredients = (p: IconProps) => (
  <Icon strokeWidth={2.2} {...p}>
    <path d="M3 12.6V4h8.6l9 9-8.6 8.6-9-9z" />
    <path d="M7.5 8.5h.01" />
  </Icon>
);

/** Tableau de bord (admin): three columns on a baseline. */
export const IconDashboard = (p: IconProps) => (
  <Icon strokeWidth={2.2} {...p}>
    <path d="M4 20h16M7 16v-4M12 16V5M17 16V9" />
  </Icon>
);

/** Conserve: a can, its lid half open (provisional, until the doodle set has one). */
export const IconCan = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.5 9h15M4.5 21.5h15M6 9v12.5M18 9v12.5" />
    <path d="M5 8.5l12.5-6" />
    <path d="M6 13h12M6 17.5h12" />
  </Icon>
);

export const IconSignOut = (p: IconProps) => (
  <Icon strokeWidth={2.2} {...p}>
    <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
    <path d="M10 16l-4-4 4-4M6 12h10" />
  </Icon>
);




