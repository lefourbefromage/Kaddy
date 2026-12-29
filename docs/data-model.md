# Data model: Firebase

> **V2 (December 2026).** The collections below are the V2 model, the one in the code and in Firestore (meals with several dishes, people per meal, recipe type / photo / time / people / groups / @mentions). The V1 data was converted by the migration recorded in « Migration V1 → V2 » at the end.

## Principles
- **One Firestore database** for every household (multi-tenant). Everything a household shares lives under `households/{householdId}`.
- **One personal Firebase Auth account per person** (email/password, decided 17/12/2026, see « Accounts and households » in `PRODUCT.md`). The account's `displayName` is the first name shown to the other members.
- **Membership is written by the server only.** Creating a household, joining it with a code, making a new code, leaving or removing a member go through the route handlers below (Admin SDK). The client never writes a `members` document, an `inviteCodes` document or a claim.
- **The ID token carries the access list:** a custom claim `households: string[]` (the ids of the user's households), set by the server after every membership change. The security rules check `hid in request.auth.token.households`: no extra document read per request, which matters with the `onSnapshot` listeners. After a change the client calls `getIdToken(true)` to pick up the new claim.
  - Limit: a removed member keeps access until their ID token expires (1 hour at most; the server also revokes their refresh tokens). Acceptable for a household.
  - Claims are limited to 1000 bytes: about 40 household ids, far above the need.
- **Several households per account later:** `users/{uid}.householdIds` and the claim are lists from day one, and `activeHouseholdId` says which one the app shows. For now the server refuses a second household.
- **Household ids are Firestore auto ids**, not slugs (a slug can be guessed and collides).
- "Rester connecté sur cet appareil": `browserLocalPersistence` when checked, `browserSessionPersistence` otherwise.
- The account e-mails (sign-up link, verification, forgotten password) are sent by Kaddy, not Firebase: see « Account e-mails » below. Only the « undo an email change » e-mail is still Firebase's (French template), handed over to `/auth/action` by its page with `handleCodeInApp: true`.

## Route handlers (Vercel, Admin SDK)
The free Firebase plan (Spark) has no Cloud Functions, so the trusted household operations are Next.js route handlers under `src/app/api/`. The service account is the Vercel environment variable `FIREBASE_SERVICE_ACCOUNT` (JSON, never committed); locally the routes fall back to `./service-account.json` (`src/lib/server/admin.ts`). Every route reads `Authorization: Bearer <ID token>`, checks it with `verifyIdToken`, writes in a transaction, updates the claim, and answers with the household.

Runtime: `package.json` pins Node 24 (`engines`) and `jwks-rsa` 3 (`overrides`). `firebase-admin/auth` loads `jwks-rsa`, whose version 4 does `require('jose')` on jose 6, an ES-module-only package; the Vercel runtime refuses that `require()` (`ERR_REQUIRE_ESM`, every route answered 500 on 17/12/2026), while `jwks-rsa` 3 uses jose 4, published as CommonJS. Check this before upgrading `firebase-admin`.

| Route | Who | Does |
|---|---|---|
| `POST /api/foyers` `{ name }` | an account with no household | creates `households/{auto id}`, the owner `members` doc, the first code, `users/{uid}`; claim `households: [hid]` |
| `GET /api/foyers/code/{code}` | any signed-in account | the preview « Foyer trouvé »: household name and members' first names. Counts as an attempt |
| `POST /api/foyers/rejoindre` `{ code }` | an account with no household | checks the code and its expiry, adds the `members` doc, updates `users/{uid}`, `memberCount` and the claim |
| `POST /api/foyers/{hid}/code` | any member | new code; deletes the old `inviteCodes` doc |
| `DELETE /api/foyers/{hid}/membres/{uid}` | the member themself (leave) or the owner (remove) | deletes the `members` doc, updates the claim and revokes the refresh tokens; the oldest member becomes owner when the owner leaves; the last member leaving deletes the household with `recursiveDelete` |

**Code attempts:** at most 10 failed codes per account per hour (`users/{uid}/private/limits`, server only). With 31⁸ ≈ 850 billion codes valid 7 days, guessing is out of reach. Firebase Auth already throttles sign-ups and sign-in attempts per IP.

**Code format:** 8 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0, O, 1, I, L), drawn with `crypto.randomInt`, stored without the dash, shown as `7Q4M-X2KP`. Typing is forgiving: lowercase, spaces and the dash are ignored.

## Admin dashboard
`GET /api/admin/stats` (`src/lib/server/stats.ts`) feeds `/admin`. It answers only to an account whose token has the claim `admin: true` (403 `notAdmin` otherwise), given with `node scripts/set-admin.mjs <email>` and taken back with `--remove`. The household routes keep that claim when they rewrite `households`. The Firestore rules ignore it: an admin reads no other household from the client.

- **Sources:** Firebase Auth `listUsers` (creation, last token refresh = last visit, to the hour) and, with the Admin SDK, `households`, every `recipes` (`createdAt` only) and every `weeks` (`slots` only). Weeks are cut in the Europe/Paris time zone.
- **Active accounts per day:** the app calls `POST /api/visites` when it is opened or comes back to the screen, once a day per device (`src/lib/useDailyVisit.ts`). In a transaction the server adds 1 to `dailyVisits/{day}` unless `users/{uid}/private/visits.lastDay` is already today, then overwrites that day: only the last day of an account is kept, never a list. No Firestore rule names `dailyVisits`: closed to clients by default. A visit from localhost counts too (same database).
- **Cost:** one Firestore read per household, recipe, week and `dailyVisits` document at each opening (about 80 in December 2026; the free plan gives 50 000 a day). To be replaced by stored counters if it reaches a few thousand.
- **Test households:** the ids listed in `src/lib/server/testHouseholds.ts` (KaddyTest) are left out of every number, with their accounts, recipes and menus, and their visits are not counted.
- **Limits:** what was deleted (accounts, households, recipes) also leaves the past weeks. An imported recipe keeps its original `createdAt`.

## Account e-mails (Resend)
Firebase's templates cannot be redesigned (only the password-reset body is editable, the email-link sign-in has no template at all), so Kaddy sends the three account e-mails itself, in its design (`design/emails/*.html`, built by `src/lib/server/emails.ts`; pictures in `public/email/*.png`).

| Route | Who | Does |
|---|---|---|
| `POST /api/emails/inscription` `{ email, next }` | anyone | `generateSignInWithEmailLink`, back to `/inscription/finaliser` (only its `?code=` is kept from `next`); shows the household code when one was typed |
| `POST /api/emails/verification` | a signed-in account | `generateEmailVerificationLink` for its address; nothing when it is already verified |
| `POST /api/emails/mot-de-passe` `{ email }` | anyone | `generatePasswordResetLink`; answers the same, and sends nothing, when the address has no account |

- **Links on Kaddy's domain:** of the Admin SDK link only the code is kept (`kaddyLink`, `src/lib/server/mailer.ts`). Sign-up: `/inscription/finaliser?…&apiKey=&oobCode=&mode=signIn`, what `isSignInWithEmailLink` reads. Verification and password: `/auth/action?mode=&oobCode=&next=`.
- **Limits** (`emailLimits/*`, server only, Admin SDK transaction): 30 s between two e-mails to an address, 5 an hour per address, 20 an hour per IP, 90 a day in all (Resend's free plan stops at 100 a day). Over a limit the route answers 429 `tooMany`. Address and IP are stored hashed (SHA-256).
- **Settings:** `RESEND_API_KEY`, `EMAIL_FROM` (a domain verified in Resend), optional `EMAIL_REPLY_TO`, on Vercel. The pictures always come from the production domain (`VERCEL_PROJECT_PRODUCTION_URL`, or `EMAIL_ASSETS_URL`): mail clients cannot load them from localhost. Locally without a key the link is written to the dev server log instead.

## Aisles
`data/aisles.json` is the single source for the 27 aisles: `id` (the `AisleId` stored everywhere), French `label`, `illustration` (`{ src, width, height }`, made from `design/images/rayons/{id}.webp` (or `.png`) by `npm run aisle-art`). The picture also illustrates the recipes whose first ingredient is in that aisle. Its order is the default `aisleOrder` of a new household. Colours: `--kd-aisle-{id}` / `--kd-aisle-{id}-dot` in `styles/tokens.css`.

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

users/{uid}                                  // one per account; read and partly written by its owner
  displayName: string          // "Camille", copy of the Auth profile
  email: string
  householdIds: string[]       // server only; mirrors the `households` claim
  activeHouseholdId: string | null   // the household the app shows; must be in householdIds
  installHintSeenAt: timestamp // the « Retrouve Kaddy simplement ! » sheet was shown, or Kaddy was opened from the home screen; missing = not yet
  createdAt, updatedAt: timestamp
users/{uid}/private/limits                   // server only: code attempts { count, windowStart }
users/{uid}/private/visits                   // server only: { lastDay: "2026-12-22" }, the last day counted in dailyVisits

dailyVisits/{YYYY-MM-DD}                     // server only: { accounts: number }, accounts active that day (Europe/Paris), no uid

sharedCatalogs/{householdId}                 // the household's recipe sharing (off by default); deleted with the household
  sharedAt: timestamp          // last time the option was changed
  enabled: boolean             // the option (Réglages › Mon foyer); missing = off
  recipeIds: string[]          // the recipes it chose to share (recipe editor), kept while the option is off
  // while it exists, any signed-in account can read households/{hid}/recipes and get recipePhotos;
  // other households copy a recipe into their own (src/lib/sharing.ts): never a reference across households

emailLimits/{id}                             // server only: a_<hash of the address>, i_<hash of the IP> { sends: ms[] (last hour) }, d_<YYYY-MM-DD> { count }

inviteCodes/{code}                           // server only, no client access at all
  householdId: string
  createdBy: uid
  expiresAt: timestamp         // createdAt + 7 days

households/{householdId}
  name: string                 // "Famille Martin"; any member can rename it
  createdBy: uid
  memberCount: number          // server only
  invite: { code: string, expiresAt: timestamp }   // server only; the current code, shown in Réglages › Mon foyer
  aisleOrder: AisleId[]        // default: the order of data/aisles.json
  defaultServings: number      // people a meal is cooked for unless the meal says otherwise; 4
  allergens?: string[]         // « Allergies et intolérances »: ids of ALLERGENS in src/lib/allergens.ts ("gluten", "oeufs"…)
  customAllergens?: string[]   // the household's own words (« champignons »), 30 characters, 20 at most
                               // both absent = none. Only warnings, nothing is filtered (PRODUCT.md)
  createdAt, updatedAt: timestamp

households/{hid}/members/{uid}               // server only; read by the members
  displayName: string          // first name at join time
  role: "owner" | "member"
  joinedAt: timestamp

households/{hid}/recipes/{recipeId}
  title: string
  titleWords: string[]         // normalised words (no accents, no small words, singular) → duplicate detection
  description: string
  sourceUrl: string | null     // YouTube, Instagram, recipe site
  type: "entree" | "plat" | "dessert" | "autre"      // orders the dishes of a meal, filters
  photo: { thumb: string, width: number, height: number } | null  // ~400 px thumbnail (data URL), see « Recipe photos »
  timeMinutes: number | null
  servings: number                                   // people the quantities are written for (base of the "N pers." scaling)
  plateTags: FoodGroup[] | null                      // "Dans l'assiette" set by hand; null = deduced from the
                                                     // ingredients (src/lib/foodGroups.ts)
  ingredients: {
    id: string                 // short random id, stable across renames: the target of @mentions
    name: string, key: string,
    qty: number | null,
    unit: "g"|"cl"|"ml"|"càc"|"càs"|"cm"|"pincée"|"pièce"|"boîte"|"petite boîte"|"grosse boîte" | null   // closed list; V1 also had kg, l, CC, CS
    group: string | null       // "Pour la marinade"; null = ungrouped (listed first). Ignored by Mon Kaddy
  }[]
  steps: string[]              // may hold mentions, see « Mentions in steps »
  status: "complete" | "todo"  // derived on every save: "todo" when there is no ingredient
                               // (a recipe added from the Menu starts as "todo")
                               // without a photo, the card picture comes from the aisle of the
                               // first ingredient found in the catalogue (src/lib/recipeArt.ts)
  // "Cuisinée N fois" and the last time are NOT stored: derived from the weeks
  // (recipe slots up to today, leftovers excluded; cookStats in src/lib/weeks.ts)
  dismissedDuplicates: string[] // ids of recipes declared "not a duplicate"
  createdAt, updatedAt

households/{hid}/ingredients/{key}           // household's own aisle choice (wins over the catalogue)
  name: string
  aisleId: AisleId | null   // null = "Ingrédients à classer"

households/{hid}/pantry/{key}                // « Mon placard »: products the household always has at home
  name: string                 // "Sauce soja"; {key} = the product key, the same as the recipes' ingredients
  aisleId: AisleId | null      // at the time it was added; the household's choice and the catalogue win when shown
  addedAt: timestamp
  // no quantity: « j'en ai » or not. Kept out of Mon Kaddy (see « Mon Kaddy computation », step 8)

households/{hid}/weeks/{weekId}              // weekId = ISO "2026-W43"
  slots: {                                    // nested by day then meal: slots.mon.lunch
    mon: {
      lunch: { kind: "meal",                                     // one or more dishes
               dishes: (( { recipeId }                           // a recipe of the household
                        | { name: "Indien" }                     // a plain name, no recipe
                        | { leftover: { recipeId,                // a « Reste »: a dish of an earlier meal of the same week;
                                        of: "sun.dinner",        // on Monday also last Sunday: of: "2026-W42/sun.dinner"
                                        servings: number } }     // people eating it, added to the source meal's quantity to cook
                        ) & { done?: true })[],                  // order of addition; shown sorted by recipe type; done: this dish was cooked
               servings?: number,                                // people of the cooked dishes; absent = household.defaultServings
               done?: true }                                     // written equal to « every dish done » (src/lib/weeks.ts
                                                                 // withDishes); a meal ticked before 17/12/2026 has only the
                                                                 // meal flag, read as every dish done (mealDishes)
             // Before 17/12/2026 a leftover filled a slot alone: { kind: "leftover", recipeId, of, servings, done? }.
             // Still read (src/lib/weeks.ts normalizeSlot: a meal of one leftover dish); rewritten in the new
             // form the next time the slot is written. Every slot write sends the whole slot.
      dinner: …
    },
    ...                                       // absent key = empty slot
  }
  itemOverrides: { "<itemKey>": { qty?: number, removed?: true } }   // Mon Kaddy list edits, this week only;
                                              // replaces listOverrides ("<recipeId>:<key>", per recipe, V1)
  pantryRebuy: { "<key>": true }              // pantry products to buy anyway this week (« Plus assez », « Racheter »);
                                              // they stay in the pantry
  pantryChecked: { "<key>": true }            // pantry products someone checked this week (« Tout est là »,
                                              // « Plus assez », « Je l'ai déjà »): « Vérifie ton placard » skips them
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
1. For every recipe dish (`{ recipeId }`, not a leftover) of the week's slots, take the recipe's ingredients scaled by `people / recipe.servings`, where `people` = the meal's `servings` (or `household.defaultServings`) **plus** the `servings` of every leftover dish whose `of` points at this meal and whose `recipeId` is this dish (for Sunday meals, this includes the next week's Monday leftovers). A **leftover** adds nothing by itself; the cooked dishes next to it in its meal count as usual. A recipe planned in two meals counts twice, each with its own scaling.
2. Apply `itemOverrides` to the merged items (step 3), then add `extras`.
3. Merge by `key + unit`, summing quantities (the cans merge whatever their size: petite = ½ boîte, grosse = 2 boîtes; the total counts in `boîte`, then `splitCanRows` gives each size its row, as few cans as possible), and keep the sources for the "2 Gnocchi + 3 One pot" label.
   - **Spoons:** when a product has a quantity in `g`, `ml` or `cl` (recipes or extras), its `càs` / `càc` rows are converted (`spoonWorth` in `src/lib/spoons.ts`) and join that row: `g` first for what is weighed, `ml` then `cl` for what is poured; with no known weight, 1 ml counts 1 g. A spoon row's own `itemOverrides` apply before it joins, those of the g / ml / cl row to the recipes' whole; a `qty` of 0 there leaves the extras alone. Ticks follow the product from one key to the other (`tickOf` in `src/lib/kaddy.ts`). Spoons alone keep one row per unit.
4. Find each item's aisle, in this order:
   1. `households/{hid}/ingredients/{key}.aisleId` (the household's choice);
   2. `catalog/{key}.aisleId`, also searched via the `aliases`;
   3. otherwise "Autres", marked "Rayon à choisir", and the product shows in "Ingrédients à classer".
5. Order the aisles by `household.aisleOrder`, and **sort alphabetically** inside each aisle: `localeCompare('fr', { sensitivity: 'base' })`.
6. `itemKey` = `${key}__${unit ?? "-"}`, used for `checks` and `itemOverrides`. The three cans share `${key}__boîte`, and the quantities of `itemOverrides` under it count in `boîte`; the ticks are per size (`${key}__boîte`, `${key}__boîte-petite`, `${key}__boîte-grosse`, counted in that size).
7. **Ticks against what is asked now** (`checkState` in `src/lib/kaddy.ts`). A tick with `qty` counts only while the list asks for no more than was taken:
   - both quantities known: the item is back to buy when the total exceeds `qty`, as an ordinary row whose quantity is only the difference ("200 g");
   - otherwise (no quantity on either side): it is back to buy when a source absent from `sources` appears;
   - a tick without `qty` (written before the field existed) stays ticked, as before.
   Ticking again overwrites `qty` and `sources` with the current total and sources. Recipe sources are recipe ids, not meals: a recipe planned twice counts once, and moving a meal must not bring an item back.
8. **Mon placard** (`splitPantry` in `src/lib/pantry.ts`), after the merge and the `itemOverrides`: an item whose `key` is in `pantry` (any unit) leaves the list, unless the week's `pantryRebuy` has it or an Hors menu extra asks for it (asking by hand wins). The items left out are « Déjà dans ton placard » (one per key); those not in `pantryChecked` make « Vérifie ton placard » show. The list counts (navigation badge, « N articles ») leave them out.

### Mentions in steps
A step stores a mention as `@[<ingredientId>]` followed by an optional part:
- `@[id]`: the whole quantity → « courgettes (4) »;
- `@[id]/50%`: N % of the quantity → « courgettes (2) »;
- `@[id]/3`: the quantity divided by N → « courgettes (1 ⅓) »;
- `@[id]=20g`: an exact quantity, unit optional (otherwise the ingredient's) → « parmesan (20 g) »;
- `@{Group name}`: a whole ingredient group, by its name (no modifier) → « marinade (huile d'olive, sel, poivre) ». The form keys it by the group's form key while editing (`@{#3}`) so renaming the group keeps it, and writes the name back on save; removing the group drops the mention. A group no ingredient belongs to any more reads as its plain name.

The editor shows `@courgettes/50%` and converts names ↔ ids on load and save. Every quantity (list and mentions) is scaled by `chosen people / recipe.servings`. Rounding: `pièce` to the nearest half, `g`/`cl`/`ml` to the unit, the others to one decimal. On the recipe page and in its steps (`roundRecipeQty`), a `pièce` quantity under 1 goes to the nearest quarter, 0.25 at least; the list (`roundQty`) keeps halves. Renaming an ingredient changes nothing in `steps` (the id stays); deleting it turns its mentions into plain text (its name at that moment).

### Recipe photos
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
See the `firestore.rules` file at the root (deploy it with `npm run deploy:rules`):

```
function isMember(hid) {
  return request.auth != null
    && hid in request.auth.token.get('households', []);
}
```

- `catalog/{key}`: read by every signed-in user; written only by the seed script (Admin SDK).
- `users/{uid}`: read by its owner. Created and updated by its owner only for `displayName`, `email`, `activeHouseholdId` (which must be in the claim), `installHintSeenAt`, `createdAt`, `updatedAt`; `householdIds` and `private/*` are server only.
- `inviteCodes/*`, `emailLimits/*`: no client access.
- `sharedCatalogs/{hid}`: listed by every signed-in user; created, updated (only `sharedAt`, `enabled`, `recipeIds`) or deleted by a member of `hid`.
- `get` of `households/{hid}/recipes/{rid}` and of its `recipePhotos/{rid}`: also by every signed-in user while `enabled` is true and `rid` is in `recipeIds` (never a list). Never writable from outside the household.
- `households/{hid}`: read by a member. Updated by a member only for `name`, `aisleOrder`, `defaultServings`, `allergens`, `customAllergens` (lists of 20 at most) and `updatedAt`. Created and deleted only by the server.
- `households/{hid}/members/*`: read by a member, written only by the server.
- Every other document under `households/{hid}` (recipes, weeks, checks, extras, ingredients, recipePhotos): read and written by a member.

### Testing the rules
`npm run test:rules` runs `tests/firestore.rules.test.mjs` (`@firebase/rules-unit-testing`, Node's test runner) on the Firestore emulator. Run it after every change to `firestore.rules` and before `npm run deploy:rules`: nothing runs it automatically.

- **Needs Java 25 or later** on the PATH (`java -version`), for the emulator. The first run also downloads the Firebase CLI (version pinned in the script, through `npx`, not a project dependency) and the emulator.
- **Never touches the real project:** the project id is `demo-kaddy`, and the Firebase CLI keeps `demo-` projects on the emulator. No `.env.local` or service account is read. The emulator listens on 127.0.0.1:8080 (`firebase.json`).
- **Covers**, allowed and denied: isolation between households, the server-only documents, the fields a member may update on `households/{hid}`, `users/{uid}`, `catalog`, and recipe sharing. A new rule or a new collection comes with its tests.

## Account security (Firebase console and Google Cloud, free)
- **Email enumeration protection** on (Authentication › Settings): sign-in errors stay « E-mail ou mot de passe incorrect » and « Mot de passe oublié » answers the same for every address.
- **Email link (passwordless sign-in)** on (Authentication › Sign-in method › Email/Password): sign-up sends a link (`POST /api/emails/inscription`, back to `/inscription/finaliser`, with `?code=…` when one was typed); the link signs the new account in, then `updatePassword` and `updateProfile` give it its password and first name, so signing in afterwards stays email + password.
- **Password:** 10 characters minimum, checked by the app (Firebase only enforces 6 unless a password policy is set in the console).
- **Authorized domains:** the production Vercel domain and `localhost` only. Firebase accepts no wildcard: a Vercel preview URL must be added by hand to test sign-in there.
- **API key** restricted to the same HTTP referrers in Google Cloud › Credentials.
- **Later:** App Check with reCAPTCHA (free tier) to keep scripts away from Auth and Firestore; account deletion (`DELETE /api/compte`, GDPR) before opening beyond testers.

## Migration: household password → personal accounts (done, 17/12/2026)
Before 17/12/2026 each household was one technical account `<slug>@foyers.kaddy.app` with a claim `householdId`. On 17/12/2026 every household and account was deleted; the 28 recipes of froon were kept (local backup) and imported into the household Vincent created with his personal account. The `householdId` claim, `scripts/create-household.mjs`, `set-household-password.mjs` and `link-member.mjs` are gone.

## Migration V1 → V2 (done, December 2026)

History: the V2 shipped with pull request #4. The migration ran on kaddy-test (16/12) and on froon; a dry run on 17/12 finds nothing left to convert on froon. The old `test` household was never migrated.

Script `scripts/migrate-v2.mjs` (Admin SDK, same pattern as `migrate-aisles.mjs`): `--dry` prints what would change per household, without `--dry` it writes in batches. Idempotent: a document already in V2 shape is skipped, so it can run twice.

**Order of release** (Vincent was the only user, so the code reads the V2 shape only, with no dual reading)
1. Run `migrate-v2.mjs --dry`, check the report, then run it for real.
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
