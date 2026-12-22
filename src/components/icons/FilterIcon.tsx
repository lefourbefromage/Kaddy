import type { SVGProps } from "react";

type Props = Omit<SVGProps<SVGSVGElement>, "name"> & { size?: number };

/**
 * « Filtres » (Menu, recipe list): three lines, each shorter than the one above. Provisional icon,
 * drawn by hand in the doodle stroke until the Icône doodle v2 set gets its own. Painted in currentColor.
 */
export function FilterIcon({ size = 24, ...rest }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.575}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d="M2.7 4.75c4.2-.17 8.4-.14 12.6.05" />
      <path d="M5.1 9.08c2.6-.12 5.25-.1 7.85.04" />
      <path d="M7.5 13.35c1-.07 2.05-.06 3.05.04" />
    </svg>
  );
}
