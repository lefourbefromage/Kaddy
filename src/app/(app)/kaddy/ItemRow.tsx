"use client";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Icon } from "@/components/icons/Icon";
import { JarIcon } from "@/components/icons/JarIcon";
import styles from "./kaddy.module.css";

/** Width of the two actions a swipe uncovers (« Je l'ai déjà », « Retirer »). */
const ACTIONS = 152;
const OPEN_AT = 60; // released past this, the row stays open
const SLOP = 8; // a finger moving less than this is still a tap or a press
const LONG_PRESS_MS = 500;
const MENU_MARGIN = 8; // kept free under the « … » menu

/**
 * A Mon Kaddy row with its two actions: « Je l'ai déjà » (Mon placard) and « Retirer cette semaine ».
 * Desktop: a « … » menu (Figma 228:3224). Phone: swipe left to uncover them (228:1840), or keep a
 * finger on the row for a sheet (247:1686, opened by the parent through onLongPress). The
 * uncovered buttons stay in the accessibility tree: focusing one opens the row.
 */
export function ItemRow({
  id,
  name,
  desktop,
  open,
  onOpenChange,
  onHaveIt,
  onRemove,
  onLongPress,
  bounce = false,
  children,
}: {
  id: string;
  name: string;
  desktop: boolean;
  /** phone: the actions are uncovered; desktop: the « … » menu is open */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHaveIt: () => void;
  onRemove: () => void;
  onLongPress: () => void;
  /** phone: the once-only hint that the row slides (Figma 255:1741) */
  bounce?: boolean;
  children: ReactNode;
}) {
  if (desktop) return <DesktopRow {...{ id, name, open, onOpenChange, onHaveIt, onRemove }}>{children}</DesktopRow>;
  return <PhoneRow {...{ id, name, open, onOpenChange, onHaveIt, onRemove, onLongPress, bounce }}>{children}</PhoneRow>;
}

function DesktopRow({
  id,
  name,
  open,
  onOpenChange,
  onHaveIt,
  onRemove,
  children,
}: {
  id: string;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHaveIt: () => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const wrap = useRef<HTMLLIElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  // The menu opens above its row when there is no room under it: at the bottom of the window, or of
  // the list, whose CSS columns cut whatever passes their start or their end.
  useLayoutEffect(() => {
    const el = menu.current;
    const row = wrap.current?.getBoundingClientRect();
    if (!open || !el || !row) return;
    // a menu split between two columns has one box in each
    const height = [...el.getClientRects()].reduce((sum, r) => sum + r.height, 0);
    const list = el.closest(`.${styles.aisles}`)?.getBoundingClientRect();
    const fitsBelow = row.bottom + height <= Math.min(window.innerHeight - MENU_MARGIN, list?.bottom ?? Infinity);
    const fitsAbove = row.top - height >= (list?.top ?? 0);
    el.toggleAttribute("data-up", !fitsBelow && fitsAbove);
    el.scrollIntoView({ block: "nearest" }); // first row of a column, at the bottom of the window
  }, [open]);

  // The parent passes a new function on each render: keep the listeners on the latest one.
  const change = useRef(onOpenChange);
  useEffect(() => {
    change.current = onOpenChange;
  });

  useEffect(() => {
    if (!open) return;
    const onOpenChange = (o: boolean) => change.current(o);
    wrap.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const away = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && onOpenChange(false);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onOpenChange(false);
        button.current?.focus();
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const items = [...(wrap.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
        const i = items.indexOf(document.activeElement as HTMLElement);
        if (i < 0) return;
        e.preventDefault();
        items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
      }
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <li ref={wrap} id={id} className={styles.row} data-menu-open={open || undefined}>
      {children}
      <button
        ref={button}
        type="button"
        className={`${styles.more} kd-hit`}
        aria-label={`Actions pour ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
      >
        <Icon name="plus_actions" size={20} className={styles.moreLine} />
        <Icon name="plus_actions" variant="full" size={20} className={styles.moreFull} />
      </button>
      {open && (
        <div ref={menu} className={styles.rowMenu} role="menu" aria-label={`Actions pour ${name}`}>
          <button
            type="button"
            role="menuitem"
            className={styles.rowMenuItem}
            onClick={() => {
              onOpenChange(false);
              onHaveIt();
            }}
          >
            Je l’ai déjà
            <span className={styles.rowMenuSub}>ranger au placard pour de bon</span>
          </button>
          <hr className={styles.rowMenuRule} />
          <button
            type="button"
            role="menuitem"
            className={styles.rowMenuItem}
            onClick={() => {
              onOpenChange(false);
              onRemove();
            }}
          >
            Retirer cette semaine
          </button>
        </div>
      )}
    </li>
  );
}

function PhoneRow({
  id,
  name,
  open,
  onOpenChange,
  onHaveIt,
  onRemove,
  onLongPress,
  bounce,
  children,
}: {
  id: string;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHaveIt: () => void;
  onRemove: () => void;
  onLongPress: () => void;
  bounce: boolean;
  children: ReactNode;
}) {
  const [drag, setDrag] = useState<number | null>(null); // offset while the finger moves
  const gesture = useRef<{ x: number; y: number; base: number; swiping: boolean; timer?: number; pressed: boolean } | null>(null);
  const swallowClick = useRef(false);

  useEffect(() => () => clearTimeout(gesture.current?.timer), []);

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // The stepper, « Choisir un rayon »: their own taps, no swipe or long press from them.
    if ((e.target as HTMLElement).closest("button, a, input, select, [role=listbox]")) return;
    const g = { x: e.clientX, y: e.clientY, base: open ? -ACTIONS : 0, swiping: false, pressed: false, timer: 0 };
    g.timer = window.setTimeout(() => {
      g.pressed = true;
      swallowClick.current = true;
      navigator.vibrate?.(10);
      onLongPress();
    }, LONG_PRESS_MS);
    gesture.current = g;
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || g.pressed) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.swiping) {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
      clearTimeout(g.timer);
      // A vertical move is the page scrolling: let it go.
      if (Math.abs(dy) >= Math.abs(dx)) {
        gesture.current = null;
        return;
      }
      g.swiping = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId); // keep the finger's moves when it leaves the row
      } catch {} // the pointer is already gone
    }
    setDrag(Math.max(-ACTIONS - 24, Math.min(0, g.base + dx)));
  }

  function onPointerEnd() {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    clearTimeout(g.timer);
    if (g.swiping) {
      swallowClick.current = true;
      onOpenChange((drag ?? g.base) < -OPEN_AT);
    }
    setDrag(null);
  }

  const offset = drag ?? (open ? -ACTIONS : 0);

  return (
    <li id={id} className={styles.swipeRow}>
      <div className={styles.swipeActions}>
        <button
          type="button"
          className={styles.swipeHave}
          onFocus={() => onOpenChange(true)}
          onClick={() => {
            onOpenChange(false);
            onHaveIt();
          }}
        >
          <JarIcon size={22} />
          Je l’ai déjà
          <span className={styles.srOnly}> : ranger {name} au placard</span>
        </button>
        <button
          type="button"
          className={styles.swipeRemove}
          onFocus={() => onOpenChange(true)}
          onClick={() => {
            onOpenChange(false);
            onRemove();
          }}
        >
          <Icon name="fermer" size={20} />
          Retirer
          <span className={styles.srOnly}> {name} cette semaine</span>
        </button>
      </div>
      <div
        className={styles.row}
        data-swipe-front
        data-dragging={drag != null || undefined}
        data-rebond={bounce || undefined}
        style={{ transform: offset ? `translateX(${offset}px)` : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onContextMenu={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          // the click that ends a swipe or a long press is not a tap on the row
          if (swallowClick.current) {
            swallowClick.current = false;
            e.stopPropagation();
            e.preventDefault();
            return;
          }
          if (open) {
            e.stopPropagation();
            onOpenChange(false);
          }
        }}
      >
        {children}
      </div>
    </li>
  );
}
