"use client";

import { useEffect, useId, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { Modal } from "@/components/Modal";
import { areClose, fold, titleWords } from "@/lib/normalize";
import type { Recipe } from "@/lib/recipes";
import {
  DEFAULT_LEFTOVER_SERVINGS,
  namedDish,
  parseSlotKey,
  recipeDish,
  recipeIdsOf,
  slotKey,
  slotLabel,
  slotTitle,
  type Slot,
  type SlotRef,
} from "@/lib/weeks";
import { useDropdownSpace } from "@/lib/useDropdownSpace";
import { startDragGhost } from "./dragGhost";
import styles from "./menu.module.css";

export type Choice =
  | { kind: "recipe"; recipeId: string }
  | { kind: "create"; title: string }
  | { kind: "simple"; name: string }
  | { kind: "leftover"; recipeId: string; of: string };

/** The slot a menu choice writes (a new recipe is created first, by the caller). */
export function slotOfChoice(choice: Exclude<Choice, { kind: "create" }>): Slot {
  if (choice.kind === "recipe") return recipeDish(choice.recipeId);
  if (choice.kind === "simple") return namedDish(choice.name);
  return { ...choice, servings: DEFAULT_LEFTOVER_SERVINGS };
}

type Option = { id: string; label: string; hint?: string; choice: Choice };

/**
 * A dish earlier in the week (or last Sunday, for Monday) that this slot can be the leftovers of.
 * key: "tue.dinner" in the same week, "2026-W44/sun.dinner" in the previous one.
 */
export type LeftoverSource = { recipeId: string; title: string; key: string; when: string };

type Props = {
  slotRef: SlotRef;
  slot: Slot | undefined;
  recipesById: Map<string, Recipe>;
  recipes: Recipe[];
  editing: boolean;
  leftoverSources: LeftoverSource[];
  onEdit: () => void;
  onCancel: () => void;
  onChoose: (choice: Choice) => void;
  onClear: () => void;
  onOpenRecipe: (recipe: Recipe) => void;
  onToggleDone: () => void;
  /** A meal of the week was dropped here (swap when this slot is filled). */
  onMove: (from: SlotRef) => void;
  /** "Déplacer…" in the "…" menu: the keyboard and phone way to move. */
  onAskMove: () => void;
};

export function SlotCard(props: Props) {
  const { slot, editing } = props;
  if (editing) return <SlotEditor {...props} />;
  if (!slot) return <EmptySlot {...props} />;
  return <FilledSlot {...props} slot={slot} />;
}

const mealLabel = (ref: SlotRef) => (ref.meal === "lunch" ? "Midi" : "Soir");

/* ---------- Drag & drop (mouse only; phones and keyboards use "Déplacer…") ---------- */

const DRAG_TYPE = "application/x-kaddy-slot";

function useFinePointer() {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    const update = () => setFine(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return fine;
}

function useSlotDrop(slotRef: SlotRef, onMove: (from: SlotRef) => void) {
  const [over, setOver] = useState(false);
  const accepts = (e: DragEvent) => e.dataTransfer.types.includes(DRAG_TYPE);
  return {
    over,
    handlers: {
      onDragOver: (e: DragEvent) => {
        if (!accepts(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOver(true);
      },
      onDragLeave: (e: DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      },
      onDrop: (e: DragEvent) => {
        if (!accepts(e)) return;
        e.preventDefault();
        setOver(false);
        const from = e.dataTransfer.getData(DRAG_TYPE);
        if (from && from !== slotKey(slotRef)) onMove(parseSlotKey(from));
      },
    },
  };
}

function EmptySlot({ slotRef, onEdit, onMove }: Props) {
  const drop = useSlotDrop(slotRef, onMove);
  return (
    <button
      type="button"
      className={`${styles.slot} ${styles.slotEmpty} ${drop.over ? styles.slotDropTarget : ""}`}
      onClick={onEdit}
      {...drop.handlers}
    >
      <span className="kd-label">{mealLabel(slotRef)}</span>
      <span className={styles.slotPlaceholder}>Quel plat ?</span>
      <span className={styles.srOnly}>, {slotLabel(slotRef)}, vide</span>
    </button>
  );
}

/* ---------- Editing: quick entry with suggestions (WAI-ARIA combobox) ---------- */

function SlotEditor({ slotRef, recipes, leftoverSources, onCancel, onChoose }: Props) {
  const uid = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [pickingLeftover, setPickingLeftover] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // A tap outside the slot cancels the entry. Not left to blur: Safari doesn't focus a tapped
  // button, so a tap on "Reste" or a leftover blurs the field with no relatedTarget and would
  // close the slot before the click lands. A click, not a pointerdown, so scrolling the page
  // with the keyboard open keeps the entry; attached after the click that opened the slot.
  const cancelRef = useRef(onCancel);
  useEffect(() => {
    cancelRef.current = onCancel;
  });
  useEffect(() => {
    const cancel = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) cancelRef.current();
    };
    const t = window.setTimeout(() => document.addEventListener("click", cancel));
    return () => {
      clearTimeout(t);
      document.removeEventListener("click", cancel);
    };
  }, []);

  const options = useMemo(() => {
    const q = query.trim();
    if (!q) return [] as Option[];
    const fq = fold(q);
    const words = titleWords(q);
    const matches = recipes
      .filter((r) => fold(r.title).includes(fq) || areClose(words, r.titleWords ?? titleWords(r.title)))
      .sort((a, b) => Number(fold(b.title).startsWith(fq)) - Number(fold(a.title).startsWith(fq)))
      .slice(0, 6)
      .map((r): Option => ({ id: r.id, label: r.title, choice: { kind: "recipe", recipeId: r.id } }));
    const exact = recipes.some((r) => fold(r.title) === fq);
    if (!exact) {
      matches.push(
        { id: "create", label: `Ajouter « ${q} »`, hint: "Nouveau repas, à détailler plus tard si besoin", choice: { kind: "create", title: q } },
        { id: "simple", label: `Repas simple « ${q} »`, hint: "Sans recette", choice: { kind: "simple", name: q } },
      );
    }
    return matches;
  }, [query, recipes]);

  const current = Math.min(active, Math.max(options.length - 1, 0));

  const listRef = useRef<HTMLUListElement>(null);
  useDropdownSpace(boxRef, listRef, options.length > 0);
  // The list scrolls when it is short on room: keep the active option in view.
  useEffect(() => {
    if (options.length) document.getElementById(`${uid}-opt-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [options.length, current, uid]);

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && options.length) {
      e.preventDefault();
      setActive((current + 1) % options.length);
    } else if (e.key === "ArrowUp" && options.length) {
      e.preventDefault();
      setActive((current - 1 + options.length) % options.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (options[current]) onChoose(options[current].choice);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onCancel();
    }
  }

  return (
    <div
      ref={boxRef}
      className={`${styles.slot} ${styles.slotEditing}`}
      onBlur={(e) => {
        // Focus moved to another element (Tab out, another slot): cancel. A blur to nowhere
        // is left to the outside-click listener above.
        if (e.relatedTarget && !boxRef.current?.contains(e.relatedTarget as Node)) onCancel();
      }}
      // clicks inside the leftover dialog bubble here through the DOM: leave them alone
      onClick={(e) => {
        if (!(e.target as Element).closest("dialog")) inputRef.current?.focus();
      }}
    >
      <label htmlFor={`${uid}-input`} className={`kd-label ${styles.editingLabel}`}>
        {mealLabel(slotRef)}
        <span className={styles.srOnly}> du {slotLabel(slotRef)}</span>
      </label>
      <input
        ref={inputRef}
        id={`${uid}-input`}
        type="text"
        role="combobox"
        aria-expanded={options.length > 0}
        aria-controls={`${uid}-list`}
        aria-autocomplete="list"
        aria-activedescendant={options.length ? `${uid}-opt-${current}` : undefined}
        autoComplete="off"
        placeholder="Quel plat ?"
        className={styles.slotInput}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setPickingLeftover(false);
        }}
        onKeyDown={onKeyDown}
      />

      {options.length > 0 && (
        <ul ref={listRef} id={`${uid}-list`} role="listbox" aria-label="Suggestions" className={styles.suggestions}>
          {options.map((o, i) => (
            <li
              key={o.id}
              id={`${uid}-opt-${i}`}
              role="option"
              aria-selected={i === current}
              className={styles.suggestion}
              // mousedown keeps the input focused, so the slot doesn't close before the click
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => onChoose(o.choice)}
            >
              <span className={styles.suggestionLabel}>{o.label}</span>
              {o.hint && <span className={styles.suggestionHint}>{o.hint}</span>}
            </li>
          ))}
        </ul>
      )}

      {!query.trim() && (
        <>
          <span className={styles.flexFill} />
          <button type="button" className={`${styles.resteButton} kd-hit`} onClick={() => setPickingLeftover(true)}>
            <RefreshIcon />
            Reste
          </button>
        </>
      )}

      {pickingLeftover && (
        <LeftoverDialog
          slotRef={slotRef}
          sources={leftoverSources}
          onClose={() => setPickingLeftover(false)}
          onChoose={onChoose}
        />
      )}
    </div>
  );
}

/** "Reste de quel plat ?": the dishes earlier in the week. Rendered inside the slot so focus stays "in" it. */
function LeftoverDialog({
  slotRef,
  sources,
  onClose,
  onChoose,
}: {
  slotRef: SlotRef;
  sources: LeftoverSource[];
  onClose: () => void;
  onChoose: (choice: Choice) => void;
}) {
  const uid = useId();
  return (
    <Modal labelledBy={`${uid}-title`} onClose={onClose} narrow>
      <div className={styles.leftoverHead}>
        <div className={styles.leftoverHeadText}>
          <span className="kd-label">{slotLabel(slotRef)}</span>
          <h2 id={`${uid}-title`} className={styles.leftoverTitle}>
            Reste de quel plat ?
          </h2>
        </div>
        <button type="button" aria-label="Fermer" className={styles.leftoverClose} onClick={onClose}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      {sources.length ? (
        <ul className={styles.leftoverList}>
          {sources.map((s) => (
            <li key={s.key}>
              <button
                type="button"
                className={styles.leftoverOption}
                onClick={() => onChoose({ kind: "leftover", recipeId: s.recipeId, of: s.key })}
              >
                <span className={styles.leftoverDish}>{s.title}</span>
                <span className={styles.leftoverWhen}>{s.when}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.leftoverNone}>
          {slotRef.day !== "mon"
            ? "Aucun plat plus tôt dans la semaine."
            : slotRef.meal === "lunch"
              ? "Aucun plat dimanche dernier."
              : "Aucun plat dimanche dernier ni ce midi."}
        </p>
      )}
    </Modal>
  );
}

/* ---------- Filled ---------- */

function FilledSlot({
  slotRef,
  slot,
  recipesById,
  onEdit,
  onClear,
  onOpenRecipe,
  onToggleDone,
  onMove,
  onAskMove,
}: Props & { slot: Slot }) {
  const recipeIds = slot.kind === "leftover" ? [slot.recipeId] : recipeIdsOf(slot);
  const recipe = recipeIds.length ? recipesById.get(recipeIds[0]) : undefined;
  const name = slotTitle(slot, (id) => recipesById.get(id)?.title);
  const sub = slot.kind === "meal" && !recipeIds.length ? "Repas simple" : null;
  // A ticked meal was eaten: it stays put (no drag, no drop, no "…"); untick it to change it.
  const draggable = useFinePointer() && !slot.done;
  const [dragging, setDragging] = useState(false);
  const drop = useSlotDrop(slotRef, onMove);

  const classes = [
    styles.slot,
    styles.slotFilled,
    slot.kind === "leftover" && styles.slotLeftover,
    slot.done && styles.slotDone,
    dragging && styles.slotDragging,
    drop.over && !dragging && !slot.done && styles.slotDropTarget,
  ];
  return (
    <div
      className={classes.filter(Boolean).join(" ")}
      draggable={draggable || undefined}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, slotKey(slotRef));
        e.dataTransfer.effectAllowed = "move";
        startDragGhost(e, styles.dragGhost);
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
      {...(slot.done ? {} : drop.handlers)}
    >
      <div className={styles.slotTop}>
        <span className="kd-label">{mealLabel(slotRef)}</span>
        {slot.kind === "leftover" && (
          <span className={styles.restePill}>
            <RefreshIcon size={12} />
            Reste
          </span>
        )}
      </div>
      <span className={styles.dishRow}>
        <span className={styles.dish}>{name}</span>
      </span>
      {sub && <span className={styles.slotSub}>{sub}</span>}
      <div className={styles.slotActions}>
        <button
          type="button"
          className={`${styles.doneButton} kd-hit`}
          aria-pressed={!!slot.done}
          aria-label={`Fait : ${name}`}
          title={slot.done ? "Marquer comme pas encore fait" : "Marquer comme fait"}
          onClick={onToggleDone}
        >
          {/* Ticked: the button offers the way back (undo arrow), the fade already says "fait". */}
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            {slot.done ? <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /> : <path d="M5 12.5l4.5 4.5L19 7.5" />}
          </svg>
        </button>
        {slot.kind === "meal" && recipe && (
          <button
            type="button"
            className={`${styles.eye} kd-hit`}
            aria-label={`Voir la recette ${recipe.title}`}
            title="Voir la recette"
            onClick={() => onOpenRecipe(recipe)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12s3.5-6.5 9-6.5 9 6.5 9 6.5-3.5 6.5-9 6.5S3 12 3 12z" />
              <circle cx="12" cy="12" r="2.8" />
            </svg>
          </button>
        )}
        {!slot.done && (
          <SlotMenu label={`Actions du repas ${slotLabel(slotRef)}`} onChange={onEdit} onMove={onAskMove} onClear={onClear} />
        )}
      </div>
    </div>
  );
}

/** The "…" menu of a filled slot. */
function SlotMenu({
  label,
  onChange,
  onMove,
  onClear,
}: {
  label: string;
  onChange: () => void;
  onMove: () => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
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
    <div ref={ref} className={styles.menuWrap}>
      <button
        ref={buttonRef}
        type="button"
        className={`${styles.more} kd-hit`}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      </button>
      {open && (
        <div className={styles.menu}>
          <button
            type="button"
            className={styles.menuItem}
            onClick={() => {
              setOpen(false);
              onChange();
            }}
          >
            Changer de plat
          </button>
          <button
            type="button"
            className={styles.menuItem}
            onClick={() => {
              setOpen(false);
              onMove();
            }}
          >
            Déplacer…
          </button>
          <button
            type="button"
            className={styles.menuItem}
            onClick={() => {
              setOpen(false);
              onClear();
            }}
          >
            Retirer du menu
          </button>
        </div>
      )}
    </div>
  );
}

/** "Déplacer vers quel repas ?": the other slots of the week (ticked ones excepted); a filled one swaps. */
export function MoveDialog({
  from,
  options,
  onClose,
  onPick,
}: {
  from: SlotRef;
  options: { ref: SlotRef; dish: string | null; done: boolean }[];
  onClose: () => void;
  onPick: (to: SlotRef) => void;
}) {
  const uid = useId();
  const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  return (
    <Modal labelledBy={`${uid}-title`} onClose={onClose} narrow>
      <div className={styles.leftoverHead}>
        <div className={styles.leftoverHeadText}>
          <span className="kd-label">{slotLabel(from)}</span>
          <h2 id={`${uid}-title`} className={styles.leftoverTitle}>
            Déplacer vers quel repas ?
          </h2>
        </div>
        <button type="button" aria-label="Fermer" className={styles.leftoverClose} onClick={onClose}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <ul className={styles.leftoverList}>
        {options
          .filter((o) => slotKey(o.ref) !== slotKey(from) && !o.done)
          .map((o) => (
            <li key={slotKey(o.ref)}>
              <button type="button" className={styles.leftoverOption} onClick={() => onPick(o.ref)}>
                <span className={styles.leftoverDish}>{capitalize(slotLabel(o.ref))}</span>
                <span className={styles.leftoverWhen}>{o.dish ? `Échanger avec ${o.dish}` : "Libre"}</span>
              </button>
            </li>
          ))}
      </ul>
    </Modal>
  );
}

function RefreshIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={styles.refresh}>
      <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" />
      <path d="M4 4v4h4" />
      <path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" />
      <path d="M20 20v-4h-4" />
    </svg>
  );
}

