// ---------- une ville qui réagit, et des événements dans le ciel ----------
// · voitures et passants tangibles : on bute dessus, on peut monter sur le toit d'une voiture (elle nous emporte),
//   un passant percuté à pleine vitesse tombe puis se relève ;
// · une voiture freine et klaxonne quand le héros se pose (ou reste) devant elle ;
// · au coucher du soleil, des montgolfières décollent du parc et dérivent au-dessus de la ville ;
// · un dirigeable tourne lentement autour de l'île, avec un écran géant sur chaque flanc.
// Les montgolfières et le dirigeable sont tangibles aussi : on s'y pose, on y accroche la laine (elle les suit).

// --- objets mobiles tangibles : des boîtes ajoutées à B, déplacées à chaque image (avec leur vitesse, pour nous emporter)
const movers = [];
function mover(hx, hy, hz) {
  const b = { min: new V3(0, -900, 0), max: new V3(0, -900, 0), c: new THREE.Color('#888'), vel: new V3(), ctr: new V3(0, -900, 0), half: new V3(hx, hy, hz), on: false };
  B.push(b); movers.push(b); return b;
}
function placeMover(b, x, y, z, dt, hx, hy, hz) {
  if (hx !== undefined) b.half.set(hx, hy, hz);
  if (b.on && dt > 0) { b.vel.set((x - b.ctr.x) / dt, (y - b.ctr.y) / dt, (z - b.ctr.z) / dt); if (b.vel.lengthSq() > 120 * 120) b.vel.set(0, 0, 0); }
  else b.vel.set(0, 0, 0);
  b.ctr.set(x, y, z); b.min.copy(b.ctr).sub(b.half); b.max.copy(b.ctr).add(b.half); b.on = true;
}
function ellipsoid(rx, ry, rz) { const e = { on: false, m: new THREE.Matrix4(), inv: new THREE.Matrix4(), r: new V3(rx, ry, rz), vel: new V3(), last: new V3(), has: false }; ELL.push(e); return e; }
const eTmp = new V3();
function placeEll(e, obj, dt) { // obj : Object3D dont la matrice monde est à jour
  e.m.copy(obj.matrixWorld); e.inv.copy(e.m).invert(); eTmp.setFromMatrixPosition(e.m);
  if (e.has && dt > 0) e.vel.subVectors(eTmp, e.last).multiplyScalar(1 / dt); else e.vel.set(0, 0, 0);
  e.last.copy(eTmp); e.has = true; e.on = true;
}
function parkEll(e) { e.on = false; e.has = false; e.vel.set(0, 0, 0); }
function parkMover(b) { b.on = false; b.vel.set(0, 0, 0); b.ctr.set(0, -900, 0); b.min.set(0, -900, 0); b.max.set(0, -900, 0); }

// --- voitures et passants : un petit groupe de boîtes recyclées, posées sur ceux qui sont près du héros
const CAR_POOL = [], PED_POOL = [];
for (let i = 0; i < 48; i++) {
  const b = mover(1.15, 1.15, 2.2);
  b.hit = (vin) => { const cr = b.car; if (!cr) return; if (vin > 18) { cr.cur = 0; cr.stopT = T + 2.5; if (cr.kind === 'velo') sonnette(0); else honk(0, true, cr); } };
  CAR_POOL.push(b);
}
for (let i = 0; i < 36; i++) {
  const b = mover(.42, 1.3, .42);
  b.hit = (vin) => {
    const pd = b.ped; if (!pd || pd.fallT || vin < 16) return;
    pd.fallT = 2.2; pd.watch = 0; popAtHero(['OUPS!', 'AÏE!', 'HÉ!'][Math.floor(Math.random() * 3)], 'pk'); play('land', .3, 1.4);
  };
  PED_POOL.push(b);
}
const carPos = (cr, out) => { const lane = cr.d * cr.voie; return cr.rd.ax === 'z' ? out.set(cr.rd.c - lane, 0, cr.s) : out.set(cr.s, 0, cr.rd.c + lane); };
const cTmp = new V3();
function sonnette(d) { // sonnette de vélo : deux coups clairs
  const vol = .07 * Math.max(.15, 1 - d / 45); for (const t of [0, .16]) { tn(2350, .5, vol, 'sine', t); tn(3520, .3, vol * .5, 'sine', t); }
}
function honk(d, short, cr) { // vrais klaxons (07) ; chaque véhicule garde le sien, un peu plus grave ou plus aigu que les autres
  const vol = .5 * Math.max(.12, 1 - d / 55), n = cr ? cars.indexOf(cr) : 0, ton = .93 + n % 7 * .025, gros = cr && (cr.kind === 'truck' || cr.kind === 'bus');
  if (gros) { play('klaxon3', vol * 1.1, ton * .86); if (!short) play('klaxon3', vol, ton * .86, .62); }
  else if (!short && n % 2) play('klaxon2', vol, ton);
  else play('klaxon1', vol, ton);
}
// --- feux tricolores à chaque carrefour : les avenues nord-sud et est-ouest passent à tour de rôle (cycle de 18 s)
// vague verte : les carrefours sont décalés en damier d'un demi-cycle. Un véhicule qui roule à ~12 m/s
// (94 m entre deux carrefours en 8 s) retrouve le vert à chaque carrefour, dans les deux sens de circulation.
const LIGHT_CYCLE = 16, G_END = 6.6, Y_END = 7.8, HALF = LIGHT_CYCLE / 2; // axe z : vert 0–6,6, orange jusqu’à 7,8, rouge ensuite (un instant de rouge partout avant l’autre axe)
const phaseAt = (ax, i, j, t) => { // temps dans le cycle du feu (i, j) pour l'axe ax
  const off = ((i + j) & 1) * HALF + (ax === 'x' ? HALF : 0);
  return ((t - off) % LIGHT_CYCLE + LIGHT_CYCLE) % LIGHT_CYCLE;
};
function lightAt(ax, i, j, t = T) { const q = phaseAt(ax, i, j, t); return q < G_END ? 'g' : q < Y_END ? 'y' : 'r'; }
function untilGreen(ax, i, j, t = T) { const q = phaseAt(ax, i, j, t); return q < G_END ? 0 : LIGHT_CYCLE - q; }
const crossC = { z: ROADS.filter(r => r.ax === 'x').map(r => r.c).sort((a, b) => a - b), x: ROADS.filter(r => r.ax === 'z').map(r => r.c).sort((a, b) => a - b) };
// poteaux aux coins (deux par carrefour), chacun avec un feu pour chaque sens de circulation
const XS = []; for (const cx of crossC.x) for (const cz of crossC.z) XS.push([cx, cz]);
const lightPole = inst(new THREE.BoxGeometry(.35, 6.4, .35), toon(0x2a2250), XS.length * 2);
const lightBox = inst(new THREE.BoxGeometry(.8, 2.2, .8), toon(0x1c1530), XS.length * 4, 1.15);
const lightLamp = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .5, .86), new THREE.MeshBasicMaterial({ color: 0xffffff }), XS.length * 4);
lightLamp.frustumCulled = false; scene.add(lightLamp);
const LC = { g: new THREE.Color('#5cff7a'), y: new THREE.Color('#ffd23f'), r: new THREE.Color('#ff3a4a') };
{
  let i = 0, j = 0;
  for (const [cx, cz] of XS) for (const s of [1, -1]) {
    const x = cx + s * 12.6, z = cz + s * 12.6;
    lightPole.set(i++, PO.set(x, 3.2, z), QT.identity(), SC.set(1, 1, 1));
    // feu tourné vers les véhicules de l'avenue nord-sud (axe z), puis vers ceux de l'avenue est-ouest (axe x)
    for (const ax of ['z', 'x']) {
      const ox = ax === 'x' ? 0 : -s * .6, oz = ax === 'z' ? 0 : -s * .6;
      lightBox.set(j, PO.set(x + ox, 6.6, z + oz), QT.identity(), SC.set(1, 1, 1));
      M4.compose(PO.set(x + ox, 6.6, z + oz), QT.identity(), SC.set(1, 1, 1)); lightLamp.setMatrixAt(j, M4); lightLamp.setColorAt(j, LC.g);
      j++;
    }
  }
  lightPole.done(); lightBox.done(); lightLamp.instanceMatrix.needsUpdate = true;
}
let lightT = -9;
const XSI = XS.map(([cx, cz]) => [crossC.x.indexOf(cx), crossC.z.indexOf(cz)]);
function updateLights() {
  if (T - lightT < .2) return; lightT = T;
  // la lampe monte (rouge en haut, vert en bas) et change de couleur
  let j = 0;
  XS.forEach(([cx, cz], n) => { const [ii, jj] = XSI[n]; for (const s of [1, -1]) {
    const x = cx + s * 12.6, z = cz + s * 12.6;
    for (const ax of ['z', 'x']) {
      const st = lightAt(ax, ii, jj), ox = ax === 'x' ? 0 : -s * .6, oz = ax === 'z' ? 0 : -s * .6;
      M4.compose(PO.set(x + ox, 6.6 + (st === 'r' ? .65 : st === 'g' ? -.65 : 0), z + oz), QT.identity(), SC.set(1, 1, 1));
      lightLamp.setMatrixAt(j, M4); lightLamp.setColorAt(j, LC[st]); j++;
    }
  } });
  lightLamp.instanceMatrix.needsUpdate = true; lightLamp.instanceColor.needsUpdate = true;
}
// --- flux : chaque véhicule a sa vitesse réelle (cur) ; il freine pour un feu rouge, pour celui de devant, pour le héros
const lanes = new Map();
function flowTraffic(dt) {
  lanes.clear();
  for (const cr of cars) { const key = ROADS.indexOf(cr.rd) * 4 + (cr.d > 0 ? 1 : 0) + (cr.kind === 'velo' ? 2 : 0); /* les vélos ont leur propre file */ let L = lanes.get(key); if (!L) lanes.set(key, L = []); L.push(cr); }
  for (const L of lanes.values()) {
    L.sort((a, b) => b.s * b.d - a.s * a.d); // le premier de la file en tête
    for (let k = 0; k < L.length; k++) {
      const cr = L[k], d = cr.d, half = cr.dim.L / 2, ax = cr.rd.ax;
      if (cr.cur === undefined) cr.cur = cr.sp;
      let want = cr.sp * (cr.heroCap ?? 1);
      // feu : prochaine ligne d'arrêt devant soi
      // prochain carrefour devant soi : ligne d'arrêt, et état de son feu
      if (cr.ri === undefined) cr.ri = crossC[ax === 'z' ? 'x' : 'z'].indexOf(cr.rd.c);
      const cs = crossC[ax]; let D = 1e9, ci = -1;
      for (let q = 0; q < cs.length; q++) { const dd = (cs[q] - d * (14.5 + half) - cr.s) * d; if (dd > -.3 && dd < D) { D = dd; ci = q; } }
      if (ci >= 0 && D < 95) {
        const li = ax === 'z' ? cr.ri : ci, lj = ax === 'z' ? ci : cr.ri, st = lightAt(ax, li, lj);
        const brakeD = cr.cur * cr.cur / 16 + 1;
        if (st !== 'g' && !(st === 'y' && D < brakeD * .6)) want = Math.min(want, Math.sqrt(2 * 8 * Math.max(0, D - .3))); // rouge : on s'arrête à la ligne
        // conduite souple : si on arriverait au rouge, on lève le pied pour arriver quand ça passe au vert
        const tArr = D / Math.max(cr.cur, 4), stArr = lightAt(ax, li, lj, T + tArr);
        if (stArr !== 'g' && D > 6) { const wait = untilGreen(ax, li, lj, T + tArr) + tArr; want = Math.min(want, Math.max(4, D / wait)); }
      }
      // véhicule de devant (on ne le colle pas)
      if (k > 0) {
        const ld = L[k - 1], gap = (ld.s - cr.s) * d - half - ld.dim.L / 2;
        if (gap < 40) want = Math.min(want, Math.max(0, gap - 2.2) * 1.6 + (ld.cur || 0) * .6 * Math.min(1, gap / 8));
      }
      cr.cur = want < cr.cur ? Math.max(want, cr.cur - 16 * dt) : Math.min(want, cr.cur + 5 * dt);
      cr.go = cr.cur / cr.sp;
      cr.waitT = cr.cur < .5 ? (cr.waitT || 0) + dt : 0;
    }
  }
}
function updateTraffic(dt) {
  updateLights(); flowTraffic(dt);
  // voitures proches : collision, freinage et klaxon si le héros est devant
  for (const cr of cars) {
    carPos(cr, cTmp);
    const fx = cr.rd.ax === 'z' ? 0 : cr.d, fz = cr.rd.ax === 'z' ? cr.d : 0;
    const dx = p.x - cTmp.x, dz = p.z - cTmp.z;
    if (Math.abs(dx) > 70 || Math.abs(dz) > 70) { cr.heroCap = 1; continue; }
    const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx), half = cr.dim.L / 2, hw = cr.dim.W / 2;
    const block = mode === 'play' && p.y < 4.6 && ahead > half - .7 && ahead < half + 14 && side < hw + 1.7;
    const stopped = cr.stopT && T < cr.stopT;
    // héros juste à côté, dans la rue : la voiture ralentit (on peut monter dessus sans courir après)
    const beside = mode === 'play' && p.y < 4.6 && Math.abs(ahead) < half + 5 && side < hw + 4.4;
    cr.heroCap = (block || stopped) ? 0 : beside ? .3 : 1;
    // bouchon qui dure : un petit coup de klaxon de temps en temps
    if (cr.waitT > 5 && !block && Math.random() < dt * .15 && T - (cr.honkT || -9) > 6) { cr.honkT = T; if (cr.kind !== 'velo') honk(Math.hypot(dx, dz) + 10, true, cr); }
    if (block && T - (cr.honkT || -9) > 3.5) { cr.honkT = T; const vl = cr.kind === 'velo'; if (vl) sonnette(Math.hypot(dx, dz)); else honk(Math.hypot(dx, dz), false, cr); if (T - (cr.popT || -9) > 6) { cr.popT = T; popAtHero(vl ? 'DRING!' : 'TÛT TÛT!', 'pk'); } }
    cr.near = T; // boîte solide : la même tant que la voiture reste proche (sinon on tomberait du toit)
    let b = cr.box;
    if (!b) { b = CAR_POOL.find(o => !o.car); if (b) { b.car = cr; cr.box = b; b.on = false; } }
    const along = cr.rd.ax === 'z', D = cr.dim;
    if (b) { const hh = D.capot ? D.capot / 2 : (D.y0 + D.H) / 2; placeMover(b, cTmp.x, hh, cTmp.z, dt, along ? D.W / 2 : D.L / 2, hh, along ? D.L / 2 : D.W / 2); }
    if (D.toit) { // l'habitacle a sa boîte : on se pose sur le capot, le toit ou le coffre
      let c = cr.box2; if (!c) { c = CAR_POOL.find(o => !o.car); if (c) { c.car = cr; cr.box2 = c; c.on = false; } }
      if (c) { const [h, a, e] = D.toit, m = (a + e) / 2, l = (e - a) / 2; const w = D.toit[3] || .92; placeMover(c, cTmp.x + fx * m, h / 2, cTmp.z + fz * m, dt, along ? w : l, h / 2, along ? l : w); }
    }
  }
  for (const b of CAR_POOL) if (b.car && b.car.near !== T) { b.car.box = b.car.box2 = null; b.car = null; parkMover(b); }
  // passants proches
  for (const pd of peds) {
    if (pd.x === undefined || Math.abs(p.x - pd.x) > 40 || Math.abs(p.z - pd.z) > 40) continue;
    pd.near = T; let b = pd.box;
    if (!b) { b = PED_POOL.find(o => !o.ped); if (!b) continue; b.ped = pd; pd.box = b; b.on = false; }
    if (pd.fallT) placeMover(b, pd.x, CURB + .45, pd.z, dt, .6, .45, .6); else placeMover(b, pd.x, CURB + 1.3, pd.z, dt, .42, 1.3, .42);
  }
  for (const b of PED_POOL) if (b.ped && b.ped.near !== T) { b.ped.box = null; b.ped = null; parkMover(b); }
}

// --- montgolfières : enveloppe à rayures (lathe), nacelle en osier, cordes, brûleur qui crache une flamme
const BALLOON_C = [['#ff4f8b', '#ffd23f'], ['#5ff6ff', '#6b3fa0'], ['#ff8a3d', '#f2e6ff'], ['#9be564', '#2f5f9e'], ['#e0533d', '#ffd23f'], ['#f2e6ff', '#5b4bc4']];
const ENV_PTS = [[.01, 0], [1.6, .5], [3.6, 2.4], [5.6, 5.6], [6.4, 8.6], [6.1, 11.4], [4.6, 13.8], [2.4, 15.2], [.01, 15.7]];
const envGeo = (() => { const g = new THREE.LatheGeometry(new THREE.SplineCurve(ENV_PTS.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(30), 24); g.computeVertexNormals(); return g; })();
const stripeTex = (a, b) => {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 8; const x = cv.getContext('2d');
  for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect(i * 256 / 12, 0, 256 / 12 + 1, 8); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; return t;
};
const balloons = [];
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
for (let i = 0; i < 6; i++) {
  const [ca, cb] = BALLOON_C[i];
  const g = new THREE.Group();
  const env = inked(new THREE.Mesh(envGeo, new THREE.MeshToonMaterial({ color: 0xffffff, map: stripeTex(ca, cb), gradientMap: grad })), 1.04);
  env.position.y = 3.2; g.add(env);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.2, 1.4, 12, 1, true), toon(new THREE.Color(cb)));
  skirt.position.y = 3.6; g.add(skirt);
  const basket = inked(new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 2.2), toon(0x8a5a32)), 1.08); basket.position.y = -2; g.add(basket);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(2.4, .25, 2.4), toon(0x5a3a22)); rim.position.y = -1.2; g.add(rim);
  for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 4.6, 4), toon(0x3a2d55));
    r.position.set(a * 1.3, 1.1, c * 1.3); r.rotation.set(c * .1, 0, -a * .1); g.add(r);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(.45, 1.8, 8), flameMat); flame.position.y = 1.6; g.add(flame);
  g.traverse(o => { if (o.isMesh && o.material !== flameMat && o.material !== inkMat) o.castShadow = true; });
  g.visible = false; scene.add(g);
  balloons.push({ g, flame, env: mover(5.8, 6.5, 5.8), envE: ellipsoid(6.3, 7.85, 6.3), envC: (() => { const o = new THREE.Object3D(); o.position.y = 11; g.add(o); return o; })(), bask: mover(1.15, .8, 1.15), sx: PARK.cx + (i % 3 - 1) * 26, sz: PARK.cz + (i < 3 ? -18 : 18),
    alt: 85 + i * 17, ph: i * 1.7, delay: i * .025 });
}
// fenêtre « coucher du soleil » du cycle (de ~17 h à ~20 h) : les ballons montent, dérivent, puis redescendent
const WIND = new V3(1, 0, .45).normalize();
function updateBalloons(dt) {
  const s = ((dayPh - .84) % 1 + 1) % 1, LEN = .27;
  for (const bl of balloons) {
    const k = (s - bl.delay) / (LEN - bl.delay - .02);
    if (k < 0 || k > 1) { bl.g.visible = false; parkMover(bl.env); parkMover(bl.bask); parkEll(bl.envE); continue; }
    const up = Math.min(1, k / .18), down = Math.min(1, (1 - k) / .16), e = t => t * t * (3 - 2 * t);
    const h = e(Math.min(up, down)), drift = Math.sin(k * Math.PI) * 340; // part avec le vent puis revient se poser au parc
    const x = bl.sx + WIND.x * drift + Math.sin(T * .1 + bl.ph) * 8, z = bl.sz + WIND.z * drift + Math.cos(T * .08 + bl.ph) * 8;
    // jamais à travers un immeuble : monte au-dessus des toits qu'il survole (vite), redescend doucement après
    let roof = 0; for (const b of B) if (!b.vel && b.max.y > roof && b.min.x - 9 < x && b.max.x + 9 > x && b.min.z - 9 < z && b.max.z + 9 > z) roof = b.max.y;
    bl.roof = Math.max(roof, (bl.roof || 0) + (roof - (bl.roof || 0)) * Math.min(1, dt * .4));
    const y = Math.max(2 + h * bl.alt, bl.roof + 5) + Math.sin(T * .5 + bl.ph) * 1.2;
    bl.g.visible = true; bl.g.position.set(x, y, z); bl.g.rotation.y = T * .03 + bl.ph;
    const burn = Math.sin(T * 1.3 + bl.ph * 3) > .55 || up < 1; // le brûleur s'allume par à-coups (et pendant la montée)
    bl.flame.visible = burn; bl.flame.scale.set(1, .8 + Math.random() * .5, 1);
    placeMover(bl.env, x, y + 11, z, dt); placeMover(bl.bask, x, y - 2, z, dt);
    bl.g.updateMatrixWorld(); placeEll(bl.envE, bl.envC, dt);
  }
}

// --- dirigeable : coque argentée, ailerons, nacelle, et un écran géant sur chaque flanc
const blimp = new THREE.Group();
{
  const hull = inked(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), toon(0x8f89b8)), 1.03, 1.08, 1.08);
  hull.scale.set(32, 9, 9); blimp.add(hull);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(7.75, 7.75, 1.2, 28, 1, true), toon(0xff4f8b)); band.rotation.z = Math.PI / 2; band.position.x = -16; band.scale.set(1, 1, 1); blimp.add(band);
  for (const [ry, rx] of [[0, 0], [0, Math.PI / 2], [0, Math.PI], [0, -Math.PI / 2]]) {
    const fin = inked(new THREE.Mesh(new THREE.BoxGeometry(7, 5.5, .5), toon(0xff4f8b)), 1.1);
    const pv = new THREE.Group(); pv.position.x = -27; pv.rotation.x = rx; fin.position.set(0, 6, 0); pv.add(fin); blimp.add(pv);
  }
  const gond = inked(new THREE.Mesh(new THREE.BoxGeometry(9, 2.4, 3.2), toon(0x3a2d7a)), 1.08); gond.position.set(2, -9.6, 0); blimp.add(gond);
  for (let k = -3; k <= 3; k++) { const w = new THREE.Mesh(new THREE.BoxGeometry(.9, .8, 3.3), new THREE.MeshBasicMaterial({ color: 0xfff2a8 })); w.position.set(2 + k * 1.2, -9.4, 0); blimp.add(w); }
}
// l'écran : un canevas redessiné (messages qui défilent, heure de la ville, anneaux pris)
const scrCv = document.createElement('canvas'); scrCv.width = 768; scrCv.height = 224;
const scrCtx = scrCv.getContext('2d'), scrTex = new THREE.CanvasTexture(scrCv);
const scrMat = new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false });
for (const s of [1, -1]) {
  const frame = new THREE.Mesh(new THREE.BoxGeometry(31, 9.6, .4), toon(0x1c1530)); frame.position.set(1, .6, s * 9.9); blimp.add(frame);
  for (const ex of [-9, 11]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, 2.2), toon(0x1c1530)); arm.position.set(ex, .6, s * 8.8); blimp.add(arm); }
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(29.6, 8.6), scrMat); scr.position.set(1, .6, s * 10.15); if (s < 0) scr.rotation.y = Math.PI; blimp.add(scr);
}
blimp.traverse(o => { if (o.isMesh && o.material !== inkMat && o.material !== scrMat) o.castShadow = true; });
scene.add(blimp);
const blimpCol = [-22, -11, 0, 11, 22].map(x => { const b = mover(Math.abs(x) > 15 ? 5 : 6, Math.abs(x) > 15 ? 6.2 : x ? 8.2 : 8.8, Math.abs(x) > 15 ? 6.2 : x ? 8.2 : 8.8); b.noCol = true; return { x, b }; }); // pour accrocher la laine
const hullE = ellipsoid(32, 9, 9), hullC = new THREE.Object3D(); blimp.add(hullC);
const gondB = mover(4.6, 1.3, 4.6); // nacelle : on peut s'y poser
const SCR_MSG = () => [
  ['NINE LINES', '#ffd23f'], ['SODA BULLE · ÇA PÉTILLE !', '#5ff6ff'], ['ANNEAUX ' + got + ' / ' + RINGS, '#ff4f8b'],
  ['IL EST ' + String(Math.floor(clockH)).padStart(2, '0') + ':' + String(Math.floor(clockH % 1 * 60)).padStart(2, '0'), '#9be564'],
  ['MÉTÉO : CIEL DE BD', '#ff8a3d'], ['SOURIEZ, VOUS VOLEZ !', '#f2e6ff'],
];
let scrT = 9;
function drawScreen(dt) {
  scrT += dt; if (scrT < .25) return; scrT = 0;
  const msgs = SCR_MSG(), [txt, col] = msgs[((Math.floor(T / 4) % msgs.length) + msgs.length) % msgs.length], x = scrCtx;
  x.fillStyle = '#120a26'; x.fillRect(0, 0, 768, 224);
  // trame de points de l'écran
  x.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 768; i += 8) for (let j = 0; j < 224; j += 8) x.fillRect(i, j, 2, 2);
  x.fillStyle = col; x.font = '110px Bangers, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.strokeStyle = '#000'; x.lineWidth = 10; x.strokeText(txt, 384, 104, 730); x.fillText(txt, 384, 104, 730);
  // bandeau qui défile en bas
  x.fillStyle = '#ff4f8b'; x.fillRect(0, 186, 768, 38);
  x.fillStyle = '#fff'; x.font = '30px Bangers, Impact, sans-serif'; x.textAlign = 'left';
  const tick = '★ ATTENTION : HÉROS EN VOL AU-DESSUS DES TOITS ★ RECORD : ' + (best ? fmt(best) : '—') + ' ★ ';
  const w = x.measureText(tick).width, off = -(T * 90 % w);
  for (let o = off; o < 768; o += w) x.fillText(tick, o, 206);
  scrTex.needsUpdate = true;
}
let blimpA = 0;
const blQ = new V3();
function updateBlimp(dt) {
  blimpA += dt * Math.PI * 2 / 320; // un tour en un peu plus de 5 min
  const R0 = 560, x = Math.cos(blimpA) * R0, z = Math.sin(blimpA) * R0, y = 235 + Math.sin(blimpA * 3) * 10;
  blimp.position.set(x, y, z); blimp.rotation.set(0, -blimpA - Math.PI / 2, Math.sin(T * .4) * .02);
  blimp.updateMatrixWorld();
  for (const c of blimpCol) { blQ.set(c.x, 0, 0).applyMatrix4(blimp.matrixWorld); placeMover(c.b, blQ.x, blQ.y, blQ.z, dt); }
  placeEll(hullE, hullC, dt);
  blQ.set(2, -9.6, 0).applyMatrix4(blimp.matrixWorld); placeMover(gondB, blQ.x, blQ.y, blQ.z, dt);
  scrMat.color.setScalar(.75 + .35 * nightAmt);
  drawScreen(dt);
}
function updateLife(dt) {
  if (dt <= 0) return;
  updateTraffic(dt); updateBalloons(dt); updateBlimp(dt); updateMetro(dt); updateSite(dt); updateBoats(dt);
}
