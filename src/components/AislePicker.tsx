"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AISLES, aisleDot } from "@/lib/aisles";
import { useDropdownSpace } from "@/lib/useDropdownSpace";
import styles from "./AislePicker.module.css";

/**
 * "Choisir un rayon": a chip that opens the list of aisles. `discret` (« Changer »): a quiet chip
 * for a product that already has an aisle. `icon`: a round icon button instead (Ingrédients,
 * « Déplacer »), named by `label`.
 */
export function AislePicker({
  name,
  onPick,
  discret = false,
  icon,
  label,
}: {
  name: string;
  onPick: (aisleId: string) => void;
  discret?: boolean;
  icon?: ReactNode;
  label?: string;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useDropdownSpace(ref, menuRef, open);

  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLButtonElement>("[data-aisle]")?.focus();
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.key !== "Escape") return;
        setOpen(false);
        buttonRef.current?.focus();
      } else if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className={styles.wrap} data-aisle-picker={open ? "open" : ""}>
      <button
        ref={buttonRef}
        type="button"
        className={icon ? styles.iconButton : `${styles.chip} ${discret ? styles.discret : ""} kd-hit`}
        aria-expanded={open}
        aria-controls={`${uid}-menu`}
        aria-label={label ?? (discret ? `Changer le rayon de ${name}` : `Choisir un rayon pour ${name}`)}
        title={icon ? label : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        {icon ?? (discret ? "Changer" : "Choisir un rayon")}
      </button>
      {open && (
        <div ref={menuRef} id={`${uid}-menu`} role="group" aria-label={`Rayon de ${name}`} className={styles.menu}>
          {AISLES.map((a) => (
            <button
              key={a.id}
              type="button"
              data-aisle={a.id}
              className={styles.item}
              onClick={() => {
                setOpen(false);
                onPick(a.id);
              }}
            >
              <span className={styles.swatch} style={{ background: aisleDot(a.id) }} aria-hidden="true" />
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
