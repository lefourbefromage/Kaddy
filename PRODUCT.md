# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

- **Front end:** Next.js (App Router, TypeScript) + plain CSS based on `styles/tokens.css`.
- **Database:** Firebase Firestore, one database shared by all households (multi-tenant).
- **Accounts:** Firebase Auth, one personal email/password account per person. The household operations that must be trusted (create, join with a code, new code, leave) run in Next.js route handlers on Vercel with the Admin SDK, because the free Firebase plan has no Cloud Functions.
- **Hosting:** Vercel.
- **Starting point:** a new build from scratch. The former `lefourbefromage/courses` repo imposes no code, data or backend constraints.

## Users

- Vincent, who plans the week's meals and does the shopping. Primary user today.
- His household, soon. They share the same menu and the same grocery list, and can tick items in the shop.
- Testers (December 2026): a few households who sign up on their own, create their household and invite their members with a code. Each household is completely separate from the others.
- Usage is mostly on the phone (installable web app), especially in the shop. The desktop is used to plan the week and manage recipes.

## Product Purpose

Kaddy turns "what are we eating this week?" into a ready-to-use grocery list.

The user plans lunch and dinner for each of the 7 days, drawing on their household's recipe catalogue. Kaddy then derives the ingredients to buy, sorted by aisle.

Success means:
- **Plan the menu in 5 minutes**, without having to think about what to eat.
- **Shop without forgetting anything**: a list sorted by aisle, with nothing forgotten and nothing duplicated.
- **Eat more varied meals**: bring back recipes that haven't been cooked in a long time, and avoid always eating the same thing.

## Positioning

A household's personal tool, not a recipe platform.

The catalogue only contains the household's own recipes. The list follows the menu that was actually planned (current week and following weeks). The weekly summary pushes towards variety by surfacing forgotten dishes.

## Operating Context

> **V2 (December 2026).** This section describes the V2 product, drawn in Figma (`MO6gf4e44FLHSRbU29TMry`) and shipped: every screen is V2 and the data is in the V2 shape. The V1 behaviour is in git history.

1. **Plan (Menu).** On a desktop or a phone, fill the week's 14 meals: lunch and dinner from Monday to Sunday.
   - **A meal holds one or more dishes** (for example a starter, a main and a dessert). Each dish is a recipe or a name without recipe ("Indien", "Picnic plage"). The dishes are ordered by the recipe's **type** (Entrée, Plat, Dessert, Autre); the type is a field of the recipe, never a label in the meal.
   - **People per meal:** every meal is cooked for the household's default number of people (4 at creation, any member changes it from 1 to 20 in Réglages › Mon foyer), changeable per meal in its "…" menu (Personnes − N +). A meal or leftover card shows "N pers." only when its number was changed by hand in its "…" menu (a leftover starts at 2).
   - **Leftovers ("Reste"):** a leftover is a meal that eats a dish cooked earlier in the week (on Monday, last Sunday's too). It has its own number of people, which is **added to the source meal's quantity to cook** in Mon Kaddy; the source card never adds it, to avoid confusion. Its "…" menu: Personnes, Déplacer…, Retirer le reste. There is no "Garder un reste" action any more; a leftover is added like a dish, **next to other dishes of the same meal** (a leftover and a dessert cooked for it): "+ Ajouter un plat" and drag & drop work on a meal holding a leftover, and the leftovers of the earlier meals are offered even when the meal is not empty. The meal's people apply to its cooked dishes; the leftover keeps its own. A leftover never shows a photo, and never goes before (or on) the meal it comes from.
   - **Adding a dish to a filled meal:** "+ Ajouter un plat" at the foot of the meal, on a phone (always visible, under its cards) and on a computer (at the bottom of the hovered meal); it is no longer in a dish's "…" menu.
   - **Adding** (desktop): "+ Ajouter un plat" at the foot of a hovered or focused meal, empty or filled, opens a search (recipe name or ingredient; the first result is preselected, Enter adds; "Ajouter « … »" adds a dish without recipe). Its last row, "Créer une recette", opens an empty recipe, added to this meal once saved. Recipes can also be dragged from the Recettes panel on the right.
   - **Recettes panel** (desktop, right of the week; shown or hidden by an icon alone in the toolbar, « Afficher / Masquer les recettes »: no word « Recettes », which is the page in the sidebar): search and, next to it, a « Filtres » dropdown (food groups, « À redécouvrir »); it took the place of "Aléatoire", removed here on 22/12/2026 (Recettes keeps it on a phone). When other households share recipes this one does not have, three tabs « Toutes / Miennes / Partagées » choose whose recipes show: the list opens on « Toutes » while the catalogue has fewer than 10 recipes, on « Miennes » from 10 (decided 22/12/2026). Adding a shared recipe to a meal copies it into the catalogue first, and a toast says so. An empty catalogue with nothing shared says « Ton catalogue est encore vide » with « Créer une recette ». On a phone it is a bottom sheet "Choisir une recette", opened by "Ajouter" on a meal (it adds straight to that meal) or by the search button of the header (the + then asks for the meal).
   - **Phone:** the Menu opens scrolled to today; a sticky header holds the week selector, the 7-day strip, search and share; tapping a day scrolls to it, and the highlighted day follows the scroll.
   - A recipe can be opened from its meal.
   - **Cuisiné (done), dish by dish:** each dish is ticked on its own (the ✓ of its bar on a computer, "Plat cuisiné" in its "…" menu); the meal is cooked once all its dishes are. Only today's meals and earlier ones can be ticked: on a day to come neither the ✓ nor "Repas cuisiné" shows, "Déplacer" takes the place of the ✓. "Repas cuisiné", in every "…" menu, ticks every dish at once ("Repas pas encore cuisiné" unticks). A cooked dish stays in the menu, tagged "cuisiné", and can't be moved; nothing can be added or moved onto a cooked meal.
   - **Past days:** no "Ajouter un plat" on a day before today; an empty meal of a past day reads "Rien de prévu" on a phone.
   - **Changing the text of a dish without recipe** (decided 21/12/2026): "Modifier le texte" in its "…" menu turns the menu into a field (Annuler / Enregistrer, Entrée saves, Échap goes back). A recipe or a leftover keeps its name.
   - **Moving a dish** to another meal of the same week: drag & drop of its card on a computer, "Déplacer…" in its "…" menu. The dish alone moves and joins the meal there (a "Reste" there stays next to it); a meal of a single dish moved to a free meal keeps its people. A "Reste" of the moved dish follows it. A leftover moves like a dish.
   - **Photos:** on a computer, a dish whose recipe has a photo shows it at the top of its card (calendar view), or above the dish while it is hovered (list view).
   - **Calendrier / Liste** (computer, remembered on the device): the week as a calendar (7 day columns × midi / soir) or as a list (one row per day, midi and soir side by side, the recipe photo on hover). Both views add, move (drag & drop), tick and open dishes the same way. The phone keeps its day-by-day list.
   - **Dish names stay on one line** in the Menu: a long name ends with « … », the whole name shows as a tooltip and on the recipe page.
   - The Recettes panel shows 10 recipes, then 10 more each time its end is reached.
   - **Medium screens** (a window up to 1400px wide): the Recettes panel no longer narrows the week; the same button opens it as a drawer over the week (✕ or Échap closes it), and it steps aside while a recipe is dragged out of it. Narrow day columns tighten their cards (no group dot, names one size down).
   - **Partager** (share) turns the displayed week into a portrait picture (7 rows, midi | soir, food-group dots and legend), to send in a chat app. On a phone it opens the share sheet; on a computer it copies the picture to the clipboard (then a download if copying is refused).
2. **Shop (Mon Kaddy), in three moments.** The former "Liste de courses" page is merged into Mon Kaddy.
   - **List (prepare):** Mon Kaddy opens on an editable list by aisle: add an off-menu item (the only place where Hors menu items are added), remove an item, change a quantity with − / +. These changes apply to this week only; the recipe does not change. Quantities are the sum over the meals of each recipe's quantities scaled to the meal's people (× N / recipe base), leftovers counted through their source meal, never twice. "Au menu cette semaine" opens the week's meals day by day, from today on: past days are not shown (a slider on desktop, a bottom sheet on a phone).
   - **Shopping mode:** "Lancer les courses" (the yellow CTA) switches to checkboxes, progress and aisle blocks. Ticks are shared in real time.
     - **New items while shopping** (decided 18/12/2026): when a row reaches the list while shopping mode is open (another member adds « Cotons-tiges » from home, a menu change adds ingredients, or a ticked item comes back under « a tick holds what was taken »), a toast says « 1 nouvel article : Cotons-tiges » (« 3 nouveaux articles : … » for several) with « Voir », which scrolls to the new row; the new rows are highlighted (« nouveau ») until ticked, or a few seconds after « Voir » / ×. It never blocks the list. No alert on opening shopping mode, for rows that leave, for a row unticked by hand, or for what the shopper adds with their own « + ». Screen readers hear the same sentence.
   - **Recap:** once everything is ticked, a recap of the whole list lets you untick what was ticked by mistake, then "Terminer les courses".
     - **End of the list** (decided 18/12/2026): the tick that completes the list (on this phone or another member's) plays a short « Tout est dans le caddie ! » celebration, then opens the recap on its own. Opening shopping mode on a list that is already complete does not play it. « Terminer les courses » still opens the recap at any time. In the recap, « Retour » and « Terminer » stay at the bottom of the screen, side by side.
   - A recipe with no ingredients is flagged "à compléter" in Recettes. The Menu never shows that status: a dish typed there can simply be "Indien" (a restaurant night).
   - A product Kaddy cannot file goes into "Ingrédients à classer", last in the list, with "Choisir un rayon". A product filed in an aisle is never "sans rayon".
   - **Mon placard** (decided 17/12/2026, GitHub issue #13, Figma « Desktop · Mon placard » 203:1445 and « Mobile · Mon placard » 203:2400): a page listing what the household always has at home (flour, soy sauce, oil…). No quantity, just « j'en ai ».
     - **The list leaves pantry products out**, whatever the unit, unless the week rebuys them. A product added by hand as Hors menu stays in the list.
     - **In Mon Kaddy, « Déjà dans ton placard »** folds at the foot of the list (count and names); open, each product has « + Racheter », which puts it back in this week's list and keeps it in the pantry.
     - **« Vérifie ton placard »**: while the week's menu uses pantry products nobody has checked yet, that section opens at the top instead (on a phone under « Au menu cette semaine »). « Plus assez » puts one back in the list (« ✓ Dans ta liste »), « Tout est là » checks the rest. Once a week per household, synced; it comes back only for a pantry product new to the menu, and never blocks the list.
     - **« Je l'ai déjà »** files a list item in the pantry for good (« Retirer cette semaine » removes it for this week only). Computer: the row's « … » menu (it replaces the × of each row). Phone: swipe the row left (« Je l'ai déjà », « Retirer »), or keep a finger on it for a sheet with both actions. A toast says « <produit> rangé dans ton placard · Kaddy ne te le proposera plus » with « Annuler ». The first time Mon Kaddy opens on a phone, the first row slides a little to show the swipe (once per device; not with reduced motion).
     - **The page:** add a product (same autocomplete as the list; a product new to Kaddy can be typed as is), products by aisle; a product with no aisle goes to « Ingrédients à classer » with « Choisir un rayon », which saves the household's choice (Mon Kaddy follows it too) (decided 18/12/2026), « au menu : <recettes> » when the week uses one, × to take one out (« N retirés du placard · Remettre »). A line says how many menu products the pantry holds this week, with a link to Mon Kaddy.
     - **Navigation:** a row « Mon placard » (with its count) under Mon Kaddy in the sidebar; a 4th tab on the phone bar, before Mon Kaddy (Menu, Recettes, Mon placard, Mon Kaddy).
     - Shared by the whole household. The jar icon and the page illustration are provisional (the aisle-order one) until the doodle set and the illustration series have theirs.
3. **Aisles.** Items are sorted aisle by aisle:
   - Aisles (27, default order, see `data/aisles.json`, modelled on how a French supermarket is laid out): Viandes & volailles, Poissonnerie, Fruits & légumes, Boulangerie, Lait & œufs, Crèmerie & yaourts, Desserts, Fromages, Charcuterie, Produits cuisinés, Surgelés, Conserves de légumes, Plats cuisinés, Assaisonnements & condiments, Pâtes, riz & féculents, Apéritif, Produits du monde, Bio & végétal, Boissons chaudes, Épicerie sucrée, Aide à la cuisine, Friandises, Boissons, Hygiène, Entretien & nettoyage, Maison & loisirs, Autres.
     - Produits cuisinés is the chilled ready-made aisle (pastry doughs, pizza, fresh pasta, steak végétal, soja pané, tofu, houmous); Plats cuisinés is the tinned one (cassoulet, raviolis en conserve, tinned fish and meat).
     - Smoked fish, surimi and tarama sit in Poissonnerie; nuts, dried fruit and seeds in Fruits & légumes; every chocolate bar (eating or baking) in Friandises; coffee, tea and cocoa powder in Boissons chaudes; sugar, flour, raising agents and vanilla in Aide à la cuisine; plant milks and dry plant protein in Bio & végétal.
4. **Manage the catalogue (Recettes).** A photo grid (4 columns on desktop, 2 on a phone) with search, filters (type, "Dans l'assiette", time, "À compléter · N") and a sort: ordre alphabétique, date d'ajout or utilisation (last time cooked; never cooked last), with a button that inverts the order (A → Z / Z → A, moins / plus récentes d'abord); by default, utilisation, the least recent first; date d'ajout starts with the newest (decided 21/12/2026); on a phone, search, "Aléatoire" and the "Dans l'assiette" chips.
   - **A recipe** has a title, a **type** (Entrée, Plat, Dessert, Autre), an optional **photo**, an optional **time**, a **number of people** (the base its quantities are written for), "Dans l'assiette" tags, ingredients, steps, and an optional link to a video or website.
   - **Units** are a closed list: g, cl, ml, càc, càs, cm, pincée, pièce (long label in grey: grammes, centilitres…), and the can (« Conserve » in the unit menu: Petite, Moyenne, Grosse): boîte is the medium one (about 265 g drained), the norm; petite boîte (about 130 g drained) is worth half, grosse boîte (about 530 g drained) two. The sizes of a product add up, then the list shows as few cans as possible, one row per size, the biggest first, each ticked on its own (10 petites → a row « 2 grosses » and a row « 1 moyenne », with a can icon); the recipe page (ingredients and steps) follows the same rule (2 petites → 1 moyenne), the recipe itself and its editor keep the size typed. « 2 boîtes de thon » or « 2 petites boîtes de thon » typed in « Ajouter un produit » is understood. Older units are converted once (kg → g, l → cl, CC → càc, CS → càs, gousse and bouquet → pièce).
   - **Spoons in ml or g** (decided 29/12/2026): in Mon Kaddy and in the shop only, every càs / càc carries its equivalent (« 2 càs », « 30 ml » under it). 1 càs = 15 ml, 1 càc = 5 ml; what is poured reads in ml, powders, pastes and grains in g, from the usual weight of a level spoon (approximate, table in `src/lib/spoons.ts`); a product the table does not know stays in ml. The recipe page and the editor show the spoon alone. **When the same product is also asked for in g, ml or cl, its spoons add up there, on one row** (100 g + 2 càs of sugar → « 124 g »); a product asked for in spoons only keeps its spoon rows.
   - **Ingredient groups:** ingredients can be grouped under a name ("Pour la marinade"). On the recipe page the ungrouped ingredients come first, then each group under its subtitle. The grocery list ignores groups (the same product is one line).
   - **"Dans l'assiette" tags** (Légumes, Féculents, Viandes et poissons, Produits laitiers, Légumineuses, Fruits): Kaddy deduces them from the ingredients, and they can be changed by hand in the recipe.
   - **@mentions in the steps:** typing @ in a step lists the recipe's ingredients; the mention shows in violet. On the recipe page it reads "courgettes (2)", recomputed for the chosen number of people. Variants: `@courgettes/50%` (50 % of the quantity), `@courgettes/3` (a third), `@parmesan=20g` (an exact quantity, unit optional). Rounding: pièce and boîte to the nearest half, g/cl/ml to the unit; on the recipe page and in its steps, less than one pièce goes to the nearest quarter (0,25 at least), while the shopping list keeps its halves. Renaming an ingredient updates its mentions; deleting it leaves the word as plain text.
   - **Recipe page:** full page with the big photo, time, people, last time cooked, Ingrédients and Préparation side by side (two tabs on a phone). A "N pers." selector recomputes every quantity, mentions included. "Ajouter au menu" takes the selected number of people.
   - **Editing:** full page (two tabs on a phone: "Infos & ingrédients" and "Préparation"), Annuler / Enregistrer always visible. The steps move by dragging their handle (⠿, mouse or finger), or with Monter / Descendre in their "…" menu (decided 21/12/2026). The "…" menu of an ingredient or a step starts with "Ajouter en dessous", which inserts an empty row right after it (an ingredient stays in its group).
5. **Weekly summary (Bilan)** on the Menu page: a sentence from Kaddy, meals planned (10/14), different meals, leftovers, new recipes, the "Dans l'assiette" bar with its legend (without Fruits, decided 21/12/2026: most recipes are mains or starters, so it would always read 0 and « Un peu court en fruits »), ingredients to sort; next to it the "Ce soir" card.

## Capabilities and Constraints

- **Pages, in navigation order:** Menu, Recettes, Mon Kaddy, Mon placard (on the phone bar Mon placard comes before Mon Kaddy) (plus the sign-in pages, Réglages › Mon foyer, and the two « Gestion » pages: Rayons and Ingrédients). Desktop: a sidebar that opens (244px) or closes (icon rail); in a window up to 1200px wide it starts closed, and opening it there is not remembered. Phone: a floating bottom navigation bar.
- **Interface language:** French, addressing the user as "tu".
- **Product vocabulary:**
  - "repas" (a meal of the week; the code calls it a slot, the interface never says "créneau"): midi (lunch) / soir (dinner);
  - "plat" (a dish inside a meal);
  - "Reste" (leftovers);
  - "Hors menu" (off-menu);
  - "Mon placard" (what the household always has at home), "Je l'ai déjà", "Racheter", "Vérifie ton placard";
  - "Ingrédients à classer" (ingredients with no aisle yet);
  - "Pas cuisinées depuis longtemps" (not cooked in a long time);
  - "foyer" (household), "code foyer" (the invitation code), "membre".
- **Accounts and households** (decided 17/12/2026, screens in Figma, section « Tunnel connexion & foyer · déc. 2026 » on the Mobile and Desktop pages):
  - **A personal account per person:** first name, email and password. Signing in uses the email and the password; the shared household password is gone.
  - **Sign-up is open:** anyone can create an account ("Créer un compte" on the sign-in page). Password: 10 characters minimum; the form suggests a passphrase.
  - **Sign-up asks two things: the email and an optional household code.** "Créer un compte" opens one form: "E-mail" and "Code foyer (facultatif)", then "Recevoir mon lien". The email link (Firebase email-link sign-in, e-mail sent by Kaddy in its own design) opens "Finalise ton compte": first name or nickname, password, and the household. With a code: the code (editable) and the household found, then "Rejoindre <foyer>"; "Je crée plutôt mon foyer" switches to creating. Without a code: the household name, then "Ton foyer est prêt !" with the code to invite the others; "J'ai un code foyer, finalement" switches to joining. A refused code says so on the same screen. The email is confirmed by the link itself; a link opened on another device asks the email again. The invitation link fills the code in. "Bienvenue", "Créer un foyer" and "Rejoindre un foyer" stay for a signed-in account with no household.
  - **Creating a household:** a separate form with only the household name. The creator becomes its owner ("Créateur du foyer") and gets the household code to share.
  - **The household code:** 8 characters without 0, O, 1, I or L, shown as `7Q4M-X2KP`. Valid 7 days. Any member can make a new one in Réglages › Mon foyer, which kills the old one at once. "Partager l'invitation" sends a link `/rejoindre?code=…` that opens Kaddy with the code filled in (on a computer, "Copier le lien").
  - **Joining:** after the code is typed, Kaddy shows the household found (name, first names of its members) and the person confirms "Rejoindre <foyer>". A wrong or expired code says so without telling which.
  - **One account = one household, for now.** The data model already allows several households per account (a household switcher later); until then joining a second household is refused.
  - **Email verification:** done by the sign-up link itself (accounts created before it get a non-blocking verification link). A verified email is required only to change the email address.
  - **Forgotten password:** a link by email, valid 1 hour. The message is the same whether or not the address has an account.
  - **Réglages › Mon foyer:** the household name (any member can rename it), « Personnes par repas » (the default people per meal, − N +, saved at once for the whole household; meals with their own number keep it), « Allergies et intolérances » (see below), the members, the household code (share, new code), « Partage » (share the recipes with the other households, off by default), the account (email, change password, sign out) and "Quitter le foyer".
  - **Leaving and removing:** any member can leave; only the owner can remove another member. Leaving deletes nothing for the others. When the last member leaves, the household and all its data are deleted. An owner who leaves hands the role to the oldest member.
  - **Separate for each household:** everything, for now (except recipes a household chooses to share, see below): recipes, menu, Mon Kaddy (list, ticks, off-menu items) and the aisle-order setting. This avoids one household editing another household's recipes.
  - **One database for everyone:** a single database, each record tied to its household. This avoids one database per household and must scale as more households join.
  - **Sharing recipes** (18/12/2026, two steps since 21/12/2026): Réglages › Mon foyer has a checkbox « Partager des recettes avec les autres foyers », **unchecked by default**, any member can change it; the same checkbox shows when creating the household (« Créer ton foyer » and the end of sign-up), so the option is not hidden away (decided 21/12/2026). While it is checked, the recipe editor shows « Partager avec les autres foyers » for each recipe; the household shares only the recipes it checks. Unchecking the option makes every recipe private again but remembers the choices: checking it again shares the same recipes again. The other households see the shared, complete recipes in Recettes › « Recettes des autres foyers » (below the catalogue, sorted alphabetically, following the search, minus those close to a recipe they already have), with « Ajouter », which copies the recipe (ingredients, steps, photo) into their catalogue and opens it. The card itself opens the shared recipe, read only (ingredients, steps, number of people), with « Ajouter à mes recettes » as its main action, no Modifier, Supprimer nor « Ajouter au menu » (decided 29/12/2026). The copy belongs to them; the original stays editable only by the household that created it. Copies already made stay. A switch « Mes recettes / Toutes / Partagées » at the head of the filters (shown only when other households share recipes; « Toutes » by default) hides or shows that section, or shows it alone (« Partagées », 29/12/2026: no sort nor « À compléter »); it follows the type, « Dans l'assiette » and time filters too. The type chips Entrées, Plats, Desserts show only when the recipes in view have that type.
  - Expected volume: a handful of test households.
  - Hosting, database and accounts must stay free (Firebase Spark, Vercel Hobby).
- **Tableau de bord** (admin only, decided 22/12/2026): `/admin`, linked as « Admin » under « Gestion » in the household menu (and in the phone Réglages sheet) for the accounts that have the admin right, invisible to everyone else. Totals (accounts, active over 7 and 30 days, households, recipes), the accounts active each day over 30 days, three charts over 12 weeks (sign-ups, recipes added, meals planned) and one row per household (members, recipes, meals over 4 weeks, last visit). The test household KaddyTest is left out of every number. It shows household names, never an e-mail, a first name or what a recipe or a menu contains. The numbers come from what Kaddy already stores, except the daily count of active accounts: one total per day, without names, that starts the day it goes online. An account counts once a day, when Kaddy is opened, even if it was already signed in.
- **Allergies et intolérances** (decided 21/12/2026): in Réglages › Mon foyer, one list for the whole household (any member changes it, saved at once). One field with suggestions: the 14 allergens of the EU list plus lactose (Gluten, Lait, Lactose, Œufs, Arachides, Fruits à coque, Poisson, Crustacés, Mollusques, Soja, Sésame, Céleri, Moutarde, Sulfites, Lupin; all listed on an empty field), the products of the catalogue and of the household, and « Ajouter « … » » for any other word. Only what the household added shows, as small pastilles; × asks « Retirer « … » des allergies du foyer ? » before removing (21/12/2026).
  - **Kaddy filters nothing:** every recipe stays in Recettes, the Menu and the list. It only warns.
  - **Where:** on the recipe page, an orange banner « Attention, Carbonara contient des **œufs** (jaunes d'œufs) et du **lait** (parmesan). » under the plate tags, and a triangle after each ingredient concerned; in the Menu, a triangle after the dish name (the sentence as its tooltip and for screen readers) and the same banner at the top of the dish's « … » menu (a leftover too); in Mon Kaddy (list and shopping mode), « contient du gluten » under the product name.
  - **How it is found:** from the ingredient names, with a list of common words per allergen (`src/lib/allergens.ts`: « parmesan » → lait, « pâtes » → gluten, but not « lait de coco », « farine de riz » or « pâté »); a household word is found when the name holds it. The settings say to always check the product labels: a name never tells everything (a « sauce » can hold mustard).

- **Sync:** within a household, the menu, the list and the ticked items are kept in sync across devices. This is a priority.
- **Real-time sync in the shop:**
  - Two members in the shop, each on their own phone, tick items at the same time.
  - A ticked item must appear on the other device almost instantly, so the same item is never picked up twice.
  - This speed takes priority over offline mode.
- **Offline mode:** a bonus, not a requirement.
- **Installation on iPhone** (20/12/2026): Kaddy is not on the App Store (the Apple Developer Program is paid, and a wrapped web app risks rejection). It is installed from the browser (Safari, Chrome, Firefox, Edge… on iOS all add to the home screen from their Partager menu), which never offers it on its own, so an « Installe Kaddy sur ton iPhone » card gives the steps in the words of the browser in use (Chrome: Partager, « En voir plus », « Sur l’écran d’accueil », « Ajouter »; Safari; general steps for any other). It shows only on an iPhone or iPad, in any browser, while Kaddy is not opened from the home screen, and only on the sign-in page (below the sign-in block, never inside it) and in the Réglages sheet. Many people miss that card, so a « Retrouve Kaddy simplement ! » bottom sheet (22/12/2026) also gives the steps **once per account**: after a meal is added, or from the second day of use, only on the four tabs (never in shopping mode, on a recipe or over another dialog). Closing it in any way is final; opening Kaddy from the home screen counts as seen. iOS does not tell a browser that Kaddy is already installed, and a site cannot open the browser's own Partager menu, so the sheet has no « Partager » button.
- **Duplicate recipes:**
  - Detection is based on the title, including close matches (for example "Poulet champignon" and "Poulet à la crème de champignon").
  - **Rule:** a title is considered close when more than 80% of its words appear in another recipe's title.
  - **Mockup interpretation (to confirm):** the check runs in both directions, ignores small words ("à", "la", "de", "aux"…), accents and plurals, and only applies when a recipe is created.
  - **Display:** the recipe shows a subtitle "Une recette identique semble déjà exister : <nom de la recette>".
  - **Dismissing:** the user can dismiss the message, for example when it is a mistake or the recipe is only slightly different. Kaddy never blocks or merges anything automatically.
- **Product catalogue:**
  - Kaddy ships with a base list of the most commonly bought products, each tied to its aisle. The former "Courses" project (`lefourbefromage/courses`) already has this list; it will be taken over as the starting point.
  - This catalogue is shared by every household and read-only for them.
  - It is used to suggest products as you type (ingredients and off-menu items) and to file every known product into the right aisle automatically.
  - A household can file a product differently, or add an unknown one: that choice is stored for that household only and wins over the shared catalogue.
  - A product found in neither the catalogue nor the household's choices goes into "Ingrédients à classer".
  - **Réglages › Ingrédients** (decided 21/12/2026): « Ajouter un ingrédient » (name + aisle, saved as the household's choice; a product that already exists just changes aisle), three tabs « À classer · N » (opens on it while it is not empty), « Mes ajouts · N » (what the household added, i.e. not in the catalogue, or filed itself) and « Tous · N », and a search. « À classer » lists every product without an aisle that the household meets: its recipes, Mon placard, this week's Hors menu; « Mes ajouts » and « Tous » (the whole catalogue added) go by aisle in the household's order, « Ingrédients à classer » first. Each row says where the product is used (recipe titles, « Mon placard », « Hors menu ») and has « Choisir un rayon » when it has no aisle, else the icon « Déplacer » (to another aisle). « Modifier » (pencil) renames a product of the household (not a catalogue product) everywhere: its recipes, its aisle choice, Mon placard; a name already taken shows « XX existe déjà ». A product of the household (not in the catalogue), à classer included, has ×: the row asks « Supprimer « X » ? » with where it is used, and deletes it everywhere (its lines in the recipes, its aisle choice, Mon placard, this week's Hors menu), with « Annuler » (decided 21/12/2026). On a catalogue product the household filed itself, × takes the choice out (back to Kaddy's aisle), with « Annuler ». Every aisle heading folds and unfolds its products (a search shows its matches anyway).
- **Household menu** (sidebar and the phone's settings sheet): Mon foyer, then a non-clickable pre-title « Gestion » with « Rayons » (the aisle-order page, still titled « Ordre des rayons ») and « Ingrédients », then Se déconnecter (decided 21/12/2026).
- **Sorting in Mon Kaddy:**
  - The order of the aisles can be customised in a setting.
  - A finished aisle (every item ticked) moves below the aisles still to do, its counter replaced by a tick.
  - Inside each aisle, items are always sorted alphabetically. There is no manual sorting of items.
  - Mon Kaddy shows the current week. Quantities follow the people of each meal: a recipe planned twice counts twice, each time scaled to its meal's people; a leftover adds its people to its source meal, never a second time.
  - **A tick holds what was taken.** If the list asks for more of an item already ticked (shopping in two goes: 200 g of feta taken on Monday, a recipe added on Thursday asks for 200 g more), the item comes back unticked, as an ordinary row whose quantity is only what is left to buy ("200 g"), with no alert or special style. When the quantities cannot be compared (no quantity), the item comes back as soon as a new recipe or Hors menu item asks for it. Ticks made before this rule stay ticked.
  - "Tout décocher" can be undone for a few seconds ("Rétablir"), so a mis-tap in the shop does not lose every tick.
- **Planning horizon:** Mon Kaddy shows the current week; future weeks are planned in the Menu.
- **Recipe photos** are stored in Firestore, under the household (a thumbnail in the recipe, the full picture in `recipePhotos/`; see `docs/data-model.md`).
- **Open questions:**
  - the household's default number of people: fixed at 4, or a household setting;
  - several households per account: when, and how to switch between them;
  - deleting one's account (needed before opening Kaddy beyond testers).

## Brand Commitments

- **Name:** Kaddy, a nod to "caddie" (shopping cart).
- **Logo:** a cart drawn with a thick line, sticker style, with fluid, very bold, rounded bubble lettering. It exists as a PNG.
- **Illustrations:** an established series with the same mascot.
  - A stick figure with a round white head, two oval eyes, no mouth, a violet cap and an apron, drawn in crayon and gouache.
  - New illustrations follow this series. Each page title has one.
- **Tone:** friendly and light, using "tu", with light wordplay allowed in names.

## Evidence on Hand

- Figma file `MO6gf4e44FLHSRbU29TMry` (V2, pages Desktop and Mobile). The V1 design canvas (Design artifact) is superseded.
- Illustrations, logo and favicon uploaded to the artifact; favicon pack `kaddy-favicon.zip`.
- The recipes, quantities and numbers shown in the mockups are sample data. There are no real users, testimonials or metrics to cite.

## Product Principles

1. **Speed beats exhaustiveness.** Filling a slot or ticking an item must take one gesture. Editing goes through a secondary menu.
2. **The menu drives the list.** Nothing is entered twice: the list derives from the planned recipes, and off-menu items are the exception.
3. **Shop with one hand.** The Mon Kaddy page is designed for a phone, in a shop, in a hurry: large targets and a clear aisle order.
4. **Gently push towards variety.** The summary and forgotten recipes suggest; they never judge.
5. **Shared, so always in sync.** What one household member does, the others see.
