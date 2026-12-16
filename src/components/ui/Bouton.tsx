import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type DoodleName } from "@/components/icons/Icon";
import styles from "./Bouton.module.css";

// Component « Bouton » (DESIGN.md, Components): pill, icon first.
// primaire = encre + yellow icon (one main action per screen), secondaire = white + outline,
// doux = lavande (additions inside content), jaune = the yellow CTA ("Lancer les courses").
// L 48 (page action), M 40 (toolbars), S 32 (inside content; 44px hit area via .kd-hit).

type Common = {
  variante?: "primaire" | "secondaire" | "doux" | "jaune";
  taille?: "L" | "M" | "S";
  icone?: DoodleName;
  /** Trailing icon, only for buttons that open a menu (chevron_bas). */
  iconeFin?: DoodleName;
  /** Icon-only button: children are dropped and `label` becomes the accessible name. */
  label?: string;
  className?: string;
  children?: ReactNode;
};

type AsButton = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };
type AsLink = Common & { href: string; onClick?: () => void };

const ICON_SIZE = { L: 18, M: 16, S: 14 } as const;

export function Bouton(props: AsButton | AsLink) {
  const { variante = "secondaire", taille = "M", icone, iconeFin, label, className, children } = props;
  const iconOnly = !!label && !children;
  const cls = [
    styles.bouton,
    styles[variante],
    styles[`t${taille}`],
    iconOnly && styles.seul,
    taille !== "L" && "kd-hit", // S 32 and M 40 keep a 44px hit area
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const size = ICON_SIZE[taille];
  const content = (
    <>
      {icone && <Icon name={icone} size={size} className={styles.icone} />}
      {!iconOnly && children}
      {iconeFin && <Icon name={iconeFin} size={size} className={styles.iconeFin} />}
    </>
  );

  if (props.href !== undefined) {
    return (
      <Link href={props.href} onClick={props.onClick} className={cls} aria-label={iconOnly ? label : undefined}>
        {content}
      </Link>
    );
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { variante: _v, taille: _t, icone: _i, iconeFin: _f, label: _l, className: _c, children: _ch, type, ...rest } = props;
  return (
    <button type={type ?? "button"} className={cls} aria-label={iconOnly ? label : undefined} {...rest}>
      {content}
    </button>
  );
}
