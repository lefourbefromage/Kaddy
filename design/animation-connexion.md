# Page de connexion : illustrations des cartes

## Carte « Planifier le menu » animée (décembre 2026)

La carte **Planifier le menu** a une illustration animée : Kaddy tapote son menton avec le crayon, une étoile apparaît à côté de sa tête (il a trouvé), il écrit une ligne sur sa liste puis revient à la pose de départ. Boucle de 4 s, la durée d'une carte active (`STEP_MS` de `WelcomeCards`).

- **Fichiers** : `public/illustrations/connexion-planifier-anime.webp` (WebP animé à fond transparent, 492 × 328, 60 dessins tenus 2 images à 30 fps) et `connexion-planifier-fixe.webp` (sa première image).
- **Quand elle joue** : uniquement quand la carte est active. Le WebP animé est monté par-dessus l'image fixe à l'activation, puis démonté ; une carte inactive montre l'image fixe.
- **`prefers-reduced-motion`** : jamais d'animation, l'image fixe reste (et les cartes ne défilent pas, comme avant).
- **Gribouillis** : celui de `connexion-gribouillis-gauche.webp`, en violet plein derrière la tête et le buste, redessiné 3 fois (léger « boil » toutes les 8 images) pour garder le trait vivant.

### Comment elle a été faite

1. Vidéo Gemini de 5 s à partir de la pose de départ (prompt : tapote le menton, idée et étoile, se tourne vers la liste, écrit sur la face visible, revient exactement à la pose de départ).
2. Corrections image par image : bouche effacée (Gemini en ajoute une), clignements remplacés par les yeux ouverts de l'image voisine.
3. Boucle prise entre les images 8 et 114 (début et fin quasi identiques), ramenée à 4 s, une image sur deux gardée (15 dessins par seconde) pour retrouver l'aspect dessiné à la main.
4. Fond blanc détouré (silhouette refermée pour que la feuille et le visage restent opaques, ombre au sol semi-transparente).

Pour une prochaine génération, ajouter au prompt : « The character never blinks. He never has a mouth. Keep the exact orientation of the start image. » et demander la résolution maximale (la vidéo sortait en 640 × 360).

### Ce qui a été essayé avant

- **Image par image avec Nano Banana** (planches de 16 puis 32 dessins) : casquette qui change d'angle quand la tête tourne, yeux avec reflets ou sourcils, texte qui apparaît au dos de la feuille, et mouvement saccadé même à 32 dessins.
- **Première vidéo Gemini** : mouvement jugé trop lisse et fond blanc imposé ; corrigé ici par le passage à 15 dessins par seconde et le détourage.

### À savoir

- La vidéo est en basse définition : l'animation est nette à la taille des cartes (125 à 174 px de large), pas au-delà.

## Cartes « Simplifier les courses » et « Cuisiner sereinement » animées (18 décembre 2026)

Les deux autres cartes s'animent aussi, avec le même fonctionnement (jouées seulement quand la carte est active, image fixe sous `prefers-reduced-motion`). Leurs boucles sont plus courtes que la carte : elles se répètent jusqu'à la carte suivante.

- **Simplifier** : `connexion-simplifier-anime.webp` / `-fixe.webp`. Kaddy pousse le caddie, les légumes sautillent. Un pas complet de 2 s (30 dessins à 15 par seconde). Les traits de vitesse et le gribouillis derrière son dos sont effacés au détourage (on ne garde que le contour bleu marine dans cette zone).
- **Cuisiner** : `connexion-cuisiner-anime.webp` / `-fixe.webp`. Kaddy touille la poêle, les légumes sautent, des flammes dessous. Boucle de 1,7 s (26 dessins). Veo a fait passer la spatule dans l'autre main au bout de 0,7 s : la boucle est prise après ce changement, l'image fixe montre donc la spatule du côté gauche de l'image.
- Les anciennes images `connexion-simplifier.webp` et `connexion-cuisiner.webp` restent (tunnel de bienvenue, bilan du menu).

### Comment elles ont été faites

1. Vidéos Veo de 10 s (caddie) et 4 s (poêle) à partir des illustrations de la carte, prompts de `direction-artistique.md` §3 avec mouvements exagérés.
2. Boucle cherchée en comparant chaque image aux autres (sur une fenêtre de 6 images, pour que le mouvement raccorde et pas seulement la pose), puis fondu de 2 dessins au raccord.
3. Détourage : fond papier modélisé (vignettage compris), traits et aplats forts opaques, contours refermés puis remplis (tête, corps, tablier crème sans contour), papier entre les jambes et sous le panier laissé transparent, ombre au sol, plan de travail et vapeur semi-transparents.
4. Même cadre 492 × 328 que la carte Planifier.

Les deux vidéos de départ ont été générées avant les corrections de prompt (sans traits de vitesse, spatule qui reste dans la même main) : si on les refait, partir de ces prompts.

## Les trois cartes du panneau

Sous le titre « On mange quoi ce soir ? », trois cartes illustrées résument ce que Kaddy apporte. Libellés à l'infinitif (ni « tu » ni « vous »), deux lignes au plus :

1. **Planifier le menu** (Kaddy et sa liste, animée)
2. **Simplifier les courses** (Kaddy au caddie, animée)
3. **Cuisiner sereinement** (Kaddy à la poêle, animée)

Sous le titre, l'accroche : « Le menu de la semaine, la liste de courses qui suit, partagée en direct avec le foyer. »

La carte active (verre opaque, ombre) passe de l'une à l'autre toutes les 4 s ; le défilement s'arrête au survol, au toucher ou quand un champ du formulaire a le focus. Avec `prefers-reduced-motion`, pas de défilement : la carte 1 reste active.
