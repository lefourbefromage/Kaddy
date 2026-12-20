# Direction artistique : « Crayon affiné »

Décidée en décembre 2026, avant la refonte des vues dans Figma. On garde l'ADN de Kaddy (crayon gras + gouache, mascotte à casquette violette, trait encre de nuit) et on le **codifie**, pour que chaque nouvelle image ait l'air de sortir du même carnet. Ce fichier est la référence pour générer les images ; `DESIGN.md` reste la référence de l'interface.

## Essais de style (décembre 2026, en cours)

> **Références encore présentes** (`design/images/references/`) : `planche-angles.webp`, `planche-poses.webp`, `caddie.webp` et `origine-tete.png`. Les autres images citées dans ce fichier (essais numérotés, `comparaison-tailles*`, `planche-consistance.png`, la planche de découpe `17-decoupe-face` et ses pièces) ont été retirées lors du rangement du 20 décembre 2026 : leurs noms restent comme repères de l'historique. Celles qui étaient suivies par git se restaurent depuis le commit d'avant le rangement, sous l'ancien chemin, par exemple `git checkout 5c7a6a0 -- design/references/8-origine-amelioree.png` ; `1-style`, `2-personnage`, `3-etalon-menu`, `4-trait-aplat` et `7-trait-aplat-v2` n'ont jamais été versionnées.

Piste explorée : un style d'illustration éditoriale (trait encre nerveux, aplats décalés façon risographie, motifs dessinés), référence `design/images/references/1-style.png`. Essais avec Nano Banana :

- **Planche de personnage décrite en mots** : trop « IA » (trait au compas, couleurs dans les lignes, joues roses, étoiles). Le format « model sheet » fige tout.
- **Personnage réinventé librement** (seules la casquette et le tablier imposés) : cuisinier humain générique de livre jeunesse. Abandonné : sans le bonhomme bâton sans bouche, Kaddy n'a plus d'identité.
- **Une scène seule, sans référence** : bonne silhouette (grand, dégingandé, sans bouche, grosses baskets orange), retenue comme référence de personnage `design/images/references/2-personnage.png`. Le rendu reste trop propre : pas de décalage des couleurs, légumes avec reflets.
- **Les deux références jointes, « redessine la même scène »** : le modèle a recopié l'image 2 et n'a pris à l'image 1 que le motif à pois. Avec une image de scène jointe, il retouche au lieu de redessiner.
- **Une scène nouvelle (ardoise du Menu), seule la référence de style jointe, Kaddy décrit en mots** : réussi. Trait nerveux, couleurs décalées qui débordent, Kaddy reconnaissable. Retenue comme image étalon : `design/images/references/3-etalon-menu.png`. Défaut : en portrait, il devient illisible à la taille d'un titre (140 px) et sur mobile (90 px), voir `design/images/references/comparaison-tailles.png`. Il faut deux registres : la scène en pied (grandes tailles) et un cadrage serré à grosse tête (titres, tuiles). Surtout, le personnage lui-même est trop long et trop détaillé pour servir de logo ou d'icône : on le simplifie en partant de la plus petite taille (voir « Kaddy simplifié » ci-dessous).

- **Essai « trait + aplat »** (prompt avec les références au trait + une couleur) : le plus juste. Trait monoligne encre sur crème, casquette violette et une seule couleur d'accompagnement (tomates et carottes orange), tout le reste au trait, l'émotion portée par la posture. Bien plus simple que l'étalon riso, donc utilisable en logo et en vignette. À ranger dans `design/images/references/4-trait-aplat.png`. Défaut : la tête s'est allongée en haricot ; on la veut ronde, et plus grosse pour l'icône. Retours de Vincent : plus de couleurs (3 à 4 aplats par image, pas un seul), tête ronde et blanche, trait plus épais et irrégulier (épaisseur qui varie au hasard, façon feutre pinceau), et corriger la mise en scène : le pied passait devant le caddie. Kaddy reste derrière ce qu'il pousse.

- **Retouche (tête ronde blanche, plus de couleurs, pied corrigé)** : a perdu son charme. Regard centré et vide, posture droite, cercle parfait façon émoji, trait inchangé.
- **Retour à l'origine.** L'icône actuelle (`app-icon`) reste la plus identifiable. Ce qui la rend reconnaissable, et que chaque essai a perdu en partie : une tête énorme (près de la moitié du personnage), ronde, blanche, cernée d'un trait épais ; une casquette violette large et molle au crayon, la plus grosse masse de couleur ; deux yeux ovales hauts, sans bouche ; un corps réduit à quelques traits épais ; un aplat de couleur franche derrière. **Décision : on repart de la mascotte d'origine** (`design/images/references/origine-tete.png`, `6-origine-caddie.png`) et on ne prend aux essais que la posture plus expressive, les couleurs plus nombreuses et le trait d'épaisseur variable.

- **« Trait + aplat » redessiné** (`design/images/references/7-trait-aplat-v2.png`) : le charme revient (corps qui plonge, tête en avant, yeux à l'avant du visage, 5 couleurs, pied derrière le caddie). Mais à taille réelle (`comparaison-tailles-v2.png`), il est pâle à 140 px et faible à 90 px : trait fin, corps crème sur fond crème, aucune grosse masse de couleur. Sa tête ne fait pas une icône. L'origine garde l'avantage en petit grâce à son trait épais, au violet de la casquette et du halo, et à son caddie violet plein.

- **Origine améliorée** (`design/images/references/8-origine-amelioree.png`) : quasi identique à l'actuel, un peu plus net (trait plus franc, traits de vitesse, ombre propre). Comparaison : `comparaison-tailles-v3.png`. **Décision : la mascotte d'origine est la bonne et reste telle quelle.** C'est la seule qui tient de 48 à 320 px. La montée en gamme ne viendra pas d'un nouveau dessin, mais de la cohérence de la série (fiche ci-dessous), des rayons redessinés dans la même matière, et de l'interface. Image étalon : `8-origine-amelioree.png`. La fiche personnage et le bloc de style ont été mis à jour d'après elle (tête à 40 %, casquette large et molle, tablier seulement en cuisine).

- **Test de consistance, scène 1 (assiette vide)** : la mascotte tient (tête, yeux, pas de bouche, halo, trait). Mais les objets sont plus détaillés que lui (veinage du bois, reflets sur les couverts, rebord de l'assiette, brins de la nouille) et la casquette déborde (≈ 1,8 × la tête). **Règle des objets** : dessinés avec le même outil et la même économie que Kaddy, comme le caddie de l'étalon. Contour épais au crayon encre, un seul aplat de couleur, trois traits de détail au plus, ni texture ni reflet. **Exception, la nourriture** (retour de Vincent sur la scène 2, la poêle) : légumes, fruits, pain et plats n'ont **aucun contour**, comme les courses du caddie de l'étalon. Ce sont des formes de couleur au crayon, avec un ton plus foncé au plus pour le volume, sans reflet ni texture fine. Précisé ensuite (scène Recettes) : **seuls Kaddy et le caddie ont un contour encre.** Tout ce qui touche à la cuisine et au repas (plan de travail, planche, poêle, cuillère, assiette, couverts, table, feu) est sans contour, en aplats de crayon. Le plan de travail est une large bande de crayon gris chaud griffonnée, comme dans l'illustration actuelle `titre-recettes`, pas un meuble dessiné. Dérive fréquente : le modèle gonfle la casquette en disque plat posé au-dessus de la tête (sombrero). La forme de référence est celle de l'icône : un dôme qui épouse le crâne + une visière nette. Image de test : `design/images/references/13-test-recettes.png` (bonne mise en scène, mais contours sur la planche, la cuillère et le feu, et tomate brillante).

### Kaddy simplifié (abandonné : la mascotte d'origine tient déjà en petit)

On dessine la mascotte pour sa plus petite taille, puis on n'ajoute du détail qu'aux accessoires, jamais au personnage.

- **Proportions :** environ 3 têtes de haut. La tête fait un tiers de la hauteur.
- **Corps :** le tablier est le corps, une forme simple de la poitrine aux genoux. Pas de t-shirt visible, ou deux bouts de manches vertes unies.
- **Membres :** un seul trait d'encre épais. Mains et pieds en petites formes rondes ; baskets orange en une seule forme, sans lacets ni chaussettes.
- **Motifs :** trois gros pois au plus sur le tablier, une poche lavande.
- **Les trois niveaux :** icône (tête + casquette, lisible à 32 px), vignette (personnage entier, lisible à 90 px), scène (même personnage, le détail va aux accessoires).
- **Nouveau moodboard (« trait + aplat »)** : bonshommes à grosse tête ovale sans visage qui jouent avec tout le corps, personnage en une seule forme de couleur aux expressions énormes, illustrations au trait noir + une couleur d'accompagnement (rouge vélo, gris), vignettes au trait sur crème avec une couleur par vignette. Point commun : trait monoligne, une ou deux couleurs posées en aplat qui ne remplissent pas tout, beaucoup de vide, l'émotion portée par le geste. Le personnage à forme bleue est un personnage existant : on n'en garde que le principe.

## Ce qu'on corrige

Constaté sur la série actuelle (`public/illustrations/`, `design/images/rayons/`) :

| Problème | Exemple | Règle désormais |
|---|---|---|
| Casquette de taille et d'orientation variables | grande sur `titre-recettes`, petite sur `bilan-repas-differents` | Fiche personnage ci-dessous : casquette = 1,1 × la largeur de la tête, visière toujours vers la droite du personnage |
| Halo violet de forme et d'intensité variables | dense sur `titre-mon-kaddy`, absent sur `bilan-semaine-remplie` | Un seul halo : tache de crayon lavande `#9D88F8` à ~60 % d'opacité, ovale horizontal, derrière le personnage uniquement |
| Ombre au sol parfois là, parfois non | | Toujours une ombre portée courte, gris chaud, un seul trait de crayon horizontal |
| Rayons brillants, semi-réalistes | toute la série `design/images/rayons/` | Mêmes matières mates que la mascotte : aplats de gouache, 3 tons par forme, pas de reflet |
| Deux styles côte à côte (mascotte naïve / produits détaillés) | Mon Kaddy | Un seul niveau de détail : « dessiné en 30 secondes par quelqu'un de doué » |

## Fiche personnage : Kaddy

- **Silhouette :** un bonhomme bâton à tête énorme. La tête fait environ 40 % de sa hauteur. Pas de cou : la tête se prolonge en un petit torse crème.
- **Tête :** ovale légèrement plus large que haut, blanc crème `#FBF8F3`, cerné d'un trait encre `#2D2848` épais (≈ 1/12 de la largeur de la tête), au crayon gras, un peu irrégulier.
- **Trait ouvert :** le contour encre de la tête et du corps ne suit pas tout le tour. Il est fait de quelques coups de brosse séparés qui commencent et s'arrêtent, avec des trous (là où la tête rejoint le corps, le long du dos, sous le torse), et l'aplat crème est posé à part, un peu décalé : il déborde du trait par endroits et n'y arrive pas à d'autres. C'est ce qui fait le charme de la mascotte d'origine (`6-origine-caddie.png`, remarque de Vincent du 17 décembre 2026) ; les planches d'angles et de poses ont un contour trop fermé et trop propre sur ce point. Jamais un contour continu et fermé.
- **Yeux :** deux ovales verticaux pleins, encre, rapprochés, placés dans la moitié basse du visage, côté visière. Pas de pupille blanche, pas de sourcils. Les yeux restent toujours deux ovales pleins, jamais fermés en arc ni plissés. **Jamais de bouche**, même pour la joie ou la surprise (décision du 17 décembre 2026, après la planche de poses où le saut de joie avait une bouche ouverte et des yeux en arc) : seule la pose porte l'émotion.
- **Casquette :** une **casquette gavroche** violet `#9D88F8` au crayon : calotte gonflée et molle, peinte **uniquement en coups de brosse violets, sans aucune bordure** : les bords sont les fins de coups de pinceau (ni contour, ni coutures, ni pans, ni bouton), qui retombe vers l'avant par-dessus une visière courte, collée au front. La calotte est plus large que la visière et la recouvre. Environ 1,3 × la largeur de la tête, la plus grosse masse de couleur du personnage. Visière dans le sens de la marche. Pas de logo. Jamais une casquette de baseball (devant haut et rigide, longue visière plate) : c'est la dérive constatée sur la première planche des angles, qui fait perdre tout le charme (décembre 2026).
- **Corps :** traits encre épais pour bras et jambes, coudes et genoux souples (courbes, jamais anguleux). Mains = petites boules encre sans doigts. Pieds = ovales encre aplatis.
- **Tablier :** seulement quand il cuisine (blanc crème, petite poche lavande `#D6CBFD`). Au magasin ou ailleurs, rien que le corps.
- **Personnalité :** débrouillard, un peu gourmand, jamais stressé. Il se trompe avec bonne humeur. Il ne montre jamais de colère ni de tristesse appuyée.
- **Interdits :** doigts, nez, oreilles, vêtements autres que le tablier et la casquette, texte lisible, logo, téléphone de marque.

## Matière et couleur

- Crayon gras + gouache mate, grain de papier léger, **pas de contours noirs sur les objets** (seulement sur la mascotte).
- Chaque forme : une couleur principale, un ton clair (lumière en haut à gauche), un ton foncé (ombre en bas à droite).
- Palette des illustrations : celle de `DESIGN.md` (encre, casquette, lavande, jaune soleil, pastels et pastilles des rayons) + verts, rouges et orangés naturels pour les aliments, toujours un cran désaturés.
- Fond : **blanc pur uni** à la génération (détouré ensuite par script), jamais de damier.

## Cadrages

| Usage | Format | Composition |
|---|---|---|
| Titre de page | 3:2, détouré | Mascotte + 1 accessoire, mascotte à gauche, l'accessoire déborde à droite. Lisible à 140 px de haut. |
| Tuile du bilan | 1:1, détouré | Mascotte en buste ou objet seul, très compact. Lisible à 90 px. |
| État vide | 4:3, détouré | Mascotte entière, une action claire, un peu d'espace autour. 200–280 px. |
| Rayon | 1:1, détouré | 1 ou 2 produits, pas de mascotte. Lisible à 40 px. |
| Icône / avatar | 1:1 | Tête + casquette en gros plan, fond jaune logo `#FEDA4F`. |

## Les situations

Chaque image a un nom de fichier (`public/illustrations/…`) et un endroit de l'app. ★ = déjà existante, à refaire dans le style codifié.

### Titres de page
1. ★ `titre-menu` : Kaddy écrit le menu de la semaine à la craie sur une ardoise de bistrot.
2. ★ `titre-liste-de-courses` : Kaddy déroule une liste interminable qui tombe jusqu'au sol, crayon sur l'oreille… sur la casquette.
3. ★ `titre-recettes` : Kaddy cuisine au plan de travail, en tablier : il remue une poêle sur le feu, une planche à découper avec une carotte en rondelles et une tomate à côté (mise en scène de l'illustration actuelle, préférée par Vincent à la poêle qui fait sauter les légumes).
4. ★ `titre-mon-kaddy` : Kaddy pousse un caddie violet plein à craquer, en pleine foulée.
5. `titre-ordre-des-rayons` : Kaddy, sur un petit escabeau, réaccroche des panneaux de rayon colorés dans un autre ordre.
6. ★ `connexion-maison` : Kaddy rentre à la maison par la porte violette avec son caddie (fond jaune logo, cadré).

### Bilan de la semaine
7. ★ `bilan-nouvelles-recettes` : Kaddy découvre un livre de recettes ouvert, ampoule au-dessus de la casquette.
8. ★ `bilan-repas-differents` : Kaddy soulève une cloche de service sur un plat de pâtes.
9. ★ `bilan-restes-frigo` : frigo ouvert bien rangé avec des boîtes (objet seul).
10. ★ `bilan-semaine-remplie` : liste cochée et crayon jaune (objet seul).
11. `bilan-pas-cuisinees` : Kaddy souffle la poussière d'une vieille fiche recette.
12. `bilan-ingredients-a-classer` : Kaddy, perplexe, une carotte dans une main, une boîte de conserve dans l'autre, devant trois cartons.

### États vides
13. `vide-menu` : Kaddy assis devant une assiette vide, fourchette et couteau dressés, regard vers le haut (« on mange quoi ? »).
14. `vide-liste` : Kaddy tient un panier vide à l'envers, une miette en tombe.
15. `vide-recettes` : Kaddy devant un carnet ouvert vierge, crayon à la main, prêt à écrire.
16. `vide-hors-menu` : Kaddy colle un post-it jaune sur le frigo.
17. ★ `recette-a-completer` : Kaddy devant un saladier vide, cuillère en bois, perplexe.

### Moments et retours
18. `kaddy-termine` : toutes les courses cochées. Kaddy saute de joie à côté du caddie plein, confettis de crayon (pas de bouche : la joie est dans le saut).
19. `menu-partage` : Kaddy tend fièrement une photo du menu, comme une polaroid.
20. `repas-fait` : Kaddy rassasié, assis, se tapote le ventre, assiette vide propre.
21. `foyer-synchro` : deux Kaddy (casquettes violet et jaune) se tapent dans la main au-dessus d'un caddie. Le seul cas où une seconde casquette existe.
22. `chargement` : Kaddy remue une grande marmite, vapeur en spirale (version animable en boucle).
23. `hors-ligne` : Kaddy tient une prise débranchée, l'air pas inquiet du tout.
24. `erreur` : Kaddy a fait tomber un sac de courses, une pomme roule.
25. `page-introuvable` (404) : Kaddy perdu entre deux grands rayons, consulte une carte à l'envers.
26. `installer-app` : Kaddy pose une petite tuile jaune (l'icône) sur un écran de téléphone géant.

### Marque
27. ★ `app-icon` / `favicon` : tête + casquette en gros plan sur jaune.
28. `avatar-foyer` : tête de Kaddy de face, pour le menu du foyer (remplace l'initiale en Titan One).

## Bloc de style (mascotte), validé

Validé en décembre 2026 par le test de consistance (`design/images/references/planche-consistance.png`). Kaddy reste identique assis, debout, en cuisine et en saut. Réécrit le 17 décembre 2026 autour des planches d'angles, de poses et du caddie (casquette gavroche, jamais de bouche) : cette version n'a pas encore été testée sur une scène.

**Comment générer (Nano Banana 3)** (mis à jour le 17 décembre 2026, avec les trois planches validées)
1. Nouvelle conversation. Joindre deux ou trois images, dans cet ordre :
   - image 1 : `design/images/references/planche-angles.webp` (forme et casquette gavroche, sous tous les angles) ;
   - image 2 : `design/images/references/planche-poses.webp` (façon de bouger, et le style) ;
   - image 3 : `design/images/references/caddie.webp`, seulement si la scène a un caddie. Il n'y a plus de troisième image sinon : l'étalon `8-origine-amelioree.png`, qui servait pour la matière, a été retiré au rangement (20 décembre 2026). `recette-a-completer` a d'ailleurs été réussie avec la seule planche des angles jointe.
   L'icône `origine-tete.png` n'est plus jointe : elle montre l'ancienne casquette dôme.
2. Premier message : le bloc ci-dessous, puis `Scene: …` (la situation, en anglais). Pour le caddie, préciser `empty trolley` ou `full trolley`.
3. Messages suivants, dans la même conversation : `Same character, same style, same rules. New scene: …`. Au-delà de 4 images, repartir d'une nouvelle conversation.
4. Le modèle recopie ce qu'il voit dans les références (une pose, le caddie plein de l'étalon). Le bloc lui dit de redessiner, pas de recopier ; si une pose de la planche revient telle quelle, décrire une autre attitude dans la scène.
5. Pour corriger, rester dans la conversation et décrire seulement ce qui change.

```
Image 1 is the turnaround of our mascot Kaddy: the reference for his shape and his cap from every angle. Image 2 is his pose sheet: the reference for how his body moves, and for the style. Image 3, when attached, is the reference for the shopping trolley (empty on the left, full on the right). When images disagree about Kaddy, image 1 wins. Draw a NEW scene, not a copy of any reference, in exactly the same crayon and gouache style.

Keep Kaddy exactly on model:
- a huge round white head, about 40% of his height, with a thick dark navy crayon outline, flowing into a small cream torso, no neck;
- an OPEN, broken outline, like in the original mascot: the navy line around his head and body is a few separate brush strokes that start and stop, never one closed contour; it leaves gaps (where the head meets the body, along the back, under the torso), and the cream fill is painted separately, slightly offset from the line, spilling past it in places and falling short in others;
- two tall solid navy oval eyes, always the same whatever he feels: never closed, never curved, no eyebrows; no nose, NEVER a mouth;
- the soft violet gavroche cap exactly as in image 1, painted only with a few broad, loose violet brush strokes: a puffy, slouchy crown that sags forward over a short visor close to the forehead. NO border, NO contour line around the cap or the visor, no seams, no button. Never a baseball cap, a beret or a flat disc; the visor points the way he looks;
- arms and legs as single thick navy crayon strokes that bend in soft curves, never angular; round blob hands with no fingers, flattened oval feet;
- a small cream apron with a lavender pocket, with no outline, only when he cooks;
- the emotion is carried by the whole body (lean, bend, stretch, jump), never by the face;
- one loose violet crayon scribble behind him, a short grey crayon stroke on the ground.

Only Kaddy and the shopping trolley have a navy outline. Everything else has NO outline: food, and everything to do with cooking and eating (worktop, cutting board, pan, spoon, plate, cutlery, table, stove) are soft flat crayon colour shapes like the groceries in the full trolley, at most one darker tone, no highlights, no shine, no texture. A worktop is a loose, wide, scribbled warm-grey crayon band, not a drawn piece of furniture. Dark objects (a pan) are a solid navy crayon shape. Few objects; Kaddy stays the hero and the biggest thing in the picture, in a three-quarter view, in motion, never stiff and facing front.

Avoid: a mouth (never, even for joy or surprise), closed or curved eyes, eyebrows, blush, sparkles, fingers, a smaller head, a baseball cap, a cap with an outline, clothes, shading, gradients, any text. Pure white background, landscape 3:2.
```

**Règles de mise en scène tirées des tests**
- L'émotion passe par la pose (tête inclinée, bras, saut), jamais par une bouche.
- Kaddy reste la plus grosse chose de l'image. Le décor se réduit à un fragment (le bord d'un rayon, pas deux rayonnages entiers) : la scène « perdu » avec deux rayonnages pleins devient illisible à 90 px.
- Pas de composition symétrique de face : Kaddy de trois quarts, en mouvement.
- Derrière un meuble (plan de travail, table), Kaddy est coupé à la taille : le meuble est une large bande de crayon en bas de l'image, et on ne voit ni ses jambes ni ses pieds. Validé sur la scène Recettes (`13-test-recettes.png`).
- La casquette résiste aux corrections dans une conversation : le modèle la redessine en disque. Pour la corriger, ouvrir une nouvelle conversation avec la planche des angles (`planche-angles.webp`) en image 1 et la scène en image 2, et demander de ne remplacer que la casquette par la gavroche de l'image 1. Le modèle recopie très fidèlement une scène jointe, donc tout le reste ne bouge pas.

## Bloc de style (rayons)

Celui de `design/prompts-rayons.md` reste valable, avec deux changements :
- remplacer la première phrase par celle du bloc mascotte (« wax crayon and matte gouache… margin of a family cookbook ») ;
- références : trois images de **mascotte** (pour la matière), plus aucune image de rayon actuelle (trop brillantes).

## Planche multi-angles et vidéo (décembre 2026)

But : une fiche de Kaddy sous plusieurs angles, jointe en référence pour toutes les images et vidéos suivantes, pour qu'il reste le même quand il se retourne ou bouge. Rappel des essais : une « model sheet » décrite en mots, sans référence, sort trop « IA ». On joint donc toujours l'étalon et on exige le même crayon que lui, pas un dessin propre de studio.

### 1. La planche des angles (Nano Banana 3)

Joindre `8-origine-amelioree.png` (image 1) puis `origine-tete.png` (image 2). Format 16:9 ou 21:9.

```
Image 1 is our mascot Kaddy, the reference for the character AND the style. Image 2 is his head as our app icon. Draw a character turnaround of Kaddy: the same character five times, side by side on one line, same size, same height, feet on the same ground line, evenly spaced, in this order: front view, three-quarter front view, side profile facing right, three-quarter back view, back view.

Neutral standing pose in every view, arms relaxed and slightly away from the body, no trolley, no props, no apron. This is the same drawing turned on a turntable: identical proportions, head size, cap size and colours in all five views.

Keep Kaddy exactly on model:
- a huge round white head, about 40% of his height, thick dark navy crayon outline, flowing into a small cream torso, no neck;
- an OPEN, broken outline, like in the original mascot: the navy line around his head and body is a few separate brush strokes that start and stop, never one closed contour; it leaves gaps (where the head meets the body, along the back, under the torso), and the cream fill is painted separately, slightly offset from the line, spilling past it in places and falling short in others;
- two tall solid navy oval eyes, no nose, no mouth. Front: both eyes, close together, low on the face. Three-quarter front: both eyes shifted toward the visor side. Profile: one eye only, near the front edge of the head. Three-quarter back and back: no eyes visible;
- a soft violet newsboy cap (a French "gavroche" cap) painted only with a few broad, loose violet brush strokes, like the cap in image 1: a puffy, slouchy rounded crown that sags forward over a short visor close to the forehead; the crown is wider than the visor and overhangs it. NO border, NO contour line around the cap or the visor: its edges are just the rough, dry ends of the brush strokes. No seams, no panel lines, no button, no stitching; the visor is one or two slightly darker violet strokes. Floppy, never stiff, at most 1.3 times his head wide. Not a baseball cap (no tall structured front, no long flat visor), not a bowler, not a beret, never a flat disc or a sombrero floating above the head. The cap turns with him. Front view: the puffy crown bulges out on both sides, the short visor centred just above the eyes. Three-quarter front: the crown slouches toward the visor side. Profile: the crown slouches forward over the short visor, which points right. Three-quarter back: the back of the puffy crown, the visor barely peeking out on the right, the side he faces. Back view: only the rounded puffy crown, no visor;
- arms and legs as single thick navy crayon strokes with soft curves, round blob hands, flattened oval feet;
- a short grey crayon stroke on the ground under each view.

Same hand-made wax crayon and matte gouache as image 1: thick, slightly irregular line, paper grain, colour slightly outside the lines. Not a clean vector model sheet.

Avoid: a mouth (never, even for joy or surprise), closed or curved eyes, eyebrows, blush, sparkles, fingers, clothes, a smaller head, a baseball cap, different sizes between views, labels, arrows, any text. Pure white background.
```

Premier essai (décembre 2026) : bonnes proportions, bon trait, yeux justes, mais casquette de baseball rigide à longue visière. D'où la casquette gavroche décrite vue par vue.

Deuxième essai : la forme gavroche est la bonne, mais trop détaillée (contour encre, coutures des pans, bouton). La casquette redevient une seule masse de crayon violet sans contour, comme sur l'étalon.

Pour corriger dans la même conversation :

```
Keep everything exactly the same, change only the cap in all five views: paint it only with a few broad, loose violet brush strokes like the cap in image 1, same puffy gavroche shape. NO border and NO contour line around the cap or the visor: the edges are just the rough, dry ends of the brush strokes. No seams, no panel lines, no button; the visor is one or two slightly darker violet strokes.
```

Si une vue dérive (souvent le dos ou le profil) : rester dans la conversation, `Keep everything, redraw only the <back view>: …`. Si la casquette redevient un disque, appliquer la règle de la casquette ci-dessus (nouvelle conversation, icône en image 1). 

**Validée (17 décembre 2026) : `design/images/references/planche-angles.webp`**, troisième essai, corrigé dans la conversation avec le prompt « brush strokes, no border ». Casquette gavroche peinte en coups de brosse, sans bordure, proportions et trait identiques sur les cinq vues. Défauts mineurs acceptés : un « U » clair dans la main droite du trois-quarts face, le bras du profil qui se confond un peu avec le torse. C'est désormais la référence de forme du personnage (et de sa casquette) pour toute nouvelle image et toute vidéo. L'icône `origine-tete.png` montre encore l'ancienne casquette dôme : la joindre seulement pour le style, jamais seule (l'étalon `8-origine-amelioree.png`, dans le même cas, a été retiré au rangement).

### 1 bis. La planche de poses (Nano Banana 3)

Après la planche des angles : Kaddy en action, pour fixer la façon dont son corps bouge (c'est là que le modèle se trompe, pas sur les angles). Sert aussi d'images de départ et d'arrivée pour la vidéo. Nouvelle conversation, joindre `planche-angles.webp` (image 1) puis `8-origine-amelioree.png` (image 2). Format 3:2.

```
Image 1 is the turnaround of our mascot Kaddy: the reference for his shape and his cap from every angle. Image 2 is the reference for the style. Draw a pose sheet of Kaddy: the same character six times, in two rows of three, same size, evenly spaced, each pose on its own short grey crayon ground stroke:
1. pushing a shopping trolley in a bouncy stride, body leaning forward, head ahead, his foot behind the trolley;
2. jumping for joy, both arms up, feet off the ground, a few crayon confetti;
3. sitting on the ground, legs out, patting his belly, a clean empty plate next to him;
4. cooking, seen from the waist up behind a wide scribbled warm-grey crayon band (the worktop), small cream apron with a lavender pocket, stirring a solid navy pan with a wooden spoon;
5. puzzled, head tilted, one hand scratching under his cap, a carrot in the other hand;
6. waving hello, three-quarter view, one arm high.

Keep Kaddy exactly on model in every pose, as in image 1:
- the huge round white head, about 40% of his height, thick dark navy crayon outline, small cream torso, no neck;
- an OPEN, broken outline, like in the original mascot: the navy line around his head and body is a few separate brush strokes that start and stop, never one closed contour; it leaves gaps (where the head meets the body, along the back, under the torso), and the cream fill is painted separately, slightly offset from the line, spilling past it in places and falling short in others;
- two tall solid navy oval eyes, ALWAYS the same in every pose, even when he is happy or puzzled: never closed, never curved, no eyebrows; no nose, NEVER a mouth;
- the soft violet gavroche cap exactly as in image 1: a puffy, slouchy crown over a short visor, painted only with a few broad loose violet brush strokes, NO border or contour line, no seams, no button; the visor points the way he looks;
- arms and legs as single thick navy crayon strokes that bend in soft curves, never angular; round blob hands, no fingers; flattened oval feet;
- the emotion is carried by the whole body: lean, bend, stretch, never stiff.

Only Kaddy and the trolley have a navy outline. Food, plate, pan, spoon and worktop have NO outline: soft flat crayon colour shapes, at most one darker tone, no shine, no texture. Few props, Kaddy stays the biggest thing in each pose.

Same hand-made wax crayon and matte gouache as image 2: thick, slightly irregular line, paper grain, colour slightly outside the lines.

Avoid: a baseball cap, a cap with an outline, a mouth in any pose, closed or curved eyes, eyebrows, blush, sparkles, fingers, clothes other than the apron in pose 4, a smaller head, labels, numbers, arrows, any text. Pure white background.
```

Si une pose rate, corriger dans la conversation : `Keep everything, redraw only pose <n>: …`. Premier essai (17 décembre 2026) : poses vivantes, casquette juste partout. Défauts : bouche et yeux en arc sur le saut, bouche et sourcil sur « perplexe » (d'où la règle « jamais de bouche »), assiette bleue brillante avec rebord, tablier cerné d'encre, salut de face au lieu de trois-quarts.

**Validée (17 décembre 2026) : `design/images/references/planche-poses.webp`**, après une correction dans la conversation (bouche et sourcil retirés, assiette en aplat pâle, tablier sans contour). Défaut accepté : le salut (pose 6) reste de face, un peu raide ; pour une scène de salut, demander le trois-quarts explicitement. C'est la référence de la façon dont Kaddy bouge : la joindre avec la planche des angles pour toute scène et toute image de départ de vidéo.

### 1 ter. Le caddie, vide et plein (Nano Banana 3)

Le caddie est le seul objet récurrent, et le seul avec Kaddy à avoir un contour encre : il a sa propre fiche, pour rester le même d'une image à l'autre. Vide pour `vide-liste` et le début des courses, plein pour `titre-mon-kaddy`, `kaddy-termine` et `connexion-maison`. Nouvelle conversation, joindre `8-origine-amelioree.png` (image 1, le caddie plein de référence) puis `planche-poses.webp` (image 2, le caddie vide de la pose 1). Format 16:9.

```
Image 1 shows the shopping trolley of our mascot Kaddy, full of groceries. Image 2 shows the same trolley empty, in pose 1. Draw a prop sheet of this trolley alone, without Kaddy: the same trolley twice, side by side, same size, same three-quarter side view with the handle on the left, each on its own short grey crayon ground stroke.
1. Empty: just the trolley.
2. Full to bursting: a few big groceries piled above the basket, as in image 1: a bunch of leafy greens, a carrot, two tomatoes, a leek, a baguette sticking out.

The trolley exactly as in images 1 and 2: thick dark navy crayon outline, a solid violet crayon basket with a simple navy grid (three or four bars each way), a navy frame, two round violet wheels with navy rims. Simple, chunky, a little wobbly, drawn in 30 seconds by someone talented.

The groceries have NO outline: soft flat crayon colour shapes in natural greens, reds, oranges and yellows, one step desaturated, at most one darker tone each, no shine, no highlights, no texture.

Same hand-made wax crayon and matte gouache as image 1: thick, slightly irregular line, paper grain, colour slightly outside the lines.

Avoid: Kaddy, hands, a realistic metal trolley, thin wires, a child seat, a logo, price tags, shine, any text. Pure white background.
```

Premier essai (17 décembre 2026) : bon caddie, mais les deux ne sont pas le même objet (grille de 4 colonnes contre 5, panier plus grand quand il est plein). Dessiner les deux à la fois ne garantit pas qu'ils soient identiques. **Méthode retenue : on ne dessine que le caddie plein, puis on en tire le vide par retouche** (le modèle recopie très fidèlement une image jointe) :

```
Remove all the groceries from this trolley, and change nothing else: exactly the same trolley, same size, same position, same basket, same grid, same handle, same wheels, same crayon strokes, same ground shadow. Where the groceries covered the trolley, continue the violet basket and its navy grid exactly as they are. The basket is simply empty.
```

Puis assembler les deux côte à côte.

**Validée (17 décembre 2026) : `design/images/references/caddie.webp`**, vide à gauche (obtenu par retouche), plein à droite. Même caddie au pixel près : grille de 5 colonnes sur 2 rangées, même poignée, mêmes roues, même ombre. Pour une scène avec le caddie, la joindre en plus de la planche des angles.

### 1 quater. La planche de découpe, pour l'animation (Nano Banana 3 → Rive)

Kaddy en pièces détachées, à assembler sur un squelette dans Rive (os dans les bras et les jambes, machine à états). Le trait et l'aplat sont des pièces **séparées**, pour garder le trait ouvert et décalé de l'original : dans Rive, deux calques qu'on peut décaler un peu d'une image à l'autre.

Une planche par angle (face, trois-quarts, profil ; le profil gauche s'obtient par miroir). Nouvelle conversation, joindre `planche-angles.webp` (image 1) puis `6-origine-caddie.png` (image 2, la qualité du trait). Format 16:9.

```
Image 1 is the turnaround of our mascot Kaddy. Image 2 is the reference for his line quality. Draw a cut-out sheet of Kaddy in the <front> view of image 1, for 2D puppet animation: every body part drawn separately, flat, laid out on a loose grid with generous white space between parts, no part touching or overlapping another. Same size and proportions as in image 1, same crayon and gouache style as image 2.

The line and the fill are separate pieces:
1. head fill: the round cream head shape alone, no outline, no eyes;
2. head line: the navy outline strokes of the head alone, no fill: an OPEN line made of two or three separate brush strokes that start and stop, with gaps, like in image 2;
3. eyes: the two tall solid navy oval eyes, side by side, separately;
4. cap: the violet gavroche cap alone, as in image 1, painted only with broad loose violet brush strokes, no border;
5. torso fill: the small cream torso shape alone, no outline;
6. torso line: the navy strokes along the torso alone, open and broken, no fill;
7. arm: one single thick navy crayon stroke, perfectly straight and horizontal, the length of his arm;
8. leg: one single thick navy crayon stroke, perfectly straight and vertical, the length of his leg;
9. hands: two round navy blob hands, no fingers;
10. feet: two flattened navy oval feet;
11. apron: the small cream apron with its lavender pocket, no outline.

Each part keeps the rough, dry brush edges of image 2, no clean vector shapes. The fill pieces are slightly larger and looser than the line would close, like paint that spills past the line.

Avoid: an assembled character, a mouth, eyebrows, fingers, shadows, a ground line, a background scribble, labels, numbers, arrows, any text. Pure white background.
```

**Trois-quarts face.** Nouvelle conversation, joindre `planche-angles.webp` (image 1), `17-decoupe-face.webp` (image 2, la planche de face validée) puis `6-origine-caddie.png` (image 3). Écrit d'après les corrections de la face (casquette gavroche, mains sans encoche).

```
Image 1 is the turnaround of our mascot Kaddy. Image 2 is his validated cut-out sheet in front view. Image 3 is the reference for his line quality. Draw the same cut-out sheet for the THREE-QUARTER FRONT view of image 1 (the second figure, facing slightly to the right): the same eleven parts, in exactly the same places on the sheet as in image 2, the same sizes, the same crayon and gouache style, with generous white space between parts and no part touching another.

What changes from image 2:
1. head fill: the same round cream shape, no outline, no eyes;
2. head line: the navy outline strokes of the head alone, an OPEN line of two or three separate brush strokes with gaps, like in image 3;
3. eyes: the two tall solid navy oval eyes, both shifted toward the right as in the three-quarter front view of image 1; the right eye slightly narrower than the left;
4. cap: the violet gavroche cap in three-quarter view, as on the second figure of image 1: a puffy rounded crown slouching toward the right, the short visor pointing to the right as one or two slightly darker violet strokes. Painted only with broad loose violet brush strokes, no border, no seams, no button;
5. torso fill: the cream torso turned slightly to the right, a little narrower and asymmetric, no outline;
6. torso line: the navy strokes along the torso, open and broken, no fill, matching the turned torso;
7. arm: the same single thick navy stroke as in image 2, perfectly straight and horizontal, same length and thickness;
8. leg: the same single thick navy stroke as in image 2, perfectly straight and vertical, same length and thickness;
9. hands: two simple round navy blobs, no notch, no thumb;
10. feet: two flattened navy oval feet, both pointing to the right, the far one slightly smaller;
11. apron: the cream apron with its lavender pocket, turned slightly to the right, no outline.

Each part keeps the rough, dry brush edges of image 3, no clean vector shapes. The fill pieces are slightly larger and looser than the line would close.

Avoid: an assembled character, a mouth, eyebrows, fingers, shadows, a ground line, a background scribble, labels, numbers, arrows, any text. Pure white background, same 4:3 format as image 2.
```

Pour le trait qui vibre à 12 images par seconde : rester dans la conversation et demander deux fois `Redraw exactly the same sheet, same parts, same sizes, same positions, only the crayon strokes are slightly different, as if drawn again by hand.` On obtient trois versions de chaque pièce, qu'on alterne dans Rive toutes les 2 images. Pas de pièce pour les expressions : elles passent par les yeux seuls (cligner = écraser les ovales, regarder = les déplacer), et par le corps.

**Face validée (17 décembre 2026) : `design/images/references/17-decoupe-face.webp`**, après une correction dans la conversation (casquette refaite en gavroche vue de face, mains sans encoche). Pièces détourées en PNG transparent dans `design/images/references/17-decoupe-face/` : `tete-aplat`, `tete-trait`, `oeil-gauche`, `oeil-droit`, `casquette`, `torse-aplat`, `torse-trait`, `tablier`, `bras`, `jambe`, `main-gauche`, `main-droite`, `pied-gauche`, `pied-droit` (un seul bras et une seule jambe : on les duplique dans Rive). Détourage : transparence calculée par rapport au blanc, intérieur des pièces rendu opaque ; vérifié sur fond jaune (`_apercu-assemblage.png`, montage grossier, pas une pose de référence). Restent à faire : trois-quarts et profil, puis les variantes `-b` et `-c` pour la vibration du trait. La planche de face, ses pièces et `6-origine-caddie.png` ont été retirées au rangement du 20 décembre 2026 : les restaurer depuis git avant de reprendre (`git checkout 5c7a6a0 -- design/references/17-decoupe-face.webp design/references/17-decoupe-face design/references/6-origine-caddie.png`, puis les ranger dans `design/images/references/`).

Planches suivantes à ranger dans `design/images/references/17-decoupe-face.webp`, `17-decoupe-trois-quarts.webp`, `17-decoupe-profil.webp` (et leurs variantes `-b`, `-c`). Chaque pièce est ensuite détourée en PNG transparent avant l'import dans Rive.

### 2. Une image nouvelle à un angle précis

Joindre la planche validée `planche-angles.webp` (image 1) + `planche-poses.webp` (image 2, le style ; elle remplace l'étalon `8-origine-amelioree.png`, retiré au rangement), puis :

```
Image 1 is the turnaround of our mascot Kaddy, image 2 the reference for his style. Draw a NEW scene with Kaddy seen from the <three-quarter back> view of image 1, exactly on model and in the style of image 2. Scene: …
```

Suivi du bloc de style mascotte ci-dessus (règles des objets, fond blanc, 3:2).

### 3. Vidéo (image vers vidéo)

Nano Banana 3 ne fait que des images : les images de départ sortent de Nano Banana 3, la vidéo se fait dans un modèle image vers vidéo (Veo dans l'appli Gemini). Toujours partir d'une **image validée comme première image** : le modèle vidéo invente le personnage s'il part d'un texte seul. Le prompt décrit **seulement le mouvement**, pas le personnage (il est déjà dans l'image).

```
Animate this hand-drawn crayon illustration. Keep the exact drawing style: wax crayon and gouache on white paper, thick irregular navy outline made of open, broken strokes with gaps, the cream fill slightly offset from the line, paper grain. Animate it like traditional 2D hand-drawn animation at 12 frames per second, with a subtle line boil (the crayon outline wobbles slightly from frame to frame). The character keeps exactly the same design in every frame: huge round white head, two navy oval eyes, no mouth, soft violet newsboy (gavroche) cap, puffy crown over a short visor pointing where he looks, stick arms and legs. No 3D, no camera move, no new objects, no text.

Motion: <action>. Duration 4 s.
```

Exemples de `<action>` :
- `chargement` (boucle) : `Kaddy stirs a big pot with both hands in a slow circle, the steam rises in a spiral. Seamless loop: the last frame matches the first.`
- `titre-mon-kaddy` : `Kaddy pushes the trolley forward in a bouncy stride, the speed lines flicker, the vegetables bounce slightly. He stays in the centre of the frame.`
- `kaddy-termine` : `Kaddy jumps for joy next to the full trolley, arms up, crayon confetti falls, he lands softly.`
- Tour complet : `Kaddy slowly turns on the spot from front view to back view and back to front, like on a turntable, the visor always pointing the way he faces.` (première image : la vue de face de la planche).

Dans l'app, chaque vidéo garde une alternative `prefers-reduced-motion` : l'image fixe de départ.

## Régénérer les illustrations de Figma à partir du « tour » (17 décembre 2026)

Le « tour » est la planche des angles validée : `design/images/references/planche-angles.webp`. Illustrations de mascotte relevées dans le fichier Figma (pages Desktop et Mobile), avec l'image à joindre comme composition :

| # | Scène | Où dans Figma | Image actuelle (composition) |
|---|---|---|---|
| 1 | Tête + casquette (icône, avatar) | Barre latérale (40 × 40, 16 fois), Direction artistique | `design/images/references/origine-tete.png` |
| 2 | Kaddy cuisine au plan de travail (poêle, planche, carotte, tomate) | Barre latérale « Illu · mascotte (état du moment) », Desktop · Menu, Desktop · Recettes | `design/v1/illustrations/titre-recettes.webp` (ou `13-test-recettes.png`) |
| 3 | Kaddy réfléchit à sa liste, crayon à la main | Connexion carte 1, Mon Kaddy (en-tête), tunnel connexion « Illustration titre » | `public/illustrations/connexion-planifier.webp` |
| 4 | Kaddy pousse le caddie plein | Connexion carte 2, tunnel connexion | `public/illustrations/connexion-simplifier.webp` |
| 5 | Kaddy fait sauter les légumes à la poêle, en tablier | Connexion carte 3, tunnel connexion | `public/illustrations/connexion-cuisiner.webp` |
| 6 | Kaddy saute de joie | Mon Kaddy · Récap | `design/images/references/11-test-joie.png` |
| 7 | Kaddy perdu, consulte une carte | Ordre des rayons, Mon placard | `design/images/references/12-test-perdu.png` |

Hors champ : les photos de recettes, l'icône de rayon `fruits-legumes`, les gribouillis violets de la connexion (`connexion-gribouillis-*`, sans mascotte) et deux images « image 5 / image 6 » de la page Mobile dont l'aperçu est vide.

Les compositions des scènes 2, 6 et 7 (`titre-recettes.webp`, `13-test-recettes.png`, `11-test-joie.png`, `12-test-perdu.png`) ont été retirées au rangement du 20 décembre 2026 : les restaurer depuis git (`git checkout 5c7a6a0 -- design/references/11-test-joie.png`, `public/illustrations/titre-recettes.webp`, etc.), ou partir des versions redessinées de `design/images/illustrations-v3/` (`kaddy-cuisine`, `kaddy-joie`, `kaddy-perdu`).

**Faites (20 décembre 2026) : `titre-menu` et `recette-a-completer`.**
- Méthode : celle ci-dessous. Quand la casquette dérive en disque ou en casquette de baseball, une nouvelle conversation avec la planche des angles en image 1, la scène en image 2 et « replace ONLY Kaddy's cap » la corrige sans rien toucher d'autre. `recette-a-completer` a été refaite de zéro avec la seule planche des angles et une scène entièrement décrite en mots.
- Retouches : une seule correction par message. Demander plusieurs changements à la fois n'en fait passer qu'un, et demander un trait plus épais ajoute un contour encre à la casquette.
- Les sources sont dans `design/images/illustrations-v3/`. `node scripts/illustration-art.mjs <nom>` détoure le fond blanc et écrit `public/illustrations/<nom>.webp`.

**Méthode.** Une conversation Nano Banana 3 par scène (le modèle recopie la dernière image vue). Joindre, dans l'ordre : `planche-angles.webp` (image 1), `planche-poses.webp` (image 2), l'image actuelle de la scène (image 3), et pour la scène 4 seulement `caddie.webp` (image 4). Ici on veut justement que le modèle garde la mise en scène de l'image 3 : seul le dessin de Kaddy et la matière changent. Générer sur blanc, détourer, puis poser sur le jaune dans Figma pour les cartes de connexion.

```
Image 1 is the turnaround of our mascot Kaddy: the reference for his shape and his cap from every angle. Image 2 is his pose sheet: the reference for how his body moves and for the style. Image 3 is an existing illustration drawn with an OLD version of Kaddy. Redraw image 3: keep its composition (framing, Kaddy's position, gesture and direction, the props and where they are), but redraw Kaddy exactly on model as in images 1 and 2, and redraw everything in their style. When images disagree about Kaddy, image 1 wins.

Kaddy on model:
- a huge round white head, about 40% of his height, flowing into a small cream torso, no neck;
- an OPEN, broken navy outline: a few separate thick brush strokes that start and stop, with gaps (where the head meets the body, along the back, under the torso); the cream fill painted separately, slightly offset, spilling past the line in places;
- two tall solid navy oval eyes, always the same: never closed, never curved, no eyebrows; no nose, NEVER a mouth;
- the soft violet gavroche cap of image 1, painted only with broad loose violet brush strokes: a puffy, slouchy crown over a short visor pointing the way he looks; NO border, no seams, no button; never a baseball cap, a beret or a flat disc;
- arms and legs as single thick navy strokes bending in soft curves; round blob hands, no fingers; flattened oval feet;
- a small cream apron with a lavender pocket, no outline, only when he cooks;
- the emotion is carried by the whole body, never by the face;
- one loose violet crayon scribble behind him, a short grey crayon stroke on the ground.

Only Kaddy and the shopping trolley have a navy outline. Food and everything to do with cooking and eating (worktop, board, pan, spoon, plate, table, stove) have NO outline: soft flat crayon colour shapes, at most one darker tone, no shine, no texture. A worktop is a loose, wide, scribbled warm-grey crayon band. A pan is a solid navy crayon shape. Paper props (a list, a map) are flat cream shapes with no outline, at most a few grey scribbled lines, never readable text.

Avoid: anything from the old Kaddy (a dome or baseball cap, a closed outline, a mouth), blush, sparkles, fingers, a smaller head, shading, gradients, any text. Pure white background, same aspect ratio as image 3.
```

Ligne à ajouter selon la scène :
1. `Scene: a close-up of Kaddy's head and cap only, three-quarter view, filling a square frame, readable at 40 px. Square 1:1.`
2. `Scene: as in image 3, Kaddy cooks behind the worktop, seen from the waist up, stirring the pan; a cutting board with carrot slices and a tomato.`
3. `Scene: as in image 3, Kaddy thinks about his shopping list, a pencil in one hand, the long list unrolling to the ground.`
4. `Scene: as in image 3, Kaddy pushes the FULL trolley of image 4 in a bouncy stride, his foot behind the trolley.` (joindre `caddie.webp` en image 4)
5. `Scene: as in image 3, Kaddy in his apron tosses vegetables in the air with the pan.`
6. `Scene: as in image 3, Kaddy jumps for joy, both arms up, crayon confetti. No mouth.`
7. `Scene: as in image 3, Kaddy is lost, holding a map upside down, only the edge of one shop aisle visible.`

