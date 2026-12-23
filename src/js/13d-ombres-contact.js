// ---------- ombres de contact : une tache d'ombre douce au sol sous chaque chose, partout et à toute distance ----------
// Elles complètent les ombres portées du soleil (limitées à la zone autour du héros) : immeubles, arbres, voitures,
// piétons, habitants et objets des toits, héros. Plus marquées le jour, plus légères la nuit.
const blobU = { op: { value: .35 } };
const blobMat = new THREE.ShaderMaterial({
  uniforms: { ...blobU, ...fogU },
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  vertexShader: `attribute float shape; varying vec2 vUv; varying float vS; varying float vF;
   void main(){ vUv=uv; vS=shape; vec4 mv=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); vF=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform float op, fogNear, fogFar; varying vec2 vUv; varying float vS; varying float vF;
   ${FOGF}
   void main(){ vec2 d=abs(vUv-.5)*2.;
    // rectangle aux bords adoucis (immeubles) ou ovale (le reste)
    float e = vS>.5 ? max(d.x,d.y) : length(d);
    float a = (1.-smoothstep(vS>.5?.55:.2, 1., e)) * (vS<0.?-vS:1.) * op * (1.-fogF(fogNear,fogFar,vF,0.));
    gl_FragColor=vec4(.07,.03,.16,a); }`,
});
const blobGeo = new THREE.PlaneGeometry(1, 1); blobGeo.rotateX(-Math.PI / 2);
function blobs(list) { // list : [x, y, z, sx, sz, rotY, shape] (shape < 0 : ovale, de force -shape)
  const g = blobGeo.clone(), n = Math.max(1, list.length);
  const sh = new Float32Array(n); list.forEach((b, i) => sh[i] = b[6] || 0);
  g.setAttribute('shape', new THREE.InstancedBufferAttribute(sh, 1));
  const m = new THREE.InstancedMesh(g, blobMat, n); m.frustumCulled = false; m.renderOrder = 2;
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V3(), o = new V3();
  list.forEach((b, i) => { o.set(b[0], b[1], b[2]); q.setFromAxisAngle(Y, b[5] || 0); s.set(b[3], 1, b[4]); M.compose(o, q, s); m.setMatrixAt(i, M); });
  if (!list.length) m.count = 0;
  scene.add(m); return m;
}
// --- fixes : immeubles (pied des façades), arbres, objets du parc et des toits
{
  const L = [];
  for (const b of B) {
    if (b.min.y > .5 || b.walk || b.bridge) continue;
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z, h = b.max.y - b.min.y, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    if (w > 8 && d > 8) L.push([cx, floorY(cx, cz) + .04, cz, w + 7, d + 7, 0, 1]);           // immeuble : bande d'ombre au pied des façades
    else if (h > 3) L.push([cx, floorY(cx, cz) + .04, cz, Math.max(w, d) * 2.4 + 1.2, Math.max(w, d) * 2.4 + 1.2, 0, 0]); // poteau, socle…
  }
  for (const t of trees) L.push([t.x, .05, t.z, t.s * 2.3, t.s * 2.3, 0, 0]);  // houppier des arbres
  const roofBlob = (list, dy, sx, sz) => list.forEach(r => L.push([r[0], r[1] + dy, r[2], sx, sz, r[3] && r[3] < 4 ? r[3] : 0, 0]));
  roofBlob(RP.ac, -.77, 4.4, 3.6);
  roofBlob(RP.stair, -1.87, 7, 7);
  roofBlob(RP.tank, -5.97, 6.4, 6.4);
  roofBlob(RP.sol, -.87, 3.4, 4.4);
  roofBlob(RP.garden, -.27, 5.6, 5.6);
  RP.ant.forEach(r => L.push([r[0], r[1] + .03, r[2], 1.6, 1.6, 0, 0]));
  blobs(L);
}
// --- mobiles : voitures, piétons, habitants des toits, héros (relus chaque image dans les matrices des instances)
const blobCars = blobs(cars.map(() => [0, 0, 0, 1, 1, 0, 0]));
const blobPeds = blobs(peds.map(() => [0, 0, 0, 1, 1, 0, 0]));
const blobPig = blobs(flocks.flatMap(fl => fl.home.map(() => [0, 0, 0, 1, 1, 0, -.9]))); // pigeons posés : trop petits pour l'ombre portée
const blobFolk = blobs(RP.folk.map(f => [f.x, f.y + .03, f.z, 1.5, 1.5, 0, 0]));
const blobDogs = blobs(DOGS.map(() => [0, 0, 0, 1, 1, 0, -.9]));
const BLOB_CHAT = { ventre: .45, patte: 1.3, l: 1.15, L: 2, p: .42 }; // sous le ventre : pâle et allongé ; sous chaque patte : petit et marqué
const blobHero = blobs([BLOB_CHAT.ventre, ...Array(4).fill(BLOB_CHAT.patte)].map(f => [0, 0, 0, 1, 1, 0, -f]));
const bM = new THREE.Matrix4(), bQ = new THREE.Quaternion(), bS = new V3(), bP = new V3(), bC = new V3(), bX = new V3(), bZ = new V3();
let blobHeroChk = 0, blobHeroHit = null, blobB = null; const blobO = new V3(); // blobB : ce qu'il y a autour, sauf les accroches des câbles
function updateBlobs() {
  blobU.op.value = .22 + .2 * dayAmt;
  for (let i = 0; i < cars.length; i++) {
    const cr = cars[i], D = cr.dim; if (!cr.q) continue; bP.set(cr.x, .05, cr.z); bS.set(D.W * 1.5 + .6, 1, D.L * 1.25 + .6); bM.compose(bP, cr.q, bS); blobCars.setMatrixAt(i, bM);
  }
  blobCars.instanceMatrix.needsUpdate = true;
  let np = 0; for (let i = 0; i < peds.length; i++) {
    const pd = peds[i]; if (pd.loin || pd.hors) continue; const al = pd.lie || 0; bP.set((pd.x || 0) - Math.sin(pd.yaw || 0) * 1.1 * al, CURB + .05, (pd.z || 0) - Math.cos(pd.yaw || 0) * 1.1 * al); bS.setScalar(1.6 + .9 * al).setY(1); // (tombé : sous le corps, pas sous les pieds)
    bM.compose(bP, Q0, bS); blobPeds.setMatrixAt(np++, bM);
  }
  blobPeds.count = np;
  blobPeds.instanceMatrix.needsUpdate = true;
  RP.folk.forEach((f, i) => { bP.set(f.px, f.y + .03, f.pz); bS.setScalar(1.5 - (f.saut || 0)).setY(1); bM.compose(bP, Q0, bS); blobFolk.setMatrixAt(i, bM); }); blobFolk.instanceMatrix.needsUpdate = true;
  DOGS.forEach((g, i) => { bP.set(g.x || 0, g.libre ? .04 : CURB + .05, g.z || 0); bQ.setFromAxisAngle(Y, g.yaw || 0); bS.set(g.vu ? g.s * 1.1 : 0, 1, g.vu ? g.s * 2.3 : 0); bM.compose(bP, bQ, bS); blobDogs.setMatrixAt(i, bM); }); blobDogs.instanceMatrix.needsUpdate = true;
  let k = 0;
  for (const fl of flocks) for (let j = 0; j < fl.home.length; j++) {
    const h = fl.home[j], o = fl.o[j], vu = fl.st === 'perch' || fl.st === 'retour' && o.sol ? .85 : 0; bP.set(h.x + o.x - Math.sin(o.yaw) * .1, h.y - .3 + .04, h.z + o.z - Math.cos(o.yaw) * .1); bS.set(vu, vu ? 1 : 0, vu); bM.compose(bP, Q0, bS); blobPig.setMatrixAt(k++, bM);
  }
  blobPig.instanceMatrix.needsUpdate = true;
  // héros : la tache suit le sol ou le toit juste en dessous ; elle s'élargit et pâlit avec la hauteur
  if ((blobHeroChk = (blobHeroChk + 1) % 2) === 0) { // (on ne garde que ce qui est autour du chat, relu quand il a bougé de 6 m)
    if (!blobB || Math.hypot(p.x - blobO.x, p.z - blobO.z) > 6) { blobO.copy(p); blobB = B.filter(b => !b.cable && (b.vel || b.max.x > p.x - 8 && b.min.x < p.x + 8 && b.max.z > p.z - 8 && b.min.z < p.z + 8)); }
    blobHeroHit = raycast(p, DOWN, 90, blobB);
  }
  const h = blobHeroHit;
  const mur = wallN && !grounded, ok = mur || h && h.n.y > .7;
  if (ok) {
    // la surface : le mur auquel il s'accroche, sinon le sol ou le toit juste en dessous
    const n = mur ? wallN : Y; if (mur) bC.copy(p).addScaledVector(n, -R); else bC.copy(h.point);
    const ht = mur ? 0 : Math.max(0, p.y - R - h.point.y), k = Math.max(0, 1 - ht / 40), g = (1 + ht * .04) * (.4 + .6 * k);
    // repère posé sur la surface, allongé dans le sens du corps
    bZ.copy(catHead).addScaledVector(n, -catHead.dot(n)); if (mur && bZ.lengthSq() < .05) bZ.copy(Y); bZ.normalize(); bX.crossVectors(n, bZ);
    bQ.setFromRotationMatrix(bM.makeBasis(bX, n, bZ));
    bP.copy(p).addScaledVector(n, bC.dot(n) - p.dot(n) + .05); bS.set(BLOB_CHAT.l * g, 1, BLOB_CHAT.L * g);
    bM.compose(bP, bQ, bS); blobHero.setMatrixAt(0, bM); blobHero.count = k > .02 ? 5 : 0;
    // chaque patte a sa petite ombre, qui disparaît quand elle se lève
    for (let i = 0; i < 4; i++) {
      chatBones[CF[i]].getWorldPosition(bP); const d = bP.dot(n) - bC.dot(n), hp = d - (mur ? .12 : (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S);
      const s = chatOn ? BLOB_CHAT.p * Math.max(0, 1 - Math.max(0, hp) / .3) : 0;
      bP.addScaledVector(n, .052 - d); bS.set(s, 1, s); bM.compose(bP, bQ, bS); blobHero.setMatrixAt(i + 1, bM);
    }
  } else blobHero.count = 0;
  blobHero.instanceMatrix.needsUpdate = true;
}
