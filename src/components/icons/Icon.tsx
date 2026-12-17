import type { SVGProps } from "react";
import { DOODLE, type DoodleName } from "./doodlePaths";

export type { DoodleName } from "./doodlePaths";

type IconProps = Omit<SVGProps<SVGSVGElement>, "name" | "style"> & {
  name: DoodleName;
  /** "line" everywhere; "full" for the active navigation tab (falls back to line). */
  variant?: "line" | "full";
  size?: number;
  style?: React.CSSProperties;
  /** Accessible name. Without it the icon is decorative (aria-hidden). */
  label?: string;
};

/** Hand-drawn « Icône doodle v2 » (DESIGN.md, Icons). Painted in currentColor. */
export function Icon({ name, variant = "line", size = 24, label, ...rest }: IconProps) {
  const icon = DOODLE[name];
  const paths = (variant === "full" && icon.full) || icon.line;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      focusable="false"
      {...rest}
    >
      {paths.map((p, i) => (
        <path key={i} d={p.d} fillRule={p.evenOdd ? "evenodd" : undefined} clipRule={p.evenOdd ? "evenodd" : undefined} />
      ))}
    </svg>
  );
}
