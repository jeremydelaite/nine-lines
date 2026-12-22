// ---------- ombres portées ----------
// Deux cartes d'ombre : une fine (carré de ~320 m qui suit le héros : personnages, voitures, arbres, toits, immeubles)
// et une large qui couvre toute la ville en permanence. La seconde prend le relais en fondu au bord de la première :
// sans elle, l'ombre d'un quartier entier apparaissait d'un coup en s'approchant.
// Une troisième, toute petite, est réservée au chat (`ombreChat`) : silhouette nette, qui part vraiment des pattes.
// Les matériaux « cartoon » reçoivent les ombres directement. Les immeubles, le sol et les quais ont leur propre
// shader : une seconde couche transparente (ShadowMaterial) posée exactement dessus y dessine l'ombre.
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const SH_R = 160;
dl.castShadow = true;
// 4096 si la carte graphique le permet : des ombres deux fois plus fines (8 cm par texel)
const SH_MAP = renderer.capabilities.maxTextureSize >= 8192 ? 4096 : 2048;
dl.shadow.mapSize.set(SH_MAP, SH_MAP);
Object.assign(dl.shadow.camera, { left: -SH_R, right: SH_R, top: SH_R, bottom: -SH_R, near: 1, far: 1500 });
dl.shadow.camera.updateProjectionMatrix();
dl.shadow.bias = -.00024; dl.shadow.normalBias = .5;
scene.add(dl.target);

// la carte large : un second soleil qui n'éclaire pas (noir), il ne sert qu'à son ombre
const VILLE_R = 1080; // (99 % des immeubles ; au-delà, les ponts et le large, dans la brume)
const dlLoin = new THREE.DirectionalLight(0x000000, 1); scene.add(dlLoin, dlLoin.target);
dlLoin.castShadow = true; dlLoin.shadow.mapSize.set(SH_MAP, SH_MAP);
Object.assign(dlLoin.shadow.camera, { left: -VILLE_R, right: VILLE_R, top: VILLE_R, bottom: -VILLE_R, near: 1, far: VILLE_R * 4 });
dlLoin.shadow.camera.updateProjectionMatrix(); dlLoin.shadow.bias = -.0001; dlLoin.shadow.normalBias = .6;
dlLoin.shadow.autoUpdate = false; dlLoin.shadow.needsUpdate = true; // redessinée seulement quand le soleil a bougé
const sunLoin = new V3();
// la carte du chat : ~1 cm par texel autour de lui ; on la dessine nous-mêmes, avec lui seul dedans
const CHAT_OMB = { r: 3.2, px: 640 };
const dlChat = new THREE.DirectionalLight(0x000000, 1); scene.add(dlChat, dlChat.target);
dlChat.castShadow = true; dlChat.shadow.mapSize.set(CHAT_OMB.px, CHAT_OMB.px); dlChat.shadow.autoUpdate = false; dlChat.shadow.needsUpdate = false;
Object.assign(dlChat.shadow.camera, { left: -CHAT_OMB.r, right: CHAT_OMB.r, top: CHAT_OMB.r, bottom: -CHAT_OMB.r, near: 1, far: 300 });
dlChat.shadow.camera.updateProjectionMatrix(); dlChat.shadow.bias = -.00006; dlChat.shadow.normalBias = 0;
dlChat.shadow.map = new THREE.WebGLRenderTarget(CHAT_OMB.px, CHAT_OMB.px, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const chatProf = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), ombCol = new THREE.Color();
let chatPeau = null;
function ombreChat() {
  if (!chatPeau) chatG.traverse(o => { if (o.isSkinnedMesh && o.material.isMeshToonMaterial) chatPeau = o; });
  dlChat.target.position.copy(p); dlChat.position.copy(p).addScaledVector(SUN, 8); dlChat.updateMatrixWorld(); dlChat.target.updateMatrixWorld();
  dlChat.shadow.updateMatrices(dlChat);
  const caches = [], peau = chatPeau && chatPeau.material, a0 = renderer.getClearAlpha(); renderer.getClearColor(ombCol);
  if (chatOn && peau) { hero.traverse(o => { if (o !== chatPeau && o.visible && (o.isMesh || o.isLine || o.isPoints)) { caches.push([o, o.layers.mask]); o.layers.mask = 0; } }); chatPeau.material = chatProf; }
  renderer.setRenderTarget(dlChat.shadow.map); renderer.setClearColor(0xffffff, 1); renderer.clear();
  if (chatOn && peau && hero.visible) renderer.render(hero, dlChat.shadow.camera);
  renderer.setRenderTarget(null); renderer.setClearColor(ombCol, a0);
  if (peau) chatPeau.material = peau;
  for (const [o, m] of caches) o.layers.mask = m;
}
{ const C = THREE.ShaderChunk;
  C.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 2
// la carte large, au loin : 4 lectures adoucies suffisent (le filtre complet de three.js en fait 25)
float ombreLoin(vec3 c) {
  if (c.z > 1. || any(greaterThan(abs(c.xy - .5), vec2(.499)))) return 1.;
  c.z += directionalLightShadows[1].shadowBias; vec2 t = 1. / directionalLightShadows[1].shadowMapSize, f = fract(c.xy / t - .5), b = (floor(c.xy / t - .5) + .5) * t;
  #define OL(x, y) step(c.z, unpackRGBAToDepth(texture2D(directionalShadowMap[1], b + t * vec2(x, y))))
  return mix(mix(OL(0., 0.), OL(1., 0.), f.x), mix(OL(0., 1.), OL(1., 1.), f.x), f.y);
}
float ombreSoleil() {
  vec2 e = abs(vDirectionalShadowCoord[0].xy - .5) * 2.; float m = smoothstep(.84, .98, max(e.x, e.y)), r = 1.;
  if (m < 1.) r = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
  if (m > 0.) r = mix(r, ombreLoin(vDirectionalShadowCoord[1].xyz), m);
  #ifndef SANS_OMBRE_CHAT
  r = min(r, getShadow(directionalShadowMap[2], directionalLightShadows[2].shadowMapSize, directionalLightShadows[2].shadowBias, directionalLightShadows[2].shadowRadius, vDirectionalShadowCoord[2]));
  #endif
  return r;
}
#endif
`;
  const re = /getShadow\( directionalShadowMap\[ i \][^;]*?vDirectionalShadowCoord\[ i \] \)/;
  for (const k of ['lights_fragment_begin', 'shadowmask_pars_fragment']) C[k] = C[k].replace(re, 'ombreSoleil()')
    .replace(/i < NUM_DIR_LIGHT(_SHADOW)?S/, 'i < 1'); // un seul soleil éclaire : les deux autres ne servent qu'à leur carte d'ombre
}

// qui projette, qui reçoit
const noShadow = new Set([sky, water, ground, farBM, streakMesh, shock, shock2, splat, yarnBall, pedFlash.m, web, webCore, webInk]);
ghosts.forEach(g => g.c.traverse(o => noShadow.add(o)));
scene.traverse(o => {
  if (!(o.isMesh || o.isInstancedMesh) || noShadow.has(o)) return;
  const m = o.material;
  if (!m || m === inkMat || m.side === THREE.BackSide || m.transparent || m.blending === THREE.AdditiveBlending) return;
  o.castShadow = true;
  if (m.isMeshToonMaterial || m.isMeshStandardMaterial || m.isMeshLambertMaterial) o.receiveShadow = true;
});

hero.traverse(o => { o.castShadow = false; }); // (le chat a sa propre carte)

// couches d'ombre posées sur les surfaces à shader maison (un léger décalage de profondeur évite le scintillement)
const shadeMat = new THREE.ShadowMaterial({ color: 0x1a0d3a, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
function shadeLayer(src) {
  const m = new THREE.InstancedMesh(src.geometry, shadeMat, src.count);
  m.instanceMatrix = src.instanceMatrix; m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 1;
  scene.add(m); return m;
}
shadeLayer(cityBM); shadeLayer(propBM); shadeLayer(walkM);
const groundShade = new THREE.Mesh(ground.geometry, shadeMat);
groundShade.rotation.copy(ground.rotation); groundShade.position.copy(ground.position); groundShade.receiveShadow = true; groundShade.renderOrder = 1;
scene.add(groundShade);

// chaque image : la zone d'ombre suit le héros (calée sur la grille des texels, sinon les bords d'ombre « grouillent »)
const shTex = SH_R * 2 / SH_MAP, shTmp = new V3(), shM = new THREE.Matrix4();
let ombTour = 0;
dl.shadow.autoUpdate = false; dl.shadow.needsUpdate = true;
function updateShadows() {
  // une image sur deux : la carte fine ; l'autre : la carte large, si le soleil a bougé (jamais les deux ensemble : pas d'à-coup)
  const fine = (ombTour = (ombTour + 1) % 2) === 0; if (fine) dl.shadow.needsUpdate = true;
  // repère de la lumière : on arrondit la position du héros dans ce repère au texel près
  shM.lookAt(SUN, new V3(), Math.abs(SUN.y) > .99 ? new V3(0, 0, 1) : Y);
  const inv = shM.clone().invert();
  shTmp.copy(p).applyMatrix4(inv); shTmp.x = Math.round(shTmp.x / shTex) * shTex; shTmp.y = Math.round(shTmp.y / shTex) * shTex;
  shTmp.applyMatrix4(shM);
  dl.target.position.copy(shTmp); dl.position.copy(shTmp).addScaledVector(SUN, 900);
  if (!fine && sunLoin.distanceToSquared(SUN) > 1.5e-5) { sunLoin.copy(SUN); dlLoin.position.copy(SUN).multiplyScalar(VILLE_R * 2); dlLoin.shadow.needsUpdate = true; } // (environ un quart de degré)
  dl.target.updateMatrixWorld();
  ombreChat();
  // ombres plus marquées en plein jour, plus douces la nuit (clair de lune)
  shadeMat.opacity = .2 + .36 * dayAmt + .08 * (1 - nightAmt);
}
