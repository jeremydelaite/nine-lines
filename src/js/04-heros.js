// ---------- hero ----------
const hero = new THREE.Group();
// un chat tigré à quatre pattes (il tient la laine dans la gueule), dessiné comme une BD (aplats + contour encré) : pelage brun-gris rayé, ventre crème,
// grands yeux verts, oreilles mobiles, longue queue annelée qui vit sa vie (voir animHero).
// Repères (le héros mesure ~2,35 u avec les oreilles, pieds à -1) : hanches 0,05 · épaules 0,7 · menton 0,86 · haut des oreilles 1,32.
// Le squelette (armL/armR/legL/legR + .lower/.end, headG) est celui de l'ancien héros : toutes les poses restent valables.
const FUR = '#a8997a', FUR_DK = '#4e4334', CREAM = '#efe4c9';
const furTexCache = {};
// pelage : bandes sombres ondulées (anneaux autour des membres et du buste) ; belly : ventre crème devant (u≈0 et u≈1 sur un lathe)
const furTex = (bands, belly = false) => {
  const key = bands + ':' + belly; if (furTexCache[key]) return furTexCache[key];
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = FUR; g.fillRect(0, 0, 128, 256);
  g.fillStyle = FUR_DK;
  for (let i = 0; i < bands; i++) {
    const y0 = (i + .5) / bands * 256, th = 256 / bands * .2;
    g.beginPath(); g.moveTo(0, y0);
    for (let x = 0; x <= 128; x += 8) g.lineTo(x, y0 + Math.sin(x * .09 + i * 1.7) * th * .6 - th * .5);
    for (let x = 128; x >= 0; x -= 8) g.lineTo(x, y0 + Math.sin(x * .09 + i * 1.7) * th * .6 + th * .5 * (.6 + .4 * Math.sin(x * .2 + i)));
    g.fill();
  }
  if (belly) { // plastron crème, bord flou
    const grd = (x0, x1) => { const l = g.createLinearGradient(x0, 0, x1, 0); l.addColorStop(0, CREAM); l.addColorStop(1, 'rgba(236,224,196,0)'); return l; };
    g.fillStyle = grd(0, 26); g.fillRect(0, 30, 26, 226); g.fillStyle = grd(128, 102); g.fillRect(102, 30, 26, 226);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return (furTexCache[key] = t);
};
// léger émissif : le chat reste lisible à contre-jour et la nuit, sans perdre ses rayures
const CAT_MATS = []; // leur lueur suit la nuit (animHero)
const furM = (bands, belly) => { const m = new THREE.MeshToonMaterial({ color: 0x8c8c8c, map: furTex(bands, belly), gradientMap: grad, emissive: 0x3a3228 }); CAT_MATS.push(m); return m; };
const fur = toon(0x5e5544), furDk = toon(0x2c251d), cream = toon(0x8c846f), pinkM = toon(0xa06468); // un peu sombres : en plein soleil ils ne saturent pas en blanc
for (const m of [fur, furDk, cream, pinkM]) { m.emissive.setHex(0x3a3228); CAT_MATS.push(m); }
const inkFace = new THREE.MeshBasicMaterial({ color: 0x140a26 }), eyeW = new THREE.MeshBasicMaterial({ color: 0xfdf8ff });
const whiskM = new THREE.MeshBasicMaterial({ color: 0xf6f0e4 });
// contour encré : une coque noire retournée, un peu plus large (sx) que haute (sy) pour les formes allongées
const inked = (mesh, sx = 1.1, sy = sx, sz = sx) => { const o = new THREE.Mesh(mesh.geometry, inkMat); o.scale.set(sx, sy, sz); mesh.add(o); return mesh; };
// volume de révolution à partir d'un profil [rayon, hauteur] (lissé), pour le buste et les membres
const lathe = (pts, seg = 14) => {
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(24), seg);
  g.computeVertexNormals(); return g;
};
const add = (m, x, y, z, parent = hero) => { m.position.set(x, y, z); parent.add(m); return m; };
// --- buste : bassin → taille fine → poitrine → épaules tombantes ; ventre crème
const torso = inked(new THREE.Mesh(lathe([[.001, -.02], [.19, .02], [.225, .14], [.205, .32], [.215, .5], [.23, .62], [.19, .72], [.1, .8], [.001, .82]]), furM(7, true)), 1.07, 1.02, 1.09);
torso.scale.set(1, 1, .95); hero.add(torso);
const pelvis = inked(new THREE.Mesh(new THREE.SphereGeometry(.22, 14, 10), furM(3)), 1.08); pelvis.scale.set(1, .72, .95); add(pelvis, 0, .05, -.03);
const chestFluff = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), cream); chestFluff.scale.set(1.25, 1.3, .6); add(chestFluff, 0, .6, .15);
for (const x of [-.21, .21]) { const d = inked(new THREE.Mesh(new THREE.SphereGeometry(.085, 12, 10), fur), 1.12); d.scale.set(1, .9, .95); add(d, x, .68, 0); }
// --- cou et tête
add(new THREE.Mesh(new THREE.CylinderGeometry(.075, .095, .14, 10), fur), 0, .82, .0);
const headG = new THREE.Group(); add(headG, 0, .99, .02);
const head = inked(new THREE.Mesh(new THREE.SphereGeometry(.17, 20, 16), fur), 1.08); head.scale.set(1.05, .92, .95); headG.add(head);
for (const sx of [-1, 1]) { // joues duveteuses
  const ch = inked(new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 8), fur), 1.1); ch.scale.set(1, .75, .8); add(ch, sx * .1, -.06, .04, headG);
  const mz = new THREE.Mesh(new THREE.SphereGeometry(.048, 10, 8), cream); mz.scale.set(1.05, .8, .9); add(mz, sx * .032, -.07, .14, headG); // museau
}
add(new THREE.Mesh(new THREE.SphereGeometry(.04, 10, 8), cream), 0, -.105, .12, headG).scale.set(1.1, .7, .9); // menton
const nose = new THREE.Mesh(new THREE.ConeGeometry(.02, .025, 3), pinkM); nose.rotation.set(Math.PI / 2 + .4, 0, Math.PI); add(nose, 0, -.04, .178, headG);
add(new THREE.Mesh(new THREE.BoxGeometry(.004, .03, .004), inkFace), 0, -.065, .178, headG); // trait sous le nez
for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.TorusGeometry(.018, .0035, 4, 10, Math.PI), inkFace); m.rotation.z = Math.PI; add(m, sx * .018, -.08, .176, headG); }
// gueule (bâillement) : intérieur sombre + langue rose, aplatie au repos
const mouthG = new THREE.Group(); add(mouthG, 0, -.1, .15, headG);
const mouthTip = new THREE.Object3D(); add(mouthTip, 0, -.1, .19, headG); // la laine est tenue là, dans la gueule
const mouthIn = new THREE.Mesh(new THREE.SphereGeometry(.04, 10, 8), toon(0x5a1a2a)); mouthIn.scale.set(1, .1, .5); mouthG.add(mouthIn);
const tongue = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), pinkM); tongue.scale.set(1, .1, 1); tongue.position.set(0, -.004, .01); mouthG.add(tongue);
// yeux verts en amande, pupille fendue, reflet ; trait de paupière ; rayures du front (le « M » du tigré)
const pupils = [];
for (const sx of [-1, 1]) {
  const ex = sx * .068;
  const iris = new THREE.Mesh(new THREE.SphereGeometry(.036, 12, 10), new THREE.MeshBasicMaterial({ color: 0x8fd14f })); iris.scale.set(1.15, .78, .4); iris.rotation.z = sx * .18; add(iris, ex, .02, .148, headG);
  const pu = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), inkFace); pu.scale.set(.18, .9, .3); add(pu, ex, .02, .158, headG); pupils.push(pu);
  add(new THREE.Mesh(new THREE.SphereGeometry(.007, 6, 4), eyeW), ex + .012, .032, .162, headG);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(.08, .008, .012), inkFace); lid.rotation.z = sx * -.25; add(lid, ex, .047, .15, headG);
}
for (const [x, y, rz] of [[0, .12, 0], [-.035, .11, .3], [.035, .11, -.3], [-.07, .095, .5], [.07, .095, -.5]]) {
  const s = new THREE.Mesh(new THREE.BoxGeometry(.012, .05, .012), furDk); s.rotation.z = rz; add(s, x, y, .14 - Math.abs(x) * .4, headG);
}
for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { // moustaches
  const w = new THREE.Mesh(new THREE.CylinderGeometry(.0018, .0018, .2, 3), whiskM);
  w.rotation.set(0, sx * .25, sx * (Math.PI / 2 - .12 + k * .12)); add(w, sx * .13, -.07 - k * .012, .14, headG);
}
// oreilles : pointues, intérieur rose ; un groupe chacune pour les faire pivoter (aplaties, dressées, frétillement)
const ears = [];
for (const sx of [-1, 1]) {
  const eg = new THREE.Group(); add(eg, sx * .095, .12, -.01, headG); eg.rotation.z = sx * -.25;
  const e = inked(new THREE.Mesh(new THREE.ConeGeometry(.07, .15, 4), fur), 1.12); e.scale.set(1, 1, .45); e.rotation.y = Math.PI / 4; add(e, 0, .065, 0, eg);
  const ei = new THREE.Mesh(new THREE.ConeGeometry(.045, .1, 4), pinkM); ei.scale.set(1, 1, .3); ei.rotation.y = Math.PI / 4; add(ei, 0, .055, .022, eg);
  eg.side = sx; ears.push(eg);
}
// --- membres : deux segments effilés (lathe) ; épaule/hanche → coude/genou → patte, chaque articulation plie
const limb = (x, y, L1, L2, prof1, prof2, mat1, mat2, jr) => {
  const piv = new THREE.Group(); piv.position.set(x, y, 0);
  const up = inked(new THREE.Mesh(lathe(prof1.map(([r, t]) => [r, -t * L1]).reverse()), mat1), 1.16, 1.02, 1.16); piv.add(up);
  const lower = new THREE.Group(); lower.position.y = -L1; piv.add(lower);
  lower.add(new THREE.Mesh(new THREE.SphereGeometry(jr, 10, 8), mat2));
  const lo = inked(new THREE.Mesh(lathe(prof2.map(([r, t]) => [r, -t * L2]).reverse()), mat2), 1.16, 1.02, 1.16); lower.add(lo);
  const end = new THREE.Group(); end.position.y = -L2; lower.add(end);
  piv.lower = lower; piv.end = end;
  hero.add(piv); return piv;
};
// profils [rayon, fraction de la longueur] : pattes avant fines, pattes arrière à cuisse forte et jarret fin
const ARM_UP = [[.001, -.12], [.08, -.05], [.088, .25], [.074, .6], [.06, .95], [.001, 1.05]];
const ARM_LO = [[.001, -.08], [.056, 0], [.06, .25], [.05, .7], [.045, .97], [.001, 1.04]];
const LEG_UP = [[.001, -.1], [.155, -.02], [.16, .2], [.12, .6], [.078, .96], [.001, 1.05]];
const LEG_LO = [[.001, -.06], [.078, .02], [.082, .25], [.062, .6], [.048, .95], [.001, 1.03]];
const armM = furM(4), legM = furM(5);
const armL = limb(.17, .68, .42, .38, ARM_UP, ARM_LO, armM, armM, .058), armR = limb(-.17, .68, .42, .38, ARM_UP, ARM_LO, armM, armM, .058); // pattes avant : un chat à 4 pattes
const legL = limb(.1, .05, .46, .46, LEG_UP, LEG_LO, legM, legM, .07), legR = limb(-.1, .05, .46, .46, LEG_UP, LEG_LO, legM, legM, .07);
for (const a of [armL, armR]) { // patte avant crème, coussinets roses dessous
  const paw = inked(new THREE.Mesh(new THREE.SphereGeometry(.058, 10, 8), cream), 1.15); paw.scale.set(1, .85, 1.1); add(paw, 0, -.045, .01, a.end);
  for (const x of [-.025, 0, .025]) add(new THREE.Mesh(new THREE.SphereGeometry(.014, 6, 4), cream), x, -.07, .05, a.end);
  const bean = new THREE.Mesh(new THREE.SphereGeometry(.02, 6, 4), pinkM); bean.scale.set(1, .4, 1); add(bean, 0, -.04, -.045, a.end);
}
for (const l of [legL, legR]) { // pied de chat allongé vers l'avant, doigts ronds
  const paw = inked(new THREE.Mesh(new THREE.CapsuleGeometry(.06, .1, 4, 10), cream), 1.12); paw.rotation.x = Math.PI / 2; paw.scale.set(1.05, 1, .75); add(paw, 0, -.045, .06, l.end);
  for (const x of [-.03, 0, .03]) add(new THREE.Mesh(new THREE.SphereGeometry(.022, 6, 4), cream), x, -.05, .14, l.end);
}
// --- queue : une chaîne de segments annelés (bout sombre), placée chaque image par animHero (simulation à ressorts)
const TAIL_N = 13, TAIL_SEG = .085, TAIL_BASE = new V3(0, .02, -.17);
const tailSegs = [];
for (let i = 0; i < TAIL_N; i++) {
  const r0 = .058 - i * .0022, r1 = .058 - (i + 1) * .0022, dark = i >= TAIL_N - 2 || i % 2 === 1;
  const m = inked(new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, TAIL_SEG * 1.08, 8), dark ? furDk : fur), 1.14, 1.0, 1.14);
  m.add(new THREE.Mesh(new THREE.SphereGeometry(r1, 8, 6), dark ? furDk : fur)).position.y = TAIL_SEG * .54;
  hero.add(m); tailSegs.push(m);
}
scene.add(hero);

// web line
const web = new THREE.Group();
const webCore = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
const webInk = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 1, 6), new THREE.MeshBasicMaterial({ color: 0x5c5688, side: THREE.BackSide })); // contour gris doux : la laine reste blanche
webCore.position.y = webInk.position.y = .5; web.add(webCore, webInk); web.visible = false; scene.add(web);

