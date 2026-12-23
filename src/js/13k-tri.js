// ---------- tri de la ville : on ne dessine que les quartiers visibles ----------
// Les objets fixes (immeubles, arbres, lampadaires, enseignes…) sont rangés par case de la taille d'un pâté. À chaque rendu, on regarde
// quelles cases sont dans l'image ; s'il en manque une, on recopie en tête des tableaux les objets des cases visibles, avec une marge
// tout autour : en tournant la tête, on ne recopie que de temps en temps. Les ombres ont leurs propres copies, qu'on ne voit jamais :
// une pour les cases autour du chat (carte fine), une pour toute la ville (carte large, redessinée seulement quand le soleil bouge).
const TRI = { cases: P, marge: 1.3, ombre: 45, mini: 100, loin: 260 }; // marge : champ élargi ; loin : un objet disparaît à 260 fois sa taille
const triCases = [], triGroupes = [], triOmbres = [], triMats = [];
{
  const mobiles = new Set([phareM, roofFans.m, lightLamp, pedPhone.m, pedPhone.o, pedFlash.m, pedFlash.o, streakMesh, blobCars, blobPeds, blobPig, blobFolk, blobDogs, blobHero]);
  const L = scene.children.filter(m => m.isInstancedMesh && !mobiles.has(m) && m.count >= TRI.mini && m.count === m.instanceMatrix.count && m.instanceMatrix.usage !== THREE.DynamicDrawUsage && m.position.lengthSq() === 0 && m.quaternion.w === 1);
  const parInst = g => Object.entries(g.attributes).filter(([, a]) => a.isInstancedBufferAttribute);
  // vont ensemble ceux qui partagent leurs matrices (immeuble et sa couche d'ombre) ou une forme qui porte des données par objet
  const G = [], cle = new Map();
  for (const m of L) {
    const ks = [m.instanceMatrix, ...(parInst(m.geometry).length ? [m.geometry] : [])]; let g = ks.map(k => cle.get(k)).find(Boolean);
    if (!g) G.push(g = []); g.push(m); for (const k of ks) cle.set(k, g);
  }
  const M = new THREE.Matrix4(), b = new THREE.Box3(), index = new Map(), taille = new V3();
  const laCase = k => { let c = index.get(k); if (!c) { c = { b: new THREE.Box3(), vue: false, ombre: false, d: 0 }; index.set(k, c); triCases.push(c); } return c; };
  for (const g of G) {
    const n = g[0].count; if (g.some(m => m.count !== n)) continue;
    const geo = g[0].geometry, par = new Map(); geo.computeBoundingBox(); let gros = 0;
    for (let i = 0; i < n; i++) {
      M.fromArray(g[0].instanceMatrix.array, i * 16); b.copy(geo.boundingBox).applyMatrix4(M); b.getSize(taille); b.expandByScalar(1); gros = Math.max(gros, taille.length());
      const x = M.elements[12], z = M.elements[14], c = laCase(Math.max(taille.x, taille.z) > TRI.cases * 1.6 ? 'grand' : Math.round(x / TRI.cases) + ',' + Math.round(z / TRI.cases));
      c.b.union(b); if (!par.has(c)) par.set(c, []); par.get(c).push(i);
    }
    const plages = []; let k = 0; for (const [c, l] of par) { plages.push({ c, a: k, n: l.length }); k += l.length; }
    const ordre = [...par.values()].flat(), attrs = new Map();
    const range = a => { let q = attrs.get(a); if (q) return q; const w = a.itemSize, src = new a.array.constructor(n * w); ordre.forEach((i, j) => { for (let e = 0; e < w; e++) src[j * w + e] = a.array[i * w + e]; });
      const dst = new THREE.InstancedBufferAttribute(new a.array.constructor(n * w), w, a.normalized); dst.setUsage(THREE.DynamicDrawUsage); attrs.set(a, q = { src, dst, w }); return q; };
    const faits = new Set(), forme = g[0].geometry; let mats = null;
    for (const m of g) {
      const q = range(m.instanceMatrix); if (m.castShadow) mats = { m, src: q.src };
      if (m.instanceColor) m.instanceColor = range(m.instanceColor).dst;
      if (!faits.has(m.geometry)) { faits.add(m.geometry); for (const [nom, a] of parInst(m.geometry)) m.geometry.setAttribute(nom, range(a).dst); }
      m.instanceMatrix = q.dst;
    }
    triGroupes.push({ meshes: g, plages, attrs: [...attrs.values()], loin: gros * TRI.loin });
    if (mats) { // les deux copies pour les ombres : leur matière n'est visible que pendant le dessin des cartes d'ombre
      const nue = new THREE.BufferGeometry(); nue.setIndex(forme.index); nue.setAttribute('position', forme.attributes.position); nue.setAttribute('normal', forme.attributes.normal); nue.setAttribute('uv', forme.attributes.uv);
      const mat = new THREE.MeshBasicMaterial({ side: mats.m.material.side }); mat.visible = false; triMats.push(mat);
      const copie = (tab, us) => { const o = new THREE.InstancedMesh(nue, mat, n); o.instanceMatrix = new THREE.InstancedBufferAttribute(tab, 16); o.instanceMatrix.setUsage(us); o.frustumCulled = false; o.castShadow = true; o.visible = false; scene.add(o); return o; };
      triOmbres.push({ pres: copie(new Float32Array(n * 16), THREE.DynamicDrawUsage), toute: copie(mats.src, THREE.StaticDrawUsage), src: mats.src, plages });
      for (const m of g) m.castShadow = false;
    }
  }
}
// recopie en tête de `dst` les objets des cases retenues ; renvoie leur nombre
function triCopie(plages, garde, src, dst, w) {
  let n = 0; for (let i = 0; i < plages.length;) {
    if (!garde(plages[i].c)) { i++; continue; }
    const a = plages[i].a; let k = 0; while (i < plages.length && garde(plages[i].c)) k += plages[i++].n; // (les cases voisines dans le tableau partent d'un bloc)
    dst.array.set(src.subarray(a * w, (a + k) * w), n * w); n += k;
  }
  dst.updateRange.offset = 0; dst.updateRange.count = Math.max(1, n * w); dst.needsUpdate = true; return n;
}
const triF = new THREE.Frustum(), triM = new THREE.Matrix4(), triCam = new THREE.PerspectiveCamera(), triPos = new V3(1e9, 0, 0), triU = new V3(), triV = new V3(), triN = new V3(), triC = new V3(), triH = new V3();
function triVue(cam) {
  triF.setFromProjectionMatrix(triM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let manque = triPos.distanceToSquared(cam.position) > 900;
  for (const c of triCases) if (!c.vue && triF.intersectsBox(c.b)) { manque = true; break; }
  if (!manque) return;
  triPos.copy(cam.position); triCam.copy(cam, false); triCam.fov = Math.min(150, 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * TRI.marge / cam.zoom) * 180 / Math.PI); triCam.zoom = 1; triCam.clearViewOffset(); triCam.updateProjectionMatrix();
  triF.setFromProjectionMatrix(triM.multiplyMatrices(triCam.projectionMatrix, cam.matrixWorldInverse));
  for (const c of triCases) { c.d = c.b.distanceToPoint(cam.position); c.vue = c.d < 30 || triF.intersectsBox(c.b); }
  for (const g of triGroupes) { const garde = c => c.vue && c.d < g.loin; let n = 0; for (const a of g.attrs) n = triCopie(g.plages, garde, a.src, a.dst, a.w); for (const m of g.meshes) m.count = n; }
}
function triOmbre() { // les cases dont l'ombre peut tomber autour du chat : celles que traverse la boîte de la carte fine
  const e = dl.shadow.camera; triN.copy(dl.position).sub(dl.target.position).normalize(); shM.lookAt(triN, triC.set(0, 0, 0), Math.abs(triN.y) > .99 ? triU.set(0, 0, 1) : Y); triU.setFromMatrixColumn(shM, 0); triV.setFromMatrixColumn(shM, 1);
  const dedans = (c, m) => { c.b.getCenter(triC).sub(dl.target.position); c.b.getSize(triH).multiplyScalar(.5);
    return Math.abs(triC.dot(triU)) < e.right + m + Math.abs(triU.x) * triH.x + Math.abs(triU.y) * triH.y + Math.abs(triU.z) * triH.z && Math.abs(triC.dot(triV)) < e.top + m + Math.abs(triV.x) * triH.x + Math.abs(triV.y) * triH.y + Math.abs(triV.z) * triH.z; };
  if (!triCases.some(c => !c.ombre && dedans(c, 0))) return;
  for (const c of triCases) c.ombre = dedans(c, TRI.ombre);
  for (const o of triOmbres) o.pres.count = triCopie(o.plages, c => c.ombre, o.src, o.pres.instanceMatrix, 16);
}
{ const f = renderer.shadowMap.render; renderer.shadowMap.render = (...a) => { for (const m of triMats) m.visible = true; f.apply(renderer.shadowMap, a); for (const m of triMats) m.visible = false; }; }
// les ensembles (place, grues, bateaux, grande roue, dirigeable) : on saute les pièces trop petites à l'image, moins de 2 pixels environ.
// Jamais la laine (ses points sont calculés dans la ville, pas autour de son centre), ni ce qui est caché au départ (pelote, traînées du chat)
const triPieces = [], TRI_PX = .003; let triTour = 0;
{ const s = new THREE.Vector3(); scene.updateMatrixWorld(); for (const g of scene.children) if (g.isGroup && g.visible && g !== hero && g !== web) g.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.frustumCulled) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const b = o.geometry.boundingSphere; triPieces.push({ o, r: b.radius + b.center.length() }); }); }
function triDetails(cam) { // un tiers des pièces par image
  triTour = (triTour + 1) % 3; const c = cam.position, k = TRI_PX * Math.tan(cam.fov * Math.PI / 360) / .7;
  for (let i = triTour; i < triPieces.length; i += 3) { const q = triPieces[i], e = q.o.matrixWorld.elements; q.o.layers.mask = q.r * q.o.matrixWorld.getMaxScaleOnAxis() > k * Math.hypot(e[12] - c.x, e[13] - c.y, e[14] - c.z) ? 1 : 0; }
}
scene.onBeforeRender = (_, __, cam) => {
  triDetails(cam);
  const toute = dlLoin.shadow.needsUpdate, fine = dl.shadow.needsUpdate && !toute; triVue(cam); if (fine) triOmbre();
  for (const o of triOmbres) { o.pres.visible = fine; o.toute.visible = toute; }
};
