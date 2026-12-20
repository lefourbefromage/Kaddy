# Mockups (visual reference)

## V2 (December 2026): Figma
The reference is the Figma file `MO6gf4e44FLHSRbU29TMry` (https://www.figma.com/design/MO6gf4e44FLHSRbU29TMry/Kaddy):
- **Desktop** (1440): Connexion, Menu (+ Bilan, « Menu recette fermé », « Repas · nombre de personnes »), Recettes, Recette, Recette · 2 pers., Recette · Modifier, Mon Kaddy, Mon Kaddy · Courses, Mon Kaddy · Récap, Ordre des rayons, Mon placard, Mon Kaddy · Je l'ai déjà (« … » menu), Mon Kaddy · Vérifie ton placard; components Barre latérale, Bouton.
- **Mobile** (390): Connexion (3 carousel positions), Menu haut de page / défilé, Choisir une recette, Recettes, Recette Ingrédients / Préparation (+ scrolled), Recette · Modifier (2 tabs), Mon Kaddy, Mon Kaddy · Au menu, Mon Kaddy · Courses, Mon placard, Mon Kaddy · Déjà dans ton placard, Je l'ai déjà (glissé / rangé), Appui long, Rebond (découverte), Vérifie ton placard; components Barre de navigation, Icône doodle v2.
- Not drawn on mobile: end-of-shopping recap, « … » menus, aisle order, picking the meal from the search button: derive them from the desktop.
- **Accounts and households** (section « Tunnel connexion & foyer · déc. 2026 », below the other screens on both pages; replaces the Connexion screens above):
  - Mobile: Auth · Connexion (+ erreur), Auth · Créer un compte (e-mail + code facultatif), Auth · Finalise ton compte (avec code / sans code, ouvert par le lien de l’e-mail), Auth · Vérifie ton e-mail, Foyer · Bienvenue (choisir), Foyer · Créer un foyer, Foyer · Foyer créé (code), Foyer · Rejoindre un foyer (+ code invalide), Auth · Mot de passe oublié (+ envoyé), Réglages · Mon foyer.
  - Desktop: Auth · Connexion, Auth · Créer un compte (e-mail + code facultatif), Foyer · Foyer créé (code); the other screens follow the same layout (yellow panel on the left, form on the right).
  - Components Auth · Champ (Repos / Focus / Erreur) and Auth · Bouton (Principal / Secondaire / Lien). The flow is written in the section.
- The Wireframe page is the V1 inventory; Direction artistique holds the style trials.

## Folders
- `images/`: every source image that is not served by the app. `favicon-source.png` (source of `npm run icons`, see `scripts/make-icons.mjs`), `rayons/` (aisle pictures, source of `npm run aisle-art`), `references/` (the mascot reference sheets `planche-angles`, `planche-poses`, `caddie` and the old icon `origine-tete`, see `direction-artistique.md`), `illustrations-v3/` (mascot scenes redrawn with the V2 Kaddy, on a white background: `titre-menu` and `recette-a-completer` are in the app, cut out by `node scripts/illustration-art.mjs <name>`; the `kaddy-*` scenes are not used yet).
- `v1/`: everything from the V1 (HTML mockups below and the illustrations only they use, in `v1/illustrations/`).
- `emails/`: e-mail layouts (V2).
- Images served by the app stay in `public/` (Next.js serves only that folder).

## V1: HTML mockups (legacy), in `v1/`
The files below describe the V1. Every screen is now V2: they stay as history only.

These files are exported from the Kaddy design canvas. They are the **reference for layout, copy, states and interactions**, not code to copy as is.

- **Format:** each file has a static HTML part (inside `<x-dc>`) with `{{ … }}` placeholders, followed by a `<script type="text/x-dc">` that holds the sample data and the interaction logic (states, ticks, duplicates, sorting…). They don't run outside the canvas, because the `support.js` runtime is missing. Read them as specs.
- **Images:** they point to `../../public/illustrations/*.webp`, or to `illustrations/` for the pictures only the V1 used.
- **Inline styles:** they contain the raw values. In the app, replace them with the `var(--kd-…)` variables from `styles/tokens.css`.

| File | Screen |
|---|---|
| menu-desktop / menu-mobile | Menu of the week + summary |
| liste-de-courses-desktop / -mobile | Recipe ingredients by week + Hors menu |
| recettes-desktop / -mobile | Catalogue, recipe sheet, form, duplicate alert (`vue` prop: liste / fiche / edition / doublon) |
| mon-kaddy-desktop / -mobile | Shopping list by aisle, ticks |
| connexion-desktop / -mobile | Household sign-in (`etat` prop: vide / erreur) |
| ordre-des-rayons-desktop / -mobile | Aisle-order setting |
| image-de-partage | OG image 1200×630 (already exported: public/kaddy-og.jpg) |
