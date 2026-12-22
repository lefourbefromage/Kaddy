---
name: ajouter-recette
description: Ajoute une recette dans Kaddy à partir d'un lien YouTube, Instagram, TikTok, d'un site de recettes ou d'un texte collé. Regarde la vidéo avec le skill watch, rédige la fiche V2 (ingrédients, étapes, temps, nombre de personnes, type), prépare un prompt photo pour l'appli Gemini, fait valider la fiche, puis l'envoie dans le foyer avec scripts/add-recipe.mjs. À utiliser dès que l'utilisateur envoie une recette ou un lien de recette, ou dit « ajoute cette recette », « mets ça dans Kaddy », « /ajouter-recette ».
---

# Ajouter une recette dans Kaddy

L'utilisateur t'envoie une recette (lien vidéo, site, texte, capture). Tu en fais une fiche Kaddy V2,
avec une photo qu'il génère lui-même dans l'appli Gemini, tu la lui fais valider, puis tu l'envoies.
Tout ce que tu lui écris est en français, en le tutoyant.

Foyer par défaut : **Grosciflette** (le script trouve le foyer par son nom ou son identifiant). Un autre foyer seulement si l'utilisateur le nomme.

## 1. Récupérer la recette

- **Vidéo** (YouTube, Instagram, TikTok, Shorts, Reels) : utilise le skill `watch:watch` sur le lien.
  Lis la transcription ET regarde les images : les quantités sont souvent écrites à l'écran ou dans
  la légende/description, pas dites à voix haute. Si la description de la vidéo renvoie vers la
  recette écrite (blog), lis-la aussi : elle fait foi pour les quantités.
- **Site de recettes** : lis la page (agent `web-fetch` si tu n'as pas WebFetch).
- **Texte ou capture** : utilise-le tel quel.

Si la source est inaccessible (vidéo privée, compte Instagram fermé…), dis-le et demande le texte
ou une capture plutôt que d'inventer.

## 2. Rédiger la fiche JSON

Écris `data/recipes/<slug>.json` (slug = titre en minuscules, sans accents, tirets), au format lu
par `scripts/add-recipe.mjs` (son en-tête décrit le format) :

```json
{
  "title": "Poulet tikka masala",
  "sourceUrl": "https://www.youtube.com/watch?v=…",
  "type": "plat",
  "servings": 4,
  "timeMinutes": 60,
  "ingredients": [
    { "id": "poulet", "name": "Cuisses de poulet désossées", "qty": 4, "unit": "pièce", "group": "Marinade" },
    { "id": "yaourt", "name": "Yaourt grec", "qty": 150, "unit": "g", "group": "Marinade" },
    { "id": "tomates", "name": "Tomates concassées", "qty": 400, "unit": "g", "group": "Sauce" },
    { "name": "Sel" }
  ],
  "steps": [
    "Couvrir @[poulet] de jus de citron et mélanger.",
    "Mélanger @[yaourt] avec les épices, ajouter le poulet. Réserver au frais au moins 1 h.",
    "Verser @[tomates] et laisser mijoter 15 min."
  ]
}
```

Règles :

- **title** : en français, court, comme on le dirait à table (« Poulet tikka masala », pas
  « LE MEILLEUR poulet tikka de ta vie 🔥 »).
- **type** : `entree`, `plat`, `dessert` ou `autre`.
- **servings** : le nombre de personnes pour lequel les quantités sont écrites. S'il n'est pas dit,
  estime-le d'après les quantités (≈ 120–150 g de viande ou 80–100 g de pâtes/riz cru par personne)
  et signale-le comme estimation.
- **timeMinutes** : temps total en minutes, préparation + cuisson, **sans** le repos ou la marinade
  d'une nuit (mentionne-les dans les étapes). Estime-le si la source ne le dit pas, et signale-le.
- **Ingrédients**
  - `name` = le produit tel qu'on l'achète, sans quantité ni précision entre parenthèses :
    « Ail », pas « Ail (3 gousses) ». La liste de courses regroupe les produits par leur nom :
    « Ail » de deux recettes s'additionne, « Ail (3 gousses) » non. Les précisions vont dans les
    étapes (« 3 gousses d'@[ail], hachées »). « facultatif » va aussi dans les étapes.
  - `unit` parmi : `g`, `cl`, `ml`, `càc`, `càs`, `cm`, `pincée`, `pièce`, `boîte`, `petite boîte`,
    `grosse boîte`, ou absente.
    Conversions : kg → g, l → cl, cuillère à café / tsp → `càc`, cuillère à soupe / tbsp → `càs`,
    cup → g ou ml selon le produit (farine ≈ 125 g, sucre ≈ 200 g, liquide 240 ml), pouce de
    gingembre → 3 `cm`, gousse / oignon / œuf → `pièce`, conserve → `boîte` (moyenne,
    la norme : ≈ 265 g égoutté, 400 g net), sinon `petite boîte` (≈ 130 g égoutté, 200 g net) ou
    `grosse boîte` (≈ 530 g égoutté, 800 g net). Pas de quantité connue : ni `qty` ni `unit`
    (« Sel », « Huile d'olive »).
  - `group` seulement si la recette a de vraies parties (« Marinade », « Sauce », « Pâte »,
    « Garniture »). Sinon pas de groupe.
  - `id` court et lisible (`poulet`, `ail`, `creme`) sur les ingrédients que les étapes citent.
- **Étapes** : en français, à l'infinitif (« Faire revenir… »), une action par étape, durées et
  feux précis (« 10 min à feu moyen »). Cite les ingrédients avec `@[id]` : l'appli affiche alors le
  nom et la quantité, recalculée selon le nombre de personnes. `@[id]/2` = la moitié,
  `@[id]/50%` = un pourcentage, `@[id]=20g` = une quantité précise, `@{Marinade}` = tout un groupe.
  Ne mets pas de quantité en dur dans le texte quand une mention peut la porter.
- **sourceUrl** : le lien d'origine (lien propre, sans paramètres de tracking), ou `null`.

Vérifie la fiche sans rien écrire dans Firestore :

```bash
node scripts/add-recipe.mjs Grosciflette data/recipes/<slug>.json --dry
```

Corrige jusqu'à ce que la commande passe (unités, mentions inconnues, ids en double…).

## 3. Préparer le prompt photo

L'utilisateur génère la photo dans **l'appli Gemini** (abonnement Google AI Pro, modèle d'image
Nano Banana Pro) : il n'y a pas de clé API, tu ne génères pas l'image toi-même. Lis le skill
`image-generation:image-generation` pour bien construire le prompt, puis écris-en un en anglais,
toujours dans le même style pour que la grille Recettes reste cohérente :

> Appetizing home-cooked food photograph of {plat, décrit précisément : aspect, couleurs, garniture,
> contenant vu dans la vidéo}, served in {assiette/bol/cocotte}, on a light wooden table with a linen
> napkin, soft natural daylight from a window, three-quarter view at 45 degrees, shallow depth of
> field, warm and cosy mood, realistic, no text, no hands, no people, 4:3 landscape format.

Décris le plat tel qu'il est vraiment dans la source (couleur de la sauce, accompagnement, herbes),
pas une version générique.

## 4. Faire valider

Montre à l'utilisateur, dans le chat :

1. Titre, type, personnes, temps (en marquant « estimé » ce qui l'est), lien source.
2. Les ingrédients par groupe, avec quantités.
3. Les étapes numérotées, mentions remplacées par « nom (quantité) » pour qu'il lise un texte normal.
4. Le prompt photo dans un bloc de code, et ce qu'il doit faire :
   « Colle ce prompt dans Gemini (Créer une image), télécharge l'image et enregistre-la dans
   `data/recipes/photos/<slug>.png` (ou .jpg/.webp). Dis-moi OK quand c'est fait, ou « sans photo ». »

Puis **attends** sa réponse. N'envoie rien dans Kaddy avant son OK. S'il demande des corrections,
modifie le JSON, relance `--dry` et remontre ce qui a changé.

## 5. Envoyer dans Kaddy

Une fois l'OK reçu :

1. Vérifie que la photo existe (`data/recipes/photos/<slug>.*`) si elle était prévue ; regarde-la
   (outil Read) pour t'assurer que c'est bien le plat, sans texte parasite. Si elle manque ou ne
   convient pas, dis-le avant d'envoyer.
2. Les clés Firebase sont dans `service-account.json` à la racine du checkout principal
   (`C:\code\kaddy`, ignoré par git) : lance la commande depuis là, ou passe
   `GOOGLE_APPLICATION_CREDENTIALS` avec son chemin absolu.

```bash
node scripts/add-recipe.mjs Grosciflette data/recipes/<slug>.json --photo data/recipes/photos/<slug>.png
```

- « A close recipe already exists » : ne force pas. Dis à l'utilisateur quelle recette ressemble et
  demande s'il veut quand même l'ajouter (`--force`) ou non.
- Toute autre erreur : montre-la et corrige ; ne réessaie pas en boucle.

## 6. Compte rendu

Termine par un message court :

- ✅ « *Titre* » est dans Kaddy (foyer Grosciflette) : N ingrédients, N étapes, N pers., N min, photo oui/non.
- Ce qui a été estimé ou deviné (personnes, temps, une quantité illisible…), pour qu'il vérifie.
- Où la retrouver : Recettes, puis la recette (id renvoyé par le script).

Le JSON reste dans `data/recipes/` (il sert d'archive et peut être réimporté) ; les photos de
`data/recipes/photos/` ne sont pas versionnées.

## Corriger une recette déjà envoyée

Pour corriger une recette déjà dans Kaddy (quantités, ingrédient oublié, étape, temps, nouvelle
photo…), ne relance pas un ajout : ça créerait un doublon. Mets-la à jour avec `--update` et
l'id que le script a renvoyé à l'ajout (« Recipe added to <foyer>: "…" (**id**) »). Si tu ne l'as
plus, demande à l'utilisateur l'URL de la recette dans l'appli : l'id suit `/recettes/`.

1. Modifie `data/recipes/<slug>.json` : c'est lui qui fait foi, la mise à jour réécrit tout ce
   qu'il décrit (titre, lien, type, personnes, temps, ingrédients, étapes). Garde les `id` des
   ingrédients existants pour que les mentions `@[id]` restent valables.
2. Vérifie sans rien écrire :

```bash
node scripts/add-recipe.mjs Grosciflette data/recipes/<slug>.json --update <id> --dry
```

3. Montre à l'utilisateur ce qui change et attends son OK, comme pour un ajout.
4. Envoie (depuis `C:\code\kaddy`, pour les clés Firebase), avec `--photo` seulement si la photo
   change :

```bash
node scripts/add-recipe.mjs Grosciflette data/recipes/<slug>.json --update <id> [--photo data/recipes/photos/<slug>.png]
```

Sans `--photo`, la photo actuelle est gardée ; avec, la grande photo et la miniature sont
remplacées. Les tags d'assiette, les doublons ignorés et la date de création ne bougent pas.
Le contrôle des titres proches ne s'applique pas. « No recipe "…" in household » : l'id ou le
foyer est faux, vérifie-le avec l'utilisateur.
