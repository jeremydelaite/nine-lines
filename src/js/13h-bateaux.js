// ---------- bateaux : un ferry, une péniche et des vedettes autour de l'île ----------
// Les quatre ponts coupent le tour de l'île en quatre bassins : dans chacun, un gros bateau fait la navette sur la
// voie intérieure, à 50 m du quai (il s'arrête à chaque bout, fait demi-tour) et une vedette file sur la voie du large.
// Tout est tangible : pont, cabine, conteneurs sont des boîtes mobiles calées sur la coque,
// on s'y pose avec de l'élan ou depuis un pont, et le bateau nous emporte. Tomber à côté : PLOUF.
const WATER_Y = -2;
const boats = [];
{
  // tour de l'île à la distance d du bord : carré arrondi, parcouru dans le sens nord à partir du milieu du côté est
  const loopPts = d => {
    // virage centré à 8 m en retrait du coin de l’île : la péniche (42 m) contourne le coin en gardant sa distance
    const H = ISL + d, rc = d + 8, pts = [], step = 2;
    const line = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / step); for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); };
    const arc = (cx, cz, a0, a1) => { const n = Math.ceil(Math.abs(a1 - a0) * rc / step); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + rc * Math.cos(a), cz + rc * Math.sin(a)]); } };
    const k = H - rc;
    line(H, 0, H, -k); arc(k, -k, 0, -Math.PI / 2);
    line(k, -H, -k, -H); arc(-k, -k, -Math.PI / 2, -Math.PI);
    line(-H, -k, -H, k); arc(-k, k, Math.PI, Math.PI / 2);
    line(-k, H, k, H); arc(k, k, Math.PI / 2, 0);
    line(H, k, H, 0);
    return pts;
  };
  // morceau du tour entre deux ponts (avec une marge), sous forme de polyligne mesurée
  const BR = [[1, -2.5 * P], [0, 1.5 * P], [1, 3.5 * P], [0, -4.5 * P]]; // [1 : côté x fixe → on lit z ; 0 : côté z fixe → on lit x, position du pont]
  const segOf = (pts, a, b, margin) => {
    const idx = BR.map(([ax, c], n) => {
      let best = 0, bd = 1e9;
      pts.forEach(([x, z], i) => { const side = n === 0 ? x > 0 && Math.abs(x) > Math.abs(z) : n === 1 ? z < 0 && Math.abs(z) > Math.abs(x) : n === 2 ? x < 0 && Math.abs(x) > Math.abs(z) : z > 0 && Math.abs(z) > Math.abs(x); if (!side) return; const dd = Math.abs((ax ? z : x) - c); if (dd < bd) { bd = dd; best = i; } });
      return best;
    });
    const n = pts.length, i0 = idx[a], i1 = idx[b], out = [];
    const cnt = (i1 - i0 + n) % n, mg = Math.round(margin / 2);
    for (let i = mg; i <= cnt - mg; i++) out.push(pts[(i0 + i) % n]);
    const s = [0]; for (let i = 1; i < out.length; i++) s.push(s[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
    return { pts: out, s, L: s[s.length - 1] };
  };
  const inner = loopPts(50), outer = loopPts(78); // distance au bord de l'île : les bateaux restent au large
  const segs = [0, 1, 2, 3].map(i => ({ near: segOf(inner, i, (i + 1) % 4, 60), far: segOf(outer, i, (i + 1) % 4, 70) }));

  // --- les modèles : groupes de boîtes en repère local (x vers l'avant), plus leurs boîtes tangibles
  const mk = (geo, mat, x, y, z, ink = 1.04) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (ink) inked(m, ink); m.castShadow = true; return m; };
  const BX = (a, b, c) => new THREE.BoxGeometry(a, b, c);
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff2a8 }), redL = new THREE.MeshBasicMaterial({ color: 0xff3a3a }), grnL = new THREE.MeshBasicMaterial({ color: 0x5cff8a });
  const KINDS = {
    ferry: { L: 32, W: 11, deck: 1.4, sp: 9, build(g) {
      g.add(mk(BX(28, 2.6, 11), toon(0xf2e6ff), -2, -1.2, 0), mk(new THREE.CylinderGeometry(5.5, 5.5, 2.6, 3, 1, false, 0, Math.PI), toon(0xf2e6ff), 12, -1.2, 0));
      g.children[1].rotation.y = Math.PI / 2; g.children[1].scale.set(1, 1, .7);
      g.add(mk(BX(28.2, .7, 11.2), toon(0xff4f8b), -2, -1.9, 0, 0));                             // bande de flottaison
      g.add(mk(BX(16, 3.4, 8), toon(0x5ff6ff), -4, 1.7, 0), mk(BX(16.6, .5, 8.6), toon(0x2a2250), -4, 3.6, 0)); // cabine vitrée, toit
      g.add(mk(BX(2.2, 3, 2.2), toon(0xffd23f), -9, 5.3, 0), mk(BX(2.3, .7, 2.3), toon(0x2a2250), -9, 7, 0)); // cheminée
      for (const z of [-5.6, 5.6]) for (let x = -14; x <= 8; x += 2.2) g.add(mk(BX(.12, 1, .12), toon(0x2a2250), x, .5, z, 0)); // bastingage
      for (const z of [-5.6, 5.6]) g.add(mk(BX(23, .12, .12), toon(0x2a2250), -3, 1, z, 0));
      g.add(mk(BX(.4, .4, .4), redL, 4, 4.1, -4.2, 0), mk(BX(.4, .4, .4), grnL, 4, 4.1, 4.2, 0));
    }, solid: [[-11, 0, 5.5, 1.4], [0, 0, 5.5, 1.4], [10, 0, 5.5, 1.4], [-8, 3.85, 4, 1.925], [0, 3.85, 4, 1.925]] },
    barge: { L: 42, W: 8.5, deck: .5, sp: 6, build(g) {
      g.add(mk(BX(40, 1.9, 8.5), toon(0x3a2d7a), 0, -.95, 0), mk(BX(40.2, .4, 8.7), toon(0xffd23f), 0, -.15, 0, 0));
      const cc = [0xe0533d, 0x5ff6ff, 0x9be564, 0xff8a3d];
      for (let k = 0; k < 4; k++) g.add(mk(BX(6.6, 2.8, 7), toon(cc[k]), -10 + k * 7.2, 1.4 + (k === 1 ? 2.8 : 0), 0));
      g.add(mk(BX(6.6, 2.8, 7), toon(0xf2e6ff), -2.8, 1.4, 0));
      g.add(mk(BX(5, 3.4, 6.5), toon(0xf2e6ff), 17.5, 1.7, 0), mk(BX(5.4, .4, 7), toon(0x2a2250), 17.5, 3.6, 0), mk(BX(4.9, 1, 6.6), toon(0x5ff6ff), 17.5, 2.5, 0, 0));
      g.add(mk(BX(.4, .4, .4), redL, 19.5, 4.1, -3, 0), mk(BX(.4, .4, .4), grnL, 19.5, 4.1, 3, 0));
    }, solid: [[-16.5, 0, 4.25, .5], [-8, 0, 4.25, .5], [0.5, 0, 4.25, .5], [9, 0, 4.25, .5], [17, 0, 4.25, .5], [-10, 2.8, 3.4, 1.4], [-2.8, 5.6, 3.4, 2.8], [4.4, 2.8, 3.4, 1.4], [11.6, 2.8, 3.4, 1.4], [17.5, 3.85, 2.7, 1.925]] },
    speed: { L: 10, W: 3.4, deck: .45, sp: 21, build(g) {
      g.add(mk(BX(7.4, 1.4, 3.4), toon(0xffffff), -1, -.7, 0), mk(new THREE.CylinderGeometry(1.7, 1.7, 1.4, 3, 1, false, 0, Math.PI), toon(0xffffff), 2.7, -.7, 0));
      g.children[1].rotation.y = Math.PI / 2; g.children[1].scale.set(1, 1, 1.1);
      g.add(mk(BX(7.5, .35, 3.5), toon(0xff4f8b), -1, -1.05, 0, 0));
      g.add(mk(BX(.15, .9, 2.6), new THREE.MeshToonMaterial({ color: 0x5ff6ff, gradientMap: grad, transparent: true, opacity: .7 }), 1.2, .45, 0, 0));
      g.add(mk(BX(2.2, .8, 2.6), toon(0x2a2250), -1.2, .4, 0), mk(BX(.8, 1.1, 1.2), toon(0x2a2250), -4.6, -.35, 0)); // banquette, moteur
    }, solid: [[-3, 0, 1.7, .45], [.4, 0, 1.7, .45], [3.4, 0, 1.4, .45]] },
  };
  // sillage : un V d'écume derrière, une vague d'étrave devant
  const foam = new THREE.MeshBasicMaterial({ color: 0xf2e6ff, transparent: true, opacity: .55, depthWrite: false });
  segs.forEach((sg, i) => {
    for (const [kind, seg, lane] of [[i % 2 ? 'barge' : 'ferry', sg.near, 0], ['speed', sg.far, 1]]) {
      const K = KINDS[kind], g = new THREE.Group(), body = new THREE.Group(); g.add(body); K.build(body); scene.add(g);
      const wake = new THREE.Group(); scene.add(wake);
      for (const sd of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(K.L * 1.6, 1.2), foam); w.rotation.x = -Math.PI / 2; w.rotation.z = sd * .2; w.position.set(-K.L * 1.25, 0, sd * K.W * .9); wake.add(w); }
      const bow = new THREE.Mesh(new THREE.PlaneGeometry(2, K.W * 1.2), foam); bow.rotation.x = -Math.PI / 2; bow.position.set(K.L / 2 + .6, 0, 0); wake.add(bow);
      const solid = K.solid.map(([x, y, h, hy]) => ({ x, y, h, hy, b: mover(h, hy, h) }));
      solid.forEach(o => { o.b.boat = true; });
      boats.push({ kind, K, g, body, wake, seg, solid, s: lane ? seg.L * .4 : seg.L * .15 + i * 37 % 50, dir: (i + lane) % 2 ? 1 : -1, sp: 0, dwell: lane ? 0 : 3, yaw: 0, turn: 0, ph: i * 1.7 + lane });
    }
  });
}
const bTmp = { x: 0, z: 0, hx: 1, hz: 0 };
function segAt(seg, s, o) {
  s = Math.max(0, Math.min(seg.L, s));
  const S = seg.s; let lo = 0, hi = S.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] > s) hi = m; else lo = m; }
  const a = seg.pts[lo], b = seg.pts[hi], k = (s - S[lo]) / Math.max(1e-6, S[hi] - S[lo]), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
  o.x = a[0] + dx * k; o.z = a[1] + dz * k; o.hx = dx / L; o.hz = dz / L; return o;
}
// gerbe d'eau quand on tombe
const splashes = [];
const splashMat = new THREE.MeshBasicMaterial({ color: 0xf2e6ff, transparent: true, depthWrite: false });
function splashFx(x, z) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, .25, 6, 24), splashMat.clone()); m.rotation.x = Math.PI / 2; m.position.set(x, WATER_Y + .1, z); scene.add(m);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.6, 1.4, 4, 10, 1, true), splashMat.clone()); col.position.set(x, WATER_Y + 2, z); scene.add(col);
  splashes.push({ m, col, t: 0 });
}
function updateBoats(dt) {
  for (let i = splashes.length - 1; i >= 0; i--) {
    const sp = splashes[i]; sp.t += dt; const k = sp.t / .9;
    sp.m.scale.setScalar(1 + k * 6); sp.m.material.opacity = Math.max(0, .8 * (1 - k));
    sp.col.scale.set(1 + k, Math.max(.01, 1 - k), 1 + k); sp.col.material.opacity = Math.max(0, .7 * (1 - k * 1.3));
    if (k >= 1) { scene.remove(sp.m); scene.remove(sp.col); splashes.splice(i, 1); }
  }
  for (const bt of boats) {
    const K = bt.K, seg = bt.seg;
    // navette : accélère, file, freine à l'approche du bout, s'arrête (accostage), fait demi-tour
    if (bt.dwell > 0) { bt.dwell -= dt; bt.sp = 0; if (bt.dwell <= 0) bt.dir *= -1; }
    else {
      const left = bt.dir > 0 ? seg.L - K.L / 2 - bt.s : bt.s - K.L / 2, brake = Math.sqrt(2 * 1.2 * Math.max(0, left));
      bt.sp = Math.min(K.sp, bt.sp + 1.6 * dt, brake);
      bt.s += bt.dir * bt.sp * dt;
      if (left < .3) { bt.dwell = bt.kind === 'speed' ? 3 : 9; bt.sp = 0; }
    }
    segAt(seg, bt.s, bTmp);
    // cap : vers l'avant de la marche ; il pivote pendant l'accostage (le demi-tour se fait sur place)
    const want = Math.atan2(-bTmp.hz * bt.dir, bTmp.hx * bt.dir);
    let dy = want - bt.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    bt.yaw += dy * Math.min(1, dt * (bt.dwell > 0 ? .5 : 3));
    const t = T + bt.ph, bob = Math.sin(t * 1.3) * .18 + Math.sin(t * .7) * .1, roll = Math.sin(t * 1.1) * .03, pitch = Math.sin(t * .9) * .02 - bt.sp / K.sp * .03;
    bt.g.position.set(bTmp.x, WATER_Y + K.deck + bob, bTmp.z); bt.g.rotation.set(0, bt.yaw, 0);
    bt.body.position.y = 0; bt.body.rotation.set(roll, 0, pitch);
    bt.wake.position.set(bTmp.x, WATER_Y + .05, bTmp.z); bt.wake.rotation.y = bt.yaw;
    const op = Math.min(1, bt.sp / 4); bt.wake.children.forEach(w => { w.material.opacity = .55 * op; }); bt.wake.visible = op > .02;
    // boîtes tangibles : chacune à sa place le long de la coque (en suivant la courbe, comme un train)
    const c = Math.cos(bt.yaw), sn = Math.sin(bt.yaw);
    for (const o of bt.solid) {
      placeMover(o.b, bt.g.position.x + o.x * c, WATER_Y + K.deck + bob + o.y - o.hy, bt.g.position.z - o.x * sn, dt);
    }
  }
}
