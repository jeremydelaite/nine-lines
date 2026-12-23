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
const WEB_SEG = 24, FIL_SEG = 60; // points de la corde simulée ; anneaux du brin dessiné, posés sur une courbe douce entre ces points
function waveGeo(r) {
  const g = new THREE.CylinderGeometry(r, r, 1, 8, FIL_SEG, true);
  g.userData.base = g.attributes.position.array.slice(); g.setAttribute('axe', new THREE.BufferAttribute(new Float32Array(g.attributes.position.array.length), 3));
  return g;
}
webCore.geometry.dispose(); webInk.geometry.dispose();
webCore.geometry = waveGeo(.056); webInk.geometry = waveGeo(.078); // brin de laine, bien visible, cerclé d'encre
// --- la laine : un brin torsadé d'une couleur tirée au hasard à chaque lancer, une pelote au bout ---
const YARN_C = ['#ff4f8b', '#ffd23f', '#5ff6ff', '#9be564', '#ff8a3d', '#b48cff', '#ff5a5a', '#4fa8ff', '#ffffff'].map(c => new THREE.Color(c));
let yarnI = 0;
// le fil : trois brins torsadés, dont un plus clair, ombrés en aplats comme le reste ; le motif s'efface au loin pour ne pas scintiller
const filU = { coul: { value: new THREE.Color(0xffffff) }, len: { value: 10 }, sol: { value: new V3(0, 1, 0) }, jour: { value: 1 } };
const FIL_VS = 'attribute vec3 axe; uniform float len; varying vec3 vN, vA, vP; varying vec2 vT; void main(){ vN = normal; vA = axe; vT = vec2(uv.x, uv.y * len); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const FIL_FS = 'uniform vec3 coul, sol; uniform float jour; varying vec3 vN, vA, vP; varying vec2 vT;';
webCore.material = new THREE.ShaderMaterial({ uniforms: filU, side: THREE.DoubleSide, vertexShader: FIL_VS, fragmentShader: FIL_FS + `
  void main(){
    float t = vT.x * 3. + vT.y / .15, s = fract(t), x = 2. * s - 1., net = 1. - smoothstep(.2, .6, fwidth(t));
    vec3 n = normalize(vN), c = normalize(cross(vA, n)); n = normalize(n + (c - vA * .5) * x * .95 * net);
    float l = dot(n, sol) * .5 + .5 + n.y * .12, brin = mod(floor(t), 3.) < .5 ? 1. : 0.;
    vec3 k = mix(coul, vec3(1.), .42 * brin * net);
    vec3 o = k * mix(vec3(.6, .5, .76), vec3(1.), smoothstep(.36, .42, l)); o = mix(o, vec3(1.), .32 * smoothstep(.8, .86, l));
    o *= 1. - .13 * net * step(.62, fract(vT.y * 26. - s * 2.2)) * (1. - smoothstep(.25, .6, fwidth(vT.y * 26.))); // fibres
    o = mix(o, coul * vec3(.34, .24, .42), net * smoothstep(.78, .96, abs(x))); // creux entre deux brins
    gl_FragColor = vec4(o * mix(.86, 1., jour), 1.);
  }` });
// duvet : de petites fibres qui dépassent du contour, visibles de près seulement
const webFuzz = new THREE.Mesh(waveGeo(.115), new THREE.ShaderMaterial({ uniforms: filU, side: THREE.DoubleSide, vertexShader: FIL_VS, fragmentShader: FIL_FS + `
  float h1(float a){ return fract(sin(a * 91.7) * 4375.5); }
  void main(){
    vec3 r = cameraPosition - vP; float d = length(r); vec3 a = normalize(vA), q = r / d; q = normalize(q - a * dot(q, a)); // vu de côté : 0 au bord du brin, 1 au bout du duvet
    float e = dot(normalize(vN), q), b = (sqrt(max(0., 1. - e * e)) - .6) / .4; if (b < 0. || e < 0. || d > 14.) discard;
    float y = vT.y * 38. + b * b * 2.2 * (h1(floor(vT.y * 5.)) - .5) + step(.5, vT.x) * 7.3, i = floor(y), f = fract(y) - .5, w = .1 * (1. - b) + .04;
    if (h1(i) < .45 || b > .1 + .9 * h1(i + 3.) * h1(i + 5.) || abs(f + (h1(i + 9.) - .5) * .5 * (1. + b)) > w * mix(1., .5, smoothstep(5., 14., d))) discard;
    gl_FragColor = vec4(mix(coul, vec3(1.), .25) * mix(.86, 1., jour), 1.);
  }` }));
web.add(webFuzz);
// (la corde déformée a ses faces retournées : le contour d’encre se dessine donc côté « avant »)
webInk.material.color.setHex(0x140a26); webInk.material.side = THREE.FrontSide; webInk.material.needsUpdate = true;
// pelote : des tours de fil enroulés par paquets dans tous les sens, en relief, lancée depuis la gueule puis collée au point d'accroche
const PEL = { clair: .68, n: 11, w: .3, pas: .118, haut: .022, axes: [] }; // paquets, demi-largeur d'un paquet, écart entre deux tours, épaisseur (en rayons) ; clair : sa couleur, avant la lumière du soleil
for (let i = 0, r = 5; i < PEL.n; i++) { const h = () => (r = r * 16807 % 2147483647) / 2147483647 * 2 - 1; h(); const n = new V3(h(), h(), h()).normalize(), u = new V3(n.y, -n.x, .3).cross(n).normalize(); PEL.axes.push({ n, u, v: new V3().crossVectors(n, u), o: i ? h() * .28 : 0, w: i ? PEL.w * (.75 + .25 * h()) : 9 }); }
function pelPoint(d) { // le paquet du dessus à cet endroit, et ce qu'on y voit : { i, x : en travers des tours, f : le long, ombre }
  let q = null; for (let i = 0; i < PEL.n; i++) { const a = PEL.axes[i], x = Math.asin(Math.max(-1, Math.min(1, d.dot(a.n)))) - a.o, e = Math.abs(x) - a.w; if (e < 0) q = { i, x, e, a, ombre: 1 }; else if (q && e < .07) q.ombre = Math.min(q.ombre, .55 + e * 5); }
  q.f = Math.atan2(d.dot(q.a.u), d.dot(q.a.v)); return q;
}
const yarnBallTex = (() => {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H), d = new V3();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const th = (y + .5) / H * Math.PI, ph = (x + .5) / W * Math.PI * 2; d.set(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)); // (même sens que SphereGeometry)
    const q = pelPoint(d), t = q.x / PEL.pas + 50, s = t - Math.floor(t), b = Math.abs(2 * s - 1), tors = ((q.f * 9 + s * 1.1) % 1 + 1) % 1;
    let l = b > .84 ? .42 : b > .6 ? .78 : 1; if (b <= .84 && tors < .24) l *= .8; l *= q.ombre;
    const k = (y * W + x) * 4; im.data[k] = 255 * Math.min(1, l * (.97 + .03 * l)); im.data[k + 1] = 255 * l * (.9 + .1 * l); im.data[k + 2] = 255 * Math.min(1, l * (1.08 - .08 * l)); im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
})();
const yarnBallM = new THREE.MeshToonMaterial({ color: 0xffffff, map: yarnBallTex, gradientMap: grad });
const yarnBall = new THREE.Group();
const pelGeo = new THREE.SphereGeometry(.42, 48, 32);
{ const P = pelGeo.attributes.position, d = new V3(); for (let i = 0; i < P.count; i++) { d.fromBufferAttribute(P, i).normalize(); const q = pelPoint(d); d.multiplyScalar(.42 * (1 + PEL.haut * (q.i ? 1 + q.i % 3 : 0) * Math.min(1, -q.e / .05))); P.setXYZ(i, d.x, d.y, d.z); } }
const ybCore = new THREE.Mesh(pelGeo, yarnBallM); yarnBall.add(ybCore);
{ const o = new THREE.Mesh(pelGeo, inkMat); o.scale.setScalar(1.09); yarnBall.add(o); }
yarnBall.visible = false; scene.add(yarnBall);
let yarnBallK = 0;
const starShape = (ro, ri) => { const s = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? ri : ro; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return s; };
const splat = new THREE.Group();
const splatW = new THREE.Mesh(new THREE.ShapeGeometry(starShape(1.2, .55)), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide }));
const splatI = new THREE.Mesh(new THREE.ShapeGeometry(starShape(1.45, .72)), new THREE.MeshBasicMaterial({ color: 0x140a26, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }));
splatW.position.z = .03; splat.add(splatI, splatW); splat.visible = false; scene.add(splat);
let splatFade = 0;
// appelé quand la laine part vers un point (balancement ou zip)
function webShot(point, n) {
  webAge = 0; webSplatDone = false; ROPE1.reset = true;
  yarnI = (yarnI + 1 + Math.floor(Math.random() * (YARN_C.length - 1))) % YARN_C.length; // jamais deux fois la même couleur de suite
  filU.coul.value.copy(YARN_C[yarnI]); yarnBallM.color.copy(YARN_C[yarnI]).multiplyScalar(PEL.clair);
  yarnBall.userData.to = point.clone().addScaledVector(n, .35); yarnBall.rotation.set(Math.random() * 6, Math.random() * 6, 0);
  splat.position.copy(point).addScaledVector(n, .06);
  splat.lookAt(point.clone().add(n)); splat.rotateZ(Math.random() * Math.PI);
  splat.userData.n = n.clone(); splat.visible = false;
}
// la laine est une vraie corde souple : une chaîne de points (intégration de Verlet) tenue à la main et au point
// d'accroche. Elle a du poids (elle pend quand elle est molle), de l'inertie (elle fouette et traîne derrière
// la main pendant le balancement) et se tend droite quand on tire dessus. Au départ, elle file en ondulant.
const mkRope = (...meshes) => { const r = { P: [], O: [], reset: true, meshes }; for (let i = 0; i <= WEB_SEG; i++) { r.P.push(new V3()); r.O.push(new V3()); } return r; };
const ROPE1 = mkRope(webCore, webInk, webFuzz);
const filR = Array.from({ length: FIL_SEG + 1 }, () => ({ c: new V3(), a: new V3(), u: new V3(), w: new V3(), e: 1 }));
const rT = new V3(), rU = new V3(), rW = new V3(), rD = new V3(), rTmp = new V3(), RUP = new V3(0, 1, 0), RSIDE = new V3(1, 0, 0);
for (const m of ROPE1.meshes) { m.position.set(0, 0, 0); m.frustumCulled = false; }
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
  filU.len.value = Math.max(dist, .1); filU.jour.value = dayAmt; filU.sol.value.copy(dl.position).sub(dl.target.position).normalize();
  // vibration à l'impact (corde pincée) et coup de fouet quand le fil se rétracte au lâcher
  const pl = webAge > .1 ? (snapT > 0 ? .5 : .28) * Math.exp(-(webAge - .1) * 7) * Math.min(1, dist / 10) : 0;
  for (let j = 0; j <= FIL_SEG; j++) { // les anneaux : centre, axes de la section, épaisseur
    const q = filR[j], t = j / FIL_SEG, f = t * N, k = Math.min(N - 1, Math.floor(f)), h = f - k, a = ropeP[Math.max(0, k - 1)], b = ropeP[k], c = ropeP[k + 1], d = ropeP[Math.min(N, k + 2)], h2 = h * h, h3 = h2 * h;
    const wa = (-h + 2 * h2 - h3) / 2, wb = (2 - 5 * h2 + 3 * h3) / 2, wc = (h + 4 * h2 - 3 * h3) / 2, wd = (h3 - h2) / 2, da = (-1 + 4 * h - 3 * h2) / 2, db = (-10 * h + 9 * h2) / 2, dc = (1 + 8 * h - 9 * h2) / 2, dd = (3 * h2 - 2 * h) / 2;
    q.c.set(0, 0, 0).addScaledVector(a, wa).addScaledVector(b, wb).addScaledVector(c, wc).addScaledVector(d, wd);
    q.a.set(0, 0, 0).addScaledVector(a, da).addScaledVector(b, db).addScaledVector(c, dc).addScaledVector(d, dd).normalize();
    q.u.crossVectors(q.a, rW).normalize(); q.w.crossVectors(q.a, q.u);
    const env = Math.sin(Math.PI * t), ox = A * env * Math.sin(t * 11 - webAge * 26) + pl * env * Math.sin(webAge * 70) * Math.sin(t * Math.PI * 2 + .6),
      oz = A * .6 * env * Math.cos(t * 7 - webAge * 19) + pl * .5 * env * Math.cos(webAge * 55);
    q.c.addScaledVector(q.u, ox).addScaledVector(q.w, oz);
    // plus fine à la sortie de la gueule ; au loin elle s'épaissit pour rester lisible
    q.e = (.72 + .28 * Math.min(1, t * dist / 1.6)) * Math.min(3.2, Math.max(1, q.c.distanceTo(camera.position) / 17));
  }
  for (const m of rope.meshes) {
    const G = m.geometry, pa = G.attributes.position, na = G.attributes.normal, aa = G.attributes.axe, b = G.userData.base, P = pa.array, n = na.array, ax = aa.array;
    for (let i = 0; i < P.length; i += 3) {
      const q = filR[Math.round((b[i + 1] + .5) * FIL_SEG)], x = b[i], z = b[i + 2], r = 1 / Math.hypot(x, z);
      const X = q.u.x * x + q.w.x * z, Y1 = q.u.y * x + q.w.y * z, Z = q.u.z * x + q.w.z * z;
      P[i] = q.c.x + X * q.e; P[i + 1] = q.c.y + Y1 * q.e; P[i + 2] = q.c.z + Z * q.e;
      n[i] = X * r; n[i + 1] = Y1 * r; n[i + 2] = Z * r; ax[i] = q.a.x; ax[i + 1] = q.a.y; ax[i + 2] = q.a.z;
    }
    pa.needsUpdate = na.needsUpdate = aa.needsUpdate = true;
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
