// ---------- modèle 3D du chat (fait avec Meshy, données dans 04a-chat-donnees.js, lues par 04a2) ----------
// Le chat dessiné en formes simples (04-heros.js) reste le « squelette de pilotage » : animHero calcule ses angles
// (pattes, tête, queue, bascule du buste). chatPose() les recopie chaque image sur les os du modèle, puis on cache
// les formes simples. Le modèle est déjà à 4 pattes à l'horizontale : on le contre-bascule de QP dans le repère du héros.
// échelle : le héros mesure ~1,3 de haut. CHAT_U = taille du modèle par rapport au premier chat Meshy (0,626 de haut),
// pour les réglages exprimés dans les unités du modèle
const CHAT_U = (CHAT_MODELE.ymax - CHAT_MODELE.ymin) / .626;
// proportions : le modèle a le corps court, les pattes longues et le cou haut. Au chargement, peau et os sont reformés ensemble (repère
// du modèle) : tronc allongé, pattes raccourcies, cou rentré ; puis tout est agrandi pour que le bassin reste à la même hauteur du sol
const PROP = { tronc: .15, patte: .08, cou: .085 };
const CHAT_H0 = .098 - CHAT_MODELE.ymin, CHAT_S = 2.1 / CHAT_U * CHAT_H0 / (CHAT_H0 - PROP.patte);
function proportions(P, i) { // P : tableau x y z, i : numéro du point
  const y = P[i * 3 + 1], z = P[i * 3 + 2], bo = x => Math.min(1, Math.max(0, x)), li = x => { x = bo(x); return x * x * (3 - 2 * x); };
  const cou = PROP.cou * .707 * li(((y - .249 + z - .614) * .707 + .03) / .21);
  P[i * 3 + 1] = y - cou + PROP.patte * bo((-.1 - y) / .46);
  P[i * 3 + 2] = z - cou + PROP.tronc * (li((z + .14) / .68) - .5);
}
const chatG = new THREE.Group(), chatIn = new THREE.Group();
const chatBones = {};
let chatOn = false, chatPretOk; const chatPret = new Promise(r => { chatPretOk = r; }); // chatPret : le pelage est prêt (le chargement l'attend)
// visage animé dans le rendu (le modèle n'a pas d'os utilisables pour ça) : paupières et mâchoire, de 0 à 1.
// Les repères sont dans la pose d'origine du modèle : yeux en (±.070, .461), bouche en (0, .357), museau vers z = .93
const cFace = { lid: { value: 0 }, jaw: { value: 0 } };
// skin choisi (15e) : motif -1 = la texture d'origine ; sinon ses rayures, son fond et ses parties claires prennent les couleurs a, b, c.
// Coussinets, truffe et bouche (roses) et le tour des yeux gardent leur couleur
const ROBE = { motif: { value: -1 }, a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, oeil: { value: new THREE.Color() } };
const ROBE_F = `
  if (uMotif > -.5) {
    vec3 tx = sampledDiffuseColor.rgb, q = vBind; float l = dot(tx, vec3(.3, .55, .15)), r = smoothstep(.12, .34, l), cl = smoothstep(.5, .82, l);
    vec3 f = mix(mix(uSa, uSb, r), uSc, cl);
    if (uMotif > 1.5) { // calico : grandes taches rousses et noires sur blanc
      float n1 = sin(q.x * 11. + 1.) + sin(q.z * 8.5 + q.y * 5.) + .5 * sin(q.y * 17. + q.z * 6.), n2 = sin(q.x * 9. - 2.) + sin(q.z * 9.5 + 2.4 - q.y * 6.) + .5 * sin(q.y * 14. - q.x * 13.);
      vec3 roux = mix(uSb * .72, uSb, r); f = mix(uSc, roux, smoothstep(.15, .22, n1)); f = mix(f, uSa, smoothstep(.55, .62, n2)); f = mix(f, uSc, cl);
    } else if (uMotif > .5) { // siamois : corps clair, extrémités sombres
      float pt = smoothstep(.76, .9, q.z) * (1. - smoothstep(.09, .17, length(vec2(q.x, q.y - .41))));
      pt = max(pt, smoothstep(.53, .6, q.y)); pt = max(pt, 1. - smoothstep(-.52, -.3, q.y)); pt = max(pt, 1. - smoothstep(-.62, -.42, q.z));
      f = mix(mix(uSb * .9, uSb, r), uSc, cl); f = mix(f, uSa * (.8 + .4 * l), pt);
    }
    vec2 e = vec2((abs(q.x) - .070) / .040, (q.y - .4625 - (abs(q.x) - .070) * .35) / .029); float yeux = q.z > .72 ? 1. - smoothstep(1.1, 1.7, dot(e, e)) : 0.;
    f = mix(f, tx, max(smoothstep(.1, .17, tx.r - tx.g), yeux));
    f = mix(f, uOeil * min(1.25, tx.g * 1.9), yeux * smoothstep(.03, .1, tx.g - tx.r));
    diffuseColor.rgb = f * diffuse;
  }`;
const FACE_V = `attribute float jawW; attribute vec3 visage; uniform float uJaw; varying vec3 vBind;\n`;
const FACE_VB = `#include <begin_vertex>\n\tvBind = visage; transformed += jawW * uJaw * vec3(0., -.052, -.02);`;
const FACE_F = `
  if (vBind.z > .78) {
    float ax = abs(vBind.x);
    // bouche ouverte : la bande de peau entre les lèvres s'étire, on la peint en intérieur de gueule
    float mY = .3575 - 4.6 * vBind.x * vBind.x, q = (mY + .002 - vBind.y) / .013;
    if (uJaw > .08 && ax < .05 && q > 0. && q < 1.) {
      vec3 m = vec3(.2, .035, .06); if (q > .5 && ax < .03) m = vec3(.75, .27, .33);
      if (q < .3 && abs(ax - .022) < .0055 * (1. - q / .3)) m = vec3(.95, .93, .85);
      diffuseColor.rgb = mix(diffuseColor.rgb, m, smoothstep(.08, .2, uJaw));
    }
    // paupière : descend du haut de l'œil, bord souligné
    vec2 e = vec2((ax - .070) / .040, (vBind.y - .4625 - (ax - .070) * .35) / .029);
    if (uLid > .02 && dot(e, e) < 1.) {
      float th = mix(1.05, -.35 - .35 * (1. - e.x * e.x), uLid) - 1.8 * uLid * (1. - uLid) * e.x; // (à mi-clos : le coin intérieur reste haut, regard doux)
      if (e.y > th) diffuseColor.rgb = uMotif > -.5 ? mix(uSb, uSa, uMotif > .5 && uMotif < 1.5 ? .8 : .25) * mix(.62, .45, smoothstep(.2, 1., e.y)) : mix(vec3(.30, .265, .23), vec3(.17, .145, .12), smoothstep(.2, 1., e.y));
      if (abs(e.y - th) < .13) diffuseColor.rgb = vec3(.06, .045, .04);
    }
  }`;
// (repère du modèle : x = côté, y = hauteur ; l'articulation du bras est à x .11, y .03, le bas du poitrail vers y -.1)
const EPAULE = { dedans: [.0, .1], bas: [-.17, -.07], haut: [-.02, .16], omo: .85, ventre: [.35, .95] };
// zone de l'aisselle où l'attache de la peau est étalée : chaque couple va de « pas du tout » à « entièrement » (haut et avant : l'inverse)
const AISSELLE = { passes: 8, cote: [.1, .15], bas: [-.2, -.1], haut: [-.03, .08], arriere: [.26, .36], avant: [.66, .74] };
{
  const D = CHAT_MODELE;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(D.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(D.nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(D.uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(D.jnt, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(D.wgt, 4));
  g.setIndex(new THREE.BufferAttribute(D.idx, 1));
  // (poids du contour par point : 0 sur les moustaches, que le contour noircissait)
  g.setAttribute('inkW', new THREE.BufferAttribute(D.ink, 1));
  { const P = g.attributes.position, K = g.attributes.inkW; for (let i = 0; i < P.count; i++) if (K.getX(i) === 1 && Math.abs(P.getX(i)) < .13 && P.getY(i) > -.2 && P.getY(i) < .03 && P.getZ(i) > .3) K.setX(i, 1.3); }
  { // poids de la mâchoire par point : le menton et la lèvre du bas, en s'effaçant vers la gorge et les joues
    const P = g.attributes.position, J = new Float32Array(P.count), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < P.count; i++) {
      const x = Math.abs(P.getX(i)), y = P.getY(i), z = P.getZ(i), m = .3575 - 4.6 * x * x;
      J[i] = (1 - sm(m - .011, m + .001, y)) * sm(.25, .315, y) * (1 - sm(.05, .095, x)) * sm(.79, .87, z);
    }
    g.setAttribute('jawW', new THREE.BufferAttribute(J, 1));
  }
  // attache de la peau aux épaules : dans le modèle, le haut de chaque patte avant tire tout le poitrail (jusqu'à l'autre épaule) et le
  // ventre entre les pattes. On confie cette peau à deux os d'appoint par épaule, enfants du bras : « appui » (poitrail, ventre) et « haut »
  // (sommet de l'épaule). Au repos ils suivent le bras à l'identique (rien ne change) ; patte levée, ils restent en place (peauEpaule, 04d)
  const APPOINT = ['appui.L', 'appui.R', 'haut.L', 'haut.R'];
  {
    const P = g.attributes.position, I = g.attributes.skinIndex.array, Wt = g.attributes.skinWeight.array, mx = Wt instanceof Float32Array ? 1 : Wt instanceof Uint8Array ? 255 : 65535;
    const id = n => D.os.findIndex(o => o.n === n), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, tronc = ['spine1', 'spine_03', 'hips', 'chest'].map(id);
    for (let i = 0; i < P.count; i++) {
      const w = {}; for (let k = 0; k < 4; k++) if (Wt[i * 4 + k]) w[I[i * 4 + k]] = (w[I[i * 4 + k]] || 0) + Wt[i * 4 + k] / mx;
      const y = P.getY(i), tr = tronc.reduce((q, b) => q + (w[b] || 0), 0); let touche = false;
      ['L', 'R'].forEach((c, n) => {
        const u = id('frontUpr.' + c), x = P.getX(i) * (n ? -1 : 1), w0 = w[u]; if (!w0) return;
        const lat = 1 + (sm(EPAULE.dedans[0], EPAULE.dedans[1], x) - 1) * sm(EPAULE.bas[0], EPAULE.bas[1], y), vent = tr ? sm(EPAULE.ventre[0], EPAULE.ventre[1], w0 / (w0 + tr)) : 1, h = EPAULE.omo * sm(EPAULE.haut[0], EPAULE.haut[1], y);
        w[u] = w0 * lat * vent * (1 - h); w[D.os.length + n] = w0 * (1 - lat * vent); w[D.os.length + 2 + n] = w0 * lat * vent * h; touche = true;
      });
      if (!touche) continue;
      const L = Object.entries(w).filter(e => e[1] > .001).sort((a, b) => b[1] - a[1]).slice(0, 4), t = L.reduce((q, e) => q + e[1], 0);
      for (let k = 0; k < 4; k++) { I[i * 4 + k] = L[k] ? +L[k][0] : 0; Wt[i * 4 + k] = L[k] ? (mx === 1 ? L[k][1] / t : Math.round(L[k][1] / t * mx)) : 0; }
    }
  }
  // --- proportions : la peau, puis les articulations (mêmes orientations, donc les animations restent valables)
  const ibm = D.ibm, bindInv = D.os.map((_, i) => new THREE.Matrix4().fromArray(ibm, i * 16));
  { const P = g.attributes.position; g.setAttribute('visage', P.clone()); for (let i = 0; i < P.count; i++) proportions(P.array, i); // (visage : la place d'origine, pour peindre paupières et gueule)
    const M = bindInv.map(m => m.clone().invert()), J = []; M.forEach((m, i) => { J[i * 3] = m.elements[12]; J[i * 3 + 1] = m.elements[13]; J[i * 3 + 2] = m.elements[14]; });
    M.forEach((m, i) => { proportions(J, i); m.setPosition(J[i * 3], J[i * 3 + 1], J[i * 3 + 2]); bindInv[i] = m.clone().invert(); });
    D.os.forEach((o, i) => o.c.forEach(c => { D.os[c].t = new V3().setFromMatrixPosition(M[c]).applyMatrix4(bindInv[i]).toArray(); }));
    D.ymin += PROP.patte; }
  // aisselle : derrière le coude, la peau passait d'un coup du bras au tronc et ressortait en bourrelet blanc quand la patte recule. On étale
  // l'attache : chaque point prend la moyenne de ses voisins, quelques fois de suite (dehors seulement : à l'intérieur, le contour percerait)
  { const P = g.attributes.position, I = g.attributes.skinIndex.array, Wt = g.attributes.skinWeight.array, ix = D.idx, A = AISSELLE, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const lieux = new Map(), id = new Int32Array(P.count), pts = []; // (les points dédoublés aux coutures du pelage comptent pour un seul)
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = x.toFixed(4) + ' ' + y.toFixed(4) + ' ' + z.toFixed(4); let q = lieux.get(k);
      if (q === undefined) { lieux.set(k, q = pts.length); const w = {}; for (let j = 0; j < 4; j++) if (Wt[i * 4 + j]) w[I[i * 4 + j]] = (w[I[i * 4 + j]] || 0) + Wt[i * 4 + j];
        pts.push({ w, v: new Set(), m: sm(...A.cote, Math.abs(x)) * sm(...A.bas, y) * (1 - sm(...A.haut, y)) * sm(...A.arriere, z) * (1 - sm(...A.avant, z)) }); }
      id[i] = q;
    }
    for (let t = 0; t < ix.length; t += 3) for (let k = 0; k < 3; k++) { const a = id[ix[t + k]], b = id[ix[t + (k + 1) % 3]]; if (a !== b) { pts[a].v.add(b); pts[b].v.add(a); } }
    const zone = pts.filter(q => q.m > 0);
    for (let e = 0; e < A.passes; e++) {
      const neuf = zone.map(q => { const w = {}; for (const b in q.w) w[b] = q.w[b] * (1 - q.m); for (const n of q.v) for (const b in pts[n].w) w[b] = (w[b] || 0) + pts[n].w[b] * q.m / q.v.size; return w; });
      zone.forEach((q, i) => { q.w = neuf[i]; });
    }
    for (let i = 0; i < P.count; i++) { const q = pts[id[i]]; if (!q.m) continue;
      const L = Object.entries(q.w).sort((a, b) => b[1] - a[1]).slice(0, 4), t = L.reduce((s, e) => s + e[1], 0);
      for (let k = 0; k < 4; k++) { I[i * 4 + k] = L[k] ? +L[k][0] : 0; Wt[i * 4 + k] = L[k] ? L[k][1] / t : 0; } } }
  const bones = D.os.map(o => { const b = new THREE.Bone(); b.name = o.n; b.position.fromArray(o.t); b.quaternion.fromArray(o.r); chatBones[o.n] = b; return b; });
  D.os.forEach((o, i) => o.c.forEach(c => bones[i].add(bones[c])));
  // squelettes Meshy : l'avant n'a pas toujours d'os de pied (le poignet touche alors le sol)
  for (const s of ['L', 'R']) if (!chatBones['frontFoot.' + s]) chatBones['frontFoot.' + s] = chatBones['frontHorselink.' + s];
  const inv = bindInv, tous = bones.slice();
  for (const n of APPOINT) { const u = 'frontUpr.' + n.slice(-1), b = new THREE.Bone(); b.name = n; chatBones[u].add(b); chatBones[n] = b; tous.push(b); inv.push(inv[D.os.findIndex(o => o.n === u)].clone()); }
  const skel = new THREE.Skeleton(tous, inv);
  const tex = new THREE.Texture(); tex.flipY = false; // (convention glTF)
  const pret = () => { chatOn = true; chatPretOk(); };
  const pelage = essai => { const im = new Image(); im.onload = () => { tex.image = im; tex.needsUpdate = true; pret(); };
    im.onerror = () => { if (essai < 3) setTimeout(pelage, 200, essai + 1); else { mat.map = null; mat.color.set(0x9a8468); mat.needsUpdate = true; pret(); } }; im.src = D.tex; }; // (image illisible : le même chat, d'une seule couleur)
  const mat = new THREE.MeshToonMaterial({ map: tex, gradientMap: grad, color: 0xadadad }); mat.defines = { ...mat.defines, SANS_OMBRE_CHAT: '' }; // (il ne se projette pas sa propre ombre dessus : elle ferait des taches) // (un peu assombri : la ville est très lumineuse)
  // l'éclairage stylisé de la ville sature le pelage brun-gris jusqu'à l'orange : on le désature (CHAT_DESAT, 0 = texture brute)
  const CHAT_DESAT = .5;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uPlancher = PELAGE.plancher; sh.uniforms.uTeinte = PELAGE.teinte; sh.uniforms.uLid = cFace.lid; sh.uniforms.uJaw = cFace.jaw;
    sh.uniforms.uMotif = ROBE.motif; sh.uniforms.uSa = ROBE.a; sh.uniforms.uSb = ROBE.b; sh.uniforms.uSc = ROBE.c; sh.uniforms.uOeil = ROBE.oeil;
    sh.vertexShader = FACE_V + sh.vertexShader.replace('#include <begin_vertex>', FACE_VB);
    sh.fragmentShader = 'uniform float uLid, uJaw, uPlancher, uTeinte, uMotif; uniform vec3 uSa, uSb, uSc, uOeil; varying vec3 vBind;\n' + sh.fragmentShader.replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', PELAGE_F).replace('#include <map_fragment>',
    '#include <map_fragment>' + ROBE_F + '\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .55, .15))), uMotif > -.5 ? .1 : ' + CHAT_DESAT.toFixed(2) + ');' + FACE_F); };
  pelage(1);
  const body = new THREE.SkinnedMesh(g, mat);
  // contour encré : la même peau, gonflée le long des normales et vue de dos
  const ink = new THREE.MeshBasicMaterial({ color: 0x140a26, side: THREE.BackSide });
  ink.onBeforeCompile = sh => {
    sh.uniforms.uJaw = cFace.jaw;
    sh.vertexShader = FACE_V + 'attribute float inkW;\nvarying float vInk;\n' + sh.vertexShader.replace('#include <begin_vertex>', FACE_VB).replace('#include <skinning_vertex>', '#include <skinning_vertex>\n\tvInk = inkW;\n\ttransformed += normalize(objectNormal) * ' + (.011 * CHAT_U).toFixed(4) + ';')
      // tête (inkW = 2) : le contour recule derrière le visage, sans bouger à l'écran ; il ne reste que le trait autour de la tête
      .replace('#include <project_vertex>', '#include <project_vertex>\n\t{ vec4 rec = mvPosition; rec.xyz *= 1. + (inkW > 1.5 ? .35 : inkW > 1.1 ? .16 : .045) / length(rec.xyz); gl_Position = projectionMatrix * rec; }') // (corps : 4,5 cm, et 16 cm dans le pli entre les pattes avant : le trait ne perce plus la peau);
    sh.fragmentShader = 'varying float vInk;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n\tif (vInk < .95) discard;');
  };
  const inkM = new THREE.SkinnedMesh(g, ink);
  for (const m of [body, inkM]) { m.frustumCulled = false; chatIn.add(m); }
  for (const r of D.racine) chatIn.add(bones[r]);
  body.bind(skel, new THREE.Matrix4()); inkM.bind(skel, new THREE.Matrix4());
  // les hanches du modèle sur le pivot du héros ; les pattes touchent le sol quand le héros est posé
  const hips = new V3(); bones[D.os.findIndex(o => o.n === 'hips')].updateWorldMatrix(true, false);
  chatIn.updateMatrixWorld(true); chatBones.hips.getWorldPosition(hips);
  chatIn.scale.setScalar(CHAT_S); chatIn.position.set(-hips.x * CHAT_S, -hips.y * CHAT_S - .11, -hips.z * CHAT_S); chatIn.userData.y0 = chatIn.position.y;
  chatG.add(chatIn); chatG.rotation.x = -1.42; chatG.visible = false; hero.add(chatG);
}
// on cache les formes simples (elles continuent d'être animées : ce sont elles qui pilotent le modèle)
function chatShow() {
  hero.traverse(o => { if (o.isMesh && !chatIsIn(o)) o.visible = false; });
  chatG.visible = true;
  chatBones.head.add(mouthTip); mouthTip.position.set(-.008, -.095, .09); // la laine dans la gueule du modèle
}
const chatIsIn = o => { for (let q = o; q; q = q.parent) if (q === chatG) return true; return false; };
if (CHAT_MODELE) chatShow(); // tout de suite, sans attendre le pelage : les formes simples ne sont jamais affichées
// longueur de chaque os de la queue (vers son enfant), pour la caler sur la chaîne à ressorts de animHero
// (les os de la queue, de la base vers le bout, sauf le dernier qui n'a pas d'enfant)
const CHAT_TAIL = []; { let b = chatBones.tail1 || chatBones.tail2; while (b && b.children.length) { CHAT_TAIL.push(b.name); b = b.children[0]; } }
const chatTailRest = [], chatTailF = [];
{ let s = 0; const L = CHAT_TAIL.map(n => chatBones[n].children[0].position.length()); const tot = L.reduce((a, b) => a + b, 0);
  CHAT_TAIL.forEach((n, i) => { chatTailRest.push(chatBones[n].children[0].position.clone().normalize()); chatTailF.push((s + L[i] * .5) / tot); s += L[i]; }); }
const _cq = new THREE.Quaternion(), _cq2 = new THREE.Quaternion(), _cv = new V3(), _cw = new V3(), _ca = new V3(), _cb = new V3(), _cc = new V3();
// ---- animation du modèle : poses par os + pattes posées au sol (IK) + galop ----
// Os pilotés en angles (radians) autour de leurs axes de repos (repos = identité : x = l'axe des épaules ;
// x > 0 fait partir une patte vers l'arrière). Chaque image : pose visée selon la situation, lissée, puis les pattes
// d'appui sont recalées par IK sur le sol (ou la façade) et restent plantées pendant la foulée.
const CP_BONES = ['frontUpr.L', 'frontLwr.L', 'frontHorselink.L', 'frontUpr.R', 'frontLwr.R', 'frontHorselink.R',
  'rearLeg.L_01', 'rearLwr.L', 'rearHorselink.L', 'rearLeg.R_01', 'rearLwr.R', 'rearHorselink.R', 'spine1', 'spine_03', 'chest', 'neck_01'];
const cpCur = {}, cpTgt = {};
for (const n of CP_BONES) { cpCur[n] = new V3(); cpTgt[n] = new V3(); }
// pose : f = patte avant [épaule, coude, poignet], r = patte arrière [hanche, genou, jarret] ; s = dos (courbure), z = écart
const cpPose = (o, k = 1) => {
  const f = o.f || [0, 0, 0], r = o.r || [0, 0, 0], fR = o.fR || f, rR = o.rR || r, fz = o.fz || 0, rz = o.rz || 0, sp = o.s || 0;
  const set = (n, x, z = 0) => cpTgt[n].set(cpTgt[n].x + (x - cpTgt[n].x) * k, 0, cpTgt[n].z + (z - cpTgt[n].z) * k);
  set('frontUpr.L', f[0], fz); set('frontLwr.L', f[1]); set('frontHorselink.L', f[2]);
  set('frontUpr.R', fR[0], -fz); set('frontLwr.R', fR[1]); set('frontHorselink.R', fR[2]);
  set('rearLeg.L_01', r[0], rz); set('rearLwr.L', r[1]); set('rearHorselink.L', r[2]);
  set('rearLeg.R_01', rR[0], -rz); set('rearLwr.R', rR[1]); set('rearHorselink.R', rR[2]);
  set('spine1', sp * .35); set('spine_03', sp * .35); set('chest', sp * .3); set('neck_01', o.n || 0);
};
const CPOSE = {
  stand: {},
  tuck: { f: [.28, .15, .62], fR: [.08, .2, .6], r: [-.9, 1.5, -1.0], s: .25 },            // saut qui monte : pattes ramenées sous le corps
  reach: { f: [-.55, .25, -.2], r: [-.35, .45, -.4], fz: .12, rz: .08 },  // il retombe : les pattes se tendent vers le sol
  leap: { f: [-1.45, -.05, .25], r: [1.05, -.35, .45], s: -.15 },        // bond, plongeon : étiré comme un chat volant
  ball: { f: [-1.1, 1.9, -1.0], r: [-1.4, 2.1, -1.5], s: .9, n: .5 },     // salto : roulé en boule
  star: { f: [-.5, .1, 0], r: [.35, .1, 0], fz: .9, rz: .7 },            // tonneau : en étoile
  etoile: { f: [-1.15, -.1, .1], r: [.85, -.25, .35], fz: 1.15, rz: .75, s: -.3 }, // lâcher parfait : grand X, les quatre pattes tendues, le dos cambré
  slide: { f: [-1.35, 0, .2], r: [1.15, -.2, .3], s: -.1 },              // glissade à plat ventre
  zip: { f: [1.1, .25, .2], fR: [.92, .42, .28], r: [1.08, -.22, .42], rR: [.9, -.02, .3], s: -.18 }, // tiré par la gueule : le corps s'allonge, les pattes traînent derrière
  para: { f: [-.5, .3, -.05], r: [.1, .4, -.25], fz: .8, rz: .7, s: .14 }, // longue chute : à plat ventre, les quatre pattes écartées, il freine l'air
  pique: { f: [-1.5, -.05, .2], r: [1.15, -.25, .45], s: -.05 },         // plongée (C) : une flèche, pattes serrées
  ledge: { f: [-2.6, -.2, .1], r: [.6, .5, -.3] },                       // suspendu au rebord par les pattes avant
  ledgeUp: { f: [-1.6, 1.0, -.4], r: [-.9, 1.6, -1.1] },                 // il se hisse
  sit: { f: [.67, 0, 0], r: [-1.25, 1.95, -1.6] },                       // assis : arrière replié, pattes avant droites
};
// pied : point de contact courant, planté ou en l'air
const CF = ['frontFoot.L', 'frontFoot.R', 'rearFoot.L', 'rearFoot.R'];
const CF_UPR = ['frontUpr.L', 'frontUpr.R', 'rearLeg.L_01', 'rearLeg.R_01'], CF_LWR = ['frontLwr.L', 'frontLwr.R', 'rearLwr.L', 'rearLwr.R'];
const cFeet = CF.map(() => ({ at: new V3(), from: new V3(), swing: 0, dur: .2, init: false, w: 0 }));
const cHome = []; let cFootH = .03;
// ressort amorti : la valeur dépasse un peu sa cible puis se pose (le poids du corps), au lieu d'y glisser
const cSpr = {}; function spr(k, target, dt, w = 9, z = .55) { const S = cSpr[k] || (cSpr[k] = { x: target, v: 0 });
  const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { S.v += (w * w * (target - S.x) - 2 * z * w * S.v) * h; S.x += S.v * h; } return S.x; }
let cTurn = 0, cHeadA = null; // vitesse de rotation du corps, mesurée d'une image à l'autre (rad/s)
let cPh = 0, cIkW = 0, cGal = 0, cBreath = 0, cWasSurf = false, cPrevS = 0, cBrake = 0, cAcc = 0, cWasMoving = false, cLean = 0, cBend = 0, cLook = 0;
const GAL_DUTY = .26, GAL_SWEEP = 1.0; // part du cycle où une patte touche le sol au galop
const TROT = [0, .5, .5, 0], WALK = [.25, .75, 0, .5], GALOP = [0, .12, .55, .67]; // ordre des pattes : AvG, AvD, ArG, ArD
const cSmooth = t => t * t * (3 - 2 * t);
// ---- grandes poses en l'air : longue chute, plongée (C), coup de laine (clic droit). animHero les règle, chatPose les joue
const AIR = { up: new V3(0, 1, 0), dir: new V3(0, 0, 1), to: new V3(), h: new V3(0, 0, 1), hit: null, fin: -9, a0: 0, pq: 0, ap: 0, k: -9 }; // up : dos du chat ; dir : axe du corps ; to : vers la laine ; pq : part de plongée ; ap : élan après le coup
const cBY = {}; // lacet de base par os : redresse le squelette Meshy, tordu dans sa pose d'origine
const cClav0 = {};
const _cZ = new V3(0, 0, 1), _cqY = new THREE.Quaternion();
let cYaw = 0; // le modèle d'origine est posé en biais (corps tourné de ~16°) : on tourne le modèle entier, sans toucher aux os
function chatStraighten() {
  // (avant, on tournait l'os du bassin de 33° pour « redresser » l'arrière : l'os est placé sur le côté du bassin,
  // ça tordait tout l'arrière. Le maillage d'origine est droit : on ne tourne plus que le modèle entier, et le cou.)
  const B = chatBones, loc = n => { chatIn.updateMatrixWorld(true); return chatIn.worldToLocal(B[n].getWorldPosition(new V3())); };
  const mid = (a, b) => loc(a).add(loc(b)).multiplyScalar(.5);
  for (const n in cBY) cBY[n] = 0; for (const n of CP_BONES) B[n].rotation.set(0, 0, 0);
  const H = mid('rearLeg.L_01', 'rearLeg.R_01'), S = mid('frontUpr.L', 'frontUpr.R');
  cYaw = Math.atan2(S.x - H.x, S.z - H.z); chatIn.rotation.y = -cYaw;
  // le cou : la tête droit devant, dans l'axe du corps
  for (let k = 0; k < 3; k++) { const C = loc('neck_01'), Hd = loc('head'); cBY.neck_01 = (cBY.neck_01 || 0) - (Math.atan2(Hd.x - C.x, Hd.z - C.z) - cYaw); B.neck_01.rotation.y = cBY.neck_01; }
  // le corps recentré sur l'axe du héros
  chatIn.updateMatrix(); const c = H.clone().add(S).multiplyScalar(.5).applyMatrix4(chatIn.matrix); chatIn.position.x -= c.x;
  for (const n of ['clavicle.L', 'clavicle.R']) cClav0[n] = B[n].position.y;
}
function chatRest() { // positions de repos des pieds (repère du modèle), une fois le squelette en place
  chatStraighten();
  chatIn.updateMatrixWorld(true);
  for (const n of CF) { const w = chatBones[n].getWorldPosition(new V3()); cHome.push(chatIn.worldToLocal(w)); }
  // la pose d'origine du modèle est en pleine foulée : on met les pieds d'une même paire côte à côte, symétriques
  // et chaque pied à l'aplomb de son épaule ou de sa hanche (la pose d'origine a l'arrière écarté)
  for (const [l, r, jl, jr] of [[0, 1, 'frontUpr.L', 'frontUpr.R'], [2, 3, 'rearLeg.L_01', 'rearLeg.R_01']]) {
    const L = cHome[l], R = cHome[r], JL = chatIn.worldToLocal(chatBones[jl].getWorldPosition(new V3())), JR = chatIn.worldToLocal(chatBones[jr].getWorldPosition(new V3()));
    // (dans l'axe du corps, qui est en biais dans le repère du modèle)
    const fw = new V3(Math.sin(cYaw), 0, Math.cos(cYaw)), rt = new V3(Math.cos(cYaw), 0, -Math.sin(cYaw));
    const al = (L.dot(fw) + R.dot(fw)) / 2, y = Math.min(L.y, R.y);
    const lL = JL.dot(rt), lR = JR.dot(rt), cx = (lL + lR) / 2, sg = Math.sign(lL - lR) || 1;
    const half = Math.max(Math.abs(L.dot(rt) - R.dot(rt)) / 2, Math.abs(lL - lR) / 2); // écart des pieds comme dans le modèle d'origine (au moins celui des articulations), centré sous elles
    L.copy(fw).multiplyScalar(al).addScaledVector(rt, cx + sg * half).setY(y); R.copy(fw).multiplyScalar(al).addScaledVector(rt, cx - sg * half).setY(y);
  }
  cFootH = (cHome[0].y - CHAT_MODELE.ymin) * CHAT_S; // hauteur de l'articulation du pied au-dessus de la semelle
}
// IK à deux segments : l'os « haut » puis l'os « bas » (le bas de patte est rigide jusqu'au pied) visent la cible
function cIk(upr, lwr, end, T, pole, w) {
  if (w < .01) return;
  const q0 = upr.quaternion.clone(), q1 = lwr.quaternion.clone();
  upr.getWorldPosition(_ca); lwr.getWorldPosition(_cb); end.getWorldPosition(_cc);
  const l1 = _ca.distanceTo(_cb), l2 = _cb.distanceTo(_cc);
  _cv.copy(T).sub(_ca); let d = _cv.length(); if (d < 1e-4) return; _cv.multiplyScalar(1 / d);
  d = Math.min(Math.max(d, Math.abs(l1 - l2) + .01), l1 + l2 - .002);
  _cw.copy(pole).addScaledVector(_cv, -pole.dot(_cv)); if (_cw.lengthSq() < 1e-6) _cw.set(0, 1, 0); _cw.normalize();
  const cosA = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), sinA = Math.sqrt(1 - cosA * cosA);
  const mid = _ca.clone().addScaledVector(_cv, l1 * cosA).addScaledVector(_cw, l1 * sinA);
  const aim = (bone, from, cur, to) => { // tourne l'os pour que (cur - from) pointe vers (to - from)
    const a = cur.clone().sub(from).normalize(), b = to.clone().sub(from).normalize();
    _cq.setFromUnitVectors(a, b); bone.getWorldQuaternion(_cq2); _cq2.premultiply(_cq);
    bone.parent.getWorldQuaternion(_cq).invert(); bone.quaternion.copy(_cq.multiply(_cq2)); bone.updateMatrixWorld(true);
  };
  aim(upr, _ca, _cb, mid);
  lwr.getWorldPosition(_cb); end.getWorldPosition(_cc); aim(lwr, _cb, _cc, T);
  if (w < .99) { upr.quaternion.slerpQuaternions(q0, upr.quaternion.clone(), w); lwr.quaternion.slerpQuaternions(q1, lwr.quaternion.clone(), w); upr.updateMatrixWorld(true); }
}
// façades : au saut, les pattes arrière restent plantées sur le mur tant qu'elles l'atteignent (elles poussent), l'avant part le premier ;
// et une patte ne passe jamais au travers de la façade ou du bord auquel il s'accroche
function chatMur() {
  const B = chatBones, k = murK(), b = ledge ? ledge.b : wallN && !grounded ? wallB : k > 0 ? wallB : null; if (!b || mode !== 'play') return;
  const n = ledge ? ledge.n : wallN || MUR.n, S = new V3().crossVectors(Y, n); chatIn.updateMatrixWorld(true);
  for (let i = 0; i < 4; i++) {
    const f = B[CF[i]], G = f.getWorldPosition(new V3()), T_ = G.clone(), J = B[CF_UPR[i]].getWorldPosition(new V3()), av = i < 2;
    if (k > 0 && (!av || T - wallJumpT < MUR.tasse)) { // elles poussent
      const l = J.distanceTo(B[CF_LWR[i]].getWorldPosition(_ca)) + _ca.distanceTo(G), D = MUR.pieds[i].clone().sub(J), r = D.length(), w = cSmooth(Math.min(1, Math.max(0, (l * 1.7 - r) / (l * .7))));
      if (w > 0) T_.lerp(J.clone().addScaledVector(D, Math.min(1, l * .99 / r)), w);
    }
    if (T_.y < b.max.y && T_.x > b.min.x - .3 && T_.x < b.max.x + .3 && T_.z > b.min.z - .3 && T_.z < b.max.z + .3 && Math.max(Math.abs(n.x), Math.abs(n.z)) > .95) {
      const face = Math.abs(n.x) > .5 ? (n.x > 0 ? b.max.x : -b.min.x) : (n.z > 0 ? b.max.z : -b.min.z), h = T_.dot(n) - face - cFootH;
      if (h < 0 && h > -.8) T_.addScaledVector(n, -h);
    }
    if (T_.distanceToSquared(G) < 1e-5) continue;
    cIk(B[CF_UPR[i]], B[CF_LWR[i]], f, T_, B[CF_LWR[i]].getWorldPosition(new V3()).sub(J).addScaledVector(n, .3), 1);
  }
}
// patte avant posée à plat : les coussinets contre la surface de normale « n », les griffes vers « f » (tilt > 0 : la patte se relève en l'air)
const _pm = new THREE.Matrix4(), _pf = new V3(), _pu = new V3(), _pr = new V3(), _pq = new THREE.Quaternion(), _pq2 = new THREE.Quaternion();
function cPaw(b, f, n, tilt, w) {
  _pf.copy(f).addScaledVector(n, -f.dot(n)); if (w < .01 || _pf.lengthSq() < 1e-6) return;
  _pf.normalize().multiplyScalar(Math.cos(tilt)).addScaledVector(n, -Math.sin(tilt)); _pr.crossVectors(n, _pf).normalize(); _pu.crossVectors(_pf, _pr);
  _pq.setFromRotationMatrix(_pm.makeBasis(_pr, _pu, _pf)).multiply(_pq2.setFromAxisAngle(Y, -cYaw)); // (au repos la patte est à plat, l'avant du modèle vers cYaw)
  b.parent.getWorldQuaternion(_pq2).invert(); b.quaternion.slerp(_pq2.multiply(_pq), w); b.updateMatrixWorld(true);
}
// ---- réception d'un saut : le nez plonge juste avant de toucher, l'avant se pose en premier, l'arrière suit ; le corps s'écrase
// sur ses pattes (d'autant plus que la chute est haute), le dos s'arrondit, puis il se redresse
const LR = { t: 9, s: 0, p0: 0, gy: 0, chk: 0, av: .4, creux: .27, dos: .3 }; // av : bascule vers l'avant (rad) ; creux : profondeur de l'amorti
function chatRoule() {
  const B = chatBones, c01 = x => Math.min(1, Math.max(0, x));
  if (rollBig && grounded && T - rollT < .38) { // roulade : la boule roule sur le sol, ni dedans ni au-dessus
    hero.updateMatrixWorld(true); const e = c01(Math.min((T - rollT) / .07, (.38 - T + rollT) / .1));
    const bas = Math.min(...['head', 'hips', 'chest', 'spine1', ...CF].map((n, i) => B[n].getWorldPosition(_ca).y - (i < 4 ? .17 : .05)));
    { const dy = p.y - 1 - bas; hero.position.y += dy > 0 ? dy : dy * e; } hero.updateMatrixWorld(true);
  }
}
function chatRecoit(dt, st, sPl) {
  const B = chatBones, c01 = x => Math.min(1, Math.max(0, x));
  LR.t += dt; let P = 0, drop = 0;
  const libre = !st.hold && !ledge && !wallN && flipT <= 0 && spinT <= 0 && !(rollBig && T - rollT < .5);
  if (!grounded) {
    let w = 0;
    if (libre && !st.dive && v.y < -5) { // combien de temps avant de toucher ?
      if ((LR.chk = (LR.chk + 1) % 3) === 0) { const h = raycast(p, DOWN, 1 - v.y * .3); LR.gy = h ? h.point.y : 0; }
      w = c01(1.15 - (p.y - 1 - LR.gy) / -v.y / .16);
    }
    LR.p0 += (LR.av * w - LR.p0) * Math.min(1, dt * 22); P = LR.p0; LR.t = 9;
  } else {
    if (landT0 === T) { LR.t = 0; LR.s = landS; }
    if (LR.t > .62) { LR.p0 = 0; return; }
    if (sliding || !libre) { // roulade, glissade : la bascule s'efface vite
      LR.p0 *= Math.exp(-dt * 16); if (LR.p0 > .005) { chatIn.quaternion.premultiply(_pq.setFromAxisAngle(CAT_PITCH_AX, LR.p0)); chatIn.updateMatrixWorld(true); } chatRoule(); return; }
    const t = LR.t, k1 = cSmooth(c01(t / .14)), k2 = cSmooth(c01((t - .16) / .4));
    P = LR.p0 * (1 - k1) - .07 * LR.s * k1 * (1 - k2); drop = LR.creux * LR.s * k1 * (1 - k2);
  }
  if (Math.abs(P) < .002 && drop < .002) return;
  chatIn.quaternion.premultiply(_pq.setFromAxisAngle(CAT_PITCH_AX, P));
  B.neck1.rotateX(-P * .5); B.head.rotateX(-P * .4); // la tête reste stable
  if (drop > 0) { const d = drop / LR.creux * LR.dos; B.spine1.rotateX(d * .5); B.spine_03.rotateX(d * .5); B.hips.rotateX(-d * .4); }
  chatIn.updateMatrixWorld(true); if (!grounded) return;
  const g = p.y - 1, sc = chatIn.parent.getWorldScale(_pu).y, fh = i => (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S, F = CF.map(n => B[n].getWorldPosition(new V3()));
  const lift = Math.max(g + fh(0) - F[0].y, g + fh(1) - F[1].y), kl = 1 - c01((LR.t - .1) / .12); // l'avant touche exactement le sol
  chatIn.position.y += (lift * kl - drop) / sc; chatIn.updateMatrixWorld(true);
  const plante = (1 - c01(sPl / 4)); // à l'arrêt les quatre pattes restent posées ; lancé, il continue sa foulée tapi
  for (let i = 0; i < 4; i++) {
    const f = B[CF[i]], G = f.getWorldPosition(new V3()), y0 = g + fh(i), pose = i < 2 ? 1 : cSmooth(c01((LR.t - .05) / .1)) * plante;
    const y = G.y < y0 ? y0 : G.y + (y0 - G.y) * pose * (i < 2 ? plante : 1); if (Math.abs(y - G.y) < .002) continue;
    G.y = y; const pole = B[CF_LWR[i]].getWorldPosition(new V3()).sub(B[CF_UPR[i]].getWorldPosition(new V3())).addScaledVector(catHead, i < 2 ? -.12 : .12);
    cIk(B[CF_UPR[i]], B[CF_LWR[i]], f, G, pole, 1);
  }
}
// ---- dernière garde : aucune patte sous le sol (virages, démarrages : le corps se penche après la pose des pattes)
function chatSol(g) {
  let maj = false;
  for (let i = 0; i < 4; i++) {
    const f = B4(i), G = f.getWorldPosition(new V3()), y0 = g + (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S; if (G.y > y0 - .015) continue;
    if (!maj) { maj = true; chatIn.updateMatrixWorld(true); } G.y = y0;
    const up = chatBones[CF_UPR[i]], lw = chatBones[CF_LWR[i]]; cIk(up, lw, f, G, lw.getWorldPosition(new V3()).sub(up.getWorldPosition(new V3())).addScaledVector(catHead, i < 2 ? -.12 : .12), 1);
  }
}
// ---- bruits de pas : calés sur l'instant où la patte touche (sol, façade, arête du toit)
const PASP = CF.map(() => ({ bas: true, h: 0 }));
// les pas ne s'entendent que sur les façades et dans l'herbe (pelouse du parc, feuillage des arbres) ; ailleurs, rien
function pasSurface() {
  if (wallN && !grounded || ledge) return 'sol'; // (façade : les pas feutrés)
  if (groundMover) return null;
  if (dessusB) return dessusB.arbre ? 'parc' : null;
  const x = p.x - PARK.cx, z = p.z - PARK.cz, r = Math.hypot(x, z);
  return inPark(p.x, p.z) && !(Math.abs(r - 34) < 2.4 || r > 36 && Math.abs(Math.abs(x) - Math.abs(z)) < 1.8) ? 'parc' : null; // (les allées sont en dur)
}
// comment le pelage reçoit la lumière : sa teinte est atténuée (sinon rose à l'aube, violet la nuit), les fortes lumières
// sont adoucies (poitrail blanc brûlé en plein soleil), et un éclairage minimal garde les rayures lisibles à l'ombre et la nuit
const PELAGE = { plancher: { value: .8 }, teinte: { value: .4 }, jour: .8, nuit: 1, accueil: 1 };
const PELAGE_F = `vec3 lum = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(.004));
  float lG = dot(lum, vec3(.3, .55, .15)); vec3 lT = mix(vec3(1.), lum / max(lG, .001), uTeinte);
  float lD = sqrt(lG * lG + uPlancher * uPlancher);
  vec3 poil = diffuseColor.rgb * lT * lD; float pL = max(poil.r, max(poil.g, poil.b));
  if (pL > .55) poil *= (.55 + .4 * (1. - exp(-(pL - .55) / .4))) / pL;
  vec3 outgoingLight = poil + totalEmissiveRadiance;`;
// un son à chaque appui visible : chaque patte en marche, chaque paire croisée au trot, chaque foulée au galop.
// Le son met un instant à sortir du haut-parleur : on le lance un peu avant que la patte touche, d'après sa vitesse de descente.
let pasAir = -9, pasDer = -9;
function chatPas(dt, sol, mur, sPl) {
  if (mode !== 'play') return;
  if (sol === null && !mur && !ledge) pasAir = T;
  const fort = .72 + .38 * Math.min(1, sPl / 26), avance = .014 + (ac ? Math.min(.05, (ac.baseLatency || .01) + (ac.outputLatency || .015)) : .02);
  for (let i = 0; i < 4; i++) {
    const a = PASP[i]; let h = 1; // hauteur de la patte au-dessus de son appui
    if (mur) h = cWall > .5 ? cMurH[i] : 1;
    else if (ledge) h = ledge.climb ? cHisH[i] : 0;
    else if (sol !== null && !sliding) h = chatBones[CF[i]].getWorldPosition(_cv).y - sol - (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S;
    const vd = Math.max(0, a.h - h) / Math.max(dt, 1e-3); a.h = h; // vitesse de descente
    if (a.bas ? h > PAS.haut && !vd : h - vd * avance < PAS.bas) a.bas = !a.bas; else continue;
    if (!a.bas) continue;
    const recu = T - pasAir < .12; // il retombe : la première patte qui touche
    const galop = mur ? cWRun > .5 : CLIP.wG > .5; // (au galop les quatre pattes tombent presque ensemble : la première qui touche sonne pour toutes)
    if (T - pasDer < (recu ? .25 : galop ? PAS.serre[1] : PAS.serre[0]) || !recu && !galop && i > 1 && (mur || sPl > 4)) continue; // (au trot, l'avant donne le temps)
    pasDer = T; sfx.pas(pasSurface(), fort * (!galop && !recu && i > 1 && sPl < 4 ? .6 : 1)); // (marche lente : l'arrière plus discret)
  }
}
const cMurH = [0, 0, 0, 0], cHisH = [0, 0, 0, 0]; // levée de chaque patte sur la façade ; en se hissant
// ---- au bord du vide : les pattes qui dépassent se posent sur l'arête, regroupées sous lui (un chat qui regarde en bas)
const LB = { k: 0, d: CF.map(() => new V3()) };
function chatBord(dt, ok, sPl) {
  const b = dessusB, pres = ok && b && !b.vel && !b.cable && p.y > 2.5 && Math.min(b.max.x - p.x, p.x - b.min.x, b.max.z - p.z, p.z - b.min.z) < .9;
  LB.k += ((pres && sPl < 4 ? 1 : 0) - LB.k) * Math.min(1, dt * 10); if (LB.k < .01) return;
  let near = null; chatIn.updateMatrixWorld(true);
  for (let i = 0; i < 4; i++) {
    const f = B4(i), G = f.getWorldPosition(new V3()), D = LB.d[i]; let x = 0, z = 0;
    if (pres) {
      const m = .07, cx = Math.min(b.max.x - m, Math.max(b.min.x + m, G.x)), cz = Math.min(b.max.z - m, Math.max(b.min.z + m, G.z));
      if (cx !== G.x || cz !== G.z) { near = near || nearB(p, 3).filter(o => o !== b && !o.noCol); _ca.set(G.x, b.max.y + .3, G.z); if (!raycast(_ca, DOWN, .8, near)) { x = cx - G.x; z = cz - G.z; } }
    }
    const e = Math.min(1, dt * 14); D.x += (x - D.x) * e; D.z += (z - D.z) * e; if (Math.hypot(D.x, D.z) < .005) continue;
    G.x += D.x * LB.k; G.z += D.z * LB.k;
    const up = chatBones[CF_UPR[i]], lw = chatBones[CF_LWR[i]]; cIk(up, lw, f, G, lw.getWorldPosition(new V3()).sub(up.getWorldPosition(new V3())).addScaledVector(catHead, i < 2 ? -.12 : .12), 1);
  }
}
const B4 = i => chatBones[CF[i]];
// ---- saut chargé : il s'aplatit sur ses pattes, l'arrière plus bas que l'avant, la tête fixe devant, et dandine du derrière
// comme un chat prêt à bondir ; les pattes gardent leur place au sol (ou leur foulée, s'il court)
const LCH = { k: 0, w: 0, ph: 0, bas: .3, dos: .45, cabre: .1 };
function chatCharge(dt, g, sPl) {
  const f = chForce(), but = chJ && grounded ? .45 + .55 * cSmooth(f) : 0; LCH.k += (but - LCH.k) * Math.min(1, dt * (chJ ? 22 : 11));
  LCH.w += ((f > .25 ? 1 : 0) - LCH.w) * Math.min(1, dt * 8); LCH.ph += dt * 17;
  if (LCH.k < .01) { LCH.k = 0; return; }
  const B = chatBones, k = LCH.k, F = CF.map(n => B[n].getWorldPosition(new V3())), D = Math.sin(LCH.ph) * LCH.w * k, sc = chatIn.parent.getWorldScale(_pu).y;
  chatIn.position.y -= LCH.bas * k / sc; chatIn.quaternion.premultiply(_pq.setFromAxisAngle(CAT_PITCH_AX, -LCH.cabre * k));
  B.hips.rotateY(.1 * D); B.hips.rotateZ(.07 * D); B.spine1.rotateX(LCH.dos * .5 * k); B.spine1.rotateY(-.1 * D); B.spine_03.rotateX(LCH.dos * .5 * k); B.hips.rotateX(-LCH.dos * .35 * k);
  B.neck_01.rotateX(.25 * k); B.head.rotateX(-(LCH.dos * .65 + .25 - LCH.cabre) * k); chatIn.updateMatrixWorld(true);
  if (!grounded) return; // décollé : il se déplie, les pattes suivent l'animation du saut
  const pl = 1 - Math.min(1, sPl / 4); // à l'arrêt : les pattes arrière se ramènent sous lui, prêtes à pousser
  for (let i = 0; i < 4; i++) {
    F[i].addScaledVector(catHead, (i < 2 ? -.06 : .3) * k * pl);
    const up = B[CF_UPR[i]], lw = B[CF_LWR[i]], pole = lw.getWorldPosition(new V3()).sub(up.getWorldPosition(new V3())).addScaledVector(catHead, i < 2 ? -.12 : .12);
    F[i].y = Math.max(F[i].y, g + (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S); cIk(up, lw, B[CF[i]], F[i], pole, 1);
  }
}
// ---- le poids du corps au départ et à l'arrêt
// départ : il se tasse une fraction de seconde, le nez vers l'avant, puis l'arrière pousse ; arrêt : l'arrière-train s'abaisse, les pattes
// avant se tendent devant et retiennent, puis chaque patte revient sous lui à son tour. Les distances et les vitesses ne changent pas.
const POIDS = { bas: .17, cabre: .2, dos: .4, av: .74, ar: -.12, depBas: .1, depNez: .1, depT: .34, pas: [[0, .2], [.12, .32], [.2, .42], [.3, .52]] };
const FR = { on: false, a: 0, w: 0, t: 9, dep: 9, depA: 0, prev: 0, arret: true, W: [0, 0, 0, 0] };
const st0Hold = () => !!(anchor || zipHit || sling);
function chatPoids(dt, ok, g, sPl) {
  const dS = (sPl - FR.prev) / Math.max(dt, 1e-4); FR.prev = sPl;
  if (sPl < .15) FR.arret = true;
  if (ok && FR.arret && sPl > .25 && !catStop) { FR.arret = false; FR.dep = 0; FR.depA = keys.ShiftLeft || keys.ShiftRight ? 1 : .5; FR.on = false; FR.t = 9; } // il part
  FR.dep += dt;
  if (!ok || chJ) { FR.on = false; FR.t = 9; }
  else if (!FR.on && catStop && dS < -9 && sPl > 4.5) { FR.on = true; FR.a = Math.min(1, Math.max(.3, (sPl - 2) / 18)); FR.t = 0; if (FR.a > .5 && mode === 'play') play('slide', .28 * FR.a, vary(.05) * 1.25); }
  else if (FR.on && !catStop) { FR.on = false; FR.t = 9; }          // il repart avant d'être arrêté
  else if (FR.on && sPl < 1) { FR.on = false; FR.t = 0; }            // arrêté : il se redresse
  if (!FR.on) FR.t += dt;
  FR.w += ((FR.on ? 1 : FR.t < .6 ? FR.w : 0) - FR.w) * Math.min(1, dt * 16);
  const corps = spr('poids', FR.on ? FR.a : 0, dt, FR.on ? 4.5 : 3, .75), d = FR.dep < POIDS.depT ? Math.sin(Math.PI * Math.pow(FR.dep / POIDS.depT, .7)) * FR.depA : 0;
  const W = FR.W; for (let i = 0; i < 4; i++) { const but = FR.w * FR.a * (FR.on ? 1 : 1 - cSmooth(Math.min(1, Math.max(0, (FR.t - POIDS.pas[i][0]) / (POIDS.pas[i][1] - POIDS.pas[i][0]))))); W[i] += (but - W[i]) * (FR.t < 1 ? 1 : Math.min(1, dt * 13)); } // (interrompu : les pattes se relâchent en ~0,2 s au lieu de sauter)
  if (wallN || ledge || st0Hold()) { W.fill(0); return; }
  if (Math.abs(corps) < .004 && d < .004 && Math.max(...W) < .004) return;
  const B = chatBones, F = CF.map(n => B[n].getWorldPosition(new V3())), sc = chatIn.parent.getWorldScale(_pu).y, k = Math.max(-.15, corps), side = _cHt.crossVectors(Y, catHead).clone();
  chatIn.position.y -= (POIDS.bas * k + POIDS.depBas * d) / sc; chatIn.quaternion.premultiply(_pq.setFromAxisAngle(CAT_PITCH_AX, -POIDS.cabre * k + POIDS.depNez * d));
  B.spine1.rotateX(POIDS.dos * .5 * k); B.spine_03.rotateX(POIDS.dos * .5 * k); B.hips.rotateX(-POIDS.dos * .3 * k);
  B.neck_01.rotateX(.12 * d); B.head.rotateX(-(POIDS.dos * .7 - POIDS.cabre) * k - (POIDS.depNez + .1) * d); chatIn.updateMatrixWorld(true);
  for (let i = 0; i < 4; i++) {
    const w = W[i], T_ = F[i], fh = g + (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S;
    if (w > .003) { // patte qui retient : tendue devant (avant), ramenée sous le ventre (arrière)
      const l = T_.clone().sub(p).dot(side), G = _cw.copy(p).addScaledVector(catHead, (i < 2 ? POIDS.av : POIDS.ar) + (i % 2 ? -.05 : .05)).addScaledVector(side, l); G.y = fh; T_.lerp(G, w);
      if (!FR.on) T_.y += .22 * w * (1 - w) * FR.a;                    // elle se lève pour revenir
    }
    if (ok) T_.y = Math.max(T_.y, fh); else if (w < .004) continue; // (en l'air ou en glissade : le reste suit l'animation)
    const up = B[CF_UPR[i]], lw = B[CF_LWR[i]]; cIk(up, lw, B[CF[i]], T_, lw.getWorldPosition(new V3()).sub(up.getWorldPosition(new V3())).addScaledVector(catHead, i < 2 ? -.12 : .12), 1);
  }
}
// ---- pied posé = pied qui ne glisse pas de côté : quand le corps tourne, la patte à terre reste où elle s'est posée,
// et rejoint sa place dans la foulée dès qu'elle se lève
const cAnc = [0, 1, 2, 3].map(() => ({ c: new V3(), r: new V3(), ok: false }));
let cAncW = 0;
function chatAncre(dt, w, g, sPl) {
  cAncW += (w - cAncW) * Math.min(1, dt * 12); if (cAncW < .01) { for (const a of cAnc) { a.ok = false; a.c.set(0, 0, 0); } return; }
  const B = chatBones, lent = Math.max(0, 1 - sPl / 1.2), D = new V3();
  for (let i = 0; i < 4; i++) {
    const a = cAnc[i], f = B[CF[i]], W = f.getWorldPosition(new V3()), h = W.y - g - (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S;
    const pose = Math.min(1, Math.max(0, (.075 - h) / .035)); // 1 : à terre ; 0 : en l'air
    D.copy(W).sub(a.r).setY(0); a.r.copy(W);
    if (!a.ok || D.lengthSq() > 4) { a.ok = true; a.c.set(0, 0, 0); continue; }
    D.addScaledVector(catHead, -D.dot(catHead) * (1 - lent)); // (de côté seulement ; dans tous les sens quand il pivote sur place)
    a.c.addScaledVector(D, -pose).multiplyScalar(Math.exp(-dt * (pose > .5 ? .5 : 13)));
    const l = a.c.length(), mx = .26; if (l > mx) a.c.multiplyScalar(mx / l);
    if (l < .003) continue;
    const pole = B[CF_LWR[i]].getWorldPosition(new V3()).sub(B[CF_UPR[i]].getWorldPosition(new V3()));
    cIk(B[CF_UPR[i]], B[CF_LWR[i]], f, W.add(a.c), pole, cAncW);
  }
}
let cBite = 0; const cBiteD = new V3(0, 1, 0), _cqI = new THREE.Quaternion(); // prise de la laine
const cWQ = {}; let cWall = 0, cWMove = 0, cWRun = 0, cWPh = 0;
// saut de mur : place du chat et de ses pattes au dernier instant sur la façade ; tasse : il se ramasse (s) ; dure : fin de la poussée (s)
const MUR = { p: new V3(), b: new V3(), n: new V3(), t: -9, pieds: [new V3(), new V3(), new V3(), new V3()], tasse: .05, dure: .2, saut: .4 };
const murK = () => !wallN && !grounded && !ledge && MUR.t > wallJumpT - .12 && T - wallJumpT < MUR.dure ? 1 - (T - wallJumpT) / MUR.dure : 0;
// étoile du lâcher parfait : d, durée ; tient : jusqu'où elle reste ouverte (s)
const ETOILE = { d: .85, tient: .48 }, etoileK = () => 1 - cSmooth(Math.min(1, Math.max(0, (T - perfectT - ETOILE.tient) / (ETOILE.d - ETOILE.tient))));
const LW = { low: .2, neck: .5, head: .15, fr: .5, rr: -.15, fs: .1, rs: .14, fClimb: 2.6, fRun: 3.3, fph: 0, off: [[0, .5, .5, 0], [0, .1, .5, .6]] }; // réglages des façades : pattes [avG, avD, arG, arD]
let cHang = 0; const _cHt = new V3(), LG = { head: -.5, neck: -.2, fs: .11, rs: .08, fi: .12, ry: .45, pas: [[.36, .6], [.5, .74], [.6, .86], [.72, .98]] }; /* pas : début et fin du pas de chaque patte par-dessus l'arête */ // réglages de la suspension
function chatPose(dt, st) {
  if (!chatOn) return;
  if (!cHome.length) chatRest();
  const B = chatBones, QPm = 1.42, hs = Math.hypot(v.x, v.z), spd = v.length();
  // --- surface d'appui : le sol, ou la façade quand il y grimpe / y court
  const onWall = !!(wallN && !grounded && !st.hold && !ledge);
  const roule = rollBig && grounded && T - rollT < .38; if (roule) { cIkW = 0; cAncW = 0; }
  const surf = mode !== 'menu' && !sliding && grounded && !st.sitK && flipT <= 0 && spinT <= 0 && !roule; // (les murs ont leur propre système de pattes, plus bas)
  const N = onWall ? wallN : Y, P0 = _cc.copy(p).addScaledVector(N, -1).clone(); // plan d'appui (le chat est une sphère de rayon 1)
  const vPl = v.clone().addScaledVector(N, -v.dot(N)), sPl = vPl.length();
  // allure : pas posés (marche, trot) puis galop au-delà de ~10 u/s ; sur une façade où il court, toujours le galop
  const galWant = surf && sPl > 10 ? Math.min(1, Math.max(.0, (sPl - 9) / 5)) : 0;
  cGal += (galWant - cGal) * Math.min(1, dt * 5); cGal = Math.max(0, cGal);
  cIkW += ((surf ? 1 : 0) - cIkW) * Math.min(1, dt * (surf ? 10 : 14)); // les pattes suivent le sol dès qu'il y a un appui, à toutes les allures
  // freinage marqué (il lâche tout au galop, ou demi-tour) : les pattes avant se tendent devant, l'arrière s'accroupit
  const dS = (sPl - cPrevS) / Math.max(dt, 1e-4); cPrevS = sPl;
  cAcc = spr('acc', surf ? Math.max(-1, Math.min(1, dS / 14)) : 0, dt, 8, .5); // poids qui part vers l'avant au démarrage, vers l'arrière à l'arrêt
  cBrake += ((surf && catStop && dS < -9 && sPl > 4 ? 1 : 0) - cBrake) * Math.min(1, dt * (dS < -9 ? 9 : 4)); // (monte et retombe en douceur, sur la durée d'un arrêt : ~0,5 s)
  // --- pose visée
  cpPose(CPOSE.stand);
  const k = st.lk; // réception tapie
  if (st.sitK > .01) cpPose(CPOSE.sit, st.sitK);
  else if (roule) cpPose(CPOSE.ball); // roulade : en boule, les pattes rentrées
  else if ((spinT > 0 || flipT > 0) && !st.hold) { cpPose(spinT > 0 && (spinKind === 'left' || spinKind === 'right') ? CPOSE.star : FPOSE.boule); cpPose(CPOSE.stand, figOuvre()); cpPose(v.y > 2 ? CPOSE.tuck : CPOSE.reach, figOuvre() * (v.y > 2 ? Math.min(1, v.y / 8) : Math.min(1, -v.y / 10 + .3))); }
  else if (ledge) { cpPose(CPOSE.ledge); if (ledge.climb) { const u = ledge.climb.k; cpPose(CPOSE.ledgeUp, cSmooth(Math.min(1, u / .4))); cpPose(CPOSE.stand, cSmooth(Math.max(0, (u - .5) / .5))); } }
  else if (st.zipping) { // les pattes flottent derrière lui, chacune à son rythme
    const w = Math.sin(T * 21) * .09, w2 = Math.sin(T * 17 + 1) * .1, Z = CPOSE.zip;
    cpPose({ f: [Z.f[0] + w, Z.f[1], Z.f[2]], fR: [Z.fR[0] - w, Z.fR[1], Z.fR[2]], r: [Z.r[0] + w2, Z.r[1], Z.r[2]], rR: [Z.rR[0] - w2, Z.rR[1], Z.rR[2]], s: Z.s });
  }
  else if (st.hold && !sling && !st.swingRun) { // pendu à la laine : pattes qui pendent ; étiré en descente, ramassé en remontée
    // descente : tout le corps s'allonge, les pattes traînent vers le bas ; remontée : il se ramasse, genoux vers le ventre, pattes
    // avant contre le poitrail ; en haut de l'arc il se relâche. Les pattes suivent avec un temps de retard (ressort), jamais toutes ensemble.
    const sp = Math.min(1, spd / 32), kF = spr('swF', swPoseK * sp, dt, 7, .4), kR = spr('swR', swPoseK * sp, dt, 5, .35);
    const dF = Math.max(0, -kF), uF = Math.max(0, kF), dR = Math.max(0, -kR), uR = Math.max(0, kR), wob = Math.sin(T * 3.1) * .07;
    cpPose({ f: [.95 + .35 * dF - .55 * uF + wob, .3 - .25 * dF + 1.15 * uF, .25 - .1 * dF + .45 * uF], fR: [1.08 + .3 * dF - .85 * uF - wob, .42 - .3 * dF + .95 * uF, .3 + .4 * uF],
      r: [.55 + .5 * dR - 1.15 * uR - wob, .45 - .3 * dR + 1.05 * uR, -.35 + .4 * dR - .6 * uR], rR: [.38 + .7 * dR - .8 * uR + wob, .6 - .45 * dR + .85 * uR, -.45 + .5 * dR - .4 * uR], s: .55 * uR - .3 * dR, rz: .06, fz: -.03 });
    if (swTr) cpPose(figPose(swTr.k, swTr.t), figEnv());
  }
  else if (!grounded && !wallN && !st.hold && swTr && swTr.k === 'vrille') { // vrille après le lâcher : gainé, en boule ou en étoile, puis il se déplie
    cpPose(v.y > 2 ? CPOSE.tuck : CPOSE.reach, v.y > 2 ? 1 : Math.min(1, -v.y / 10 + .3)); cpPose(figPose(swTr.k, swTr.t), figEnv());
  }
  else if (!grounded && !wallN && T - perfectT < ETOILE.d) { cpPose(v.y > 2 ? CPOSE.tuck : CPOSE.reach, v.y > 2 ? 1 : Math.min(1, -v.y / 10 + .3)); cpPose(CPOSE.etoile, etoileK()); }
  else if (sliding) cpPose(CPOSE.slide);
  else if (AIR.ap > .01) { cpPose(v.y > 2 ? CPOSE.tuck : CPOSE.reach, v.y > 2 ? Math.min(1, v.y / 8) : Math.min(1, -v.y / 10 + .3)); cpPose(CPOSE.leap, AIR.ap); cpPose(CPOSE.zip, 1 - cSmooth(Math.min(1, (T - AIR.fin) / .2))); } // la laine a lâché : l'élan le fait bondir, les pattes repassent devant
  else if (st.dive) { // longue chute : il pagaie doucement pour rester à plat ; plongée : il se resserre
    const a = Math.sin(T * 5.2) * .16, b = Math.sin(T * 4.3 + 2) * .16, P = CPOSE.para;
    cpPose({ f: [P.f[0] + a, P.f[1] - a * .8, P.f[2]], fR: [P.f[0] - a, P.f[1] + a * .8, P.f[2]], r: [P.r[0] - b, P.r[1] + b, P.r[2]], rR: [P.r[0] + b, P.r[1] - b, P.r[2]], fz: P.fz, rz: P.rz, s: P.s });
    cpPose(CPOSE.pique, cSmooth(AIR.pq));
  }
  else if (st.pounce > .3 || (!grounded && !wallN && !ledge && !st.hold && T - wallJumpT < MUR.saut && MUR.t > wallJumpT - .12)) cpPose(CPOSE.leap); // (bond, saut de mur : étiré)
  else if (!grounded && !wallN) cpPose(v.y > 2 ? CPOSE.tuck : CPOSE.reach, v.y > 2 ? Math.min(1, v.y / 8) : Math.min(1, -v.y / 10 + .3));
  if (k > .01) cpPose({ f: [-.2, .7, -.5], r: [-.8, 1.6, -1.0], s: .2 }, k);
  const mi = st.mimic, me = mimE(mi);
  if (mi && mi.k === 'stretch') cpPose({ f: [-1.05, -.1, .15], r: [.25, .25, -.25], s: -.55, n: .3 }, me); // s'étire : avant loin devant, dos creusé, derrière haut
  // patte levée (toilette, se lèche, joue à l'accueil) : la patte avant reprend l'angle du pilote
  const paw = mi && mi.k === 'accueil' ? 1 : 0;
  // galop : le dos se regroupe quand les pattes se croisent sous lui et s'étire en suspension ; les jarrets se plient en l'air
  if (cGal > .01) {
    const flex = Math.sin(2 * Math.PI * (cPh + .3)) * .4 * cGal;
    for (const n of ['spine1', 'spine_03', 'chest']) cpTgt[n].x += flex * (n === 'chest' ? .3 : .35);
    for (let i = 0; i < 4; i++) { const ph = ((cPh + GALOP[i]) % 1 + 1) % 1, sw = ph > GAL_DUTY ? Math.sin(Math.PI * (ph - GAL_DUTY) / (1 - GAL_DUTY)) : 0;
      const n = i < 2 ? (i ? 'frontHorselink.R' : 'frontHorselink.L') : (i === 2 ? 'rearHorselink.L' : 'rearHorselink.R'); cpTgt[n].x += (i < 2 ? -.9 : -.7) * sw * cGal; }
  }
  if (cBrake > .01) cpPose({ f: [-.45, .05, .15], r: [-.75, 1.5, -1.0], s: .2 }, cBrake * .6);
  // respiration et petit balancement au repos
  cBreath += dt * (1.3 + Math.min(spd, 20) * .05);
  if (surf && sPl < 1) { // arrêt : il respire et déplace un peu son poids d'une patte sur l'autre
    const b = Math.sin(cBreath * 2.1) * .025; cpTgt.chest.x += b; cpTgt.spine_03.x -= b * .6;
    const sw = Math.sin(cBreath * .55) * .03; cpTgt.spine1.z += sw * .5; cpTgt.chest.z -= sw * .4; // (roulis léger : le poids passe d'un côté à l'autre)
  }
  // marche, trot : le dos ondule de côté, les épaules et les hanches se balancent à chaque pas
  const wk = cIkW * (1 - cGal) * Math.min(1, sPl / 1.5);
  if (wk > .01) cpTgt.neck_01.x += (sPl < 4.5 ? Math.sin(4 * Math.PI * cPh + .8) * .05 : 0) * wk; // la tête dodeline à chaque pas
  // --- lissage (plus vif pour les figures) et application
  const rate = roule ? 34 : (spinT > 0 || flipT > 0 || swTr || st.zipping) ? 22 : cGal > .5 ? 30 : 11, kk = 1 - Math.exp(-dt * rate);
  const ikOff = [0, 0, 0, 0]; // pattes que l'IK laisse libres (mimiques)
  const ikFwd = [0, 0, 0, 0]; if (mi && mi.k === 'stretch') ikFwd[0] = ikFwd[1] = 1.1 * me; // s'étire : pattes avant posées loin devant
  { const lib = Math.max(st.sitK, Math.min(1, MIM.dort * 6)); if (lib > .01) ikOff.fill(lib); } // assis, couché : les pattes ont leur propre pose
  if (paw > .01) for (const [arm, sd, fi] of [[armL, 'L', 0], [armR, 'R', 1]]) {
    const dk = arm.lower.rotation.x, up = arm.rotation.x + QPm; if (up > -.25) continue; // seule la patte levée
    ikOff[fi] = paw;
    const m = (n, x, z) => { cpTgt[n].x += (x - cpTgt[n].x) * paw; cpTgt[n].z += (z - cpTgt[n].z) * paw; };
    m('frontUpr.' + sd, up, (arm.rotation.z + (sd === 'L' ? -.06 : .06)) * .8); m('frontLwr.' + sd, -dk * .75, 0); m('frontHorselink.' + sd, -dk * .3, 0);
  }
  for (const n of CP_BONES) { cpCur[n].lerp(cpTgt[n], n.startsWith('spine') || n === 'chest' || n === 'neck_01' ? Math.max(kk, 1 - Math.exp(-dt * 20)) : kk); B[n].rotation.set(cpCur[n].x, cBY[n] || 0, cpCur[n].z); }
  // saut simple (ni figure, ni laine, ni mur) : l'animation faite dans Blender
  clipSaut(dt, !grounded && !wallN && !ledge && !st.hold && !st.zipping && !st.dive && AIR.ap < .01 && !sliding && flipT <= 0 && spinT <= 0 && T - perfectT >= ETOILE.d && !(swTr && swTr.k === 'vrille'), grounded, v.y);
  // galop : le corps bascule (avant qui plonge, arrière qui pousse) et rebondit
  const gp = 2 * Math.PI * cPh;
  B.hips.rotation.set(cGal * Math.sin(gp + 1.2) * .16 + (mi && mi.k === 'stretch' ? .42 * me : 0) + cAcc * .07 * (1 - cGal), cBY.hips || 0, 0); // démarrage : il plonge un peu vers l'avant ; arrêt : il se rassoit // s'étire : l'avant descend vers le sol
  // marche, trot : tout le corps travaille. Les hanches et les épaules tournent en sens contraire (le dos serpente),
  // le bassin roule du côté de la patte levée, les omoplates montent sur la patte en appui ; la tête reste dans l'axe
  if (wk > .01) {
    const a = 2 * Math.PI * cPh, wg = sPl < 4.5, A = (wg ? .11 : .07) * wk;
    // l'ondulation part du bassin et remonte le dos avec un temps de retard (le mouvement se propage, il n'est pas d'un bloc)
    B.hips.rotation.y += Math.sin(a) * A; B.spine1.rotation.y -= Math.sin(a - .35) * A * 1.7; B.chest.rotation.y += Math.sin(a - .7) * A * .35;
    B.neck_01.rotation.y += Math.sin(a - 1.05) * A * .45;
    B.hips.rotation.z += Math.cos(a) * A * .85; B.chest.rotation.z -= Math.cos(a + (wg ? 1.57 : Math.PI)) * A * .45; // le bassin roule : il descend du côté de la patte arrière levée
    // onde verticale du dos, deux fois par foulée : le dos se voûte quand les pattes poussent, s'allonge entre deux appuis
    const vw = Math.sin(2 * a + .6) * (wg ? .035 : .055) * wk;
    B.hips.rotation.x += vw * .6; B.spine1.rotation.x -= vw; B.spine_03.rotation.x -= vw * .6; B.chest.rotation.x += Math.sin(2 * a + .1) * (wg ? .02 : .03) * wk;
    // amorti : juste après la pose, le jarret et le poignet plient sous le poids, puis se déplient pour pousser
    for (let i = 0; i < 4; i++) {
      const bt = wg ? .64 : .48, ph = ((cPh + (wg ? WALK : TROT)[i]) % 1 + 1) % 1;
      const load = ph < bt ? Math.pow(Math.sin(Math.PI * Math.min(1, ph / (bt * .7))), 2) : 0;
      const n = ['frontHorselink.L', 'frontHorselink.R', 'rearHorselink.L', 'rearHorselink.R'][i];
      B[n].rotation.x -= load * (i < 2 ? .12 : (wg ? .2 : .26)) * wk;
    }
    for (const [n, i] of [['clavicle.L', 0], ['clavicle.R', 1]]) {
      const ph = ((cPh + (wg ? WALK : TROT)[i]) % 1 + 1) % 1, stanceK = ph < (wg ? .64 : .48) ? Math.sin(Math.PI * ph / (wg ? .64 : .48)) : 0;
      B[n].position.y = cClav0[n] + stanceK * .018 * wk; // l'omoplate pointe quand la patte porte le poids
    }
  } else for (const n in cClav0) B[n].position.y = cClav0[n];
  // virage : il se penche vers l'intérieur (plus fort quand il va vite), le dos se courbe dans le virage, la tête le regarde d'abord
  { const a = Math.atan2(catHead.x, catHead.z), w = cHeadA === null ? 0 : angWrap(a - cHeadA) / Math.max(dt, 1e-4); cHeadA = a; cTurn += (w - cTurn) * Math.min(1, dt * 10); }
  const onG = surf && !onWall, tw = onG ? cTurn : 0, tWant = onG ? catTurnWant : 0;
  cLean = spr('lean', Math.max(-.62, Math.min(.62, Math.atan(tw * sPl * .075) * .85)), dt, 7, .6); // penché comme il faut pour ne pas être déporté (vitesse × rotation / pesanteur), un peu adouci
  cBend = spr('bend', Math.max(-.4, Math.min(.4, tw * .11)), dt, 9, .5);
  cLook += (Math.max(-.6, Math.min(.6, tWant * .45)) - cLook) * Math.min(1, dt * 7);
  chatIn.quaternion.setFromAxisAngle(_cZ, -cLean).multiply(_cqY.setFromAxisAngle(Y, -cYaw)); // penché autour de l'axe du corps (le modèle est remis droit par -cYaw)
  B.hips.rotation.y -= cBend * .5; B.spine1.rotation.y += cBend * .9; B.chest.rotation.y += cBend * .6; B.neck_01.rotation.y += cBend * .5 + cLook * .5;
  chatIn.userData.gy = cGal * (Math.cos(gp * 2 + .6) * .5 + .5) * .22;
  // tête et cou : même regard que le pilote, corrigé de la courbure du dos (la tête reste stable)
  const hx = headG.rotation.x + QPm, hy = headG.rotation.y, hz = headG.rotation.z, back = cpCur.spine1.x + cpCur.spine_03.x + cpCur.chest.x;
  // le modèle a la tête un peu levée au repos : on la ramène vers l'horizon, un peu plus basse en marchant (le chat regarde où il pose les pattes)
  const hDown = .5 + .08 * wk;
  // la tête reste stable dans l'espace : elle compense la bascule du bassin (démarrage, galop) et en partie l'inclinaison du virage
  const pitchB = B.hips.rotation.x, rollB = cLean;
  B.neck1.rotation.set(hx * .35 - back * .5 + hDown * .4 - pitchB * .45, hy * .4 + cLook * .2, hz * .3 + rollB * .3);
  B.head.rotation.set(hx * .65 - back * .5 + hDown * .6 - pitchB * .55, hy * .6 + cLook * .3, hz * .7 + rollB * .35);
  B['ear.L_01'].rotation.x = ears[1].rotation.x * .8; B['ear.R_01'].rotation.x = ears[0].rotation.x * .8;
  // hanches : petit rebond du trot
  chatIn.position.y = chatIn.userData.y0 + (chatIn.userData.gy || 0) * (1 - CLIP.w) - (1 - CLIP.w) * (wk > .01 ? (1 - Math.cos(4 * Math.PI * cPh)) * .5 * (sPl < 4.5 ? .025 : .045) * wk : 0); // léger rebond à chaque pas
  chatIn.updateMatrixWorld(true);
  // --- pattes : un seul système pour toutes les allures. Chaque patte a sa phase dans le cycle et une cible au sol, atteinte par IK.
  // marche et trot : la patte en appui reste plantée là où elle s'est posée (elle ne glisse pas) ;
  // galop : trajectoire dans le repère du corps (appui qui balaie vers l'arrière, retour en l'air, patte tendue loin devant)
  if (cIkW > .01) {
    const fwd = new V3(Math.sin(cYaw), 0, Math.cos(cYaw)).transformDirection(chatIn.matrixWorld); fwd.addScaledVector(N, -fwd.dot(N)).normalize();
    // pivot sur place : il tourne par petits pas (les pattes avant font le tour, l'arrière piétine)
    const twG = onG ? cTurn : 0, pivot = sPl <= .4 && Math.abs(twG) > .4;
    const walkG = sPl < 4.5, moving = sPl > .4 || pivot, beta = walkG ? .64 : .48, stance = walkG ? .44 : .5; /* longueur balayée au sol pendant un appui (u) : au-delà, la patte ne suit plus */
    const fP = pivot ? Math.min(3.6, 1.8 + Math.abs(twG) * .5) : moving ? Math.min(7, Math.max(1.1, sPl * beta / stance)) : 0, fG = Math.min(7.5, Math.max(3, sPl * GAL_DUTY / GAL_SWEEP)); /* cadence du galop : la patte en appui recule aussi vite que le sol défile */
    if (moving && !cWasMoving && cGal < .1) cPh = beta - (walkG ? WALK : TROT)[0] - .02; // premier pas : la patte avant gauche part la première
    cWasMoving = moving;
    const ph0 = cPh; cPh += dt * (fP + (fG - fP) * cGal);
    const offs = walkG ? WALK : TROT, planted = cGal < .6;
    const swingers = () => cFeet.map((F, j) => F.swing > 0 ? j : -1).filter(j => j >= 0);
    for (let i = 0; i < 4; i++) {
      const F = cFeet[i], home = chatIn.localToWorld(_ca.copy(cHome[i])).clone();
      home.addScaledVector(fwd, ikFwd[i] + (i < 2 ? .22 * cBrake : .1 * cIkW * (1 - cGal))) /* l'arrière se pose un peu plus en avant : la patte garde de l'allonge jusqu'à la fin de l'appui */.addScaledVector(N, -(home.clone().sub(P0).dot(N))); // projeté sur le plan d'appui
      if (!F.init || F.at.distanceTo(home) > 3 || !cWasSurf || !planted) { F.at.copy(home); F.swing = 0; F.init = true; }
      if (planted) {
        // départ d'un pas : au passage du temps d'appui dans le cycle ; à l'arrêt (ou en pivotant sur place), quand le pied
        // s'est écarté de sa place : deux pattes en diagonale peuvent se lever ensemble, jamais deux du même côté
        const c0 = ((ph0 + offs[i]) % 1 + 1) % 1, c1 = ((cPh + offs[i]) % 1 + 1) % 1;
        const startPhase = moving && F.swing <= 0 && ((c0 < beta && c1 >= beta) || (c1 < c0 && beta < c1));
        const sw = swingers(), diagOk = sw.every(j => j === 3 - i);
        const startIdle = !moving && F.swing <= 0 && diagOk && sw.length < 2 && F.at.distanceTo(home) > .1;
        if (startPhase || startIdle || (F.swing <= 0 && F.at.distanceTo(home) > 1.1)) {
          F.from.copy(F.at); F.dur = moving ? (1 - beta) / fP : .17; F.swing = F.dur;
        }
        if (F.swing > 0) {
          F.swing = Math.max(0, F.swing - dt); const s = 1 - F.swing / F.dur;
          const lead = F.swing + (moving ? beta / fP * .5 : 0); // là où la patte sera au milieu de l'appui : le corps aura avancé et tourné
          const to = home.clone().sub(P0).applyAxisAngle(N, twG * lead).add(P0).addScaledVector(vPl, lead);
          F.at.lerpVectors(F.from, to, cSmooth(s)).addScaledVector(N, Math.sin(Math.PI * s) * (walkG ? .13 : .2) * (i < 2 ? 1.15 : 1));
          if (F.swing <= 0) F.at.addScaledVector(N, -(F.at.clone().sub(P0).dot(N)));
        }
      }
      let tgt = F.at.clone();
      if (cGal > .01) { // galop
        const ph = ((cPh + GALOP[i]) % 1 + 1) % 1, fr = i < 2, a = fr ? .48 : .38, b = a - GAL_SWEEP;
        let off, lift;
        if (ph < GAL_DUTY) { off = a + (b - a) * ph / GAL_DUTY; lift = 0; }
        else { const s = (ph - GAL_DUTY) / (1 - GAL_DUTY); off = b + (a - b) * cSmooth(s) + Math.sin(Math.PI * s) * (fr ? .16 : .06); lift = Math.pow(Math.sin(Math.PI * s), .8) * (fr ? .3 : .38); }
        const g = home.clone().addScaledVector(fwd, off).addScaledVector(N, lift);
        if (ph < GAL_DUTY) g.sub(P0).applyAxisAngle(N, -twG * (ph - GAL_DUTY / 2) / fG).add(P0); // en virage, la patte posée ne tourne pas avec le corps
        tgt.lerp(g, cGal);
      }
      tgt.addScaledVector(N, cFootH);
      const pole = i < 2 ? fwd.clone().negate().addScaledVector(N, -.3) : fwd.clone().addScaledVector(N, -.3); // coude vers l'arrière, genou vers l'avant
      cIk(B[CF_UPR[i]], B[CF_LWR[i]], B[CF[i]], tgt, pole, cIkW * (1 - ikOff[i]));
      if (ikOff[i] > .5) F.init = false; // il reposera la patte là où elle retombe
    }
  }
  // --- sur une façade : ventre près du mur, tête vers là où il va, griffes posées. Trois manières de bouger, mélangées en douceur :
  // accroché (4 pattes posées), grimpe (diagonales : avant gauche + arrière droite, puis l'inverse), course (galop, dos qui se plie)
  const wN = st.swingRun ? swingWallN : wallN; // (au bout du fil, il court aussi sur la façade)
  const wallOn = (onWall || st.swingRun) && flipT <= 0 && spinT <= 0;
  cWall += ((wallOn ? 1 : 0) - cWall) * Math.min(1, dt * (wallOn ? 12 : 11));
  if (cWall > .01 && wallOn) {
    const run = st.upRun || st.running || st.swingRun, Pw = p.clone().addScaledVector(wN, -1), mv = Math.min(1, spd / 5), kd = Math.min(1, dt * 7);
    cWMove += (mv - cWMove) * kd; cWRun += ((run ? 1 : 0) - cWRun) * kd;
    cWPh = (cWPh + dt * (run ? LW.fRun : Math.min(LW.fClimb, 1 + spd * .12)) * Math.min(1, cWMove * 1.5)) % 1;
    const a = 2 * Math.PI * cWPh, cl = cWMove * (1 - cWRun), rn = cWMove * cWRun, w = cWall;
    chatIn.position.y -= (LW.low + .03 * Math.sin(cBreath * 2.1) * (1 - cWMove) - .1 * rn * Math.max(0, Math.sin(a))) * w;
    B.spine1.rotateY(Math.sin(a) * .16 * cl * w); B.chest.rotateY(-Math.sin(a) * .2 * cl * w); B.hips.rotateY(Math.sin(a) * .1 * cl * w); // grimpe : le corps serpente
    { const fl = Math.sin(a + LW.fph) * .3 * rn * w; B.spine1.rotateX(fl); B.spine_03.rotateX(fl); B.hips.rotateX(-fl * .5); } // course : le dos se ramasse et s'étire
    B.neck_01.rotateX(LW.neck * .5 * w); B.neck1.rotateX(LW.neck * .5 * w); B.head.rotateX(LW.head * w);
    chatIn.updateMatrixWorld(true);
    const F = new V3(Math.sin(cYaw), 0, Math.cos(cYaw)).transformDirection(chatIn.matrixWorld); F.addScaledVector(wN, -F.dot(wN)).normalize();
    const S = new V3().crossVectors(wN, F), mid = B.spine1.getWorldPosition(new V3()).dot(S);
    for (let i = 0; i < 4; i++) {
      const fr = i < 2, J = B[CF_UPR[i]].getWorldPosition(new V3()), side = Math.sign(J.dot(S) - mid) || 1;
      const o = (cWPh + LW.off[0][i] * (1 - cWRun) + LW.off[1][i] * cWRun) % 1, du = .62 - .24 * cWRun; // part du cycle où la patte tient le mur
      const st_ = o < du, s = st_ ? o / du : (o - du) / (1 - du);
      const amp = (fr ? .34 : .3) + (fr ? .12 : .1) * cWRun, rest = fr ? LW.fr : LW.rr;
      const off = rest + (st_ ? amp * (1 - 2 * s) : amp * (2 * cSmooth(s) - 1)) * cWMove + (1 - cWMove) * (i === 0 || i === 3 ? .1 : -.08); // accroché : pattes un peu décalées
      const lift = st_ ? 0 : Math.sin(Math.PI * s) * (.14 + .08 * cWRun) * cWMove; cMurH[i] = lift;
      const tg = J.clone().addScaledVector(wN, -J.clone().sub(Pw).dot(wN) + cFootH + .01 + lift).addScaledVector(F, off).addScaledVector(S, side * (fr ? LW.fs : LW.rs) * (1 - .6 * cWRun));
      // coude : vers l'arrière et un peu dehors ; genou : vers l'avant et dehors ; jamais au travers du mur
      const pole = F.clone().multiplyScalar(fr ? -1 : 1).addScaledVector(S, side * .6).addScaledVector(wN, fr ? .5 : .5);
      cIk(B[CF_UPR[i]], B[CF_LWR[i]], B[CF[i]], tg, pole, w);
      if (fr) cPaw(B[CF[i]], F, wN, lift * 3, w);
      B[CF[i]].getWorldPosition(MUR.pieds[i]);
    }
    for (const n of CP_BONES) (cWQ[n] || (cWQ[n] = new THREE.Quaternion())).copy(B[n].quaternion);
  } else if (!wallOn) {
    cWMove = cWRun = 0;
    if (cWall > .01 && !ledge) { // il quitte le mur : la pose du mur s'efface en douceur
      chatIn.position.y -= LW.low * cWall; for (const n in cWQ) B[n].quaternion.slerp(cWQ[n], cWall); chatIn.updateMatrixWorld(true);
    }
  }
  // --- la laine dans la gueule : le cou et la tête s'orientent pour que le museau pointe vers le fil (il sort de la gueule, il ne traverse plus la tête)
  cBite += ((st.hold && !ledge && flipT <= 0 && spinT <= 0 ? 1 : 0) - cBite) * Math.min(1, dt * (st.hold ? 16 : 7));
  if (st.zipping) cBiteD.copy(AIR.dir).multiplyScalar(1.1).add(AIR.to).normalize();
  else if (st.hold) cBiteD.copy(anchor || zipHit || sling.pt).sub(p).normalize().addScaledVector(face, .9).normalize(); // (entre le fil et l'avant : la nuque reste naturelle)
  if (cBite > .01) {
    chatIn.updateMatrixWorld(true);
    for (const [n, k] of [['neck_01', .3], ['neck1', .55], ['head', 1]]) {
      const b = B[n]; _cv.set(Math.sin(cYaw), 0, Math.cos(cYaw)).applyQuaternion(B.head.getWorldQuaternion(_cq2)); // direction du museau
      _cq.setFromUnitVectors(_cv, cBiteD);
      const an = 2 * Math.acos(Math.min(1, Math.abs(_cq.w))), lim = n === 'head' ? 1.0 : .7, kk2 = an > 1e-3 ? Math.min(k, lim / an) * cBite : 0; // (le cou a ses limites)
      _cq.slerp(_cqI, 1 - kk2); b.getWorldQuaternion(_cq2); _cq2.premultiply(_cq); b.parent.getWorldQuaternion(_cq).invert(); b.quaternion.copy(_cq.multiply(_cq2)); b.updateMatrixWorld(true);
    }
  }
  // --- suspendu à un rebord : pattes avant crochetées sur l'arête, pattes arrière appuyées contre le mur
  // il se hisse : les pattes avant restent sur l'arête et tirent, l'arrière pousse sur le mur puis passe par-dessus
  const ck = ledge && ledge.climb ? ledge.climb.k : 0, sq = (x, a, b) => cSmooth(Math.min(1, Math.max(0, (x - a) / (b - a))));
  const hangOn = ledge && (!ledge.down || ledge.down.k > .6);
  cHang += ((hangOn ? 1 : 0) - cHang) * Math.min(1, dt * 14);
  if (ledge && cHang > .01) {
    const n = ledge.n, b = ledge.b, t = _cHt.crossVectors(Y, n), face = n.x ? (n.x > 0 ? b.max.x : b.min.x) * n.x : (n.z > 0 ? b.max.z : b.min.z) * n.z; // distance du mur le long de n
    { const h = cHang * (1 - sq(ck, 0, .4)); B.head.rotateX(LG.head * h); B.neck1.rotateX(LG.neck * h); } B.head.updateMatrixWorld(true);
    const ph = p.dot(t) * 5; // en longeant le bord, les pattes se déplacent l'une après l'autre
    for (let i = 0; i < 4; i++) {
      const fr = i < 2, J = B[CF_UPR[i]].getWorldPosition(new V3()), side = Math.sign(J.dot(t) - p.dot(t)) || 1, a = ph + (i === 1 || i === 2 ? Math.PI : 0);
      const T_ = new V3().addScaledVector(t, J.dot(t) + side * (fr ? LG.fs : LG.rs) + Math.sin(a) * .1).addScaledVector(n, face + (fr ? -LG.fi : cFootH + .02));
      const top = b.max.y + (b.lip || 0); T_.y = fr ? top + cFootH : Math.min(top - .1, J.y - LG.ry);
      if (ledge.climb) { // il se hisse : chaque patte quitte le bord à son tour, fait un seul pas par-dessus l'arête, et reste posée sur le toit
        const [a0, a1] = LG.pas[i], s = sq(ck, a0, a1), to = ledge.climb.to, h = cHome[i]; // (sa place finale : sous lui, une fois debout)
        const C = _cb.copy(to).addScaledVector(n, -(h.x * Math.sin(cYaw) + h.z * Math.cos(cYaw)) * CHAT_S + (fr ? .09 : .18)).addScaledVector(t, J.dot(t) - to.dot(t) + side * .02); C.y = b.max.y + .065; // (hauteur de l'os quand la patte est posée)
        T_.lerp(C, s); T_.y += Math.sin(Math.PI * s) * (fr ? .1 : .2); cHisH[i] = Math.sin(Math.PI * s) * .2;
        const po = B[CF_LWR[i]].getWorldPosition(new V3()).sub(J).normalize().multiplyScalar(s).addScaledVector(n, (fr ? .12 : -.12) * s).addScaledVector(fr ? new V3(0, -1, 0).addScaledVector(n, .5) : new V3(0, .6, 0).addScaledVector(n, .4), 1 - s);
        cIk(B[CF_UPR[i]], B[CF_LWR[i]], B[CF[i]], T_, po, cHang); if (fr || s > .5) cPaw(B[CF[i]], _ca.copy(n).negate().clone(), Y, fr ? .5 * Math.sin(Math.PI * s) : 0, cHang * (fr ? 1 : s)); continue;
      }
      cIk(B[CF_UPR[i]], B[CF_LWR[i]], B[CF[i]], T_, fr ? new V3(0, -1, 0).addScaledVector(n, .5) : new V3(0, .6, 0).addScaledVector(n, .4).addScaledVector(t, side * .5), cHang);
      if (fr) cPaw(B[CF[i]], _ca.copy(n).negate().clone(), Y, 0, cHang); // à plat sur l'arête
    }
  }
  // --- au sol, les animations de Meshy donnent la démarche ; on y remet les retouches (virage, regard, poids)
  const wClip = surf && !onWall && !(st.sitK > .01) && !mi ? 1 : 0;
  clipApply(dt, sPl, onG ? cTurn : 0, wClip, onG ? P0.y : null);
  if (CLIP.w > .01) {
    const w = CLIP.w;
    B.hips.rotateX(cAcc * .07 * w); B.spine1.rotateY(cBend * .9 * w); B.chest.rotateY(cBend * .6 * w);
    B.neck_01.rotateY((cBend * .5 + cLook * .5) * w); B.head.rotateY(cLook * .3 * w); B.head.rotateZ(cLean * .35 * w);
    chatIn.updateMatrixWorld(true);
  }
  chatRecoit(dt, st, sPl); chatBord(dt, onG, sPl); chatCharge(dt, P0.y, sPl); chatPoids(dt, onG && !mi && !(st.sitK > .01) && !sliding, P0.y, sPl); chatAncre(dt, onG && !groundMover && !mi && !(st.sitK > .01) && !sliding ? 1 : 0, P0.y, sPl);
  if (onG) chatSol(P0.y);
  chatPoignets(onG);
  // le deuxième modèle a la tête levée dans sa pose d'origine (il regarde en l'air) : on la ramène droit devant
  chatFigures(dt); chatMur(); chatMimiques(dt, st); chatVisage(dt, st);
  chatPas(dt, onG && !roule ? P0.y : null, onWall, sPl);
  cWasSurf = surf;
  // --- queue : chaque os vise le segment de la chaîne à ressorts qui lui correspond
  for (let i = 0; i < CHAT_TAIL.length; i++) {
    const b = B[CHAT_TAIL[i]], kq = Math.min(TAIL_N - 1, Math.floor(chatTailF[i] * TAIL_N));
    _cv.copy(tailP[kq + 1]).sub(tailP[kq]); if (_cv.lengthSq() < 1e-8) continue; _cv.normalize(); queueBoule(i, b, _cv); if (grounded) queueSol(i, b, _cv);
    b.parent.getWorldQuaternion(_cq).invert(); _cv.applyQuaternion(_cq);
    b.quaternion.setFromUnitVectors(chatTailRest[i], _cv); b.updateMatrixWorld(true);
  }
}
