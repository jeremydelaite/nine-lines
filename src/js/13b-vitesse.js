// ---------- effets de vitesse : filets d'air, silhouettes fantômes, onde de choc du dash, flou radial ----------
// dashT (1 → 0 en ~0,5 s) est lancé par la vrille (le dash en l'air) et pousse tous les effets au maximum.
let dashT = 0;
const DASH_D = .55;

// --- filets d'air : de fins bâtons immobiles dans l'air, alignés sur la trajectoire ; on les traverse ---
const NSTREAK = 140;
const streakMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const streakMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.08, .08, 1), streakMat, NSTREAK);
streakMesh.frustumCulled = false; streakMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(streakMesh);
const streaks = Array.from({ length: NSTREAK }, () => ({ pos: new V3(), dir: new V3(0, 0, 1), life: 0, max: 1, len: 1 }));
let streakI = 0, streakAcc = 0;
const stM = new THREE.Matrix4(), stQ = new THREE.Quaternion(), stS = new V3(), stC = new THREE.Color(), ZAX = new V3(0, 0, 1);
const sDir = new V3(), sU = new V3(), sW = new V3();
function emitStreak(s, spread, ahead) {
  const st = streaks[streakI]; streakI = (streakI + 1) % NSTREAK;
  const a = Math.random() * Math.PI * 2, r = spread * (.35 + Math.random() * .65);
  st.pos.copy(p).addScaledVector(sDir, ahead * (.4 + Math.random() * .6)).addScaledVector(sU, Math.cos(a) * r).addScaledVector(sW, Math.sin(a) * r);
  st.pos.y += .6; st.dir.copy(sDir); st.len = Math.min(9, 1.2 + s * .09); st.max = st.life = .25 + Math.random() * .2;
}
function updateStreaks(dt) {
  const s = v.length();
  const k = mode === 'play' ? Math.max(0, Math.min(1, (s - 22) / 40)) : 0, boost = dashT;
  if (s > 5 && (k > 0 || boost > 0)) {
    sDir.copy(v).multiplyScalar(1 / s);
    sU.crossVectors(sDir, Math.abs(sDir.y) < .9 ? Y : AXX).normalize(); sW.crossVectors(sDir, sU);
    streakAcc += dt * (k * 55 + boost * 130) * PF;
    for (; streakAcc > 1; streakAcc--) emitStreak(Math.max(s, 40), 1.4 + Math.random() * 4, 8 + s * .25);
  }
  for (let i = 0; i < NSTREAK; i++) {
    const st = streaks[i];
    if (st.life > 0) st.life -= dt;
    const f = Math.max(0, st.life / st.max), a = Math.sin(f * Math.PI); // apparaît puis s'efface
    stQ.setFromUnitVectors(ZAX, st.dir); stS.set(1 + a, 1 + a, st.len * (f > 0 ? 1 : 0));
    stM.compose(st.pos, stQ, stS); streakMesh.setMatrixAt(i, stM);
    streakMesh.setColorAt(i, stC.setRGB((.55 + .3 * nightAmt) * a, (.65 + .25 * nightAmt) * a, (.7 + .25 * nightAmt) * a));
  }
  streakMesh.instanceMatrix.needsUpdate = true; if (streakMesh.instanceColor) streakMesh.instanceColor.needsUpdate = true;
}

// --- silhouettes fantômes : des copies cyan du héros laissées derrière lui pendant un dash ou à très grande vitesse ---
const NGHOST = 6, heroNodes = [];
hero.traverse(o => heroNodes.push(o));
const ghosts = [];
for (let g = 0; g < NGHOST; g++) {
  const mat = new THREE.MeshBasicMaterial({ color: g % 2 ? 0xff4f8b : 0x5ff6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const c = hero.clone(true), nodes = [];
  c.traverse(o => { nodes.push(o); if (o.isMesh) { if (o.material === inkMat) o.visible = false; else o.material = mat; } });
  c.visible = false; scene.add(c); ghosts.push({ c, nodes, mat, a: 0 });
}
let ghostI = 0, ghostAcc = 0;
function updateGhosts(dt) {
  const s = v.length(), on = mode === 'play' && (dashT > 0 || s > 95);
  if (on) {
    ghostAcc += dt;
    if (ghostAcc > (dashT > 0 ? .035 : .07)) {
      ghostAcc = 0; const g = ghosts[ghostI]; ghostI = (ghostI + 1) % NGHOST;
      for (let i = 0; i < heroNodes.length; i++) { const h = heroNodes[i], o = g.nodes[i]; o.position.copy(h.position); o.quaternion.copy(h.quaternion); o.scale.copy(h.scale); }
      g.a = dashT > 0 ? .2 : .1; g.c.visible = true;
    }
  }
  for (const g of ghosts) {
    if (!g.c.visible) continue;
    g.a -= dt * 1.6; g.mat.opacity = Math.max(0, g.a);
    if (g.a <= 0) g.c.visible = false;
  }
}

// --- onde de choc : un anneau qui s'ouvre au départ du dash, perpendiculaire à la direction ---
const shockMat = new THREE.MeshBasicMaterial({ color: 0xe8fcff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const shock = new THREE.Mesh(new THREE.RingGeometry(.8, 1.15, 40), shockMat); shock.visible = false; scene.add(shock);
const shock2 = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 40), shockMat); shock2.visible = false; scene.add(shock2);
let shockT = 0;
function dashFx(dir) {
  dashT = DASH_D; shockT = 0; kickFov(.65); shake(.15);
  shock.visible = shock2.visible = true;
  shock.position.copy(p); shock.position.y += .4; shock2.position.copy(shock.position).addScaledVector(dir, -2.5);
  shock.quaternion.setFromUnitVectors(ZAX, dir); shock2.quaternion.copy(shock.quaternion);
  // gerbe de filets tout autour du point de départ
  sDir.copy(dir); sU.crossVectors(sDir, Math.abs(sDir.y) < .9 ? Y : AXX).normalize(); sW.crossVectors(sDir, sU);
  for (let i = 0; i < 12 * PF; i++) emitStreak(60, 1 + Math.random() * 3, 4 + Math.random() * 10);
  for (let i = 0; i < 16 * PF; i++) air.emit(p.x, p.y + .4, p.z, -dir.x * frnd(6, 16) + frnd(-5, 5), frnd(-4, 4), -dir.z * frnd(6, 16) + frnd(-5, 5), frnd(.25, .45), frnd(.2, .35));
}
function updateSpeedFx(dt) {
  dashT = Math.max(0, dashT - dt);
  if (shock.visible) {
    shockT += dt; const k = shockT / .38;
    if (k >= 1) shock.visible = shock2.visible = false;
    else { const e = 1 - Math.pow(1 - k, 3); shock.scale.setScalar(1 + e * 7); shock2.scale.setScalar(1 + e * 4.5); shockMat.opacity = .5 * (1 - k); }
  }
  updateStreaks(dt); updateGhosts(dt);
}
