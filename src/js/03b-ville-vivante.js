// ---------- ville vivante : parc, monuments, néons, voitures, piétons, oiseaux, cycle jour / nuit ----------
// Tout ici est du décor animé : seuls les arbres et le socle de la statue du parc ont des collisions (ajoutés à B).
seed = 4242;
const vrnd = (a, b) => a + rnd() * (b - a);
const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), SC = new V3(), PO = new V3(), EU = new THREE.Euler();
// un InstancedMesh « cartoon » : remplissage toon + contour noir (optionnel)
function inst(geo, mat, n, ink = 0) {
  const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; scene.add(m);
  let o = null;
  if (ink) { o = new THREE.InstancedMesh(geo, inkMat, n); o.frustumCulled = false; scene.add(o); }
  return {
    m, o,
    set(i, pos, q, s, c) {
      M4.compose(pos, q, s); m.setMatrixAt(i, M4); if (c) m.setColorAt(i, c);
      if (o) { M4.compose(pos, q, SC.copy(s).multiplyScalar(ink)); o.setMatrixAt(i, M4); }
    },
    done() { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; if (o) o.instanceMatrix.needsUpdate = true; },
  };
}
const white = toon(0xffffff);

// ===== parc central =====
// bassin, statue de l'Anneau d'Or, grande roue et arbres
const pond = new THREE.Mesh(new THREE.CircleGeometry(26, 48), water.material);
pond.rotation.x = -Math.PI / 2; pond.position.set(PARK.cx, .08, PARK.cz); scene.add(pond);
const pondRim = new THREE.Mesh(new THREE.RingGeometry(26, 27.6, 48), new THREE.MeshBasicMaterial({ color: 0x140a26 }));
pondRim.rotation.x = -Math.PI / 2; pondRim.position.set(PARK.cx, .1, PARK.cz); scene.add(pondRim);
// statue : socle (on peut s'y poser) + grand anneau doré qui tourne lentement
addB(PARK.cx - 4, PARK.cz - 4, PARK.cx + 4, PARK.cz + 4, 0, 6, new THREE.Color('#e9dcff'));
const baseMesh = withInk(new THREE.Mesh(new THREE.BoxGeometry(8, 6, 8), toon(0xe9dcff)), 1.06); baseMesh.position.set(PARK.cx, 3, PARK.cz); scene.add(baseMesh);
const statue = withInk(new THREE.Mesh(new THREE.TorusGeometry(9, 1.5, 14, 48), toon(0xffc414)), 1.08);
statue.position.set(PARK.cx, 16.5, PARK.cz); scene.add(statue);
// grande roue (décor) dans le coin nord-ouest du parc
const wheel = new THREE.Group(); wheel.position.set(PARK.x0 + 34, 34, PARK.z1 - 26); scene.add(wheel);
const WR = 26, wheelRot = new THREE.Group(); wheel.add(wheelRot);
const pinkT = toon(0xff4f8b), cyanB = new THREE.MeshBasicMaterial({ color: 0x5ff6ff });
for (const z of [-1.6, 1.6]) { const r = withInk(new THREE.Mesh(new THREE.TorusGeometry(WR, .55, 8, 64), pinkT), 1.25); r.position.z = z; wheelRot.add(r); }
for (let k = 0; k < 16; k++) {
  const a = k / 16 * Math.PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(.35, WR, .35), white);
  sp.position.set(Math.cos(a) * WR / 2, Math.sin(a) * WR / 2, 0); sp.rotation.z = a - Math.PI / 2; wheelRot.add(sp);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.55, 6, 4), cyanB); bulb.position.set(Math.cos(a) * WR, Math.sin(a) * WR, 0); wheelRot.add(bulb);
}
const hub = withInk(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 4.5, 16), toon(0xffd23f)), 1.12); hub.rotation.x = Math.PI / 2; wheel.add(hub);
for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // pieds en A
  const leg = withInk(new THREE.Mesh(new THREE.BoxGeometry(1.2, 37, 1.2), toon(0x3b2f7a)), 1.2);
  leg.position.set(sx * 9, -17, sz * 3.5); leg.rotation.z = sx * .27; wheel.add(leg);
}
const cabins = [];
const cabinMats = [0xffd23f, 0x5ff6ff, 0xff4f8b, 0x9be564].map(c => toon(c));
for (let k = 0; k < 12; k++) { const c = withInk(new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 2.6), cabinMats[k % 4]), 1.12); wheel.add(c); cabins.push(c); }
// arbres : tronc + feuillage, on peut s'y poser et s'y accrocher
const trees = [];
for (let t = 0; t < 400 && trees.length < 85; t++) {
  const x = vrnd(PARK.x0 + 5, PARK.x1 - 5), z = vrnd(PARK.z0 + 5, PARK.z1 - 5), cx = x - PARK.cx, cz = z - PARK.cz, r = Math.hypot(cx, cz);
  if (r < 40 || (r > 34 && Math.abs(Math.abs(cx) - Math.abs(cz)) < 5)) continue;          // bassin, allées
  if (Math.hypot(x - wheel.position.x, z - wheel.position.z) < 24) continue;            // grande roue
  if (trees.some(o => Math.hypot(o.x - x, o.z - z) < 7)) continue;
  const h = vrnd(5, 8), s = vrnd(3.2, 5);
  trees.push({ x, z, h, s, c: new THREE.Color().setHSL(vrnd(.3, .45), .5, vrnd(.32, .42)) });
}
const trunkI = inst(new THREE.CylinderGeometry(.5, .7, 1, 7), toon(0x6b4a3a), trees.length, 1.25);
const leafI = inst(new THREE.IcosahedronGeometry(1, 1), toon(0xffffff), trees.length, 1.08);
trees.forEach((t, i) => {
  trunkI.set(i, PO.set(t.x, t.h / 2, t.z), Q0, SC.set(1, t.h, 1));
  leafI.set(i, PO.set(t.x, t.h + t.s * .55, t.z), QT.setFromEuler(EU.set(vrnd(0, 3), vrnd(0, 3), 0)), SC.set(t.s, t.s * .85, t.s), t.c);
  addB(t.x - .6, t.z - .6, t.x + .6, t.z + .6, 0, t.h, t.c).arbre = true;
  addB(t.x - t.s * .7, t.z - t.s * .7, t.x + t.s * .7, t.z + t.s * .7, t.h, t.h + t.s * 1.2, t.c).arbre = true;
});
trunkI.done(); leafI.done();

// ===== monuments =====
// la tour centrale gagne une flèche avec des anneaux néon et un phare rouge qui clignote
const tallestAt = (x, z, r = 2) => B.filter(b => b.min.x - r < x && b.max.x + r > x && b.min.z - r < z && b.max.z + r > z).reduce((a, b) => (!a || b.max.y > a.max.y ? b : a), null);
const cTop = tallestAt(0, 0)?.max.y || 215;
const spire = new THREE.Group(); spire.position.set(0, cTop, 0); scene.add(spire);
{ const sp = withInk(new THREE.Mesh(new THREE.CylinderGeometry(.5, 3.2, 70, 8), toon(0x2a2250)), 1.12); sp.position.y = 35; spire.add(sp); }
const neonRings = [];
for (const [y, r] of [[12, 5.5], [30, 4], [46, 2.8]]) {
  const t = new THREE.Mesh(new THREE.TorusGeometry(r, .35, 6, 32), new THREE.MeshBasicMaterial({ color: 0x5ff6ff }));
  t.rotation.x = Math.PI / 2; t.position.y = y; spire.add(t); neonRings.push(t);
}
const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a3a })); beacon.position.y = 71; spire.add(beacon);
// tour de l'horloge au cœur du quartier d'affaires nord-est : 4 cadrans qui suivent l'heure du cycle jour / nuit
const ckB = tallestAt(4 * P, -4 * P, 30) || B[0];
const clockHands = [];
{
  const cx = (ckB.min.x + ckB.max.x) / 2, cz = (ckB.min.z + ckB.max.z) / 2, y = ckB.max.y - 9;
  const faceM = new THREE.MeshBasicMaterial({ color: 0xfff2c8 }), handM = new THREE.MeshBasicMaterial({ color: 0x140a26 });
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const half = nx ? (ckB.max.x - ckB.min.x) / 2 : (ckB.max.z - ckB.min.z) / 2, R = Math.min(7, ckB.max.y * .05 + 3);
    const g = new THREE.Group(); g.position.set(cx + nx * (half + .3), y, cz + nz * (half + .3)); g.lookAt(g.position.x + nx, y, g.position.z + nz); scene.add(g);
    g.add(new THREE.Mesh(new THREE.CircleGeometry(R + .9, 32), handM));
    const f = new THREE.Mesh(new THREE.CircleGeometry(R, 32), faceM); f.position.z = .05; g.add(f);
    for (let k = 0; k < 12; k++) { const tk = new THREE.Mesh(new THREE.BoxGeometry(.35, k % 3 ? .9 : 1.8, .1), handM); const a = k / 12 * Math.PI * 2; tk.position.set(Math.sin(a) * (R - 1.2), Math.cos(a) * (R - 1.2), .1); tk.rotation.z = -a; g.add(tk); }
    const mk = (len, w) => { const pv = new THREE.Group(); pv.position.z = .15; const h = new THREE.Mesh(new THREE.BoxGeometry(w, len, .1), handM); h.position.y = len / 2 - .4; pv.add(h); g.add(pv); return pv; };
    clockHands.push([mk(R * .55, .7), mk(R * .85, .45)]);
  }
}

// ===== néons et enseignes =====
// des bandeaux à hauteur de rue et des enseignes verticales en drapeau, avec de faux caractères lumineux ; certaines grésillent
const NEON_C = ['#ff4f8b', '#5ff6ff', '#ffd23f', '#9be564', '#ff8a3d', '#c98bff'].map(c => new THREE.Color(c));
const signs = [];
for (const b of B) {
  const hh = b.max.y - b.min.y, wx = b.max.x - b.min.x, wz = b.max.z - b.min.z;
  if (b.min.y > 1 || hh < 16 || wx < 8 || wz < 8 || inPark((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, 2) || rnd() > .55) continue;
  const nSigns = rnd() < .35 ? 2 : 1;
  for (let k = 0; k < nSigns; k++) {
    const f = Math.floor(rnd() * 4), nx = f === 0 ? -1 : f === 1 ? 1 : 0, nz = f === 2 ? -1 : f === 3 ? 1 : 0;
    const faceW = nx ? wz : wx, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    const fx = nx ? (nx < 0 ? b.min.x : b.max.x) : cx, fz = nz ? (nz < 0 ? b.min.z : b.max.z) : cz;
    const tx = nz ? 1 : 0, tz = nx ? 1 : 0; // le long de la façade
    const col = NEON_C[Math.floor(rnd() * NEON_C.length)], flick = rnd() < .14 ? 1 : 0;
    if (rnd() < .55) { // bandeau
      const w = Math.min(faceW * .7, vrnd(8, 22)), h = vrnd(2.4, 3.8), y = vrnd(6, Math.min(34, hh - 6)), off = vrnd(-.25, .25) * (faceW - w);
      signs.push({ pos: new V3(fx + nx * .3 + tx * off, y, fz + nz * .3 + tz * off), size: new V3(nx ? .5 : w, h, nx ? w : .5), cells: [Math.round(w / 2.2), 1], col, flick });
    } else { // enseigne verticale en drapeau, près d'un angle
      const h = vrnd(8, 16), y = vrnd(h / 2 + 4, Math.min(hh - h / 2 - 2, 40)), off = (rnd() < .5 ? -1 : 1) * (faceW / 2 - 3);
      if (y < h / 2 + 4) continue;
      signs.push({ pos: new V3(fx + nx * 1.6 + tx * off, y, fz + nz * 1.6 + tz * off), size: new V3(nx ? 3 : .6, h, nx ? .6 : 3), cells: [1, Math.round(h / 2.4)], col, flick });
    }
  }
}
const neonU = { value: 1 };
const signGeo = new THREE.BoxGeometry(1, 1, 1);
const cellAttr = new Float32Array(signs.length * 4);
signs.forEach((s, i) => { cellAttr.set([s.cells[0], s.cells[1], rnd() * 100, s.flick], i * 4); });
signGeo.setAttribute('sg', new THREE.InstancedBufferAttribute(cellAttr, 4));
const signMat = new THREE.ShaderMaterial({
  uniforms: { ...fogU, neon: neonU, time: { value: 0 } },
  vertexShader: `attribute vec4 sg; varying vec3 vW; varying vec2 vUv; varying vec4 vS; varying vec3 vC; varying float vF; varying vec3 vN;
    void main(){ vUv=uv; vS=sg; vC=vec3(1.);
      #ifdef USE_INSTANCING_COLOR
      vC=instanceColor;
      #endif
      vN=normalize(mat3(instanceMatrix)*normal);
      vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vF=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 fogCol; uniform float fogNear, fogFar, neon, time; varying vec2 vUv; varying vec4 vS; varying vec3 vC; varying float vF; varying vec3 vN; varying vec3 vW;
    ${FOGF}
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){
      vec2 g=vUv*vS.xy; vec2 id=floor(g), f=fract(g);
      vec2 px=floor(vec2(f.x*4.,f.y*6.)); bool inG=px.x>0.&&px.x<4.&&px.y>0.&&px.y<6.;
      float on=inG?step(.42,h(id*7.3+px+vS.z)):0.;
      float frame=1.-step(.05,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y))*min(vS.x,vS.y+2.));
      float lit=max(on,frame);
      float fl=vS.w>.5?step(.25,fract(sin(floor(time*9.+vS.z))*91.7)):1.; // grésillement
      vec3 bg=vec3(.08,.04,.15);
      vec3 c=mix(bg,vC*(.55+.9*neon),lit*fl);
      gl_FragColor=vec4(mix(c,fogMix(c,fogCol,fogNear,fogFar,vF,vW),.75),1.); }`,
});
const signI = new THREE.InstancedMesh(signGeo, signMat, signs.length); signI.frustumCulled = false; scene.add(signI);
signs.forEach((s, i) => { M4.compose(s.pos, Q0, s.size); signI.setMatrixAt(i, M4); signI.setColorAt(i, s.col); });
signI.instanceMatrix.needsUpdate = true; signI.instanceColor.needsUpdate = true;

// ===== voitures =====
// elles roulent sur toutes les avenues (sauf celles du parc) et font demi-tour au bord de l'île
const ROADS = [];
for (let k = -N - 1; k <= N; k++) {
  const r = k * P + P / 2;
  if (Math.abs(r - PARK.cx) > 5) ROADS.push({ ax: 'z', c: r });   // avenue nord-sud (x fixe)
  if (Math.abs(r - PARK.cz) > 5) ROADS.push({ ax: 'x', c: r });   // avenue est-ouest (z fixe)
}
const CAR_C = ['#ffd23f', '#ff4f8b', '#5ff6ff', '#f2e6ff', '#ff8a3d', '#9be564', '#e0533d', '#6b8cff'].map(c => new THREE.Color(c));
const cars = [], RL = EDGE - 6;
for (const rd of ROADS) for (let k = 0; k < 11; k++) {
  const d = rnd() < .5 ? 1 : -1;
  cars.push({ rd, d, s: vrnd(-RL, RL), sp: vrnd(10, 17), c: CAR_C[Math.floor(rnd() * CAR_C.length)] });
}
// gabarits : voiture, bus, camion (tirés à part du hasard de la ville : rien d'autre ne change)
// L longueur, W largeur, H hauteur de la caisse, y0 garde au sol
const VEH = { car: { L: 4.4, W: 2.3, H: 1.1, y0: .3 }, taxi: { L: 4.6, W: 2.3, H: 1.1, y0: .3 }, van: { L: 5.6, W: 2.4, H: 2.3, y0: .4 }, moto: { L: 2.1, W: .8, H: .9, y0: .35 },
  bus: { L: 11, W: 2.8, H: 3.2, y0: .35 }, truck: { L: 9.5, W: 2.7, H: 3.3, y0: .45 } };
const TAXI_C = new THREE.Color('#ffd23f'), VAN_C = [new THREE.Color('#f2efe8'), new THREE.Color('#3a6ad8'), new THREE.Color('#e0533d')];
const BUS_C = new THREE.Color('#e0533d'), TRUCK_C = [new THREE.Color('#f2e6ff'), new THREE.Color('#5ff6ff'), new THREE.Color('#ff8a3d')];
cars.forEach((cr, i) => {
  const h = (i * 7919 + 13) % 100;
  cr.kind = h < 8 ? 'bus' : h < 15 ? 'truck' : h < 25 ? 'van' : h < 40 ? 'taxi' : h < 49 ? 'moto' : 'car'; cr.dim = VEH[cr.kind];
  if (cr.kind === 'taxi') cr.c = TAXI_C;
  if (cr.kind === 'van') { cr.c = VAN_C[i % 3]; cr.sp = Math.min(cr.sp, 15); }
  if (cr.kind === 'moto') cr.sp *= 1.15;
  if (cr.kind === 'bus') { cr.c = BUS_C; cr.sp = Math.min(cr.sp, 12); }
  if (cr.kind === 'truck') { cr.c = TRUCK_C[i % 3]; cr.sp = Math.min(cr.sp, 13); }
});
const carBody = inst(new THREE.BoxGeometry(1, 1, 1), toon(0xffffff), cars.length, 1);
const carTop = inst(new THREE.BoxGeometry(1, 1, 1), toon(0x2a2250), cars.length);
// roues (4 par véhicule, 2 pour une moto), enseigne lumineuse des taxis, pilote des motos
const carWheel = inst(new THREE.CylinderGeometry(.4, .4, .3, 10), toon(0x1a1622), cars.length * 4, 1.15);
const carSign = inst(new THREE.BoxGeometry(.9, .28, .4), new THREE.MeshBasicMaterial({ color: 0xfff2a8 }), cars.length, 1.2);
const WQ = new THREE.Quaternion(), WQ2 = new THREE.Quaternion(), ZAXW = new V3(0, 0, 1);
const carLight = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), cars.length * 2);
const HEAD = new THREE.Color('#fff2a8'), TAIL = new THREE.Color('#ff3a4a');
const vS = new V3(), bodyS = new V3(2.3, 1.1, 4.4), topS = new V3(2, .9, 2.3), lightS = new V3(1.9, .3, .15);
// le contour noir de la carrosserie est un peu plus grand (épaisseur fixe, pas proportionnelle)
carBody.set = (i, pos, q, s, c) => {
  M4.compose(pos, q, s); carBody.m.setMatrixAt(i, M4); carBody.m.setColorAt(i, c);
  M4.compose(pos, q, SC.copy(s).addScalar(.25)); carBody.o.setMatrixAt(i, M4);
};
function updateCars(dt) {
  cars.forEach((cr, i) => {
    cr.s += cr.d * cr.sp * dt * (cr.go ?? 1); // go : freinage quand le héros est devant (13e-ville-reagit.js)
    if (cr.s > RL || cr.s < -RL) { cr.d = -cr.d; cr.s = Math.max(-RL, Math.min(RL, cr.s)); } // demi-tour au bout de l'île
    const lane = cr.d * 4.2, along = cr.rd.ax;
    const D = cr.dim, k = cr.kind;
    QT.setFromAxisAngle(Y, along === 'z' ? (cr.d > 0 ? 0 : Math.PI) : (cr.d > 0 ? Math.PI / 2 : -Math.PI / 2));
    const fwd = SC.set(0, 0, 1).applyQuaternion(QT).clone();
    if (along === 'z') PO.set(cr.rd.c - lane, 0, cr.s); else PO.set(cr.s, 0, cr.rd.c + lane);
    const base = PO.clone();
    if (k === 'car') {
      carBody.set(i, PO.setY(.85), QT, bodyS, cr.c);
      carTop.set(i, PO.set(base.x - fwd.x * .3, 1.85, base.z - fwd.z * .3), QT, topS);
    } else if (k === 'bus') { // long, haut, une bande de vitres sombres tout du long
      carBody.set(i, PO.set(base.x, D.y0 + D.H / 2, base.z), QT, vS.set(D.W, D.H, D.L), cr.c);
      carTop.set(i, PO.set(base.x + fwd.x * .2, D.y0 + D.H * .68, base.z + fwd.z * .2), QT, vS.set(D.W + .06, D.H * .3, D.L - 1.2));
    } else if (k === 'truck') { // camion : grande remorque à l'arrière, cabine sombre à l'avant
      carBody.set(i, PO.set(base.x - fwd.x * 1.3, D.y0 + D.H / 2, base.z - fwd.z * 1.3), QT, vS.set(D.W, D.H, D.L - 2.6), cr.c);
      carTop.set(i, PO.set(base.x + fwd.x * (D.L / 2 - 1.25), D.y0 + 1.15, base.z + fwd.z * (D.L / 2 - 1.25)), QT, vS.set(D.W - .1, 2.3, 2.4));
    }
    else if (k === 'taxi') {
      carBody.set(i, PO.setY(.85), QT, bodyS, cr.c);
      carTop.set(i, PO.set(base.x - fwd.x * .3, 1.85, base.z - fwd.z * .3), QT, topS);
    }
    else if (k === 'van') { // camionnette : caisse haute, pare-brise sombre à l'avant
      carBody.set(i, PO.set(base.x, D.y0 + D.H / 2, base.z), QT, vS.set(D.W, D.H, D.L), cr.c);
      carTop.set(i, PO.set(base.x + fwd.x * (D.L / 2 - .55), D.y0 + D.H * .7, base.z + fwd.z * (D.L / 2 - .55)), QT, vS.set(D.W + .04, D.H * .35, 1.2));
    }
    else if (k === 'moto') { // moto : petit corps, pilote (buste sombre) penché dessus
      carBody.set(i, PO.set(base.x, .75, base.z), QT, vS.set(.55, .5, 1.7), cr.c);
      carTop.set(i, PO.set(base.x - fwd.x * .15, 1.45, base.z - fwd.z * .15), QT, vS.set(.6, .9, .55));
    }
    carSign.set(i, PO.set(base.x - fwd.x * .3, 2.45, base.z - fwd.z * .3), QT, k === 'taxi' ? SC.set(1, 1, 1) : SC.set(0, 0, 0));
    // roues : elles tournent avec la distance parcourue
    const rot = cr.s * cr.d / .4, isM = k === 'moto', wr = isM ? .85 : 1;
    WQ.copy(QT).multiply(WQ2.setFromAxisAngle(ZAXW, Math.PI / 2)).multiply(QL.setFromAxisAngle(Y, rot));
    const ax2 = D.L / 2 - (isM ? .35 : k === 'bus' || k === 'truck' ? 1.6 : .95), lw = isM ? 0 : D.W / 2 - .05;
    const rx = -fwd.z, rz = fwd.x; let w = 0;
    for (const a of [1, -1]) for (const sd of (isM ? [0, 0] : [1, -1])) {
      const sc = isM && w % 2 ? SC.set(0, 0, 0) : SC.set(wr, isM ? .5 : 1, wr);
      carWheel.set(i * 4 + w++, PO.set(base.x + fwd.x * ax2 * a + rx * lw * sd, .4 * wr, base.z + fwd.z * ax2 * a + rz * lw * sd), WQ, sc);
    }
    const hl = D.L / 2 + .05, ly = k === 'car' || k === 'taxi' ? .9 : k === 'moto' ? .95 : D.y0 + .55;
    carLight.set(i * 2, PO.set(base.x + fwd.x * hl, ly, base.z + fwd.z * hl), QT, lightS, HEAD);
    carLight.set(i * 2 + 1, PO.set(base.x - fwd.x * hl, ly, base.z - fwd.z * hl), QT, lightS, TAIL);
  });
  carBody.done(); carTop.done(); carLight.done(); carWheel.done(); carSign.done();
}

// ===== piétons =====
// ils font le tour des pâtés de maisons sur les trottoirs, d'un pas tranquille
const peds = [], SW = BS / 2 - 1.4, PER = SW * 8;
for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
  if (inPark(i * P, j * P, 2)) continue;
  const n = 3 + Math.floor(rnd() * 3);
  for (let k = 0; k < n; k++) peds.push({ cx: i * P, cz: j * P, u: rnd() * PER, sp: vrnd(1.2, 2) * (rnd() < .5 ? 1 : -1), ph: rnd() * 6, c: CAR_C[Math.floor(rnd() * CAR_C.length)], skin: new THREE.Color().setHSL(vrnd(.05, .1), .45, vrnd(.3, .75)) });
}
// six types de passants, d'après les planches de référence (ref/) : livreur, cadre, mamie, ado, ouvrier, joggeuse.
// Tout est instancié (une poignée d'appels de dessin pour le millier de passants) ; chaque pièce suit la racine du passant.
const PED_T = [
  { top: '#2fc4c8', low: '#3b404c', shoe: '#2fa0a8', hair: ['#1a1210', '#2b1a12'], sp: [1.6, 2.2] },                 // livreur : casque, sacoche
  { top: '#1f2a4a', low: '#5b5f68', shoe: '#6a3a22', hair: ['#2a2018', '#3a3530', '#141018'], sp: [1.4, 1.9] },       // cadre : manteau long, cravate, attaché-case
  { top: '#6b8a3a', low: '#b9a07c', shoe: '#6a4228', hair: ['#d4d4da', '#b8b8c0'], sp: [.75, 1.05], stoop: .12 },     // mamie : gilet vert, canne, cabas
  { top: '#efe4cc', low: '#3f66a8', shoe: '#f2f2f2', hair: ['#141018', '#2a1a10'], sp: [1.3, 1.8] },                  // ado : sweat crème, doudoune orange, casque audio
  { top: '#3a3a42', low: '#3a5f9a', shoe: '#7a5230', hair: ['#2a1a10', '#141018'], sp: [1.2, 1.6] },                  // ouvrier : gilet fluo, casque de chantier
  { top: '#e0459a', low: '#1f2238', shoe: '#e07a9a', hair: ['#2a1810', '#141018', '#5a3418'], sp: [3.2, 4.2], run: true }, // joggeuse : bandeau, queue de cheval
];
let pedSeed = 9173; const pedRnd = () => (pedSeed = (pedSeed * 16807) % 2147483647) / 2147483647; // à part : ne décale pas le reste de la ville
const PED_BY = PED_T.map(() => []);
for (const pd of peds) {
  const t = pd.t = Math.floor(pedRnd() * PED_T.length), T0 = PED_T[t];
  pd.ti = PED_BY[t].length; PED_BY[t].push(pd);
  pd.sp = Math.sign(pd.sp) * (T0.sp[0] + pedRnd() * (T0.sp[1] - T0.sp[0]));
  const jit = (hex, a) => { const c = new THREE.Color(hex), h = {}; c.getHSL(h); return c.setHSL(h.h + (pedRnd() - .5) * a, h.s, Math.min(.95, Math.max(.05, h.l + (pedRnd() - .5) * a))); };
  pd.cTop = jit(T0.top, .08); pd.cLow = jit(T0.low, .08); pd.cShoe = new THREE.Color(T0.shoe);
  pd.cHair = new THREE.Color(T0.hair[Math.floor(pedRnd() * T0.hair.length)]);
  pd.skin = new THREE.Color().setHSL(.05 + pedRnd() * .05, .42, .24 + pedRnd() * .52);
  pd.hs = .93 + pedRnd() * .13; // taille
}
const pedNP = peds.length, pedS = new V3(1.2, 1.2, 1.2); // pedS : taille des habitants des toits
const pedInst = (geo, n, ink = 0) => { const I = inst(geo, toon(0xffffff), Math.max(1, n), ink); I.ink = ink; return I; };
const pedBody = pedInst(new THREE.CapsuleGeometry(.26, .48, 3, 8), pedNP, 1.12);           // buste (13d s'en sert pour les ombres)
const pedHead = pedInst(new THREE.SphereGeometry(.2, 10, 8), pedNP, 1.12);
const pedHair = pedInst(new THREE.SphereGeometry(.215, 10, 6, 0, Math.PI * 2, 0, Math.PI * .55), pedNP);
const pedLeg = pedInst(new THREE.CapsuleGeometry(.11, .74, 2, 6), pedNP * 2, 1.18);
const pedArm = pedInst(new THREE.CapsuleGeometry(.08, .52, 2, 6), pedNP * 2, 1.2);
const pedShoe = pedInst(new THREE.BoxGeometry(.2, .12, .34), pedNP * 2);
const pedNT = t => PED_BY[t].length;
// le téléphone des passants qui photographient le chat, et son flash
const pedPhone = pedInst(new THREE.BoxGeometry(.16, .28, .03), pedNP);
const pedFlash = inst(new THREE.SphereGeometry(.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), pedNP, 0);
const PH_C = new THREE.Color('#1c1a24'), PLH = new V3(), PLD2 = new V3();
// --- chiens : quelques passants promènent le leur ; il aboie et sautille quand le chat passe près de lui ---
const DOG_C = ['#c8925a', '#3a2e28', '#f2efe8', '#8a5a32', '#d9c39a', '#5a5a62'].map(c => new THREE.Color(c));
const DOGS = [];
for (const pd of peds) if (pd.t !== 5 && pedRnd() < .035) DOGS.push({ pd, c: DOG_C[Math.floor(pedRnd() * DOG_C.length)], s: .8 + pedRnd() * .55, ph: pedRnd() * 6, bk: 0, barkT: pedRnd() * 2, hop: 0 });
const DN_ = DOGS.length;
const dogBody = pedInst(new THREE.CapsuleGeometry(.17, .42, 3, 8), DN_, 1.14), dogHead = pedInst(new THREE.SphereGeometry(.15, 10, 8), DN_, 1.14);
const dogSnout = pedInst(new THREE.BoxGeometry(.13, .1, .16), DN_, 1.15), dogNose = pedInst(new THREE.SphereGeometry(.035, 6, 4), DN_);
const dogEar = pedInst(new THREE.BoxGeometry(.07, .16, .1), DN_ * 2, 1.2), dogLeg = pedInst(new THREE.CapsuleGeometry(.045, .2, 2, 5), DN_ * 4, 1.25);
const dogTail = pedInst(new THREE.ConeGeometry(.045, .3, 5), DN_, 1.2);
const DOG_K = new THREE.Color('#141018'), DQ = new THREE.Quaternion(), DQ2 = new THREE.Quaternion(), DLD = new V3(), DPO = new V3(), DSC = new V3();
function updateDogs(dt) {
  const cp = camera.position;
  DOGS.forEach((g, i) => {
    const o = g.pd, fx = Math.sin(o.yaw || 0), fz = Math.cos(o.yaw || 0);
    // il marche à côté de son maître, un peu devant (en laisse)
    const tx = o.x + fz * .8 + fx * .5, tz = o.z - fx * .8 + fz * .5;
    if (g.x === undefined) { g.x = tx; g.z = tz; g.yaw = o.yaw || 0; }
    const mx = tx - g.x, mz = tz - g.z, md = Math.hypot(mx, mz);
    g.x += mx * Math.min(1, dt * 6); g.z += mz * Math.min(1, dt * 6);
    // le chat est là : il se tourne vers lui, sautille et aboie
    const dx = p.x - g.x, dz = p.z - g.z, dh = Math.hypot(dx, dz);
    const sees = mode === 'play' && dh < 16 && p.y < 9 && !o.fallT;
    g.bk += ((sees ? 1 : 0) - g.bk) * Math.min(1, dt * 5);
    let yw = md > .02 ? Math.atan2(mx, mz) : g.yaw;
    if (g.bk > .01) { let d = Math.atan2(dx, dz) - yw; d = Math.atan2(Math.sin(d), Math.cos(d)); yw += d * g.bk; }
    let dy = yw - g.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.yaw += dy * Math.min(1, dt * 8);
    if (sees && (g.barkT -= dt) < 0) { g.barkT = .9 + Math.random() * .9; g.hop = .35; sfx.bark(Math.hypot(g.x - cp.x, g.z - cp.z)); if (Math.random() < .25) popAtHero('OUAF!', 'pk'); }
    g.hop = Math.max(0, g.hop - dt);
    const hopY = g.hop > 0 ? Math.sin(g.hop / .35 * Math.PI) * .25 : 0;
    const walk = Math.min(1, md * 8 + Math.abs(o.sp || 0) * .5 * (1 - g.bk));
    g.ph += dt * 13 * walk;
    // loin : on ne recalcule qu'une image sur trois
    if ((g.x - cp.x) ** 2 + (g.z - cp.z) ** 2 > 140 * 140 && (i + pedFrame) % 3) return;
    DQ.setFromAxisAngle(Y, g.yaw); PRM.compose(DPO.set(g.x, CURB + hopY, g.z), DQ, DSC.setScalar(g.s));
    DQ2.setFromAxisAngle(XAX, Math.PI / 2); pPart(dogBody, i, 0, .42, 0, DQ2, 1, 1, 1, g.c);
    const hy = .62 + (g.bk > .5 ? Math.sin(T * 30) * .015 : 0);
    pPart(dogHead, i, 0, hy, .36, null, 1, 1, 1, g.c); pPart(dogSnout, i, 0, hy - .04, .5, null, 1, 1, 1, g.c); pPart(dogNose, i, 0, hy - .02, .58, null, 1, 1, 1, DOG_K);
    for (const sd of [-1, 1]) { DQ2.setFromAxisAngle(new V3(0, 0, 1), sd * (.35 + g.bk * .25)); pPart(dogEar, i * 2 + (sd > 0), sd * .11, hy + .1, .34, DQ2, 1, 1, 1, DOG_K.clone().lerp(g.c, .5)); }
    let k = 0;
    for (const zz of [.22, -.22]) for (const sd of [-1, 1]) { // pattes : trot en diagonale
      const a = Math.sin(g.ph + (zz > 0 ? 0 : Math.PI) + (sd > 0 ? Math.PI : 0)) * .55 * walk;
      DLD.set(0, -Math.cos(a), Math.sin(a)); pLimb(dogLeg, i * 4 + k++, sd * .1, .34, zz, DLD, .3, g.c);
    }
    // queue : remue (beaucoup quand il aboie)
    DQ2.setFromAxisAngle(XAX, -.7).multiply(QL.setFromAxisAngle(new V3(0, 0, 1), Math.sin(T * (g.bk > .5 ? 22 : 9)) * .5));
    pPart(dogTail, i, 0, .52, -.32, DQ2, 1, 1, 1, g.c);
  });
  for (const I of [dogBody, dogHead, dogSnout, dogNose, dogEar, dogLeg, dogTail]) I.done();
}
const PACC = { // accessoires, une instance par passant du type
  helmet: pedInst(new THREE.SphereGeometry(.245, 10, 6, 0, Math.PI * 2, 0, Math.PI * .5), pedNT(0), 1.1), bag: pedInst(new THREE.BoxGeometry(.38, .42, .18), pedNT(0), 1.1),
  coat: pedInst(new THREE.CylinderGeometry(.27, .33, .62, 8), pedNT(1), 1.1), tie: pedInst(new THREE.BoxGeometry(.07, .34, .03), pedNT(1)), case: pedInst(new THREE.BoxGeometry(.38, .28, .1), pedNT(1), 1.12),
  cane: pedInst(new THREE.CylinderGeometry(.025, .025, 1, 5), pedNT(2)), tote: pedInst(new THREE.BoxGeometry(.32, .36, .1), pedNT(2), 1.1),
  vest: pedInst(new THREE.CapsuleGeometry(.29, .34, 3, 8), pedNT(3), 1.1), phones: pedInst(new THREE.TorusGeometry(.15, .04, 5, 12), pedNT(3)),
  hat: pedInst(new THREE.SphereGeometry(.26, 10, 6, 0, Math.PI * 2, 0, Math.PI * .5), pedNT(4), 1.1), hivis: pedInst(new THREE.CapsuleGeometry(.285, .38, 3, 8), pedNT(4), 1.1), band: pedInst(new THREE.CylinderGeometry(.29, .29, .07, 10), pedNT(4)),
  headband: pedInst(new THREE.TorusGeometry(.2, .03, 4, 12), pedNT(5)), tail: pedInst(new THREE.ConeGeometry(.07, .36, 6), pedNT(5)),
};
const PAC = { helmet: '#25b6b8', bag: '#d8d24a', tie: '#a8242c', case: '#7a4a2a', cane: '#6a4228', tote: '#e8dcbc', vest: '#e8642c', phones: '#8a8a96', hat: '#f2c21a', hivis: '#ff8a1e', band: '#e8f03a', headband: '#ff4f9a' };
for (const k in PAC) PAC[k] = new THREE.Color(PAC[k]);
const PRM = new THREE.Matrix4(), PLM = new THREE.Matrix4(), PWM = new THREE.Matrix4(), plq = new THREE.Quaternion(), plq2 = new THREE.Quaternion(), plp = new V3(), pls = new V3(), plo = new V3();
// pose une pièce dans le repère du passant (racine PRM)
function pPart(I, i, x, y, z, q, sx, sy, sz, col) {
  PLM.compose(plp.set(x, y, z), q || Q0, pls.set(sx, sy, sz)); PWM.multiplyMatrices(PRM, PLM); I.m.setMatrixAt(i, PWM); if (col) I.m.setColorAt(i, col);
  if (I.o) { PLM.compose(plp, q || Q0, pls.multiplyScalar(I.ink)); PWM.multiplyMatrices(PRM, PLM); I.o.setMatrixAt(i, PWM); }
}
// membre pendu à un pivot, orienté selon la direction d (repère du passant) ; renvoie le bout dans plo
function pLimb(I, i, px, py, pz, d, len, col) {
  plq.setFromUnitVectors(DN, d);
  pPart(I, i, px + d.x * len / 2, py + d.y * len / 2, pz + d.z * len / 2, plq, 1, 1, 1, col);
  return plo.set(px + d.x * len, py + d.y * len, pz + d.z * len);
}
const PLD = new V3(), PLDR = new V3(), PHP = new V3(), PQI = new THREE.Quaternion();
const PD = new V3(), QL = new THREE.Quaternion(), XAX = new V3(1, 0, 0), DN = new V3(0, -1, 0);
let pedK = 0; // côté du pâté où se trouve le dernier passant calculé (0 à 3)
function pedAt(pd, out, ec = 0) { // position sur le tour du pâté ; ec : écart vers la rue (+) ou vers la façade (-)
  let u = ((pd.u % PER) + PER) % PER; const L = SW * 2;
  const k = Math.min(3, Math.floor(u / L)), a = (u - k * L - SW) * pd.sw / SW, o = pd.sw + ec; pedK = k;
  return k === 0 ? out.set(pd.cx + a, 0, pd.cz - o) : k === 1 ? out.set(pd.cx + o, 0, pd.cz + a) : k === 2 ? out.set(pd.cx - a, 0, pd.cz + o) : out.set(pd.cx - o, 0, pd.cz - a);
}
// le trottoir va de la façade (32 m du centre du pâté) à la bordure (39 m), arbres et bancs vers 37,6 m. Chaque passant garde sa file :
// un sens près des façades, l'autre côté rue. Quand il s'écarte du chat, il reste entre « mur » et « rue »
const TROTTOIR = { files: [34.3, 35.7], large: .9, mur: 32.8, rue: 37, bond: 2.8 };
peds.forEach((pd, i) => { pd.sw = TROTTOIR.files[pd.sp > 0 ? 1 : 0] + (i * .618) % 1 * TROTTOIR.large; });
const pedNext = new V3();
let pedFrame = 0;
function updatePeds(dt) {
  pedFrame++;
  const cp = camera.position, hsCat = Math.hypot(v.x, v.z);
  peds.forEach((pd, i) => {
    pedAt(pd, PO);
    // le héros passe au-dessus (ou file à toute allure) : on s'arrête, on lève la tête et on le montre du doigt
    const dx = p.x - PO.x, dz = p.z - PO.z, dy = p.y - 2, dh = Math.hypot(dx, dz);
    const near = p.y < 4 && dh < 14 && hsCat > 14; // le chat file tout près : il presse le pas
    const see = mode === 'play' && !pd.fallT && dh < 60 && (p.y > 7 || Math.hypot(v.x, v.z) > 30) && Math.hypot(dh, dy) > 4;
    pd.watch = (pd.watch || 0) + ((see ? 1 : 0) - (pd.watch || 0)) * Math.min(1, dt * (see ? 4 : 1.5));
    // le chat se promène tout près, tranquille : certains sortent leur téléphone et le prennent en photo
    if (pd.photoT > 0) { pd.photoT = Math.max(0, pd.photoT - dt); if (pd.fallT || dh > 22) pd.photoT = Math.min(pd.photoT, .25); }
    else if (mode === 'play' && !pd.fallT && p.y < 4 && dh < 13 && dh > 2.5 && hsCat < 9 && Math.random() < dt * .45) { pd.photoD = pd.photoT = 3 + Math.random() * 2.5; }
    const pk = pd.photoT > 0 ? Math.min(1, (pd.photoD - pd.photoT) * 4, pd.photoT * 4) : 0;
    // il fonce droit sur eux : on fait un bond de côté, les bras en l'air
    const dodge = mode === 'play' && !pd.fallT && p.y < 4 && hsCat > 22 && dh < 8 + hsCat * .12 && (dx * v.x + dz * v.z) < 0 && Math.abs(dx * v.z - dz * v.x) < 3 * hsCat; // (seulement si le chat passe vraiment près)
    if (dodge && !(pd.dk > .05)) { // il part du côté opposé au chat, sans entrer dans la façade ni descendre du trottoir
      const lat = [pd.cz - p.z, p.x - pd.cx, p.z - pd.cz, pd.cx - p.x][pedK], loin = lat - TROTTOIR.mur > TROTTOIR.rue - lat ? TROTTOIR.mur : TROTTOIR.rue;
      pd.dS = Math.max(-TROTTOIR.bond, Math.min(TROTTOIR.bond, loin - pd.sw)); if (Math.random() < .3) popAtHero(['OUAH!', 'HOLÀ!', 'ATTENTION!'][Math.floor(Math.random() * 3)], 'pk');
    }
    pd.dk = (pd.dk || 0) + ((dodge ? 1 : 0) - (pd.dk || 0)) * Math.min(1, dt * (dodge ? 16 : 1.2));
    const wk = pd.watch, go = pd.fallT ? 0 : (1 - wk) * (1 - pk), TY = PED_T[pd.t];
    pd.u += pd.sp * dt * (near ? 2.4 : 1) * go; pd.ph += dt * Math.abs(pd.sp) * (near ? 9 : TY.run ? 2.6 : 5) * go;
    pedAt(pd, PO); pd.u += pd.sp * .2; pedAt(pd, pedNext); pd.u -= pd.sp * .2;
    let yw = Math.atan2(pedNext.x - PO.x, pedNext.z - PO.z);
    { const c = pd.cap === undefined ? yw : pd.cap, d = yw - c; yw = pd.cap = c + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 6); } // (au coin, il tourne au lieu de pivoter d'un coup)
    const fk = Math.max(wk, pk, pd.dk * .6);
    if (fk > .01) { let dyw = Math.atan2(dx, dz) - yw; dyw = Math.atan2(Math.sin(dyw), Math.cos(dyw)); yw += dyw * fk; }
    if (pd.dk > .01) pedAt(pd, PO, (pd.dS || 0) * pd.dk); // l'écart
    QT.setFromAxisAngle(Y, yw);
    pd.x = PO.x; pd.z = PO.z; pd.yaw = yw;
    // loin de la caméra : la pose n'est recalculée qu'une image sur trois (on ne voit pas la différence)
    if (!pd.fallT && (pd.x - cp.x) ** 2 + (pd.z - cp.z) ** 2 > 160 * 160 && (i + pedFrame) % 3) return;
    let lie = 0;
    if (pd.fallT) { // percuté : à terre un instant, puis il se relève
      pd.fallT = Math.max(0, pd.fallT - dt);
      const k = Math.min(1, pd.fallT * 2); lie = Math.min(1, (2.2 - pd.fallT) * 6) * k;
      QT.multiply(QL.setFromAxisAngle(XAX, -1.45 * lie));
    }
    const run = TY.run && go > .5, sw = Math.sin(pd.ph) * (run ? .85 : .5) * go * (1 - lie);
    const bob = Math.abs(Math.sin(pd.ph)) * (run ? .18 : .08) * go;
    if (wk > .01) QT.multiply(QL.setFromAxisAngle(XAX, -.22 * wk)); // penché en arrière, la tête levée
    if (TY.stoop) QT.multiply(QL.setFromAxisAngle(XAX, TY.stoop * (1 - wk)));
    SC.setScalar(pd.hs); PRM.compose(PO.setY(CURB + bob + .02 - .6 * lie), QT, SC);
    // jambes, chaussures
    for (const s of [-1, 1]) {
      const a = sw * s; PLD.set(0, -Math.cos(a), Math.sin(a));
      const e = pLimb(pedLeg, i * 2 + (s > 0), s * .13, 1.02, 0, PLD, .9, pd.cLow);
      pPart(pedShoe, i * 2 + (s > 0), e.x, e.y + .02, e.z + .07, null, 1, 1, 1, pd.cShoe);
    }
    // buste, tête, cheveux
    pPart(pedBody, i, 0, 1.45, 0, null, 1, 1, .72, pd.cTop);
    pPart(pedHead, i, 0, 2.08 - .06 * wk, -.08 * wk, null, 1, 1, 1, pd.skin);
    pPart(pedHair, i, 0, 2.11 - .06 * wk, -.1 * wk, null, 1, 1, 1, pd.cHair);
    // bras : le gauche balance ; le droit balance, ou montre le héros du doigt
    const ar = run ? 1.25 : 1; let hand = null;
    PLD.set(0, -Math.cos(-sw * ar), Math.sin(-sw * ar)).normalize();
    if (pk > .01) PLD.lerp(PLD2.set(-.32, .25, .9).normalize(), pk); // les deux mains tiennent le téléphone devant le visage
    if (pd.dk > .01) PLD.lerp(PLD2.set(.45, .88, .1).normalize(), pd.dk); // bras en l'air
    PLD.normalize(); PLH.copy(pLimb(pedArm, i * 2, .34, 1.8, 0, PLD, .7, pd.cTop));
    PLDR.set(0, -Math.cos(sw * ar), Math.sin(sw * ar));
    if (wk > .01) { PQI.copy(QT).invert(); PD.set(dx, dy - .5, dz).normalize().applyQuaternion(PQI); PLDR.lerp(PD, wk); }
    if (TY.stoop && pk < .5) PLDR.set(0, -.95, .3); // la canne
    if (pk > .01) PLDR.lerp(PLD2.set(.32, .25, .9).normalize(), pk);
    if (pd.dk > .01) PLDR.lerp(PLD2.set(-.45, .88, .1).normalize(), pd.dk);
    PLDR.normalize(); hand = pLimb(pedArm, i * 2 + 1, -.34, 1.8, 0, PLDR, .7, pd.cTop); PHP.copy(hand);
    // téléphone et flash : de temps en temps, clic !
    if (pk > .01) {
      PLH.add(PHP).multiplyScalar(.5); pPart(pedPhone, i, PLH.x, PLH.y + .08, PLH.z + .03, null, pk, pk, pk, PH_C);
      if (pk > .95 && !(pd.flT > 0) && Math.random() < dt * 1.1) { pd.flT = .09; sfx.shutter(Math.hypot(PO.x - cp.x, PO.z - cp.z)); }
    } else pPart(pedPhone, i, 0, 0, 0, null, 0, 0, 0, PH_C);
    if (pd.flT > 0) { pd.flT -= dt; pPart(pedFlash, i, PLH.x, PLH.y + .12, PLH.z + .12, null, 1, 1, 1); } else pPart(pedFlash, i, 0, 0, 0, null, 0, 0, 0);
    // accessoires du type
    const j = pd.ti;
    if (pd.t === 0) { pPart(PACC.helmet, j, 0, 2.13, 0, null, 1, 1, 1, PAC.helmet); pPart(PACC.bag, j, 0, 1.45, -.3, null, 1, 1, 1, PAC.bag); }
    else if (pd.t === 1) {
      pPart(PACC.coat, j, 0, .98, 0, null, 1, 1, .78, pd.cTop); pPart(PACC.tie, j, 0, 1.6, .2, null, 1, 1, 1, PAC.tie);
      pPart(PACC.case, j, PHP.x, PHP.y - .16, PHP.z, null, 1, 1, 1, PAC.case);
    } else if (pd.t === 2) {
      pPart(PACC.cane, j, PHP.x, PHP.y - .5, PHP.z + .05, null, 1, 1, 1, PAC.cane); pPart(PACC.tote, j, .42, 1.25, 0, null, 1, 1, 1, PAC.tote);
    } else if (pd.t === 3) {
      pPart(PACC.vest, j, 0, 1.47, 0, null, 1, 1, .74, PAC.vest); plq2.setFromAxisAngle(XAX, Math.PI / 2); pPart(PACC.phones, j, 0, 1.9, .02, plq2, 1, 1, 1, PAC.phones);
    } else if (pd.t === 4) {
      pPart(PACC.hat, j, 0, 2.15, 0, null, 1.05, 1, 1.1, PAC.hat); pPart(PACC.hivis, j, 0, 1.47, 0, null, 1, 1, .74, PAC.hivis); pPart(PACC.band, j, 0, 1.55, 0, null, 1, 1, .74, PAC.band);
    } else {
      plq2.setFromAxisAngle(XAX, Math.PI / 2); pPart(PACC.headband, j, 0, 2.13, 0, plq2, 1, 1, 1, PAC.headband);
      plq2.setFromAxisAngle(XAX, 2.6 + Math.sin(pd.ph * 2) * .25 * go); pPart(PACC.tail, j, 0, 2.12, -.27, plq2, 1, 1, 1, pd.cHair); // queue de cheval qui balance
    }
  });
  for (const I of [pedBody, pedHead, pedHair, pedLeg, pedArm, pedShoe, pedPhone, pedFlash]) I.done();
  updateDogs(dt);
  for (const k in PACC) PACC[k].done();
}

// ===== toits =====
// de vrais toits : rebord, climatiseurs dont le ventilateur tourne, cages d'escalier, châteaux d'eau en bois,
// antennes à feu rouge, panneaux solaires, potagers, et quelques habitants qui prennent l'air.
// Tout est tangible (on peut se poser, grimper ou buter dessus), sauf les rebords bas : on court jusqu'au vide sans accrocher.
const roofTops = B.filter(b => !b.bridge && b.max.y > 15 && b.max.x - b.min.x > 13 && b.max.z - b.min.z > 13 && !inPark((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, 2)
  && !B.some(o => o !== b && Math.abs(o.min.y - b.max.y) < .5 && o.min.x < b.max.x && o.max.x > b.min.x && o.min.z < b.max.z && o.max.z > b.min.z));
const RP = { ac: [], fan: [], stair: [], door: [], tank: [], tankTop: [], leg: [], ant: [], antL: [], sol: [], garden: [], ledge: [], folk: [] };
const ROOF_C = ['#8b86a8', '#a39fbd', '#6f6a90'].map(c => new THREE.Color(c));
for (const b of roofTops) {
  const y = b.max.y, x0 = b.min.x + 2.5, x1 = b.max.x - 2.5, z0 = b.min.z + 2.5, z1 = b.max.z - 2.5;
  // rebord tout autour (garde-corps bas)
  const cxr = (b.min.x + b.max.x) / 2, czr = (b.min.z + b.max.z) / 2, wx = b.max.x - b.min.x, wz = b.max.z - b.min.z;
  RP.ledge.push([cxr, y + .35, b.min.z + .3, wx, .7, .6], [cxr, y + .35, b.max.z - .3, wx, .7, .6], [b.min.x + .3, y + .35, czr, .6, .7, wz], [b.max.x - .3, y + .35, czr, .6, .7, wz]);
  b.lip = .7; // le chat suspendu s'agrippe en haut de ce rebord
  // (pas de collision sur les rebords : on court jusqu'au bord et on saute sans buter)
  // emplacements libres : grille de cases de 6 m, tirées au hasard
  const cells = [];
  for (let x = x0 + 3; x < x1 - 2; x += 6) for (let z = z0 + 3; z < z1 - 2; z += 6) cells.push([x, z]);
  for (let k = cells.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [cells[k], cells[j]] = [cells[j], cells[k]]; }
  const take = () => cells.pop();
  let c;
  if ((c = take())) { // cage d'escalier avec sa porte
    const [x, z] = c; RP.stair.push([x, y + 1.9, z]); RP.door.push([x, y + 1.3, z + 2.26]); addB(x - 2.2, z - 2.2, x + 2.2, z + 2.2, y, y + 3.8, ROOF_C[0]);
  }
  if (y < 110 && rnd() < .4 && (c = take())) { // château d'eau en bois sur pieds
    const [x, z] = c; RP.tank.push([x, y + 6, z]); RP.tankTop.push([x, y + 8.6, z]);
    for (const [a, d] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { RP.leg.push([x + a * 1.5, y + 1.7, z + d * 1.5]); addB(x + a * 1.5 - .15, z + d * 1.5 - .15, x + a * 1.5 + .15, z + d * 1.5 + .15, y, y + 3.4, ROOF_C[1]); }
    addB(x - 2.1, z - 2.1, x + 2.1, z + 2.1, y + 3.4, y + 9.4, ROOF_C[1]);
  }
  const nAc = 1 + Math.floor(rnd() * 3);
  for (let k = 0; k < nAc && (c = take()); k++) { const [x, z] = c; const turn = rnd() < .5; RP.ac.push([x, y + .8, z, turn ? Math.PI / 2 : 0]); RP.fan.push([x, y + 1.62, z, vrnd(4, 9)]);
    const hx = turn ? 1.2 : 1.5, hz = turn ? 1.5 : 1.2; addB(x - hx, z - hz, x + hx, z + hz, y, y + 1.6, ROOF_C[1]); }
  if (rnd() < .45 && (c = take())) { const [x, z] = c; const h = vrnd(6, 14); RP.ant.push([x, y, z, h]); addB(x - .25, z - .25, x + .25, z + .25, y, y + h, ROOF_C[2]); }
  if (rnd() < .3 && (c = take())) { const [x, z] = c; for (const d of [-1.4, 1.4]) RP.sol.push([x + d, y + .9, z]); addB(x - 2.6, z - 1.6, x + 2.6, z + 1.6, y, y + 1.5, ROOF_C[2]); }
  if (y < 90 && rnd() < .2 && (c = take())) { const [x, z] = c; RP.garden.push([x, y + .3, z]); addB(x - 2, z - 2, x + 2, z + 2, y, y + .6, ROOF_C[2]); }
  if (rnd() < .22 && (c = take())) { const [x, z] = c; RP.folk.push({ x, y, z, ph: rnd() * 6, a: rnd() * 6, c: CAR_C[Math.floor(rnd() * CAR_C.length)] }); }
}
const roofQ = new THREE.Quaternion();
const fillRoof = (geo, mat, list, ink, each) => {
  const I = inst(geo, mat, Math.max(1, list.length), ink);
  list.forEach((r, i) => { each(r, PO, roofQ.identity(), SC.set(1, 1, 1)); I.set(i, PO, roofQ, SC); });
  if (!list.length) I.m.count = 0; I.done(); return I;
};
const cGrey = toon(0x9c98b8);
fillRoof(new THREE.BoxGeometry(1, 1, 1), toon(0x5a547c), RP.ledge, 0, (r, P_, q, s) => { P_.set(r[0], r[1], r[2]); s.set(r[3], r[4], r[5]); });
fillRoof(new THREE.BoxGeometry(3, 1.6, 2.4), cGrey, RP.ac, 1.08, (r, P_, q) => { P_.set(r[0], r[1], r[2]); q.setFromAxisAngle(Y, r[3]); });
const roofFans = fillRoof(new THREE.BoxGeometry(1.7, .08, .28), toon(0x2a2250), RP.fan, 0, (r, P_) => P_.set(r[0], r[1], r[2]));
fillRoof(new THREE.BoxGeometry(4.4, 3.8, 4.4), toon(0xb3a9d6), RP.stair, 1.05, (r, P_) => P_.set(r[0], r[1], r[2]));
fillRoof(new THREE.BoxGeometry(1.3, 2.4, .1), toon(0xff4f8b), RP.door, 0, (r, P_) => P_.set(r[0], r[1], r[2]));
fillRoof(new THREE.CylinderGeometry(2.1, 2.1, 5.2, 14), toon(0xa0623a), RP.tank, 1.06, (r, P_) => P_.set(r[0], r[1], r[2]));
fillRoof(new THREE.ConeGeometry(2.4, 1.6, 14), toon(0x4a2e22), RP.tankTop, 1.06, (r, P_) => P_.set(r[0], r[1] + .8, r[2]));
fillRoof(new THREE.BoxGeometry(.3, 3.4, .3), toon(0x3b2a3a), RP.leg, 0, (r, P_) => P_.set(r[0], r[1], r[2]));
fillRoof(new THREE.CylinderGeometry(.12, .2, 1, 5), toon(0x3a3458), RP.ant, 0, (r, P_, q, s) => { P_.set(r[0], r[1] + r[3] / 2, r[2]); s.set(1, r[3], 1); });
const antLights = fillRoof(new THREE.SphereGeometry(.35, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2a3a }), RP.ant, 0, (r, P_) => P_.set(r[0], r[1] + r[3], r[2]));
fillRoof(new THREE.BoxGeometry(2.4, .12, 3.4), toon(0x2b3f8f), RP.sol, 0, (r, P_, q) => { P_.set(r[0], r[1], r[2]); q.setFromAxisAngle(new V3(1, 0, 0), -.45); });
fillRoof(new THREE.BoxGeometry(4, .6, 4), toon(0x4f9a5a), RP.garden, 1.05, (r, P_) => P_.set(r[0], r[1], r[2]));
const folkBody = inst(new THREE.CapsuleGeometry(.36, .8, 3, 8), toon(0xffffff), Math.max(1, RP.folk.length), 1.15);
const folkHead = inst(new THREE.SphereGeometry(.3, 8, 6), toon(0xffffff), Math.max(1, RP.folk.length), 1.15);
const SKIN = new THREE.Color('#f1c9a5');
function updateRoofs(dt) {
  // ventilateurs : seulement ceux qui sont proches (le reste ne se voit pas tourner de loin)
  RP.fan.forEach((r, i) => {
    if (Math.abs(r[0] - p.x) > 160 || Math.abs(r[2] - p.z) > 160) return;
    r[4] = (r[4] || 0) + r[3] * dt; roofQ.setFromAxisAngle(Y, r[4]); roofFans.set(i, PO.set(r[0], r[1], r[2]), roofQ, SC.set(1, 1, 1));
  });
  roofFans.done();
  antLights.m.visible = Math.sin(T * 2.4) > 0 && nightAmt > .3; // feux d'obstacle : la nuit, clignotants
  // habitants des toits : ils regardent la ville et se balancent un peu ; ils se retournent vers le héros s'il passe
  RP.folk.forEach((f, i) => {
    const d = Math.hypot(p.x - f.x, p.z - f.z), look = d < 25 && Math.abs(p.y - f.y) < 15;
    const ta = look ? Math.atan2(p.x - f.x, p.z - f.z) : f.a + Math.sin(T * .2 + f.ph) * .6;
    f.cur = f.cur === undefined ? ta : f.cur + Math.atan2(Math.sin(ta - f.cur), Math.cos(ta - f.cur)) * Math.min(1, dt * 4);
    QT.setFromAxisAngle(Y, f.cur); const bob = look ? Math.abs(Math.sin(T * 9 + f.ph)) * .35 : Math.sin(T * 1.3 + f.ph) * .04; // il saute de joie
    folkBody.set(i, PO.set(f.x, f.y + 1.15 + bob, f.z), QT, pedS, f.c); folkHead.set(i, PO.set(f.x, f.y + 2.35 + bob, f.z), QT, pedS, SKIN);
  });
  if (!RP.folk.length) folkBody.m.count = folkHead.m.count = 0;
  folkBody.done(); folkHead.done();
}

// ===== points d'accroche en plus =====
// mâts d'éclairage du parc et moyeu de la grande roue : de quoi se balancer au-dessus du parc, où il n'y a pas d'immeubles.
const mastL = [];
for (let k = 0; k < 8; k++) { // mâts autour du bassin
  const a = k / 8 * Math.PI * 2 + .3, x = PARK.cx + Math.cos(a) * 52, z = PARK.cz + Math.sin(a) * 52;
  mastL.push([x, z]); addB(x - .6, z - .6, x + .6, z + .6, 0, 42, ROOF_C[2]);
}
{ const w = wheel.position; addB(w.x - 2.2, w.z - 2.6, w.x + 2.2, w.z + 2.6, w.y - 2.2, w.y + 2.2, ROOF_C[1]); } // moyeu de la grande roue
{
  const mast = inst(new THREE.CylinderGeometry(.45, .7, 42, 8), toon(0x3a3458), mastL.length, 1.1);
  const lampG = inst(new THREE.SphereGeometry(1.3, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c8 }), mastL.length, 0);
  mastL.forEach(([x, z], i) => { mast.set(i, PO.set(x, 21, z), Q0, SC.set(1, 1, 1)); lampG.set(i, PO.set(x, 42.5, z), Q0, SC.set(1, 1, 1)); });
  mast.done(); lampG.done();
}

// ===== oiseaux =====
// des volées de pigeons posées sur les toits : elles s'envolent quand le héros passe près d'elles, puis reviennent plus tard
const flocks = [];
{
  const roofs = B.filter(b => !b.bridge && b.max.y > 20 && b.max.y < 130 && b.max.x - b.min.x > 14 && !inPark(b.min.x, b.min.z, 5));
  for (let k = 0; k < 16 && roofs.length; k++) {
    const b = roofs.splice(Math.floor(rnd() * roofs.length), 1)[0];
    const home = [];
    for (let j = 0; j < 7; j++) home.push(new V3(vrnd(b.min.x + 1.5, b.max.x - 1.5), b.max.y + .3, rnd() < .5 ? b.min.z + vrnd(.8, 2) : b.max.z - vrnd(.8, 2)));
    flocks.push({ home, st: 'perch', t: 0, pos: home.map(h => h.clone()), vel: home.map(() => new V3()), ph: home.map(() => rnd() * 6) });
  }
}
// et des groupes posés sur les trottoirs, au pied des immeubles (tirage à part : la ville ne change pas)
{
  let sd = 77; const fr = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (let k = 0; k < 26; k++) {
    const i = Math.floor(fr() * 9) - 4, j = Math.floor(fr() * 9) - 4, cx = i * P, cz = j * P;
    if (inPark(cx, cz, 2)) continue;
    const side = fr() < .5 ? -1 : 1, alongX = fr() < .5, off = fr() * 40 - 20, home = [];
    for (let q = 0; q < 7; q++) {
      const a = off + fr() * 6 - 3, o = side * (SW + .6 + fr() * 1.6);
      home.push(alongX ? new V3(cx + a, CURB + .3, cz + o) : new V3(cx + o, CURB + .3, cz + a));
    }
    flocks.push({ home, st: 'perch', t: 0, pos: home.map(h => h.clone()), vel: home.map(() => new V3()), ph: home.map(() => fr() * 6) });
  }
}
const NB = flocks.length * 7;
const birdBody = inst(new THREE.SphereGeometry(.32, 7, 5), toon(0x8a86b0), NB, 1.25);
const wingGeo = new THREE.BoxGeometry(.9, .06, .38); wingGeo.translate(.45, 0, 0);
const wingL = inst(wingGeo, toon(0x6d6898), NB), wingR = inst(wingGeo, toon(0x6d6898), NB);
const birdS = new V3(1, .8, 1.4), wingS = new V3(1, 1, 1), ZERO = new V3(0, 0, 0), QW = new THREE.Quaternion();
function updateBirds(dt) {
  let b = 0;
  for (const fl of flocks) {
    const c = fl.home[0], d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z);
    fl.t += dt;
    if (fl.st === 'perch' && d < (c.y < 1 ? 14 : 20) && mode === 'play') {
      fl.st = 'fly'; fl.t = 0;
      play('envol', Math.max(.15, .8 * (1 - d / 30)), vary(.08));
      fl.vel.forEach((v0, j) => { v0.set(fl.pos[j].x - p.x, 0, fl.pos[j].z - p.z).normalize().multiplyScalar(vrnd(6, 10)); v0.y = vrnd(5, 9); });
    } else if (fl.st === 'fly' && fl.t > 9) { fl.st = 'gone'; fl.t = 0; }
    else if (fl.st === 'gone' && fl.t > 20 && d > 70) { fl.st = 'perch'; fl.home.forEach((h, j) => fl.pos[j].copy(h)); }
    fl.pos.forEach((bp, j) => {
      let flap = 0, yaw = fl.ph[j];
      if (fl.st === 'fly') {
        const v0 = fl.vel[j]; v0.y += dt * 1.5; v0.x += Math.sin(T * 2 + j) * dt * 3; bp.addScaledVector(v0, dt);
        flap = Math.sin(T * 26 + j * 1.7); yaw = Math.atan2(v0.x, v0.z);
      } else if (fl.st === 'perch') {
        fl.ph[j] += dt * (Math.sin(T * .7 + j) > .8 ? 3 : 0); // petits mouvements de tête
      }
      const vis = fl.st !== 'gone';
      QT.setFromAxisAngle(Y, yaw);
      birdBody.set(b, bp, QT, vis ? birdS : ZERO);
      const open = fl.st === 'fly' ? .2 + flap * .9 : -1.35; // ailes repliées le long du corps une fois posé
      QW.setFromEuler(EU.set(0, yaw - Math.PI / 2, open)); wingL.set(b, bp, QW, vis ? wingS : ZERO);
      QW.setFromEuler(EU.set(0, yaw + Math.PI / 2, -open)); wingR.set(b, bp, QW, vis ? wingS : ZERO);
      b++;
    });
  }
  birdBody.done(); wingL.done(); wingR.done();
}

// ===== cycle jour / nuit =====
// cycle : crépuscule → nuit → aube → jour → crépuscule (l'heure de départ se choisit dans les options). dayAmt / nightAmt servent aussi aux ambiances sonores.
const DAY_LEN = 480; // 8 minutes pour un cycle jour/nuit complet
const KEYS = [ // [moment du cycle, heure affichée par l'horloge, ambiance]
  [0, 18, 'dusk'], [.1, 21, 'night'], [.4, 28, 'night'], [.52, 30.5, 'dawn'], [.62, 33, 'day'], [.88, 41, 'day'], [1, 42, 'dusk'],
];
const LOOK = {
  dusk: { hs: '#a89cff', hg: '#4a2050', top: '#1d1450', fog: '#b0559a', sun: [-.55, .32, -.75], sunCol: '#ffe099', glow: '#ff8c4d', lum: 1, night: .35, stars: 1, hemi: .85, dl: 1.5, dlc: '#ffc9a0' },
  night: { hs: '#6a5cff', hg: '#1c1236', top: '#05031a', fog: '#2b1d55', sun: [.35, .55, .55], sunCol: '#e6ecff', glow: '#4a5cff', lum: .58, night: 1, stars: 1.4, hemi: .42, dl: .45, dlc: '#9db0ff' },
  dawn: { hs: '#ffc2b8', hg: '#4e2f4a', top: '#2e3c8c', fog: '#f09a7c', sun: [.55, .2, .75], sunCol: '#fff0b0', glow: '#ff9a6a', lum: .92, night: .45, stars: .25, hemi: .8, dl: 1.3, dlc: '#ffd2b0' },
  day: { hs: '#d8e6ff', hg: '#6f6478', top: '#3c78d8', fog: '#b9d4f2', sun: [.4, .62, .55], sunCol: '#fffbe8', glow: '#ffe8b0', lum: 1.22, night: 0, stars: 0, hemi: 1.1, dl: 1.8, dlc: '#fff1dc' },
};
for (const k in LOOK) { const L = LOOK[k]; for (const c of ['top', 'fog', 'sunCol', 'glow', 'dlc']) L[c] = new THREE.Color(L[c]); L.sun = new V3(...L.sun).normalize(); }
let dayPh = HEURES[settings.heure], dayAmt = 1, nightAmt = 0, clockH = 9.5; // la partie commence à l'heure choisie dans les options
const smooth = x => x * x * (3 - 2 * x), sunTmp = new V3();
const hemiS = new THREE.Color(), hemiT = new THREE.Color();
function updateDayNight(dt) {
  dayPh = (dayPh + dt / DAY_LEN) % 1;
  let i = 0; while (i < KEYS.length - 2 && dayPh >= KEYS[i + 1][0]) i++;
  const [t0, h0, a] = KEYS[i], [t1, h1, b] = KEYS[i + 1], k = smooth((dayPh - t0) / (t1 - t0)), A = LOOK[a], Bk = LOOK[b];
  clockH = (h0 + (h1 - h0) * (dayPh - t0) / (t1 - t0)) % 24;
  TOP.copy(A.top).lerp(Bk.top, k); FOG.copy(A.fog).lerp(Bk.fog, k);
  SUN.copy(sunTmp.copy(A.sun).lerp(Bk.sun, k).normalize());
  sky.material.uniforms.sunCol.value.copy(A.sunCol).lerp(Bk.sunCol, k);
  sky.material.uniforms.glow.value.copy(A.glow).lerp(Bk.glow, k);
  sky.material.uniforms.stars.value = A.stars + (Bk.stars - A.stars) * k;
  lumU.value = A.lum + (Bk.lum - A.lum) * k; nightU.value = nightAmt = A.night + (Bk.night - A.night) * k;
  dayAmt = Math.max(0, 1 - nightAmt * 2.2);
  hemi.intensity = A.hemi + (Bk.hemi - A.hemi) * k;
  hemi.color.copy(hemiS.set(A.hs)).lerp(hemiT.set(Bk.hs), k); hemi.groundColor.copy(hemiS.set(A.hg)).lerp(hemiT.set(Bk.hg), k); // ciel bleu le jour, violet au crépuscule, bleu nuit la nuit
  dl.intensity = A.dl + (Bk.dl - A.dl) * k; dl.color.copy(A.dlc).lerp(Bk.dlc, k); dl.position.copy(SUN).multiplyScalar(100); SUNC.copy(dl.color);
  neonU.value = nightAmt;
  // profondeur la nuit : la brume commence plus près et prend la teinte de la lueur de la ville ;
  // les immeubles lointains s'estompent en silhouettes violettes, le premier plan se détache
  FOG.lerp(NIGHT_HAZE, .32 * nightAmt);
  const fn = FN * (1 - .45 * nightAmt), ff = FF * (1 - .3 * nightAmt);
  fogU.fogNear.value = scene.fog.near = fn; fogU.fogFar.value = scene.fog.far = ff;
  fogFar.fogNear.value = 650 * (1 - .4 * nightAmt); fogFar.fogFar.value = 3100 * (1 - .25 * nightAmt);
}
const NIGHT_HAZE = new THREE.Color('#5a46a0');

// ===== mise à jour de tout le décor animé, à chaque image =====
function updateCity(dt) {
  updateDayNight(dt);
  signMat.uniforms.time.value = T;
  statue.rotation.y += dt * .25;
  wheelRot.rotation.z += dt * .06;
  cabins.forEach((c, k) => { const a = k / 12 * Math.PI * 2 + wheelRot.rotation.z; c.position.set(Math.cos(a) * WR, Math.sin(a) * WR - 2, 0); });
  beacon.visible = Math.sin(T * 3.2) > .2;
  neonRings.forEach((r, k) => r.material.color.setHSL((.5 + .08 * Math.sin(T * .8 + k)) % 1, 1, .45 + .25 * nightAmt));
  for (const [hH, hM] of clockHands) { hH.rotation.z = -(clockH % 12) / 12 * Math.PI * 2; hM.rotation.z = -(clockH % 1) * Math.PI * 2; }
  updateCars(dt); updatePeds(dt); updateBirds(dt); updateRoofs(dt);
}
