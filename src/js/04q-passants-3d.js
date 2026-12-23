// ---------- passants en 3D : modèles Meshy allégés (données dans 04p-*.js), animés sur la carte graphique ----------
// Tous les passants d'un même type se dessinent en quelques appels. Leurs poses sont rangées dans une texture : une ligne par pose,
// trois cases par os. Les premières lignes sont la marche, calculée une fois pour toutes (passants éloignés) ; les suivantes sont
// refaites à chaque image pour les plus proches : marche ou course, bras qui montre le chat, téléphone, bras en l'air, tête qui le suit.
// H : taille d'un passant ; foulee : part de course dans le petit trot de la joggeuse ; près : distance du modèle détaillé ; pose : distance des poses sur mesure ; n : combien au plus par type
const PASSANT = { H: 2.32, foulee: .55, pres: 48, pose: 65, n: 28 };
// par type : taille (part de H) et couleurs du vêtement principal (turquoise dans la texture)
const PASSANT_STYLE = {
  livreur: { taille: 1, vestes: ['#22c4dc', '#22c4dc', '#ff8a2a', '#f2c21a', '#ef5a8c', '#5a7cf0', '#58c46a'] },
  cadre: { taille: 1.03, vestes: ['#1f3f78', '#1f3f78', '#4a4e5c', '#6e2338', '#2c5a4c', '#8a6a48', '#2b2d3a'] },
  mamie: { taille: .9, vestes: ['#d0202c', '#6b8a3a', '#8a5ab8', '#e08aa8', '#3f7fb0', '#d89a3a'] },
  ado: { taille: .95, vestes: ['#2f7a4a', '#e8642c', '#f2c21a', '#d63a5a', '#3a5fd0', '#7a4ac0', '#e8e0d0'] },
  ouvrier: { taille: 1.02, vestes: ['#ff8214', '#ff8214', '#d8f02a'] },
  joggeuse: { taille: .97, vestes: ['#22c4dc', '#ff4f9a', '#b06af0', '#ff7a4a', '#a8dc3a', '#f2f2f6'] },
};
const VELO = { ped: [.40, -.06], bassin: [1.16, -.4], main: [1.27, .29], bras: .17, tour: 2.6, penche: .2, n: 24 }; // (y, z) dans le repère du vélo ; tour : tours de roue par tour de pédale
const PV = { a: new V3(), b: new V3(), c: new V3(), d: new V3() };
function passant3D(nom, nb, trot = 0) { // trot : ce type court toujours (part de course dans ses poses toutes faites)
  const D = PASSANT_3D[nom], NO = D.os.length, NF = D.nf, NV = nom === 'livreur' ? 24 : 0, NL = NF + PASSANT.n + NV + 1, oct = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), Z = degonfle(oct(D.z), D.brut);
  let k = 0;
  const col = (m, c) => { const o = new Int32Array(m * c), n = m * c; for (let j = 0, i = 0; j < c; j++) for (let r = 0, a = 0; r < m; r++, i++) { const z = Z[k + i] | Z[k + n + i] << 8; o[r * c + j] = a += z & 1 ? -(z + 1) / 2 : z / 2; } k += 2 * n; return o; };
  const lots = {};
  for (const cle of ['pres', 'loin']) {
    const n = D[cle].n, g = new THREE.BufferGeometry(), at = (nm, a, c) => g.setAttribute(nm, new THREE.BufferAttribute(a, c)), f = (c, d) => Float32Array.from(col(n, c), x => x / d);
    at('position', f(3, 16000), 3); at('normal', f(3, 127), 3); at('uv', f(2, 4096), 2); at('osI', f(4, 1), 4); at('osP', f(4, 255), 4);
    g.setIndex(new THREE.BufferAttribute(Uint16Array.from(col(D[cle].f, 1)), 1)); lots[cle] = { g };
  }
  const anims = {};
  for (const a of ['marche', 'course']) { const q = Float32Array.from(col(NF, NO * 4), x => x / 16000), h = Float32Array.from(col(NF, 3), x => x / 16000); anims[a] = { q, h, foulee: D.foulee[a] }; }
  const par = D.os.map(o => o[1]), P0 = D.os.map(o => new V3(o[2], o[3], o[4])), id = n => D.os.findIndex(o => o[0] === n);
  const tx = new Float32Array(NO * 3 * NL * 4), texOs = new THREE.DataTexture(tx, NO * 3, NL, THREE.RGBAFormat, THREE.FloatType);
  const Dq = D.os.map(() => new THREE.Quaternion()), X = D.os.map(() => new V3()), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), dl = new V3(), hp = new V3();
  const M = { nom, D, anims, X, Dq, P0, id };
  const lireQ = (A, fr, i, out) => { const f0 = Math.floor(fr) % NF, f1 = (f0 + 1) % NF, u = fr - Math.floor(fr), a = (f0 * NO + i) * 4, b = (f1 * NO + i) * 4, q = A.q; out.set(q[a], q[a + 1], q[a + 2], q[a + 3]); if (u > 0) { q1.set(q[b], q[b + 1], q[b + 2], q[b + 3]); out.slerp(q1, u); } return out; };
  const lireH = (A, fr, out) => { const f0 = Math.floor(fr) % NF * 3, f1 = (Math.floor(fr) + 1) % NF * 3, u = fr - Math.floor(fr), h = A.h; return out.set(h[f0] + (h[f1] - h[f0]) * u, h[f0 + 1] + (h[f1 + 1] - h[f0 + 1]) * u, h[f0 + 2] + (h[f1 + 2] - h[f0 + 2]) * u); };
  // debout, au repos : les bras descendent le long du corps (le modèle les a écartés), les jambes se rapprochent
  const repos = {}, QZ = new V3(0, 0, 1), tour = (n, z) => { repos[id(n)] = new THREE.Quaternion().setFromAxisAngle(QZ, z); };
  tour('LeftArm', -.5); tour('RightArm', .5); tour('LeftUpLeg', -.13); tour('RightUpLeg', .13); tour('LeftFoot', .13); tour('RightFoot', -.13);
  const membre = {}; for (const [a, b] of [['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand'], ['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand']]) membre[id(a)] = { nom: a, dir: P0[id(b)].clone().sub(P0[id(a)]).normalize() };
  const TETE = id('Head'), COU = id('Neck'), qT = new THREE.Quaternion(), qR = new THREE.Quaternion(), eT = new THREE.Euler(0, 0, 0, 'YXZ');
  const ecrire = (lig, i) => { // la matrice de l'os i (Dq, X) dans la texture
    const e = Dq[i], x = e.x, y = e.y, z = e.z, w = e.w, p0 = P0[i], o = (lig * NO + i) * 12;
    const a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - z * w), c = 2 * (x * z + y * w), d = 2 * (x * y + z * w), f = 1 - 2 * (x * x + z * z), g = 2 * (y * z - x * w), h = 2 * (x * z - y * w), j = 2 * (y * z + x * w), l = 1 - 2 * (x * x + y * y);
    tx[o] = a; tx[o + 1] = b; tx[o + 2] = c; tx[o + 3] = X[i].x - (a * p0.x + b * p0.y + c * p0.z);
    tx[o + 4] = d; tx[o + 5] = f; tx[o + 6] = g; tx[o + 7] = X[i].y - (d * p0.x + f * p0.y + g * p0.z);
    tx[o + 8] = h; tx[o + 9] = j; tx[o + 10] = l; tx[o + 11] = X[i].z - (h * p0.x + j * p0.y + l * p0.z);
  };
  // écrit une pose à la ligne « lig » : phase (0 à 1), go (0 debout, 1 en marche), course (0 à 1), vise : { os: [direction, force] }, tete [lacet, tangage]
  M.pose = (lig, phase, go, course, vise, tete) => {
    const fr = (phase - Math.floor(phase)) * NF;
    lireH(anims.marche, fr, hp); if (course > 0) hp.lerp(lireH(anims.course, fr, dl), course); hp.multiplyScalar(go);
    for (let i = 0; i < NO; i++) {
      lireQ(anims.marche, fr, i, q0); if (course > 0) q0.slerp(lireQ(anims.course, fr, i, qT), course);
      if (go < 1) { qR.copy(repos[i] || Q0); q0.copy(qR.slerp(q0, go)); }
      const pa = par[i];
      if (pa < 0) { Dq[i].copy(q0); X[i].copy(P0[i]).add(hp); } else { Dq[i].copy(Dq[pa]).multiply(q0); X[i].copy(P0[i]).sub(P0[pa]).applyQuaternion(Dq[pa]).add(X[pa]); }
      if (vise && membre[i] && vise[membre[i].nom]) { const [dir, f] = vise[membre[i].nom]; if (f > .01) Dq[i].slerp(qT.setFromUnitVectors(membre[i].dir, dir), f); }
      if (tete && (i === TETE || i === COU)) Dq[i].premultiply(qT.setFromEuler(eT.set(tete[1] * .5, tete[0] * .5, 0)));
      ecrire(lig, i);
    }
  };
  // à vélo : bassin sur la selle, mains au guidon, pieds sur les pédales (deux segments pliés vers un but) ; arret : 1 = pied droit par terre
  M.poseVelo = (lig, ph, arret) => {
    const k = 1 / M.H, os = M.osV || (M.osV = Object.fromEntries(D.os.map((o, i) => [o[0], i]))), rx = (i, a) => Dq[i].setFromAxisAngle(XAX, a);
    const lie = i => X[i].copy(P0[i]).sub(P0[par[i]]).applyQuaternion(Dq[par[i]]).add(X[par[i]]);
    const plie = (a, b, c, but, pole) => { // os a → b → c, le bout c va vers « but », le pli part du côté « pole »
      const l1 = P0[b].distanceTo(P0[a]), l2 = P0[c].distanceTo(P0[b]), d = dl.copy(but).sub(X[a]), L = Math.min(d.length(), (l1 + l2) * .995); d.normalize();
      const ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), sa = Math.sqrt(Math.max(0, 1 - ca * ca)), n = hp.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
      X[c].copy(X[a]).addScaledVector(d, L); X[b].copy(X[a]).addScaledVector(d, l1 * ca).addScaledVector(n, l1 * sa);
      for (const [u, w] of [[a, b], [b, c]]) Dq[u].setFromUnitVectors(PV.a.copy(P0[w]).sub(P0[u]).normalize(), PV.b.copy(X[w]).sub(X[u]).normalize());
    };
    X[os.Hips].set(0, VELO.bassin[0] * k, VELO.bassin[1] * k); rx(os.Hips, .3);
    for (const [n, a] of [['Spine', .45], ['Spine1', .6], ['Spine2', .7], ['Neck', .4], ['Head', .06]]) { lie(os[n]); rx(os[n], a); }
    for (const [c, s] of [['Left', 1], ['Right', -1]]) {
      const e = os[c + 'Shoulder'], a = os[c + 'Arm'], f = os[c + 'ForeArm'], m = os[c + 'Hand']; lie(e); rx(e, .7); lie(a);
      plie(a, f, m, PV.c.set(s * .27, VELO.main[0], VELO.main[1]).multiplyScalar(k), PV.d.set(s * .9, -.7, -.3)); Dq[m].copy(Dq[f]);
      const j = os[c + 'UpLeg'], g = os[c + 'Leg'], t = os[c + 'Foot'], o = os[c + 'ToeBase'], an = ph + (s > 0 ? Math.PI : 0), sol = s < 0 ? arret : 0; // la pédale droite part du haut
      const inc = (.16 + .22 * Math.sin(an)) * (1 - sol) + .55 * sol, hc = (P0[t].y - .004) * M.H; // la cheville est au-dessus de la pédale, un peu en arrière
      PV.c.set(s * .17, VELO.ped[0] + Math.cos(an) * VELO.bras + .03 + hc * Math.cos(inc) + .13 * Math.sin(inc), VELO.ped[1] + Math.sin(an) * VELO.bras - .13 * Math.cos(inc) + hc * Math.sin(inc));
      if (sol > 0) PV.c.lerp(PV.d.set(-.5, .27, -.08), sol);
      lie(j); plie(j, g, t, PV.c.multiplyScalar(k), PV.d.set(s * .12, .25, 1)); rx(t, inc); lie(o); rx(o, inc * (1 - .7 * sol));
    }
    for (let i = 0; i < NO; i++) ecrire(lig, i);
  };
  M.velo = NF + PASSANT.n; M.H = PASSANT.H * PASSANT_STYLE[nom].taille; for (let f = 0; f < NV; f++) M.poseVelo(M.velo + f, f / NV * 6.283, 0);
  M.mains = []; // place des mains dans chaque pose toute faite (cabas, mallette, canne)
  for (let f = 0; f < NF; f++) { M.pose(f, f / NF, 1, trot); M.mains.push([X[id('LeftHand')].clone(), X[id('RightHand')].clone()]); }
  M.repos = NL - 1; M.pose(M.repos, 0, 0, 0); M.mains[M.repos] = [X[id('LeftHand')].clone(), X[id('RightHand')].clone()]; // la dernière ligne : debout, immobile
  texOs.needsUpdate = true;
  // --- matériaux : le toon du jeu, plus la peau qui suit les os ; la même chose pour le contour d'encre et pour l'ombre
  const uOs = { value: texOs };
  const TETE_V = `attribute vec4 osI, osP; attribute float rang; uniform highp sampler2D uOs;
mat4 osM(float i){ int c = int(i + .5) * 3, r = int(rang + .5); vec4 a = texelFetch(uOs, ivec2(c, r), 0), b = texelFetch(uOs, ivec2(c + 1, r), 0), d = texelFetch(uOs, ivec2(c + 2, r), 0);
 return mat4(a.x, b.x, d.x, 0., a.y, b.y, d.y, 0., a.z, b.z, d.z, 0., a.w, b.w, d.w, 1.); }
mat4 peauM(){ return osM(osI.x) * osP.x + osM(osI.y) * osP.y + osM(osI.z) * osP.z + osM(osI.w) * osP.w; }
`;
  const peau = (m, apres = '', extra) => { m.onBeforeCompile = s => {
    s.uniforms.uOs = uOs; s.vertexShader = TETE_V + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = mat3(peauM()) * objectNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n mat4 pm = peauM(); transformed = (pm * vec4(transformed, 1.)).xyz;${apres}`);
    if (extra) extra(s);
  }; return m; };
  const teinte = s => { // la tenue turquoise et la peau prennent les couleurs du passant ; le reste (cheveux, pantalon, blanc) garde les siennes
    s.vertexShader = 'attribute vec3 cVeste, cPeau; varying vec3 vVeste, vPeau;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vVeste = cVeste; vPeau = cPeau;');
    s.fragmentShader = 'varying vec3 vVeste, vPeau;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 { vec3 k = texture2D(map, vUv).rgb; float t = smoothstep(.42, .6, (min(k.g, k.b) - k.r) / max(k.b, .01)), h = smoothstep(.27, .38, (k.r - k.b) / max(k.r, .01)) * smoothstep(.55, .75, k.r) * smoothstep(.42, .55, k.g / max(k.r, .01));
   vec3 c = mix(k, vVeste * clamp(k.g / .76, .5, 1.15), t); c = mix(c, vPeau * clamp(k.g / .68, .4, 1.2), h); diffuseColor.rgb = diffuse * c; }`);
  };
  const encre = '\n { vec4 mo = modelViewMatrix * instanceMatrix * vec4(transformed, 1.); transformed += normalize(mat3(pm) * normal) * clamp(-mo.z * .0016, .007, .03); }';
  M.lots = [];
  for (const cle of ['pres', 'loin']) {
    const L = lots[cle], n = cle === 'pres' ? Math.min(nb, 40) : nb, g = L.g, ia = (nm, c) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * c), c); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(nm, a); return a; };
    L.rang = ia('rang', 1); L.veste = ia('cVeste', 3); L.peau = ia('cPeau', 3); L.max = n; L.n = 0;
    const tex = new THREE.Texture(), im = new Image(); tex.flipY = true; tex.anisotropy = 4; im.onload = () => { tex.image = im; tex.needsUpdate = true; }; im.src = D[cle].tex;
    const mat = peau(new THREE.MeshToonMaterial({ map: tex, gradientMap: grad, color: 0x969696 }), '', teinte); mat.customProgramCacheKey = () => 'passant';
    L.m = new THREE.InstancedMesh(g, mat, n);
    const om = peau(new THREE.MeshBasicMaterial({ color: 0x140a26, side: THREE.BackSide }), encre); om.customProgramCacheKey = () => 'passant-encre';
    L.o = new THREE.InstancedMesh(g, om, n); L.o.instanceMatrix = L.m.instanceMatrix;
    const dm = peau(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })); dm.customProgramCacheKey = () => 'passant-ombre'; L.m.customDepthMaterial = dm;
    for (const m of [L.m, L.o]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
    M.lots.push(L);
  }
  M.debut = () => { M.sur = 0; for (const L of M.lots) L.n = 0; };
  M.fin = () => { for (const L of M.lots) { L.m.count = L.o.count = L.n; L.m.visible = L.o.visible = L.n > 0; for (const a of [L.m.instanceMatrix, L.rang, L.veste, L.peau]) a.needsUpdate = true; } texOs.needsUpdate = true; };
  M.place = (mat, dist, lig, veste, pe) => {
    let L = M.lots[dist < PASSANT.pres ? 0 : 1]; if (L.n >= L.max) L = M.lots[1];
    const i = L.n++; L.m.setMatrixAt(i, mat); L.rang.setX(i, lig); L.veste.setXYZ(i, veste.r, veste.g, veste.b); L.peau.setXYZ(i, pe.r, pe.g, pe.b);
  };
  return M;
}
// des promeneurs au parc : comme les habitants des toits, sur l'herbe et les allées, avec plus de place pour marcher
const PROMENEURS = { n: 70, rayon: 5 };
{
  let sd = 881; const r = () => (sd = sd * 48271 % 2147483647) / 2147483647, L = [];
  for (let k = 0; k < 900 && L.length < PROMENEURS.n; k++) {
    const x = PARK.x0 + 7 + r() * (PARK.x1 - PARK.x0 - 14), z = PARK.z0 + 7 + r() * (PARK.z1 - PARK.z0 - 14);
    if (Math.hypot(x - PARK.cx, z - PARK.cz) < 40 || L.some(o => Math.hypot(o.x - x, o.z - z) < 7) || B.some(b => b.min.y < 3 && x > b.min.x - 1 && x < b.max.x + 1 && z > b.min.z - 1 && z < b.max.z + 1)) continue;
    L.push({ x, y: 0, z, ph: r() * 6, a: r() * 6, parc: true });
  }
  for (let k = 0; k < 6; k++) { const a = k * 1.047 + .3 * Math.sin(k * 7), x = SQUARE.x + Math.cos(a) * 4.15, z = SQUARE.z + Math.sin(a) * 4.15; L.push({ x, y: .6, z, ph: k, a: a + Math.PI / 2 * (k % 2 * 2 - 1) * .2 + (k % 3 ? 0 : 3.1), fixe: true }); } // et quelques-uns sur les marches de Miaou Square
  RP.folk.push(...L);
}
// les six modèles, dans l'ordre des types (PED_T)
const PASSANTS = [];
for (const [t, nom] of ['livreur', 'cadre', 'mamie', 'ado', 'ouvrier', 'joggeuse'].entries()) if (PASSANT_3D[nom]) {
  const V = PASSANT_STYLE[nom].vestes; PASSANTS[t] = passant3D(nom, PED_BY[t].length + RP.folk.filter((f, i) => i % 6 === t).length + (t ? 0 : cars.filter(cr => cr.kind === 'velo').length), PED_T[t].run ? PASSANT.foulee : 0); PASSANTS[t].H = PASSANT.H * PASSANT_STYLE[nom].taille;
  const VC = V.map(c => new THREE.Color(c));
  if (!t) cars.filter(cr => cr.kind === 'velo').forEach((cr, i) => { cr.cVeste = VC[(i * 3 + 2) % VC.length]; cr.cPeau = new THREE.Color().copy(PED_BY[0][i * 5 % PED_BY[0].length].skin); });
  PED_BY[t].forEach((pd, i) => { pd.cVeste = VC[i % VC.length]; pd.cPeau = new THREE.Color().copy(pd.skin); pd.cy = (i * .618) % 1; });
}
const PVD = { la: new V3(), lb: new V3(), ra: new V3(), rb: new V3(), m: new THREE.Matrix4(), s: new V3(), t: [0, 0] };
// un passant en 3D : QT est son orientation, PO sa position ; laisse les mains dans PLH et PHP (repère PRM) pour le téléphone
function passantPose(pd, M, dt, o) { // o : go, wk, pk, dk, course, lie, dx, dy, dz, dist
  const A = M.anims, S = M.H * pd.hs; pd.rk = (pd.rk || 0) + (o.course - (pd.rk || 0)) * Math.min(1, dt * 4);
  pd.cy = (pd.cy + Math.abs(pd.sp) * o.vite * o.go * dt / (S * (A.marche.foulee + (A.course.foulee - A.marche.foulee) * pd.rk))) % 1;
  PVD.m.compose(PO, QT, PVD.s.setScalar(S));
  let lig = o.fixe && o.go < .5 ? M.repos : Math.floor(pd.cy * M.D.nf) % M.D.nf;
  const sur = o.dist < PASSANT.pose && M.sur < PASSANT.n;
  if (sur) {
    lig = M.D.nf + M.sur++; const { la, lb, ra, rb } = PVD, arme = Math.max(o.wk, o.pk, o.dk); let vise = null, tete = null;
    if (arme > .01) {
      PQI.copy(QT).invert(); PD.set(o.dx, o.dy - .3, o.dz).normalize().applyQuaternion(PQI); // le chat, vu du passant
      la.set(.3, -.95, .05); lb.set(.12, -.97, .2); ra.set(-.3, -.95, .05); rb.set(-.12, -.97, .2);
      if (o.wk > .01) { ra.copy(PD); rb.copy(PD); }
      if (o.pk > .01) { la.lerp(PLD.set(.35, -.62, .7), o.pk); lb.lerp(PLD.set(-.42, .72, .55), o.pk); ra.lerp(PLD.set(-.35, -.62, .7), o.pk); rb.lerp(PLD.set(.42, .72, .55), o.pk); }
      if (o.dk > .01) { la.lerp(PLD.set(.75, .65, .1), o.dk); lb.lerp(PLD.set(.25, .96, .1), o.dk); ra.lerp(PLD.set(-.75, .65, .1), o.dk); rb.lerp(PLD.set(-.25, .96, .1), o.dk); }
      for (const d of [la, lb, ra, rb]) d.normalize();
      const g = Math.max(o.pk, o.dk); vise = { LeftArm: [la, g], LeftForeArm: [lb, g], RightArm: [ra, arme], RightForeArm: [rb, arme] };
      const f = Math.max(o.wk, o.pk * .4); tete = PVD.t; tete[0] = Math.max(-.9, Math.min(.9, Math.atan2(PD.x, PD.z))) * f; tete[1] = -Math.max(-.6, Math.min(.8, Math.asin(PD.y))) * f;
    }
    M.pose(lig, pd.cy, o.go, pd.rk, vise, tete);
  }
  M.place(PVD.m, o.dist, lig, pd.cVeste, pd.cPeau);
  const X = M.X, k = M.H; // (dernière pose écrite : celle-ci si elle est sur mesure)
  if (sur) { PLH.copy(X[M.id('LeftHand')]).multiplyScalar(k); PHP.copy(X[M.id('RightHand')]).multiplyScalar(k); } else { PLH.copy(M.mains[lig][0]).multiplyScalar(k); PHP.copy(M.mains[lig][1]).multiplyScalar(k); }
}
// ---------- habitants des toits : les mêmes modèles ; ils font quelques pas, regardent la ville, et réagissent quand le chat passe ----------
const TOIT = { rayon: 1.5, vite: 1.15, vu: 28, loin: 330 }; // rayon : autour de leur place (plus loin, il y a les objets du toit)
RP.folk.forEach((f, i) => {
  const M = PASSANTS[f.t = i % 6], V = PASSANT_STYLE[['livreur', 'cadre', 'mamie', 'ado', 'ouvrier', 'joggeuse'][f.t]].vestes, a = (i * 2.4) % 6.283; if (!M) return;
  Object.assign(f, { cVeste: new THREE.Color(V[(i * 5 + 1) % V.length]), cPeau: new THREE.Color().copy(peds[i * 7 % peds.length].skin), cy: (i * .618) % 1, hs: .95 + (i % 5) * .025, sp: TOIT.vite, px: f.x, pz: f.z, tx: f.x + (f.fixe ? 0 : Math.cos(a)), tz: f.z + (f.fixe ? 0 : Math.sin(a)), pause: 1 + i % 7, go: 0, wk: 0, dk: 0, yaw: f.a, joie: i % 3 === 0 });
});
function habitantsToits(dt) {
  const cp = camera.position;
  for (const f of RP.folk) {
    const M = PASSANTS[f.t], dist = Math.hypot(f.px - cp.x, f.y - cp.y, f.pz - cp.z); if (!M || dist > TOIT.loin) continue;
    const dx = p.x - f.px, dz = p.z - f.pz, dy = p.y - f.y - 2, vu = mode === 'play' && Math.hypot(dx, dz) < TOIT.vu && Math.abs(dy) < 18;
    f.wk += ((vu && !f.joie ? 1 : 0) - f.wk) * Math.min(1, dt * 4); f.dk += ((vu && f.joie ? 1 : 0) - f.dk) * Math.min(1, dt * 5); // il montre le chat du doigt, ou saute de joie
    const ex = f.tx - f.px, ez = f.tz - f.pz, l = Math.hypot(ex, ez); let but = f.yaw, marche = 0;
    if (vu) but = Math.atan2(dx, dz);
    else if (f.pause > 0) { if (!f.fixe) f.pause -= dt; but = f.a + Math.sin(T * .2 + f.ph) * .5; if (f.pause <= 0) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (f.parc ? PROMENEURS.rayon : TOIT.rayon), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; if (!f.parc || solLibre(f.px, f.pz, x, z, nearB(PVD.la.set(f.x, 0, f.z), 9))) { f.tx = x; f.tz = z; } else f.pause = .2; } }
    else if (l < .08) { f.pause = 3 + Math.random() * 7; f.a = Math.random() * 6.283; }
    else { but = Math.atan2(ex, ez); marche = Math.abs(Math.atan2(Math.sin(but - f.yaw), Math.cos(but - f.yaw))) < .5 ? 1 : 0; }
    f.go += (marche - f.go) * Math.min(1, dt * 7); if (marche) { const k = Math.min(l, TOIT.vite * f.go * dt) / l; f.px += ex * k; f.pz += ez * k; }
    f.yaw += Math.atan2(Math.sin(but - f.yaw), Math.cos(but - f.yaw)) * Math.min(1, dt * (vu ? 5 : 3.5));
    if (f.hors = horsVue(f.px, f.y + 1.5, f.pz, 3)) { f.saut = 0; continue; }
    f.saut = f.dk > .3 ? Math.abs(Math.sin(T * 7 + f.ph)) * .32 * f.dk : 0;
    QT.setFromAxisAngle(Y, f.yaw); PO.set(f.px, f.y + .01 + f.saut, f.pz);
    passantPose(f, M, dt, { go: f.go, wk: f.wk, pk: 0, dk: f.dk, course: 0, vite: 1, lie: 0, dx, dy, dz, dist, fixe: true });
  }
}
