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

// ===== enseignes =====
// les commerces de 03a : bandeaux sur les façades, enseignes verticales en drapeau (certaines grésillent), et une enseigne au-dessus des vitrines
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
    rnd(); const flick = rnd() < .14 ? 1 : 0, yaw = Math.atan2(nx, nz); // (le premier tirage ne sert plus : il garde la ville identique)
    if (rnd() < .55) { // bandeau
      const w = Math.min(faceW * .7, vrnd(8, 22) * .85), h = w / 4 + 0 * vrnd(2.4, 3.8), y = vrnd(6, Math.min(34, hh - 6)), off = vrnd(-.25, .25) * (faceW - w);
      signs.push({ pos: new V3(fx + nx * .3 + tx * off, y, fz + nz * .3 + tz * off), size: new V3(w, h, .5), yaw, flick });
    } else { // enseigne verticale en drapeau, près d'un angle
      const h = vrnd(8, 16), y = vrnd(h / 2 + 4, Math.min(hh - h / 2 - 2, 40)), off = (rnd() < .5 ? -1 : 1) * (faceW / 2 - 3);
      if (y < h / 2 + 4) continue;
      const w = h / 3.5, o = w / 2 + .1; signs.push({ pos: new V3(fx + nx * o + tx * off, y, fz + nz * o + tz * off), size: new V3(w, h, .6), yaw: yaw + Math.PI / 2, haute: true, flick });
    }
  }
}
const signRnd = signs.map(() => rnd() * 100);
// ces enseignes et celles des vitrines sont éparpillées : jamais deux à moins de ENS_LOIN mètres, et jamais deux fois le même magasin dans le coin
const ENS_LOIN = 17, ENS_MEME = 90;
{
  const bas = B.filter(b => b.t && b.min.y < 1), SW_ = 7.2, cand = []; // au-dessus des vitrines : calé sur les boutiques du shader (03), une tous les 7,2 m
  signs.forEach((s, i) => cand.push({ s, rang: vhash(s.pos.x, s.pos.z, 26) * .6 + (s.flick ? 0 : .02), gres: signRnd[i] }));
  for (const b of bas) for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const a0 = nx ? b.min.z : b.min.x, a1 = nx ? b.max.z : b.max.x, f = nx ? (nx > 0 ? b.max.x : b.min.x) : (nz > 0 ? b.max.z : b.min.z);
    for (let k = Math.ceil(a0 / SW_ - .06); (k + 1) * SW_ < a1 + .45; k++) {
      const u = (k + .5) * SW_, x = nx ? f + nx * .16 : u, z = nz ? f + nz * .16 : u, t = vhash(k + nx * 17, f + nz * 19, 24), yaw = Math.atan2(nx, nz), haut = b.max.y;
      if (bas.some(o => o !== b && o.min.x < x + nx * 1.5 && o.max.x > x + nx * 1.5 && o.min.z < z + nz * 1.5 && o.max.z > z + nz * 1.5)) continue; // collé à l'immeuble voisin
      const s = t < .3 && haut > 14 ? { pos: new V3(x + nx * 1.1, 8.9, z + nz * 1.1), size: new V3(1.9, 6.65, .4), yaw: yaw + Math.PI / 2, flick: t < .03 ? 1 : 0, haute: true } // en drapeau : elle se lit en remontant la rue
        : t > .9 && haut > 26 && u - 8 > a0 && u + 8 < a1 ? { pos: new V3(x + nx * .1, 11.5 + 4.6 * Math.floor((t - .9) * 29), z + nz * .1), size: new V3(14.4, 3.6, .5), yaw, flick: 0 } // grand bandeau de façade
          : { pos: new V3(x, 4.73, z), size: new V3(5.2, 1.3, .32), yaw, flick: 0 };
      cand.push({ s, rang: vhash(k + nx * 11, f + nz * 13, 23), gres: t * 100 });
    }
  }
  cand.sort((a, b) => a.rang - b.rang); signs.length = signRnd.length = 0;
  for (const { s, gres } of cand) {
    if (sousEcran(s.pos.x, s.pos.y, s.pos.z, 4)) continue;
    const pris = new Set(); let serre = false;
    for (const o of signs) { const d = Math.hypot(o.pos.x - s.pos.x, o.pos.z - s.pos.z); if (d < ENS_LOIN) { serre = true; break; } if (d < ENS_MEME) pris.add(o.num); }
    if (serre) continue;
    const L = s.haute ? 32 : ENSEIGNES.length, n0 = Math.floor(vhash(s.pos.x, s.pos.z, 27) * L); let num = n0; // (32 : celles qui ont un nom court)
    for (let k = 0; k < L; k++) if (!pris.has((n0 + k * 5) % L)) { num = (n0 + k * 5) % L; break; }
    s.num = num; s.uv = s.haute ? ENS_HAUT[num] : ENS_COUCHE[num]; signs.push(s); signRnd.push(gres);
  }
}
const neonU = { value: 1 };
const signGeo = new THREE.BoxGeometry(1, 1, 1);
const cellAttr = new Float32Array(signs.length * 4), fxAttr = new Float32Array(signs.length * 2);
signs.forEach((s, i) => { cellAttr.set(s.uv, i * 4); fxAttr.set([signRnd[i] || 0, s.flick], i * 2); });
signGeo.setAttribute('cadre', new THREE.InstancedBufferAttribute(cellAttr, 4)); signGeo.setAttribute('gres', new THREE.InstancedBufferAttribute(fxAttr, 2));
const signMat = new THREE.ShaderMaterial({
  uniforms: { ...fogU, neon: neonU, time: { value: 0 }, atlas: { value: ensTex } },
  // le texte est sur les deux grandes faces ; la tranche prend la couleur du bord (encre)
  vertexShader: `attribute vec4 cadre; attribute vec2 gres; varying vec3 vW; varying vec2 vUv; varying vec2 vS; varying float vF;
    void main(){ vUv=cadre.xy+cadre.zw*(abs(normal.z)>.5?uv:vec2(.004)); vS=gres;
      vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vF=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D atlas; uniform vec3 fogCol; uniform float fogNear, fogFar, neon, time; varying vec2 vUv; varying vec2 vS; varying float vF; varying vec3 vW;
    ${FOGF}
    void main(){
      float fl=vS.y>.5?mix(.4,1.,step(.25,fract(sin(floor(time*9.+vS.x))*91.7))):1.; // grésillement
      vec3 c=texture2D(atlas,vUv).rgb*(.86-.04*neon)*fl;
      gl_FragColor=vec4(mix(c,fogMix(c,fogCol,fogNear,fogFar,vF,vW),.75),1.); }`,
});
const signI = new THREE.InstancedMesh(signGeo, signMat, signs.length); signI.frustumCulled = false; scene.add(signI);
signs.forEach((s, i) => { M4.compose(s.pos, QT.setFromAxisAngle(Y, s.yaw), s.size); signI.setMatrixAt(i, M4); });
signI.instanceMatrix.needsUpdate = true;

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
// un peu plus de circulation : 8 véhicules de plus par rue (sans toucher au hasard de la ville : rien d'autre ne change)
ROADS.forEach((rd, r) => { for (let k = 0; k < 8; k++) { const n = r * 8 + k, f = q => (n * q + .37) % 1; cars.push({ rd, d: (n + r) % 2 ? 1 : -1, s: (f(.618034) * 2 - 1) * RL, sp: 10 + 7 * f(.754878), c: CAR_C[n * 5 % CAR_C.length] }); } });
// gabarits : voiture, bus, camion (tirés à part du hasard de la ville : rien d'autre ne change)
// L longueur, W largeur, H hauteur de la caisse, y0 garde au sol
// (capot : hauteur du capot ; toit : hauteur du toit, et où il commence et finit)
const VEH = { citadine: { L: 4.8, W: 2.3, H: 1.1, y0: .3, capot: 1.2, toit: [2.15, -1.85, .5] }, berline: { L: 5.6, W: 2.3, H: 1.1, y0: .3, capot: 1.2, toit: [2.1, -1.55, .8] }, van: { L: 5.6, W: 2.4, H: 2.3, y0: .4, capot: 1.3, toit: [2.7, -2.75, .95, 1.08] }, velo: { L: 2.4, W: .7, H: 1, y0: .1, capot: 1.02, toit: [1.68, -1.16, -.54, .34] },
  bus: { L: 12.6, W: 2.9, H: 3.4, y0: .35 }, truck: { L: 9.5, W: 2.7, H: 3.3, y0: .45, capot: 2.9, toit: [3.75, -4.7, 1.86, 1.35] } };
const TAXI_C = new THREE.Color('#ffd23f'), VAN_C = [new THREE.Color('#d6cfc2'), new THREE.Color('#3a6ad8'), new THREE.Color('#e0533d')];
const BUS_C = new THREE.Color('#e0533d'), TRUCK_C = [new THREE.Color('#8f63ea'), new THREE.Color('#2aa9c9'), new THREE.Color('#ff8a3d')];
cars.forEach((cr, i) => {
  const h = (i * 7919 + 13) % 100;
  cr.kind = h < 8 ? 'bus' : h < 15 ? 'truck' : h < 25 ? 'van' : h < 40 ? 'taxi' : h < 49 ? 'velo' : 'car';
  cr.modele = cr.kind === 'car' ? (i % 5 < 3 ? 'citadine' : 'berline') : { van: 'camionnette', truck: 'camion' }[cr.kind] || cr.kind; cr.dim = VEH[cr.kind === 'taxi' ? 'berline' : VEH[cr.kind] ? cr.kind : cr.modele];
  if (cr.kind === 'taxi') cr.c = TAXI_C;
  if (cr.kind === 'van') { cr.c = VAN_C[i % 3]; cr.sp = Math.min(cr.sp, 15); }
  cr.voie = cr.kind === 'velo' ? 6.75 : 4.2; // distance au milieu de la rue : les vélos roulent près du trottoir
  if (cr.kind === 'velo') cr.sp = 6.5 + i % 4 * .7;
  if (cr.kind === 'bus') { cr.c = BUS_C; cr.sp = Math.min(cr.sp, 12); }
  if (cr.kind === 'truck') { cr.c = TRUCK_C[i % 3]; cr.sp = Math.min(cr.sp, 13); }
});
// au départ, personne n'est dans personne : dans chaque file, on écarte ceux qui se touchent
for (const rd of ROADS) for (const d of [1, -1]) for (const velo of [true, false]) {
  const L = cars.filter(c => c.rd === rd && c.d === d && (c.kind === 'velo') === velo).sort((a, b) => a.s - b.s);
  for (let k = 1; k < L.length; k++) L[k].s = Math.max(L[k].s, L[k - 1].s + (L[k].dim.L + L[k - 1].dim.L) / 2 + 3);
  for (let k = L.length - 1, m = RL; k >= 0; k--) { L[k].s = Math.min(L[k].s, m); if (k) m = L[k].s - (L[k].dim.L + L[k - 1].dim.L) / 2 - 3; }
}
// place d'un véhicule sur sa file, et sa direction (angle rendu). À Miaou Square, il s'écarte pour contourner la place comme à un rond-point :
// l'écart monte et redescend en douceur ; les vélos, déjà côté trottoir, ne s'écartent qu'une fois passé l'angle
const GIRO = { ecart: 3.4, auto: 14, velo: 8.5 };
function voiePos(cr, out) {
  const z = cr.rd.ax === 'z', u = cr.s - (z ? SQUARE.z : SQUARE.x), l = cr.kind === 'velo' ? GIRO.velo : GIRO.auto; let e = 0, pente = 0;
  if (Math.abs(u) < l && cr.rd.c === (z ? SQUARE.x : SQUARE.z)) { const c = Math.cos(Math.PI / 2 * u / l); e = GIRO.ecart * c * c; pente = -GIRO.ecart * Math.PI / 2 / l * Math.sin(Math.PI * u / l); }
  const lane = cr.d * (cr.voie + e);
  if (z) { out.set(cr.rd.c - lane, 0, cr.s); return Math.atan2(-pente, cr.d); }
  out.set(cr.s, 0, cr.rd.c + lane); return Math.atan2(cr.d, pente);
}
function updateCars(dt) {
  vehiculesDebut();
  cars.forEach((cr, i) => {
    cr.s += cr.d * cr.sp * dt * (cr.go ?? 1); // go : freinage quand le héros est devant (13e-ville-reagit.js)
    if (cr.s > RL || cr.s < -RL) { cr.d = -cr.d; cr.s = Math.max(-RL, Math.min(RL, cr.s)); } // demi-tour au bout de l'île
    QT.setFromAxisAngle(Y, voiePos(cr, PO));
    const base = PO.clone();
    cr.x = base.x; cr.z = base.z; cr.q = (cr.q || new THREE.Quaternion()).copy(QT); // (13d s'en sert pour les ombres)
    vehiculePose(cr, base, QT, dt); // modèle 3D (04v)
  });
  vehiculesFin();
}

// ===== piétons =====
// ils font le tour des pâtés de maisons sur les trottoirs, d'un pas tranquille
const peds = [], SW = BS / 2 - 1.4, PER = SW * 8;
for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
  if (inPark(i * P, j * P, 2)) continue;
  const n = 3 + Math.floor(rnd() * 3);
  for (let k = 0; k < n; k++) peds.push({ cx: i * P, cz: j * P, u: rnd() * PER, sp: vrnd(1.2, 2) * (rnd() < .5 ? 1 : -1), ph: rnd() * 6, c: CAR_C[Math.floor(rnd() * CAR_C.length)], skin: new THREE.Color().setHSL(vrnd(.05, .1), .45, vrnd(.3, .75)) });
}
// des passants en plus, tirés à part pour ne pas changer le reste de la ville
// plus : passants ajoutés par pâté ; loin : au-delà, on ne les dessine plus ; chiens : part des passants qui promènent le leur ; evite : distance où ils se contournent
const FOULE = { plus: 18, loin: 340, chiens: .11, evite: 45 };
{
  let sd = 4177; const r = () => (sd = sd * 48271 % 2147483647) / 2147483647, L = new Map(); for (const pd of peds) L.set(pd.cx + ',' + pd.cz, [pd.cx, pd.cz]);
  for (const [cx, cz] of L.values()) for (let k = 0; k < FOULE.plus; k++) peds.push({ cx, cz, u: (k + r()) / FOULE.plus * PER, sp: r() < .5 ? 1 : -1, ph: r() * 6 });
  const G = new Map(); peds.forEach((pd, i) => { const k = pd.cx + ',' + pd.cz; if (!G.has(k)) G.set(k, []); G.get(k).push(pd); pd.gr = G.get(k); pd.rg = i; });
}
// six types de passants, d'après les planches de référence (ref/) : livreur, cadre, mamie, ado, ouvrier, joggeuse.
// Tout est instancié (une poignée d'appels de dessin pour le millier de passants) ; chaque pièce suit la racine du passant.
const PED_T = [ // vitesse de marche ; stoop : dos penché ; run : il court
  { sp: [1.6, 2.2] },              // livreur
  { sp: [1.4, 1.9] },              // cadre
  { sp: [.75, 1.05], stoop: .12 }, // mamie
  { sp: [1.3, 1.8] },              // ado
  { sp: [1.2, 1.6] },              // ouvrier
  { sp: [3.2, 4.2], run: true },   // joggeuse
];
let pedSeed = 9173; const pedRnd = () => (pedSeed = (pedSeed * 16807) % 2147483647) / 2147483647; // à part : ne décale pas le reste de la ville
const PED_BY = PED_T.map(() => []);
for (const pd of peds) {
  const t = pd.t = Math.floor(pedRnd() * PED_T.length), T0 = PED_T[t];
  pd.ti = PED_BY[t].length; PED_BY[t].push(pd);
  pd.sp = Math.sign(pd.sp) * (T0.sp[0] + pedRnd() * (T0.sp[1] - T0.sp[0]));
  pd.skin = new THREE.Color().setHSL(.05 + pedRnd() * .05, .42, .24 + pedRnd() * .52);
  pd.hs = .93 + pedRnd() * .13; // taille
}
const pedInst = (geo, n, ink = 0) => { const I = inst(geo, toon(0xffffff), Math.max(1, n), ink); I.ink = ink; return I; };
// le téléphone des passants qui photographient le chat, et son flash
const PHOTOS = 40; // téléphones visibles en même temps, au plus
const pedPhone = pedInst(new THREE.BoxGeometry(.16, .28, .03), PHOTOS);
const pedFlash = inst(new THREE.SphereGeometry(.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), PHOTOS, 0);
const PH_C = new THREE.Color('#1c1a24'), PLH = new V3(), PLD2 = new V3();
// --- chiens : quelques passants promènent le leur ; il aboie et sautille quand le chat passe près de lui ---
const DOGS = [];
for (const pd of peds) if (pd.t !== 5 && pedRnd() < FOULE.chiens) DOGS.push({ pd }); // (la suite dans 04t-chiens.js)
const PRM = new THREE.Matrix4(), PLM = new THREE.Matrix4(), PWM = new THREE.Matrix4(), plq = new THREE.Quaternion(), plq2 = new THREE.Quaternion(), plp = new V3(), pls = new V3(), plo = new V3();
// pose une pièce dans le repère du passant (racine PRM)
function pPart(I, i, x, y, z, q, sx, sy, sz, col) {
  PLM.compose(plp.set(x, y, z), q || Q0, pls.set(sx, sy, sz)); PWM.multiplyMatrices(PRM, PLM); I.m.setMatrixAt(i, PWM); if (col) I.m.setColorAt(i, col);
  if (I.o) { PLM.compose(plp, q || Q0, pls.multiplyScalar(I.ink)); PWM.multiplyMatrices(PRM, PLM); I.o.setMatrixAt(i, PWM); }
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
const PASSANT_3D = {}; // modèles 3D des passants, remplis par 04p-*.js (voir 04q)
function updatePeds(dt) {
  const cp = camera.position, hsCat = Math.hypot(v.x, v.z);
  for (const M of PASSANTS) if (M) M.debut();
  let nPh = 0;
  peds.forEach(pd => {
    // loin de la caméra : il avance, sans être dessiné
    if (pd.loin = Math.abs(pd.cx - cp.x) > FOULE.loin || Math.abs(pd.cz - cp.z) > FOULE.loin) { pd.u += pd.sp * dt; return; }
    const ev = pd.ev || 0; pedAt(pd, PO, ev);
    // le héros passe au-dessus (ou file à toute allure) : on s'arrête, on lève la tête et on le montre du doigt
    const dx = p.x - PO.x, dz = p.z - PO.z, dy = p.y - 2, dh = Math.hypot(dx, dz);
    // hors de l'image et loin du chat : il continue son chemin, sans pose ni dessin
    if (pd.hors = dh > 65 && !pd.fallT && horsVue(PO.x, 1.5, PO.z, 3)) { pd.u += pd.sp * dt; pd.x = PO.x; pd.z = PO.z; pd.cap = undefined; pd.watch = pd.photoT = pd.dk = 0; return; }
    const near = p.y < 4 && dh < 14 && hsCat > 14; // le chat file tout près : il presse le pas
    const see = mode === 'play' && !pd.fallT && dh < 60 && (p.y > 7 || Math.hypot(v.x, v.z) > 30) && Math.hypot(dh, dy) > 4;
    pd.watch = (pd.watch || 0) + ((see ? 1 : 0) - (pd.watch || 0)) * Math.min(1, dt * (see ? 4 : 1.5));
    // le chat se promène tout près, tranquille : certains sortent leur téléphone et le prennent en photo
    if (pd.photoT > 0) { pd.photoT = Math.max(0, pd.photoT - dt); if (pd.fallT || dh > 22) pd.photoT = Math.min(pd.photoT, .25); }
    else if (mode === 'play' && !pd.fallT && p.y < 4 && dh < 13 && dh > 2.5 && hsCat < 9 && Math.random() < dt * .45) { pd.photoD = pd.photoT = 3 + Math.random() * 2.5; succPlus('photo', 1); }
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
    if (dh < FOULE.evite) { // il contourne ceux qu'il croise ou dépasse, sans quitter le trottoir
      let e = 0; for (const o of pd.gr) if (o !== pd && o.x !== undefined) { const l = Math.hypot(o.x - PO.x, o.z - PO.z); if (l < 1.9) e += ((pd.sw + ev - o.sw - (o.ev || 0)) || pd.rg - o.rg) > 0 ? 1.9 - l : l - 1.9; }
      e = Math.max(32.9 - pd.sw, Math.min(37 - pd.sw, Math.max(-1.6, Math.min(1.6, ev * .9 + e * .5)))); pd.ev = ev + (e - ev) * Math.min(1, dt * 4);
    }
    pedAt(pd, PO, ev); pd.u += pd.sp * .2; pedAt(pd, pedNext, ev); pd.u -= pd.sp * .2;
    let yw = Math.atan2(pedNext.x - PO.x, pedNext.z - PO.z);
    { const c = pd.cap === undefined ? yw : pd.cap, d = yw - c; yw = pd.cap = c + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 6); } // (au coin, il tourne au lieu de pivoter d'un coup)
    const fk = Math.max(wk, pk, pd.dk * .6);
    if (fk > .01) { let dyw = Math.atan2(dx, dz) - yw; dyw = Math.atan2(Math.sin(dyw), Math.cos(dyw)); yw += dyw * fk; }
    if (pd.dk > .01) pedAt(pd, PO, ev + ((pd.dS || 0) - ev) * pd.dk); // l'écart
    QT.setFromAxisAngle(Y, yw);
    pd.x = PO.x; pd.z = PO.z; pd.yaw = yw;
    const M3 = PASSANTS[pd.t];
    let lie = 0;
    if (pd.fallT) { // percuté : à terre un instant, puis il se relève
      pd.fallT = Math.max(0, pd.fallT - dt);
      const k = Math.min(1, pd.fallT * 2); lie = Math.min(1, (2.2 - pd.fallT) * 6) * k;
      QT.multiply(QL.setFromAxisAngle(XAX, -1.45 * lie));
    }
    if (wk > .01) QT.multiply(QL.setFromAxisAngle(XAX, -.22 * wk)); // penché en arrière, la tête levée
    if (TY.stoop) QT.multiply(QL.setFromAxisAngle(XAX, TY.stoop * (1 - wk)));
    { // corps, bras et tête d'un coup
      PO.setY(CURB + .01 + .13 * lie); pd.lie = lie;
      passantPose(pd, M3, dt, { go: go * (1 - lie), wk, pk, dk: pd.dk || 0, course: TY.run ? (near ? 1 : PASSANT.foulee) : near && go > .5 ? 1 : 0, vite: near ? 2.4 : 1, lie, dx, dy, dz, dist: Math.hypot(PO.x - cp.x, PO.y - cp.y, PO.z - cp.z) });
      PRM.compose(PO, QT, SC.setScalar(pd.hs));
    }
    // téléphone et flash : de temps en temps, clic !
    if (pd.flT > 0) pd.flT -= dt;
    if (pk > .01 && nPh < PHOTOS) {
      PLH.add(PHP).multiplyScalar(.5); pPart(pedPhone, nPh, PLH.x, PLH.y + .08, PLH.z + .03, null, pk, pk, pk, PH_C);
      if (pk > .95 && !(pd.flT > 0) && Math.random() < dt * 1.1) { pd.flT = .09; sfx.shutter(Math.hypot(PO.x - cp.x, PO.z - cp.z)); }
      const fl = pd.flT > 0 ? 1 : 0; pPart(pedFlash, nPh++, PLH.x, PLH.y + .12, PLH.z + .12, null, fl, fl, fl);
    }
  });
  cyclistes(); // (04v : le livreur sur son vélo)
  habitantsToits(dt); // (04q : ils se dessinent avec les passants)
  for (const M of PASSANTS) if (M) M.fin();
  pedPhone.m.count = pedFlash.m.count = nPh; pedPhone.done(); pedFlash.done();
  updateDogs(dt);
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
const SKIN = new THREE.Color('#f1c9a5');
function updateRoofs(dt) {
  // ventilateurs : seulement ceux qui sont proches (le reste ne se voit pas tourner de loin)
  RP.fan.forEach((r, i) => {
    if (Math.abs(r[0] - p.x) > 160 || Math.abs(r[2] - p.z) > 160) return;
    r[4] = (r[4] || 0) + r[3] * dt; roofQ.setFromAxisAngle(Y, r[4]); roofFans.set(i, PO.set(r[0], r[1], r[2]), roofQ, SC.set(1, 1, 1));
  });
  roofFans.done();
  antLights.m.visible = Math.sin(T * 2.4) > 0 && nightAmt > .3; // feux d'obstacle : la nuit, clignotants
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
// des groupes en plus, par endroits : quelques coins de rue, le parc, des toits. « chaud » : un coin à pigeons, ils y reviennent vite
const VOLEES = { rue: 34, parc: 9, toit: 60, chaud: .45, ecart: 26 };
{
  let sd = 2027; const fr = () => { sd = sd + 0x6D2B79F5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const libre = (x, y, z) => !B.some(b => x > b.min.x - .5 && x < b.max.x + .5 && z > b.min.z - .5 && z < b.max.z + .5 && y < b.max.y && y > b.min.y - 1);
  const pose = (x, y, z, place) => { // un groupe de 4 à 9 autour de ce point ; place : écarts permis en x et z
    if (flocks.some(f => Math.hypot(f.home[0].x - x, f.home[0].z - z) < VOLEES.ecart)) return 0;
    const n = 4 + Math.floor(fr() * 6), home = [];
    for (let q = 0; q < n * 4 && home.length < n; q++) { const h = new V3(x + (fr() - .5) * place[0], y + .3, z + (fr() - .5) * place[1]); if (libre(h.x, h.y, h.z) && !home.some(k => Math.hypot(k.x - h.x, k.z - h.z) < .75)) home.push(h); }
    if (home.length < 4) return 0;
    flocks.push({ home, st: 'perch', t: 0, pos: home.map(h => h.clone()), vel: home.map(() => new V3()), ph: home.map(() => fr() * 6), chaud: fr() < VOLEES.chaud }); return 1;
  };
  for (let n = 0, k = 0; n < VOLEES.rue && k < 900; k++) {
    const cx = (Math.floor(fr() * 11) - 5) * P, cz = (Math.floor(fr() * 11) - 5) * P, o = (fr() < .5 ? -1 : 1) * 35, a = fr() * 60 - 30; // (35 : le milieu du trottoir)
    if (inPark(cx, cz, 2)) continue;
    n += fr() < .5 ? pose(cx + a, CURB, cz + o, [7, 1.8]) : pose(cx + o, CURB, cz + a, [1.8, 7]);
  }
  for (let n = 0, k = 0; n < VOLEES.parc && k < 300; k++) { const x = PARK.x0 + 6 + fr() * (PARK.x1 - PARK.x0 - 12), z = PARK.z0 + 6 + fr() * (PARK.z1 - PARK.z0 - 12); if (Math.hypot(x - PARK.cx, z - PARK.cz) > 33) n += pose(x, 0, z, [7, 7]); }
  const toits = B.filter(b => !b.bridge && !b.noCol && b.min.y === 0 && b.max.y > 12 && b.max.y < 120 && b.max.x - b.min.x > 14 && b.max.z - b.min.z > 14 && Math.abs(b.min.x) < 560 && Math.abs(b.min.z) < 560);
  for (let n = 0, k = 0; n < VOLEES.toit && k < 2500 && toits.length; k++) { const b = toits[Math.floor(fr() * toits.length)], x = b.min.x + 5 + fr() * (b.max.x - b.min.x - 10); n += pose(x, b.max.y, fr() < .5 ? b.min.z + 2.4 : b.max.z - 2.4, [8, 3]); }
}
const OBJET_3D = {}; // modèles 3D sans squelette (données dans 04r-*.js) ; les pigeons eux-mêmes sont dans 04s-pigeons.js

// ===== cycle jour / nuit =====
// cycle : crépuscule → nuit → aube → jour → crépuscule (l'heure de départ se choisit dans les options). dayAmt / nightAmt servent aussi aux ambiances sonores.
const DAY_LEN = 480; // 8 minutes pour un cycle jour/nuit complet
const KEYS = [ // [moment du cycle, heure affichée par l'horloge, ambiance]
  [0, 18, 'dusk'], [.1, 21, 'night'], [.4, 28, 'night'], [.52, 30.5, 'dawn'], [.62, 33, 'day'], [.88, 41, 'day'], [1, 42, 'dusk'],
];
const LOOK = {
  dusk: { hs: '#a89cff', hg: '#6a3a70', top: '#1d1450', fog: '#b0559a', sun: [-.55, .32, -.75], sunCol: '#ffe099', glow: '#ff8c4d', lum: 1, night: .35, stars: 1, hemi: 1, dl: 1.5, dlc: '#ffc9a0' },
  night: { hs: '#7f78ff', hg: '#3c3268', top: '#05031a', fog: '#2b1d55', sun: [.35, .55, .55], sunCol: '#e6ecff', glow: '#4a5cff', lum: .68, night: 1, stars: 1.4, hemi: .78, dl: .5, dlc: '#9db0ff' },
  dawn: { hs: '#ffc2b8', hg: '#6e4a66', top: '#2e3c8c', fog: '#f09a7c', sun: [.55, .2, .75], sunCol: '#fff0b0', glow: '#ff9a6a', lum: .92, night: .45, stars: .25, hemi: .95, dl: 1.3, dlc: '#ffd2b0' },
  day: { hs: '#d8e6ff', hg: '#9088a0', top: '#3c78d8', fog: '#b9d4f2', sun: [.4, .62, .55], sunCol: '#fffbe8', glow: '#ffe8b0', lum: 1.22, night: 0, stars: 0, hemi: 1.1, dl: 1.8, dlc: '#fff1dc' },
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
// ce que voit la caméra : sert à ne pas animer ni dessiner les passants et véhicules hors de l'image. La marge laisse entrer leurs ombres
const VUE = { f: new THREE.Frustum(), m: new THREE.Matrix4(), s: new THREE.Sphere() };
function vueMaj() { camera.updateMatrixWorld(); VUE.f.setFromProjectionMatrix(VUE.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
function horsVue(x, y, z, r) { const c = camera.position, d = Math.hypot(x - c.x, y - c.y, z - c.z); VUE.s.center.set(x, y, z); VUE.s.radius = d < 160 ? r + 14 : r; return d > 20 && !VUE.f.intersectsSphere(VUE.s); }
function updateCity(dt) {
  vueMaj();
  updateDayNight(dt);
  signMat.uniforms.time.value = T;
  statue.rotation.y += dt * .25;
  wheelRot.rotation.z += dt * .06;
  cabins.forEach((c, k) => { const a = k / 12 * Math.PI * 2 + wheelRot.rotation.z; c.position.set(Math.cos(a) * WR, Math.sin(a) * WR - 2, 0); });
  beacon.visible = Math.sin(T * 3.2) > .2;
  neonRings.forEach((r, k) => r.material.color.setHSL((.5 + .08 * Math.sin(T * .8 + k)) % 1, 1, .45 + .25 * nightAmt));
  for (const [hH, hM] of clockHands) { hH.rotation.z = -(clockH % 12) / 12 * Math.PI * 2; hM.rotation.z = -(clockH % 1) * Math.PI * 2; }
  PLACE.eau.value = T; for (const m of PLACE.nuit) m.emissiveIntensity = .08 + .55 * nightAmt; updateCars(dt); updatePeds(dt); updateBirds(dt); updateRoofs(dt);
}
