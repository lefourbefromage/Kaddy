import type { SVGProps } from "react";

type Props = Omit<SVGProps<SVGSVGElement>, "name"> & {
  size?: number;
  /** "full" for the active navigation tab: the jar is filled with a wash of its colour. */
  variant?: "line" | "full";
};

/**
 * « Mon placard » jar. Provisional icon (Figma « Icône · placard (provisoire) » 211:1464),
 * drawn by hand until the Icône doodle v2 set gets its own. Painted in currentColor.
 */
export function JarIcon({ size = 24, variant = "line", ...rest }: Props) {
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
      {variant === "full" && (
        <path
          d="M5.85 4.8C4.35 5.47 3.68 6.67 3.68 8.25c.07 2.33 0 4.58.22 6.68.15.75.68 1.2 1.5 1.27 2.4.15 4.88.23 7.28 0 .82-.07 1.35-.6 1.42-1.35.23-2.17.15-4.42.08-6.6-.08-1.58-.83-2.78-2.25-3.45z"
          fill="currentColor"
          fillOpacity={0.22}
          stroke="none"
        />
      )}
      <path d="M5.4 2.55c2.475-.225 4.8-.15 7.275.075" />
      <path d="M5.7 2.7c-.15.825-.075 1.5.15 2.175M12.375 2.7c.225.75.15 1.5-.075 2.175" />
      <path d="M5.85 4.8C4.35 5.475 3.675 6.675 3.675 8.25c.075 2.325 0 4.575.225 6.675.15.75.675 1.2 1.5 1.275 2.4.15 4.875.225 7.275 0 .825-.075 1.35-.6 1.425-1.35.225-2.175.15-4.425.075-6.6-.075-1.575-.825-2.775-2.25-3.45" />
      <path d="M6.45 9.15c1.725-.15 3.375-.15 5.1.075" />
    </svg>
  );
}
