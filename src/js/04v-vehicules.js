// ---------- véhicules en 3D : citadine, berline, taxi et bus (modelés par outils/blender/vehicules.py, données dans 04u) ----------
// Pas de texture : chaque point porte sa couleur, sa part de peinture (couleur du véhicule) et sa lumière (phares, feux, enseigne).
// Camions, camionnettes et motos gardent pour l'instant leurs formes simples (03b).
const VEHI = { pres: 60 }; // distance du modèle détaillé
// essieux (z), rayon des roues, écart des roues au milieu
const TRAINS = { citadine: { z: [-1.4, 1.42], r: .42, x: .97, l: .62 }, berline: { z: [-1.62, 1.68], r: .42, x: .97, l: .62 }, taxi: { z: [-1.62, 1.68], r: .42, x: .97, l: .62 }, bus: { z: [-3.5, 3.9], r: .55, x: 1.22, l: .7 } };
function vehicule3D(nom, nb) {
  const lots = [];
  for (const cle of ['pres', 'loin']) {
    const D = VEHI_3D[nom][cle], Z = degonfle(Uint8Array.from(atob(D.z), c => c.charCodeAt(0)), D.brut); let k = 0;
    const col = (m, c) => { const o = new Int32Array(m * c), n = m * c; for (let j = 0, i = 0; j < c; j++) for (let r = 0, a = 0; r < m; r++, i++) { const z = Z[k + i] | Z[k + n + i] << 8; o[r * c + j] = a += z & 1 ? -(z + 1) / 2 : z / 2; } k += 2 * n; return o; };
    const S = col(D.n, 10), n = D.n, A = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), inkN: new Float32Array(n * 3), color: new Float32Array(n * 3), pl: new Float32Array(n * 2) };
    for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { A.position[i * 3 + j] = S[i * 10 + j] / 2000; A.normal[i * 3 + j] = S[i * 10 + 3 + j] / 127; A.inkN[i * 3 + j] = S[i * 10 + 6 + j] / 127; } const c = VEHI_PAL[S[i * 10 + 9]]; A.color.set(c.slice(0, 3), i * 3); A.pl.set(c.slice(3), i * 2); }
    const g = new THREE.BufferGeometry(), e = new THREE.BufferGeometry(); for (const a in A) { const b = new THREE.BufferAttribute(A[a], a === 'pl' ? 2 : 3); g.setAttribute(a, b); e.setAttribute(a, b); }
    g.setIndex(new THREE.BufferAttribute(Uint16Array.from(col(D.f, 1)), 1)); e.setIndex(new THREE.BufferAttribute(Uint16Array.from(col(D.fi, 1)), 1));
    const L = { n: 0, frein: new THREE.InstancedBufferAttribute(new Float32Array(nb), 1) }; L.frein.setUsage(THREE.DynamicDrawUsage); g.setAttribute('frein', L.frein);
    const mat = new THREE.MeshToonMaterial({ color: 0xc4c4c8, gradientMap: grad, vertexColors: true });
    mat.onBeforeCompile = s => {
      s.uniforms.uNuit = VEHI.nuit;
      s.vertexShader = 'attribute vec2 pl; attribute float frein; varying float vLu;\n' + s.vertexShader.replace('#include <color_vertex>', 'vColor = mix(color, instanceColor, pl.x); vLu = pl.y < .5 ? 0. : pl.y < 1.5 ? .35 : pl.y < 2.5 ? .1 + frein : .3;');
      s.fragmentShader = 'uniform float uNuit; varying float vLu;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor * vLu * (1. + 1.6 * uNuit);');
    }; mat.customProgramCacheKey = () => 'vehicule';
    L.m = new THREE.InstancedMesh(g, mat, nb); L.m.setColorAt(0, new THREE.Color(1, 1, 1));
    const im = new THREE.MeshBasicMaterial({ color: 0x140a26, side: THREE.BackSide });
    im.onBeforeCompile = s => { s.vertexShader = 'attribute vec3 inkN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec4 mo = modelViewMatrix * instanceMatrix * vec4(transformed, 1.); transformed += inkN * clamp(-mo.z * .0026, .02, .1); }'); }; im.customProgramCacheKey = () => 'vehicule-encre';
    L.o = new THREE.InstancedMesh(e, im, nb); L.o.instanceMatrix = L.m.instanceMatrix;
    for (const m of [L.m, L.o]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
    lots.push(L);
  }
  return {
    debut() { for (const L of lots) L.n = 0; },
    place(mat, pres, c, frein) { const L = lots[pres ? 0 : 1], i = L.n++; L.m.setMatrixAt(i, mat); L.m.setColorAt(i, c); L.frein.setX(i, frein); },
    fin() { for (const L of lots) { L.m.count = L.o.count = L.n; for (const a of [L.m.instanceMatrix, L.m.instanceColor, L.frein]) a.needsUpdate = true; } },
  };
}
VEHI.nuit = { value: 0 };
const VEHI_M = {}; { let n = 0; for (const t in TRAINS) { const k = cars.filter(cr => cr.modele === t).length; n += k; VEHI_M[t] = vehicule3D(t, Math.max(1, k)); } VEHI_M.roue = vehicule3D('roue', Math.max(1, n * 4)); }
const VEHI_T = { m: new THREE.Matrix4(), r: new THREE.Matrix4(), p: new V3(), q: new THREE.Quaternion(), s: new V3(1, 1, 1), sr: new V3(), blanc: new THREE.Color(1, 1, 1), z: new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), Math.PI) };
function vehiculesDebut() { VEHI.nuit.value = nightAmt; for (const t in VEHI_M) VEHI_M[t].debut(); }
function vehiculesFin() { for (const t in VEHI_M) VEHI_M[t].fin(); }
function vehiculePose(cr, base, q, dt) { // base : au sol, au milieu ; q : sa direction
  const { m, r, p: w, q: qr, s, sr, blanc, z } = VEHI_T, C = TRAINS[cr.modele], cp = camera.position, pres = Math.hypot(base.x - cp.x, base.y - cp.y, base.z - cp.z) < VEHI.pres, cur = cr.cur ?? cr.sp;
  // il plonge un peu du nez au freinage, se cabre un peu au démarrage ; les feux rouges s'allument quand il freine ou attend
  if (dt > 0) { const a = Math.max(-16, Math.min(8, (cur - (cr.vAv ?? cur)) / dt)); cr.vAv = cur; cr.acc = (cr.acc || 0) + (a - (cr.acc || 0)) * Math.min(1, dt * 6); cr.fr = (cr.fr || 0) + ((a < -1.5 || cur < .5 ? 1 : 0) - (cr.fr || 0)) * Math.min(1, dt * 12); }
  qr.copy(q).multiply(QL.setFromAxisAngle(XAX, -(cr.acc || 0) * (cr.kind === 'bus' ? .0012 : .0028)));
  VEHI_M[cr.modele].place(m.compose(base, qr, s), pres, cr.c, cr.fr || 0);
  const rot = cr.s * cr.d / C.r; m.compose(base, q, s); sr.set(C.l * C.r, C.r, C.r);
  for (const zz of C.z) for (const sd of [1, -1]) { // la jante regarde toujours dehors
    qr.setFromAxisAngle(XAX, rot * sd); if (sd < 0) qr.premultiply(z);
    VEHI_M.roue.place(r.compose(w.set(C.x * sd, C.r, zz), qr, sr).premultiply(m), pres, blanc, 0);
  }
}
