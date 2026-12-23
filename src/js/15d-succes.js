// ---------- succès : une liste d'exploits à débloquer ----------
// succTick regarde l'état du jeu à chaque image ; les autres fichiers ne signalent que les photos et les chiens (succPlus).
// Un nombre après l'identifiant = objectif chiffré : la progression s'affiche dans le menu (le meilleur essai est gardé).
const SUCC = [
  { g: 'course', items: [['anneaux', 10], ['tous', RINGS], ['chrono']] },
  { g: 'voltige', items: [['vol', 1000], ['enchaine', 10], ['plongee', 50]] },
  { g: 'vitesse', items: [['kmh', 185], ['rasemotte']] },
  { g: 'explo', items: [['anneauOr'], ['tour'], ['roue'], ['metro', 10]] },
  { g: 'rencontres', items: [['pigeons', 50], ['terreur', 200], ['chiens', 5], ['photo', 10], ['taxi', 10], ['bus', 20]] },
  { g: 'chat', items: [['tuto', TUTO_IDS.length], ['sieste'], ['toilette']] },
];
const SUCC_CHRONO = 300; // s, pour les 30 anneaux
const SUCC_L = SUCC.flatMap(s => s.items), SUCC_N = Object.fromEntries(SUCC_L);
const SUCC_TXT = {
  fr: {
    title: 'Succès', got: 'Succès débloqué',
    g: { course: 'La course', voltige: 'La voltige', vitesse: 'La vitesse', explo: 'La ville', rencontres: 'Les rencontres', chat: 'La vie de chat' },
    it: {
      anneaux: ['Chasseur d\'anneaux', 'Attraper 10 anneaux dans la même course'], tous: ['La collection complète', `Attraper les ${RINGS} anneaux`],
      chrono: ['Chat pressé', `Attraper les ${RINGS} anneaux en moins de 5 minutes`],
      vol: ['Jamais par terre', 'Parcourir 1000 m sans toucher le sol', ' m'],
      enchaine: ['Fil sans fin', 'Enchaîner 10 balancements sans se poser'],
      plongee: ['Chute rattrapée', 'Tomber de 50 m, puis se rattraper à la laine', ' m'],
      kmh: ['Boulet de canon', 'Atteindre 185 km/h', ' km/h'], rasemotte: ['Moustaches au bitume', 'Frôler la rue à plus de 100 km/h au bout de la laine'],
      anneauOr: ['L\'Anneau d\'Or', 'Passer dans le grand anneau du parc'], tour: ['Le plus haut perchoir', 'Se poser sur le toit de la plus haute tour'],
      roue: ['Au cœur de la roue', 'Se poser au centre de la grande roue'], metro: ['Passager clandestin', 'Voyager 10 s sur le toit du métro', ' s'],
      pigeons: ['Chat parmi les pigeons', 'Faire fuir 50 pigeons'], terreur: ['Terreur des toits', 'Faire fuir 200 pigeons'],
      chiens: ['Nez à truffe', 'S\'approcher de 5 chiens différents'], photo: ['Star du trottoir', 'Se faire prendre 10 fois en photo'],
      taxi: ['Course gratuite', 'Voyager 10 s sur un taxi', ' s'], bus: ['Sans ticket', 'Voyager 20 s sur un bus', ' s'],
      tuto: ['Bien dressé', 'Finir le tutoriel'], sieste: ['Sieste au soleil', 'S\'endormir sur un toit (ne plus bouger un moment)'],
      toilette: ['Propre comme un chat', 'Laisser le chat faire sa toilette'],
    },
  },
  en: {
    title: 'Achievements', got: 'Achievement unlocked',
    g: { course: 'The race', voltige: 'Acrobatics', vitesse: 'Speed', explo: 'The city', rencontres: 'Encounters', chat: 'Cat life' },
    it: {
      anneaux: ['Ring hunter', 'Grab 10 rings in one run'], tous: ['Full collection', `Grab all ${RINGS} rings`],
      chrono: ['Cat in a hurry', `Grab all ${RINGS} rings in under 5 minutes`],
      vol: ['The floor is lava', 'Travel 1000 m without touching the ground', ' m'],
      enchaine: ['Endless thread', 'Chain 10 swings without landing'],
      plongee: ['Saved by a thread', 'Fall 50 m, then catch yourself with the yarn', ' m'],
      kmh: ['Cannonball', 'Reach 185 km/h', ' km/h'], rasemotte: ['Whiskers on the asphalt', 'Skim the street at over 100 km/h on the yarn'],
      anneauOr: ['The Golden Ring', 'Go through the big ring in the park'], tour: ['Highest perch', 'Land on the roof of the tallest tower'],
      roue: ['Heart of the wheel', 'Land on the hub of the Ferris wheel'], metro: ['Stowaway', 'Ride on the metro roof for 10 s', ' s'],
      pigeons: ['Cat among the pigeons', 'Scare off 50 pigeons'], terreur: ['Rooftop terror', 'Scare off 200 pigeons'],
      chiens: ['Nose to nose', 'Walk up to 5 different dogs'], photo: ['Sidewalk star', 'Have your picture taken 10 times'],
      taxi: ['Free ride', 'Ride on a taxi for 10 s', ' s'], bus: ['No ticket', 'Ride on a bus for 20 s', ' s'],
      tuto: ['Well trained', 'Finish the tutorial'], sieste: ['Rooftop nap', 'Fall asleep on a roof (stay still for a while)'],
      toilette: ['Squeaky clean', 'Let the cat groom itself'],
    },
  },
};
const str = () => SUCC_TXT[settings.lang] || SUCC_TXT.fr;
const succ = { ok: new Set(), max: {} }; // débloqués ; meilleur essai de chaque objectif chiffré
try {
  const d = JSON.parse(localStorage.getItem('hv-succes') || '{}');
  succ.ok = new Set((d.ok || []).filter(id => SUCC_L.some(([k]) => k === id)));
  for (const k in d.max || {}) if (SUCC_N[k] && isFinite(+d.max[k])) succ.max[k] = +d.max[k];
} catch (e) {}
const succSave = () => { try { localStorage.setItem('hv-succes', JSON.stringify({ ok: [...succ.ok], max: succ.max })); } catch (e) {} };

function succOk(id) {
  if (succ.ok.has(id)) return;
  succ.ok.add(id); succSave(); succFile.push(id); succAffiche();
}
function succVal(id, x) { // objectif chiffré : x = valeur de l'essai en cours
  if (succ.ok.has(id)) return;
  if (x > (succ.max[id] || 0)) succ.max[id] = x; // (écrit sur le disque au prochain succès, en pause ou en quittant)
  if (x >= SUCC_N[id]) succOk(id);
}
function succPlus(id, n) { if (!BANC.on && mode === 'play') succVal(id, (succ.max[id] || 0) + n); } // objectif cumulé, d'une partie à l'autre
addEventListener('pagehide', succSave);

// repères de la ville
const M = KMH / 3.6; // unités du jeu → mètres affichés
const TOUR = B.filter(b => !b.vel && !b.noCol && !b.site && b.max.y < 800 && b.max.x - b.min.x > 6 && b.max.z - b.min.z > 6).reduce((a, b) => b.max.y > a.max.y ? b : a);
const SQ = { vol: 0, bal: 0, haut: 0, metro: 0, taxi: 0, bus: 0, anc: null, p: p.clone(), or: 0 };
const sqN = new V3();

function succTick(dt) {
  if (BANC.on || (mode !== 'play' && mode !== 'end')) return;
  succVal('anneaux', got); succVal('tous', got); succVal('tuto', tutoDone.size);
  if (got === RINGS && runT < SUCC_CHRONO) succOk('chrono');
  if (mode !== 'play') return;
  const hs = Math.hypot(v.x, v.z), pas = Math.hypot(p.x - SQ.p.x, p.z - SQ.p.z), saut = p.distanceTo(SQ.p) > 12; // saut : replacé (R, plouf…)
  // en l'air : distance (les murs ne comptent pas, mais ne coupent pas le vol), balancements, chute
  if (grounded || ledge || saut) { SQ.vol = SQ.bal = 0; SQ.haut = p.y; }
  else if (!wallN) { SQ.vol += pas; succVal('vol', Math.floor(SQ.vol * M)); }
  if (wallN) SQ.haut = p.y;
  if (anchor && anchor !== SQ.anc) { // nouveau fil
    if (!SQ.anc) { succVal('enchaine', ++SQ.bal); if (!grounded && v.y < 0) succVal('plongee', Math.floor((SQ.haut - p.y) * M)); }
  }
  SQ.haut = anchor ? p.y : Math.max(SQ.haut, p.y);
  SQ.anc = anchor;
  // vitesse
  succVal('kmh', Math.round(v.length() * KMH));
  if (anchor && !grounded && p.y < 3.2 && hs * KMH > 100) succOk('rasemotte');
  // lieux
  sqN.set(0, 0, 1).applyQuaternion(statue.quaternion);
  const or = (p.x - statue.position.x) * sqN.x + (p.z - statue.position.z) * sqN.z;
  if (!saut && or * SQ.or < 0 && Math.abs(or) < 6 && p.distanceTo(statue.position) < 7.5) succOk('anneauOr');
  SQ.or = or;
  if (grounded) {
    const y = p.y - R, sur = b => p.x > b.min.x - 1 && p.x < b.max.x + 1 && p.z > b.min.z - 1 && p.z < b.max.z + 1;
    if (y > TOUR.max.y - 1 && sur(TOUR)) succOk('tour');
    if (y > wheel.position.y && Math.hypot(p.x - wheel.position.x, p.z - wheel.position.z) < 5) succOk('roue');
    if (mimic && mimic.k === 'dort' && mimic.t > 2 && y > 8) succOk('sieste');
    if (mimic && (mimic.k === 'groom' || mimic.k === 'lick') && mimic.t > 2) succOk('toilette');
  }
  SQ.metro = grounded && trainCars.some(c => c.b === groundMover) ? SQ.metro + (train.sp > 1 ? dt : 0) : 0;
  succVal('metro', Math.floor(SQ.metro));
  const auto = grounded && groundMover && groundMover.car; // sur le capot ou sur le toit ; les arrêts ne comptent pas, mais ne coupent pas le voyage
  for (const k of ['taxi', 'bus']) { SQ[k] = auto && auto.kind === k ? SQ[k] + (Math.hypot(groundMover.vel.x, groundMover.vel.z) > 1 ? dt : 0) : 0; succVal(k, Math.floor(SQ[k])); }
  for (const fl of flocks) { const vole = fl.st === 'fly'; if (vole && !fl.compte) { succPlus('pigeons', fl.home.length); succPlus('terreur', fl.home.length); } fl.compte = vole; }
  SQ.p.copy(p);
}

// ---------- affichage : carton « Succès débloqué » (l'un après l'autre), page du menu ----------
const succFile = []; let succVu = false;
const sesc = s => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
function succAffiche() {
  if (succVu || !succFile.length) return;
  succVu = true;
  const L = str(), id = succFile.shift(), [nom, quoi] = L.it[id], e = $('succ'), robes = SKINS.filter(k => k.s === id || k.tout && skinOuvert(k) && !succFile.length), robe = robes[robes.length - 1]; // (le skin secret s'annonce avec le tout dernier succès)
  e.innerHTML = `<i>★</i><div><small>${sesc(L.got)}</small><b>${sesc(nom)}</b><span>${sesc(quoi)}</span>${robe ? `<em>${sesc(skinTxt().neuf)} : ${robes.map(k => sesc(skinTxt().it[k.id])).join(', ')}</em>` : ''}</div>${robe ? skinTete(robe) : ''}`;
  e.classList.add('on');
  if (ac) { tn(784, .12, .11, 'triangle'); tn(988, .12, .11, 'triangle', .1); tn(1175, .14, .11, 'triangle', .2); tn(1568, .4, .1, 'triangle', .3); }
  setTimeout(() => { e.classList.remove('on'); setTimeout(() => { succVu = false; succAffiche(); }, 350); }, 4000);
}
function succMenu() {
  const L = str();
  $('pSucc').innerHTML = `<h2>${sesc(L.title)} <span>${succ.ok.size} / ${SUCC_L.length}</span></h2>` + SUCC.map(s => `<h3>${sesc(L.g[s.g])}</h3><ul>` + s.items.map(([id, n]) => {
    const [nom, quoi, u] = L.it[id], ok = succ.ok.has(id), m = Math.min(n || 0, succ.max[id] || 0);
    return `<li class="${ok ? 'ok' : ''}"><i aria-hidden="true">${ok ? '★' : ''}</i><div><b>${sesc(nom)}</b><small>${sesc(quoi)}</small>` +
      (n && !ok ? `<div class="jauge"><u style="width:${m / n * 100}%"></u></div>` : '') + '</div>' + (n && !ok ? `<em>${m} / ${n}${u || ''}</em>` : '') + '</li>';
  }).join('') + '</ul>').join('');
}
