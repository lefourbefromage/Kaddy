# Kaddy: instructions for Claude Code

Kaddy is a household web app (installable PWA). You plan the week's lunches and dinners, Kaddy derives the grocery list by aisle, and household members tick items in real time in the shop.

## Read before every task
1. `PRODUCT.md`: users, features, product rules (duplicates, alphabetical sort, aisle order, accounts per household).
2. `DESIGN.md`: visual system (colours, type, radii, components, rules). The frontmatter tokens are the reference.
3. `docs/data-model.md`: Firestore model and security rules.
4. The matching screen in Figma, file `MO6gf4e44FLHSRbU29TMry`, pages **Desktop** (1440) and **Mobile** (390): the V2 reference for layout, copy and states (screen list in `design/README.md`). The HTML mockups in `design/` are the V1, kept only for screens not yet redone.

## Stack
- Next.js (App Router, TypeScript, `src/` directory), React Server Components where useful, client components for everything real-time.
- Plain CSS: **CSS Modules + `styles/tokens.css`**. No Tailwind, no component library.
- Firebase: Auth (one email/password user per household, see `docs/data-model.md`) + Firestore (one multi-tenant database).
- Hosting: Vercel. Environment variables in `.env.local` (see `.env.example`).
- Fonts: `next/font/google` → Bricolage Grotesque (variable, axes `wdth` + `wght`, titles), Figtree (text) and IBM Plex Mono (400/500: dates, quantities, counters), exposed as `--font-display`, `--font-body` and `--font-mono`.

## Non-negotiable rules
- **Interface in French, addressing the user as "tu".** Product vocabulary: repas (never "créneau" in the interface), midi/soir, Reste, Hors menu, Ingrédients à classer, Mon Kaddy, foyer.
- **No hard-coded colour, radius or font size**: always `var(--kd-…)` from `tokens.css`. If a value is missing, add it to `tokens.css` AND `DESIGN.md`.
- **Targets of 44 × 44 px minimum** (`.kd-hit` class when the visual is smaller). Single exception: the rows of an action menu ("…" menu, household menu) use `--kd-target-compact` (32 px high, full menu width), above the WCAG 2.2 AA minimum of 24 × 24 px. Never go below 24 px.
- **Visible focus** on everything that is interactive (`:focus-visible`, already in `tokens.css`).
- **Violet `--kd-violet` reserved for action/state**; no shadow on cards (shadow and glass only for floating elements); three type families only (Bricolage, Figtree, Plex Mono).
- **V2 transition:** new or redone screens use only the V2 block of `tokens.css`; the V1 block (and the `--kd-v1-…` tokens) is legacy, removed screen by screen.
- Every page title is paired with its illustration (`public/illustrations/titre-*.webp`).
- Every animation has a `prefers-reduced-motion` alternative.
- Images: `next/image` with explicit `width`/`height`; `preload` (Next 16 replacement for the deprecated `priority`) only for the logo and the title illustration.
- Firestore: every read/write goes through `households/{householdId}/…`; never a query outside the household. Single exception: the shared product catalogue `catalog/`, read-only.
- Real-time (Mon Kaddy ticks, menu): `onSnapshot`, one document per ticked item (see the model), optimistic updates.

## Working method
- One screen or one feature per session. Propose a short plan, then code.
- Before "done": `npm run lint`, `npm run build`, and manual check at 390 px and 1440 px.
- Keep `PRODUCT.md`/`DESIGN.md` up to date if a product or visual decision changes.
