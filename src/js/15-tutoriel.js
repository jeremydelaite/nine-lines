// ---------- tutoriel : checklist des mouvements, cochés automatiquement une fois réussis ----------
// Les mouvements « ponctuels » (saut, coup de laine…) appellent tutoOk(id) au moment où ils réussissent ;
// les mouvements « tenus » (marcher, se balancer, grimper…) sont repérés dans tutoTick, à chaque image.
const TUTO = [ // seulement les déplacements de base ; le reste est dans le menu Commandes
  { g: 'bases', items: ['courir', 'sprint', 'saut', 'doubleSaut', 'glissade'] },
  { g: 'laine', items: ['balancer', 'lacher', 'zip'] },
  { g: 'murs', items: ['grimper', 'rebond'] },
];
const TUTO_IDS = TUTO.flatMap(s => s.items);
// [nom du mouvement, comment le faire]
const TUTO_TXT = {
  fr: {
    title: 'Tutoriel', done: 'Tutoriel terminé ! Les autres mouvements sont dans Échap, Commandes.', learned: 'APPRIS !',
    opt: 'Tutoriel', on: 'Activé', off: 'Désactivé', restart: 'Recommencer',
    g: { bases: 'Les bases', laine: 'La laine', murs: 'Les murs' },
    it: {
      courir: ['Marcher, puis trotter', 'ZQSD, sans lâcher'], sprint: ['Galoper', 'Shift'],
      saut: ['Sauter', 'Espace'], doubleSaut: ['Double saut', 'Espace en l\'air'], glissade: ['Glisser', 'C en courant'],
      balancer: ['Se balancer', 'clic gauche maintenu'], lacher: ['Lâcher en montant pour bondir', 'relâcher le clic en remontant'],
      zip: ['Coup de laine : une impulsion', 'clic droit en l\'air, ou vers un immeuble'],
      grimper: ['Grimper', 'avancer contre un mur'], rebond: ['Rebondir sur un mur', 'Espace sur un mur'],
    },
  },
  en: {
    title: 'Tutorial', done: 'Tutorial complete! More moves in Esc, Controls.', learned: 'LEARNED!',
    opt: 'Tutorial', on: 'On', off: 'Off', restart: 'Restart',
    g: { bases: 'The basics', laine: 'The yarn', murs: 'Walls' },
    it: {
      courir: ['Walk, then trot', 'hold WASD'], sprint: ['Gallop', 'Shift'],
      saut: ['Jump', 'Space'], doubleSaut: ['Double jump', 'Space in the air'], glissade: ['Slide', 'C while running'],
      balancer: ['Swing', 'hold left click'], lacher: ['Let go on the way up to leap', 'release the click while rising'],
      zip: ['Yarn tug: one impulse', 'right click in the air, or at a building'],
      grimper: ['Climb', 'push into a wall'], rebond: ['Wall jump', 'Space on a wall'],
    },
  },
};
const ttr = () => TUTO_TXT[settings.lang] || TUTO_TXT.fr;
if (settings.tuto === undefined) settings.tuto = true;
let tutoDone = new Set();
try { tutoDone = new Set((JSON.parse(localStorage.getItem('hv-tuto') || '[]')).filter(id => TUTO_IDS.includes(id))); } catch (e) {}
const tutoSave = () => { try { localStorage.setItem('hv-tuto', JSON.stringify([...tutoDone])); } catch (e) {} };
const tutoHeld = {};       // durée pendant laquelle chaque mouvement « tenu » est réalisé sans interruption
let tutoFlash = null, tutoEndT = -9;

function tutoOk(id) {
  if (mode !== 'play' || !settings.tuto || tutoDone.has(id)) return;
  tutoDone.add(id); tutoSave(); tutoFlash = id;
  tn(660, .09, .12, 'triangle'); tn(990, .16, .12, 'triangle', .08); // petit « ding » de validation
  popAtHero(ttr().learned, 'pk');
  if (tutoDone.size === TUTO_IDS.length) { tutoEndT = T; tn(1320, .3, .1, 'triangle', .2); }
  tutoRender();
}
function tutoHold(id, on, need, dt) {
  tutoHeld[id] = on ? (tutoHeld[id] || 0) + dt : 0;
  if (tutoHeld[id] >= need) tutoOk(id);
}
// appelé à chaque image en jeu : mouvements qui se jugent sur la durée
function tutoTick(dt) {
  if (tutoEndT > 0 && T - tutoEndT > 5 && !$('tuto').hidden) tutoRender(); // message de fin affiché 5 s
  if (mode !== 'play' || !settings.tuto || tutoDone.size === TUTO_IDS.length) return;
  const hs = Math.hypot(v.x, v.z);
  tutoHold('courir', grounded && !sliding && hs > 5, .6, dt);
  tutoHold('sprint', grounded && !sliding && sprintActive() && hs > 22, .6, dt);
  tutoHold('balancer', !!anchor && !grounded, 1, dt);
  const onWall = wallN && !grounded && !anchor && !zipHit;
  tutoHold('grimper', onWall && !wallRun && v.y > 10, .5, dt);
}

// panneau à l'écran : la série en cours, ses mouvements cochés ou non, et le prochain à faire mis en avant
function tutoRender() {
  const box = $('tuto');
  const all = tutoDone.size === TUTO_IDS.length;
  const show = settings.tuto && mode === 'play' && (!all || T - tutoEndT < 5);
  box.hidden = !show;
  if (!show) return;
  const L = ttr(), esc = s => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  if (all) { box.innerHTML = `<h2>${esc(L.title)} ${TUTO_IDS.length} / ${TUTO_IDS.length}</h2><p class="tdone">${esc(L.done)}</p>`; return; }
  const sec = TUTO.find(s => s.items.some(id => !tutoDone.has(id)));
  const next = sec.items.find(id => !tutoDone.has(id));
  box.innerHTML = `<h2>${esc(L.title)} <span>${tutoDone.size} / ${TUTO_IDS.length}</span></h2><h3>${esc(L.g[sec.g])}</h3><ul>` +
    sec.items.map(id => {
      const [name, how] = L.it[id], ok = tutoDone.has(id);
      const cls = (ok ? 'ok' : id === next ? 'next' : '') + (id === tutoFlash ? ' flash' : '');
      return `<li class="${cls}"><i>${ok ? '✓' : ''}</i><b>${esc(name)}</b>${!ok ? `<small>${esc(how)}</small>` : ''}</li>`;
    }).join('') + '</ul>';
  tutoFlash = null;
}

// option du menu Échap : activer / désactiver, recommencer
function tutoMenu() {
  const L = ttr();
  $('lTuto').textContent = L.opt; $('tutoOn').textContent = L.on; $('tutoOff').textContent = L.off; $('tutoReset').textContent = L.restart;
  $('tutoOn').setAttribute('aria-pressed', !!settings.tuto); $('tutoOff').setAttribute('aria-pressed', !settings.tuto);
  $('tutoV').textContent = tutoDone.size + ' / ' + TUTO_IDS.length;
}
$('tutoOn').addEventListener('click', () => { settings.tuto = true; saveSettings(); tutoMenu(); });
$('tutoOff').addEventListener('click', () => { settings.tuto = false; saveSettings(); tutoMenu(); });
$('tutoReset').addEventListener('click', () => {
  tutoDone.clear(); tutoSave(); tutoEndT = -9; settings.tuto = true; saveSettings(); tutoMenu();
});
tutoMenu();

