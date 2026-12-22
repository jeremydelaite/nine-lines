// ---------- animations faites par Meshy pour ce chat (repos, marche, course) ----------
// Au sol, ce sont elles qui donnent la démarche : le jeu les enchaîne selon la vitesse et règle leur cadence pour que
// les pattes ne glissent pas. Le code n'ajoute que des retouches (virage, tête qui regarde, poids au démarrage).
// (le bouton du banc d'essai permet de comparer avec la démarche calculée)
const CLIP = { on: true, list: {}, speed: {}, t: { idle: 0, walk: 0, run: 0 }, w: 0, wW: 0, wR: 0, amp: 1, ph: 0 };
{
  const names = CHAT_MODELE.os.map(o => o.n), key = { cat_idle: 'idle', Walking: 'walk', Running: 'run', saut: 'saut' };
  for (const a of CHAT_MODELE.anims || []) {
    const k = key[a.n]; if (!k) continue;
    const ch = a.c.filter(c => c[1] === 'rotation' && !CHAT_TAIL.includes(names[c[0]])).map(([ji, , t, v]) => ({ n: names[ji], t, v }));
    CLIP.list[k] = { ch, dur: ch[0].t[ch[0].t.length - 1] };
  }
}
const _clq = new THREE.Quaternion(), _clq2 = new THREE.Quaternion(), _clq3 = new THREE.Quaternion();
// pose d'une animation à l'instant t (bouclée) : quaternion par os
function clipSample(k, t, out) {
  const c = CLIP.list[k], tt = ((t % c.dur) + c.dur) % c.dur;
  for (const ch of c.ch) {
    const T = ch.t; let i = 0; while (i < T.length - 2 && T[i + 1] < tt) i++;
    const a = Math.min(1, Math.max(0, (tt - T[i]) / ((T[i + 1] - T[i]) || 1)));
    const q = out[ch.n] || (out[ch.n] = new THREE.Quaternion());
    _clq.fromArray(ch.v, i * 4); _clq2.fromArray(ch.v, (i + 1) * 4); q.slerpQuaternions(_clq, _clq2, a);
  }
  return out;
}
// vitesse naturelle d'une animation (u/s) : à quelle vitesse la patte posée recule sous le corps
function clipMeasure(k) {
  const c = CLIP.list[k], B = chatBones, keep = {}, P = {}, feet = ['frontFoot.L', 'frontFoot.R', 'rearFoot.L', 'rearFoot.R'];
  for (const ch of c.ch) keep[ch.n] = B[ch.n].quaternion.clone();
  const fw = new V3(Math.sin(cYaw), 0, Math.cos(cYaw)), N = 80, tr = feet.map(() => []);
  for (let s = 0; s < N; s++) {
    clipSample(k, s / N * c.dur, P); for (const n in P) B[n].quaternion.copy(P[n]); chatIn.updateMatrixWorld(true);
    feet.forEach((f, i) => { const w = chatIn.worldToLocal(B[f].getWorldPosition(new V3())); tr[i].push([w.dot(fw), w.y]); });
  }
  for (const n in keep) B[n].quaternion.copy(keep[n]);
  let sum = 0, cnt = 0;
  for (const t of tr) {
    const ymin = Math.min(...t.map(p => p[1])), ymax = Math.max(...t.map(p => p[1]));
    for (let s = 0; s < N; s++) { const a = t[s], b = t[(s + 1) % N]; if (a[1] < ymin + (ymax - ymin) * .15 && b[1] < ymin + (ymax - ymin) * .15) { sum += a[0] - b[0]; cnt++; } }
  }
  // appuis : place de chaque pied dans l'axe du corps au fil du cycle, et l'instant où il passe au milieu de sa poussée
  c.xs = tr.map(t => t.map(p => p[0] * CHAT_S));
  c.mil = c.xs.map(x => (Math.max(...x) + Math.min(...x)) / 2);
  c.ctr = c.xs.map((x, i) => { let best = 0, bv = 0; for (let k = 0; k < N; k++) { const a = x[k], b = x[(k + 1) % N]; if (a >= c.mil[i] && b < c.mil[i] && a - b > bv) { bv = a - b; best = (k + (a - c.mil[i]) / (a - b)) / N; } } return best; });
  c.ymin = tr.map(t => Math.min(...t.map(p => p[1]))); // hauteur la plus basse de chaque pied (repère du modèle)
  return cnt ? Math.max(.3, sum / cnt * N / c.dur * CHAT_S) : 3;
}
// enjambées plus amples : chaque os de patte s'écarte davantage de sa pose moyenne dans l'animation
const CLIP_MOY = {};
function clipAmp(k, P, amp) {
  if (amp < 1.01) return;
  if (!CLIP_MOY[k]) { // pose moyenne de chaque os de patte sur le cycle
    const M = CLIP_MOY[k] = {}, S = {}, N = 40;
    for (let i = 0; i < N; i++) { clipSample(k, i / N * CLIP.list[k].dur, S);
      for (const n in S) if (/^(front|rear|clav)/.test(n)) { const m = M[n] || (M[n] = new THREE.Vector4()); const q = S[n], sg = m.lengthSq() && m.x * q.x + m.y * q.y + m.z * q.z + m.w * q.w < 0 ? -1 : 1; m.x += q.x * sg; m.y += q.y * sg; m.z += q.z * sg; m.w += q.w * sg; } }
    for (const n in M) { const m = M[n].normalize(); M[n] = new THREE.Quaternion(m.x, m.y, m.z, m.w); }
  }
  for (const n in CLIP_MOY[k]) if (P[n]) P[n].copy(_clq.copy(CLIP_MOY[k][n]).slerp(P[n], amp));
}
// trot : les pattes avancent par paires croisées (avant gauche avec arrière droite, puis l'inverse). Fabriqué à partir de la course :
// chaque patte garde son mouvement mais part à son tour ; le dos et la tête restent presque immobiles.
const TROTC = { src: 'run', amp: .85, dos: .35, rebond: .045, ondule: .085, cote: .06, ph: [0, .5, .5, 0], bas: .09, appui: .4, recul: [-.15, -.08], haut: .13, elan: .05, cad: s => Math.min(3.5, 1.6 + .23 * s) }; // bas : corps abaissé pour que les pattes tiennent le sol ; appui : demi-longueur ; haut : levée ; elan : la patte part et arrive en reculant, comme le sol ; // cad : foulées par seconde selon la vitesse
const clipPatte = n => /^(front|clav)/.test(n) ? (/\.L/.test(n) ? 0 : 1) : /^rear/.test(n) ? (/\.L/.test(n) ? 2 : 3) : -1;
function clipTrot() {
  const c = CLIP.list[TROTC.src], w = CLIP.list.walk, N = 32, P = {}, wrap = x => x - Math.round(x);
  clipAmp(TROTC.src, {}, 1.1); clipAmp('walk', {}, 1.1); // (calcule les poses moyennes)
  // départ du cycle choisi pour que les pattes soient au plus près de la marche : on passe de l'une à l'autre sans pas de travers
  let base = 0, best = 9; for (let k = 0; k < 40; k++) { let e = 0; for (let i = 0; i < 4; i++) e += wrap(k / 40 + TROTC.ph[i] - w.ctr[i]) ** 2; if (e < best) { best = e; base = k / 40; } }
  const ctr = TROTC.ph.map(x => (x + base) % 1), S = c.ch.map(h => ({ n: h.n, t: new Float32Array(N + 1), v: new Float32Array(4 * (N + 1)) }));
  for (let k = 0; k <= N; k++) {
    const Q = {};
    for (let i = 0; i < 4; i++) { clipSample(TROTC.src, (k / N - ctr[i] + c.ctr[i]) * c.dur, P); for (const n in P) if (clipPatte(n) === i) { Q[n] = P[n].clone(); const m = CLIP_MOY[TROTC.src][n]; if (m) Q[n].copy(m.clone().slerp(P[n], TROTC.amp)); } }
    clipSample('walk', k / N * w.dur, P); for (const n in P) if (clipPatte(n) < 0) { const m = CLIP_DOS[n] || (CLIP_DOS[n] = clipMoy('walk', n)); Q[n] = m.clone().slerp(P[n], TROTC.dos); }
    for (const h of S) { h.t[k] = k / N; const q = Q[h.n]; if (q) q.toArray(h.v, k * 4); else h.v[k * 4 + 3] = 1; }
  }
  CLIP.list.trot = { ch: S, dur: 1 }; CLIP_P.trot = {}; clipMeasure('trot');
  { const m = CLIP.list.trot.mil; for (let i = 0; i < 4; i++) m[i] += TROTC.recul[i >> 1]; } // au galop les pattes se posent loin devant ; au trot, sous l'épaule et la hanche
}
const CLIP_DOS = {};
function clipMoy(k, n) { const m = new THREE.Vector4(), S = {}; for (let i = 0; i < 40; i++) { clipSample(k, i / 40 * CLIP.list[k].dur, S); const q = S[n], sg = m.x * q.x + m.y * q.y + m.z * q.z + m.w * q.w < 0 ? -1 : 1; m.x += q.x * sg; m.y += q.y * sg; m.z += q.z * sg; m.w += q.w * sg; } m.normalize(); return new THREE.Quaternion(m.x, m.y, m.z, m.w); }
// appuis à mi-chemin entre deux allures (k : 0 = a, 1 = b)
function clipEntre(a, b, k) {
  if (k < .01) return a; if (k > .99) return b; const L = (x, y) => x + (y - x) * k;
  return { mil: a.mil.map((x, i) => L(x, b.mil[i])), ctr: a.ctr.map((x, i) => { let d = b.ctr[i] - x; d -= Math.round(d); return x + d * k; }), xs: a.xs.map((l, i) => l.map((x, j) => L(x, b.xs[i][j]))) };
}
// appuis de la course : la patte se pose devant, reste fixe au sol pendant que le corps passe au-dessus, puis se lève.
// Plus il va vite, plus l'appui est bref (la patte ne peut pas suivre le sol plus longtemps) : le reste du temps, elle est en l'air.
const APPUI = { a: .42, fondu: .16, haut: .15, rebond: .045 }; // a : demi-longueur de l'appui (u) ; fondu : raccord (part du cycle) ; haut : levée
const _apF = new V3();
function clipAppuis(c, foulee, w, ground, fh, g = 1) { // foulee : distance parcourue pendant un cycle
  const B = chatBones, N = c.xs[0].length, lent = Math.max(0, 1 - foulee / 7), d = Math.min(.24, (TROTC.appui + (APPUI.a + .13 * lent - TROTC.appui) * g) / Math.max(.5, foulee)), A = d * foulee;
  const X = (i, ph) => { const k = (((ph % 1) + 1) % 1) * N, j = Math.floor(k) % N, v = c.xs[i][j] + (c.xs[i][(j + 1) % N] - c.xs[i][j]) * (k - Math.floor(k)); return c.mil[i] + (v - c.mil[i]) * (CLIP.amp || 1); };
  for (let i = 2; i < 4; i++) { // (l'avant : clipAvant)
    const f = B[CLIP_FEET[i]], T = f.getWorldPosition(new V3()), F = catHead;
    let u = CLIP.ph - c.ctr[i]; u -= Math.round(u); // −.5 … .5 ; 0 : milieu de l'appui
    const mil = c.mil[i], au = Math.abs(u), x = _apF.copy(T).sub(p).dot(F); let nx, h;
    if (au <= d) { nx = mil - u * foulee; h = 0; } // posé : immobile dans le monde
    else {
      const sg = Math.sign(u), k = Math.min(1, (au - d) / APPUI.fondu), e = 1 - cSmooth(k);
      nx = x + (mil - sg * A - X(i, c.ctr[i] + sg * d)) * e;             // raccord avec l'animation
      h = Math.max(APPUI.haut * (1 - .45 * lent) * cSmooth(Math.min(1, (au - d) / .13)), (T.y - ground - fh(i)) * (1 - e)); // elle quitte le sol, et n'y retouche pas avant le prochain appui
      if (g < 1) { // au trot : une seule courbe, de l'endroit où elle se lève à celui où elle se pose (levée vive, pose douce)
        const m = ((u - d) + 1) % 1 / (1 - 2 * d), b = m * m * (3 - 2 * m) - TROTC.elan * Math.sin(2 * Math.PI * m);
        nx += (mil - A + 2 * A * b - nx) * (1 - g); h += (TROTC.haut * Math.pow(Math.sin(Math.PI * Math.pow(m, .8)), .9) - h) * (1 - g);
      }
    }
    T.addScaledVector(F, nx - x); T.y = ground + fh(i) + h;
    const pole = B[CF_LWR[i]].getWorldPosition(new V3()).sub(B[CF_UPR[i]].getWorldPosition(new V3())).addScaledVector(F, .12);
    cIk(B[CF_UPR[i]], B[CF_LWR[i]], f, T, pole, w);
  }
}
// pattes avant au sol : les animations les gardaient toujours devant l'épaule, orteils en l'air. Ici chaque patte se pose à plat un peu devant
// l'épaule, passe dessous, finit derrière en se soulevant du talon ; puis elle se lève, le poignet replié (orteils vers le bas), et se rouvre avant
// de se reposer. Chaque réglage : [marche, trot, galop]
const AVANT = { a: [.33, .36, .4], av: [.11, .13, .2], omo: [.07, .08, .05], haut: [.09, .15, .19], pli: [.85, 1, 1.1], ouvre: .13, releve: .05, duree: .31, talon: .5, elan: .05, dos: .5, epaule: .55 };
// a : demi-longueur de l'appui ; av : son milieu, devant l'épaule ; omo : l'épaule avance et recule avec la patte ; ouvre : orteils un peu relevés
// juste avant de se poser (rad) ; releve : avant-train plus haut au trot (la jambe se déplie à l'appui) ; haut : levée ; pli : poignet replié (rad) ; duree : demi-durée maximale de
// l'appui (part du cycle) ; talon : poignet en fin d'appui (rad) ; dos : part gardée du plongeon du poitrail au galop, autour de la hauteur epaule
const cAv = { x: null, tilt: [0, 0], w: 0 };
function clipAvant(dt, c, foulee, wR, wG, w, ground, fh) {
  const B = chatBones, F = catHead, L = k => k[0] + (k[1] + (k[2] - k[1]) * wG - k[0]) * wR, J = [0, 1].map(i => B[CF_UPR[i]].getWorldPosition(new V3()));
  const ex = (J[0].dot(F) + J[1].dot(F)) / 2 - p.dot(F); cAv.x = cAv.x === null ? ex : cAv.x + (ex - cAv.x) * Math.min(1, dt * 10);
  const d = Math.min(AVANT.duree, L(AVANT.a) / Math.max(.3, foulee)), A = d * foulee, mil = cAv.x + L(AVANT.av), pli = L(AVANT.pli), haut = L(AVANT.haut), omo = L(AVANT.omo), S = new V3().crossVectors(Y, F);
  for (let i = 0; i < 2; i++) {
    const f = B[CLIP_FEET[i]], T = f.getWorldPosition(new V3()), x0 = T.dot(F) - p.dot(F); let u = CLIP.ph - c.ctr[i], x, h, t; u -= Math.round(u);
    if (Math.abs(u) <= d) { x = mil - u / d * A; t = AVANT.talon * cSmooth(Math.min(1, Math.max(0, (u / d - .35) / .65))); h = 0; }
    else {
      const m = ((u - d) + 1) % 1 / (1 - 2 * d), b = m * m * (3 - 2 * m) - AVANT.elan * Math.sin(2 * Math.PI * m);
      x = mil - A + 2 * A * b; h = haut * Math.sin(Math.PI * Math.pow(m, .72));
      t = m < .25 ? AVANT.talon + (pli - AVANT.talon) * cSmooth(m / .25) : m < .78 ? pli - (pli + AVANT.ouvre) * cSmooth((m - .25) / .53) : -AVANT.ouvre * (1 - cSmooth((m - .78) / .22));
    }
    { // l'omoplate glisse sur les côtes : l'épaule part devant avec la patte, puis recule pendant qu'il pousse
      const c = B['clavicle.' + (i ? 'R' : 'L')], b = J[i].clone().sub(c.getWorldPosition(_ca)), v_ = Math.min(1, Math.max(-1, (x - mil) / Math.max(.1, A))) * omo * Math.min(1, A / .2) * w * (x < mil ? .55 : 1); // (moins vers l'arrière : la peau de l'aisselle se plissait)
      _pq.setFromAxisAngle(S, -Math.asin(Math.min(.8, Math.max(-.8, v_ / Math.max(.08, -b.y))))).multiply(c.getWorldQuaternion(_pq2)); c.quaternion.copy(c.parent.getWorldQuaternion(_pq2).invert().multiply(_pq)); c.updateMatrixWorld(true); B[CF_UPR[i]].getWorldPosition(J[i]);
    }
    T.addScaledVector(F, x - x0); T.y = ground + fh(i) + h + .07 * Math.max(0, Math.sin(t)); // (orteils vers le bas : l'articulation remonte d'autant)
    cIk(B[CF_UPR[i]], B[CF_LWR[i]], f, T, B[CF_LWR[i]].getWorldPosition(new V3()).sub(J[i]).addScaledVector(F, -.35), w); // (le coude reste derrière)
    cAv.tilt[i] = t;
  }
  cAv.w = w;
}
// en tout dernier, une fois les pattes placées : l'orientation des pattes avant
function chatPoignets(ok) {
  if (!ok) cAv.w = 0; if (cAv.w < .01) return;
  for (let i = 0; i < 2; i++) cPaw(chatBones[CF[i]], catHead, Y, cAv.tilt[i] * (1 - FR.W[i]), cAv.w); // (au freinage, elles retiennent bien à plat)
  cAv.w = 0;
}
const CLIP_FEET = ['frontFoot.L', 'frontFoot.R', 'rearFoot.L', 'rearFoot.R'];
const CLIP_P = { idle: {}, walk: {}, run: {} };
// au sol : mélange repos / marche / course selon la vitesse, posé par-dessus la pose calculée avec le poids w
function clipApply(dt, sPl, turn, w, ground) {
  if (!CLIP.on || !CLIP.list.walk) { CLIP.w = 0; return; }
  if (!CLIP.speed.walk) for (const k of ['idle', 'walk', 'run']) CLIP.speed[k] = clipMeasure(k);
  if (!CLIP.list.trot) clipTrot();
  CLIP.w += (w - CLIP.w) * Math.min(1, dt * 10); if (CLIP.w < .01) return;
  const B = chatBones, Vw = CLIP.speed.walk, Vr = CLIP.speed.run;
  // en pivotant sur place, il marche lentement (il tourne par petits pas au lieu de glisser)
  const s = Math.max(sPl, Math.abs(turn) * .5);
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // (les allures se fondent aussi dans le temps : à l'arrêt, la tête et le dos reviennent au repos en douceur au lieu de sauter)
  const wW1 = sm(.2, .8, s), wR1 = sm(2.6, 4.5, s), wW = CLIP.wW += (wW1 - CLIP.wW) * Math.min(1, dt * (wW1 > CLIP.wW ? 14 : 6)), wR = CLIP.wR += (wR1 - CLIP.wR) * Math.min(1, dt * (wR1 > CLIP.wR ? 16 : 9));
  if (CLIP.wW < .12 && s > .25 && !CLIP.va) CLIP.ph = (CLIP.list.walk.ctr[0] + .3) % 1; CLIP.va = s > .25; // premier pas : la patte avant gauche se lève
  const wG = CLIP.wG = (CLIP.wG || 0) + (sm(10, 17, s) - (CLIP.wG || 0)) * Math.min(1, dt * 6); // marche jusqu'à ~2,5 u/s, puis le trot ; galop à partir de ~13
  // cadence : celle d'un vrai chat, plafonnée (marche ≤ ~1,7 pas/s, course ≤ ~3,7 foulées/s : au-delà, ça saccade) ;
  // le reste de la vitesse passe dans des enjambées plus amples (jusqu'à +45 %), les pieds glissent un peu au sprint
  const dW = CLIP.list.walk.dur, dR = CLIP.list.run.dur;
  const rW = Math.min(1.15, Math.max(.5, s / Vw)), rR = Math.min(1.35, Math.max(.7, s / Vr));
  const aW = Math.min(1.45, Math.max(1, s / Vw / rW)), aR = Math.min(1.4, Math.max(1, s / Vr / rR));
  CLIP.amp += ((aW * (1 - wR) + (1 + (aR - 1) * wG) * wR) - (CLIP.amp || 1)) * Math.min(1, dt * 4);
  // marche et course partagent la même phase : en passant de l'une à l'autre, les pattes restent d'accord
  const cad = rW / dW * (1 - wR) + (TROTC.cad(s) * (1 - wG) + rR / dR * wG) * wR * (1 - .75 * FR.w * FR.a); // cycles par seconde
  CLIP.ph = ((CLIP.ph || 0) + dt * cad) % 1;
  CLIP.t.idle += dt; CLIP.t.walk = CLIP.ph * dW; CLIP.t.run = CLIP.ph * dR;
  clipSample('idle', CLIP.t.idle, CLIP_P.idle); clipSample('walk', CLIP.t.walk, CLIP_P.walk); clipSample('run', CLIP.t.run, CLIP_P.run); clipSample('trot', CLIP.ph, CLIP_P.trot);
  clipAmp('walk', CLIP_P.walk, 1 + (CLIP.amp - 1) * (1 - wR)); clipAmp('run', CLIP_P.run, CLIP.amp);
  const q = new THREE.Quaternion();
  for (const n in CLIP_P.walk) {
    q.copy(CLIP_P.idle[n] || CLIP_P.walk[n]).slerp(CLIP_P.walk[n], wW); if (CLIP_P.run[n]) q.slerp(_clq3.copy(CLIP_P.trot[n]).slerp(CLIP_P.run[n], wG), wR);
    B[n].quaternion.slerp(q, CLIP.w);
  }
  { // au trot, le dos est souple : il se creuse quand une paire de pattes porte, s'arrondit entre deux appuis (l'avant un peu après l'arrière) ; la tête reste stable
    const w = wR * (1 - wG) * CLIP.w * Math.min(1, s / 5), h = CLIP.ph - CLIP.list.trot.ctr[0], o = r => -Math.cos(4 * Math.PI * h - r) * TROTC.ondule * w, c = Math.sin(2 * Math.PI * h) * TROTC.cote * w;
    const a = o(0), b = o(.5), d = o(1); B.hips.rotateX(-a * .5); B.spine1.rotateX(a); B.spine_03.rotateX(b); B.chest.rotateX(d * .6);
    B.spine1.rotateY(c); B.chest.rotateY(-c); B.neck1.rotateX(-(a * .5 + b + d * .6) * .6); B.head.rotateX(-(a * .5 + b + d * .6) * .4);
  }
  for (const n in cClav0) B[n].position.y += (cClav0[n] - B[n].position.y) * CLIP.w;
  // calage au sol, mesuré à chaque image sur les pieds de l'animation : le corps descend jusqu'à ce que les deux
  // pieds les plus bas touchent le sol ; l'IK ne fait ensuite que sortir du sol un pied qui s'y enfoncerait
  // (les pattes gardent exactement le mouvement de l'animation)
  if (ground === null) return;
  chatIn.updateMatrixWorld(true);
  const fh = i => (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S;
  const need = CLIP_FEET.map((n, i) => ground + fh(i) - B[n].getWorldPosition(new V3()).y).sort((x, y) => y - x);
  // en course, la hauteur du corps est lissée (il ne s'abaisse plus pour coller deux pattes au sol) et il rebondit à chaque foulée
  const cR = clipEntre(CLIP.list.trot, CLIP.list.run, wG), kR = wR * CLIP.w; CLIP.hy = CLIP.hy === undefined || kR < .02 ? need[1] : CLIP.hy + (need[1] - CLIP.hy) * Math.min(1, dt * 5);
  const reb = -APPUI.rebond * Math.cos(2 * Math.PI * (CLIP.ph - cR.ctr[0])) * Math.min(1, sPl / 20) * wG - TROTC.rebond * Math.cos(4 * Math.PI * (CLIP.ph - cR.ctr[0])) * (1 - wG) - TROTC.bas * (1 - wG); // (au trot, il rebondit à chaque paire de pattes)
  chatIn.position.y += (need[1] * (1 - wR) + (CLIP.hy + reb) * wR) / chatIn.parent.getWorldScale(new V3()).y * CLIP.w; chatIn.updateMatrixWorld(true);
  if (kR > .02) { // au galop, le poitrail plongeait jusqu'à poser les coudes : on réduit ce mouvement, autour de la hanche ; au trot, il est un peu relevé
    const hy = B.hips.getWorldPosition(new V3()), S = B['frontUpr.L'].getWorldPosition(new V3()).add(B['frontUpr.R'].getWorldPosition(_cv)).multiplyScalar(.5), e = S.y - ground - AVANT.epaule;
    const P = (e * (1 - AVANT.dos) * wG - AVANT.releve * (1 - wG)) / Math.max(.4, S.dot(catHead) - hy.dot(catHead)) * kR;
    chatIn.quaternion.premultiply(_pq.setFromAxisAngle(CAT_PITCH_AX, P)); B.neck1.rotateX(-P * .5); B.head.rotateX(-P * .4); chatIn.updateMatrixWorld(true);
    chatIn.position.y += (hy.y - B.hips.getWorldPosition(S).y) / chatIn.parent.getWorldScale(_pu).y; chatIn.updateMatrixWorld(true);
  }
  if (kR > .02) clipAppuis(cR, sPl / cad, kR, ground, fh, wG);
  if (wW * CLIP.w > .02) clipAvant(dt, clipEntre(CLIP.list.walk, cR, wR), sPl / cad, wR, wG, wW * CLIP.w, ground, fh);
  for (let i = 0; i < 4; i++) {
    const f = B[CLIP_FEET[i]], T = f.getWorldPosition(new V3());
    if (T.y >= ground + fh(i) - .002) continue;
    T.y = ground + fh(i);
    const pole = B[CF_LWR[i]].getWorldPosition(new V3()).sub(B[CF_UPR[i]].getWorldPosition(new V3())); // (le genou garde son plan de pliage)
    cIk(B[CF_UPR[i]], B[CF_LWR[i]], f, T, pole, CLIP.w);
  }
}

// ---- saut fait dans Blender (outils/blender/saut.py), joué par phases sur le vrai saut du jeu (24 images/s) :
// détente au décollage (images 9→12, étiré, puis →17), en l'air pattes rentrées (17), pattes tendues en retombant (→23), réception (23→36)
const SAUT = { up: 9, land: 9, was: true, w: 0, f: 0 }, SAUT_P = {};
// pattes pendant le vol. L'animation de Blender ramenait l'épaule en avant et pliait le coude à l'envers : ça faisait une bosse
// devant le poitrail. Ici les pattes avant sont ramenées sous le ventre, le poitrail reste lisse ; puis il se tend vers le sol en retombant.
const VOL = {
  monte: { f: [.28, .15, .62], fR: [.08, .2, .6], r: [-.45, 1.0, -.7], rR: [-.3, .85, -.6] },
  tombe: { f: [-.45, .05, .1], fR: [-.35, .05, .1], r: [-.3, .4, -.35], rR: [-.3, .4, -.35] },
};
const VOL_OS = [['frontUpr.L', 'f', 0], ['frontLwr.L', 'f', 1], ['frontHorselink.L', 'f', 2], ['frontUpr.R', 'fR', 0], ['frontLwr.R', 'fR', 1], ['frontHorselink.R', 'fR', 2],
  ['rearLeg.L_01', 'r', 0], ['rearLwr.L', 'r', 1], ['rearHorselink.L', 'r', 2], ['rearLeg.R_01', 'rR', 0], ['rearLwr.R', 'rR', 1], ['rearHorselink.R', 'rR', 2]];
function clipSaut(dt, air, grounded, vy) {
  if (!CLIP.on || !CLIP.list.saut) return;
  if (SAUT.was && !grounded && vy > 5) SAUT.up = 0;      // il vient de décoller
  if (!SAUT.was && grounded) SAUT.land = 0;              // il vient de se poser
  SAUT.was = grounded; SAUT.up += dt; SAUT.land += dt;
  const c01 = x => Math.min(1, Math.max(0, x));
  let want = 0;
  if (air) { want = 1; SAUT.f = SAUT.up < .25 ? 9 + 3 * SAUT.up / .25 : SAUT.up < .45 && vy > 0 ? 12 + 5 * (SAUT.up - .25) / .2 : vy > 0 ? 17 : 17 + 6 * c01(-vy / 10); } // (bond : il reste étiré ~0,25 s, comme l'ancien)
  // (la réception est faite dans chatRecoit : l'avant d'abord, puis l'arrière)
  SAUT.w += (want - SAUT.w) * Math.min(1, dt * (T - FIG.fin < .4 ? 7 : T - AIR.k < .5 ? 5 + 18 * (T - AIR.k) : 14)); if (SAUT.w < .01) return;
  clipSample('saut', Math.min(SAUT.f, 35.9) / 24, SAUT_P);
  // de la détente (image 12) aux pattes rentrées (17), puis tendues (23)
  const kv = c01((SAUT.f - 12) / 5), kt = c01((SAUT.f - 17) / 6), wob = Math.sin(T * 5) * .06 * kv * (1 - kt); // (il pédale un peu dans le vide)
  if (kv > 0) for (const [n, m, i] of VOL_OS) if (SAUT_P[n]) SAUT_P[n].slerp(_pq.setFromAxisAngle(CAT_PITCH_AX, VOL.monte[m][i] + (VOL.tombe[m][i] - VOL.monte[m][i]) * kt + (i ? 0 : m.length > 1 ? -wob : wob)), kv);
  for (const n of CP_BONES.concat(['neck1', 'head'])) if (SAUT_P[n]) chatBones[n].quaternion.slerp(SAUT_P[n], SAUT.w);
}
