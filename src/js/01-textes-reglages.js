{
const $ = id => document.getElementById(id);

// ---------- textes (français / anglais) et réglages mémorisés ----------
const TXT = {
  fr: {
    noEngine: 'Le moteur 3D n\'a pas pu se charger.',
    onFeet: 'SUR SES PATTES !', perfect: 'PILE !', diveOut: 'PIQUÉ !',
    sub: n => `Traverse la ville au bout de ta laine et attrape les ${n} anneaux le plus vite possible.`,
    play: 'Jouer', resume: 'Reprendre', again: 'Rejouer', pause: 'Pause', bravo: 'Bravo !',
    pauseSub: (g, n, t) => `Anneaux ${g} / ${n} · chrono ${t}.`, endSub: (n, t) => `Les ${n} anneaux en ${t}.`,
    best: 'Meilleur temps : ', rings: 'Anneaux', sens: 'Sensibilité de la souris', cam: 'Distance de la caméra', camV: ['Proche', 'Normale', 'Lointaine'], heure: 'Heure de départ', heureV: ['Aube', 'Jour', 'Soir', 'Nuit'], lang: 'Langue', music: 'Musique', sfx: 'Effets sonores',
    edgeBridge: 'Pont fermé : la course se joue sur l\'île !', edge: 'Bord de l\'île : demi-tour !',
    noBuilding: 'Aucun immeuble à portée', onlyBelow: 'Rien où s\'accrocher au-dessus', tooLow: 'Point d\'accroche trop bas', aimZip: 'Vise un immeuble',
    newRun: 'Nouvelle course', spin: 'VRILLE!', slideFx: 'GLISSE!', done: 'FINI !',
    controls: 'Commandes', options: 'Options', back: 'Retour', restart: 'Recommencer la course', home: 'Menu principal',
    cont: 'Continuer la balade', ld: ['Construction de la ville…', 'Le chat se réveille…', 'Le soleil dessine les ombres…', 'Prêt !'], gate: 'Clique pour entrer dans la ville', freeRoam: 'Balade libre : la ville est à toi !',
    keys: [['Souris', 'regarder'], ['ZQSD / WASD', 'marcher (tenir : trotter), diriger'], ['Shift', 'galoper (reste actif 3 s) ; tenu ou double appui : sprinter'],
      ['Clic gauche maintenu', 'se balancer'], ['Clic droit', 'coup de laine : une impulsion vers le point visé (toutes les 2 s ; en l\'air, même sans immeuble)'], ['À l\'arrêt : laine sur un mur, reculer, lâcher', 'lance-pierre'], ['Au bord d\'un toit, à l\'arrêt ou en marchant : C', 'se suspendre au rebord'], ['Suspendu', 'Z / Espace se hisser, Q-D se déplacer, S ou C lâcher'],
      ['Espace', 'sauter, lâcher la laine'], ['Espace maintenu au sol', 'saut chargé : il se ramasse, puis saute plus haut quand tu lâches'], ['Espace en l\'air', 'double saut (salto)'], ['S seul', 'marche arrière'], ['S + Espace', 'salto arrière (au sol ou en l\'air)'],
      ['C', 'glissade (plus longue avec de l\'élan) ; en chute, maintenu : plongée qui donne de l\'élan au fil suivant ; pendant un balancement : le fil file, on frôle la rue ; en l\'air, glisse dès l\'atterrissage ; Espace pour un saut boosté, Shift pour se relever en sprint'],
      ['F en l\'air', 'vrille : salto avant/arrière ou roue gauche/droite selon la direction (deux touches : en diagonale), et repart par là (2 par saut)'],
      ['Avancer contre un mur', 'grimper'], ['+ Shift contre un mur', 'courir à la verticale'], ['Gauche/droite sur un mur', 'courir le long du mur'],
      ['Espace sur un mur', 'rebondir'], ['R', 'recommencer la course'],
      ['Astuce', 'le cercle cyan montre où la pelote s\'accroche ; lâche en montant pour bondir']]
  },
  en: {
    noEngine: 'The 3D engine could not load.',
    onFeet: 'LANDS ON ITS FEET!', perfect: 'PERFECT!', diveOut: 'DIVE!',
    sub: n => `Swing across the city on your yarn and grab all ${n} rings as fast as you can.`,
    play: 'Play', resume: 'Resume', again: 'Play again', pause: 'Paused', bravo: 'Well done!',
    pauseSub: (g, n, t) => `Rings ${g} / ${n} · time ${t}.`, endSub: (n, t) => `All ${n} rings in ${t}.`,
    best: 'Best time: ', rings: 'Rings', sens: 'Mouse sensitivity', cam: 'Camera distance', camV: ['Close', 'Normal', 'Far'], heure: 'Starting time', heureV: ['Dawn', 'Day', 'Evening', 'Night'], lang: 'Language', music: 'Music', sfx: 'Sound effects',
    edgeBridge: 'Bridge closed: the race stays on the island!', edge: 'Edge of the island: turn back!',
    noBuilding: 'No building in reach', onlyBelow: 'Nothing to grab above', tooLow: 'Anchor point too low', aimZip: 'Aim at a building',
    newRun: 'New run', spin: 'SPIN!', slideFx: 'SLIDE!', done: 'DONE!',
    controls: 'Controls', options: 'Options', back: 'Back', restart: 'Restart the run', home: 'Main menu',
    cont: 'Keep exploring', ld: ['Building the city…', 'The cat is waking up…', 'The sun is casting shadows…', 'Ready!'], gate: 'Click to enter the city', freeRoam: 'Free roam: the city is yours!',
    keys: [['Mouse', 'look around'], ['WASD / ZQSD', 'walk (hold: trot), steer'], ['Shift', 'gallop (stays on for 3 s); held or double-tap: sprint'],
      ['Hold left click', 'swing'], ['Right click', 'yarn tug: one impulse toward the aimed point (every 2 s; in the air, even with no building)'], ['Standing: yarn a wall, back up, let go', 'slingshot'], ['At a roof edge, standing or walking: C', 'hang from the edge'], ['Hanging', 'W / Space climb up, A-D shimmy, S or C let go'],
      ['Space', 'jump, let go of the yarn'], ['Hold Space on the ground', 'charged jump: crouches, then leaps higher when you let go'], ['Space in the air', 'double jump (flip)'], ['S alone', 'walk backwards'], ['S + Space', 'backflip (ground or air)'],
      ['C', 'slide (longer with more speed); held while falling: dive that boosts your next swing; while swinging: let the line out and skim the street; in the air, slides as soon as you land; Space for a boosted jump, Shift to get up sprinting'],
      ['F in the air', 'spin: front/back flip or left/right cartwheel by direction (two keys: diagonal), dashing that way (2 per jump)'],
      ['Push into a wall', 'climb'], ['+ Shift on a wall', 'run straight up'], ['Left/right on a wall', 'wall run'],
      ['Space on a wall', 'wall jump'], ['R', 'restart the run'],
      ['Tip', 'the cyan circle shows where your yarn ball will stick; let go on the way up to leap']]
  }
};
const CAM_K = { pres: .75, norm: 1, loin: 1.6 }; // distance de la caméra : proche, normale, lointaine
const HEURES = { aube: .5, jour: .64, soir: .94, nuit: .12 }; // heure de départ : moment du cycle jour / nuit (DAY_LEN)
const settings = { sens: 1, cam: 'norm', heure: 'jour', music: .6, sfx: .8, lang: (navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en' };
try { Object.assign(settings, JSON.parse(localStorage.getItem('hv-settings') || '{}')); } catch (e) {}
if (!TXT[settings.lang]) settings.lang = 'fr';
settings.sens = Math.min(3, Math.max(.2, +settings.sens || 1));
for (const k of ['music', 'sfx']) settings[k] = Math.min(1, Math.max(0, isFinite(+settings[k]) ? +settings[k] : .7));
if (!Object.hasOwn(CAM_K, settings.cam)) settings.cam = 'norm';
if (!Object.hasOwn(HEURES, settings.heure)) settings.heure = 'jour';
const tr = () => TXT[settings.lang];
const saveSettings = () => { try { localStorage.setItem('hv-settings', JSON.stringify(settings)); } catch (e) {} };

if (!window.THREE) { $('loading').textContent = tr().noEngine; }
else {
const V3 = THREE.Vector3, Y = new V3(0, 1, 0);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const DPR = Math.min(devicePixelRatio || 1, 1.5);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 3500);

