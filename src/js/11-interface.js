// ---------- UI helpers ----------
const fx = $('fx');
let lastPop = 0;
function pop(text, x, y, cls) {
  const e = document.createElement('div'); e.className = 'pop ' + (cls || ''); e.textContent = text;
  e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.setProperty('--r', (Math.random() * 16 - 8) + 'deg');
  fx.appendChild(e); setTimeout(() => e.remove(), 800);
}
function popAtHero(text, cls) {
  if (T - lastPop < .25) return; lastPop = T;
  const s = p.clone(); s.y += 2; s.project(camera);
  pop(text, (s.x * .5 + .5) * innerWidth + (Math.random() * 120 - 60), (-s.y * .5 + .5) * innerHeight - 40, cls);
}
let toastT = null;
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1600); }

// menus : accueil (Jouer, Commandes, Options), pause (Reprendre, Recommencer…), fin de course (Rejouer, Continuer…)
// Succès, Skins, Commandes et Options s'ouvrent dans le même panneau, avec un bouton Retour.
let menuSub = null, roam = false; // roam : balade libre après une course terminée (Échap ouvre alors la pause)
function menuButtons(kind) {
  const L = tr(), go = () => { showMenu('play'); lock(); }, fresh = () => { roam = false; resetRun(); go(); };
  const sub = k => () => { menuSub = k; showMenu(mode); };
  if (kind === 'menu') return [[L.play, fresh, 'first'], [str().title, sub('succ')], [skinTxt().title, sub('skins')], [L.controls, sub('keys')], [L.options, sub('opts')]];
  if (kind === 'pause') return [[L.resume, go, 'first'], [L.restart, () => { fresh(); toast(L.newRun); }], [str().title, sub('succ')], [skinTxt().title, sub('skins')], [L.controls, sub('keys')], [L.options, sub('opts')], [L.home, () => showMenu('menu')]];
  if (kind === 'end') return [[L.again, fresh, 'first'], [L.cont, () => { roam = true; go(); toast(L.freeRoam); }], [str().title, sub('succ')], [skinTxt().title, sub('skins')], [L.home, () => showMenu('menu')]];
  return [];
}
function showMenu(kind) {
  if (kind !== mode) menuSub = null;
  mode = kind === 'play' ? 'play' : kind;
  const m = $('menu');
  if (kind === 'play') { m.hidden = true; $('hud').classList.add('on'); $('aim').style.display = 'block'; tutoRender(); return; }
  succSave();
  m.hidden = false; $('aim').style.display = 'none'; tutoRender(); tutoMenu();
  $('hud').classList.toggle('on', kind !== 'menu');
  const L = tr();
  $('mTitle').classList.toggle('hl', kind === 'menu');
  if (kind === 'menu') { $('mTitle').innerHTML = '<svg class="logo" viewBox="0 0 838 220" role="img" aria-label="Nine Lines"><use href="#logo"/></svg>'; $('mSub').textContent = L.sub(RINGS); }
  if (kind === 'pause') { $('mTitle').textContent = L.pause; $('mSub').textContent = L.pauseSub(got, RINGS, fmt(runT)); }
  if (kind === 'end') { $('mTitle').textContent = L.bravo; $('mSub').textContent = L.endSub(RINGS, fmt(runT)); }
  const nav = $('mBtns'); nav.innerHTML = '';
  menuButtons(kind).forEach(([label, fn, cls]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mb' + (cls ? ' ' + cls : ' alt'); b.textContent = label;
    b.addEventListener('click', () => { audioInit(); fn(); }); nav.appendChild(b);
  });
  nav.hidden = $('mSub').hidden = !!menuSub; $('pKeys').hidden = menuSub !== 'keys'; $('pOpts').hidden = menuSub !== 'opts'; $('pSucc').hidden = menuSub !== 'succ'; if (menuSub === 'succ') succMenu(); $('pSkins').hidden = menuSub !== 'skins'; if (menuSub === 'skins') skinMenu(); $('back').hidden = !menuSub;
  $('back').textContent = L.back;
  $('best').textContent = best ? L.best + fmt(best) : '';
  if (!menuSub) nav.firstChild?.focus({ preventScroll: true });
}
$('back').addEventListener('click', () => { menuSub = null; showMenu(mode); });

function resetRun() {
  p.copy(START); v.set(0, 0, 0); sliding = false; cling = false; anchor = null; sling = null; ledge = null; rideLast = null; zipHit = null; started = false; runT = 0; got = 0;
  for (const r of rings) { r.got = false; r.m.visible = true; }
  dayPh = HEURES[settings.heure];
}

// ---------- réglages : sensibilité de la souris, langue ----------
const CAM_BTN = [['camPres', 'pres'], ['camNorm', 'norm'], ['camLoin', 'loin']];
function showCam() { for (const [id, k] of CAM_BTN) $(id).setAttribute('aria-pressed', settings.cam === k); }
for (const [id, k] of CAM_BTN) $(id).addEventListener('click', () => { settings.cam = k; showCam(); saveSettings(); });
showCam();
// heure de départ : appliquée tout de suite, puis à chaque nouvelle course
const HEURE_BTN = [['hAube', 'aube'], ['hJour', 'jour'], ['hSoir', 'soir'], ['hNuit', 'nuit']];
function showHeure() { for (const [id, k] of HEURE_BTN) $(id).setAttribute('aria-pressed', settings.heure === k); }
for (const [id, k] of HEURE_BTN) $(id).addEventListener('click', () => { settings.heure = k; dayPh = HEURES[k]; figeN = 0; showHeure(); saveSettings(); }); // (figeN : en pause, l'image est refaite)
showHeure();
function applyLang() {
  const L = tr();
  document.documentElement.lang = settings.lang;
  const esc = s => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  $('keys').innerHTML = L.keys.map(([t, l]) => `<section><h2>${esc(t)}</h2><dl>${l.map(([k, d]) => `<div><dt>${esc(k)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl></section>`).join('');
  $('gateTxt').textContent = L.gate;
  $('lSens').textContent = L.sens; $('lLang').textContent = L.lang; $('lMusic').textContent = L.music; $('lSfx').textContent = L.sfx;
  $('lCam').textContent = L.cam; CAM_BTN.forEach(([id], i) => { $(id).textContent = L.camV[i]; });
  $('lHeure').textContent = L.heure; HEURE_BTN.forEach(([id], i) => { $(id).textContent = L.heureV[i]; });
  $('langFr').setAttribute('aria-pressed', settings.lang === 'fr'); $('langEn').setAttribute('aria-pressed', settings.lang === 'en');
  if (mode !== 'play') showMenu(mode);
}
function showSens() { $('sens').value = settings.sens; $('sensV').textContent = settings.sens.toFixed(1) + '×'; }
$('sens').addEventListener('input', e => { settings.sens = +e.target.value; showSens(); saveSettings(); });
function showVol() { for (const k of ['music', 'sfx']) { $(k).value = settings[k]; $(k + 'V').textContent = Math.round(settings[k] * 100) + ' %'; } }
for (const k of ['music', 'sfx']) $(k).addEventListener('input', e => {
  settings[k] = +e.target.value; showVol(); saveSettings();
  if (k === 'sfx' && ac) tn(880, .15, .12); // petit bip pour entendre le niveau
});
showVol();
for (const [id, lg] of [['langFr', 'fr'], ['langEn', 'en']])
  $(id).addEventListener('click', () => { settings.lang = lg; saveSettings(); applyLang(); });
showSens();

function lock() { try { const r = canvas.requestPointerLock?.(); r?.catch?.(() => {}); } catch (e) {} }
// écran d'entrée : le premier clic débloque le son (exigence des navigateurs) et lance la musique du menu
function openGate() { const g = $('gate'); if (g.hidden) return; g.hidden = true; audioInit(); showMenu(mode === 'play' ? 'pause' : mode); }
$('gate').addEventListener('click', openGate);
addEventListener('keydown', e => { if (!$('gate').hidden && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); openGate(); } });
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) hadLock = true;
  else if (hadLock && mode === 'play') showMenu('pause');
});

