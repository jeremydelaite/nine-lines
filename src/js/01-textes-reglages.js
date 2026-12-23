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
    keys: [
      ['Au sol', [['Z Q S D', 'marcher, puis trotter'], ['Shift', 'galoper'], ['Shift maintenu', 'sprinter'], ['C', 'glisser'], ['Espace', 'sauter'], ['Espace maintenu', 'saut chargé, plus haut'], ['S + Espace', 'salto arrière']]],
      ['En l\'air', [['Espace', 'double saut'], ['S + Espace', 'salto arrière'], ['F + direction', 'vrille (2 par saut)'], ['C maintenu', 'plonger pour prendre de l\'élan']]],
      ['Partie', [['Souris', 'regarder'], ['R', 'recommencer la course'], ['Échap', 'pause']]],
      ['La laine', [['Clic gauche maintenu', 'se balancer ; lâche en montant'], ['C maintenu', 'frôler la rue pendant l\'arc'], ['Clic droit', 'coup de laine (toutes les 2 s)'], ['Clic gauche + S', 'lance-pierre : à l\'arrêt, vise un mur, recule, lâche']]],
      ['Murs et toits', [['Z', 'face au mur : grimper'], ['Shift + Z', 'courir à la verticale'], ['Q / D', 'courir le long du mur'], ['Espace', 'rebondir'], ['C', 'au bord d\'un toit : se suspendre']]],
      ['Suspendu', [['Z / Espace', 'se hisser'], ['Q / D', 'se déplacer'], ['S / C', 'lâcher']]]
    ]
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
    keys: [
      ['On the ground', [['W A S D', 'walk, then trot'], ['Shift', 'gallop'], ['Hold Shift', 'sprint'], ['C', 'slide'], ['Space', 'jump'], ['Hold Space', 'charged jump, higher'], ['S + Space', 'backflip']]],
      ['In the air', [['Space', 'double jump'], ['S + Space', 'backflip'], ['F + direction', 'spin (2 per jump)'], ['Hold C', 'dive to gain speed']]],
      ['Game', [['Mouse', 'look around'], ['R', 'restart the run'], ['Esc', 'pause']]],
      ['Yarn', [['Hold left click', 'swing; let go on the way up'], ['Hold C', 'skim the street mid-swing'], ['Right click', 'yarn tug (every 2 s)'], ['Left click + S', 'slingshot: standing, aim at a wall, back up, let go']]],
      ['Walls and roofs', [['W', 'facing a wall: climb'], ['Shift + W', 'run straight up'], ['A / D', 'run along the wall'], ['Space', 'wall jump'], ['C', 'at a roof edge: hang']]],
      ['Hanging', [['W / Space', 'climb up'], ['A / D', 'shimmy'], ['S / C', 'let go']]]
    ]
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

