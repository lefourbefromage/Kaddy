import type { SVGProps } from "react";

type Props = Omit<SVGProps<SVGSVGElement>, "name"> & { size?: number };

/**
 * « Déplacer » (Menu, bar of a dish to come): four arrows. Provisional icon, drawn by hand in the
 * doodle stroke until the Icône doodle v2 set gets its own. Painted in currentColor.
 */
export function MoveIcon({ size = 24, ...rest }: Props) {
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
      <path d="M9.05 2.2c-.1 4.5-.08 9.05.02 13.6" />
      <path d="M2.2 9.05c4.5-.13 9.05-.1 13.6 0" />
      <path d="M6.95 4.2c.75-.6 1.45-1.27 2.1-2 .6.75 1.27 1.42 2 2" />
      <path d="M6.95 13.8c.75.6 1.45 1.27 2.12 2 .6-.75 1.25-1.42 1.98-2" />
      <path d="M4.2 6.95c-.6.75-1.27 1.45-2 2.1.75.6 1.42 1.27 2 2" />
      <path d="M13.8 6.95c.6.75 1.27 1.45 2 2.1-.75.6-1.42 1.27-2 2" />
    </svg>
  );
}
