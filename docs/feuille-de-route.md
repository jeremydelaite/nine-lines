# Nine Lines : feuille de route

| | Quoi | État |
|---|---|---|
| 🐦 | **Nouveaux modèles 3D** | les six passants, les pigeons et les chiens (labrador, corgi) sont faits, ainsi que tous les véhicules (voitures, taxis, bus, camions, camionnettes, vélos, métro) ; ensuite mobilier de rue et objets des toits |
| 🧪 | **Contrôle automatique** | vérifier les mouvements du chat après chaque changement, avec le programme du banc d'essai |

## Déjà fait

- **Page plus légère** (22/12/2026) : 2,5 Mo au lieu de 4,3 Mo, dont environ 1,6 Mo à télécharger (2,6 Mo avant), sans différence visible.
  Le modèle du chat est compressé par `outils/alleger-chat.py`, les bruits de pas sont en FLAC (sans perte).
- **Heure de départ** (22/12/2026) : aube, jour, soir ou nuit, dans les options.
- **Skins** (23/12/2026) : dix robes pour le chat, débloquées par des succès (`src/js/15e-skins.js`).
- **Succès** (22/12/2026, complétés le 23) : 21 exploits en six familles (course, voltige, vitesse, ville, rencontres, vie de chat), un carton à l'écran
  quand l'un d'eux tombe, une page dans le menu avec la progression, et la sauvegarde dans le navigateur.
  Les objectifs se règlent en haut de `src/js/15d-succes.js`.
