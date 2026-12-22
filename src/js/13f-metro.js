// ---------- métro aérien ----------
// Une boucle de viaduc au-dessus de quatre avenues (dont celle du départ), à 15 m de haut : piliers, tablier, rails,
// quatre stations avec quais et auvents. Un train de 4 voitures fait le tour, freine et s'arrête en station
// (carillon au départ). Tout est tangible : on marche sur le viaduc et les quais, on monte sur le toit du train
// (il nous emporte), on y accroche la laine.
const METRO_X0 = -P * 1.5, METRO_X1 = P * 2.5, METRO_Z0 = -P * 2.5, METRO_Z1 = P * .5; // avenues : x = -141 / 235, z = -235 / 47
const DECK = 15, DECK_W = 7, RC = 12; // dessus du tablier, largeur, rayon des virages
const MCOL = { deck: toon(0x4a4370), pil: toon(0x5b5486), rail: toon(0xc9c3e6), plat: toon(0x8a84b0), roof: toon(0xff4f8b), post: toon(0x2a2250) };

// --- tracé : rectangle aux coins arrondis (courbes de Bézier quadratiques), parcouru dans le sens horaire
const MC = [[METRO_X0, METRO_Z0], [METRO_X1, METRO_Z0], [METRO_X1, METRO_Z1], [METRO_X0, METRO_Z1]];
const mSeg = []; let mLen = 0;
for (let i = 0; i < 4; i++) {
  const a = MC[i], b = MC[(i + 1) % 4], c = MC[(i + 2) % 4];
  const d1 = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], d2 = [Math.sign(c[0] - b[0]), Math.sign(c[1] - b[1])];
  const p0 = [a[0] + d1[0] * RC, a[1] + d1[1] * RC], p1 = [b[0] - d1[0] * RC, b[1] - d1[1] * RC], p2 = [b[0] + d2[0] * RC, b[1] + d2[1] * RC];
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  mSeg.push({ k: 'l', s: mLen, L, p0, d: d1 }); mLen += L;
  const La = RC * Math.PI / 2 * .95;
  mSeg.push({ k: 'q', s: mLen, L: La, p0: p1, c: b, p1: p2 }); mLen += La;
}
function metroAt(s, out) { // position (x, z) et cap (hx, hz) à l'abscisse s
  s = ((s % mLen) + mLen) % mLen;
  let g = mSeg[mSeg.length - 1]; for (const q of mSeg) if (s < q.s + q.L) { g = q; break; }
  const t = (s - g.s) / g.L;
  if (g.k === 'l') { out.x = g.p0[0] + g.d[0] * g.L * t; out.z = g.p0[1] + g.d[1] * g.L * t; out.hx = g.d[0]; out.hz = g.d[1]; }
  else {
    const u = 1 - t;
    out.x = u * u * g.p0[0] + 2 * u * t * g.c[0] + t * t * g.p1[0]; out.z = u * u * g.p0[1] + 2 * u * t * g.c[1] + t * t * g.p1[1];
    const hx = 2 * u * (g.c[0] - g.p0[0]) + 2 * t * (g.p1[0] - g.c[0]), hz = 2 * u * (g.c[1] - g.p0[1]) + 2 * t * (g.p1[1] - g.c[1]), hl = Math.hypot(hx, hz) || 1;
    out.hx = hx / hl; out.hz = hz / hl;
  }
  return out;
}

// --- viaduc : tablier, rails, piliers (tout est dans B : on marche dessus, on s'y accroche)
const mBoxes = { deck: [], rail: [], pil: [], plat: [], roof: [], post: [] };
const mAdd = (kind, x0, z0, x1, z1, y0, y1, solid = true) => {
  mBoxes[kind].push([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0]);
  if (solid) { const b = addB(x0, z0, x1, z1, y0, y1, new THREE.Color('#4a4370')); b.metro = true; if (kind === 'rail') b.guard = true; return b; } // garde-corps : pas d'enjambée automatique
};
const crossRoads = ax => ROADS.filter(r => r.ax === ax).map(r => r.c);
for (let i = 0; i < 4; i++) {
  const a = MC[i], b = MC[(i + 1) % 4], alongX = a[1] === b[1], h = DECK_W / 2;
  const lo = Math.min(alongX ? a[0] : a[1], alongX ? b[0] : b[1]) - h, hi = Math.max(alongX ? a[0] : a[1], alongX ? b[0] : b[1]) + h, c = alongX ? a[1] : a[0];
  if (alongX) mAdd('deck', lo, c - h, hi, c + h, DECK - 1.2, DECK); else mAdd('deck', c - h, lo, c + h, hi, DECK - 1.2, DECK);
  for (const o of [-1.1, 1.1]) { // rails (décor)
    if (alongX) mAdd('rail', lo + 3, c + o - .12, hi - 3, c + o + .12, DECK, DECK + .25, false); else mAdd('rail', c + o - .12, lo + 3, c + o + .12, hi - 3, DECK, DECK + .25, false);
  }
  for (const o of [-h + .15, h - .15]) { // petits garde-corps (décor, on court jusqu'au bord sans buter)
    if (alongX) mAdd('post', lo, c + o - .1, hi, c + o + .1, DECK, DECK + .6, false); else mAdd('post', c + o - .1, lo, c + o + .1, hi, DECK, DECK + .6, false);
  }
  // piliers tous les ~26 m, jamais au milieu d'un carrefour (la circulation passe dessous)
  const cross = crossRoads(alongX ? 'z' : 'x');
  for (let u = lo + 8; u < hi - 4; u += 26) {
    if (cross.some(r => Math.abs(r - u) < 15)) continue;
    if (alongX) mAdd('pil', u - 1, c - 1, u + 1, c + 1, 0, DECK - 1.2); else mAdd('pil', c - 1, u - 1, c + 1, u + 1, 0, DECK - 1.2);
  }
}
// --- stations : au milieu de chaque côté, un quai de chaque côté de la voie, auvent rose sur poteaux, panneau
const ST_NAMES = ['LES TOURS', 'LE PORT', 'LES HALLES', 'LE PARC'];
const stations = [];
{
  const tmp = {};
  for (let i = 0; i < 4; i++) {
    const g = mSeg[i * 2], sMid = g.s + g.L / 2; metroAt(sMid, tmp);
    stations.push({ s: sMid, name: ST_NAMES[i], x: tmp.x, z: tmp.z, hx: tmp.hx, hz: tmp.hz });
    const alongX = Math.abs(tmp.hx) > .5, HL = 20;
    for (const sd of [-1, 1]) {
      const off = sd * (DECK_W / 2 + 2.2);
      const px = alongX ? tmp.x : tmp.x + off, pz = alongX ? tmp.z + off : tmp.z;
      const ex = alongX ? HL : 2.2, ez = alongX ? 2.2 : HL;
      mAdd('plat', px - ex, pz - ez, px + ex, pz + ez, DECK - 1.2, DECK + .35);
      mAdd('roof', px - ex, pz - ez, px + ex, pz + ez, DECK + 6.2, DECK + 6.6);
      for (const q of [-HL + 2, 0, HL - 2]) {
        const qx = alongX ? px + q : px + sd * 1.6, qz = alongX ? pz + sd * 1.6 : pz + q;
        mAdd('post', qx - .2, qz - .2, qx + .2, qz + .2, DECK + .35, DECK + 6.2);
      }
    }
  }
}
// --- escaliers : de chaque quai, une volée descend jusqu'au trottoir, le long de la rue (palier en haut)
// elle part vers l'extérieur ou vers le milieu de la station, du côté où elle ne tombe pas dans un carrefour
const stairSteps = [], stairBeams = [];
{
  const RUN = 26, TOP = DECK + .35, NS = 50, L0 = DECK_W / 2 + 4.4, LA = L0 + .5, LB = L0 + 3, ang = Math.atan2(TOP - CURB, RUN);
  for (const st of stations) {
    const alongX = Math.abs(st.hx) > .5, A = alongX ? st.x : st.z, C = alongX ? st.z : st.x, crosses = crossC[alongX ? 'x' : 'z'];
    const free = (u0, u1) => crosses.every(c => Math.max(u0, u1) < c - 8.8 - A || Math.min(u0, u1) > c + 8.8 - A);
    for (const sd of [-1, 1]) {
      const e = sd, uTop = e * 14; let dir = e;
      if (!free(uTop, uTop + dir * (RUN + 2))) dir = -e;
      const uBot = uTop + dir * RUN, la0 = C + sd * LA, la1 = C + sd * LB, l0 = Math.min(la0, la1), l1 = Math.max(la0, la1);
      const W = (u, l) => alongX ? [A + u, l] : [l, A + u];
      // palier (tangible) qui relie le quai au haut des marches
      const pu0 = Math.min(uTop, uTop - dir * 6), pu1 = Math.max(uTop, uTop - dir * 6), pl0 = Math.min(C + sd * L0, la1), pl1 = Math.max(C + sd * L0, la1);
      (alongX ? mAdd('plat', A + pu0, pl0, A + pu1, pl1, DECK - 1.2, TOP) : mAdd('plat', pl0, A + pu0, pl1, A + pu1, DECK - 1.2, TOP)).guard = true; // pas d'enjambée en arrivant en haut
      // garde-corps du palier : au bout (côté opposé aux marches) et le long du bord extérieur
      const ue = uTop - dir * 6, ue0 = Math.min(ue, ue - dir * .25), ue1 = Math.max(ue, ue - dir * .25), lo0 = Math.min(la1, la1 + sd * .25), lo1 = Math.max(la1, la1 + sd * .25);
      if (alongX) { mAdd('rail', A + ue0, pl0, A + ue1, pl1, TOP, TOP + 1.2); mAdd('rail', A + pu0, lo0, A + pu1, lo1, TOP, TOP + 1.2); }
      else { mAdd('rail', pl0, A + ue0, pl1, A + ue1, TOP, TOP + 1.2); mAdd('rail', lo0, A + pu0, lo1, A + pu1, TOP, TOP + 1.2); }
      // rampe de marche (physique) : du bas (trottoir) au haut (palier)
      const u0 = A + Math.min(uTop, uBot), u1 = A + Math.max(uTop, uBot);
      RAMPS.push(alongX ? { x0: u0, x1: u1, z0: l0, z1: l1, ax: 'x', uLo: A + uBot, uHi: A + uTop, hLo: CURB, hHi: TOP }
                        : { x0: l0, x1: l1, z0: u0, z1: u1, ax: 'z', uLo: A + uBot, uHi: A + uTop, hLo: CURB, hHi: TOP });
      // marches
      const sl = RUN / NS, lc = (l0 + l1) / 2, lw = l1 - l0;
      for (let i = 0; i < NS; i++) {
        const t1 = (i + 1) / NS, y1 = CURB + (TOP - CURB) * t1, uc = uBot + (uTop - uBot) * (i + .5) / NS;
        const [x, z] = W(uc, lc);
        stairSteps.push([x, y1 - .3, z, alongX ? sl + .04 : lw, .6, alongX ? lw : sl + .04]);
      }
      // limons et main courante (en pente), poteaux de soutien
      const s = Math.sign(uTop - uBot), Lb = Math.hypot(RUN, TOP - CURB), q = new THREE.Quaternion().setFromEuler(alongX ? new THREE.Euler(0, 0, s * ang) : new THREE.Euler(-s * ang, 0, 0));
      const um = (uTop + uBot) / 2, ym = (TOP + CURB) / 2;
      for (const l of [l0 - .12, l1 + .12]) {
        const [x, z] = W(um, l);
        stairBeams.push([x, ym - .45, z, q, alongX ? [Lb, .7, .24] : [.24, .7, Lb]]);
        stairBeams.push([x, ym + 1.05, z, q, alongX ? [Lb, .1, .1] : [.1, .1, Lb]]);
        for (let k = 1; k < 8; k++) { const t = k / 8, [px, pz] = W(uBot + (uTop - uBot) * t, l); const yy = CURB + (TOP - CURB) * t; stairBeams.push([px, yy + .5, pz, null, [.08, 1.1, .08]]); }
      }
      for (const t of [.35, .7]) { const [x, z] = W(uBot + (uTop - uBot) * t, lc); const yy = CURB + (TOP - CURB) * t - .7; stairBeams.push([x, yy / 2, z, null, [.6, yy, .6]]); }
    }
  }
}
{
  const im = inst(new THREE.BoxGeometry(1, 1, 1), MCOL.plat, stairSteps.length, 1.0);
  im.set = (i, pos, q, s) => { M4.compose(pos, q, s); im.m.setMatrixAt(i, M4); M4.compose(pos, q, SC.copy(s).addScalar(.12)); im.o.setMatrixAt(i, M4); };
  stairSteps.forEach(([x, y, z, sx, sy, sz], i) => im.set(i, PO.set(x, y, z), QT.identity(), new V3(sx, sy, sz)));
  im.done(); im.m.castShadow = true; im.m.receiveShadow = true;
  const bm = inst(new THREE.BoxGeometry(1, 1, 1), MCOL.post, stairBeams.length, 0);
  stairBeams.forEach(([x, y, z, q, [sx, sy, sz]], i) => bm.set(i, PO.set(x, y, z), q || QT.identity(), new V3(sx, sy, sz)));
  bm.done(); bm.m.castShadow = true;
}
for (const k in mBoxes) {
  const L = mBoxes[k]; if (!L.length) continue;
  const im = inst(new THREE.BoxGeometry(1, 1, 1), MCOL[k], L.length, k === 'deck' || k === 'plat' || k === 'pil' || k === 'roof' ? 1.0 : 0);
  if (im.o) im.set = (i, pos, q, s) => { M4.compose(pos, q, s); im.m.setMatrixAt(i, M4); M4.compose(pos, q, SC.copy(s).addScalar(.3)); im.o.setMatrixAt(i, M4); };
  L.forEach(([x, y, z, sx, sy, sz], i) => im.set(i, PO.set(x, y, z), QT.identity(), new V3(sx, sy, sz)));
  im.done(); im.m.castShadow = true; im.m.receiveShadow = true;
}
// panneaux des stations (texte dessiné sur un canevas)
for (const st of stations) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const x = cv.getContext('2d');
  x.fillStyle = '#1c1530'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#ffd23f'; x.fillRect(8, 8, 80, 80);
  x.fillStyle = '#1c1530'; x.font = '64px Bangers, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('M', 48, 52);
  x.fillStyle = '#fff'; x.font = '58px Bangers, Impact, sans-serif'; x.fillText(st.name, 300, 52, 390);
  const tex = new THREE.CanvasTexture(cv), mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
  const alongX = Math.abs(st.hx) > .5;
  for (const sd of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.7), mat);
    pl.position.set(st.x + (alongX ? 0 : sd * (DECK_W / 2 + 2.2)), DECK + 5.2, st.z + (alongX ? sd * (DECK_W / 2 + 2.2) : 0));
    pl.rotation.y = alongX ? 0 : Math.PI / 2; scene.add(pl);
  }
}

// --- le train : 4 voitures (caisse argentée, bande rose, vitres qui s'allument la nuit, phares sur la motrice)
const CAR_L = 13, CAR_W = 3.4, CAR_H = 3.8, CAR_GAP = 1.2, NCAR = 4;
const winMat = new THREE.MeshBasicMaterial({ color: 0x9fd8ff });
const headMat = new THREE.MeshBasicMaterial({ color: 0xfff2a8 });
const trainCars = [];
for (let k = 0; k < NCAR; k++) {
  const g = new THREE.Group();
  const body = inked(new THREE.Mesh(new THREE.BoxGeometry(CAR_L, CAR_H, CAR_W), toon(0xdedaf0)), 1.03, 1.05, 1.08);
  body.position.y = CAR_H / 2 + .35; g.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(CAR_L - .6, .35, CAR_W - .5), toon(0x8a84b0)); roof.position.y = CAR_H + .5; g.add(roof);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(CAR_L + .02, .45, CAR_W + .04), toon(0xff4f8b)); stripe.position.y = 1.3; g.add(stripe);
  const win = new THREE.Mesh(new THREE.BoxGeometry(CAR_L - 1.2, 1.1, CAR_W + .06), winMat); win.position.y = 2.8; g.add(win);
  for (const dx of [-3.2, 3.2]) { const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.9, CAR_W + .08), toon(0x5b5486)); door.position.set(dx, 2.0, 0); g.add(door); }
  for (const dx of [-4.5, 4.5]) { const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.6, .5, CAR_W - .6), toon(0x2a2250)); bogie.position.set(dx, .25, 0); g.add(bogie); }
  if (k === 0) for (const dz of [-1, 1]) { const hl = new THREE.Mesh(new THREE.BoxGeometry(.1, .4, .6), headMat); hl.position.set(CAR_L / 2 + .02, 1.4, dz * 1.1); g.add(hl); }
  g.traverse(o => { if (o.isMesh && o.material !== inkMat && o.material !== winMat && o.material !== headMat) o.castShadow = true; });
  scene.add(g);
  trainCars.push({ g, b: mover(CAR_L / 2, CAR_H / 2 + .2, CAR_W / 2) });
}
const train = { s: stations[0].s, sp: 0, dwell: 4, last: 0, at: 0 };
const VMAX = 24, ACC = 6, DWELL = 6;
const tPos = {};
let rumbleG = null, clackT = 0;
function chime(vol) { tn(784, .35, vol, 'triangle'); tn(622, .5, vol, 'triangle', .32); }
function updateMetro(dt) {
  // prochaine station (pas celle qu'on vient de quitter)
  let nd = 1e9, ni = 0;
  stations.forEach((st, i) => { if (i === train.last && train.dwell <= 0) return; const d = ((st.s - train.s) % mLen + mLen) % mLen; if (d < nd) { nd = d; ni = i; } });
  const near = trainCars.reduce((m, c) => Math.min(m, Math.hypot(c.g.position.x - p.x, c.g.position.y - p.y, c.g.position.z - p.z)), 1e9);
  const vol = Math.max(0, 1 - near / 110) ** 2;
  if (train.dwell > 0) {
    train.sp = 0; train.dwell -= dt;
    if (train.dwell <= 0) { train.last = train.at; if (vol > .02) chime(.12 * vol + .02); } // carillon : le train repart
  } else {
    const target = Math.min(VMAX, Math.sqrt(2 * ACC * Math.max(0, nd - .3)) + .6);
    train.sp += Math.max(-ACC * 1.6 * dt, Math.min(ACC * dt, target - train.sp));
    if (nd < .5 && train.sp < 2) { train.s = stations[ni].s; train.sp = 0; train.dwell = DWELL; train.at = train.last = ni; }
  }
  train.s = (train.s + train.sp * dt) % mLen;
  trainCars.forEach((c, k) => {
    metroAt(train.s - CAR_L / 2 - k * (CAR_L + CAR_GAP), tPos);
    c.g.position.set(tPos.x, DECK + .25, tPos.z); c.g.rotation.y = Math.atan2(-tPos.hz, tPos.hx);
    const alongX = Math.abs(tPos.hx) > .7, turning = Math.abs(tPos.hx) > .2 && Math.abs(tPos.hz) > .2;
    const hx = turning ? 4.5 : alongX ? CAR_L / 2 : CAR_W / 2, hz = turning ? 4.5 : alongX ? CAR_W / 2 : CAR_L / 2;
    placeMover(c.b, tPos.x, DECK + .25 + .35 + CAR_H / 2, tPos.z, dt, hx, CAR_H / 2 + .15, hz);
  });
  winMat.color.setRGB(.55 + .45 * nightAmt, .75 + .2 * nightAmt, .9 - .25 * nightAmt);
  // son : roulement sourd et claquements des joints de rail, selon la vitesse et la distance
  if (ac && sfxOut && noiseBuf) {
    if (!rumbleG) {
      const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
      rumbleG = ac.createGain(); rumbleG.gain.value = 0; s.connect(f).connect(rumbleG).connect(sfxOut); s.start();
    }
    const k = Math.min(1, train.sp / VMAX);
    rumbleG.gain.setTargetAtTime(.55 * vol * (.15 + .85 * k), ac.currentTime, .15);
    clackT -= dt * train.sp;
    if (clackT <= 0) { clackT = 9; if (vol > .03 && train.sp > 4) { nz(.07, 1400, 400, 'bandpass', .25 * vol); nz(.07, 1200, 350, 'bandpass', .2 * vol, .09); } }
  }
}
// anneaux de la course pris dans le viaduc ou sur le passage du train : remontés juste au-dessus
{
  const met = B.filter(b => b.metro);
  for (const r of rings) {
    const over = met.some(b => r.pos.x > b.min.x - 8 && r.pos.x < b.max.x + 8 && r.pos.z > b.min.z - 8 && r.pos.z < b.max.z + 8);
    if (over && r.pos.y < DECK + 15) { r.pos.y = DECK + 15 + (r.pos.y - 14) * .5; r.m.position.y = r.pos.y; }
  }
}
