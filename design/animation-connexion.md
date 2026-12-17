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

- Le Kaddy animé porte la **casquette gavroche** (nouveau tour du personnage) ; les cartes Simplifier et Cuisiner montrent encore l'ancienne casquette à visière.
- La vidéo est en basse définition : l'animation est nette à la taille des cartes (125 à 174 px de large), pas au-delà.

## Les trois cartes du panneau

Sous le titre « On mange quoi ce soir ? », trois cartes illustrées résument ce que Kaddy apporte. Libellés à l'infinitif (ni « tu » ni « vous »), deux lignes au plus :

1. **Planifier le menu** (Kaddy et sa liste, animée)
2. **Simplifier les courses** (Kaddy au caddie)
3. **Cuisiner sereinement** (Kaddy à la poêle)

Sous le titre, l'accroche : « Le menu de la semaine, la liste de courses qui suit, partagée en direct avec le foyer. »

La carte active (verre opaque, ombre) passe de l'une à l'autre toutes les 4 s ; le défilement s'arrête au survol, au toucher ou quand un champ du formulaire a le focus. Avec `prefers-reduced-motion`, pas de défilement : la carte 1 reste active.
