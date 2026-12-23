// ---------- state ----------
const START = new V3(P / 2, 1, P / 2 + 10);
const p = START.clone(), v = new V3();
let ropeRV = 0; // vitesse de rétraction de la corde : monte en douceur après l'accroche (pas d'à-coup)
let yaw = Math.PI * .25, pitch = .22, grounded = false, wallN = null, anchor = null, ropeL = 0, ropeT = 0, zipHit = null;
let mode = 'menu', started = false, runT = 0, got = 0, best = null, T = 0, hadLock = false;
let flipDir = 1, flipLen = .55, backWalk = false, backAir = false; // salto avant (1) ou arrière (-1) ; marche arrière face à la caméra
let airJumps = 1, flipT = 0, edgeT = -9, spins = 2, spinT = 0, spinKind = 'front', spinDiag = 0, spinFace = null;
const SPIN_T = .55;
// course au sol : 26 u/s, 44 u/s en sprint. Le héros mesure 2,4 unités (≈ 1,80 m), donc 1 unité ≈ 0,75 m :
// la vitesse affichée est v × 0,75 × 3,6 = v × 2,7 km/h (avant, le compteur comptait 1 unité = 1 m et gonflait les chiffres)
const RUN_SPEED = 26, RUN_SPRINT = 44, KMH = 2.7;
let slideStartT = -9, impactT = -9, swingWallT = -9, swingWallN = null;
// réception en glissade (C maintenu, ou appuyé juste avant de toucher) : on amortit, donc pas de voile rouge
let slideBufT = -9, wasGrounded = false, wallUpRun = false, sprintT = -9;
const SPRINT_HOLD = 3;
const sprintActive = () => T - sprintT < SPRINT_HOLD; // galop (Shift), gardé 3 s après l'appui
// allures au sol : marche (ZQSD, 3), trot (ZQSD tenu 1,5 s, 7), galop (Shift, 26), sprint (Shift tenu 1,5 s ou double appui, 44)
// (le chat fait 1,2 u de long et a des pattes de 0,6 u : une marche naturelle avance d'environ une à deux longueurs par seconde)
const WALK_SPEED = 2, TROT_SPEED = 7;
let shiftHoldT = 0, shiftTapT = -9, shiftPrev = false, hardSprint = false;
// cap du chat au sol : il va toujours là où il regarde. Les touches donnent un cap voulu, le corps tourne vers lui
// à une vitesse limitée par l'allure (pivot sur place à l'arrêt, virage serré en marchant, grand arc au galop)
const catHead = new V3(0, 0, -1); let catSpd = 0, catTurnW = 0, catTurnWant = 0, catStop = false; // catStop : il veut s'arrêter (ou faire demi-tour)
const angWrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let sliding = false, slideSndT = 0, wallRunT = -9, wallRunN = null, wallJumpT = -9;
// accroche : contre un mur, sans toucher aux touches, on s'arrête et on reste collé (sortir : avancer = grimper,
// gauche/droite = courir, Espace = rebond, reculer ou C = se laisser tomber)
let cling = false, clingDropT = -9;
let wallRun = 0, wallB = null; // sens de la course le long du mur (-1, 0, 1), immeuble touché
try { best = parseFloat(localStorage.getItem('hv-best')) || null; } catch (e) {}
const keys = {};
const R = 1;

const fwdH = () => new V3(-Math.sin(yaw), 0, -Math.cos(yaw));
const rightH = () => new V3(Math.cos(yaw), 0, -Math.sin(yaw));
const fmt = s => { const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); };

// ray vs boxes
const AX = ['x', 'y', 'z'];
// immeubles proches seulement (la ville est grande) ; pad = marge autour des murs
const nearB = (c, r) => B.filter(b => b.max.x > c.x - r && b.min.x < c.x + r && b.max.z > c.z - r && b.min.z < c.z + r);
function raycast(o, d, max, list = B, pad = 0) {
  let best = null;
  for (const b of list) {
    let t0 = 0, t1 = max, na = -1, ns = 0, ok = true;
    for (let a = 0; a < 3 && ok; a++) {
      const k = AX[a], oa = o[k], da = d[k], mn = b.min[k] - pad, mx = b.max[k] + pad;
      if (Math.abs(da) < 1e-8) { if (oa < mn || oa > mx) ok = false; }
      else {
        let ta = (mn - oa) / da, tb = (mx - oa) / da, s = -1;
        if (ta > tb) { const x = ta; ta = tb; tb = x; s = 1; }
        if (ta > t0) { t0 = ta; na = a; ns = s; }
        if (tb < t1) t1 = tb;
        if (t0 > t1) ok = false;
      }
    }
    if (ok && na >= 0 && (!best || t0 < best.t)) {
      const n = new V3(); n[AX[na]] = ns;
      best = { t: t0, point: o.clone().addScaledVector(d, t0), n, b };
    }
  }
  return best;
}

// façade verticale à moins de `m` mètres du héros (au-delà du simple contact) : sa normale, sinon null
const nwQ = new V3();
function nearWall(m) {
  for (const b of B) {
    if (p.x < b.min.x - 3 || p.x > b.max.x + 3 || p.z < b.min.z - 3 || p.z > b.max.z + 3 || p.y > b.max.y + 1 || p.y < b.min.y - 1) continue;
    nwQ.copy(p).clamp(b.min, b.max); const dx = p.x - nwQ.x, dz = p.z - nwQ.z, L = Math.hypot(dx, dz);
    if (L < R + m && L > .01 && Math.abs(p.y - nwQ.y) < .5 && b.max.y - b.min.y > 6) {
      return Math.abs(dx) > Math.abs(dz) ? new V3(Math.sign(dx), 0, 0) : new V3(0, 0, Math.sign(dz));
    }
  }
  return null;
}
const ZV = new V3();
let vaultN = null, vaultB = null;
let rollT = -9, rollBig = false; // roulade de réception
let moveHoldT = 0, lastGroundT = -9, bumpB = null, bumpN = null, vaultT = -9; // déplacements fins à basse vitesse
let groundMover = null, rideLast = null, anchorB = null; const anchorOff = new V3();
// formes courbes tangibles (coque du dirigeable, ballons) : des ellipsoïdes qui suivent l'objet, rotation comprise
// { on, m: matrice monde, inv: inverse, r: rayons (V3), vel } — remplies par 13e-ville-reagit.js
const ELL = [], eL = new V3(), eN = new V3();
function collideEll() {
  for (const e of ELL) {
    if (!e.on) continue;
    eL.copy(p).applyMatrix4(e.inv);
    const A = e.r.x + R, Bq = e.r.y + R, C = e.r.z + R;
    const k = Math.hypot(eL.x / A, eL.y / Bq, eL.z / C);
    if (k >= 1.05 || k < 1e-4) continue;
    eN.set(eL.x / (A * A), eL.y / (Bq * Bq), eL.z / (C * C)).transformDirection(e.m); // normale de la surface, en monde
    // sur le dessus, on reste collé à la coque courbe (sinon le contact sautait une image sur deux et on glissait)
    if (k >= 1 && !(eN.y > .55 && v.dot(eN) < 3 && !anchor)) continue;
    eL.multiplyScalar(1 / k); p.copy(eL).applyMatrix4(e.m); // ramené sur la surface
    const vn = v.dot(eN);
    if (eN.y > .55) {
      if (v.y < -28) { sfx.land(true); popAtHero('BAM!', 'pk'); landFx(-v.y, true); } else if (v.y < -12 && !grounded) { sfx.land(); landFx(-v.y, false); }
      grounded = true; groundMover = e;
    }
    if (vn < 0) v.addScaledVector(eN, -vn);
  }
}
// tombé à l'eau : gerbe, PLOUF, et on remonte sur le quai le plus proche
const SEA_LIM = ISL + 116;
let ploufT = -9;
function plouf() {
  const x = p.x, z = p.z;
  if (T - ploufT > .5) { ploufT = T; popAtHero('PLOUF!', 'pk'); sfx.land(true); splashFx(x, z); }
  anchor = null; sling = null; zipHit = null; ledge = null; rideLast = null;
  const q = ISL - 5;
  p.set(Math.max(-q, Math.min(q, x)), 1.2, Math.max(-q, Math.min(q, z))); v.set(0, 0, 0);
}
// réception de chat : souple, sur les quatre pattes, une petite secousse, de la poussière ; de très haut, il frime
function catLand(vy) {
  sfx.land(vy > 45); landFx(vy, true); shake(Math.min(.35, vy / 200));
  if (vy > 60) popAtHero(tr().onFeet, 'cy'); else popAtHero(Math.random() < .5 ? 'TAP!' : 'POUF!', 'pk');
}
function landFloor() {
  if (v.y < 0) { if (v.y < -28) catLand(-v.y); /* un chat retombe toujours sur ses pattes : jamais de choc */ else if (v.y < -12 && !grounded) { sfx.land(); landFx(-v.y, false); } v.y = 0; }
  grounded = true;
}
// trottoirs et escaliers : un sol en hauteur. La bordure et les marches se montent sans sauter (on suit le sol
// tant qu'on y marche), le flanc d'un escalier arrête comme un mur. floorEase adoucit la marche à l'image.
let floorT = -9, floorEase = 0;
function rampH(r, x, z) { const u = r.ax === 'x' ? x : z, k = Math.min(1, Math.max(0, (u - r.uLo) / (r.uHi - r.uLo))); return r.hLo + (r.hHi - r.hLo) * k; }
function floorStep() {
  const feet = p.y - R; let h = -1;
  if (feet < CURB + .7) for (const b of WALKS) if (p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z) { h = CURB; break; }
  if (feet < 1.6) h = placeH(p.x, p.z) || h; // les marches de Miaou Square
  for (const r of RAMPS) {
    if (p.x < r.x0 - .7 || p.x > r.x1 + .7 || p.z < r.z0 - .7 || p.z > r.z1 + .7) continue;
    const rh = rampH(r, p.x, p.z), inside = p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1;
    if (feet > rh - 1.1) { if (inside) h = Math.max(h, rh); }
    else if (feet > rh - 2.8) { // contre le flanc (ou le dessous) de l'escalier : on est repoussé sur le côté
      const lat = r.ax === 'x' ? 'z' : 'x', a0 = lat === 'x' ? r.x0 : r.z0, a1 = lat === 'x' ? r.x1 : r.z1;
      if (p[lat] - a0 < a1 - p[lat]) { p[lat] = Math.min(p[lat], a0 - .7); if (v[lat] > 0) v[lat] = 0; } else { p[lat] = Math.max(p[lat], a1 + .7); if (v[lat] < 0) v[lat] = 0; }
    }
  }
  if (h < 0) return;
  const stick = T - Math.max(floorT, lastGroundT) < .12 && v.y < 2 && feet < h + .65; // on descend les marches en restant collé
  if (feet < h + .02 || stick) {
    const dh = h - feet; if (dh > .15 && dh < .8 && T - lastGroundT < .2) floorEase = Math.min(.35, floorEase + dh);
    p.y = h + R; if (stick && v.y > 0) v.y = 0; landFloor(); floorT = T;
  }
}
// bords des toits : le chat est plus étroit que sa sphère de collision, qui le portait jusqu'à 70 cm dans le vide.
// Il s'arrête trop près du vide : il est ramené sur le toit. Il avance vers le vide : il tombe dès que son corps a passé l'arête.
const BORD = { marge: .22, retour: 3.5 }; // dépassement toléré en marchant (m) ; vitesse de retour (m/s)
let bordB = null, bordT = -9, dessusB = null, rattB = null, rattT = -9; // toit qu'on vient de quitter ; toit sous les pattes
const bordH = b => Math.hypot(Math.max(b.min.x - p.x, 0, p.x - b.max.x), Math.max(b.min.z - p.z, 0, p.z - b.max.z));
function auBord(b, dt, vx, vz) { // vx, vz : vitesse avant le contact (l'arête, ronde, pousse toujours un peu dehors)
  if (b.vel || b.cable || b.guard || anchor || ledge || fvault) return;
  const h = bordH(b); if (h < .01) return;
  if (raycast(p, DOWN_B, 1.7, nearB(p, 2).filter(o => o !== b && !o.noCol))) return; // il y a un sol juste à côté ou dessous
  if (p.y - R < 1) return; // (la rue)
  const ox = p.x - Math.min(b.max.x, Math.max(b.min.x, p.x)), oz = p.z - Math.min(b.max.z, Math.max(b.min.z, p.z)), out = (vx * ox + vz * oz) / h;
  if (out > .8) { if (h > BORD.marge) { bordB = b; bordT = T; grounded = false; } return; }
  const k = Math.min(1, BORD.retour * dt / h); p.x -= ox * k; p.z -= oz * k; p.y = b.max.y + R; v.set(vx, 0, vz); rattB = b; rattT = T; // rattrapé
}
const DOWN_B = new V3(0, -1, 0);
// départ de la grimpe depuis le sol : hauteur minimale du mur (en dessous, il l'enjambe), à quel point il faut lui faire face, délais (s)
const MUR_SOL = { haut: 3, face: .6, galop: .03, marche: .25 }; let murT = 0;
// contre un grand mur, au sol, le chat prend sa vraie forme (étroit sur les côtés, long devant et derrière) : il longe les façades de près.
// En l'air ou sur la façade, il retrouve peu à peu sa sphère. k : 1 = sa forme, 0 = la sphère ; cote : demi-largeur ; vite : retour (par s)
const CORPS = { k: 0, cote: .32, vite: 6, n: new V3(), serre: false };
const corpsR = n => { const c = Math.abs(catHead.x * n.x + catHead.z * n.z); return R + (CORPS.cote + (R - CORPS.cote) * c - R) * CORPS.k; };
function collide(dt = 1 / 180) {
  CORPS.k = grounded && !sliding && !anchor ? Math.min(1, CORPS.k + dt * 4) : Math.min(1, Math.max(0, CORPS.k + (CORPS.serre ? 1 : -1) * dt * CORPS.vite)); CORPS.serre = false; CORPS.n.set(0, 0, 0); // (serre : coincé entre deux murs, il reste mince)
  grounded = false; wallN = null; groundMover = null; bumpB = null;
  // au-delà du quai, c'est la mer : on tient sur les ponts et les bateaux, sinon on tombe à l'eau
  const atBridge = BRIDGES.some(([u, w, o]) => Math.abs(p.dot(w) - o) < 22 && p.dot(u) > 0), sea = Math.max(Math.abs(p.x), Math.abs(p.z)) > ISL - .3;
  if (sea) { if (p.y < -2.6) plouf(); }
  else if (p.y < R) { p.y = R; landFloor(); }
  floorStep(); const plat = grounded; let bord = null, plein = plat; dessusB = null; const vx0 = v.x, vz0 = v.z;
  const q = new V3(), d = new V3();
  for (const b of B) {
    if (b.noCol || b.walk) continue;
    if (p.x < b.min.x - 2 || p.x > b.max.x + 2 || p.z < b.min.z - 2 || p.z > b.max.z + 2 || p.y > b.max.y + 2 || p.y < b.min.y - 2) continue;
    if (b === rattB && T - rattT < .1 && Math.abs(p.y - R - b.max.y) < .3 && v.y < 3 && bordH(b) < 1) { // en train d'être ramené : il reste posé
      p.y = b.max.y + R; if (v.y < 0) v.y = 0; grounded = true; dessusB = b; if (bordH(b) < .01) plein = true; else bord = b; continue; }
    if (b === bordB && T - bordT < .6) { // il quitte ce toit : le flanc du chat glisse le long de l'arête
      const en = b.max.y - (p.y - R), h = bordH(b);
      if (en > -.15 && en < 1 && h > .01) { const u = Math.max(0, en), req = BORD.marge + (R - BORD.marge) * u * u * (3 - 2 * u);
        if (h < req) { q.copy(p).clamp(b.min, b.max); const nx = (p.x - q.x) / h, nz = (p.z - q.z) / h, vo = v.x * nx + v.z * nz; p.x = q.x + nx * req; p.z = q.z + nz * req; if (vo < 0) { v.x -= nx * vo; v.z -= nz * vo; } }
        continue; }
    }
    q.copy(p).clamp(b.min, b.max); d.subVectors(p, q); const L = d.length();
    if (L >= R) continue;
    let n;
    if (L > 1e-5) { n = d.multiplyScalar(1 / L).clone();
      const req = CORPS.k > 0 && Math.abs(n.y) < .05 && !b.vel && !b.guard && !b.cable && b.max.y > p.y + 2 ? corpsR(n) : R; if (L >= req) continue;
      if (req < R) { if (CORPS.n.dot(n) < -.5) CORPS.serre = true; CORPS.n.copy(n); }
      p.copy(q).addScaledVector(n, req); }
    else {
      const opts = [[p.x - b.min.x, 'x', -1], [b.max.x - p.x, 'x', 1], [b.max.y - p.y, 'y', 1], [p.z - b.min.z, 'z', -1], [b.max.z - p.z, 'z', 1]];
      opts.sort((a, c) => a[0] - c[0]); const [, k, s] = opts[0];
      n = new V3(); n[k] = s; p[k] = (s > 0 ? b.max[k] : b.min[k]) + s * R;
    }
    const vn = v.dot(n);
    if (b.hit) b.hit(-vn, n); // voiture, passant… : ils réagissent au choc
    if (Math.abs(n.y) < .35) { bumpB = b; bumpN = n; } // obstacle de côté (pour l'enjambée automatique)
    // choc à grande vitesse : contre un mur ou en tombant de très haut sur un toit
    if (!zipHit && T - impactT > .4 && (Math.abs(n.y) < .35 && vn < -50)) { // (sur un toit, plus de choc : il se reçoit)
      impactT = T; impactFx((-vn - 45) / 40 + .45);
      if (n.y < .7) { sfx.land(true); popAtHero('PAF!', 'pk'); }
    }
    if (n.y > .7) { if (v.y < -28) catLand(-v.y); else if (v.y < -12 && !grounded) { sfx.land(); landFx(-v.y, false); } grounded = true; if (b.vel) groundMover = b; dessusB = b; if (n.y > .985 && bordH(b) < .01) plein = true; else bord = b; }
    // un vrai mur seulement (pas une arête d'angle, sinon on « tournait » autour de l'immeuble)
    else if (!b.vel && Math.abs(n.y) < .35 && Math.max(Math.abs(n.x), Math.abs(n.z)) > .95) { wallN = n; wallB = b; } // pas de course murale sur un objet qui bouge
    if (b.guard && n.y > .35) { if (v.y < 0) v.y = 0; } // arête du palier : on y monte sans être lancé en l'air
    else if (vn < 0) v.addScaledVector(n, -vn);
  }
  if (bord && !plein) auBord(bord, dt, vx0, vz0);
  collideEll();
  let edge = false;
  const lim = atBridge ? ISL + BR_END + 1 : SEA_LIM; // sur un pont : jusqu'à sa barrière ; ailleurs jusqu'aux bateaux
  for (const k of ['x', 'z']) if (Math.abs(p[k]) > lim) { p[k] = Math.sign(p[k]) * lim; v[k] = 0; edge = true; }
  if (edge && mode === 'play' && T - edgeT > 3) {
    edgeT = T;
    const onBridge = BRIDGES.some(([u, w, o]) => Math.abs(p.dot(w) - o) < 16 && p.dot(u) > 0);
    toast(onBridge ? tr().edgeBridge : tr().edge);
  }
  if (grounded || wallN || anchor) { airJumps = 1; spins = 2; }
}

// ---- choix du point d'accroche : il dépend de la situation ----
// « agile » (0 → 1) : lent et tout près d'une façade. On ajoute alors des points bas et proches, un cône de visée
// plus large : de quoi grimper ou se rattraper. « lancé » (0 → 1) : rapide et/ou très haut. La visée libre ne garde
// alors que les points assez proches ; au-delà, seuls restent les points principaux de la recherche automatique.
let anchorCtx = { agile: 0, fast: 0 };
function updateAnchorCtx() {
  const s = v.length();
  let dmin = 99;
  for (const b of nearB(p, 30)) {
    if (b.max.y < p.y - 2 || b.max.y - b.min.y < 6) continue;
    const dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x), dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z);
    dmin = Math.min(dmin, Math.hypot(dx, dz));
  }
  const slow = Math.min(1, Math.max(0, (40 - s) / 25)), close = Math.min(1, Math.max(0, (30 - dmin) / 20));
  anchorCtx.agile = slow * close;
  anchorCtx.fast = Math.min(1, Math.max(Math.max(0, (s - 35) / 45), Math.max(0, (p.y - 60) / 120)));
  return anchorCtx;
}
const AIM_OFF = [[0, 0], [.035, 0], [-.035, 0], [0, .035], [0, -.035], [.07, 0], [-.07, 0], [0, .07], [.05, .05], [-.05, .05]];
const AIM_WIDE = [[.11, 0], [-.11, 0], [0, .11], [.09, .09], [-.09, .09], [.15, 0], [-.15, 0], [0, .15], [.12, -.06], [-.12, -.06]];
// direction « instinctive » pour la laine : là où on va (élan) infléchi par les touches (Q/D tournent, Z pousse
// devant), un peu par la caméra. À l'arrêt ou lentement, c'est la caméra et les touches qui décident.
// envie de tourner : 0 → on suit la rue, 1 → on regarde franchement une autre rue (≥ ~55° de la course)
function turnIntent() {
  const hs = Math.hypot(v.x, v.z); if (hs < 8) return 0;
  const c = fwdH(), dot = (c.x * v.x + c.z * v.z) / hs;
  return Math.max(0, Math.min(1, (.87 - dot) / .3));
}
function travelDir() {
  const ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const iz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const wish = fwdH().multiplyScalar(iz).addScaledVector(rightH(), ix), cam = fwdH();
  const hs = Math.hypot(v.x, v.z), d = new V3();
  if (wish.lengthSq() > 0) wish.normalize();
  if (hs > 10) {
    d.set(v.x / hs, 0, v.z / hs);
    if (wish.lengthSq() > 0 && wish.dot(d) > -.6) d.addScaledVector(wish, .8); // on tourne vers la touche pressée
    d.addScaledVector(cam, .45 + 1.6 * turnIntent()); // le regard tire l'accroche de son côté ; on regarde une autre rue : il l'emporte
  } else if (wish.lengthSq() > 0) d.copy(wish).addScaledVector(cam, .3);
  else d.copy(cam);
  if (d.lengthSq() < 1e-4) d.copy(cam);
  return d.normalize();
}
function aimAnchor() {
  const { agile, fast } = anchorCtx;
  // la visée à la caméra ne prime que si on va à peu près là où on regarde (ou qu'on est presque arrêté)
  // on peut viser franchement de côté pour tourner (jusqu'à ~100° de la direction prise) ; derrière soi, non
  const hsA = Math.hypot(v.x, v.z); if (hsA > 12 && fwdH().dot(new V3(v.x / hsA, 0, v.z / hsA)) < -.2) return null;
  const minAbove = 12 - 8 * agile, minDist = 10 - 5 * agile, maxDist = 55; // visée : seulement les immeubles proches (avant 195 m : le fil partait vers la rue d'après)
  const d = new V3(), r = new V3(), u = new V3(); camera.getWorldDirection(d);
  r.crossVectors(d, Y).normalize(); u.crossVectors(r, d);
  const offs = agile > .4 ? AIM_OFF.concat(AIM_WIDE) : AIM_OFF;
  for (const [ox, oy] of offs) {
    const dd = d.clone().addScaledVector(r, ox).addScaledVector(u, oy).normalize();
    const h = raycast(camera.position, dd, 240);
    if (!h || h.b.walk) continue;
    // on vise une façade trop bas pour s'y balancer : la laine remonte sur CETTE façade jusqu'à une bonne hauteur
    let pt = h.point;
    if (pt.y < p.y + minAbove || pt.y < 11) {
      if (Math.abs(h.n.y) > .5 || h.b.max.y < Math.max(p.y + minAbove, 11) + 1) continue;
      pt = pt.clone(); pt.y = Math.min(h.b.max.y - .6, Math.max(p.y + minAbove + 8, 14));
    }
    const to = pt.clone().sub(p), dist = to.length();
    if (dist < minDist || dist > maxDist) continue;
    const vis = raycast(p, to.multiplyScalar(1 / dist), dist + 1); // rien entre la main et le point
    if (!vis || vis.point.distanceTo(pt) > 2.5) continue;
    vis.aimed = true; return vis;
  }
  return null;
}
function findAnchor() {
  const { agile, fast } = updateAnchorCtx();
  // au ras du sol (rue) : on vise les façades proches, à côté de nous, pas les tours loin devant
  // (une laine trop longue partait trop bas et le balancement raclait le sol)
  const low = p.y < 9;
  const f = travelDir(), r = new V3(-f.z, 0, f.x); // devant = la direction prise
  let bestH = null, bs = -1e9;
  const L = nearB(p, 220).filter(b => !b.walk);
  // un point sur le côté doit être bien devant : sinon l'arc part en travers et colle le chat contre la façade
  // (écart latéral petit devant la longueur du fil = l'arc longe la rue)
  const lane = (pt, d3) => { if (low) return 0; const dx = pt.x - p.x, dz = pt.z - p.z, fd = dx * f.x + dz * f.z, ld = Math.abs(dx * r.x + dz * r.z);
    return (Math.max(0, 22 - fd) * 1.3 + Math.max(0, ld - .4 * d3) * .9) * (1 - .8 * turnIntent()); }; // en virage, le coin de rue est le bon point
  // visée à la caméra : prioritaire, si le point est proche et ne colle pas le chat au mur
  const aimed = aimAnchor(); if (aimed && aimed.t < (low ? 40 : 55) && (turnIntent() > .5 || lane(aimed.point, aimed.t) < 8)) return aimed; // on vise une autre rue : on y va
  // beaucoup de directions testées, et on préfère un point à mi-hauteur (~30 m au-dessus, ~45 m de distance)
  // plutôt que le sommet : la laine s'accroche n'importe où sur la façade, ce qui rend le balancement maniable
  // déjà haut : on vise plus bas et plus près, pour rester entre les immeubles au lieu de monter au ciel
  const hiK = Math.min(1, Math.max(0, (p.y - 30) / 50));
  const wantH = low ? 22 : 24 - 12 * agile - 8 * hiK, wantD = low ? 24 : 30 - 12 * agile; // près d'un mur et lent : on préfère un point bas et proche
  // les immeubles qui bordent la rue (sur les côtés, ~45° devant) sont les bons ; au-delà de 40 m, fortement pénalisé
  const sideK = low ? 1.2 : 1.2, farK = low ? 1.2 : 1; // au sol : les côtés ne sont presque pas pénalisés, le loin beaucoup
  const SIDES = low ? [0, -.3, .3, -.6, .6, -1, 1, -1.5, 1.5, -2.4, 2.4] : [0, -.3, .3, -.6, .6, -.8, .8, -1, 1, -1.3, 1.3, -1.8, 1.8];
  const UPS = low ? [.5, .7, .9, 1.2, 1.6, 2.2, 3] : fast > .6 ? [.55, .8, 1.1, 1.5, 2.1] : [.4, .55, .7, .8, 1.1, 1.5, 2.1, 3];
  for (const side of SIDES) for (const up of UPS) {
    const dir = f.clone().addScaledVector(r, side).addScaledVector(Y, up).normalize();
    const h = raycast(p, dir, 90, L);
    if (!h || h.point.y < p.y + 8 - 4 * agile) continue;
    // un point trop bas (moins de 17 m du sol) donne un arc qui finit dans la rue : pénalisé
    // façade vue de face, droit devant : l'arc finirait écrasé contre elle ; on préfère les façades qui bordent la rue
    const face = h.n.y === 0 ? Math.max(0, -(h.n.x * f.x + h.n.z * f.z) - .45) : 0;
    const s = -Math.abs(h.point.y - p.y - wantH) * .35 - Math.abs(h.t - wantD) * .15 - Math.abs(side) * sideK - Math.max(0, h.t - 40) * farK - Math.max(0, 17 - h.point.y) * 1.4 - (h.t < 25 ? face * 6 : 0) - lane(h.point, h.t); // façade de face toute proche : l'arc s'y écraserait
    if (s > bs) { bs = s; bestH = h; }
  }
  // points pris directement sur les façades, à plusieurs hauteurs (marche aussi collé à un mur) ;
  // on vérifie que la laine peut y aller sans traverser un autre immeuble
  const HH = agile > .3 ? [6, 9, 12, 14, 18, 22, 30, 40] : fast > .6 ? [22, 30, 40] : [14, 22, 30, 40, 52];
  for (const hh of (low ? [10, 14, 18, 22, 28, 34] : HH)) for (const side of (low ? [0, -.3, .3, -.6, .6, -1, 1, -1.8, 1.8, -3, 3] : [0, -.3, .3, -.6, .6, -1, 1, -1.8, 1.8])) {
    const o = p.clone().addScaledVector(Y, hh), dir = f.clone().addScaledVector(r, side).normalize();
    const h = raycast(o, dir, 75, L);
    if (!h) continue;
    const to = h.point.clone().sub(p), dist = to.length(), vis = raycast(p, to.multiplyScalar(1 / dist), dist + 1, L);
    if (!vis || vis.point.distanceTo(h.point) > 2) continue;
    const s = -Math.abs(hh - wantH) * .35 - Math.abs(dist - wantD) * .15 - Math.abs(side) * sideK - Math.max(0, dist - 40) * farK - 1 - Math.max(0, 17 - vis.point.y) * 1.4 - lane(vis.point, dist);
    if (s > bs) { bs = s; bestH = vis; }
  }
  if (bestH) return bestH;
  // repli (sur un toit, entre deux immeubles bas) : un point plus loin devant, même à peine plus haut
  for (const side of [0, -.35, .35, -.75, .75]) for (const up of [.15, .35, .6]) {
    const dir = f.clone().addScaledVector(r, side).addScaledVector(Y, up).normalize();
    const h = raycast(p, dir, 70, L);
    if (!h || h.point.y < p.y + 2) continue;
    const s = (h.point.y - p.y) * .5 - Math.abs(side) * 6 - h.t * .05;
    if (s > bs) { bs = s; bestH = h; }
  }
  if (bestH) return bestH;
  // tout en haut, rien au-dessus : on vise les immeubles en contrebas (la laine y fera filer)
  // sans l'immeuble sur lequel on se tient (sinon le rayon touche son propre toit)
  const Ld = nearB(p, 260).filter(b => !b.walk && !(p.x > b.min.x - 3 && p.x < b.max.x + 3 && p.z > b.min.z - 3 && p.z < b.max.z + 3 && p.y >= b.max.y - 1));
  for (const side of [0, -.3, .3, -.6, .6]) for (const down of [.25, .5, .8, 1.2]) {
    const dir = f.clone().addScaledVector(r, side).addScaledVector(Y, -down).normalize();
    const h = raycast(p, dir, 70, Ld);
    if (!h || h.t < 12 || h.point.y > p.y - 3) continue;
    const s = -Math.abs(h.t - 35) * .1 - Math.abs(side) * 8 + (h.n.y > 0 ? 6 : 0);
    if (s > bs) { bs = s; bestH = h; }
  }
  if (bestH) bestH.down = true;
  return bestH;
}

// annule un « filer » en cours (on garde l'élan) : sinon son fil restait affiché et nous suivait
const cancelZip = () => { zipHit = null; };
// ---------- rebords : en touchant le haut d'un mur (immeuble, cage d'escalier, clim, château d'eau…), le héros
// s'y agrippe des deux mains. Gauche/droite : il se déplace le long du rebord. Avancer ou Espace : il se hisse.
// Reculer (ou C) : il lâche. Reculer + Espace : saut dos au mur. Clic gauche / droit : balancement ou coup de laine depuis le rebord.
let ledge = null, ledgeDropT = -9;
const HANG = .8, HOFF = .74; // suspendu : le centre du chat pend sous l'arête, le ventre juste devant le mur (les pattes sont posées par IK, 04b)
function grabLedge(b, n) {
  ledge = { b, n: n.clone(), t: T }; v.set(0, 0, 0); sliding = false;
  play('land', .35, 1.25); shake(.05);
}
// C près d'un bord, à l'arrêt ou en marchant : il descend dans le vide et se suspend au rebord par les pattes avant
function edgeHang() {
  const feet = p.y - R; let best = null, bs = 1e9;
  for (const b of nearB(p, 14)) {
    if (b.noCol || b.vel || b.ped || b.guard || b.cable || Math.abs(b.max.y - feet) > .4 || b.max.y - b.min.y < 1.2) continue;
    if (p.x < b.min.x - .3 || p.x > b.max.x + .3 || p.z < b.min.z - .3 || p.z > b.max.z + .3) continue;
    const top = b.max.y; if (top < 2.5) continue; // trop bas : il toucherait la rue
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const d = nx ? (nx > 0 ? b.max.x - p.x : p.x - b.min.x) : (nz > 0 ? b.max.z - p.z : p.z - b.min.z);
      const s = d - (catHead.x * nx + catHead.z * nz) * 1.5; if (d > 2.5 || s > bs) continue; // le bord le plus proche, de préférence devant lui
      const x = p.x + nx * (d + HOFF), z = p.z + nz * (d + HOFF);
      if (B.some(o => o !== b && !o.noCol && x > o.min.x - .3 && x < o.max.x + .3 && z > o.min.z - .3 && z < o.max.z + .3 && o.max.y > top - 2.4 && o.min.y < top + 1)) continue; // pas de vide dessous
      bs = s; best = { b, n: new V3(nx, 0, nz), to: new V3(x, top + (b.lip || 0) - HANG, z) };
    }
  }
  if (!best) return false;
  grabLedge(best.b, best.n); ledge.down = { k: 0, from: p.clone(), to: best.to }; ledge.cHeld = true;
  return true;
}
// se hisser : un mouvement guidé (le mur bloquerait une simple poussée) : on monte, puis on passe par-dessus l'arête
const LEDGE_CLIMB = .6, LEDGE_IN = .62; // durée (s) ; où il finit : à cette distance de l'arête, sur le toit
function hisseTo(b, n) { // sur le toit, juste derrière l'arête (au milieu si c'est un muret)
  const k = n.x ? 'x' : 'z', s = n[k], to = p.clone(); to[k] = (s > 0 ? b.max[k] : b.min[k]) - s * Math.min(LEDGE_IN, (b.max[k] - b.min[k]) / 2); to.y = b.max.y + R; return to;
}
// arrivé en haut d'un mur en grimpant : il se hisse par-dessus l'arête, au lieu d'être lancé en l'air
function hisseMur() {
  const b = wallB, n = wallN; if (!b || b.vel || b.guard || b.cable || b.max.y - b.min.y < 1.2 || p.y < b.max.y - .55 || p.y > b.max.y + .3 || v.y > 19) return;
  if (Math.abs(n.x) < .95 && Math.abs(n.z) < .95) return;
  const m = new V3(Math.round(n.x), 0, Math.round(n.z)), to = hisseTo(b, m);
  if (B.some(o => o !== b && !o.noCol && !o.walk && to.x > o.min.x - .4 && to.x < o.max.x + .4 && to.z > o.min.z - .4 && to.z < o.max.z + .4 && o.max.y > b.max.y + .4 && o.min.y < b.max.y + 1.6)) return; // pas la place
  ledge = { b, n: m, t: T, climb: { k: .12, from: p.clone(), to } }; v.set(0, 0, 0); cling = false;
}
function ledgeClimb() {
  if (ledge.climb || ledge.down) return;
  ledge.climb = { k: 0, from: p.clone(), to: hisseTo(ledge.b, ledge.n) };
  sfx.jump(); popAtHero('HOP!', '');
}
function ledgeStep(dt, wish) {
  const L = ledge, n = L.n, b = L.b, t = new V3().crossVectors(Y, n), into = wish.dot(n);
  grounded = false; wallN = n; airJumps = 1; spins = 2;
  if (!keys.KeyC) L.cHeld = false;
  if (L.down) { // il passe par-dessus l'arête, puis se laisse descendre
    const c = L.down, e = t => t * t * (3 - 2 * t); c.k = Math.min(1, c.k + dt / .45);
    const fw = e(Math.min(1, c.k / .55)), dn = e(Math.max(0, (c.k - .45) / .55));
    p.set(c.from.x + (c.to.x - c.from.x) * fw, c.from.y + (c.to.y - c.from.y) * dn, c.from.z + (c.to.z - c.from.z) * fw);
    const dy = Math.atan2(n.x, n.z) - yaw; yaw += Math.atan2(Math.sin(dy), Math.cos(dy)) * Math.min(1, dt * 7); // la caméra passe côté vide, sinon elle finit dans le mur
    v.set(0, 0, 0); if (c.k >= 1) { L.down = null; L.t = T; }
    return;
  }
  if (L.climb) {
    const c = L.climb; c.k = Math.min(1, c.k + dt / LEDGE_CLIMB);
    const up = Math.min(1, c.k / .6), fw = Math.max(0, (c.k - .35) / .65), e = t => t * t * (3 - 2 * t);
    p.set(c.from.x + (c.to.x - c.from.x) * e(fw), c.from.y + (c.to.y - c.from.y) * e(up), c.from.z + (c.to.z - c.from.z) * e(fw));
    v.set(0, 0, 0);
    if (c.k >= 1) { ledge = null; ledgeDropT = T; lastGroundT = T; wallN = null; grounded = true; v.copy(n).multiplyScalar(into < -.5 ? -WALK_SPEED : 0); catHead.copy(n).negate(); } // (posé sur le toit : plus de mur à grimper)
    return;
  }
  if (into < -.5 && T - L.t > .25) { ledgeClimb(); return; }
  if ((into > .6 && T - L.t > .25) || (keys.KeyC && !L.cHeld)) { ledge = null; ledgeDropT = T; v.copy(n).multiplyScalar(3); return; }
  const s = wish.dot(t);
  v.copy(t).multiplyScalar(s * 5); p.addScaledVector(v, dt);
  // collé à la face, mains sur l'arête, sans dépasser les coins
  if (Math.abs(n.x) > .5) { p.x = (n.x > 0 ? b.max.x : b.min.x) + n.x * HOFF; p.z = Math.min(b.max.z - .3, Math.max(b.min.z + .3, p.z)); }
  else { p.z = (n.z > 0 ? b.max.z : b.min.z) + n.z * HOFF; p.x = Math.min(b.max.x - .3, Math.max(b.min.x + .3, p.x)); }
  p.y += (b.max.y + (b.lip || 0) - HANG - p.y) * Math.min(1, dt * 18);
}
// en fonçant vers un rebord bas (muret, toit voisin, clim, cage d'escalier… moins de 3,6 m au-dessus des pattes),
// le chat le franchit d'un bond au lieu de s'y écraser : détecté un peu en avance, avant que le mur ne casse l'élan
let fvault = null;
const FV_O = new V3(), FV_D = new V3();
function tryFastVault() {
  const hs = Math.hypot(v.x, v.z); if (hs < 12 || T - vaultT < .35 || v.y > 12) return;
  FV_D.set(v.x / hs, 0, v.z / hs); const look = Math.min(4.5, hs * .11) + R, feet = p.y - R;
  for (const b of nearB(p, 14)) {
    if (b.noCol || b.walk || b.vel || b.ped || b.guard || b.cable) continue;
    const rise = b.max.y - feet; if (rise < .45 || rise > 3.6) continue;
    FV_O.set(p.x, feet + Math.min(.35, rise * .5), p.z);
    const h = raycast(FV_O, FV_D, look, [b]); if (!h || Math.abs(h.n.y) > .35 || h.n.dot(FV_D) > -.4) continue;
    const to = h.point.clone().addScaledVector(h.n, -1.1); to.y = b.max.y + R + .2;
    if (B.some(o => o !== b && !o.walk && !o.noCol && to.x > o.min.x - R && to.x < o.max.x + R && to.z > o.min.z - R && to.z < o.max.z + R && to.y + 1 > o.min.y && to.y - R < o.max.y)) continue;
    fvault = { from: p.clone(), to, k: 0, d: .12 + rise * .03, vel: new V3(v.x * .92, 0, v.z * .92) };
    sfx.jump(); if (Math.random() < .4) popAtHero('HOP!', '');
    return;
  }
}
function tryLedge(dt, wish) {
  if (grounded || anchor || zipHit || sling || wallRun || flipT > 0 || spinT > 0) return;
  if (T - ledgeDropT < .45 || v.y > 8 || Math.hypot(v.x, v.z) > 16) return;
  const reach = 2.1 + Math.max(0, -v.y) * dt; // en tombant vite, on rattrape l'arête qu'on vient de dépasser
  for (const b of B) {
    if (b.vel) continue; // pas de rebord sur ce qui bouge (on resterait suspendu dans le vide)
    const dh = b.max.y - p.y;
    if (dh < .3 || dh > reach || b.max.y - b.min.y < 1.2) continue;
    if (p.x < b.min.x - R - .7 || p.x > b.max.x + R + .7 || p.z < b.min.z - R - .7 || p.z > b.max.z + R + .7) continue;
    const dx = p.x - Math.min(b.max.x, Math.max(b.min.x, p.x)), dz = p.z - Math.min(b.max.z, Math.max(b.min.z, p.z));
    const Lh = Math.hypot(dx, dz);
    if (Lh < .01 || Lh > R + .6 || Math.min(Math.abs(dx), Math.abs(dz)) > .05) continue; // une face, pas un coin
    const n = Math.abs(dx) > Math.abs(dz) ? new V3(Math.sign(dx), 0, 0) : new V3(0, 0, Math.sign(dz));
    if (wish.dot(n) > .3) continue; // on s'éloigne du mur : pas de prise
    // l'arête doit être libre (rien posé juste dessus)
    const over = new V3(p.x, b.max.y + 1.2, p.z).addScaledVector(n, -1.5);
    if (B.some(o => o !== b && over.x > o.min.x && over.x < o.max.x && over.z > o.min.z && over.z < o.max.z && over.y > o.min.y && over.y < o.max.y)) continue;
    grabLedge(b, n); return;
  }
}
// ---------- lance-pierre : à l'arrêt, laine collée sur un mur proche, à hauteur de regard ;
// on recule de quelques pas pour tendre le fil, on lâche → propulsé vers le mur et vers le ciel, d'autant plus fort qu'on a reculé
let sling = null;
const SLING_MAX = 12; // ~9 m de recul au maximum
function trySling() {
  if (!grounded || sliding || Math.hypot(v.x, v.z) > 3) return false;
  const d = new V3(); camera.getWorldDirection(d);
  const h = raycast(camera.position, d, 60);
  // sur un mur, ou sur n'importe quel objet (voiture, bus, bateau, train, passant…), même par le dessus
  const mov = h && h.b && h.b.vel;
  if (!h || (!mov && Math.abs(h.n.y) > .35) || h.point.y - p.y > 10) return false; // visée haute : balancement normal
  const hd = Math.hypot(h.point.x - p.x, h.point.z - p.z);
  if (hd < 1.5 || hd > 40) return false;
  // le fil se colle à hauteur de poitrine, même si la visée touche le pied du mur
  if (!mov && h.point.y < p.y + 1.8 && h.b && h.b.max.y > p.y + 3) h.point.y = p.y + 1.8;
  // sur un objet qui bouge, le point d'accroche le suit (on garde sa place par rapport à lui)
  sling = { pt: h.point.clone(), n: h.n.clone(), L0: hd, s: 0, lvl: 0, to: new V3(), b: mov ? h.b : null, who: mov ? (h.b.car || h.b.ped || h.b) : null, off: mov ? h.point.clone().sub(h.b.ctr) : null };
  started = true; webShot(h.point, h.n); sfx.web(); popAtHero('TCHAK!', '');
  return true;
}
function slingStep() {
  // un saut ou une vraie chute détend le fil ; descendre d'un trottoir ou d'une marche, non (les pattes ne quittent le sol qu'un instant)
  if (grounded) sling.sol = T; else if (v.y > 3 || T - (sling.sol ?? T) > .45) { sling = null; return; }
  if (sling.b) { // accroché à un objet mobile : le point suit ; l'objet disparaît (ou change) → le fil lâche
    const b = sling.b;
    if (b.on === false || (b.car || b.ped || b) !== sling.who) { sling = null; return; }
    sling.pt.copy(b.ctr).add(sling.off);
  }
  const dx = p.x - sling.pt.x, dz = p.z - sling.pt.z, hd = Math.max(Math.hypot(dx, dz), 1e-3);
  sling.to.set(-dx / hd, 0, -dz / hd);
  if (hd > sling.L0 + SLING_MAX) { // le fil est tendu au maximum : on ne recule plus
    const k = (sling.L0 + SLING_MAX) / hd; p.x = sling.pt.x + dx * k; p.z = sling.pt.z + dz * k;
    const vo = -v.dot(sling.to); if (vo > 0) v.addScaledVector(sling.to, vo);
  }
  sling.s = Math.min(SLING_MAX, Math.max(0, hd - sling.L0));
  const lvl = Math.floor(sling.s / (SLING_MAX / 3) + .001);
  if (lvl > sling.lvl) { popAtHero(['', '×1', '×2', '×3 MAX'][lvl], lvl === 3 ? 'cy' : ''); shake(.06 * lvl); play('web', .25 + .1 * lvl, 1 - lvl * .08); }
  sling.lvl = lvl;
}
function slingGo(fire) {
  const s = sling.s, to = sling.to.clone(), mb = sling.b; sling = null;
  if (!fire || s < 1.5) return;
  const k = s / SLING_MAX, sp = 30 + 62 * k; // de ~80 à ~250 km/h
  const dir = to.multiplyScalar(.5).add(Y).normalize();
  v.copy(dir).multiplyScalar(sp); p.y += .15;
  if (mb) { v.x += mb.vel.x; v.z += mb.vel.z; } // accroché à un objet qui roule : on part avec son élan
  dashFx(dir); kickFov(.5 + .7 * k); shake(.15 + .3 * k); sfx.release();
  popAtHero(k > .66 ? 'BOOOM!' : k > .33 ? 'WHOOSH!' : 'BOING!', 'cy');
}
// anti-mitraillage : un fil ne se relance qu'après un court délai (lâcher puis relancer aussitôt cassait l'élan)
let webCdT = -9, zipCdT = -9, webHeld = false, ropeT0 = -9, perfectRel = false, perfectT = -9;
let dipOn = false; // plongeon sous l'arc (C pendant le balancement)
let diveBank = 0, diveT = -9, diveOutT = -9; // plongée (C en l'air) : élan rendu au fil suivant
let softRel = false, relPushT = 0; const relPushD = new V3(); // poussée douce après un lâcher automatique
const swF = new V3(); let swTurn = false; // direction de la rue au moment de l'accroche ; swTurn : accroche prise pour tourner
const WEB_CD = .4, ZIP_CD = 2, ZIP_V = 38; // clic droit : 2 s entre deux coups ; vitesse ajoutée par le coup (72 au plus au total)
function webOn() {
  if (mode !== 'play' || anchor || sling) return;
  if (T - webCdT < WEB_CD) return;
  cancelZip(); if (ledge) { ledge = null; ledgeDropT = T; }
  if (trySling()) return;
  let h = findAnchor(); // calculé au moment du clic, selon la direction prise
  // en l'air sans rien à portée (trop haut…) : l'immeuble que l'on regarde, pour anticiper un virage
  if ((!h || h.down) && !grounded) {
    const lb = lookBuilding();
    if (lb && lb.point.y > p.y + 6) h = lb; // au-dessus : on s'y balance
  }
  if (!h) { toast(tr().noBuilding); return; }
  if (h.down) { toast(tr().onlyBelow); return; } // rien au-dessus : le clic gauche n'accroche que vers le haut 
  anchor = h.point.clone(); started = true;
  anchorB = h.b && h.b.vel ? h.b : null; if (anchorB) anchorOff.copy(anchor).sub(anchorB.ctr);
  // la corde part à la vraie distance (aucun saut de position), puis se rétracte vers une longueur
  // plus courte qui tire le héros et l'empêche de racler le sol
  ropeL = p.distanceTo(anchor); ropeRV = 0; ropeT0 = T;
  if (diveBank > 2) { // sortie de plongée : l'élan mis de côté repart vers l'avant dans l'arc
    const hs = Math.hypot(v.x, v.z), d = hs > 3 ? new V3(v.x / hs, 0, v.z / hs) : fwdH();
    v.addScaledVector(d, diveBank); diveOutT = T; kickFov(diveBank * .25); if (diveBank > 10) popAtHero(tr().diveOut, 'cy'); diveBank = 0;
  }
  { const hs = Math.hypot(v.x, v.z); swF.set(hs > 4 ? v.x / hs : fwdH().x, 0, hs > 4 ? v.z / hs : fwdH().z); swTurn = turnIntent() > .35; }
  ropeT = Math.min(ropeL * .85, anchor.y - 5);
  if (ropeT < 6) { anchor = null; toast(tr().tooLow); return; }
  if (grounded) v.y = Math.max(v.y, 14);
  webShot(h.point, h.n);
  sfx.web(); if (Math.random() < .45) popAtHero(['FWIP!', 'ZAP!', 'SHLAK!'][Math.floor(Math.random() * 3)], '');
}
// en l'air, rien de proche : on prend l'immeuble que l'on regarde, pas trop loin (≤ 90 m, jamais à l'autre bout de la ville)
const AIR_DIR = new V3();
function lookBuilding() {
  camera.getWorldDirection(AIR_DIR);
  for (const up of [0, .1, -.1, .22, -.22]) {
    const dd = AIR_DIR.clone(); dd.y += up; dd.normalize();
    const h = raycast(camera.position, dd, 100);
    if (h && !h.b.walk && h.point.distanceTo(p) > 8 && h.point.distanceTo(p) < 60) return h;
  }
  return null;
}
function webOff(boost = true) {
  if (sling) { slingGo(boost); return; }
  if (!anchor) return;
  // au lâcher, la vitesse de côté vers la façade d'accroche disparaît : on file dans l'axe de la rue au lieu d'aller se coller au mur
  if (!grounded && p.y > 6 && !swTurn) { const rx = -swF.z, rz = swF.x, side = Math.sign((anchor.x - p.x) * rx + (anchor.z - p.z) * rz), lat = (v.x * rx + v.z * rz) * side;
    if (lat > 0) { v.x -= rx * lat * side; v.z -= rz * lat * side; } }
  const aW = anchor; anchor = null; webCdT = T;
  if (boost && !grounded) {
    if (v.y > 3) tutoOk('lacher');
    // lâcher en montant = gros bond vers le haut
    // bond selon la hauteur : fort près de la rue, nul au-dessus de 45 m (on reste entre les immeubles, on file devant)
    // lâcher pile au bon moment (à la main, passé devant l'accroche, en remontant) : vrai bond en avant, effet BD
    const hs0 = Math.hypot(v.x, v.z), ox = p.x - aW.x, oz = p.z - aW.z;
    const ang = Math.atan2(Math.max(0, hs0 > 6 ? (ox * v.x + oz * v.z) / hs0 : 0), aW.y - p.y);
    perfectRel = !webHeld && T - ropeT0 > .45 && v.y > -1 && ang > .5 && ang < 1.3;
    v.y = Math.max(v.y, 0) + (p.y < 14 ? 12 : p.y < 30 ? 8 : p.y < 45 ? 3 : 0) + (perfectRel ? 4 : 0);
    if (p.y > 35) v.y = Math.min(v.y, 30 - (p.y - 35) * .4);
    const hv = new V3(v.x, 0, v.z);
    if (softRel) { relPushT = .25; relPushD.copy(hv).normalize(); } // lâcher auto : la poussée vers l'avant est étalée sur 0,25 s
    else if (hv.length() > 1) v.addScaledVector(hv.normalize(), perfectRel ? 17 : 9);
    sfx.release();
    if (perfectRel) { kickFov(.7); shake(.12); popAtHero(tr().perfect, 'cy'); sfx.flip(); perfectT = T; }
  }
}
// le bâtiment où accrocher le coup de laine quand le viseur est dans le vide : proche de la direction d, et visible depuis le chat
function zipNear(d) {
  const ahead = p.clone().addScaledVector(d, 25), c = [];
  for (const b of B) {
    if (b.noCol || b.vel || b.ped || b.guard || b.cable || b.max.y - b.min.y < 6) continue;
    const q = ahead.clone().clamp(b.min, b.max).sub(p), L = q.length(); if (L < 4 || L > 220) continue;
    q.multiplyScalar(1 / L); c.push({ q, L, s: q.angleTo(d) * 60 + L });
  }
  c.sort((x, y) => x.s - y.s);
  for (const { q, L } of c.slice(0, 12)) { const h = raycast(p, q, L + 2); if (h && h.t >= 4 && !h.b.vel && h.b.max.y - h.b.min.y >= 6) return h; }
  return null;
}
// clic droit : la laine s'accroche au point visé, donne un seul coup sec vers lui (une quinzaine de mètres gagnés) et se détache ;
// le chat continue sur son élan. Viser du plat depuis le sol ou un toit ne fait rien ;
// en l'air, elle trouve un bâtiment même si on n'en vise pas.
function doZip() {
  if (mode !== 'play' || T - zipCdT < ZIP_CD) return;
  const d = new V3(); camera.getWorldDirection(d);
  let h = null, dir = null;
  for (const up of [0, .12, .25, .4]) {
    const dd = d.clone(); dd.y += up; dd.normalize();
    h = raycast(camera.position, dd, dd.y < -.15 ? 260 : 150);
    const rue = dd.y < 0 ? camera.position.y / -dd.y : 1e9; // (la chaussée n'est pas un obstacle : on calcule où le regard la touche)
    if (h && h.t > rue) h = null;
    if (grounded && (h ? h.n.y > .7 && !h.b.vel : rue < 260)) return;
    if (h && h.point.distanceTo(p) >= 4) break;
  }
  if (!h || h.point.distanceTo(p) < 4) {
    if (grounded) { toast(tr().aimZip); return; }
    // en l'air sans immeuble dans le viseur : la laine s'accroche au bâtiment le mieux placé, et on part surtout vers où on regarde
    d.y += .25; d.normalize(); // (un peu relevé : la caméra regarde le chat d'au-dessus)
    h = zipNear(d); dir = d.clone();
    if (h) { const a = h.point.clone().sub(p).normalize(); if (a.dot(d) > 0) dir.lerp(a, .25).normalize(); }
    else h = { point: p.clone().addScaledVector(d, 22), n: d.clone().negate(), vide: true }; // (au large, loin de tout)
  }
  zipCdT = T; zipHit = h.point.clone(); started = true;
  anchor = null; sling = null; sliding = false; cling = false; if (ledge) { ledge = null; ledgeDropT = T; }
  const to = dir || zipHit.clone().sub(p).normalize();
  if (v.y < 0 && to.y > 0) v.y *= .3; // visé vers le haut en tombant : le coup rattrape la chute
  v.addScaledVector(to, Math.min(ZIP_V, Math.max(0, 72 - v.dot(to))));
  if (grounded) { v.y = Math.max(v.y, 9); p.y += .15; grounded = false; } // il décolle, sinon le sol freine le coup aussitôt
  $('aim').animate([{ opacity: .25, transform: 'scale(.4)' }, { opacity: .6, transform: 'scale(1)' }], ZIP_CD * 1000); // le viseur regrossit : prêt
  sfx.zip(); popAtHero('ZIIIP!', 'cy'); tutoOk('zip'); webShot(h.point, h.n); if (h.vide) webSplatDone = true; kickFov(.6); // (rien à éclabousser dans le vide)
}
// saut au sol : appui bref = saut normal ; appui long = il se ramasse, et saute plus haut (jusqu'à ~2,5 fois) quand on lâche
const CHJ = { min: .08, seuil: .16, plein: .8, v0: 17, v1: 27 }; // accroupi minimum (s) ; début et fin de la charge (s) ; vitesses de saut
let chJ = null; // { t, air } : appui en cours
const chForce = () => chJ ? Math.min(1, Math.max(0, (chJ.t - CHJ.seuil) / (CHJ.plein - CHJ.seuil))) : 0;
function jumpPress() { // touche Espace
  if (mode === 'play' && grounded && !sliding && !ledge && !anchor && !(keys.KeyS || keys.ArrowDown)) { sling = null; cling = false; chJ = { t: 0, air: 0 }; started = true; return; }
  jump();
}
function chargeStep(dt) {
  if (!chJ) return;
  if (mode !== 'play' || sliding || ledge || anchor || zipHit || wallN || fvault) { chJ = null; return; }
  chJ.t += dt; chJ.air = grounded ? 0 : chJ.air + dt;
  if (chJ.air > .1 || (!keys.Space && chJ.t >= CHJ.min)) { const f = chForce(); chJ = null; grounded = true; jump(f); } // (au bord d'un toit, il part avant de tomber)
}
function jump(force = 0) {
  if (mode !== 'play') return;
  sling = null; cling = false;
  if (ledge) { // suspendu : saut = se hisser ; en tirant vers l'arrière, saut dos au mur
    if (keys.KeyS || keys.ArrowDown) { const n = ledge.n; ledge = null; ledgeDropT = T; v.copy(n).multiplyScalar(16); v.y = 15; sfx.jump(); }
    else ledgeClimb();
    return;
  }
  if (anchor) { webOff(true); return; }
  if (grounded) {
    if (sliding) { // saut de glissade : plus l'élan est grand, plus il monte (≈ 8 m depuis un sprint, 12 m lancé)
      const hs = Math.hypot(v.x, v.z); v.y = 17 + Math.min(hs, 70) * .2; sliding = false; sfx.flip(); popAtHero('HOP!', 'cy'); kickFov(.6);
    } else if (keys.KeyS || keys.ArrowDown) { // salto arrière depuis le sol : plus haut, on part en arrière
      const back = fwdH().negate(); v.x = back.x * 11; v.z = back.z * 11; v.y = 20;
      flipT = flipLen = .62; flipDir = -1; backAir = true; sfx.flip(); popAtHero('FLIP!', 'cy'); kickFov(.4);
    } else {
      v.y = CHJ.v0 + (CHJ.v1 - CHJ.v0) * force; tutoOk('saut');
      if (force > .3) { sfx.flip(); popAtHero(force > .95 ? 'BOING!' : 'HOP!', 'cy'); kickFov(.5 * force); }
    }
    sfx.jump(); started = true;
  }
  else if (wallN || T - wallRunT < .25) {
    const look = fwdH(), hs = Math.hypot(v.x, v.z), n = wallN || wallRunN; wallJumpT = T; murPousse(n);
    if (T - wallRunT < .25) {
      // saut pendant une course sur le mur : on part là où l'on vise en gardant tout l'élan
      // (droit devant = on continue tout droit ; à l'opposé du mur = on s'en éloigne) ; jamais vers le mur
      const aimed = look.dot(n) > .2, dir = look.clone(), into = dir.dot(n);
      if (into < 0) dir.addScaledVector(n, -into);
      if (dir.lengthSq() < .05) dir.set(v.x, 0, v.z).addScaledVector(n, -v.dot(n));
      dir.normalize();
      v.copy(dir).multiplyScalar(Math.max(hs, 26) + 4).addScaledVector(n, aimed ? 5 : 4); v.y = 18; wallRunT = -9;
      wallRun = 0; sfx.flip(); popAtHero('HOP!', 'cy'); tutoOk('rebond'); kickFov(.5);
    } else { v.copy(n).multiplyScalar(22); v.y = 19; v.addScaledVector(look, 6); popAtHero('HOP!', 'cy'); tutoOk('rebond'); }
    sfx.jump();
  }
  else if (airJumps > 0) {
    // double saut : relance vers le haut, dans la direction où l'on va, avec un salto
    airJumps--; flipT = flipLen = .55;
    v.y = Math.max(v.y, 0) + 17;
    const back = keys.KeyS || keys.ArrowDown; flipDir = back ? -1 : 1; if (back) backAir = true; // S maintenu : salto arrière
    const hv = new V3(v.x, 0, v.z), dir = back ? fwdH().negate() : hv.length() > 2 ? hv.normalize() : fwdH();
    v.addScaledVector(dir, 7);
    sfx.jump(); sfx.flip(); popAtHero('WOOSH!', 'cy'); tutoOk('doubleSaut');
  }
}

// vrille : en l'air, repart d'un coup dans la direction des touches (ou de la caméra), en gardant la vitesse
// 2 par saut, rechargées au sol, sur un mur ou en s'accrochant ; elle coupe aussi la laine pour changer de cap
// glissade : au sol en courant, la même touche fait glisser ; la distance dépend de l'élan
// (freinage constant : la durée suit la vitesse, la distance suit son carré ; ~22 m depuis le galop, ~66 m depuis le sprint)
const SLIDE_FREIN = 18; // m/s² ; plus grand = glissade plus courte
function slide() {
  const hs = Math.hypot(v.x, v.z);
  if (sliding || hs < 8) return;
  const boost = hs < 50 ? 1.12 : 1; // petit coup de rein, sans emballement quand on enchaîne
  sliding = true; v.x *= boost; v.z *= boost; started = true; slideBufT = -9; slideStartT = T;
  sfx.slide(); slideSndT = .75; slideStartFx();
  popAtHero(tr().slideFx, 'cy');
}
function vrille() {
  if (mode !== 'play' || ledge) return;
  if (grounded || spins <= 0) return;
  anchor = null; cancelZip();
  const ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const iz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const dir = fwdH().multiplyScalar(iz).addScaledVector(rightH(), ix);
  if (dir.lengthSq() < .01) dir.copy(fwdH()); dir.normalize();
  const hv = new V3(v.x, 0, v.z), sp = Math.max(hv.length() + 10, 40); // un vrai coup d'accélérateur
  // le type de vrille suit la touche : avant = salto avant, arrière = salto arrière, gauche/droite = roue latérale
  spinKind = Math.abs(iz) >= Math.abs(ix) ? (iz < 0 ? 'back' : 'front') : (ix > 0 ? 'right' : 'left'); spinDiag = iz && ix ? ix : 0; // deux touches à la fois : en diagonale
  spinFace = fwdH(); // pendant la figure, le héros garde le regard de la caméra : un salto arrière part bien en arrière
  v.x = dir.x * sp; v.z = dir.z * sp; v.y = Math.max(v.y, spinKind === 'front' || spinKind === 'back' ? 10 : 7);
  spins--; spinT = SPIN_T; started = true;
  sfx.spin();
  popAtHero(tr().spin, 'pk'); dashFx(dir);
}

function step(dt) {
  chargeStep(dt);
  const ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const iz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const wish = bancWish(fwdH().multiplyScalar(iz).addScaledVector(rightH(), ix)); // (banc d'essai : le programme conduit)
  if (wish.lengthSq() > 0) { wish.normalize(); started = true; }
  if (ledge) { ledgeStep(dt, wish); return; }
  if (!fvault && !anchor && !zipHit && !sling) tryFastVault();
  if (fvault) { // bond par-dessus un rebord : un arc court et guidé, l'élan est rendu à la sortie
    const F = fvault; F.k = Math.min(1, F.k + dt / F.d); const e = F.k * F.k * (3 - 2 * F.k);
    p.lerpVectors(F.from, F.to, e); p.y += Math.sin(Math.PI * F.k) * .7;
    if (F.k >= 1) { v.copy(F.vel); v.y = Math.max(v.y, 3); fvault = null; vaultT = T; }
    else v.set(0, 0, 0);
    grounded = false; wallN = null; return;
  }
  if (grounded && groundMover) { // debout sur une voiture, un bateau, un ballon… : on est emporté
    // en reprenant pied (ou en passant d'un objet mobile à un autre), notre vitesse devient relative à lui : sinon,
    // chaque contact perdu une image (houle, bosse) rajoutait son élan, et on finissait éjecté
    if (rideLast !== groundMover) { if (rideLast) { v.x += rideLast.vel.x; v.z += rideLast.vel.z; } v.x -= groundMover.vel.x; v.z -= groundMover.vel.z; }
    p.addScaledVector(groundMover.vel, dt); rideLast = groundMover;
  }
  else if (rideLast && !grounded) { v.add(rideLast.vel); rideLast = null; } // on le quitte (saut, chute) : on garde son élan
  else if (grounded) rideLast = null;
  if (zipHit && T - zipCdT > .28) zipHit = null; // le fil se détache après le coup
  {
    // le sprint reste actif 3 s après un appui sur Shift (on peut lâcher la touche) ; s'arrêter au sol le coupe
    const shiftOn = !!(keys.ShiftLeft || keys.ShiftRight);
    if (shiftOn) { if (!shiftPrev && T - shiftTapT < .3) hardSprint = true; if (!shiftPrev) shiftTapT = T; shiftHoldT += dt; if (shiftHoldT > 1.5) hardSprint = true; sprintT = T; }
    else { shiftHoldT = 0; if (grounded && wish.lengthSq() === 0 && !sliding) sprintT = -9; }
    shiftPrev = shiftOn;
    const sprint = sprintActive(); if (!sprint) hardSprint = false;
    // marche arrière : S seul au sol, on recule sans se retourner (plus lentement)
    backWalk = false; // (un chat ne marche pas à reculons : S le fait se retourner)
    if (grounded || anchor || wallN) backAir = false; // après un salto arrière, on reste face à la caméra jusqu'à se poser
    // au sol contre un immeuble : avancer vers lui suffit pour y grimper (tout de suite en galopant, après un court instant en marchant)
    const versMur = grounded && wallN && wallB && !wallB.guard && !groundMover && !sliding && !anchor && !zipHit && !sling && !fvault && !chJ && !keys.KeyC && T - wallJumpT > .3 && wallB.max.y - (p.y - R) > MUR_SOL.haut && wish.dot(wallN) < -MUR_SOL.face;
    murT = versMur ? murT + dt : 0;
    if (murT > (sprint ? MUR_SOL.galop : MUR_SOL.marche)) { grounded = false; murT = 0; v.y = Math.max(v.y, sprint ? 28 : 16); sfx.jump(); }
    // course latérale : en l'air contre un mur, se diriger le long du mur fait courir dessus
    wallRun = 0;
    if (wallN && !grounded && !anchor && T - wallJumpT > .3) { // juste après un saut du mur, on ne se recolle pas
      const t = new V3().crossVectors(Y, wallN), wt = wish.dot(t), vt = v.dot(t);
      const dirR = Math.sign(Math.abs(wt) > .35 ? wt : vt);
      // bout du mur juste devant : la course s'arrête et on file tout droit avec son élan
      const ax = Math.abs(wallN.x) > .5 ? 'z' : 'x', ahead = p[ax] + t[ax] * dirR * 1.5;
      const endOfWall = wallB && (ahead < wallB.min[ax] || ahead > wallB.max[ax]);
      const keepGoing = T - wallRunT < .12 && Math.abs(vt) > 14 && wish.dot(wallN) < .7; // élan : tourner la caméra ne fait pas décrocher
      // pousser vers le mur (même en biais) = monter ; seule une direction le long du mur lance la course latérale
      const into = wish.dot(wallN) < -.3;
      if (!endOfWall && !into && (Math.abs(wt) > .35 || (Math.abs(wt) > .1 && Math.abs(vt) > 14) || keepGoing)) {
        wallRun = Math.abs(wt) > .35 ? dirR : Math.sign(vt); wallRunT = T; wallRunN = wallN.clone();
        const nt = vt + ((sprint ? 42 : 32) * wallRun - vt) * Math.min(1, 6 * dt);
        v.x = t.x * nt - wallN.x * 4; v.z = t.z * nt - wallN.z * 4; // reste plaqué au mur
        v.y = Math.max(v.y - 10 * dt, -3);                             // glisse à peine
        if (wish.dot(wallN) < -.3) v.y = Math.max(v.y, 7);             // en biais vers le mur : on monte en courant
      }
    }
    const climbing = !wallRun && wallN && !grounded && !anchor && T - wallJumpT > .3 && wish.dot(wallN) < -.3; // pousser face au mur (même en biais)
    const noInput = wish.lengthSq() < .01;
    if (wallN && !grounded && !anchor && !zipHit && !sling && !ledge && !wallRun && !climbing && noInput && T - wallJumpT > .3 && T - clingDropT > .6 && !keys.KeyC) {
      cling = true;
    } else if (cling && (!wallN || grounded || anchor || zipHit || !noInput || keys.KeyC || T - wallJumpT < .3)) { // un saut (rebond) décroche aussi
      cling = false; if (keys.KeyC || (wallN && wish.dot(wallN) > .3)) { clingDropT = T; if (wallN) v.addScaledVector(wallN, 3); }
    }
    if (wallRun) { /* gravité déjà gérée */ }
    else if (cling) { // collé au mur : on freine jusqu'à l'arrêt complet, sans gravité, plaqué contre la façade
      const k = Math.exp(-dt * 9), vn = v.dot(wallN);
      v.addScaledVector(wallN, -vn).multiplyScalar(k).addScaledVector(wallN, -3);
    }
    // face au mur : en sprint (ou lancé assez vite) on COURT à la verticale, sinon on grimpe comme avant
    else if (climbing) {
      const target = sprint ? 28 : 16;
      v.y = v.y > target ? Math.max(target, v.y - 14 * dt) : target; // l'élan d'arrivée retombe doucement vers la vitesse d'escalade
      v.addScaledVector(wallN, -12 * dt);
      // gauche/droite en montant : on dévie en diagonale au lieu de partir en course latérale
      const t = new V3().crossVectors(Y, wallN), vt = v.dot(t), drift = wish.dot(t) * (v.y > 19 ? 15 : 8);
      v.addScaledVector(t, (drift - vt) * Math.min(1, 8 * dt));
      hisseMur(); if (ledge) return;
    }
    else {
      // plongée : C maintenu en chute libre, loin du sol → on tombe plus vite ; la vitesse gagnée est mise de côté
      // et rendue au prochain fil (elle part dans l'arc au lieu de se perdre)
      const plonge = keys.KeyC && !anchor && !zipHit && !sling && !wallN && !ledge && v.y < 2 && p.y > 12 && mode === 'play';
      if (plonge) { const g = 38 * dt; v.y -= g; v.y = Math.max(v.y, -75); diveBank = Math.min(24, diveBank + g * .45); diveT = T; }
      else if (!anchor && T - diveT > 1.5) diveBank = Math.max(0, diveBank - 20 * dt); // élan perdu si on ne raccroche pas vite
      v.y -= (anchor ? 34 : 40) * dt;
    }
    wallUpRun = climbing && v.y > 19;
    if (!grounded) sliding = false; // un saut pendant la glissade garde toute la vitesse
    if (grounded && sliding) {
      const hs = Math.hypot(v.x, v.z), ns = Math.max(0, hs - SLIDE_FREIN * dt);
      if ((slideSndT -= dt) <= 0 && ns >= 6) { slideSndT = .7; play('slide', .5 * Math.min(1, ns / 40), vary(.05)); } // le frottement continue tant qu'on glisse
      const h = new V3(v.x, 0, v.z).multiplyScalar(1 / Math.max(hs, 1e-3));
      // on ne glisse que tant qu'on tient une direction proche de la glissade : lâcher les touches ou tourner nettement l'arrête
      const settle = T - slideStartT > .15, letGo = wish.lengthSq() === 0, turned = !letGo && wish.dot(h) < .5;
      if (ns < 6 || (settle && (letGo || turned))) sliding = false;
      else {
        if (wish.lengthSq() > 0) h.lerp(wish, Math.min(1, 1.2 * dt)).normalize(); // on peut à peine braquer
        v.x = h.x * ns; v.z = h.z * ns; catHead.copy(h);
      }
    } else if (grounded) {
      // on démarre en marchant (pas précis sur une petite plateforme), puis on passe en course si on garde la direction ;
      // Shift, ou de l'élan à la réception, et c'est la course tout de suite
      const hs0 = Math.hypot(v.x, v.z);
      if (wish.lengthSq() === 0) moveHoldT = 0; else { moveHoldT += dt; if (hs0 > TROT_SPEED + 1) moveHoldT = Math.max(moveHoldT, 1.9); } // élan : on repart au moins au trot
      const runK = Math.min(1, Math.max(0, (moveHoldT - 1.5) / .4)), walkV = WALK_SPEED + (TROT_SPEED - WALK_SPEED) * runK * runK;
      const tv = wish.clone().multiplyScalar(sling ? 7 : backWalk ? Math.min(3, walkV) : sprint ? (hardSprint ? RUN_SPRINT : RUN_SPEED) : walkV);
      if (T - rollT < .9 && hs0 > 14 && !sling && !groundMover) { // roulade puis course lancée : l'élan s'use lentement, on braque un peu
        const h = new V3(v.x / hs0, 0, v.z / hs0); if (wish.lengthSq() > 0 && wish.dot(h) > -.3) h.lerp(wish, Math.min(1, 3 * dt)).normalize();
        const ns = hs0 - (wish.lengthSq() > 0 ? 9 : 25 + 3 * hs0) * dt; v.x = h.x * ns; v.z = h.z * ns;
        if (hs0 > 1) catHead.set(v.x / hs0, 0, v.z / hs0);
      } else if (sling) {
      const k = Math.min(1, 12 * dt); v.x += (tv.x - v.x) * k; v.z += (tv.z - v.z) * k;
      } else {
      // --- le chat tourne son corps, puis avance dans son axe ---
      if (!wasGrounded && hs0 > 2) catHead.set(v.x / hs0, 0, v.z / hs0); // on se pose : il garde la direction de son élan
      catSpd = Math.max(0, v.x * catHead.x + v.z * catHead.z); // (un mur ou un obstacle l'a peut-être freiné)
      const want = wish.lengthSq() > 0, gaitV = tv.length();
      let d = 0;
      if (want) d = angWrap(Math.atan2(wish.x, wish.z) - Math.atan2(catHead.x, catHead.z));
      // vitesse de rotation possible : forte à l'arrêt et en marchant, faible au galop (il prend son virage large)
      const wMax = catSpd < 1 ? 3.4 : catSpd < 5 ? 4.6 : catSpd < 10 ? 3.4 : catSpd < 30 ? 2.1 : 1.5;
      const turn = Math.max(-wMax * dt, Math.min(wMax * dt, d));
      const a = Math.atan2(catHead.x, catHead.z) + turn; catHead.set(Math.sin(a), 0, Math.cos(a));
      catTurnW = turn / Math.max(dt, 1e-4); catTurnWant = d; catStop = !want || Math.abs(d) > 2.2;
      // il ralentit pour tourner : à l'arrêt il pivote sur place avant de partir ; lancé, un demi-tour le fait freiner
      const ad = Math.abs(d), align = catSpd < 6 ? (ad > 1.2 ? 0 : 1 - ad / 1.6) : Math.max(.25, Math.min(1, (Math.cos(ad) + .5) / 1.3));
      const tgt = want ? gaitV * align : 0;
      const fast = want && catSpd > gaitV + 2; // élan d'une réception : il s'use en douceur
      // touches lâchées : il s'arrête net, d'autant plus fort qu'il va vite (sprint : ~0,6 s au lieu de 2,2)
      const rate = !want ? 25 + 3 * catSpd : tgt > catSpd ? (sprint ? 34 : catSpd < TROT_SPEED ? 12 : 22) : fast ? (catSpd - gaitV) * 2.2 : catSpd > 15 ? 26 : 14;
      catSpd = tgt > catSpd ? Math.min(tgt, catSpd + rate * dt) : Math.max(tgt, catSpd - rate * dt);
      v.x = catHead.x * catSpd; v.z = catHead.z * catSpd;
      }
      // en marchant, on s'arrête au bord au lieu de tomber (pour sauter, Espace ; pour se laisser tomber, courir) ;
      // en tendant le lance-pierre aussi, toujours : on recule sans voir le vide (la mer compte comme du vide)
      if ((sling || (runK < .5 && !sprint)) && !groundMover) {
        const hv = Math.hypot(v.x, v.z);
        if (hv > .5) {
          const fx = p.x + v.x / hv * (R * .7), fz = p.z + v.z / hv * (R * .7), feet = p.y - R;
          const supported = (feet < .3 && !(sling && Math.max(Math.abs(fx), Math.abs(fz)) > ISL - .3)) || RAMPS.some(r => fx > r.x0 && fx < r.x1 && fz > r.z0 && fz < r.z1 && Math.abs(rampH(r, fx, fz) - feet) < 1.2) || B.some(b => !b.noCol && b.min.x <= fx && b.max.x >= fx && b.min.z <= fz && b.max.z >= fz && b.max.y <= feet + .3 && b.max.y >= feet - 1.2);
          if (!supported) { v.x = 0; v.z = 0; }
        }
      }
    } else if (!wallRun) {
      // poussée en l'air : forte au bout de la laine ; sans corde, elle ne sert qu'à se diriger et ne fait plus
      // accélérer au-delà de la vitesse de sprint (avant, un saut en courant faisait passer de 65 à 100 km/h)
      if (anchor) v.addScaledVector(wish, 20 * dt);
      else if (v.x * wish.x + v.z * wish.z < RUN_SPRINT) v.addScaledVector(wish, 13 * dt);
      // air control : sans corde, la trajectoire s'infléchit doucement vers la direction voulue, sans perdre de vitesse
      const hsA = Math.hypot(v.x, v.z);
      if (T - vaultT < .5) { // enjambée en cours : une fois au-dessus de l'obstacle, on s'avance dessus (en suivant une voiture)
        if (vaultB && p.y - R > vaultB.max.y - .15) {
          const mv = vaultB.vel || ZV, b = vaultB; // vers le point le plus proche sur le dessus (un peu à l'intérieur)
          const tx = Math.min(b.max.x - .6, Math.max(b.min.x + .6, p.x)) - p.x, tz = Math.min(b.max.z - .6, Math.max(b.min.z + .6, p.z)) - p.z, td = Math.hypot(tx, tz);
          const sp = td > .05 ? Math.min(7, td * 9) / td : 0;
          v.x = mv.x + tx * sp; v.z = mv.z + tz * sp;
        }
      }
      else if (!anchor && !zipHit && hsA < 20 && T - lastGroundT < 2.5) {
        // petit saut (pas un vol lancé) : contrôle franc pour viser une plateforme, et on freine si on lâche les touches
        if (wish.lengthSq() > 0) { const tg = Math.max(9, hsA); v.x += (wish.x * tg - v.x) * Math.min(1, 4 * dt); v.z += (wish.z * tg - v.z) * Math.min(1, 4 * dt); }
        else { v.x *= 1 - Math.min(1, 2.5 * dt); v.z *= 1 - Math.min(1, 2.5 * dt); }
      } else if (!anchor && wish.lengthSq() > 0) {
        const hs = Math.hypot(v.x, v.z);
        if (hs > 4) {
          const h = new V3(v.x / hs, 0, v.z / hs);
          if (h.dot(wish) > -.5) { h.lerp(wish, Math.min(1, 1.1 * dt)).normalize(); v.x = h.x * hs; v.z = h.z * hs; } // en arrière : on freine seulement
        }
      }
      // élan : la corde accélère le héros dans le sens où il va
      if (anchor && v.lengthSq() > 4) v.addScaledVector(v.clone().normalize(), (v.y < 0 ? 13 : 11) * dt); // en descente on prend de la vitesse, en remontant on la rend, comme un vrai pendule
      v.multiplyScalar(1 - .06 * dt);
    }
  }
  if (relPushT > 0) { const k = Math.min(dt, relPushT); relPushT -= dt; v.addScaledVector(relPushD, 36 * k); } // 9 m/s étalés sur 0,25 s
  p.addScaledVector(v, dt);
  if (anchor && anchorB) anchor.copy(anchorB.ctr).add(anchorOff); // laine collée à un objet qui bouge
  if (sling) slingStep();
  if (anchor) {
    const to = anchor.clone().sub(p), Lw = to.length(), hb = Lw > 2 && raycast(p, to.multiplyScalar(1 / Lw), Lw);
    if (hb && hb.t < Lw - 1.2) { anchor = hb.point.addScaledVector(hb.n, .4); anchorB = null; ropeL = Math.min(ropeL, hb.t + .4); ropeT = Math.min(ropeT, ropeL); }
  }
  if (anchor) {
    const d = p.clone().sub(anchor), L = d.length();
    if (L > ropeL) { // laine un peu élastique : elle s'étire (1,8 m au plus) et rappelle en amortissant, sans à-coup
      d.multiplyScalar(1 / L); const ex = L - ropeL, vr = v.dot(d);
      v.addScaledVector(d, -(ex * 150 + Math.max(0, vr) * 22) * dt); // amorti presque critique : pas de rebond
      if (ex > 1.8) { p.copy(anchor).addScaledVector(d, ropeL + 1.8); if (vr > 0) v.addScaledVector(d, -vr); }
    }
    // le bas de l'arc reste à ~6,5 m du sol (étirement compris) : on passe au-dessus des voitures, on ne racle pas la rue
    // pendule : le fil garde sa longueur pendant l'arc (avant, il se raccourcissait de 4 m/s et hissait le chat jusqu'au toit)
    // C maintenu pendant l'arc : on laisse filer le fil, le chat plonge jusqu'à ~3 m et frôle les voitures ;
    // en relâchant, le fil se raccourcit et le remonte en douceur
    const dip = keys.KeyC && mode === 'play' && !grounded;
    if (dip && !dipOn) { dipOn = true; sfx.release(); } else if (!dip) dipOn = false;
    if (dip) { // près du sol, le fil ne laisse jamais de mou : il se tend et rattrape le chat au lieu de le laisser s'écraser
      const dA = p.distanceTo(anchor); if (p.y < 7 && v.y < 0 && dA < ropeL) ropeL = Math.max(ropeT * .5, dA);
    }
    ropeT = Math.max(Math.min(dip && p.y > 4 && ropeL < ropeT + .5 ? ropeT + 14 * dt : ropeT, anchor.y - (dip ? 4 : 6.5)), 5); /* 4 m + étirement du fil : le bas passe vers 2,5-3 m */
    ropeRV += (16 - ropeRV) * Math.min(1, dt * 3);
    ropeL = Math.max(ropeT, ropeL - ropeRV * dt); // rétraction qui monte jusqu'à 16 m/s : on est tiré, pas téléporté
    if (anchor.y < p.y - 1) webOff(false);
    // aide de couloir : l'arc reste dans l'axe de la rue ; la vitesse qui part de côté vers la façade d'accroche est freinée
    // (le fil tirait le chat en travers et le collait au mur)
    if (anchor && p.y > 6 && !swTurn) {
      const rx = -swF.z, rz = swF.x, side = Math.sign((anchor.x - p.x) * rx + (anchor.z - p.z) * rz), lat = (v.x * rx + v.z * rz) * side;
      if (lat > 0) { const k = lat * Math.min(1, 12 * dt) * side; v.x -= rx * k; v.z -= rz * k; }
    }
  }
  const vyPre = v.y, hsPre = Math.hypot(v.x, v.z), airPre = !grounded;
  collide(dt);
  if (grounded) lastGroundT = T;
  // réception lancée (toit, rue) : le chat roule et repart en courant au lieu de piler ; une partie de la chute part en avant
  if (grounded && airPre && hsPre > 14 && !sliding && mode === 'play') {
    const keep = Math.min(70, hsPre + Math.min(10, Math.max(0, -vyPre - 12) * .25)), hs = Math.hypot(v.x, v.z) || 1;
    v.x = v.x / hs * keep; v.z = v.z / hs * keep; rollT = T; rollBig = vyPre < -30; // (grosse chute, plus de ~11 m ; en dessous, même après un saut chargé, il se reçoit sur ses pattes)
  }
  // enjambée : en poussant contre un obstacle bas (clim, voiture, muret…), on monte dessus d'un petit bond
  if (bumpB && !bumpB.ped && !bumpB.guard && !anchor && !zipHit && !sling && !ledge && T - lastGroundT < .15 && T - vaultT > .4 && wish.dot(bumpN) < -.5) {
    const rise = bumpB.max.y - (p.y - R);
    if (rise > .35 && rise < 3) { vaultT = T; moveHoldT = 0; v.y = Math.sqrt(2 * 40 * (rise + .35)); const mv = bumpB.vel || ZV; vaultN = bumpN.clone(); vaultB = bumpB; v.x = mv.x + (v.x - mv.x) * .3; v.z = mv.z + (v.z - mv.z) * .3; v.addScaledVector(bumpN, -4.5); if (rise > 1.2) sfx.jump(); } // juste assez haut ; sur une voiture, on part avec sa vitesse
  }
  tryLedge(dt, wish);
  // au bout de la laine, on frôle une façade : le héros y pose les pieds et court dessus en gardant le balancement
  // (petite poussée le long du mur) ; dès qu'on s'en écarte, ça s'arrête tout seul
  if (anchor && !grounded) {
    const wn = wallN || nearWall(.9);
    const t = wn && v.clone().addScaledVector(wn, -v.dot(wn)), ts = t ? t.length() : 0;
    if (ts > 4) { v.addScaledVector(t, 10 * dt / ts); v.addScaledVector(wn, -2 * dt); swingWallT = T; swingWallN = wn; } // on reste plaqué tant qu'on court
  }
  // réception : C appuyé juste avant (ou maintenu) → on glisse aussitôt, sans perdre l'élan de la chute
  if (grounded && !wasGrounded && (T - slideBufT < .4 || keys.KeyC)) {
    slide();
  }
  wasGrounded = grounded;
  if (grounded && anchor && v.length() < 4) webOff(false);
  // clic maintenu : on lâche seul en haut de l'arc (passé devant l'accroche, en montant), puis on se raccroche seul
  // quand on commence à redescendre : des arcs courts enchaînés au lieu d'un seul long treuil
  if (webHeld && mode === 'play') {
    if (anchor && !anchorB) {
      const hx = v.x, hz = v.z, hs = Math.hypot(hx, hz), ox = p.x - anchor.x, oz = p.z - anchor.z;
      const ahead = hs > 6 ? (ox * hx + oz * hz) / hs : 0, ang = Math.atan2(Math.max(0, ahead), anchor.y - p.y);
      if (v.y > 1 && ang > .7 && T - ropeT0 > .6) { softRel = true; webOff(true); softRel = false; }
      else if (!swTurn && turnIntent() > .6 && T - ropeT0 > .3) { webOff(true); webCdT = T - WEB_CD + .12; } // on regarde une autre rue : on lâche et on s'y raccroche vite
      else if (v.lengthSq() < 9 && T - ropeT0 > 1.2) webOff(false); // pendu sans élan (contre un mur) : on lâche
    } else if (!anchor && !zipHit && !sling && !grounded && (v.y < -1 || turnIntent() > .6) && T - webCdT > (turnIntent() > .6 ? .12 : .45)) webOn();
  }
  // vitesse max : au-delà de 50 m/s (180 km/h) l'air freine de plus en plus, plafond dur à 72 m/s (≈ 260 km/h)
  const s = v.length();
  const sFree = T - zipCdT < 1.2 ? 70 : T - diveOutT < 1.6 ? 62 : 50; // juste après un coup de laine ou une sortie de plongée, l'air freine plus tard : on garde l'élan gagné
  if (s > sFree) v.multiplyScalar(Math.max(0, 1 - (s - sFree) * .045 * dt));
  const s2 = v.length(); if (s2 > 72) v.multiplyScalar(72 / s2);
}

