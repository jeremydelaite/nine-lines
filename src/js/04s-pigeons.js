// ---------- pigeons en 3D : un modèle posé (marche, picore, regarde) et un modèle en vol (bat des ailes, plane) ----------
// Les volées (flocks, 03b) disent où ils sont. Aucun squelette : la carte graphique plie elle-même tête, pattes et ailes.
// T : taille (unité du modèle posé) ; vol : agrandissement du modèle en vol, pour que les deux corps aient la même taille
// pres : distance du modèle détaillé ; anim : au-delà, les pigeons posés ne bougent plus ; loin : au-delà, on ne les dessine plus
const PIGEON = { T: .37, vol: 1.7, pres: 26, anim: 80, loin: 230, marche: .55, foulee: .26, rayon: .8, ecart: .75 };
function objet3D(nom, nb, plie, encre, { couleur = 0x76767e, poil = '' } = {}) { // plie : code qui déforme « transformed » et « objectNormal » d'après pA et pB (réglages de chaque exemplaire)
  const D = OBJET_3D[nom], Z = degonfle(Uint8Array.from(atob(D.z), c => c.charCodeAt(0)), D.brut), lots = []; let k = 0;
  const col = (m, c) => { const o = new Int32Array(m * c), n = m * c; for (let j = 0, i = 0; j < c; j++) for (let r = 0, a = 0; r < m; r++, i++) { const z = Z[k + i] | Z[k + n + i] << 8; o[r * c + j] = a += z & 1 ? -(z + 1) / 2 : z / 2; } k += 2 * n; return o; };
  const code = (m, cle, fin = '') => { m.onBeforeCompile = s => { // (nn : la normale pliée, q : le point plié ; seul le toon calcule une normale avant le point)
    const pli = `\n vec3 q = position; ${plie}`, toon = cle === 'toon';
    s.vertexShader = 'attribute vec4 pA, pB;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>${toon ? '' : pli}\n transformed = q;${fin}`);
    if (toon && poil) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', poil); // (poil : quelle partie du modèle prend la couleur de l'exemplaire)
    if (toon) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${pli}\n objectNormal = nn;`);
  }; m.customProgramCacheKey = () => nom + cle; return m; };
  for (const cle of ['pres', 'loin']) {
    const n = D[cle].n, g = new THREE.BufferGeometry(), f = (c, d) => new THREE.BufferAttribute(Float32Array.from(col(n, c), x => x / d), c);
    g.setAttribute('position', f(3, 8000)); g.setAttribute('normal', f(3, 127)); g.setAttribute('uv', f(2, 4096)); g.setIndex(new THREE.BufferAttribute(Uint16Array.from(col(D[cle].f, 1)), 1));
    const L = { n: 0 }; for (const a of ['pA', 'pB']) { L[a] = new THREE.InstancedBufferAttribute(new Float32Array(nb * 4), 4); L[a].setUsage(THREE.DynamicDrawUsage); g.setAttribute(a, L[a]); }
    const tex = new THREE.Texture(), im = new Image(); tex.anisotropy = 4; im.onload = () => { tex.image = im; tex.needsUpdate = true; }; im.src = D[cle].tex;
    L.m = new THREE.InstancedMesh(g, code(new THREE.MeshToonMaterial({ map: tex, gradientMap: grad, color: couleur }), 'toon'), nb); L.m.setColorAt(0, new THREE.Color(1, 1, 1));
    L.o = new THREE.InstancedMesh(g, code(new THREE.MeshBasicMaterial({ color: 0x140a26, side: THREE.BackSide }), 'encre', `\n { vec4 mo = modelViewMatrix * instanceMatrix * vec4(transformed, 1.); transformed += nn * clamp(-mo.z * .0018, .008, .035) / ${encre.toFixed(4)}; }`), nb); L.o.instanceMatrix = L.m.instanceMatrix;
    L.m.customDepthMaterial = code(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'ombre');
    for (const m of [L.m, L.o]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
    lots.push(L);
  }
  return {
    lots, debut() { for (const L of lots) L.n = 0; },
    place(mat, pres, A, Bp, c) { const L = lots[pres ? 0 : 1], i = L.n++; L.m.setMatrixAt(i, mat); L.m.setColorAt(i, c); L.pA.setXYZW(i, A[0], A[1], A[2], A[3]); L.pB.setXYZW(i, Bp[0], Bp[1], Bp[2], Bp[3]); },
    fin() { for (const L of lots) { L.m.count = L.o.count = L.n; L.m.visible = L.o.visible = L.n > 0; if (L.n || L.av) for (const a of [L.m.instanceMatrix, L.m.instanceColor, L.pA, L.pB]) a.needsUpdate = true; L.av = L.n; } },
  };
}
// posé : pA = corps penché, tête penchée, tête tournée, tête avancée ; pB = pattes (balancement et levée, gauche puis droite)
const PLIE_POSE = `
 float yq = q.y, jb = (1. - smoothstep(.17, .27, yq)) * step(-.32, q.z), te = smoothstep(1.12, 1.45, yq); vec3 nn = normal;
 if (te > 0.) { vec3 c = vec3(0., 1.22, .15); q -= c; float a = pA.z * te, u = cos(a), w = sin(a); q.xz = mat2(u, -w, w, u) * q.xz; nn.xz = mat2(u, -w, w, u) * nn.xz;
  a = pA.y * te; u = cos(a); w = sin(a); q.yz = mat2(u, w, -w, u) * q.yz; nn.yz = mat2(u, w, -w, u) * nn.yz; q += c; q.z += pA.w * te; }
 { vec3 c = vec3(0., .34, 0.); float a = pA.x * (1. - jb), u = cos(a), w = sin(a); q -= c; q.yz = mat2(u, w, -w, u) * q.yz; nn.yz = mat2(u, w, -w, u) * nn.yz; q += c; }
 { vec2 j = position.x > 0. ? pB.xy : pB.zw; q.yz += vec2(j.y, j.x) * (1. - smoothstep(.02, .3, yq)) * step(-.32, position.z); }`;
// en vol : pA = angle des ailes à l'épaule, courbure vers le bout, tête, queue
const PLIE_VOL = `
 vec3 nn = normal; float sx = sign(q.x), s = max(abs(q.x) - .17, 0.) * smoothstep(-.2, -.06, q.z);
 if (s > 0.) { float a = pA.x * smoothstep(0., .1, s), k = pA.y + .0001 + step(0., pA.y) * .001, b = a + k * s, h = q.y - .02;
  vec2 c = vec2(sin(b) - sin(a), cos(a) - cos(b)) / k; float x0 = abs(q.x) - s; q.x = sx * (x0 + c.x - sin(b) * h); q.y = .02 + c.y + cos(b) * h;
  float nx = nn.x * sx; nn.xy = vec2(sx * (cos(b) * nx - sin(b) * nn.y), sin(b) * nx + cos(b) * nn.y); }
 { float t = smoothstep(.16, .3, q.z) * (1. - smoothstep(.17, .24, abs(position.x))), u = cos(pA.z * t), w = sin(pA.z * t); q.z -= .16; q.yz = mat2(u, w, -w, u) * q.yz; q.z += .16; nn.yz = mat2(u, w, -w, u) * nn.yz; }`;
const NB = flocks.reduce((n, fl) => n + fl.home.length, 0), PIG_POSE = objet3D('pigeonPose', NB, PLIE_POSE, PIGEON.T), PIG_VOL = objet3D('pigeonVol', NB, PLIE_VOL, PIGEON.T * PIGEON.vol);
// plumages : surtout gris, quelques-uns foncés, bruns ou presque blancs
const PLUMAGES = [[1, 1, 1], [1, 1, 1], [.92, .94, 1], [.6, .6, .68], [1.05, .82, .66], [1.5, 1.46, 1.4]].map(c => new THREE.Color(...c));
flocks.forEach((fl, f) => { fl.o = fl.home.map((h, j) => ({ x: 0, z: 0, yaw: fl.ph[j], act: 'repos', t: 0, d: 1 + (j * 1.7 + f) % 3, pas: 0, tete: 0, vise: 0, pic: 0, ph: j * 1.7, amp: 1, c: PLUMAGES[(f + j * 5 + (j > 3 ? 1 : 0)) % PLUMAGES.length] })); });
const PIG = { A: [0, 0, 0, 0], B: [0, 0, 0, 0], m: new THREE.Matrix4(), s: new V3(), q: new THREE.Quaternion(), p: new V3(), e: new THREE.Euler(0, 0, 0, 'YXZ') };
const angleVers = (a, b) => { const d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
// un pigeon posé : il attend, marche un peu autour de sa place, picore ; quand le chat approche, il se fige et le regarde
function pigeonPose(o, h, dt, alerte) {
  const { A, B } = PIG; o.t += dt;
  if (o.t > o.d) {
    const r = Math.random(); o.t = 0;
    if (r < .4) { const a = Math.random() * 6.283, l = Math.sqrt(Math.random()) * PIGEON.rayon; o.act = 'marche'; o.d = 4; o.tx = Math.cos(a) * l; o.tz = Math.sin(a) * l; }
    else if (r < .75) { o.act = 'picore'; o.d = .5 * (1 + Math.floor(Math.random() * 4)); } else { o.act = 'repos'; o.d = .8 + Math.random() * 2; }
  }
  if (alerte && o.act !== 'repos') { o.act = 'repos'; o.t = 0; o.d = 1.5; }
  let go = 0;
  if (o.act === 'marche') {
    const dx = o.tx - o.x, dz = o.tz - o.z, l = Math.hypot(dx, dz);
    if (l < .06) o.t = o.d; else { const e = angleVers(o.yaw, Math.atan2(dx, dz)); o.yaw += Math.max(-5 * dt, Math.min(5 * dt, e)); if (Math.abs(e) < .5) { go = 1; const v1 = Math.min(l, PIGEON.marche * dt); o.x += Math.sin(o.yaw) * v1; o.z += Math.cos(o.yaw) * v1; } }
  }
  o.go = (o.go || 0) + (go - (o.go || 0)) * Math.min(1, dt * 12); o.pas = (o.pas + go * PIGEON.marche * dt / PIGEON.foulee) % 1;
  const pi = o.act === 'picore' ? Math.pow(Math.max(0, Math.sin(o.t / .5 * Math.PI)), .7) : 0; o.pic += (pi - o.pic) * Math.min(1, dt * 22);
  // la tête tourne par petits coups secs ; en alerte, elle suit le chat
  if (alerte) o.vise = Math.max(-1.7, Math.min(1.7, angleVers(o.yaw, Math.atan2(p.x - h.x - o.x, p.z - h.z - o.z)))); else if (o.act !== 'repos') o.vise = 0; else if (Math.random() < dt * 1.1) o.vise = (Math.random() - .5) * 2.4;
  o.tete += (o.vise - o.tete) * Math.min(1, dt * 16);
  A[0] = .6 * o.pic; A[1] = .95 * o.pic; A[2] = o.tete * (1 - o.pic);
  const k = (o.pas * 2) % 1; A[3] = o.go * .13 * (k < .3 ? k / .3 - .5 : .5 - (k - .3) / .7); // la tête part en avant d'un coup, puis attend le corps
  const am = PIGEON.foulee / PIGEON.T / 4;
  for (let i = 0; i < 2; i++) { const u = (o.pas + i * .5) % 1; B[i * 2] = o.go * am * (u < .5 ? 1 - 4 * u : -1 + 4 * (u - .5)); B[i * 2 + 1] = u < .5 ? 0 : o.go * .1 * Math.sin((u - .5) * 6.283); }
}
// chacun garde sa place : deux pigeons trop proches s'écartent
function pigeonsEcartes(fl, k) {
  for (let i = 0; i < fl.o.length; i++) for (let j = 0; j < i; j++) {
    const a = fl.o[i], b = fl.o[j], dx = fl.home[i].x + a.x - fl.home[j].x - b.x || .01, dz = fl.home[i].z + a.z - fl.home[j].z - b.z, l = Math.hypot(dx, dz);
    if (l < PIGEON.ecart) { const m = (PIGEON.ecart - l) / l * k; a.x += dx * m; a.z += dz * m; b.x -= dx * m; b.z -= dz * m; }
  }
  // sans quitter le bord du trottoir (ou du toit) : on ne s'éloigne pas trop de sa place, du côté où elle compte
  for (let i = 0; i < fl.o.length; i++) { const o = fl.o[i], l = Math.hypot(o.x, o.z); if (l > 1) { o.x /= l; o.z /= l; } }
}
for (const fl of flocks) for (let i = 0; i < 40; i++) pigeonsEcartes(fl, .5);
// retour : la volée arrive en planant dans l'axe de la rue, freine en battant des ailes et se pose, un pigeon après l'autre
// attente : temps avant le retour dans un coin à pigeons ; ailleurs, ils ne reviennent que lorsque le chat est loin
const RETOUR = { attente: 14, loin: 45, vide: 34, duree: 3, dist: 26, haut: 17 };
function pigeonsArrivee(fl) { // d'où ils viennent : la direction la plus dégagée
  const h = fl.home[0], murs = nearB(h, 45); let mieux = 99;
  for (let i = 0; i < 8; i++) {
    const a = (i + fl.home.length) % 8 * Math.PI / 4, x = Math.cos(a), z = Math.sin(a); let n = 0;
    for (let k = .1; k <= 1; k += .1) if (insideAny(PIG.p.set(h.x + x * RETOUR.dist * k, h.y + RETOUR.haut * k * k + 1.8, h.z + z * RETOUR.dist * k), murs, 1.5)) n++;
    if (n < mieux) { mieux = n; fl.ax = x; fl.az = z; }
  }
  return mieux === 0;
}
function updateBirds(dt) {
  const { A, B } = PIG; PIG_POSE.debut(); PIG_VOL.debut();
  for (const fl of flocks) {
    const c = fl.home[0], d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z), peur = c.y < 1 ? 14 : 20;
    fl.t += dt;
    if ((fl.st === 'perch' || fl.st === 'retour' && fl.t > .6) && d < peur && mode === 'play') {
      const pose = fl.st === 'perch';
      fl.st = 'fly'; fl.t = 0;
      play('envol', Math.max(.15, .8 * (1 - d / 30)), vary(.08));
      fl.pos.forEach((bp, j) => { const o = fl.o[j]; if (pose || o.sol) { bp.copy(fl.home[j]); bp.x += o.x; bp.z += o.z; bp.y += .1; o.ph = Math.PI * .5; } o.amp = 1; o.sol = false; });
      fl.vel.forEach((v0, j) => { v0.set(fl.pos[j].x - p.x, 0, fl.pos[j].z - p.z).normalize().multiplyScalar(vrnd(6, 10)); v0.y = vrnd(5, 9); });
    } else if (fl.st === 'fly' && fl.t > 9) { fl.st = 'gone'; fl.t = 0; }
    else if (fl.st === 'gone' && fl.chaud && fl.t > RETOUR.attente && d > RETOUR.vide && d < 160 && pigeonsArrivee(fl)) { fl.st = 'retour'; fl.t = 0; fl.o.forEach((o, j) => { o.x = o.z = 0; o.sol = false; o.act = 'repos'; o.t = 0; o.amp = 0; o.yaw = Math.atan2(-fl.ax, -fl.az); fl.pos[j].set(0, -99, 0); }); }
    else if (fl.st === 'retour' && fl.o.every(o => o.sol)) { fl.st = 'perch'; fl.t = 0; }
    else if (fl.st === 'gone' && fl.t > (fl.chaud ? 20 : RETOUR.loin) && d > (fl.chaud ? 160 : 90)) { fl.st = 'perch'; fl.home.forEach((h, j) => { fl.pos[j].copy(h); fl.o[j].x = fl.o[j].z = 0; }); for (let i = 0; i < 40; i++) pigeonsEcartes(fl, .5); }
    if (fl.st === 'gone') continue;
    if (fl.st === 'perch' && d < PIGEON.anim) pigeonsEcartes(fl, Math.min(.5, dt * 4));
    const murs = fl.st === 'fly' ? nearB(fl.home[0], 130) : null;
    fl.pos.forEach((bp, j) => {
      const o = fl.o[j];
      if (fl.st === 'retour' && !o.sol) {
        const h = fl.home[j], k = 1 - (fl.t - j * .28) / RETOUR.duree; if (k > 1) return; if (k <= 0) { o.sol = true; o.act = 'repos'; o.t = 0; o.d = .6 + j * .2; }
        const u = Math.max(0, k), e = Math.pow(u, 1.5), fr = 1 - Math.min(1, u / .45); // fr : freinage, corps redressé et grands battements
        bp.set(h.x + fl.ax * RETOUR.dist * e, h.y + RETOUR.haut * u * u * (.75 + .25 * u) + .05, h.z + fl.az * RETOUR.dist * e);
        const da = Math.hypot(bp.x - camera.position.x, bp.y - camera.position.y, bp.z - camera.position.z); if (da > PIGEON.loin) return;
        o.amp += (Math.max(fr, Math.sin(T * 1.7 + j * 2) > .3 ? .8 : 0) - o.amp) * Math.min(1, dt * 7); o.ph += dt * 27 * (.55 + .45 * o.amp);
        const s = Math.sin(o.ph), ta = .3 - 1 * fr; A[0] = .16 + (.85 * s - .02) * o.amp; A[1] = -.9 * Math.cos(o.ph) * o.amp; A[2] = -ta * .7; A[3] = 0;
        PIG.q.setFromEuler(PIG.e.set(ta, o.yaw, Math.sin(T * 1.3 + j) * .15 * (1 - fr))); PIG.p.copy(bp);
        PIG_VOL.place(PIG.m.compose(PIG.p, PIG.q, PIG.s.setScalar(PIGEON.T * PIGEON.vol)), da < PIGEON.pres, A, B, o.c); return;
      }
      if (fl.st === 'fly') {
        const v0 = fl.vel[j], vir = Math.sin(T * 2 + j); v0.y += dt * 1.5; v0.x += vir * dt * 3;
        // une façade devant lui : il la longe en montant, au lieu de passer au travers
        PIG.p.set(bp.x + Math.sign(v0.x) * .9 + v0.x * dt, bp.y, bp.z); if (insideAny(PIG.p, murs, 0)) { v0.z += (Math.sign(v0.z) || 1) * Math.abs(v0.x) * .6; v0.x *= -.15; v0.y += 1; }
        PIG.p.set(bp.x, bp.y, bp.z + Math.sign(v0.z) * .9 + v0.z * dt); if (insideAny(PIG.p, murs, 0)) { v0.x += (Math.sign(v0.x) || 1) * Math.abs(v0.z) * .6; v0.z *= -.15; v0.y += 1; }
        PIG.p.copy(bp).addScaledVector(v0, dt); if (insideAny(PIG.p, murs, .1)) { bp.y += Math.max(4, v0.y) * dt; } else bp.copy(PIG.p); // (dans un angle : il monte tout droit)
        // il bat fort au départ, puis alterne battements et petits planés
        const bat = fl.t < 1.6 ? 1 : Math.min(1, Math.max(0, .5 + 1.6 * Math.sin(T * 1.6 + j * 2.1))); o.amp += (bat - o.amp) * Math.min(1, dt * 6); o.ph += dt * (fl.t < 1 ? 34 : 24) * (.55 + .45 * o.amp);
        const s = Math.sin(o.ph), cs = Math.cos(o.ph), vh = Math.hypot(v0.x, v0.z); o.yaw += angleVers(o.yaw, Math.atan2(v0.x, v0.z)) * Math.min(1, dt * 14);
        const da = Math.hypot(bp.x - camera.position.x, bp.y - camera.position.y, bp.z - camera.position.z); if (da > PIGEON.loin) return;
        const ta = -.55 * Math.atan2(v0.y, vh); A[0] = .1 + (.85 * s - .02) * o.amp; A[1] = -.9 * cs * o.amp; A[2] = -ta * .7; A[3] = 0;
        PIG.q.setFromEuler(PIG.e.set(ta, o.yaw, -vir * .25)); PIG.p.copy(bp); PIG.p.y -= .05 * s * o.amp;
        PIG_VOL.place(PIG.m.compose(PIG.p, PIG.q, PIG.s.setScalar(PIGEON.T * PIGEON.vol)), da < PIGEON.pres, A, B, o.c);
      } else {
        const h = fl.home[j], da = Math.hypot(h.x - camera.position.x, h.y - camera.position.y, h.z - camera.position.z); if (da > PIGEON.loin) return;
        if (da < PIGEON.anim) pigeonPose(o, h, dt, mode === 'play' && d < peur + 9); else A.fill(0), B.fill(0);
        PIG.q.setFromAxisAngle(Y, o.yaw); PIG.p.set(h.x + o.x, h.y - .3, h.z + o.z);
        PIG_POSE.place(PIG.m.compose(PIG.p, PIG.q, PIG.s.setScalar(PIGEON.T)), da < PIGEON.pres, A, B, o.c);
      }
    });
  }
  PIG_POSE.fin(); PIG_VOL.fin();
}
// chants d'oiseaux : on ne les entend que dans le parc, à ses abords, ou près de pigeons (1 tout près, 0 trop loin)
const CHANTS = { parc: 55, pres: 14, loin: 42 };
let chantsV = 0, chantsT = 0;
function oiseauxProches() {
  if (performance.now() < chantsT) return chantsV; chantsT = performance.now() + 250;
  const dp = Math.hypot(Math.max(PARK.x0 - p.x, 0, p.x - PARK.x1), Math.max(PARK.z0 - p.z, 0, p.z - PARK.z1)); let k = 1 - dp / CHANTS.parc;
  for (const fl of flocks) if (fl.st !== 'gone') { const h = fl.home[0]; k = Math.max(k, 1 - (Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z) - CHANTS.pres) / (CHANTS.loin - CHANTS.pres)); }
  return chantsV = Math.max(0, Math.min(1, k));
}
