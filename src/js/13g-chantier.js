// ---------- chantier : une tour en construction et une grue à tour ----------
// Sur un pâté vidé (SITE, voir 03-ville.js) : palissade avec un portail, squelette de béton (poteaux et dalles,
// on y grimpe, on court d'étage en étage), échafaudage sur une façade, grue jaune plus haute que les toits voisins.
// La flèche pivote lentement et le chariot va et vient : elle est tangible (une chaîne de boîtes mobiles qui nous
// emporte), comme la palette de briques suspendue au crochet. On y accroche la laine, elle suit.
const site = (() => {
  const SX = SITE.x, SZ = SITE.z, FY = CURB;
  const statics = [], beams = { con: [], yel: [], dark: [], fence: [], wood: [], net: [] };
  const sb = (x0, z0, x1, z1, y0, y1, kind, solid = true) => {
    beams[kind].push({ p: new V3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), q: null, s: new V3(x1 - x0, y1 - y0, z1 - z0) });
    if (solid) { const b = addB(x0, z0, x1, z1, y0, y1, new THREE.Color('#b8b0cc')); b.site = true; statics.push(b); return b; }
  };
  const UPV = new V3(0, 1, 0), tA = new V3();
  const beam = (L, a, b, th, kind) => { // poutre de a à b (repère de L), section th
    tA.subVectors(b, a); const len = tA.length();
    L[kind].push({ p: a.clone().add(b).multiplyScalar(.5), q: new THREE.Quaternion().setFromUnitVectors(UPV, tA.normalize()), s: new V3(th, len, th) });
  };
  // sol de terre battue
  sb(SX - 31.4, SZ - 31.4, SX + 31.4, SZ + 31.4, FY, FY + .03, 'wood', false);
  beams.wood[beams.wood.length - 1].col = true;
  // palissade (portail ouvert à l'ouest), un peu en retrait du trottoir où marchent les passants
  const F = 31.5, FH = 2.6;
  sb(SX - F, SZ - F - .15, SX + F, SZ - F + .15, FY, FY + FH, 'fence');
  sb(SX - F, SZ + F - .15, SX + F, SZ + F + .15, FY, FY + FH, 'fence');
  sb(SX + F - .15, SZ - F, SX + F + .15, SZ + F, FY, FY + FH, 'fence');
  sb(SX - F - .15, SZ - F, SX - F + .15, SZ - 5, FY, FY + FH, 'fence');
  sb(SX - F - .15, SZ + 5, SX - F + .15, SZ + F, FY, FY + FH, 'fence');
  // squelette : 4 × 4 poteaux, 8 dalles (la dernière à moitié coulée), ferraillage qui dépasse en haut
  const X0 = SX - 28, X1 = SX + 4, Z0 = SZ - 26, Z1 = SZ + 6, ST = 4.6, NF = 8;
  const cols = [0, 1, 2, 3].map(k => X0 + (X1 - X0) * k / 3), rows = [0, 1, 2, 3].map(k => Z0 + (Z1 - Z0) * k / 3);
  for (const x of cols) for (const z of rows) {
    const half = x < X0 + (X1 - X0) * .55, top = FY + ST * (half ? NF : NF - 1) + 1.6;
    sb(x - .45, z - .45, x + .45, z + .45, FY, top, 'con');
    for (const d of [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]]) beam(beams, new V3(x + d[0], top, z + d[1]), new V3(x + d[0] * 1.6, top + 1.4, z + d[1] * 1.6), .07, 'dark');
  }
  for (let k = 1; k <= NF; k++) {
    const y = FY + ST * k, xe = k === NF ? X0 + (X1 - X0) * .55 : X1;
    sb(X0 - .8, Z0 - .8, xe + .8, Z1 + .8, y - .45, y, 'con');
  }
  // échafaudage sur la façade sud (côté z+) : planchers tangibles, montants et croix de saint-André, filet rose
  const SZ0 = Z1 + 1.2, SZ1 = Z1 + 2.8;
  for (let k = 1; k <= NF - 1; k++) { const y = FY + ST * k - .9; sb(X0, SZ0, X1, SZ1, y - .2, y, 'wood'); }
  const topS = FY + ST * (NF - 1) + .2;
  for (let x = X0; x <= X1 + .01; x += 4) for (const z of [SZ0, SZ1]) beam(beams, new V3(x, FY, z), new V3(x, topS, z), .14, 'dark');
  for (let x = X0; x < X1 - .01; x += 4) for (let k = 0; k < NF - 1; k++) {
    const y0 = FY + ST * k, y1 = y0 + ST;
    beam(beams, new V3(x, y0, SZ1), new V3(x + 4, y1, SZ1), .08, 'dark');
    beam(beams, new V3(x, y1 - .1 + 1.1, SZ1), new V3(x + 4, y1 - .1 + 1.1, SZ1), .08, 'dark'); // garde-corps
  }
  beams.net.push({ p: new V3((X0 + X1) / 2, (FY + topS) / 2 + 2, SZ1 + .25), q: null, s: new V3(X1 - X0, topS - FY - 4, .05) });
  // un tas de matériaux et une baraque de chantier, tangibles (petites plateformes)
  sb(SX + 10, SZ - 28, SX + 22, SZ - 23, FY, FY + 2.8, 'yel').cabin = true;
  sb(SX + 10, SZ - 18, SX + 16, SZ - 14, FY, FY + 1.2, 'wood');
  sb(SX + 18, SZ - 18, SX + 22, SZ - 15, FY, FY + 2.0, 'wood');

  // --- grue : plus haute que tout ce que la flèche survole
  const MX = SX + 18, MZ = SZ + 18, JL = 58, CJ = 16;
  let roof = 0;
  for (const b of B) {
    if (b.site || b.walk || b.vel || b.noCol) continue;
    const dx = Math.max(b.min.x - MX, 0, MX - b.max.x), dz = Math.max(b.min.z - MZ, 0, MZ - b.max.z);
    if (Math.hypot(dx, dz) < JL + 4) roof = Math.max(roof, b.max.y);
  }
  const MH = Math.min(200, Math.max(70, roof + 24)), JY = MH + 1.4;
  sb(MX - 1.3, MZ - 1.3, MX + 1.3, MZ + 1.3, FY, MH, 'yel', true);
  beams.yel.pop(); // le mât est dessiné en treillis, sa boîte reste invisible
  // treillis du mât : 4 membrures, traverses et diagonales tous les 3 m
  const mc = [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]];
  for (const [a, b] of mc) beam(beams, new V3(MX + a, FY, MZ + b), new V3(MX + a, MH, MZ + b), .32, 'yel');
  for (let y = FY; y < MH - 2.9; y += 3) for (let k = 0; k < 4; k++) {
    const [a0, b0] = mc[k], [a1, b1] = mc[(k + 1) % 4];
    beam(beams, new V3(MX + a0, y, MZ + b0), new V3(MX + a1, y, MZ + b1), .16, 'yel');
    beam(beams, new V3(MX + a0, y, MZ + b0), new V3(MX + a1, y + 3, MZ + b1), .13, 'yel');
  }
  sb(MX - 3, MZ - 3, MX + 3, MZ + 3, FY, FY + 1.2, 'con'); // socle

  // partie tournante : un groupe orienté par son angle ; repère local : x le long de la flèche
  const slew = new THREE.Group(); slew.position.set(MX, JY, MZ); scene.add(slew);
  const rot = { con: [], yel: [], dark: [], fence: [], wood: [], net: [] };
  const jt = [[0, 1.1, 0], [0, -1.1, -1.1], [0, -1.1, 1.1]]; // section triangulaire de la flèche
  for (const [, y, z] of jt) beam(rot, new V3(-CJ, y, z), new V3(JL, y, z), .26, 'yel');
  for (let x = -CJ; x < JL - 2.3; x += 2.4) for (let k = 0; k < 3; k++) {
    const a = jt[k], b = jt[(k + 1) % 3];
    beam(rot, new V3(x, a[1], a[2]), new V3(x + 2.4, b[1], b[2]), .12, 'yel');
    beam(rot, new V3(x, a[1], a[2]), new V3(x, b[1], b[2]), .12, 'yel');
  }
  // pointe (tour de tête), tirants vers la pointe et la contre-flèche
  const apex = new V3(0, 12, 0);
  for (const z of [-1, 1]) for (const x of [-1, 1]) beam(rot, new V3(x * 1.2, 1.1, z * 1.1), apex, .3, 'yel');
  beam(rot, apex, new V3(JL - 2, 1.1, 0), .07, 'dark'); beam(rot, apex, new V3(JL * .5, 1.1, 0), .07, 'dark'); beam(rot, apex, new V3(-CJ + 1, 1.1, 0), .07, 'dark');
  // cabine du grutier et contrepoids (blocs de béton)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.2), toon(0xf2e6ff)); cab.position.set(2.2, -2.3, 2.2); inked(cab, 1.08); slew.add(cab);
  const cw = new THREE.Mesh(new THREE.BoxGeometry(5, 3.6, 3.4), toon(0x8a84b0)); cw.position.set(-CJ + 3.5, -2.6, 0); inked(cw, 1.05); slew.add(cw);
  const tipL = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a3a })); tipL.position.set(JL, 1.4, 0); slew.add(tipL);
  const topL = tipL.clone(); topL.position.copy(apex).y += .6; slew.add(topL);
  // chariot, câble, crochet et palette de briques
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(2.4, .6, 2.6), toon(0x2a2250)); slew.add(trolley);
  const cable = new THREE.Mesh(new THREE.BoxGeometry(.08, 1, .08), toon(0x2a2250)); slew.add(cable);
  const load = new THREE.Group(); scene.add(load);
  const pal = new THREE.Mesh(new THREE.BoxGeometry(3.6, .35, 3.6), toon(0x8a6a4a)); pal.position.y = -.85; inked(pal, 1.04); load.add(pal);
  const bricks = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 3.2), toon(0xe0533d)); bricks.position.y = 0; inked(bricks, 1.05); load.add(bricks);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(.35, .1, 6, 12), toon(0x2a2250)); hook.position.y = 1.9; load.add(hook);
  for (const [a, b] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]) beam({ dark: { push: o => { const m = new THREE.Mesh(new THREE.BoxGeometry(o.s.x, o.s.y, o.s.z), toon(0x2a2250)); m.position.copy(o.p); m.quaternion.copy(o.q); load.add(m); } } }, new V3(a, .65, b), new V3(0, 1.6, 0), .05, 'dark');

  // dessin : une instance par poutre, contour encré (un peu plus épais) pour l'allure BD
  const MAT = { con: toon(0xb8b0cc), yel: toon(0xffc22e), dark: toon(0x2a2250), fence: toon(0xf2e6ff), wood: toon(0x9a7a58), net: new THREE.MeshToonMaterial({ color: 0xff4f8b, gradientMap: grad, transparent: true, opacity: .55, side: THREE.DoubleSide }) };
  const dirt = toon(0x6b5a7a);
  const draw = (L, parent) => {
    for (const k in L) {
      const list = L[k]; if (!list.length) continue;
      const geo = new THREE.BoxGeometry(1, 1, 1), ink = k !== 'net';
      const m = new THREE.InstancedMesh(geo, list[0].col ? dirt : MAT[k], list.length), o = ink ? new THREE.InstancedMesh(geo, inkMat, list.length) : null;
      list.forEach((e, i) => {
        const q = e.q || QT.identity();
        M4.compose(e.p, q, e.s); m.setMatrixAt(i, M4);
        if (o) { M4.compose(e.p, q, SC.copy(e.s).addScalar(e.s.x < .5 || e.s.z < .5 ? .1 : .18)); o.setMatrixAt(i, M4); }
      });
      m.castShadow = k !== 'net' && !list[0].col; m.receiveShadow = true; m.frustumCulled = false; parent.add(m);
      if (o) { o.frustumCulled = false; parent.add(o); }
    }
  };
  // le sol de terre est seul dans sa liste pour avoir sa propre couleur
  const dirtL = { wood: [beams.wood.shift()] }; draw(dirtL, scene); draw(beams, scene); draw(rot, slew);
  // palissade : bandeau rose et blanc
  {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
    x.fillStyle = '#f2e6ff'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#ff4f8b'; for (let k = -2; k < 10; k++) { x.beginPath(); x.moveTo(k * 32, 64); x.lineTo(k * 32 + 16, 64); x.lineTo(k * 32 + 48, 0); x.lineTo(k * 32 + 32, 0); x.fill(); }
    x.fillStyle = '#1c1530'; x.fillRect(0, 0, 256, 6); x.fillRect(0, 58, 256, 6);
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(10, 1);
    const band = new THREE.MeshBasicMaterial({ map: tex });
    for (const [x0, z0, ry, w] of [[SX, SZ - F - .17, 0, 2 * F], [SX, SZ + F + .17, 0, 2 * F], [SX + F + .17, SZ, Math.PI / 2, 2 * F]]) {
      for (const sd of [1, -1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, 1), band); pl.position.set(x0 + (ry ? sd * .02 : 0), FY + 1.4, z0 + (ry ? 0 : sd * .02)); pl.rotation.y = ry + (sd < 0 ? Math.PI : 0); scene.add(pl); }
    }
  }
  // panneau « chantier » sur le portail
  {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const x = cv.getContext('2d');
    x.fillStyle = '#ffd23f'; x.fillRect(0, 0, 512, 160); x.fillStyle = '#1c1530'; x.fillRect(0, 0, 512, 10); x.fillRect(0, 150, 512, 10);
    x.font = '74px Bangers, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TOUR DU PHARE', 256, 62);
    x.font = '34px Bangers, Impact, sans-serif'; x.fillText('LIVRAISON : UN JOUR, PEUT-ÊTRE', 256, 120);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide }));
    pl.position.set(SX - F - .4, FY + 4.4, SZ); pl.rotation.y = -Math.PI / 2; scene.add(pl);
    sb(SX - F - .6, SZ - 4.6, SX - F - .2, SZ - 4.2, FY, FY + 5.8, 'dark'); sb(SX - F - .6, SZ + 4.2, SX - F - .2, SZ + 4.6, FY, FY + 5.8, 'dark');
    draw({ dark: beams.dark.slice(-2) }, scene);
  }

  // les anneaux qui croiseraient la flèche montent au-dessus
  for (const r of rings) if (Math.hypot(r.pos.x - MX, r.pos.z - MZ) < JL + 10 && r.pos.y > JY - 22 && r.pos.y < JY + 14) { r.pos.y = JY + 22; r.m.position.y = r.pos.y; }

  // parties tangibles qui bougent : la flèche (cubes de 2,4 m), la contre-flèche et la palette
  const jibB = [];
  for (let x = -CJ + 1.2; x < JL; x += 2.4) jibB.push({ x, b: mover(1.2, 1.15, 1.2) });
  const loadB = mover(1.8, .85, 1.8);
  return { MX, MZ, JY, JL, slew, trolley, cable, load, tipL, topL, jibB, loadB, ang: 0, sway: 0, swayV: 0 };
})();
function updateSite(dt) {
  const s = site, t = T;
  // la flèche balaie un grand arc, le chariot va et vient, le crochet monte et descend (toujours au-dessus des toits)
  const prev = s.ang;
  s.ang = .6 + 1.5 * Math.sin(t * .035) + .4 * Math.sin(t * .011);
  const w = dt > 0 ? (s.ang - prev) / dt : 0;
  const rT = 30 + 16 * Math.sin(t * .06 + .7), drop = 9 + 6 * (.5 + .5 * Math.sin(t * .045 + 2));
  // balancement de la charge : un pendule poussé par les accélérations de la flèche
  s.swayV += (-s.sway * 9.8 / drop - (w - (s.lastW || 0)) / Math.max(dt, 1e-3) * .6 - s.swayV * .3) * dt; s.sway += s.swayV * dt; s.lastW = w;
  s.sway = Math.max(-.35, Math.min(.35, s.sway));
  s.slew.rotation.y = s.ang;
  s.trolley.position.set(rT, -1.4, 0);
  s.cable.position.set(rT, -1.7 - drop / 2, s.sway * drop / 2); s.cable.scale.y = drop; s.cable.rotation.x = s.sway;
  const c = Math.cos(s.ang), sn = Math.sin(s.ang);
  // position monde d'un point local (x, y, z) de la partie tournante
  const lx = rT, lz = s.sway * drop, hx = s.MX + lx * c + lz * sn, hz = s.MZ - lx * sn + lz * c, hy = s.JY - 1.7 - drop - 1.9;
  s.load.position.set(hx, hy, hz); s.load.rotation.set(0, s.ang, 0);
  placeMover(s.loadB, hx, hy - .1, hz, dt);
  for (const j of s.jibB) placeMover(j.b, s.MX + j.x * c, s.JY, s.MZ - j.x * sn, dt);
  // feux rouges qui clignotent la nuit
  const on = (t % 1.6) < .8 && nightAmt > .2;
  s.tipL.visible = s.topL.visible = on;
}
