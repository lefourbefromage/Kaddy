import type { SVGProps } from "react";

type Props = Omit<SVGProps<SVGSVGElement>, "name"> & { size?: number };

/**
 * « Liste » (Menu, Calendrier | Liste switch): three rows, a dot and a line each. Provisional icon,
 * drawn by hand in the doodle stroke until the Icône doodle v2 set gets its own. Painted in currentColor.
 */
export function ListIcon({ size = 24, ...rest }: Props) {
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
      <path d="M3.3 4.65h.08M3.35 9.05h.08M3.3 13.4h.08" strokeWidth={2.4} />
      <path d="M6.6 4.7c2.7-.15 5.4-.12 8.1.05" />
      <path d="M6.6 9.08c2.55-.12 5.25-.1 7.95.04" />
      <path d="M6.6 13.4c2.7-.13 5.32-.1 8.02.06" />
    </svg>
  );
}
