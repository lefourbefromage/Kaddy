# Mockups (visual reference)

## V2 (December 2026): Figma
The reference is the Figma file `MO6gf4e44FLHSRbU29TMry` (https://www.figma.com/design/MO6gf4e44FLHSRbU29TMry/Kaddy):
- **Desktop** (1440): Connexion, Menu (+ Bilan, « Menu recette fermé », « Repas · nombre de personnes »), Recettes, Recette, Recette · 2 pers., Recette · Modifier, Mon Kaddy, Mon Kaddy · Courses, Mon Kaddy · Récap, Ordre des rayons; components Barre latérale, Bouton.
- **Mobile** (390): Connexion (3 carousel positions), Menu haut de page / défilé, Choisir une recette, Recettes, Recette Ingrédients / Préparation (+ scrolled), Recette · Modifier (2 tabs), Mon Kaddy, Mon Kaddy · Au menu, Mon Kaddy · Courses; components Barre de navigation, Icône doodle v2.
- Not drawn on mobile: end-of-shopping recap, « … » menus, household settings, aisle order, picking the meal from the search button: derive them from the desktop.
- The Wireframe page is the V1 inventory; Direction artistique holds the style trials.

## V1: HTML mockups (legacy)
The files below describe the V1. They stay as a reference only for screens not yet redone in V2.

These files are exported from the Kaddy design canvas. They are the **reference for layout, copy, states and interactions**, not code to copy as is.

- **Format:** each file has a static HTML part (inside `<x-dc>`) with `{{ … }}` placeholders, followed by a `<script type="text/x-dc">` that holds the sample data and the interaction logic (states, ticks, duplicates, sorting…). They don't run outside the canvas, because the `support.js` runtime is missing. Read them as specs.
- **Images:** they point to `../public/illustrations/*.webp`.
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
