// Line icons of the Ingrédients rows that the doodle set does not have (24 × 24, stroke = currentColor).
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Line({ size = 18, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** « Déplacer »: into another aisle. */
export const IconMove = (p: IconProps) => (
  <Line {...p}>
    <path d="M4 7h11M4 12h7M4 17h7" />
    <path d="M15 13l4 3.5-4 3.5M19 16.5h-6" />
  </Line>
);

/** « Modifier »: a pencil. */
export const IconEdit = (p: IconProps) => (
  <Line {...p}>
    <path d="M4 20h4L19 9l-4-4L4 16v4z" />
    <path d="M13.5 6.5l4 4" />
  </Line>
);
