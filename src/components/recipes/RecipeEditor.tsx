"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useKaddy } from "@/components/KaddyProvider";
import { Icon } from "@/components/icons/Icon";
import { Bouton } from "@/components/ui/Bouton";
import type { Catalog } from "@/lib/catalog";
import { GROUPS, type GroupId } from "@/lib/foodGroups";
import { editableParts, fromEditable, mentionQuery, toEditable, type MentionTarget } from "@/lib/mentions";
import { fold, keyOf } from "@/lib/normalize";
import { preparePhoto, removeFullPhoto, saveFullPhoto, useFullPhoto } from "@/lib/photos";
import { GROUP_SHORT, groupVars, recipeGroups } from "@/lib/plate";
import {
  DEFAULT_SERVINGS,
  RECIPE_TYPES,
  RECIPE_TYPE_LABELS,
  CAN_SIZES,
  CAN_UNITS,
  isCan,
  UNITS,
  createRecipe,
  deleteRecipe,
  findDuplicate,
  newIngredientId,
  newRecipeId,
  parseQty,
  safeUrl,
  unitLabel,
  updateRecipe,
  type Recipe,
  type RecipePhoto,
  type RecipeType,
  type Unit,
} from "@/lib/recipes";
import { setRecipeShared, useSharing } from "@/lib/sharing";
import { addDish, useWeeks, type SlotRef } from "@/lib/weeks";
import { IngredientNameInput } from "./IngredientNameInput";
import styles from "./recipeEditor.module.css";

export type EditorMode = "new" | "edit" | "todo";

const TITLES: Record<EditorMode, string> = {
  new: "Nouvelle recette",
  edit: "Modifier la recette",
  todo: "Compléter la recette",
};

const UNIT_HINTS: Record<Unit, string> = {
  g: "grammes",
  cl: "centilitres",
  ml: "millilitres",
  càc: "cuillère à café",
  càs: "cuillère à soupe",
  cm: "centimètres",
  pincée: "pincée",
  pièce: "à l’unité",
  boîte: "conserve moyenne, environ 265 g égoutté",
  "petite boîte": "petite conserve, environ 130 g égoutté",
  "grosse boîte": "grosse conserve, environ 530 g égoutté",
};

// Local keys for the editable rows, groups and steps (React keys only, never stored).
let seq = 0;
const nextKey = () => ++seq;

type Row = { key: number; ingId: string; name: string; qty: string; unit: Unit | null; group: number | null };
type Group = { key: number; name: string };
// text: the stored form (« @[id] »), shown through toEditable
type Step = { key: number; text: string };
type PhotoState =
  | { kind: "keep" }
  | { kind: "none" }
  | { kind: "new"; file: File; preview: string };

const qtyText = (n: number | null) => (n == null ? "" : String(n).replace(".", ","));
// Near the top or bottom of the screen, dragging a step scrolls the page.
const DRAG_EDGE = 96;
const focusSoon = (id: string) => setTimeout(() => document.getElementById(id)?.focus(), 0);

/** « modifiée il y a 2 min » */
function editedLabel(recipe: Recipe | null) {
  const at = recipe?.updatedAt?.toDate?.();
  if (!at) return null;
  const min = Math.round((Date.now() - at.getTime()) / 60000);
  if (min < 1) return "modifiée à l’instant";
  if (min < 60) return `modifiée il y a ${min} min`;
  if (min < 24 * 60) return `modifiée il y a ${Math.round(min / 60)} h`;
  return `modifiée le ${at.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`;
}

/* ---------- Small « … » menu of a row, a group or a step ---------- */

type MenuItem = { label: string; onSelect: () => void; danger?: boolean };

function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    wrap.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const all = [...(wrap.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [])];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    all[(i + (e.key === "ArrowDown" ? 1 : all.length - 1)) % all.length]?.focus();
  };
  return (
    <div className={styles.rowMenu} ref={wrap}>
      <button
        ref={button}
        type="button"
        className={`${styles.more} kd-hit`}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="plus_actions" size={18} />
      </button>
      {open && (
        <div className={styles.menu} role="menu" aria-label={label} onKeyDown={onMenuKey}>
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              className={`${styles.menuItem} ${it.danger ? styles.danger : ""}`}
              onClick={() => {
                setOpen(false);
                it.onSelect();
                button.current?.focus();
              }}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Waits for a Firestore write, but not for ever. The write is already applied to the local cache
 * (and kept in IndexedDB until it syncs), so the form can move on when the server's
 * acknowledgement is slow to come back: with several Kaddy tabs open, a throttled background tab
 * may be the one holding the connection. An error that comes back in time is still shown.
 */
function settled(write: Promise<unknown>, label: string, ms = 2000) {
  return Promise.race([
    write,
    new Promise<void>((resolve) => setTimeout(resolve, ms)).then(() => {
      write.catch((err) => console.error(label, "(after the form moved on)", err));
    }),
  ]);
}

/* ---------- A step: textarea over a highlight layer, @ suggestions ---------- */

/** Ingredients matching « @cr… » (names starting with it first); none once the name is complete. */
function mentionOptions(query: string | null, targets: MentionTarget[]) {
  if (query == null) return [];
  const f = fold(query);
  const named = targets.filter((t) => t.name.trim());
  if (named.some((t) => fold(t.name.trim()) === f)) return [];
  return named
    .filter((t) => fold(t.name).includes(f))
    .sort((a, b) => Number(!fold(a.name).startsWith(f)) - Number(!fold(b.name).startsWith(f)))
    .slice(0, 6);
}

function StepField({
  id,
  index,
  value,
  targets,
  onChange,
}: {
  id: string;
  index: number;
  value: string; // stored form
  targets: MentionTarget[];
  onChange: (stored: string) => void;
}) {
  const shown = toEditable(value, targets);
  const area = useRef<HTMLTextAreaElement>(null);
  const [caret, setCaret] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const [closed, setClosed] = useState(false);

  const q = caret == null ? null : mentionQuery(shown, caret);
  const options = mentionOptions(q?.query ?? null, targets);
  const open = !closed && options.length > 0;
  const current = Math.min(active, options.length - 1);

  function insert(t: MentionTarget) {
    if (!q || caret == null) return;
    const name = `@${t.name.trim().toLowerCase()}`;
    const next = shown.slice(0, q.at) + name + shown.slice(caret);
    const at = q.at + name.length;
    onChange(fromEditable(next, targets));
    setActive(0);
    setCaret(at);
    // once React has written the new value, put the caret right after the inserted name
    requestAnimationFrame(() => area.current?.setSelectionRange(at, at));
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (!open) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((current + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      insert(options[current]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setClosed(true);
    }
  }

  const sync = () => setCaret(area.current?.selectionStart ?? null);

  return (
    <div className={styles.stepField}>
      <div className={styles.stepMirror} aria-hidden="true">
        {editableParts(shown, targets).map((p, i) =>
          p.mention ? (
            <span key={i} className={styles.mention}>
              {p.text}
            </span>
          ) : (
            <span key={i}>{p.text}</span>
          ),
        )}
        {"​"}
      </div>
      <textarea
        ref={area}
        id={id}
        aria-label={`Étape ${index + 1}`}
        aria-autocomplete="list"
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-opt-${current}` : undefined}
        placeholder="Décris l’étape. Tape @ pour citer un ingrédient ou un groupe."
        className={styles.stepInput}
        value={shown}
        onChange={(e) => {
          setClosed(false);
          setCaret(e.target.selectionStart);
          onChange(fromEditable(e.target.value, targets));
        }}
        onSelect={sync}
        onClick={sync}
        onKeyDown={onKeyDown}
        onBlur={() => setCaret(null)}
      />
      {open && (
        <div className={styles.mentionList}>
          <p className={styles.mentionHead}>Ingrédients et groupes de la recette</p>
          <ul id={`${id}-list`} role="listbox" aria-label="Ingrédients et groupes de la recette">
            {options.map((t, i) => (
              <li
                key={t.id}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={i === current}
                className={styles.mentionOption}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => insert(t)}
              >
                {t.name}
                {t.group && <span className={styles.mentionKind}>groupe</span>}
              </li>
            ))}
          </ul>
          <p className={styles.mentionKeys} aria-hidden="true">
            ↵ insérer · échap fermer
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------- The editor ---------- */

/**
 * « Modifier la recette » / « Nouvelle recette » / « Compléter la recette », a full page
 * (Figma « Desktop · Modifier la recette » 65:1248, « Mobile · Modifier · Infos » 167:1272,
 * « Mobile · Modifier · Préparation » 168:1296). `forSlot`: a new recipe made from the Menu goes
 * straight into that meal.
 */
export function RecipeEditor({
  householdId,
  mode,
  recipe,
  recipes,
  catalog,
  desktop,
  initialTitle = "",
  forSlot,
}: {
  householdId: string;
  mode: EditorMode;
  recipe: Recipe | null;
  recipes: Recipe[];
  catalog: Catalog | null;
  desktop: boolean;
  initialTitle?: string;
  forSlot?: { weekId: string; ref: SlotRef } | null;
}) {
  const uid = useId();
  const router = useRouter();
  const { own } = useKaddy();
  const weeks = useWeeks(householdId);

  const [title, setTitle] = useState(recipe?.title ?? initialTitle);
  const [url, setUrl] = useState(recipe?.sourceUrl ?? "");
  const [type, setType] = useState<RecipeType>(recipe?.type ?? "plat");
  const [time, setTime] = useState(recipe?.timeMinutes ? String(recipe.timeMinutes) : "");
  const [servings, setServings] = useState(String(recipe?.servings ?? DEFAULT_SERVINGS));
  // « Partager avec les autres foyers », shown while the household's sharing option is on:
  // null until changed, so it follows what is stored.
  const sharing = useSharing(householdId);
  const sharedNow = !!sharing && !!recipe && sharing.recipeIds.includes(recipe.id);
  const [shareChoice, setShareChoice] = useState<boolean | null>(null);
  const share = shareChoice ?? sharedNow;
  const [plateTags, setPlateTags] = useState<GroupId[] | null>(recipe?.plateTags ?? null);
  const [photo, setPhoto] = useState<PhotoState>(recipe?.photo ? { kind: "keep" } : { kind: "none" });
  const [groups, setGroups] = useState<Group[]>(() => {
    const names = [...new Set((recipe?.ingredients ?? []).map((i) => i.group?.trim()).filter(Boolean) as string[])];
    return names.map((name) => ({ key: nextKey(), name }));
  });
  const [rows, setRows] = useState<Row[]>(() => {
    const rs = (recipe?.ingredients ?? []).map((i) => ({
      key: nextKey(),
      ingId: i.id,
      name: i.name,
      qty: qtyText(i.qty),
      unit: i.unit,
      group: groups.find((g) => g.name === i.group?.trim())?.key ?? null,
    }));
    return rs.length ? rs : [{ key: nextKey(), ingId: newIngredientId(), name: "", qty: "", unit: null, group: null }];
  });
  // In the form a group mention is keyed by the group's form key (`@{#3}`), so renaming the group
  // keeps it; it becomes `@{Group name}` again on save.
  const [steps, setSteps] = useState<Step[]>(() => {
    const byName = new Map(groups.map((g) => [g.name.trim().toLowerCase(), g.key]));
    const ss = (recipe?.steps ?? []).map((text) => ({
      key: nextKey(),
      text: text.replace(/@\{([^}]+)\}/g, (raw, name: string) => {
        const k = byName.get(name.trim().toLowerCase());
        return k == null ? raw : `@{#${k}}`;
      }),
    }));
    return ss.length ? ss : [{ key: nextKey(), text: "" }];
  });
  const [dismissed, setDismissed] = useState<string[]>(recipe?.dismissedDuplicates ?? []);
  const [tab, setTab] = useState<"infos" | "steps">("infos");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const fullPhoto = useFullPhoto(householdId, recipe?.id ?? null, !!recipe?.photo);
  const titleInput = useRef<HTMLInputElement>(null);

  // Object URL of a picked photo: released when replaced or on leaving.
  const preview = photo.kind === "new" ? photo.preview : null;
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const targets: MentionTarget[] = useMemo(
    () => [
      ...rows.map((r) => ({ id: r.ingId, name: r.name })),
      ...groups.filter((g) => rows.some((r) => r.group === g.key)).map((g) => ({ id: `#${g.key}`, name: g.name, group: true })),
    ],
    [rows, groups],
  );
  const filled = rows.filter((r) => r.name.trim());
  const namesKey = filled.map((r) => r.name).join("\n");
  const detected = useMemo(() => {
    const tmp = {
      id: "tmp",
      plateTags: null,
      ingredients: namesKey.split("\n").map((name) => ({ id: "", name, key: keyOf(name), qty: null, unit: null, group: null })),
    } as unknown as Recipe;
    return recipeGroups([tmp], catalog).get("tmp") ?? [];
  }, [namesKey, catalog]);
  const chosen = plateTags ?? detected;

  const duplicate = useMemo(
    () => (mode !== "edit" && title.trim() ? findDuplicate(title, recipes, recipe?.id ?? null, dismissed) : null),
    [mode, title, recipes, recipe, dismissed],
  );

  // a recipe opened from the Menu keeps ?depuis=menu, so its page still goes back to the Menu
  const keep = useSearchParams().get("depuis") === "menu" ? "?depuis=menu" : "";
  const backHref = forSlot ? "/menu" : recipe ? `/recettes/${recipe.id}${keep}` : "/recettes";
  const patchRow = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addRow = (group: number | null) => {
    const key = nextKey();
    setRows((rs) => {
      // after the last row of that group (or of the ungrouped rows)
      const at = rs.map((r) => r.group).lastIndexOf(group);
      const row = { key, ingId: newIngredientId(), name: "", qty: "", unit: null, group };
      return at < 0 ? [...rs, row] : [...rs.slice(0, at + 1), row, ...rs.slice(at + 1)];
    });
    focusSoon(`${uid}-row-${key}`);
  };
  /** « Ajouter en dessous »: a new ingredient right after this one, in its group. */
  const addRowAfter = (after: Row) => {
    const key = nextKey();
    setRows((rs) => {
      const at = rs.findIndex((r) => r.key === after.key);
      const row = { key, ingId: newIngredientId(), name: "", qty: "", unit: null, group: after.group };
      return [...rs.slice(0, at + 1), row, ...rs.slice(at + 1)];
    });
    focusSoon(`${uid}-row-${key}`);
  };
  /** « Ajouter en dessous »: a new step right after this one. */
  const addStepAfter = (index: number) => {
    const key = nextKey();
    setSteps((ss) => [...ss.slice(0, index + 1), { key, text: "" }, ...ss.slice(index + 1)]);
    focusSoon(`${uid}-step-${key}`);
  };

  /* Steps reorder by dragging their handle (mouse, finger, pen), like the aisles in Réglages. The
     gesture is followed on the window: the step moves in the DOM as it is reordered. */
  const stepsList = useRef<HTMLOListElement>(null);
  const [dragStep, setDragStep] = useState<number | null>(null);
  useEffect(() => {
    if (dragStep == null) return;
    const move = (e: globalThis.PointerEvent) => {
      const list = stepsList.current;
      if (!list) return;
      if (e.clientY < DRAG_EDGE) window.scrollBy(0, -12);
      else if (e.clientY > window.innerHeight - DRAG_EDGE) window.scrollBy(0, 12);
      // new place = number of other steps whose middle is above the pointer
      let to = 0;
      for (const li of list.children) {
        if (Number((li as HTMLElement).dataset.step) === dragStep) continue;
        const r = li.getBoundingClientRect();
        if (e.clientY > r.top + r.height / 2) to++;
      }
      setSteps((ss) => {
        const from = ss.findIndex((x) => x.key === dragStep);
        if (from < 0 || from === to) return ss;
        const next = [...ss];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return next;
      });
    };
    const end = () => setDragStep(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("blur", end);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", end);
    };
  }, [dragStep]);

  function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Ce fichier n’est pas une image.");
      return;
    }
    setError(null);
    setPhoto({ kind: "new", file, preview: URL.createObjectURL(file) });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Donne un nom à la recette.");
      setTab("infos");
      focusSoon(`${uid}-title`);
      return;
    }
    const cleanUrl = safeUrl(url);
    if (url.trim() && !cleanUrl) {
      setError("Ce lien ne semble pas valide. Colle l’adresse complète, ou laisse le champ vide.");
      setTab("infos");
      return;
    }
    const people = Number.parseInt(servings, 10);
    if (!(people >= 1 && people <= 20)) {
      setError("Indique pour combien de personnes est la recette (de 1 à 20).");
      setTab("infos");
      focusSoon(`${uid}-servings`);
      return;
    }
    const minutes = Number.parseInt(time, 10);
    setError(null);
    const id = recipe?.id ?? newRecipeId(householdId);

    let nextPhoto: RecipePhoto | null = recipe?.photo ?? null;
    if (photo.kind === "new") {
      setBusy("Envoi de la photo…");
      try {
        const prepared = await preparePhoto(photo.file);
        await settled(saveFullPhoto(householdId, id, prepared.full), "saveFullPhoto");
        nextPhoto = prepared.photo;
      } catch (err) {
        console.error("savePhoto", err);
        setBusy(null);
        setError("La photo n’a pas pu être enregistrée. Essaie une autre image, ou retire-la pour enregistrer sans photo.");
        return;
      }
    } else if (photo.kind === "none") {
      nextPhoto = null;
    }

    // Ungrouped ingredients first, then each group in order (as the recipe page lists them).
    const ordered = [
      ...rows.filter((r) => r.group == null),
      ...groups.flatMap((g) => rows.filter((r) => r.group === g.key)),
    ];
    const groupName = (key: number | null) => groups.find((g) => g.key === key)?.name.trim() || null;
    const input = {
      title,
      sourceUrl: cleanUrl,
      type,
      timeMinutes: minutes > 0 ? minutes : null,
      servings: people,
      plateTags,
      photo: nextPhoto,
      ingredients: ordered.map((r) => ({ id: r.ingId, name: r.name, qty: parseQty(r.qty), unit: r.unit, group: groupName(r.group) })),
      steps: steps.map((s) =>
        s.text.replace(/@\{#(\d+)\}/g, (_, k: string) => {
          const name = groupName(Number(k));
          return name ? `@{${name}}` : "";
        }),
      ),
      dismissedDuplicates: dismissed,
    };
    setBusy("Enregistrement…");
    try {
      await settled(recipe ? updateRecipe(householdId, id, input) : createRecipe(householdId, input, id).saved, "saveRecipe");
    } catch (err) {
      console.error("saveRecipe", err);
      setBusy(null);
      setError("L’enregistrement n’a pas abouti. Vérifie ta connexion et réessaie.");
      return;
    }
    if (recipe?.photo && !nextPhoto) removeFullPhoto(householdId, id);
    if (sharing?.enabled && share !== sharedNow)
      setRecipeShared(householdId, id, share).catch((err) => console.error("setRecipeShared", err));
    if (forSlot) {
      addDish(householdId, forSlot.weekId, weeks?.get(forSlot.weekId), forSlot.ref, { recipeId: id });
      router.replace("/menu");
    } else {
      router.replace(`/recettes/${id}${keep}`);
    }
  }

  function remove() {
    if (!recipe) return;
    deleteRecipe(householdId, recipe.id);
    router.replace("/recettes");
  }

  /* ---- pieces ---- */

  const photoUrl = photo.kind === "new" ? photo.preview : photo.kind === "keep" ? (fullPhoto?.data ?? recipe?.photo?.thumb) : null;
  const photoBlock = (
    <div className={styles.photoBlock}>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className={styles.srOnly}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          pickPhoto(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {photoUrl ? (
        <div className={styles.photo}>
          <Image src={photoUrl} alt="Photo de la recette" width={920} height={640} unoptimized className={styles.photoImg} />
          <div className={styles.photoActions}>
            <button type="button" className={styles.photoPill} onClick={() => fileInput.current?.click()}>
              Changer la photo
            </button>
            <button type="button" className={styles.photoPill} onClick={() => setPhoto({ kind: "none" })}>
              Retirer
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className={styles.photoEmpty} onClick={() => fileInput.current?.click()}>
          <Icon name="ajouter" size={22} />
          Ajouter une photo
          <span>JPEG, PNG ou WebP · réduite à 800 px</span>
        </button>
      )}
    </div>
  );

  const nameField = (
    <div className={styles.field}>
      <label htmlFor={`${uid}-title`} className={styles.label}>
        Nom
      </label>
      <input
        ref={titleInput}
        id={`${uid}-title`}
        type="text"
        className={styles.input}
        value={title}
        placeholder="Gnocchi crème de courgette"
        autoComplete="off"
        aria-invalid={error === "Donne un nom à la recette." || undefined}
        aria-describedby={`${uid}-dup`}
        onChange={(e) => {
          setTitle(e.target.value);
          setError(null);
        }}
      />
      <div id={`${uid}-dup`} role="status">
        {duplicate && (
          <p className={styles.dup}>
            <span>
              Une recette proche existe déjà :{" "}
              <Link href={`/recettes/${duplicate.id}`} className={styles.dupLink}>
                {duplicate.title}
              </Link>
            </span>
            <button type="button" className={styles.textButton} onClick={() => setDismissed((d) => [...d, duplicate.id])}>
              Ce n’est pas un doublon
            </button>
          </p>
        )}
      </div>
    </div>
  );

  const typeField = (
    <fieldset className={styles.field}>
      <legend className={styles.label}>Type</legend>
      <div className={styles.segments}>
        {RECIPE_TYPES.map((t) => (
          <label key={t} className={styles.segment}>
            <input type="radio" name={`${uid}-type`} value={t} checked={type === t} onChange={() => setType(t)} />
            <span>{RECIPE_TYPE_LABELS[t]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  const numbersField = (
    <div className={styles.pair}>
      <div className={styles.field}>
        <label htmlFor={`${uid}-time`} className={styles.label}>
          Temps
        </label>
        <span className={styles.suffixed}>
          <input
            id={`${uid}-time`}
            type="text"
            inputMode="numeric"
            className={`${styles.input} ${styles.mono}`}
            value={time}
            placeholder="—"
            onChange={(e) => setTime(e.target.value.replace(/\D/g, "").slice(0, 3))}
          />
          <span aria-hidden="true">min</span>
        </span>
      </div>
      <div className={styles.field}>
        <label htmlFor={`${uid}-servings`} className={styles.label}>
          Personnes
        </label>
        <span className={styles.suffixed}>
          <input
            id={`${uid}-servings`}
            type="text"
            inputMode="numeric"
            className={`${styles.input} ${styles.mono}`}
            value={servings}
            onChange={(e) => setServings(e.target.value.replace(/\D/g, "").slice(0, 2))}
          />
          <span aria-hidden="true">pers.</span>
        </span>
      </div>
    </div>
  );

  const plateField = (
    <fieldset className={styles.field}>
      <legend className={styles.label}>
        Dans l’assiette{" "}
        <span className={styles.labelHint}>{plateTags ? "choisi à la main" : "détecté d’après les ingrédients"}</span>
      </legend>
      <div className={styles.chips}>
        {GROUPS.map(({ id }) => {
          const on = chosen.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              className={`${styles.chip} kd-hit`}
              style={groupVars(id)}
              onClick={() => setPlateTags(on ? chosen.filter((g) => g !== id) : [...chosen, id])}
            >
              {on && <Icon name="coche" size={14} />}
              {GROUP_SHORT[id].toLowerCase()}
            </button>
          );
        })}
      </div>
      {plateTags && (
        <button type="button" className={styles.textButton} onClick={() => setPlateTags(null)}>
          Revenir à la détection automatique
        </button>
      )}
    </fieldset>
  );

  const linkField = (
    <div className={styles.field}>
      <label htmlFor={`${uid}-url`} className={styles.label}>
        Lien <span className={styles.labelHint}>facultatif</span>
      </label>
      <input
        id={`${uid}-url`}
        type="url"
        inputMode="url"
        className={`${styles.input} ${styles.mono}`}
        value={url}
        placeholder="marmiton.org/…"
        onChange={(e) => {
          setUrl(e.target.value);
          setError(null);
        }}
      />
    </div>
  );

  const shareField = sharing?.enabled && (
    <div className={styles.field}>
      <label className={styles.check}>
        <input
          type="checkbox"
          className={styles.checkInput}
          checked={share}
          onChange={(e) => setShareChoice(e.target.checked)}
          aria-describedby={`${uid}-partage`}
        />
        <span className={styles.checkBox} aria-hidden="true">
          <Icon name="coche" size={16} />
        </span>
        Partager avec les autres foyers
      </label>
      <p id={`${uid}-partage`} className={styles.hint}>
        Les autres foyers la voient dans « Recettes des autres foyers » une fois complète, et peuvent en ajouter une copie à
        leur catalogue.
      </p>
    </div>
  );

  const ingredientRow = (row: Row, i: number) => {
    const name = row.name.trim() || `ingrédient ${i + 1}`;
    const moves: MenuItem[] = [
      ...(row.group != null ? [{ label: "Sortir du groupe", onSelect: () => patchRow(row.key, { group: null }) }] : []),
      ...groups
        .filter((g) => g.key !== row.group)
        .map((g) => ({ label: `Mettre dans « ${g.name.trim() || "Groupe sans nom"} »`, onSelect: () => patchRow(row.key, { group: g.key }) })),
    ];
    return (
      <div key={row.key} className={styles.row}>
        <IngredientNameInput
          id={`${uid}-row-${row.key}`}
          label={`Ingrédient ${i + 1}`}
          value={row.name}
          catalog={catalog}
          own={own}
          className={styles.input}
          onChange={(v) => patchRow(row.key, { name: v })}
        />
        <input
          type="text"
          inputMode="decimal"
          aria-label={`Quantité de ${name}`}
          placeholder="—"
          value={row.qty}
          className={`${styles.input} ${styles.mono} ${styles.qty}`}
          onChange={(e) => patchRow(row.key, { qty: e.target.value })}
        />
        <select
          aria-label={`Unité de ${name}`}
          value={row.unit ?? ""}
          className={`${styles.input} ${styles.mono} ${styles.unit}`}
          onChange={(e) => patchRow(row.key, { unit: (e.target.value || null) as Unit | null })}
        >
          <option value="">—</option>
          {UNITS.filter((u) => !isCan(u)).map((u) => (
            <option key={u} value={u} title={UNIT_HINTS[u]}>
              {unitLabel(u, parseQty(row.qty))}
            </option>
          ))}
          <optgroup label="Conserve">
            {CAN_UNITS.map((u) => (
              <option key={u} value={u} title={UNIT_HINTS[u]}>
                {CAN_SIZES[u].charAt(0).toUpperCase() + CAN_SIZES[u].slice(1)}
              </option>
            ))}
          </optgroup>
        </select>
        <RowMenu
          label={`Actions : ${name}`}
          items={[{ label: "Ajouter en dessous", onSelect: () => addRowAfter(row) }, ...moves, { label: "Retirer l’ingrédient", danger: true, onSelect: () => setRows((rs) => rs.filter((r) => r.key !== row.key)) }]}
        />
      </div>
    );
  };

  let n = 0;
  const ingredientsField = (
    <section className={styles.section} aria-labelledby={`${uid}-ing`}>
      <h2 id={`${uid}-ing`} className={styles.sectionTitle}>
        Ingrédients{" "}
        <span className={styles.labelHint}>
          pour {Number.parseInt(servings, 10) || DEFAULT_SERVINGS} personnes · {filled.length}
        </span>
      </h2>
      <div className={styles.rows}>{rows.filter((r) => r.group == null).map((r) => ingredientRow(r, n++))}</div>
      {groups.map((g) => (
        <div key={g.key} className={styles.group}>
          <div className={styles.groupHead}>
            <input
              id={`${uid}-group-${g.key}`}
              type="text"
              aria-label="Nom du groupe"
              placeholder="Nom du groupe (ex. Pour la sauce)"
              className={styles.groupName}
              value={g.name}
              onChange={(e) => setGroups((gs) => gs.map((x) => (x.key === g.key ? { ...x, name: e.target.value } : x)))}
            />
            <RowMenu
              label={`Actions du groupe ${g.name.trim() || "sans nom"}`}
              items={[
                {
                  label: "Retirer le groupe, garder les ingrédients",
                  onSelect: () => {
                    setRows((rs) => rs.map((r) => (r.group === g.key ? { ...r, group: null } : r)));
                    setGroups((gs) => gs.filter((x) => x.key !== g.key));
                  },
                },
                {
                  label: "Supprimer le groupe et ses ingrédients",
                  danger: true,
                  onSelect: () => {
                    setRows((rs) => rs.filter((r) => r.group !== g.key));
                    setGroups((gs) => gs.filter((x) => x.key !== g.key));
                  },
                },
              ]}
            />
          </div>
          <div className={styles.rows}>{rows.filter((r) => r.group === g.key).map((r) => ingredientRow(r, n++))}</div>
          <button type="button" className={styles.addInGroup} onClick={() => addRow(g.key)}>
            <Icon name="plus" size={14} />
            Ajouter à « {g.name.trim() || "ce groupe"} »
          </button>
        </div>
      ))}
      <div className={styles.addPair}>
        <button type="button" className={styles.addDashed} onClick={() => addRow(null)}>
          <Icon name="plus" size={16} />
          Ingrédient
        </button>
        <button
          type="button"
          className={styles.addDashed}
          onClick={() => {
            const key = nextKey();
            setGroups((gs) => [...gs, { key, name: "" }]);
            focusSoon(`${uid}-group-${key}`);
          }}
        >
          <Icon name="plus" size={16} />
          Groupe
        </button>
      </div>
    </section>
  );

  const moveStep = (from: number, to: number) =>
    setSteps((ss) => {
      if (to < 0 || to >= ss.length) return ss;
      const next = [...ss];
      const [s] = next.splice(from, 1);
      next.splice(to, 0, s);
      return next;
    });

  const stepsField = (
    <section className={styles.section} aria-labelledby={`${uid}-steps`}>
      <h2 id={`${uid}-steps`} className={desktop ? styles.sectionTitle : styles.srOnly}>
        Préparation
      </h2>
      <ol ref={stepsList} className={styles.steps}>
        {steps.map((s, i) => (
          <li key={s.key} data-step={s.key} className={`${styles.step} ${dragStep === s.key ? styles.stepDragging : ""}`}>
            {steps.length > 1 && (
              <span
                className={styles.stepHandle}
                aria-hidden="true"
                title="Glisser pour déplacer"
                onPointerDown={(e) => {
                  if (e.pointerType === "mouse" && e.button !== 0) return;
                  e.preventDefault();
                  setDragStep(s.key);
                }}
              >
                <svg width="16" height="20" viewBox="0 0 16 20">
                  <circle cx="5" cy="4" r="1.5" />
                  <circle cx="11" cy="4" r="1.5" />
                  <circle cx="5" cy="10" r="1.5" />
                  <circle cx="11" cy="10" r="1.5" />
                  <circle cx="5" cy="16" r="1.5" />
                  <circle cx="11" cy="16" r="1.5" />
                </svg>
              </span>
            )}
            <span className={styles.stepNumber} aria-hidden="true">
              {i + 1}
            </span>
            <StepField
              id={`${uid}-step-${s.key}`}
              index={i}
              value={s.text}
              targets={targets}
              onChange={(text) => setSteps((ss) => ss.map((x) => (x.key === s.key ? { ...x, text } : x)))}
            />
            <RowMenu
              label={`Actions de l’étape ${i + 1}`}
              items={[
                { label: "Ajouter en dessous", onSelect: () => addStepAfter(i) },
                ...(i > 0 ? [{ label: "Monter", onSelect: () => moveStep(i, i - 1) }] : []),
                ...(i < steps.length - 1 ? [{ label: "Descendre", onSelect: () => moveStep(i, i + 1) }] : []),
                { label: "Retirer l’étape", danger: true, onSelect: () => setSteps((ss) => ss.filter((x) => x.key !== s.key)) },
              ]}
            />
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={styles.addDashed}
        onClick={() => {
          const key = nextKey();
          setSteps((ss) => [...ss, { key, text: "" }]);
          focusSoon(`${uid}-step-${key}`);
        }}
      >
        <Icon name="plus" size={16} />
        Ajouter une étape
      </button>
      <p className={styles.hint}>
        Tape @ pour citer un ingrédient : sa quantité s’affichera dans la fiche, ajustée au nombre de personnes. Ajoute
        /50% pour une partie (@courgettes/50% = la moitié, /3 = un tiers), ou =20g pour une quantité précise.
      </p>
    </section>
  );

  const deleteField =
    mode !== "new" && recipe ? (
      <div className={styles.deleteZone}>
        {confirming ? (
          <span role="group" aria-label="Confirmer la suppression" className={styles.confirm}>
            <span>Supprimer « {recipe.title} » ?</span>
            <button type="button" className={styles.dangerButton} onClick={remove}>
              Oui, supprimer
            </button>
            <button type="button" className={styles.textButton} onClick={() => setConfirming(false)}>
              Garder
            </button>
          </span>
        ) : (
          <button type="button" className={styles.deleteButton} onClick={() => setConfirming(true)}>
            Supprimer la recette
          </button>
        )}
      </div>
    ) : null;

  const errorBox = error && (
    <p className={styles.error} role="alert">
      {error}
    </p>
  );

  const edited = mode === "edit" ? editedLabel(recipe) : null;

  return (
    <form className={styles.editor} onSubmit={submit} noValidate aria-labelledby={`${uid}-heading`}>
      <header className={styles.top}>
        {desktop ? (
          <>
            <Link href={backHref} className={styles.close} aria-label="Fermer sans enregistrer">
              <Icon name="fermer" size={18} />
            </Link>
            <h1 id={`${uid}-heading`} className={styles.heading}>
              {TITLES[mode]}
            </h1>
            <span className={styles.topEnd}>
              {edited && <span className={styles.edited}>{edited}</span>}
              <Bouton href={backHref} variante="secondaire">
                Annuler
              </Bouton>
              <Bouton type="submit" variante="primaire" disabled={!!busy}>
                {busy ?? "Enregistrer"}
              </Bouton>
            </span>
          </>
        ) : (
          <>
            <Link href={backHref} className={styles.cancel}>
              Annuler
            </Link>
            <h1 id={`${uid}-heading`} className={styles.heading}>
              {TITLES[mode]}
            </h1>
            <Bouton type="submit" variante="primaire" disabled={!!busy}>
              {busy ? "…" : "Enregistrer"}
            </Bouton>
          </>
        )}
      </header>
      <p role="status" className={styles.srOnly}>
        {busy}
      </p>

      {desktop ? (
        <div className={styles.columns}>
          <div className={styles.side}>
            {photoBlock}
            {typeField}
            {numbersField}
            {plateField}
            {linkField}
            {shareField}
          </div>
          <div className={styles.main}>
            {errorBox}
            {nameField}
            {ingredientsField}
            {stepsField}
            {deleteField}
          </div>
        </div>
      ) : (
        <>
          <div className={styles.tabs} role="tablist" aria-label="Parties de la recette">
            {(
              [
                ["infos", "Infos & ingrédients", filled.length],
                ["steps", "Préparation", steps.filter((s) => s.text.trim()).length],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`${uid}-tab-${key}`}
                aria-selected={tab === key}
                aria-controls={`${uid}-panel`}
                tabIndex={tab === key ? 0 : -1}
                className={styles.tab}
                onClick={() => setTab(key)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    const next = tab === "infos" ? "steps" : "infos";
                    setTab(next);
                    document.getElementById(`${uid}-tab-${next}`)?.focus();
                  }
                }}
              >
                {label}
                <span className={styles.tabCount}>{count}</span>
              </button>
            ))}
          </div>
          {errorBox}
          <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${tab}`} className={styles.panel}>
            {tab === "infos" ? (
              <>
                {photoBlock}
                {nameField}
                {typeField}
                {numbersField}
                {plateField}
                {linkField}
                {shareField}
                {ingredientsField}
                {deleteField}
              </>
            ) : (
              stepsField
            )}
          </div>
        </>
      )}
    </form>
  );
}
