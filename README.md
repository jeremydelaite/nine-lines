<div align="center">

<h1><img src="docs/images/logo.svg" width="640" alt="Nine Lines"></h1>

**Un chat, une pelote de laine et toute une ville à traverser sans toucher le sol.**

Jeu d'action 3D dans le navigateur, au style bande dessinée.

### [▶ Jouer maintenant](https://jeremydelaite.github.io/nine-lines/)

*Sur ordinateur, avec un clavier et une souris.*

[Nouveautés et correctifs](docs/nouveautes.md) · [Feuille de route](docs/feuille-de-route.md)

![Le chat se balance au bout de sa laine au-dessus de la ville, au crépuscule](docs/images/balancement-crepuscule.jpg)

*🇬🇧 A browser game where a tabby cat swings between skyscrapers on a strand of yarn. The game itself is available in English: Options → Language.*

</div>

## Le jeu

Tu joues un chat tigré qui lance sa laine sur les immeubles pour se balancer de rue en rue. Lâche au bon moment pour
t'envoler, rattrape-toi à une façade, repars en salto. Le but : attraper les **30 anneaux** de la ville le plus vite
possible, ou simplement te balader.

![Un balancement, puis un saut jusqu'à une façade](docs/images/balancement.gif)

| | |
|---|---|
| ![Le chat s'envole au-dessus des toits après avoir lâché la laine](docs/images/envol.jpg) | ![Le chat grimpe le long d'une façade](docs/images/grimpe.jpg) |
| **Dans les airs** : lâcher la laine, planer, enchaîner saltos et vrilles | **Aux murs** : grimper, courir, rebondir |
| ![Le chat debout sur le toit d'un taxi jaune, face à la mer](docs/images/taxi.jpg) | ![Au parc, un passant lève les bras et un labrador noir regarde passer le chat](docs/images/parc.jpg) |
| **En ville** : voyager sur le toit d'un taxi ou d'un bus | **Au parc** : des passants, des labradors et des corgis |
| ![Des pigeons s'envolent devant le chat qui galope](docs/images/pigeons.jpg) | ![Le chat assis sur un toit, la nuit, face aux immeubles éclairés](docs/images/toits-la-nuit.jpg) |
| **Les pigeons** : à faire fuir par dizaines | **Jour et nuit** : un cycle complet en 8 minutes |
| ![Le chat fait sa toilette sur un passage piéton](docs/images/toilette.jpg) | ![L'écran d'accueil : le chat joue avec sa pelote](docs/images/accueil.jpg) |
| **Vie de chat** : toilette, sieste, pétrissage | **Accueil** : il joue avec sa pelote |

![Neuf pelages, du tigré au rose, et un dixième caché](docs/images/skins.jpg)

**Les skins** : 10 pelages, débloqués avec des succès, dont un secret.

*Images prises dans le jeu, avec la caméra rapprochée.*

## Jouer

**En ligne :** [jeremydelaite.github.io/nine-lines](https://jeremydelaite.github.io/nine-lines/), rien à installer.

**Sur ton ordinateur :**

1. Télécharge le dépôt : bouton vert **Code**, puis **Download ZIP**.
2. Décompresse-le et double-clique sur `index.html`.

Il faut un ordinateur avec un clavier, une souris et un navigateur récent. Une fois
téléchargé, le jeu marche aussi hors ligne.

### Commandes principales

| Touche | Action |
|---|---|
| Souris | regarder |
| ZQSD / WASD | marcher, puis trotter ; se diriger |
| Shift | galoper ; tenu ou double appui : sprinter |
| **Clic gauche maintenu** | se balancer au bout de la laine |
| **Clic droit** | coup de laine : une impulsion vers le point visé |
| Espace | sauter, lâcher la laine, rebondir sur un mur ; en l'air : double saut |
| C | glisser ; en chute : plonger ; au bord d'un toit : se suspendre |
| F en l'air | vrille, selon la direction |
| Avancer contre un mur | grimper ; avec Shift : courir à la verticale |
| R | recommencer la course |
| Échap | menu et réglages |

La liste complète est dans le menu **Commandes**. Un tutoriel de 10 mouvements accompagne la première partie.

## Où en est le jeu

Le jeu est **jouable du début à la fin** et encore en développement.

**Déjà là**

- Les déplacements : balancement, coup de laine, escalade, course sur les murs, glissade, saltos et vrilles.
- Une ville sur une île : métro aérien, voitures, taxis et bus, passants, chiens, pigeons, parc, chantier avec grue, bateaux, dirigeable, et Miaou Square, le carrefour des écrans géants.
- Le cycle jour et nuit, avec ses lumières et ses sons, et l'heure de départ au choix.
- Un chat animé : allures, poses en l'air, mimiques, queue et oreilles qui réagissent au mouvement.
- La course aux 30 anneaux avec chronomètre et meilleur temps, la balade libre et le tutoriel.
- 21 succès à débloquer : passer dans l'Anneau d'Or du parc, faire fuir 50 pigeons, voyager sur le toit d'un bus…
- 10 skins pour le chat (roux, siamois, calico…), débloqués par des succès, dont un secret.
- Une interface en français et en anglais.

**Prévu**

- 🚚 De nouveaux **modèles 3D** : mobilier de rue, objets des toits.

Le suivi détaillé est dans [la feuille de route](docs/feuille-de-route.md), et tout ce qui a changé dans [les nouveautés](docs/nouveautes.md).

## Modifier le jeu

`index.html` est fabriqué à partir de `src/` : ne le modifie pas directement.

```
python outils/construire.py
```

Cette commande assemble les sources en un seul fichier et vérifie la syntaxe si Node.js est installé. Pour tester avec un
serveur local sous Windows, double-clique sur `lancer-jeu.cmd` (Python requis), qui ouvre http://localhost:8766/.
Ajoute `?banc` à cette adresse pour ouvrir le banc d'essai des mouvements.

<details>
<summary><b>Organisation du code</b></summary>

Les fichiers de `src/js/` sont assemblés dans l'ordre de leur numéro et partagent leurs variables.

| Fichiers | Contenu |
|---|---|
| `src/page.html`, `src/style.css`, `src/favicon.svg`, `src/logo.svg` | structure, style, icône et logo (dessiné par `outils/logo.py`) |
| `01` – `02` | textes, réglages, outils communs |
| `03`, `03b` | la ville, le parc, les monuments, la circulation, le cycle jour et nuit |
| `04` | formes simples du héros, qui pilotent le modèle 3D |
| `04a`, `04a2` | données compressées du modèle 3D (fichier généré), et leur lecture |
| `04b` – `04e` | le chat : poses, allures, mimiques, figures |
| `04p`, `04q` | passants en 3D : données (fichiers générés), et leur animation |
| `04r`, `04s`, `04t` | pigeons et chiens en 3D : données (fichiers générés), animation des pigeons, animation des chiens |
| `04u`, `04v` | voitures, taxis et bus en 3D : données (générées par `outils/blender/vehicules.py`), pose et feux |
| `05`, `06` | anneaux, rendu bande dessinée |
| `07`, `07b` | bruitages (fichiers générés) |
| `08` – `09b` | sons et musique, composée en direct par le jeu |
| `10` | physique et mouvements |
| `11`, `12` | interface, clavier et souris |
| `13` – `13k` | sensations, vitesse, ombres, vie de la ville, métro, chantier, bateaux, rues, éclairage de nuit, feuilles, tri de ce qui est visible |
| `14` | boucle du jeu et caméra |
| `15` – `16` | tutoriel, accueil, banc d'essai, succès, skins (`15e`), démarrage |
| `outils/` | construction du jeu, conversion du chat et des sons |

Les fichiers d'origine du modèle 3D et des enregistrements ne sont pas dans le dépôt. Ils ne servent qu'à régénérer
`04a` et `07b` : tout le reste se modifie sans eux.

</details>

## Licence et crédits

© 2026 jeremydelaite. Le jeu est sous licence [PolyForm Noncommercial 1.0.0](LICENSE.md) : tu peux le lire, le modifier et le
partager, mais **toute utilisation commerciale est interdite**. Les détails sont dans [NOTICE.md](NOTICE.md).

- Moteur 3D : [three.js](https://threejs.org).
- Chat, passants, pigeons et chiens : modèles créés avec [Meshy](https://www.meshy.ai), animations Meshy, Blender et code.
- Bruits de pas : LewisEmmott5 et IENBA sur [Freesound](https://freesound.org) (CC0).
  Klaxons : [Julien_Matthey](https://freesound.org/people/Julien_Matthey/sounds/436589/), [FartMuffin](https://freesound.org/people/FartMuffin/sounds/721413/) et [danlucaz](https://freesound.org/people/danlucaz/sounds/513741/) sur Freesound (CC0). Autres bruitages générés avec earshot.
