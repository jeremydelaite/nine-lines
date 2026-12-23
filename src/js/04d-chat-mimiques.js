// ---------- mimiques du modèle : visage (paupières, gueule), assis, toilette, sieste ----------
// durée des entrées et sorties (s) : s'asseoir prend plus de temps que tourner la tête
const mimE = m => m ? cSmooth(Math.max(0, Math.min(1, ...[m.t, m.d - m.t].map(x => x / (/^(sit|lick|groom|petrit)$/.test(m.k) ? .6 : m.k === 'dort' ? 1.2 : .4))))) : 0;
const MIM = { cli: 2, cliT: 9, lid: 0, dort: 0, le: 0, lk: '', lt: 0 }; // le, lk, lt : patte levée (hauteur, mimique, instant), gardés pour la reposer en douceur si on l'interrompt
const MIM_DORT = { 'frontUpr.L': -1.0, 'frontLwr.L': 2.0, 'frontHorselink.L': -.9, 'frontUpr.R': -.9, 'frontLwr.R': 2.0, 'frontHorselink.R': -.9,
  'rearLeg.L_01': -1.3, 'rearLwr.L': 2.1, 'rearHorselink.L': -1.4, 'rearLeg.R_01': -1.3, 'rearLwr.R': 2.1, 'rearHorselink.R': -1.4 };
// visage : il cligne de temps en temps ; les mimiques ferment les yeux et ouvrent la gueule
function chatVisage(dt, st) {
  const m = st.mimic, e = mimE(m); let lid = 0;
  if (m) {
    if (m.k === 'yawn') lid = Math.min(1, mouthK * 1.3);
    else if (m.k === 'lick') lid = .6 * e; else if (m.k === 'groom') lid = .85 * e; else if (m.k === 'stretch') lid = .9 * e; else if (m.k === 'dort') lid = MIM.dort; else if (m.k === 'petrit') lid = .8 * e;
    else if (m.k === 'sit') lid = .9 * Math.max(0, Math.sin((m.t - 1.6) * 1.3)) * e; // le « bisou » du chat : il ferme lentement les yeux
  }
  MIM.lid += (lid - MIM.lid) * Math.min(1, dt * 10);
  MIM.cliT += dt; if ((MIM.cli -= dt) < 0) { MIM.cli = 2 + Math.random() * 4.5; MIM.cliT = 0; }
  const cl = MIM.cliT < .2 ? Math.sin(Math.PI * MIM.cliT / .2) : 0;
  cFace.lid.value = Math.max(MIM.lid, cl, .35 * AIR.pq); // (il plisse les yeux en plongée)
  cFace.jaw.value = Math.max(mouthK, .3 * cBite); // (gueule entrouverte sur la laine)
}
// assis comme un vrai chat : la croupe au sol, le talon et le pied à plat sous lui, le genou relevé contre le flanc, le dos en pente.
// hanche : hauteur de l'articulation ; talon, pied : [écart, hauteur, devant] ; k : 0 debout, 1 assis
const ASSIS = { hanche: .17, talon: [.16, .06, .06], pied: [.17, 0, .26], tasse: .3, ventre: .35, avance: .05, tendu: .93,
  dos: { spine1: .25, spine_03: .25, chest: .15 }, cou: { neck_01: .35, neck1: .3, head: .35 },
  queue: [[.2, .08, -.4], [.36, .06, -.26], [.4, .06, -.04], [.36, .06, .16], [.24, .06, .34]] }; // tendu : pattes avant droites, c'est ce qui monte les épaules ; dos : il s'arrondit (rad) ; cou : qui redresse la tête (parts) ; queue : son chemin au sol, de la croupe aux pattes avant [gauche, haut, devant]
// avance : le corps vient au-dessus des pattes avant ; tasse : le dos se tasse (part de la longueur entre bassin et épaules), sinon il s'assoit trop couché ; ventre : part de la peau du ventre qui suit le corps au lieu des pattes avant
const DEBOUT = []; // debout, où sont le pied, le talon et le genou arrière (depuis le chat) : il s'assoit en partant de là, et y revient
function noteDebout() { const W = n => chatBones[n].getWorldPosition(new V3()).sub(p); for (let i = 2; i < 4; i++) DEBOUT[i - 2] = [CF[i], 'rearHorselink.' + (i === 2 ? 'L' : 'R'), CF_LWR[i], CF_UPR[i]].map(W); }
const DOS = {}; // longueurs du dos au repos
function dosTasse(k) { for (const n of ['spine_03', 'chest']) { const b = chatBones[n]; b.position.copy(DOS[n] || (DOS[n] = b.position.clone())).multiplyScalar(1 - ASSIS.tasse * k); } }
function chatAssis(k, buste) { // buste : ce que fait le haut du corps, avant de poser les pattes arrière
  if (k < .01) return; const B = chatBones, g = p.y - 1, W = n => B[n].getWorldPosition(new V3());
  dosTasse(k); let rond = 0; for (const n in ASSIS.dos) { B[n].rotateX(ASSIS.dos[n] * k); rond += ASSIS.dos[n] * k; } hero.updateMatrixWorld(true);
  const mid = (a, b) => W(a).add(W(b)).multiplyScalar(.5), E = mid(CF_UPR[0], CF_UPR[1]), H = mid(CF_UPR[2], CF_UPR[3]);
  const F = E.clone().sub(H).setY(0).normalize(), S = new V3(F.z, 0, -F.x); // l'avant et la gauche du corps
  // il bascule autour des épaules jusqu'à ce que la croupe touche le sol
  { const a_ = W(CF_UPR[0]), b_ = W(CF_LWR[0]), c_ = W(CF[0]), haut = g + (cHome[0].y - CHAT_MODELE.ymin) * CHAT_S + ASSIS.tendu * (a_.distanceTo(b_) + b_.distanceTo(c_)), dy = (haut - E.y) * k; hero.position.y += dy; E.y += dy; H.y += dy; } // les épaules montent : pattes avant droites
  const R = Math.hypot(E.y - H.y, E.clone().sub(H).dot(F)), as = y => Math.asin(Math.min(.95, Math.max(-.95, y / R))), h0 = k < 1 && DEBOUT[0] ? DEBOUT[0][3].y + 1 : ASSIS.hanche, a = as(E.y - g - h0 - (ASSIS.hanche - h0) * k) - as(E.y - H.y); // (la croupe descend de sa hauteur debout jusqu'au sol)
  chatIn.quaternion.premultiply(_pq.setFromAxisAngle(CAT_PITCH_AX, -a)); hero.updateMatrixWorld(true);
  hero.position.add(E.sub(mid(CF_UPR[0], CF_UPR[1]))).addScaledVector(F, buste ? 0 : ASSIS.avance * k); // (autour des épaules ; à l'accueil il n'avance pas : la pelote est juste devant)
  for (const n in ASSIS.cou) B[n].rotateX((a - rond) * ASSIS.cou[n]); if (buste) buste(); hero.updateMatrixWorld(true);
  for (let i = 2; i < 4; i++) {
    const c = i === 2 ? 1 : -1, cote = i === 2 ? 'L' : 'R', hk = B['rearHorselink.' + cote], ft = B[CF[i]], fh = (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S;
    const lieu = ([l, h, d], y) => p.clone().addScaledVector(S, l * c).addScaledVector(F, d).setY(g + y + h);
    const D = k < 1 ? DEBOUT[i - 2] : null, P = lieu(ASSIS.pied, fh), T_ = lieu(ASSIS.talon, 0), pole = F.clone().addScaledVector(Y, .9).addScaledVector(S, .25 * c); // genou devant et en haut
    if (D) { P.lerp(D[0].clone().add(p), 1 - k); T_.lerp(D[1].clone().add(p), 1 - k); pole.normalize().lerp(D[2].clone().sub(D[3]).normalize(), 1 - Math.min(1, k * 2)); }
    T_.sub(P).setLength(hk.getWorldPosition(_ca).distanceTo(ft.getWorldPosition(_cb))).add(P); // (le pied garde sa longueur : il reste posé pendant le mouvement)
    cIk(B[CF_UPR[i]], B[CF_LWR[i]], hk, T_, pole, 1);
    const o = hk.getWorldPosition(new V3()), q = new THREE.Quaternion().setFromUnitVectors(ft.getWorldPosition(new V3()).sub(o).normalize(), P.sub(o).normalize());
    q.multiply(hk.getWorldQuaternion(new THREE.Quaternion())); hk.quaternion.copy(hk.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); hk.updateMatrixWorld(true);
    { const w = Math.min(1, k * 5); cPaw(ft, F, Y, 0, w); B['rearToe.' + cote].quaternion.slerp(_pq.identity(), w); } // (à plat dès le début)
  }
}
// assis, les pattes avant s'ouvrent sous le corps : la peau du ventre et du poitrail ne les suit qu'en partie, sinon elle pend
function ventreAssis(i, k) { const A = chatBones['appui.' + (i ? 'R' : 'L')]; if (A) { A.quaternion.identity().slerp(_pq.copy(chatBones[CF_UPR[i]].quaternion).invert(), ASSIS.ventre * k); A.updateMatrixWorld(true); } }
// le geste part de l'omoplate : elle pivote d'une partie du mouvement et emmène l'articulation du bras. G : appui de la patte, T : où elle va
const OMO = { part: .5, max: .6, repos: {}, suit: .3, haut: .5, pose: [new THREE.Matrix4(), new THREE.Matrix4()], peau: [new THREE.Matrix4(), new THREE.Matrix4()] }; // suit, haut : part du mouvement que suivent le poitrail et le sommet de l'épaule
function omoplate(i, G, T, w = 1) {
  const B = chatBones, c = B['clavicle.' + (i ? 'R' : 'L')], J = B[CF_UPR[i]].getWorldPosition(new V3());
  OMO.pose[i].copy(B[CF_UPR[i]].matrixWorld); OMO.peau[i].copy((B['appui.' + (i ? 'R' : 'L')] || B[CF_UPR[i]]).matrixWorld); // (le bras et la peau du poitrail, patte posée)
  const q = new THREE.Quaternion().setFromUnitVectors(G.clone().sub(J).normalize(), T.clone().sub(J).normalize()), an = 2 * Math.acos(Math.min(1, Math.abs(q.w))), r = new THREE.Quaternion().slerp(q, Math.min(OMO.part, OMO.max / Math.max(an, .01)) * w); // (jamais plus de max rad)
  r.multiply(c.getWorldQuaternion(q)); c.quaternion.copy(c.parent.getWorldQuaternion(q).invert().multiply(r)); c.updateMatrixWorld(true);
}
// patte levée : la peau du poitrail reste où elle était patte posée, celle du sommet de l'épaule fait la moitié du chemin
function peauEpaule(i, suit) {
  const B = chatBones, u = B[CF_UPR[i]], c = i ? 'R' : 'L', A = B['appui.' + c], H = B['haut.' + c]; if (!A) return; u.updateMatrixWorld(true);
  const I = u.matrixWorld.clone().invert(), P_ = new V3(), q = new THREE.Quaternion(), e = new V3(), q0 = A.quaternion.clone();
  I.clone().multiply(OMO.peau[i]).decompose(P_, q, e); A.position.copy(P_).multiplyScalar(1 - suit); A.quaternion.copy(q0).slerp(q, 1 - suit);
  I.multiply(OMO.pose[i]).decompose(P_, q, e); H.quaternion.identity().slerp(q, 1 - OMO.haut); A.updateMatrixWorld(true); H.updateMatrixWorld(true);
}
// oriente une patte avant levée (f : vers les griffes, n : le dessus) : la rotation se répartit de l'épaule au poignet, sinon la peau se tord
const POIGNET = 1.05; // pli maximal du poignet (rad)
function patteOriente(i, f, n, w, suit = OMO.suit, pli = POIGNET) { // suit : 1 = la peau du poitrail suit la patte
  if (w < .01) return; const B = chatBones, b = B[CF[i]], up = B[CF_UPR[i]], lw = B[CF_LWR[i]], q = new THREE.Quaternion();
  const tourne = (os, part) => { // autour de l'axe (os -> patte) : la patte ne se déplace pas
    const ax = b.getWorldPosition(new V3()).sub(os.getWorldPosition(new V3())).normalize(), plat = v_ => v_.addScaledVector(ax, -v_.dot(ax)), av = plat(new V3(0, 0, 1).applyQuaternion(_pq.setFromAxisAngle(Y, cYaw)).applyQuaternion(lw.getWorldQuaternion(q))), but = plat(n.clone().multiplyScalar(1));
    if (av.length() < .15 || but.length() < .15) return; av.normalize(); but.normalize();
    const an = Math.atan2(new V3().crossVectors(av, but).dot(ax), av.dot(but)) * part * w;
    _pq.setFromAxisAngle(ax, an).multiply(os.getWorldQuaternion(q)); os.quaternion.copy(os.parent.getWorldQuaternion(q).invert().multiply(_pq)); os.updateMatrixWorld(true);
  };
  { const a = up.getWorldPosition(new V3()), b_ = lw.getWorldPosition(new V3()), c = b.getWorldPosition(new V3()), droit = a.distanceTo(c) / (a.distanceTo(b_) + b_.distanceTo(c)); // (jambe pliée : tourner le bras déplacerait le coude)
    tourne(up, .3 * cSmooth(Math.min(1, Math.max(0, (droit - .65) / .2)))); tourne(lw, .85); }
  const q0 = b.quaternion.clone(); cPaw(b, f, n, 0, 1); const an = 2 * Math.acos(Math.min(1, Math.abs(b.quaternion.w)));
  if (an > pli) b.quaternion.copy(new THREE.Quaternion().slerp(b.quaternion, pli / an)); // (au repos : identité)
  if (w < 1) { q.copy(b.quaternion); b.quaternion.copy(q0).slerp(q, w); } b.updateMatrixWorld(true); if (suit < 1) peauEpaule(i, suit);
}
// patte avant levée vers un point : i = 0 gauche, 1 droite ; f : direction des griffes ; n : vers l'extérieur de la surface touchée
function mimPatte(i, T, pole, f, n, w) { const B = chatBones, G = B[CF[i]].getWorldPosition(new V3()); // (elle part du sol et y revient, bien pliée)
  T.sub(G).multiplyScalar(w).add(G); T.addScaledVector(catHead, .1 * Math.sin(Math.PI * w)); n = Y.clone().lerp(n, w).normalize(); f = catHead.clone().lerp(f, w);
  pole = catHead.clone().negate().lerp(pole.normalize(), w).addScaledVector(new V3(catHead.z, 0, -catHead.x), (i ? -.8 : .8) * Math.sin(Math.PI * w)); // le coude, derrière au sol, passe par le côté pour venir devant
  w = Math.min(1, w * 8); omoplate(i, G, T); cIk(B[CF_UPR[i]], B[CF_LWR[i]], B[CF[i]], T, pole, w); patteOriente(i, f, n, w, TOIL.suit); }
// il pétrit : tapi de l'avant, les yeux mi-clos, il pousse le sol d'une patte puis de l'autre ; l'épaule qui pousse descend, l'autre remonte.
// cad : rythme (rad/s) ; bas, nez : corps abaissé et penché ; devant, ecart : où se posent les pattes ; leve : hauteur de la patte ; epaule : roulis du poitrail
const PETRIT = { cad: 5.2, bas: .03, nez: .05, devant: .2, ecart: .11, leve: .13, epaule: .13 };
function petrir(e, t) {
  if (e < .01) return; const B = chatBones, g = p.y - 1, F = catHead, S = new V3(F.z, 0, -F.x), Q = PETRIT, sc = chatIn.parent.getWorldScale(_pu).y;
  chatIn.updateMatrixWorld(true); const G = CF.map((n, i) => B[n].getWorldPosition(new V3()).setY(g + (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S)), s = Math.sin(t * Q.cad);
  chatIn.position.y -= Q.bas * e / sc; chatIn.quaternion.premultiply(_pq.setFromAxisAngle(CAT_PITCH_AX, Q.nez * e));
  B.chest.rotateZ(s * Q.epaule * e); B.neck_01.rotateZ(-s * Q.epaule * .7 * e); B.head.rotateX(-Q.nez * .6 * e); chatIn.updateMatrixWorld(true);
  for (let i = 0; i < 4; i++) {
    const c = i % 2 ? -1 : 1, up = B[CF_UPR[i]], lw = B[CF_LWR[i]], T_ = G[i]; let haut = 0;
    if (i < 2) { // la patte se lève et recule un peu, se repose devant, puis appuie longuement
      const u = ((t * Q.cad / (2 * Math.PI) + (i ? .5 : 0)) % 1 + 1) % 1, l = u < .45 ? Math.sin(Math.PI * u / .45) : 0; haut = l;
      const J = up.getWorldPosition(new V3()).sub(p); T_.lerp(p.clone().addScaledVector(F, J.dot(F) + Q.devant - .07 * l).addScaledVector(S, c * Q.ecart).setY(T_.y + Q.leve * l), e);
    }
    cIk(up, lw, B[CF[i]], T_, i < 2 ? F.clone().multiplyScalar(-1).addScaledVector(S, c * .35) : lw.getWorldPosition(new V3()).sub(up.getWorldPosition(new V3())), 1);
    cPaw(B[CF[i]], F, Y, i < 2 ? .75 * haut * e : 0, Math.min(1, e * 4)); // (en l'air, la patte se replie, griffes vers le bas)
  }
}
const TOIL = { cote: .15, haut: .06, course: .16, devant: .12, dos: .6, suit: .75 }; // toilette : où passe la patte, depuis la tête
function chatMimiques(dt, st) {
  const B = chatBones, m = st.mimic, g = p.y - 1, fh = i => (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S;
  for (const n of ['clavicle.L', 'clavicle.R']) B[n].quaternion.slerp(OMO.repos[n] || (OMO.repos[n] = B[n].quaternion.clone()), 1 - CLIP.w); // (l'omoplate repart du repos, sauf quand la démarche la bouge : la patte est déjà posée)
  for (const n of ['appui.L', 'appui.R', 'haut.L', 'haut.R']) if (B[n]) { B[n].position.set(0, 0, 0); B[n].quaternion.identity(); }
  dosTasse(0);
  const s = m && m.k === 'accueil' ? 0 : st.sitK, F = catHead;
  if (m && (m.k === 'lick' || m.k === 'groom')) { MIM.le = mimE(m); MIM.lk = m.k; MIM.lt = m.t; } else { MIM.le = grounded ? Math.max(0, MIM.le - dt * 5) : 0; MIM.lt += dt; }
  if (mode === 'menu' && m && m.k === 'accueil') { chatJoue(ACCU.t, dt); return; }
  const e = cSmooth(MIM.le), leve = e > .01 ? (MIM.lk === 'lick' ? 1 : 0) : -1; // patte occupée
  if (s <= .01 && grounded && mode === 'play' && !MIM.dort) { chatIn.updateMatrixWorld(true); noteDebout(); }
  if (s > .01 && grounded) { // assis : les pattes restent posées, même en s'asseyant et en se relevant
    const w = Math.min(1, s * 4); chatIn.updateMatrixWorld(true);
    const G = [0, 1].map(i => { const q = B[CF[i]].getWorldPosition(new V3()), y0 = g + fh(i); q.y += (y0 - q.y) * (q.y < y0 ? 1 : w); return q; });
    chatAssis(s);
    for (let i = 0; i < 2; i++) { cIk(B[CF_UPR[i]], B[CF_LWR[i]], B[CF[i]], G[i], F.clone().multiplyScalar(-1), 1); cPaw(B[CF[i]], F, Y, 0, w); ventreAssis(i, s); }
  }
  if (m && m.k === 'petrit' && grounded) petrir(mimE(m), m.t);
  if (leve >= 0) {
    chatIn.updateMatrixWorld(true);
    const i = leve, S = new V3(F.z, 0, -F.x); { const J = B[CF_UPR[i]].getWorldPosition(new V3()).sub(B.chest.getWorldPosition(new V3())); if (J.dot(S) < 0) S.negate(); }
    if (MIM.lk === 'lick') { // la patte pliée devant la gueule, il la lèche à petits coups
      const M = mouthTip.getWorldPosition(new V3());
      mimPatte(i, M.addScaledVector(F, .1).addScaledVector(Y, -.1 + .035 * Math.sin(MIM.lt * 9)).addScaledVector(S, .03), F.clone().addScaledVector(Y, -.8).addScaledVector(S, .5), Y.clone().addScaledVector(S, -.5).addScaledVector(F, -.2), S.clone().addScaledVector(F, -TOIL.dos).normalize(), e);
    } else { // toilette : la patte passe de l'oreille à la joue, coude devant et en bas, il se frotte avec l'intérieur du poignet, patte repliée vers la tête
      const H = B.head.getWorldPosition(new V3()), u = .5 - .5 * Math.cos(MIM.lt * 5.2), o = TOIL;
      mimPatte(i, H.addScaledVector(S, o.cote - .05 * u).addScaledVector(Y, o.haut - o.course * u).addScaledVector(F, o.devant + .06 * u), F.clone().addScaledVector(Y, -.5).addScaledVector(S, .55), Y.clone().addScaledVector(S, -.6 - .4 * u).addScaledVector(F, -.2), S.clone().addScaledVector(F, -TOIL.dos).normalize(), e);
    }
  }
  // sieste : il se couche, se roule en boule, le nez contre la queue, et respire lentement
  const on = m && m.k === 'dort' && grounded;
  MIM.dort += ((on ? 1 : 0) - MIM.dort) * Math.min(1, dt * (on ? 1.4 : 8)); if (MIM.dort < .005) { MIM.dort = 0; return; }
  const d = cSmooth(Math.min(1, MIM.dort * 1.03)), res = Math.sin(T * 1.7) * .03, Q = BOULE;
  const appui = [0, 1].map(i => { const q = B[CF[i]].getWorldPosition(new V3()); q.y = Math.max(q.y, g + fh(i)); return q; }); // d'où partent les pattes avant
  for (const n in MIM_DORT) B[n].quaternion.slerp(_pq.setFromAxisAngle(CAT_PITCH_AX, MIM_DORT[n]), d);
  chatIn.quaternion.premultiply(_pq.setFromAxisAngle(CAT_PITCH_AX, -Q.leve * d)).premultiply(_pq.setFromAxisAngle(Y, -1.05 * d));
  for (const n in Q.dos) { const [y, x] = Q.dos[n]; B[n].rotateY(y * d); B[n].rotateX((x + (n === 'spine_03' ? res : 0)) * d); }
  hero.updateMatrixWorld(true);
  // il repose sur le ventre : la peau est à Q.sous[os] sous chaque os
  const bas = Math.min(...Object.keys(Q.sous).map(n => B[n].getWorldPosition(_ca).y - Q.sous[n]));
  hero.position.y += (g - bas + res * .3) * d; hero.updateMatrixWorld(true);
  // pattes avant repliées sous lui : le coude au sol derrière l'épaule, contre les côtes, l'avant-bras à plat, les pattes sous le menton
  const Je = [0, 1].map(i => B[CF_UPR[i]].getWorldPosition(new V3())), ep = Je[0].clone().sub(Je[1]).setY(0).normalize(); // l'axe des épaules
  const av = new V3().crossVectors(ep, Y).setY(0).normalize(); { const h = B.head.getWorldPosition(new V3()).sub(Je[0].clone().add(Je[1]).multiplyScalar(.5)).setY(0).normalize(); if (av.dot(h) < 0) av.negate(); av.lerp(h, Q.menton).normalize(); }
  for (let i = 0; i < 2; i++) {
    const f = B[CF[i]], c = i ? -1 : 1, G = appui[i].lerp(Je[i].clone().addScaledVector(av, Q.avance[i]).addScaledVector(ep, -c * Q.serre).setY(g + fh(i)), d);
    for (let o = .15; o < 3; o += .25) { // le coude s'écarte juste assez pour ne pas passer sous le sol
      cIk(B[CF_UPR[i]], B[CF_LWR[i]], f, G, av.clone().multiplyScalar(-1).addScaledVector(ep, c * o), 1); if (B[CF_LWR[i]].getWorldPosition(_ca).y > g + .055) break;
    }
    patteOriente(i, F.clone().lerp(av, d).normalize(), Y, Math.min(1, d * 4), 1, 1.5);
  }
  for (let i = 2; i < 4; i++) { // aucune patte sous le sol
    const f = B[CF[i]], G = f.getWorldPosition(new V3()); if (G.y > g + fh(i) * .8) continue;
    G.y = g + fh(i) * .8; cIk(B[CF_UPR[i]], B[CF_LWR[i]], f, G, B[CF_LWR[i]].getWorldPosition(new V3()).sub(B[CF_UPR[i]].getWorldPosition(new V3())), 1);
  }
}
// position en boule. leve : le poitrail relevé (rad) ; dos : [enroulé, penché] par os ; sous : épaisseur du corps sous l'os ;
// avance : pattes avant devant l'épaule ; serre : vers l'autre patte ; menton : 0 dans l'axe du poitrail, 1 vers la tête ; queue : le chemin qu'elle suit au sol, de la croupe au museau [gauche, haut, devant]
const BOULE = { leve: .3, dos: { spine1: [.68, 0], spine_03: [.6, 0], chest: [.55, 0], neck_01: [.6, .7], neck1: [.4, .35], head: [.4, .1] },
  sous: { hips: .12, chest: .3, spine_03: .28 }, avance: [.2, .2], serre: .02, menton: .5,
  queue: [[.32, .17, -.32], [.44, .07, -.2], [.46, .06, -.02], [.4, .06, .16], [.26, .06, .3]] };
// au sol, la queue se pose et s'allonge au lieu de passer au travers (assis surtout)
function queueSol(i, os, dir) {
  const n = os.children[0], L = n.position.length() * CHAT_S * (i === CHAT_TAIL.length - 1 ? 2 : 1), o = os.getWorldPosition(new V3()), y = (p.y - 1 + .06 - o.y) / L; // y : pente la plus basse permise
  if (dir.y >= y) return;
  const m = Math.min(.95, y), h = Math.hypot(dir.x, dir.z), k = Math.sqrt(1 - Math.min(1, m * m));
  if (h < .05) dir.set(-catHead.x * k, m, -catHead.z * k); else dir.set(dir.x / h * k, m, dir.z / h * k);
}
// la direction d'un os de la queue pendant la sieste, ou assis : vers l'étape suivante du chemin, depuis là où il est vraiment
function queueBoule(i, os, dir) {
  const as = grounded ? cSmooth(Math.min(1, sitS)) : 0; if (MIM.dort < .01 && as < .01) return; const Q = MIM.dort < .01 ? ASSIS.queue : BOULE.queue, e = Q[Math.min(i, Q.length - 1)], F = catHead, o = os.getWorldPosition(new V3());
  const t = p.clone().addScaledVector(new V3(F.z, 0, -F.x), e[0]).addScaledVector(F, e[2]).setY(p.y - 1 + e[1]).sub(o).normalize();
  dir.lerp(t, Math.max(as, cSmooth(Math.min(1, MIM.dort * 1.03)))).normalize();
}
// ---- écran d'accueil : assis, il joue avec sa pelote. La jambe reste tendue et part de l'épaule : la patte passe à l'extérieur de la
// pelote, la tapote par le côté, coussinets contre la laine, puis la pousse vers l'autre patte et se repose.
// Clés : [instant (s), position, état] ; état : 0 posée à plat, 1 sur la tranche, coussinets tournés vers la pelote.
const JEU = { vrille: 1.1, dessus: 4, penche: .3, contact: .06, raide: .85, suivi: 0, act: 0, tendu: [1, 1] };
function chatJoue(t, dt) {
  const B = chatBones, F = ACCU.face, S = ACCU.side, g = p.y - 1, a = accPhase(t), c01 = x => cSmooth(Math.min(1, Math.max(0, x)));
  chatIn.updateMatrixWorld(true);
  const G = [0, 1].map(i => { const q = B[CF[i]].getWorldPosition(new V3()); q.y = g + (cHome[i].y - CHAT_MODELE.ymin) * CHAT_S; return q; }); // les appuis
  const tau = a.s, rho = a.D - a.s, lev = .82 + .3 * a.tapes; // depuis le dernier coup, avant le prochain, et quand la patte se lève
  JEU.suivi += (accX - JEU.suivi) * Math.min(1, dt * 8); JEU.act += ((rho < lev || tau < .3 ? 1 : .35) - JEU.act) * Math.min(1, dt * 6);
  const tw = JEU.suivi * JEU.vrille, pn = JEU.penche * JEU.act; // le buste se tourne et se penche vers la pelote
  chatAssis(1, () => { B.spine_03.rotateY(tw * .55); B.chest.rotateY(tw * .45); B.spine_03.rotateX(pn * .6); B.chest.rotateX(pn * .4); B.neck_01.rotateX(-pn * .4); });
  const C = accBall.position, R = ACC_R + JEU.contact;
  for (let i = 0; i < 2; i++) {
    const c = i ? -1 : 1; let J = B[CF_UPR[i]].getWorldPosition(new V3()); const L = J.distanceTo(B[CF_LWR[i]].getWorldPosition(_ca)) + _ca.distanceTo(B[CF[i]].getWorldPosition(_cb));
    const flanc = (e, h = .5) => C.clone().addScaledVector(new V3().addScaledVector(S, .9 * c).addScaledVector(Y, h).addScaledVector(F, -.45).normalize(), R + e); // sur le côté de la pelote, à e de la laine
    const pret = [0, flanc(0), 1], K = [];
    if (a.sgn === c) K.push([-.14, flanc(.16), 1], pret, [.2, flanc(0), 1], [.55, G[i], 0], [9, G[i], 0]); // il pousse, accompagne, repose
    else {
      K.push([-9, G[i], 0], [-lev, G[i], 0], [-lev + .46, flanc(.09), 1]);
      for (let k = 0; k < a.tapes; k++) { const q = -lev + .56 + k * .3; K.push([q, flanc(0), 1], [q + .14, flanc(.09), 1]); }
      K.push([-.14, flanc(.16), 1], pret, [.2, flanc(0), 1]);
    }
    const x = a.sgn === c ? tau : tau - a.D; let j = 0; while (j < K.length - 2 && x > K[j + 1][0]) j++;
    const [t0, P0, e0] = K[j], [t1, P1, e1] = K[j + 1], u = c01((x - t0) / (t1 - t0)), e = e0 + (e1 - e0) * u, T_ = P0.clone().lerp(P1, u);
    if (e0 !== e1) T_.y += .1 * Math.sin(Math.PI * u); // la patte se lève et se pose en arc
    cIk(B[CF_UPR[i]], B[CF_LWR[i]], B[CF[i]], G[i], F.clone().multiplyScalar(-1), 1); ventreAssis(i, 1); omoplate(i, G[i], T_); J = B[CF_UPR[i]].getWorldPosition(new V3());
    for (let n = 0; n < 8; n++) { // la jambe reste tendue (repliée, elle passerait sous le poitrail), et la patte n'entre ni dans la pelote ni dans le sol
      const v_ = T_.clone().sub(J), l = v_.length(); if (l < JEU.raide * L) T_.copy(J).addScaledVector(v_, JEU.raide * L / l);
      if (e > .02) { const d = T_.clone().sub(C), r = d.length(); if (r < R) T_.copy(C).addScaledVector(d, R / r); }
      T_.y = Math.max(T_.y, G[i].y);
    }
    cIk(B[CF_UPR[i]], B[CF_LWR[i]], B[CF[i]], T_, F.clone().multiplyScalar(-1), 1); JEU.tendu[i] = J.distanceTo(T_) / L; JEU['ecart' + i] = T_.distanceTo(C) - R; JEU['rate' + i] = B[CF[i]].getWorldPosition(_ca).distanceTo(T_);
    // le dessus de la patte : vers le ciel (posée), à l'opposé de la pelote (au jeu) ; la patte prolonge la jambe
    const dir = T_.clone().sub(J).normalize(), n = T_.clone().sub(C).normalize().addScaledVector(Y, JEU.dessus).normalize(); // (la patte coiffe le flanc de la pelote)
    if (e > .01) patteOriente(i, F.clone().lerp(dir, e), Y.clone().lerp(n, e).normalize(), 1); else cPaw(B[CF[i]], F, Y, 0, 1);
  }
}
