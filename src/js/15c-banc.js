// ---------- banc d'essai des mouvements (adresse du jeu + ?banc) ----------
// Une grande dalle quadrillée au-dessus de la ville : le quadrillage montre tout de suite une patte qui glisse.
// Un programme enchaîne les états au sol (arrêt, marche, trot, galop, sprint, pivots, demi-tours) ; on peut ralentir
// le temps et changer d'angle de caméra. Hors programme, on joue normalement sur la dalle.
const BANC = { on: /[?&]banc\b/.test(location.search), run: false, i: 0, t: 0, slow: 1, cam: 0, a0: 0, label: '' };
const BANC_Y = 900, BANC_H = 400;
const BANC_PROG = [ // [nom, durée (s), cap en degrés par rapport au départ, allure]
  ['Arrêt', 2, 0, 'stop'], ['Marche', 4, 0, 'walk'], ['Arrêt', 1.5, 0, 'stop'],
  ['Pivot à gauche, marche', 3, 90, 'walk'], ['Trot', 4, 90, 'trot'], ['Virage en trottant', 3, [90, 0], 'trot'],
  ['Galop', 4, 0, 'gallop'], ['Virage au galop', 3.5, [0, -120], 'gallop'], ['Galop', 1.5, -120, 'gallop'], ['Virage serré au galop', 1.5, -30, 'gallop'], ['Freinage', 2.5, -30, 'stop'],
  ['Demi-tour, marche', 3, 150, 'walk'], ['Sprint', 3, 150, 'sprint'], ['Arrêt', 3, 150, 'stop'],
];
const BANC_CAMS = ['du jeu', 'côté', 'trois-quarts', 'dessus', 'derrière (suit le chat)'];
if (BANC.on) {
  addB(-BANC_H, -BANC_H, BANC_H, BANC_H, BANC_Y - 2, BANC_Y);
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#2a2350'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#8f86d8'; g.lineWidth = 3;
  g.strokeRect(0, 0, 256, 256); g.lineWidth = 1; g.strokeStyle = '#5d55a0';
  for (let k = 64; k < 256; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(BANC_H / 2, BANC_H / 2); // une case = 1 u
  const m = new THREE.Mesh(new THREE.PlaneGeometry(BANC_H * 2, BANC_H * 2), new THREE.MeshBasicMaterial({ map: tex }));
  m.rotation.x = -Math.PI / 2; m.position.y = BANC_Y + .01; scene.add(m);
  const ui = document.createElement('div'); ui.id = 'banc';
  ui.style.cssText = 'position:fixed;left:12px;top:70px;z-index:50;background:#1d1450e0;color:#fff;font:13px sans-serif;padding:8px 10px;border-radius:8px;display:flex;flex-direction:column;gap:5px;min-width:190px';
  ui.innerHTML = '<b>Banc d\'essai</b><span id="bancL">—</span><button id="bancGo">▶ Programme</button>' +
    '<button id="bancSlow">Vitesse : ×1</button><button id="bancCam">Caméra : du jeu</button><button id="bancTp">Revenir sur la dalle</button><button id="bancAnim">Animation : Meshy</button>';
  ui.querySelectorAll('button').forEach(b => b.style.cssText = 'all:unset;cursor:pointer;background:#ff4f8b;color:#fff;font:bold 12px sans-serif;padding:4px 8px;border-radius:5px;text-align:center');
  document.body.appendChild(ui);
  const btn = (id, f) => { const b = ui.querySelector('#' + id); b.onclick = e => { e.stopPropagation(); f(); b.blur(); }; };
  btn('bancGo', () => bancStart(!BANC.run));
  btn('bancSlow', () => { BANC.slow = BANC.slow === 1 ? .5 : BANC.slow === .5 ? .25 : 1; ui.querySelector('#bancSlow').textContent = 'Vitesse : ×' + BANC.slow; });
  btn('bancCam', () => { BANC.cam = (BANC.cam + 1) % BANC_CAMS.length; ui.querySelector('#bancCam').textContent = 'Caméra : ' + BANC_CAMS[BANC.cam]; });
  btn('bancTp', () => bancPlace());
  btn('bancAnim', () => { CLIP.on = !CLIP.on; ui.querySelector('#bancAnim').textContent = 'Animation : ' + (CLIP.on ? 'Meshy' : 'calculée'); });
}
function bancPlace() { p.set(0, BANC_Y + 1, 0); v.set(0, 0, 0); catHead.set(0, 0, -1); catSpd = 0; yaw = 0; webOff?.(false); }
function bancStart(on) {
  BANC.run = on; BANC.i = 0; BANC.t = 0;
  if (on) { bancPlace(); BANC.a0 = Math.atan2(catHead.x, catHead.z); }
  const b = document.getElementById('bancGo'); if (b) b.textContent = on ? '⏸ Arrêter' : '▶ Programme';
  if (!on) { keys.ShiftLeft = false; BANC.label = ''; }
}
// avant chaque pas de physique : le programme donne la direction voulue et l'allure
function bancWish(wish) {
  if (!BANC.run) return wish;
  const s = BANC_PROG[BANC.i]; if (!s) { bancStart(false); return wish; }
  const [name, , deg, gait] = s; BANC.label = (BANC.i + 1) + '/' + BANC_PROG.length + ' · ' + name;
  keys.ShiftLeft = false; // (le programme tient l'allure lui-même : Shift tenu passerait au sprint)
  if (gait === 'gallop' || gait === 'sprint') { sprintT = T; hardSprint = gait === 'sprint'; } else { sprintT = -9; hardSprint = false; }
  moveHoldT = gait === 'trot' ? 2 : gait === 'walk' ? 0 : moveHoldT;
  if (gait === 'stop') return new V3();
  const dg = Array.isArray(deg) ? deg[0] + (deg[1] - deg[0]) * Math.min(1, BANC.t / s[1]) : deg; // [début, fin] : virage progressif
  const a = BANC.a0 + dg * Math.PI / 180; return new V3(Math.sin(a), 0, Math.cos(a));
}
function bancTick(dt) { // une fois par image (temps du jeu)
  if (!BANC.on) return;
  if (!BANC.placed && mode === 'play') { BANC.placed = true; bancPlace(); } // on arrive directement sur la dalle
  if (BANC.run && (BANC.t += dt) > BANC_PROG[BANC.i][1]) { BANC.t = 0; BANC.i++; if (BANC.i >= BANC_PROG.length) bancStart(false); }
  const l = document.getElementById('bancL'); if (l) l.textContent = BANC.label || (BANC.run ? '' : 'jeu libre sur la dalle');
}
function bancCamera() { // après la caméra du jeu : vues fixes autour du chat
  if (!BANC.on || BANC.cam === 0) return;
  const f = catHead, r = new V3(-f.z, 0, f.x), c = p.clone(); c.y -= .3;
  const o = BANC.cam === 1 ? r.clone().multiplyScalar(6) : BANC.cam === 2 ? r.clone().multiplyScalar(4).addScaledVector(f, 4) : BANC.cam === 4 ? f.clone().multiplyScalar(-5) : f.clone().multiplyScalar(-1.5);
  o.y += BANC.cam === 3 ? 9 : BANC.cam === 4 ? 1 : 1.2;
  camera.position.copy(c).add(o); camera.up.set(0, 1, 0); camera.lookAt(c);
}
