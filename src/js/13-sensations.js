// ---------- sensations : champ de vision, secousses, ralenti, particules, laine vivante ----------
// (« mouvements réduits » du système : secousses plus douces et particules allégées)

// --- caméra : à-coups de champ de vision et secousses ---
let shakeA = 0, fovKick = 0;
function shake(a) { shakeA = Math.max(shakeA, Math.min(1, a) * (RM ? .45 : 1)); }
function kickFov(a) { fovKick = Math.max(fovKick, a); }
// appelé par updateCamera une fois la caméra placée
function camFeel(dt) {
  if (shakeA > .001) {
    const k = shakeA * shakeA * .45, t = T * 38;
    camera.position.x += Math.sin(t * 1.3) * k; camera.position.y += Math.sin(t * 1.7 + 1) * k; camera.position.z += Math.sin(t * 1.1 + 2) * k;
    camera.rotation.z += Math.sin(t * .9) * k * .05;
    shakeA *= Math.exp(-dt * 7);
  }
  fovKick *= Math.exp(-dt * 3);
}

// --- ralenti : au milieu d'une vrille ou d'un salto, le temps ralentit une fraction de seconde ---
const SLOW_D = .32;
let slowT = 0;
function slowMo() { slowT = SLOW_D; }
function timeScale(raw) {
  if (slowT <= 0 || mode !== 'play') return 1;
  const k = 1 - slowT / SLOW_D; slowT -= raw;
  return 1 - .55 * Math.sin(Math.PI * k); // descend jusqu'à 45 % puis revient en douceur
}
let prevSpinT = 0, prevFlipT = 0;
function figureApex() {
  // (plus de ralenti pendant la vrille : c'est un dash, il doit rester fulgurant)
  if (prevFlipT > .3 && flipT <= .3 && flipT > 0) slowMo();
  prevSpinT = spinT; prevFlipT = flipT;
}

// --- particules : nuages de points dessinés comme des pastilles de BD ---
function makeParts(n, color, opt = {}) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n), tint = new Float32Array(n * 3).fill(1);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, scale: { value: 400 }, ink: { value: opt.ink ? 1 : 0 } },
    vertexShader: `attribute float size, alpha; attribute vec3 tint; varying float vA, vR; varying vec3 vT; uniform float scale;
      void main(){ vA = alpha; vR = position.x * 1.3 + position.y * 2.1 + position.z * 1.7; vT = tint; vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_PointSize = size * scale * projectionMatrix[1][1] / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: opt.feuille ? `uniform vec3 color; varying float vA, vR; varying vec3 vT; // feuille : une amande qui tourne sur elle-même en se déplaçant
      void main(){ if (vA <= 0.) discard; vec2 q = gl_PointCoord - .5; q = mat2(cos(vR), -sin(vR), sin(vR), cos(vR)) * q;
        float w = (.25 - q.x * q.x) * (.55 + .45 * abs(cos(vR * .7))), r = abs(q.y) / max(w, .001); if (r > 1.) discard;
        gl_FragColor = vec4(mix(vT * color, vec3(.08, .04, .15), smoothstep(.62, .78, r)), vA); }` : `uniform vec3 color; uniform float ink; varying float vA; varying vec3 vT;
      void main(){ float r = length(gl_PointCoord - .5); if (r > .5 || vA <= 0.) discard;
        vec3 c = mix(color * vT, vec3(.08, .04, .15), smoothstep(.34, .42, r) * ink);
        gl_FragColor = vec4(c, vA * (ink > .5 ? 1. : 1. - smoothstep(.2, .5, r))); }`,
    transparent: true, depthWrite: false, blending: opt.add ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 2; scene.add(pts);
  const vel = new Float32Array(n * 3), life = new Float32Array(n), life0 = new Float32Array(n), size0 = new Float32Array(n);
  let next = 0, live = 0;
  return {
    mat,
    emit(x, y, z, vx, vy, vz, l, s, col) {
      const i = next; next = (next + 1) % n;
      if (col) { tint[i * 3] = col.r; tint[i * 3 + 1] = col.g; tint[i * 3 + 2] = col.b; } else tint[i * 3] = tint[i * 3 + 1] = tint[i * 3 + 2] = 1;
      g.attributes.tint.needsUpdate = true;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
      life[i] = life0[i] = l; size0[i] = s; live = n;
    },
    update(dt, grav, drag, grow) {
      if (!live) return;
      let any = 0; const dr = Math.exp(-drag * dt);
      for (let i = 0; i < n; i++) {
        if (life[i] <= 0) { if (alpha[i]) alpha[i] = 0; continue; }
        any = 1; life[i] -= dt; const k = Math.max(0, life[i] / life0[i]);
        vel[i * 3 + 1] -= grav * dt; vel[i * 3] *= dr; vel[i * 3 + 1] *= dr; vel[i * 3 + 2] *= dr;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        size[i] = size0[i] * (grow ? 1 + (1 - k) * grow : k * .7 + .3); alpha[i] = Math.min(1, k * 2.2);
      }
      if (!any) live = 0;
      g.attributes.position.needsUpdate = g.attributes.size.needsUpdate = g.attributes.alpha.needsUpdate = true;
    },
  };
}
const dust = makeParts(160, 0xc9b8e8, { ink: true });   // poussière : réception, glissade, course sur mur
const sparks = makeParts(140, 0xffc23d, { add: true });  // étincelles sous les pieds en glissade
const air = makeParts(90, 0xdff8ff, { add: true });      // filets d'air qui défilent à grande vitesse
const webBits = makeParts(40, 0xffffff, { ink: true });  // éclaboussure de laine à l'impact
const PF = RM ? .4 : 1; // densité des particules
const frnd = (a, b) => a + Math.random() * (b - a);

// réception : un anneau de poussière, plus gros et une secousse si la chute est forte
// gros choc (mur pris de plein fouet, chute de très haut) : voile rouge, secousse forte, champ de vision qui se resserre
let hurtV = 0;
function impactFx(k) {
  k = Math.min(1, Math.max(.3, k)); hurtV = Math.max(hurtV, k);
  shake(Math.min(1, .5 + k * .6)); kickFov(-.6 * k);
  for (let i = 0; i < 14 * PF; i++) sparks.emit(p.x, p.y, p.z, frnd(-8, 8), frnd(-2, 8), frnd(-8, 8), frnd(.25, .5), frnd(.3, .6));
}
const _pat = new V3(), pattePos = i => chatOn ? chatBones[CF[i]].getWorldPosition(_pat) : _pat.copy(p); // où est la patte i (avant gauche, avant droite, arrière gauche, arrière droite)
function landFx(vy, hard) {
  // la poussière part de sous chaque patte, vers l'extérieur ; plus il tombe de haut, plus il y en a
  const f = Math.min(1, Math.max(0, (vy - 12) / 38)), n = Math.round((3 + 4 * f) * (PF < 1 ? .5 : 1)), fy = p.y - R + .08;
  for (let i = 0; i < 4; i++) {
    const P = pattePos(i), dx = P.x - p.x, dz = P.z - p.z, a0 = Math.atan2(dz, dx);
    for (let j = 0; j < n; j++) { const a = a0 + frnd(-.75, .75), s = frnd(2.5, 5 + 8 * f);
      dust.emit(P.x, fy, P.z, Math.cos(a) * s + v.x * .25, frnd(.3, 1.2 + 1.6 * f), Math.sin(a) * s + v.z * .25, frnd(.3, .45 + .4 * f), frnd(.07 + .06 * f, .15 + .2 * f)); }
  }
  if (hard) { shake(Math.min(1, (vy - 20) / 40)); kickFov(-.4); }
}
// saut de mur : la poussière part de la façade, là où les pattes ont poussé
function murPousse(n) {
  const S = new V3().crossVectors(Y, n);
  for (let i = 0; i < 10 * PF; i++) { const a = frnd(0, 6.28), s = frnd(3, 8), c = Math.cos(a), u = Math.sin(a); dust.emit(p.x - n.x * .85 + S.x * c * .3, p.y - .4 + u * .3, p.z - n.z * .85 + S.z * c * .3, S.x * c * s + n.x * 2, u * s, S.z * c * s + n.z * 2, frnd(.2, .35), frnd(.12, .24)); }
  shake(.14);
}
function slideStartFx() {
  for (let i = 0; i < 10 * PF; i++) dust.emit(p.x + frnd(-.4, .4), p.y - R + .2, p.z + frnd(-.4, .4), -v.x * .15 + frnd(-3, 3), frnd(.5, 2), -v.z * .15 + frnd(-3, 3), frnd(.35, .6), frnd(.35, .65));
}

// à chaque image : émissions continues (glissade, course sur mur, vitesse)
let freinOn = false, freinAcc = 0, sparkAcc = 0, airAcc = 0, wallAcc = 0;
const airDir = new V3(), airU = new V3(), airW = new V3(), AXX = new V3(1, 0, 0);
function emitFx(dt) {
  const hs = Math.hypot(v.x, v.z), s = v.length();
  if (mode === 'play' && grounded && sliding && hs > 10) {
    sparkAcc += dt * Math.min(70, hs * 1.4) * PF;
    const bx = -v.x / hs, bz = -v.z / hs;
    for (; sparkAcc > 1; sparkAcc--) {
      const side = Math.random() < .5 ? -1 : 1;
      sparks.emit(p.x + bx * .3 - bz * .2 * side, p.y - R + .1, p.z + bz * .3 + bx * .2 * side,
        v.x * .35 + bx * frnd(3, 9) - bz * frnd(-4, 4), frnd(2, 7), v.z * .35 + bz * frnd(3, 9) + bx * frnd(-4, 4), frnd(.2, .45), frnd(.22, .38));
    }
    if (Math.random() < dt * 14 * PF) dust.emit(p.x + bx * .6, p.y - R + .2, p.z + bz * .6, v.x * .3, frnd(.5, 1.5), v.z * .3, frnd(.3, .5), frnd(.28, .5));
  }
  if (mode === 'play' && grounded && FR.on && !sliding && hs > 2.5 && FR.a > .3) { // il freine : ses pattes raclent le sol, surtout celles de devant ; une bouffée au premier coup de frein
    if (!freinOn) freinAcc += 6 * FR.a * PF;
    freinOn = true; freinAcc += dt * 46 * FR.a * Math.min(1, hs / 10) * PF;
    for (; freinAcc > 1; freinAcc--) { const P = pattePos(Math.random() < .7 ? (Math.random() < .5 ? 0 : 1) : (Math.random() < .5 ? 2 : 3)), k = frnd(.3, .6);
      dust.emit(P.x, p.y - R + .06, P.z, v.x * k + frnd(-1.2, 1.2), frnd(.4, 1.6), v.z * k + frnd(-1.2, 1.2), frnd(.28, .5), frnd(.08, .13 + .1 * FR.a)); }
  } else if (!FR.on) { freinOn = false; freinAcc = 0; }
  if (mode === 'play' && wallN && !grounded && (wallRun || wallUpRun || anchor)) {
    wallAcc += dt * 18 * PF;
    for (; wallAcc > 1; wallAcc--) dust.emit(p.x - wallN.x * .8, p.y - .6, p.z - wallN.z * .8, wallN.x * frnd(1, 3) + frnd(-1, 1), frnd(-1, 1), wallN.z * frnd(1, 3) + frnd(-1, 1), frnd(.25, .45), frnd(.4, .8));
  }
  if (mode === 'play' && s > 38) {
    // des filets immobiles dans l'air, semés autour et devant le héros : ils défilent et donnent la vitesse
    airAcc += dt * Math.min(80, (s - 38) * 1.6) * PF;
    airDir.copy(v).multiplyScalar(1 / s);
    airU.crossVectors(airDir, Math.abs(airDir.y) < .9 ? Y : AXX).normalize(); airW.crossVectors(airDir, airU); // deux axes perpendiculaires au vol
    for (; airAcc > 1; airAcc--) {
      const a = frnd(0, Math.PI * 2), r = frnd(1.6, 4.5), ahead = frnd(4, 14), c = Math.cos(a) * r, sn = Math.sin(a) * r;
      air.emit(p.x + airDir.x * ahead + airU.x * c + airW.x * sn, p.y + 1 + airDir.y * ahead + airU.y * c + airW.y * sn,
        p.z + airDir.z * ahead + airU.z * c + airW.z * sn, 0, 0, 0, frnd(.25, .45), frnd(.12, .22));
    }
  }
}

// --- laine : elle part de la main en une fraction de seconde, ondule puis se tend ; une étoile de laine marque l'impact ---
let webAge = 9, webSplatDone = true, snapT = 0; // snapT : le fil revient en claquant vers la pelote après le lâcher
const WEB_SEG = 24;
function waveGeo(r) {
  const g = new THREE.CylinderGeometry(r, r, 1, 6, WEB_SEG, true);
  g.userData.base = g.attributes.position.array.slice();
  return g;
}
webCore.geometry.dispose(); webInk.geometry.dispose();
webCore.geometry = waveGeo(.045); webInk.geometry = waveGeo(.064); // brin de laine, bien visible, cerclé d'encre
// --- la laine : un brin torsadé d'une couleur tirée au hasard à chaque lancer, une pelote au bout ---
const YARN_C = ['#ff4f8b', '#ffd23f', '#5ff6ff', '#9be564', '#ff8a3d', '#b48cff', '#ff5a5a', '#4fa8ff', '#ffffff'].map(c => new THREE.Color(c));
let yarnI = 0;
const yarnTex = (() => { // torsade : bandes en diagonale (le cylindre les enroule en hélice)
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#a8a2b8'; g.lineWidth = 9;
  for (let k = -64; k < 128; k += 21) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; for (let k = -64; k < 128; k += 21) { g.beginPath(); g.moveTo(k + 8, 0); g.lineTo(k + 72, 64); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
webCore.material.map = yarnTex; webCore.material.side = THREE.DoubleSide; webCore.material.needsUpdate = true;
// (la corde déformée a ses faces retournées : le contour d’encre se dessine donc côté « avant »)
webInk.material.color.setHex(0x140a26); webInk.material.side = THREE.FrontSide; webInk.material.needsUpdate = true;
// pelote : boule de laine enroulée (bandes croisées + deux tours de fil), lancée depuis la patte puis collée au point d'accroche
const yarnBallTex = yarnTex.clone(); yarnBallTex.needsUpdate = true; yarnBallTex.repeat.set(3, 2);
const yarnBallM = new THREE.MeshToonMaterial({ color: 0xffffff, map: yarnBallTex, gradientMap: grad });
const yarnBall = new THREE.Group();
const ybCore = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), yarnBallM); yarnBall.add(ybCore);
yarnBall.add(new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), inkMat)).scale.setScalar(1.12);
for (const [rx, rz] of [[.4, .3], [-.5, 1.1], [1.3, -.4]]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.43, .045, 5, 20), yarnBallM); w.rotation.set(rx, 0, rz); yarnBall.add(w); }
yarnBall.visible = false; scene.add(yarnBall);
let yarnBallK = 0;
const starShape = (ro, ri) => { const s = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? ri : ro; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return s; };
const splat = new THREE.Group();
const splatW = new THREE.Mesh(new THREE.ShapeGeometry(starShape(1.2, .55)), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide }));
const splatI = new THREE.Mesh(new THREE.ShapeGeometry(starShape(1.45, .72)), new THREE.MeshBasicMaterial({ color: 0x140a26, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }));
splatW.position.z = .03; splat.add(splatI, splatW); splat.visible = false; scene.add(splat);
let splatFade = 0;
// appelé quand la laine part vers un point (balancement ou zip)
// main qui tire : 'R' droite, 'L' gauche, '2' les deux (deux fils côte à côte vers le même point d'accroche)
let webHand = 'R', webLast = 'R';
const webOffR = new V3(), webOffL = new V3();
function webShot(point, n) {
  webAge = 0; webSplatDone = false; ROPE1.reset = ROPE2.reset = true;
  yarnI = (yarnI + 1 + Math.floor(Math.random() * (YARN_C.length - 1))) % YARN_C.length; // jamais deux fois la même couleur de suite
  webCore.material.color.copy(YARN_C[yarnI]); yarnBallM.color.copy(YARN_C[yarnI]);
  yarnBall.userData.to = point.clone().addScaledVector(n, .35); yarnBall.rotation.set(Math.random() * 6, Math.random() * 6, 0);
  // côté du point par rapport à la direction prise : à droite → main droite, à gauche → main gauche ;
  // tout droit devant → on alterne
  const f = Math.hypot(v.x, v.z) > 3 ? new V3(v.x, 0, v.z).normalize() : fwdH(), rt = new V3(-f.z, 0, f.x), d = point.clone().sub(p), dh = Math.hypot(d.x, d.z) || 1; // par rapport à la course actuelle
  const lat = d.dot(rt) / dh;
  if (sling) webHand = '2'; // les deux mains : seulement pour le lance-pierre (départ arrêté, on tire sur les fils)
  else if (Math.abs(lat) < .22) webHand = webLast === 'R' ? 'L' : 'R'; // pile devant : on alterne
  else webHand = lat > 0 ? 'R' : 'L';
  if (webHand !== '2') webLast = webHand;
  // deux fils : écartés le long de la surface touchée
  const tg = rt.clone().addScaledVector(n, -rt.dot(n)); if (tg.lengthSq() < .01) tg.set(1, 0, 0); tg.normalize();
  const gap = webHand === '2' ? Math.min(2.2, .06 * p.distanceTo(point) + .6) : 0;
  webOffR.copy(tg).multiplyScalar(gap); webOffL.copy(tg).multiplyScalar(-gap);
  splat.position.copy(point).addScaledVector(n, .06);
  splat.lookAt(point.clone().add(n)); splat.rotateZ(Math.random() * Math.PI);
  splat.userData.n = n.clone(); splat.visible = false;
}
// la laine est une vraie corde souple : une chaîne de points (intégration de Verlet) tenue à la main et au point
// d'accroche. Elle a du poids (elle pend quand elle est molle), de l'inertie (elle fouette et traîne derrière
// la main pendant le balancement) et se tend droite quand on tire dessus. Au départ, elle file en ondulant.
// deux cordes : la principale (webCore/webInk) et une seconde pour le tir à deux mains
const web2 = new THREE.Group(), web2Core = new THREE.Mesh(waveGeo(.045), webCore.material), web2Ink = new THREE.Mesh(waveGeo(.064), webInk.material);
web2.add(web2Core, web2Ink); web2.visible = false; scene.add(web2);
const mkRope = (core, ink) => { const r = { P: [], O: [], reset: true, meshes: [core, ink] }; for (let i = 0; i <= WEB_SEG; i++) { r.P.push(new V3()); r.O.push(new V3()); } return r; };
const ROPE1 = mkRope(webCore, webInk), ROPE2 = mkRope(web2Core, web2Ink);
const rT = new V3(), rU = new V3(), rW = new V3(), rD = new V3(), rTmp = new V3(), RUP = new V3(0, 1, 0), RSIDE = new V3(1, 0, 0);
for (const m of [webCore, webInk, web2Core, web2Ink]) { m.position.set(0, 0, 0); m.frustumCulled = false; }
function webRope(hand, end, restL, dt, rope = ROPE1, taut = 0) {
  const ropeP = rope.P, ropeO = rope.O;
  const N = WEB_SEG, reach = Math.min(1, webAge / .1);
  rD.copy(end).sub(hand); const dist = rD.length();
  const tip = rTmp.copy(hand).addScaledVector(rD, reach);
  if (reach < 1 || rope.reset) { // la laine part : droite de la main vers la pointe ; la simulation démarre de là
    for (let i = 0; i <= N; i++) { ropeP[i].lerpVectors(hand, tip, i / N); ropeO[i].copy(ropeP[i]); }
    rope.reset = reach < 1;
  } else if (taut > 0) { // lance-pierre : le fil est tendu, bien droit ; il vibre un peu, d'autant plus qu'on tire fort
    rU.crossVectors(rD, Math.abs(rD.y) < dist * .95 ? RUP : RSIDE).normalize();
    const amp = .04 * taut * Math.min(1, dist / 10), ph = T * 55;
    for (let i = 0; i <= N; i++) { const t = i / N; ropeP[i].lerpVectors(hand, end, t).addScaledVector(rU, Math.sin(t * Math.PI) * Math.sin(ph) * amp); ropeO[i].copy(ropeP[i]); }
  } else {
    const len = Math.max(dist * 1.003, restL), seg = len / N, h = Math.min(dt, 1 / 30);
    for (let i = 1; i < N; i++) { // inertie + poids
      const q = ropeP[i], o = ropeO[i], vx = (q.x - o.x) * .985, vy = (q.y - o.y) * .985, vz = (q.z - o.z) * .985;
      o.copy(q); q.x += vx; q.y += vy - 18 * h * h; q.z += vz;
    }
    for (let it = 0; it < 14; it++) { // longueur des segments, extrémités tenues
      ropeP[0].copy(hand); ropeP[N].copy(end);
      for (let i = 0; i < N; i++) {
        const A = ropeP[i], B = ropeP[i + 1]; rT.subVectors(B, A); const d = rT.length() || 1e-4, k = (d - seg) / d * .5;
        if (i > 0) A.addScaledVector(rT, k); if (i + 1 < N) B.addScaledVector(rT, -k);
        if (i === 0) B.addScaledVector(rT, -k); if (i + 1 === N) A.addScaledVector(rT, k);
      }
    }
    ropeP[0].copy(hand); ropeP[N].copy(end);
  }
  // ondulation du tir, qui s'amortit
  const A = (.55 * Math.exp(-webAge * 5)) * Math.min(1, dist / 12);
  rU.crossVectors(rD, Math.abs(rD.y) < dist * .95 ? RUP : RSIDE).normalize(); rW.crossVectors(rD, rU).normalize();
  for (const m of rope.meshes) {
    const pa = m.geometry.attributes.position, b = m.geometry.userData.base, arr = pa.array;
    for (let i = 0; i < arr.length; i += 3) {
      const t = b[i + 1] + .5, k = Math.round(t * N), c = ropeP[k];
      // direction locale de la corde pour orienter l'anneau de la section
      rT.subVectors(ropeP[Math.min(N, k + 1)], ropeP[Math.max(0, k - 1)]).normalize();
      const u = rTmp.crossVectors(rT, rW).normalize(), w = rU.clone().crossVectors(rT, u);
      // vibration à l'impact (corde pincée) et coup de fouet quand le fil se rétracte au lâcher
      const pl = webAge > .1 ? (snapT > 0 ? .5 : .28) * Math.exp(-(webAge - .1) * 7) * Math.min(1, dist / 10) : 0;
      const env = Math.sin(Math.PI * t), ox = A * env * Math.sin(t * 11 - webAge * 26) + pl * env * Math.sin(webAge * 70) * Math.sin(t * Math.PI * 2 + .6),
        oz = A * .6 * env * Math.cos(t * 7 - webAge * 19) + pl * .5 * env * Math.cos(webAge * 55);
      const sx = b[i] * (1.1 - .2 * t), sz = b[i + 2] * (1.1 - .2 * t); // un peu plus épaisse côté main
      arr[i] = c.x + u.x * (sx + ox) + w.x * (sz + oz);
      arr[i + 1] = c.y + u.y * (sx + ox) + w.y * (sz + oz);
      arr[i + 2] = c.z + u.z * (sx + ox) + w.z * (sz + oz);
    }
    pa.needsUpdate = true;
  }
}
function updateFx(dt) {
  hurtV = Math.max(0, hurtV - dt * 1.4); postMat.uniforms.hurt.value = hurtV * hurtV * (3 - 2 * hurtV);
  webAge += dt;
  const hold = anchor || zipHit || (sling && sling.pt);
  if (hold && !webSplatDone && webAge >= .1) {
    // la laine touche la façade : étoile + petite éclaboussure
    webSplatDone = true; splatFade = 1; sfx.pof(); // (l'étoile de laine laisse la place à la pelote)
    const n = splat.userData.n || Y;
    for (let i = 0; i < 12 * PF; i++) webBits.emit(splat.position.x, splat.position.y, splat.position.z,
      n.x * frnd(2, 6) + frnd(-4, 4), n.y * frnd(2, 6) + frnd(-4, 4), n.z * frnd(2, 6) + frnd(-4, 4), frnd(.3, .55), frnd(.35, .6),
      i % 3 ? YARN_C[yarnI] : YARN_C[(yarnI + 3) % YARN_C.length]); // brins de laine : la couleur du fil, et quelques-uns d'une autre
  }
  // pelote : elle file de la patte au point en 0,1 s en roulant, s'écrase un peu à l'impact, reste tant qu'on tient
  if (hold && yarnBall.userData.to) {
    const to = yarnBall.userData.to, k = Math.min(1, webAge / .1);
    if (k < 1) { const hand = mouthTip.getWorldPosition(new V3()); yarnBall.position.lerpVectors(hand, to, k); yarnBall.rotation.x += dt * 30; }
    else yarnBall.position.copy(to);
    yarnBallK = Math.min(1, yarnBallK + dt * 10); yarnBall.visible = true;
    const sq = webAge > .1 && webAge < .25 ? 1 + .35 * Math.sin((webAge - .1) / .15 * Math.PI) : 1; // « pof » à l'impact
    yarnBall.scale.setScalar(yarnBallK * (k < 1 ? .6 + .4 * k : sq));
  } else if (yarnBall.visible) { yarnBallK = Math.max(0, yarnBallK - dt * 5); yarnBall.scale.setScalar(yarnBallK); if (yarnBallK <= 0) yarnBall.visible = false; }
  // la torsade du brin garde le même pas quelle que soit la longueur
  if (hold) yarnTex.repeat.set(1, Math.max(2, p.distanceTo(hold) / .45));
  if (splat.visible) {
    const sc = splat.scale.x; splat.scale.setScalar(sc + (1 - sc) * Math.min(1, dt * 18)); // petit « pop »
    if (!hold) splatFade -= dt * 2.5;
    splatW.material.opacity = splatI.material.opacity = Math.max(0, splatFade);
    if (splatFade <= 0) splat.visible = false;
  }
  emitFx(dt);
  const sc = rt.height / 2;
  for (const s of [dust, sparks, air, webBits]) s.mat.uniforms.scale.value = sc;
  dust.update(dt, -1.5, 3.2, .9); sparks.update(dt, 26, 1.5, 0); air.update(dt, 0, 0, 0); webBits.update(dt, 14, 2, 0); updateFeuilles(dt);
}
