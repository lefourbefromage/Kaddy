# Data model: Firebase (draft to validate)

> **V2 (December 2026).** The collections below describe the **V2 target** (meals with several dishes, people per meal, recipe type / photo / time / people / groups / @mentions). Fields marked *(V2)* are not in Firestore yet: they arrive with the migration described in « Migration V1 → V2 » at the end, which is proposed and not written.

## Principles
- **One Firestore database** for every household (multi-tenant). Everything lives under `households/{householdId}`.
- **No personal account.** A household = **one Firebase Auth user** (email/password), created by Vincent with `scripts/create-household.mjs`.
- On the sign-in screen, the person types the **household name** and the **household password**:
  - the app turns the name into an identifier (`"Famille Martin"` → `famille-martin`);
  - then it calls `signInWithEmailAndPassword("famille-martin@foyers.kaddy.app", password)`.
- The email address is **technical, invisible and never used** (the domain does not need to exist).
- The Auth user carries a **custom claim** `householdId`, set by the creation script. The security rules rely on it.
- "Rester connecté sur cet appareil": `browserLocalPersistence` when checked, `browserSessionPersistence` otherwise.
- If more households join later, nothing changes: the same database, one more document per household.

## Aisles
`data/aisles.json` is the single source for the 27 aisles: `id` (the `AisleId` stored everywhere), French `label`, `illustration` (`{ src, width, height }`, made from `design/rayons/{id}.webp` (or `.png`) by `npm run aisle-art`). The picture also illustrates the recipes whose first ingredient is in that aisle. Its order is the default `aisleOrder` of a new household. Colours: `--kd-aisle-{id}` / `--kd-aisle-{id}-dot` in `styles/tokens.css`.

**Changing aisle ids.** An `aisleId` is stored in `catalog/`, in `households/{hid}.aisleOrder`, in `ingredients/{key}` and in the `extras`. When an aisle is renamed or split: reseed the catalogue (`scripts/seed-catalog.mjs`), then run a migration over the households (the October 2026 split into 27 aisles: `scripts/migrate-aisles.mjs`, `--dry` first), and rename `FETCHED_AT` in `src/lib/catalog.ts` so phones drop their day-old copy of the catalogue. Until then the app treats an id it no longer knows as "Ingrédients à classer" (`knownAisle` in `src/lib/aisles.ts`).

## Collections

```
catalog/{key}                                // SHARED catalogue of common products (read-only for households)
  name: string                 // "Pommes de terre"
  aisleId: AisleId
  aliases: string[]            // ["pdt", "patates"] → also matched by the autocomplete
  defaultUnit: string | null   // "kg", "pièce"…
  // seeded from data/products.json with scripts/seed-catalog.mjs (taken over from the old "courses" project)
  // {key} = keyOf(name), unless products.json gives an explicit "key" (see "Product keys")

households/{householdId}
  name: string                 // "Famille Martin"
  slug: string                 // "famille-martin" (= householdId)
  aisleOrder: AisleId[]        // default: the order of data/aisles.json
  defaultServings: number      // (V2) people a meal is cooked for unless the meal says otherwise; 4
  createdAt, updatedAt: timestamp

households/{hid}/recipes/{recipeId}
  title: string
  titleWords: string[]         // normalised words (no accents, no small words, singular) → duplicate detection
  description: string
  sourceUrl: string | null     // YouTube, Instagram, recipe site
  type: "entree" | "plat" | "dessert" | "autre"      // (V2) orders the dishes of a meal, filters
  photo: { thumb: string, width: number, height: number } | null  // (V2) ~400 px thumbnail (data URL), see « Recipe photos »
  timeMinutes: number | null                         // (V2)
  servings: number                                   // (V2) people the quantities are written for (base of the "N pers." scaling)
  plateTags: FoodGroup[] | null                      // (V2) "Dans l'assiette" set by hand; null = deduced from the
                                                     // ingredients (src/lib/foodGroups.ts)
  ingredients: {
    id: string                 // (V2) short random id, stable across renames: the target of @mentions
    name: string, key: string,
    qty: number | null,
    unit: "g"|"cl"|"ml"|"càc"|"càs"|"cm"|"pincée"|"pièce" | null   // (V2) closed list; V1 also had kg, l, CC, CS
    group: string | null       // (V2) "Pour la marinade"; null = ungrouped (listed first). Ignored by Mon Kaddy
  }[]
  steps: string[]              // (V2) may hold mentions, see « Mentions in steps »
  status: "complete" | "todo"  // derived on every save: "todo" when there is no ingredient
                               // (a recipe added from the Menu starts as "todo")
                               // no image field: the card picture comes from the aisle of the
                               // first ingredient found in the catalogue (src/lib/recipeArt.ts)
  // "Cuisinée N fois" and the last time are NOT stored: derived from the weeks
  // (recipe slots up to today, leftovers excluded; cookStats in src/lib/weeks.ts)
  dismissedDuplicates: string[] // ids of recipes declared "not a duplicate"
  createdAt, updatedAt

households/{hid}/ingredients/{key}           // household's own aisle choice (wins over the catalogue)
  name: string
  aisleId: AisleId | null   // null = "Ingrédients à classer"

households/{hid}/weeks/{weekId}              // weekId = ISO "2026-W43"
  slots: {                                    // nested by day then meal: slots.mon.lunch
    mon: {
      lunch: { kind: "meal",                                     // (V2) one or more dishes
               dishes: ({ recipeId } | { name: "Indien" })[],    // order of addition; shown sorted by recipe type
               servings?: number } |                             // absent = household.defaultServings
             { kind: "leftover", recipeId, of: "sun.dinner",     // a dish of an earlier meal of the same week;
               servings: number },                               // on Monday also last Sunday: of: "2026-W42/sun.dinner"
                                                                 // (V2) servings: people eating the leftover, added to
                                                                 // the source meal's quantity to cook
                                                          // both kinds may carry done: true (ticked "Fait")
      dinner: …
    },
    ...                                       // absent key = empty slot
  }
  itemOverrides: { "<itemKey>": { qty?: number, removed?: true } }   // (V2) Mon Kaddy list edits, this week only;
                                              // replaces listOverrides ("<recipeId>:<key>", per recipe, V1)
  updatedAt

households/{hid}/weeks/{weekId}/extras/{extraId}     // "Hors menu"
  name, key, qty, unit, aisleId | null, createdAt
  typed?: string                              // what was typed when it differs from the name ("PQ")

households/{hid}/weeks/{weekId}/checks/{itemKey}     // Mon Kaddy ticks: ONE doc per item
  checked: boolean
  at: serverTimestamp
  qty?: number | null                         // total shown when ticked (null: item without quantity)
  sources?: string[]                          // what asked for it when ticked: "recipe:<recipeId>", "extra:<extraId>"
                                              // both absent on ticks written before them: those stay ticked
```

### Why one document per ticked item
Two people in the shop tick **different items at the same time**. With one document per item there is no write conflict, and every phone receives the change in under a second (`onSnapshot` on `checks`). A single document holding a map would force transactions.

### Mon Kaddy computation (client side)
1. For every dish with a recipe in the week's `meal` slots, take the recipe's ingredients scaled by `people / recipe.servings`, where `people` = the meal's `servings` (or `household.defaultServings`) **plus** the `servings` of every leftover whose `of` points at this meal and whose `recipeId` is this dish (for Sunday meals, this includes the next week's Monday leftovers). A **leftover** adds nothing by itself. A recipe planned in two meals counts twice, each with its own scaling.
2. Apply `itemOverrides` to the merged items (step 3), then add `extras`.
3. Merge by `key + unit`, summing quantities, and keep the sources for the "2 Gnocchi + 3 One pot" label.
4. Find each item's aisle, in this order:
   1. `households/{hid}/ingredients/{key}.aisleId` (the household's choice);
   2. `catalog/{key}.aisleId`, also searched via the `aliases`;
   3. otherwise "Autres", marked "Rayon à choisir", and the product shows in "Ingrédients à classer".
5. Order the aisles by `household.aisleOrder`, and **sort alphabetically** inside each aisle: `localeCompare('fr', { sensitivity: 'base' })`.
6. `itemKey` = `${key}__${unit ?? "-"}`, used for `checks`.
7. **Ticks against what is asked now** (`checkState` in `src/lib/kaddy.ts`). A tick with `qty` counts only while the list asks for no more than was taken:
   - both quantities known: the item is back to buy when the total exceeds `qty`, as an ordinary row whose quantity is only the difference ("200 g");
   - otherwise (no quantity on either side): it is back to buy when a source absent from `sources` appears;
   - a tick without `qty` (written before the field existed) stays ticked, as before.
   Ticking again overwrites `qty` and `sources` with the current total and sources. Recipe sources are recipe ids, not meals: a recipe planned twice counts once, and moving a meal must not bring an item back.

### Mentions in steps (V2)
A step stores a mention as `@[<ingredientId>]` followed by an optional part:
- `@[id]`: the whole quantity → « courgettes (4) »;
- `@[id]/50%`: N % of the quantity → « courgettes (2) »;
- `@[id]/3`: the quantity divided by N → « courgettes (1 ⅓) »;
- `@[id]=20g`: an exact quantity, unit optional (otherwise the ingredient's) → « parmesan (20 g) »;
- `@{Group name}`: a whole ingredient group, by its name (no modifier) → « marinade (huile d'olive, sel, poivre) ». The form keys it by the group's form key while editing (`@{#3}`) so renaming the group keeps it, and writes the name back on save; removing the group drops the mention. A group no ingredient belongs to any more reads as its plain name.

The editor shows `@courgettes/50%` and converts names ↔ ids on load and save. Every quantity (list and mentions) is scaled by `chosen people / recipe.servings`. Rounding: `pièce` to the nearest half, `g`/`cl`/`ml` to the unit, the others to one decimal. Renaming an ingredient changes nothing in `steps` (the id stays); deleting it turns its mentions into plain text (its name at that moment).

### Recipe photos (V2)
Stored in Firestore, without Firebase Storage (it needs the paid Blaze plan; choice of 16/12/2026). `src/lib/photos.ts` resizes the picked picture in the browser into two WebP data URLs (JPEG where WebP cannot be encoded): a ~400 px thumbnail kept in the recipe (`photo.thumb`, under 60 000 characters, for the cards and the Menu) and a ~800 px picture in `households/{hid}/recipePhotos/{recipeId}` = `{ data, width, height }` (under 300 000 characters), read only by the recipe page and the editor. Written on « Enregistrer »; removing the photo or deleting the recipe deletes that document. Covered by the household rule (`households/{hid}/{document=**}`). Without a photo, a card falls back to the aisle illustration (`src/lib/recipeArt.ts`). Moving to Storage later = upload each `recipePhotos` document and swap `thumb` for a URL.

### Duplicate detection
`titleWords` = title in lowercase, without accents, without small words (`à, au, aux, de, des, du, d, la, le, les, l, et, en, avec, sans, un, une, sur, façon`), without a final s/x.
- Two titles are close if `max(common/len(A), common/len(B)) > 0.8`.
- Show the message "Une recette identique semble déjà exister : …", which can be dismissed. Dismissing it adds the other recipe's id to `dismissedDuplicates`.

### Product keys
`key` = name without accents, lowercase, words joined by `-`, final s/x removed (`keyOf` in `scripts/seed-catalog.mjs`, to reuse as is in the app).
- Two different products can end up with the same key: "Pâté" and "Pâtes" both give `pate`. In that case `data/products.json` sets an explicit `key` on one of them ("Pâté" → `pate-charcuterie`); the seed script refuses duplicate keys.
- **Matching a typed ingredient**, in this order:
  1. exact spelling, accents kept, case ignored, against the household's `ingredients` then the catalogue's `name` and `aliases` ("pâté" → Pâté, "pâtes" → Pâtes);
  2. otherwise the loose match on `keyOf` (name and aliases), which absorbs missing accents and plurals ("pate" → Pâtes).

### Product autocomplete
When typing an ingredient or an off-menu item, the app suggests matches from `catalog` (name + aliases, normalised: no accents, no plural), merged with the household's own `ingredients`. The catalogue is a few hundred entries: load it once into memory rather than querying it on every keystroke. It is read from the offline copy, and from the server at most once a day (`src/lib/catalog.ts`).

## Security rules (`firestore.rules`)
See the `firestore.rules` file at the root. Summary:
- `catalog/{key}` can be read by every signed-in user; writing it is reserved to the seed script (Admin SDK).
- Every document under `households/{hid}` can only be read or written by a user whose `token.householdId == hid`.
- The household document itself can only be updated for `aisleOrder`, `defaultServings` (V2) and `updatedAt`. Creating and deleting it is reserved to the admin script (the Admin SDK bypasses the rules).

## Migration V1 → V2 (decided 16/12/2026; run on kaddy-test 16/12, not yet on froon)

Script `scripts/migrate-v2.mjs` (Admin SDK, same pattern as `migrate-aisles.mjs`): `--dry` prints what would change per household, without `--dry` it writes in batches. Idempotent: a document already in V2 shape is skipped, so it can run twice.

**Order of release** (Vincent is the only user: the live app may break until the V2 ships, so the code reads the V2 shape only, with no dual reading)
1. Run `migrate-v2.mjs --dry`, check the report, then run it for real (any time during the V2 work).
2. Deploy the Firestore rules (`defaultServings`).
3. Ship the V2 (merge the single V2 pull request).

**Per household**
| Document | Change |
|---|---|
| `households/{hid}` | `defaultServings: 4` |
| `recipes/*` | `type: "plat"`, `servings: 4`, `timeMinutes: null`, `photo: null`, `plateTags: null`; each ingredient gets an `id` and `group: null`; units converted: `kg` → `g` (× 1000), `l` → `cl` (× 100), `CC` → `càc`, `CS` → `càs`; a quantity with no unit → `pièce`. Steps unchanged (no mention yet). |
| `weeks/*` slots | `{kind: "recipe", recipeId}` → `{kind: "meal", dishes: [{recipeId}]}`; `{kind: "simple", name}` → `{kind: "meal", dishes: [{name}]}`; `done` kept. Leftovers keep their shape and get `servings: 0`, so past weeks keep the V1 totals (a V1 leftover added nothing). New leftovers default to `servings: 2`. |
| `weeks/*.listOverrides` | Deleted in every week, the current one included (the list starts clean; `itemOverrides` starts empty). |
| `weeks/*/extras/*` | units converted as above. |
| `weeks/*/checks/*` | current week only: a check whose `itemKey` holds a converted unit is moved to the new key (`farine__kg` → `farine__g`, `qty` × 1000). Older weeks untouched. |
| `catalog/*` | none (`defaultUnit` is always null in `data/products.json`). |

**Decisions (16/12/2026)**
- Every existing recipe becomes a `plat`.
- Every existing recipe is written for 4 people (`servings: 4`); Vincent checks each recipe by hand afterwards.
- Migrated leftovers get `servings: 0`. A leftover can cross the week boundary: a Monday leftover of last Sunday (`of: "2026-W42/sun.dinner"`) adds its people to that Sunday meal, so it changes the **previous** week's quantities, not the current one's. Mon Kaddy computes each week from its own meals plus the leftovers of the next Monday that point back at it.
- `listOverrides` is deleted everywhere, current week included.
