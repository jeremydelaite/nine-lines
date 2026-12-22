let crouchK = 0;
// --- chat : course à 4 pattes, queue à ressorts, oreilles, mimiques au repos ---
let quadK = 0, quadOn = false, quadLastT = -9, catIdleT = 0, mimic = null, mimicNext = 3.5, earTw = 0, earTwT = 2, tailInit = false;
let hdX = 0, hdY = 0, hdZ = 0, mouthK = 0;
// réception à 4 pattes après une grosse chute, bond de chat au décollage, queue hérissée
// figures de balancement : au creux de chaque passage rapide, il en place une de temps en temps
const SNAP_D = .24, snapEnd = new V3(), snapHand = new V3(); let wasHold = false;
let swPoseK = 0, swTr = null, swTrCd = 0, swPrevVy = 0, catRightChk = 0;
const SW_TRICKS = [['ciseaux', .8, 'HOP-LÀ!'], ['superman', .8, 'WHOOSH!'], ['boule', .7, 'BOING!']];
// vrille de remontée : à chaque balancement, dès que le fil dépasse cet angle en remontant ; elle se finit en l'air après le lâcher
const VRILLE = { cos: Math.cos(.3), vmin: 18 }; let vrFait = false, vrAnc = null;
// ax : axe du tour (x = épaules : + salto avant, - arrière ; y = long du corps : + droite ; z = à plat, comme une toupie) ; tw : tours en plus autour du corps
// corde : commence déjà pendu au fil ; les autres partent au lâcher, quand il a la place de tourner
const VR_TYPES = [
  { nom: 'droite', ax: [0, 1, 0], n: 2, d: .9, pose: 'fleche', corde: true }, { nom: 'gauche', ax: [0, -1, 0], n: 2, d: .9, pose: 'fleche', corde: true },
  { nom: 'avant', ax: [1, 0, 0], n: 1, d: .7, pose: 'boule' }, { nom: 'arriere', ax: [-1, 0, 0], n: 1, d: .75, pose: 'boule' },
  { nom: 'diag-avant-droite', ax: [1, 1, 0], n: 1, d: .75, pose: 'boule' }, { nom: 'diag-avant-gauche', ax: [1, -1, 0], n: 1, d: .75, pose: 'boule' },
  { nom: 'diag-arriere-droite', ax: [-1, 1, 0], n: 1, d: .75, pose: 'boule' }, { nom: 'diag-arriere-gauche', ax: [-1, -1, 0], n: 1, d: .75, pose: 'boule' },
  { nom: 'salto-vrille-droite', ax: [1, 0, 0], n: 1, tw: 1, d: .95, pose: 'fleche' }, { nom: 'salto-vrille-gauche', ax: [1, 0, 0], n: 1, tw: -1, d: .95, pose: 'fleche' },
  { nom: 'toupie', ax: [0, 0, 1], n: 1, d: .75, pose: 'etoile' },
];
for (const t of VR_TYPES) t.axe = new V3(...t.ax).normalize();
const VR_COURT = { nom: 'courte', axe: Y, n: 1, d: .55, pose: 'fleche' }; // peu de temps avant le sol
let vrSac = [], vrDer = null, vrProch = null;
function vrPioche() { // chacune passe une fois avant de revenir, jamais deux fois de suite la même
  if (!vrSac.length) { vrSac = VR_TYPES.slice().sort(() => Math.random() - .5); if (vrSac[vrSac.length - 1] === vrDer) vrSac.reverse(); }
  return vrDer = vrSac.pop();
}
const vrLance = t => { swTr = { k: 'vrille', d: t.d, t: 0, v: t }; vrFait = true; vrProch = null; sfx.spin(); };
// inertie des oreilles et de la queue. vent, frein, choc : angle des oreilles à pleine vitesse, au freinage, élan à la réception ; o : une par oreille (raideur k, frottement f) ; q : queue
const INER = { vent: .8, frein: .38, choc: 13, o: [{ x: 0, v: 0, k: 260, f: 9 }, { x: 0, v: 0, k: 225, f: 8 }], q: 0, qv: 0, qChoc: 11 };
let landT0 = -9, landS = 0; // dernière réception : instant et force (0 à 1)
let figPresse = -9; // instant où une figure doit se terminer vite (sol proche)
let tailPh = 0, tailVy = 0, tailTw = 0, tailYaw = null; const tailB0 = new V3(); // queue : onde, équilibre en l'air, déplacement de sa base
let sitS = 0, zzzT = 0; // assis (lissé) ; ronflements
let catWasG = true, catMinVy = 0, landK = 0, pounceT = -9, puffK = 0, puffSnd = false;
const tailP = [], tailO = [], tailTg = [];
for (let i = 0; i <= TAIL_N; i++) { tailP.push(new V3()); tailO.push(new V3()); tailTg.push(new V3()); }
const tmpV = new V3(), tmpD = new V3(), tmpQ = new THREE.Quaternion();
// mimiques de chat : choisies au hasard selon où il est (au sol, collé au mur, suspendu)
const SIESTE = 18; // secondes sans toucher à rien avant la sieste
const MIMICS = { sol: ['lick', 'yawn', 'look', 'sit', 'stretch', 'groom', 'swish', 'petrit'], mur: ['yawn', 'look', 'swish'], pendu: ['yawn', 'look', 'swish'] };
const anyKey = () => { for (const k in keys) if (keys[k]) return true; return false; };
// ---------- per-frame ----------
const upS = Y.clone(), face = new V3(0, 0, -1), mB = new THREE.Matrix4(), qT = new THREE.Quaternion(), heroQ = new THREE.Quaternion();
let phase = 0, diveChk = 0, diveClear = false, qpS = 1.42;
const QP = 1.42; // bascule du buste d'un chat à 4 pattes
const DOWN = new V3(0, -1, 0), CAT_PITCH_AX = new V3(1, 0, 0);
const lerpA = (o, k, t, a) => { o.rotation[k] += (t - o.rotation[k]) * a; };
function animHero(dt) {
  if (mode !== 'play') chJ = null;
  PELAGE.plancher.value = mode === 'menu' ? PELAGE.accueil : PELAGE.jour + (PELAGE.nuit - PELAGE.jour) * nightAmt; PELAGE.teinte.value = .45 - .25 * nightAmt;
  for (const m of CAT_MATS) m.emissiveIntensity = mode === 'menu' ? .75 : .1 + .9 * nightAmt; // (accueil : souvent à contre-jour, on l'éclaire un peu) // lueur du pelage : surtout la nuit (le jour, il serait délavé)
  // sur un véhicule (voiture, montgolfière, dirigeable) : accroupi, plus bas et plus stable
  const ride = grounded && groundMover && !sliding && Math.hypot(v.x, v.z) < 9;
  crouchK += ((ride ? 1 : 0) - crouchK) * Math.min(1, dt * 10);
  floorEase *= Math.exp(-dt * 14); if (floorEase < .005) floorEase = 0;
  hero.position.copy(p); hero.position.y -= .5 * crouchK + floorEase;
  const hold = anchor || zipHit || (sling && sling.pt);
  const running = wallRun && wallN && !grounded && !hold;
  const swingRun = anchor && !grounded && swingWallN && T - swingWallT < .12; // course sur la façade, accroché à la laine
  const hv = new V3(v.x, 0, v.z), hs = hv.length();
  const upRun = wallUpRun && wallN && !grounded && !hold; // course verticale : les pieds sur le mur, le corps perpendiculaire
  // chute : loin du sol, il s'étale à plat ventre (longue chute) ou pique tête la première (C maintenu) ; il se remet d'aplomb avant de toucher
  if (mode === 'play' && !grounded && !hold && !wallN && !ledge && v.y < (keys.KeyC ? -6 : -20) && flipT <= 0 && spinT <= 0) {
    if ((diveChk = (diveChk + 1) % 3) === 0) { const R = 8 + Math.max(6, -v.y * .4); diveClear = p.y - 1 > R && !raycast(p, DOWN, R); } // (la rue, ou un toit ; à peu près une demi-seconde avant)
  } else diveClear = false;
  const dive = diveClear; if (dive) AIR.k = T; // (dernier instant de chute libre : il se remet d'aplomb sans à-coup)
  // zip (clic droit) : le museau vers la laine, le corps étiré derrière, puis l'élan le fait bondir quand elle lâche
  const zipping = !!(zipHit && !anchor);
  if (zipping && zipHit !== AIR.hit) { AIR.hit = zipHit; AIR.to.copy(zipHit).sub(p).normalize(); } // (gardée du début : il peut dépasser le point d'accroche)
  if (zipping) { AIR.fin = T; if (v.lengthSq() > 1) AIR.dir.copy(v).normalize().addScaledVector(AIR.to, .45).normalize(); }
  const apres = !zipping && !grounded && !wallN && !hold && !ledge && !sliding && flipT <= 0 && spinT <= 0 && T - AIR.fin < .5 ? 1 - cSmooth((T - AIR.fin) / .5) : 0;
  AIR.ap = apres;
  AIR.pq += ((dive && keys.KeyC ? 1 : 0) - AIR.pq) * Math.min(1, dt * 7); if (AIR.pq < .005) AIR.pq = 0;
  if (zipping || apres || dive) { // le dos du chat, selon l'angle voulu de son corps (a > 0 : museau vers le haut)
    const d = zipping ? AIR.dir : v, dh = Math.hypot(d.x, d.z);
    if (dh > .12 * d.length() && dh > .01) AIR.h.set(d.x / dh, 0, d.z / dh); else if (zipping || dh < .5) AIR.h.copy(fwdH());
    const vis = Math.max(-1.2, Math.min(1.15, Math.atan2(d.y, dh))), plat = -.1 + .07 * Math.sin(T * 2.1), roul = dive ? .13 * Math.sin(T * 2.7) * (1 - AIR.pq) : 0;
    const a = zipping ? (AIR.a0 = vis) : dive ? (plat + (vis - plat) * AIR.pq) * (1 - apres) + AIR.a0 * apres : AIR.a0 * apres;
    AIR.up.copy(Y).multiplyScalar(Math.cos(a)).addScaledVector(AIR.h, -Math.sin(a)); AIR.up.x -= AIR.h.z * roul; AIR.up.z += AIR.h.x * roul; AIR.up.normalize();
  }
  const up = upRun ? wallN.clone() : sling ? Y.clone().addScaledVector(sling.to, -(.1 + sling.s / SLING_MAX * .35)).normalize() : swingRun ? hold.clone().sub(p).normalize().multiplyScalar(.25).add(swingWallN).normalize() : zipping || dive || apres ? AIR.up.clone() : hold ? hold.clone().sub(p).normalize() : upRun ? wallN.clone().addScaledVector(Y, .25).normalize()
    : running ? wallN.clone().addScaledVector(Y, .3).normalize() // à 4 pattes sur la façade : le ventre vers le mur
    : wallN && !grounded && !hold && !ledge ? wallN.clone() // escalade : le dos vers l'extérieur, la tête vers le haut (suspendu au rebord : il reste droit, tourné vers le mur)
    : anchor && !grounded && !swingRun ? anchor.clone().sub(p).normalize().lerp(Y, .15).normalize() // pendu au fil : le corps suit la laine
    : Y.clone();
  if (mode === 'menu') face.copy(ACCU.face); // accueil : assis, tourné vers la rue
  else if (ledge) face.copy(ledge.n).negate();
  else if (sling) face.copy(sling.to);
  else if (zipping || dive) face.copy(AIR.h); // le museau vers où il va
  else if (spinT > 0 && spinFace) face.copy(spinFace);
  else if (swingRun) { face.copy(v).addScaledVector(swingWallN, -v.dot(swingWallN)); if (face.lengthSq() < 1) face.copy(Y); face.normalize(); }
  else if (upRun) { face.copy(v).addScaledVector(wallN, -v.dot(wallN)); if (face.lengthSq() < 1) face.copy(Y); face.normalize(); } // tourné vers où il court sur la façade
  else if (running) face.crossVectors(Y, wallN).multiplyScalar(wallRun);
  else if (wallN && !grounded && !hold) face.copy(Y); // escalade : il grimpe tête en haut
  else if ((backWalk && hs > .5) || (flipT > 0 && flipDir < 0) || (backAir && !grounded)) face.copy(fwdH()); // recule / salto arrière : face à la caméra
  else if (grounded && !sliding && !ride) face.copy(catHead); // au sol : le corps suit le cap du chat (il ne glisse jamais de côté)
  else if (hs > 1.5) face.copy(hv).normalize();
  upS.lerp(up, 1 - Math.exp(-dt * (zipping ? 22 : 8))).normalize();
  const z = face.clone().addScaledVector(upS, -face.dot(upS));
  if (z.lengthSq() < 1e-4) z.set(0, 0, 1); z.normalize();
  const x = new V3().crossVectors(upS, z);
  mB.makeBasis(x, upS, z); qT.setFromRotationMatrix(mB);
  if (spinT > 0 || flipT > 0) FIG.fin = T; // après une figure, il se retourne à vitesse limitée (sinon, demi-tour d'un coup sec)
  { const a = heroQ.angleTo(qT), s = 1 - Math.exp(-dt * (zipping ? 22 : 12)); heroQ.slerp(qT, T - FIG.fin < .9 && !grounded && a > .01 ? Math.min(s, 8 * dt / a) : s); }
  hero.quaternion.copy(heroQ);
  // course rapide au sol : il se met à 4 pattes (corps à l'horizontale, il galope) ; il se redresse en ralentissant
  // grosse chute (plus de ~30 vers le bas) : il se reçoit à 4 pattes, accroupi, puis se relève
  if (!grounded) catMinVy = Math.min(catMinVy, v.y);
  if (grounded && !catWasG) { landT0 = T; landS = catMinVy < -5 ? Math.min(1, Math.max(.3, (-catMinVy - 4) / 28)) : 0; if (catMinVy < -30 && !sliding) { landK = 1; if (Math.random() < .35) sfx.meow(.4); } catMinVy = 0; }
  if (!grounded && catWasG && v.y > 10 && !hold && !sling) pounceT = T; // il vient de sauter du sol
  catWasG = grounded; landK = Math.max(0, landK - dt * 2.2);
  const quadWant = (grounded && !sliding && !ride && !hold && !backWalk && hs > (quadOn ? 27 : 33)) || upRun || running || swingRun; // galop
  if (quadWant) quadLastT = T; quadOn = quadWant || (quadOn && T - quadLastT < .3 && !sliding && !hold); quadK += ((quadOn ? 1 : 0) - quadK) * Math.min(1, dt * 7);
  const pounce = !grounded && !hold && !wallN && flipT <= 0 && spinT <= 0 && T - pounceT < .45 ? Math.sin((T - pounceT) / .45 * Math.PI) : 0;
  const lk = Math.min(1, landK * 1.6) * (grounded ? 1 : 0);
  // bascule du buste (rad) : QP = à l'horizontale ; pendu à la laine par la gueule, il pend presque droit
  let qpT = QP;
  if (mode === 'menu' || sitS > .01) qpT = mode === 'menu' ? .75 : QP + (.75 - QP) * sitS;                   // assis
  else if (mimic && mimic.k === 'stretch') qpT = QP + .3;                            // s'étire, l'arrière-train en l'air
  else if (ledge) qpT = ledge.climb ? .15 + (QP - .15) * cSmooth(Math.min(1, Math.max(0, (ledge.climb.k - .12) / .6))) : .15;                                       // suspendu au rebord par les pattes avant
  else if (zipping) qpT = QP;                                                        // tiré par la gueule vers la cible
  else if (hold && !sling && !swingRun) qpT = swTr && swTr.k === 'superman' ? .22 + (QP - .3) * figEnv() : .22;                                    // pendu à la laine
  qpS += (qpT - qpS) * (1 - Math.exp(-dt * 9));
  const qk = Math.max(0, Math.min(1, qpS / QP)), pitchK = qk;
  hero.quaternion.multiply(tmpQ.setFromAxisAngle(CAT_PITCH_AX, qpS));
  if (grounded) hero.position.y -= .22 * qk - Math.abs(Math.sin(phase)) * .06 * quadK + (sliding ? .25 : 0); // les pattes touchent le sol ; le dos ondule au galop
  if (wallN && !grounded && !hold) { // collé à la façade ; en se hissant, il passe peu à peu à sa place debout sur le toit
    const h = ledge && ledge.climb ? cSmooth(Math.min(1, Math.max(0, (ledge.climb.k - .4) / .55))) : 0;
    hero.position.addScaledVector(wallN, -.2 * (1 - h)); hero.position.y -= .22 * h;
    if (!ledge) { MUR.p.copy(hero.position); MUR.n.copy(wallN); MUR.t = T; }
  } else if (murK() > 0) { // saut de mur : il se ramasse contre la façade, les pattes poussent, puis il rattrape son élan
    const t = T - wallJumpT, k = cSmooth(Math.min(1, Math.max(0, (t - MUR.tasse) / (MUR.dure - MUR.tasse))));
    hero.position.lerp(MUR.b.copy(MUR.p).addScaledVector(MUR.n, -.12 * Math.sin(Math.PI * Math.min(1, t / (MUR.tasse * 2)))), 1 - k);
  }
  // réflexe du chat : une figure en cours près du sol se termine d'un coup de reins, il arrive toujours à l'endroit
  if (!grounded && v.y < -8 && (flipT > 0 || spinT > 0 || swTr) && (catRightChk = (catRightChk + 1) % 3) === 0 && (p.y - 1 < 2.5 + -v.y * .22 || raycast(p, DOWN, 2.5 + -v.y * .22))) { // (la rue, ou un toit)
    figPresse = T;
  }
  if (rollBig && T - rollT < .38 && grounded) { // roulade de réception : un tour en avant, le chat repart sur ses pattes
    const k = (T - rollT) / .38, e = k * k * (3 - 2 * k);
    hero.quaternion.multiply(tmpQ.setFromAxisAngle(CAT_PITCH_AX, e * Math.PI * 2)); hero.position.y -= Math.sin(Math.PI * k) * .35;
  }
  FIG.q0 = flipT > 0 || spinT > 0 || (swTr && swTr.k === 'vrille') ? hero.quaternion.clone() : null;
  const presse = T - figPresse < .1;
  if (flipT > 0) { // salto du double saut
    flipT = Math.max(0, flipT - dt * figHate(flipT, presse));
    hero.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), flipDir * (1 - flipT / flipLen) * Math.PI * 2));
  }
  // figures de balancement : une vrille à chaque remontée ; dans la descente, de temps en temps, une autre figure
  const libre = !grounded && !swingRun && !sling && !zipping && spinT <= 0 && flipT <= 0 && mode === 'play';
  if (hold && (v.y < -2 || anchor !== vrAnc)) { vrFait = false; if (anchor) vrAnc = anchor; }
  if (!hold && vrAnc) { // lâché tôt, avant la vrille : il la fait en l'air
    if (!vrFait && !swTr && libre && !wallN && !ledge && !cling && v.y > 2 && v.length() > VRILLE.vmin) {
      const g = raycast(p, DOWN, 40), h = Math.max(0, p.y - 1 - (g ? Math.max(0, g.point.y) : 0)), vol = (v.y + Math.sqrt(v.y * v.y + 80 * h)) / 40; // temps avant de toucher le sol
      const t = vrProch || (vrProch = vrPioche()); if (vol > t.d + .45) vrLance(t); else if (vol > .95) vrLance(VR_COURT); // (trop court : un seul tour, ou rien)
    }
    vrAnc = null;
  }
  if (hold && libre) {
    const monte = v.y > 2 && v.length() > VRILLE.vmin && anchor && anchor.y - p.y < p.distanceTo(anchor) * VRILLE.cos;
    if (monte && !vrFait) {
      if (swTr) swTr.t += dt * Math.max(0, (swTr.d - swTr.t) / .08 - 1); // la figure en cours laisse vite la place
      else if ((vrProch || (vrProch = vrPioche())).corde) vrLance(vrProch);
    } else if (!monte && !swTr && swPrevVy >= -5 && v.y < -5 && v.length() > 12 && T > swTrCd && Math.random() < .4) {
      const [k, d, txt] = SW_TRICKS[Math.floor(Math.random() * SW_TRICKS.length)];
      swTr = { k, d, t: 0, sg: 1 }; swTrCd = T + 1.6; sfx.flip(); popAtHero(txt, 'cy');
    }
  } else if (swTr && !hold) { // on lâche : la vrille se termine en l'air à son rythme, les autres figures vite
    if (swTr.k !== 'vrille' || !libre || presse || wallN || ledge) swTr.t += dt * Math.max(0, (swTr.d - swTr.t) / (presse || !libre || wallN || ledge ? .09 : .3) - 1);
  }
  swPrevVy = v.y;
  if (swTr && (swTr.t += dt) >= swTr.d) swTr = null;
  if (swTr && hold && swTr.k === 'boule') hero.position.y += Math.sin(swTr.t / swTr.d * Math.PI * 4) * .28 * figEnv(); // la laine rebondit
  if (swTr && swTr.k === 'vrille') { // vrille : il tourne sur lui-même autour du fil
    const k = swTr.t / swTr.d, e = k * k * (3 - 2 * k);
    const V = swTr.v; hero.quaternion.multiply(tmpQ.setFromAxisAngle(V.axe, e * Math.PI * 2 * V.n)); if (V.tw) hero.quaternion.multiply(tmpQ.setFromAxisAngle(Y, e * Math.PI * 2 * V.tw));
  }
  if (spinT > 0) { // vrille : salto avant/arrière autour de l'axe des épaules, roue latérale autour de l'axe du regard
    spinT = Math.max(0, spinT - dt * figHate(spinT, presse));
    const k = 1 - spinT / SPIN_T, e = k * k * (3 - 2 * k); // départ et fin adoucis, rotation rapide au milieu
    const side = spinKind === 'left' || spinKind === 'right';
    const sgn = spinKind === 'front' || spinKind === 'right' ? 1 : -1;
    hero.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(side ? new V3(0, 1, 0) : spinDiag ? new V3(sgn, spinDiag, 0).normalize() : new V3(sgn, 0, 0), (side ? sgn : 1) * e * Math.PI * 2)); // roue : tonneau autour du corps
  }
  const a = 1 - Math.exp(-dt * (14 + 26 * quadK)); // au galop les pattes suivent la foulée rapide sans s'écraser
  // pattes : aL/aR avant (épaule), eL/eR coude, zL/zR écart ; lL/lR arrière (hanche), kL/kR genou.
  // W(x) : angle « dans le monde » (0 = patte à la verticale, négatif = vers l'avant), le buste étant basculé de qpS
  const W = x => x - qpS;
  let aL = W(0), aR = W(0), zL = .06, zR = -.06, eL = .05, eR = .05, lL = W(-.55), lR = W(-.55), kL = 1.15, kR = 1.15;
  const gait = (sp, amp, q) => { // trot (pattes en diagonale) qui passe au galop (les deux avant, puis les deux arrière) avec q
    const pFL = phase, pFR = phase + Math.PI * (1 - .85 * q), pHL = phase + Math.PI, pHR = phase + (Math.PI + .5) * q;
    // angle « monde » d'une patte : -sin = elle avance ; elle se plie quand elle revient vers l'avant (cos > 0)
    aL = W(-Math.sin(pFL) * amp); aR = W(-Math.sin(pFR) * amp); eL = .1 + Math.max(0, Math.cos(pFL)) * .9 * sp; eR = .1 + Math.max(0, Math.cos(pFR)) * .9 * sp;
    lL = W(-.45 - Math.sin(pHL) * amp * .9); lR = W(-.45 - Math.sin(pHR) * amp * .9); kL = 1.05 + Math.max(0, Math.cos(pHL)) * .8 * sp; kR = 1.05 + Math.max(0, Math.cos(pHR)) * .8 * sp;
  };
  if (spinT > 0 && !hold && (spinKind === 'left' || spinKind === 'right')) { aL = aR = W(-.4); zL = 1.3; zR = -1.3; eL = eR = .05; lL = lR = W(.3); kL = kR = .2; } // tonneau : en étoile
  else if ((spinT > 0 || flipT > 0) && !hold) { aL = aR = W(-1.0); eL = eR = 1.6; zL = .2; zR = -.2; lL = lR = W(-1.6); kL = kR = 2.3; } // salto : roulé en boule
  else if (swingRun || running || upRun) { phase += dt * (upRun ? 17 : 15); gait(1, .85, 1); } // galop sur la façade
  else if (ledge && ledge.climb) { aL = aR = -1.2; zL = .15; zR = -.15; eL = eR = .4; lL = -1.4; kL = 2.0; lR = -.6; kR = 1.4; } // il se hisse : les pattes arrière poussent
  else if (ledge) { // suspendu au rebord par les pattes avant, l'arrière pend et se balance en se déplaçant
    phase += dt * hs * 1.6; const sw = Math.sin(phase) * Math.min(1, hs / 3);
    aL = -2.95 + sw * .2; aR = -2.95 - sw * .2; zL = .12; zR = -.12; eL = eR = -.1; lL = -.3 + sw * .3; lR = -.1 - sw * .3; kL = .7; kR = .5;
  }
  else if (sling) { // arc-bouté sur ses quatre pattes, il tire la laine dans la gueule ; petits pas en reculant
    phase += dt * hs * .9; const st = Math.sin(phase) * Math.min(1, hs / 4) * .4;
    aL = W(-.55 + st); aR = W(-.55 - st); eL = eR = .25; lL = W(.35 - st); lR = W(.35 + st); kL = kR = .9;
  }
  else if (hold) { // pendu à la laine tenue dans la gueule : étiré en descente, ramassé en remontée, les pattes traînent
    const sp = Math.min(1, v.length() / 40); swPoseK += (Math.max(-1, Math.min(1, v.y / 14)) - swPoseK) * Math.min(1, dt * 3);
    const dn = Math.max(0, -swPoseK) * sp, upk = Math.max(0, swPoseK) * sp, wob = Math.sin(T * 9) * .12 * sp;
    aL = -.25 - .9 * dn - 1.1 * upk + wob; aR = -.25 - .9 * dn - 1.1 * upk - wob; eL = eR = .15 + 1.0 * upk; zL = .15; zR = -.15;
    lL = .1 + .55 * dn - 1.3 * upk - wob; lR = .1 + .55 * dn - 1.3 * upk + wob; kL = kR = .3 + 1.6 * upk;
  }
  else if (zipping) { aL = aR = -.3; eL = eR = .3; lL = lR = .45; kL = kR = .5; } // tiré par la gueule : les pattes traînent derrière
  else if (!grounded && !wallN && T - perfectT < ETOILE.d) { // lâcher parfait : en étoile, toutes pattes dehors
    const k = 1 - (T - perfectT) / .7; aL = aR = W(-1.3 * k); zL = .06 + 1.2 * k; zR = -zL; eL = eR = .05; lL = W(-.55 + 1.1 * k); lR = lL; kL = kR = 1.15 - 1.0 * k; }
  else if (sliding) { aL = aR = W(-1.35); eL = eR = -.1; zL = .2; zR = -.2; lL = lR = W(1.0); kL = kR = .25; } // glisse à plat ventre, pattes avant devant, arrière tendues
  else if (ride) { aL = aR = W(-.2); eL = eR = .6; lL = lR = W(-1.0); kL = kR = 2.2; } // tapi sur le véhicule
  else if (grounded) {
    phase += dt * (3 + hs * .38) * (hs > .6 ? 1 : 0) * (backWalk ? -1 : 1);
    const k = Math.min(hs / 12, 1);
    if (k > .02) gait(k, .55 * k + .3 * quadK, quadK);
    if (lk > .01) { const mix = (o, t) => o + (t - o) * lk; // réception : tapi, les quatre pattes fléchies
      aL = mix(aL, W(-.25)); aR = mix(aR, W(-.2)); eL = mix(eL, .6); eR = mix(eR, .6); lL = mix(lL, W(-1.0)); lR = mix(lR, W(-.95)); kL = mix(kL, 2.2); kR = mix(kR, 2.2); }
  } else if (cling && wallN) { const br = Math.sin(T * 2.2) * .04; aL = W(-.55 + br); aR = W(-.45 - br); eL = eR = .45; zL = .3; zR = -.3; lL = W(-.75); lR = W(-.65); kL = kR = 1.6; } // agrippé au mur
  else if (wallN) { // escalade : patte avant et patte arrière opposée montent ensemble
    phase += dt * 9; const sn = Math.sin(phase);
    aL = W(-.6 - sn * .5); aR = W(-.6 + sn * .5); eL = .3 + Math.max(0, sn) * .8; eR = .3 + Math.max(0, -sn) * .8; lL = W(-.7 + sn * .45); lR = W(-.7 - sn * .45); kL = 1.4 - sn * .5; kR = 1.4 + sn * .5;
  } else if (dive) { aL = aR = W(-1.55); zL = .15; zR = -.15; eL = eR = -.05; lL = lR = W(.95); kL = kR = .1; } // plongeon : pattes avant tendues devant, arrière derrière, corps gainé
  else if (pounce > 0) { aL = aR = W(-1.25); eL = eR = -.1; zL = .12; zR = -.12; lL = lR = W(.75); kL = kR = .3; } // bond : il s'allonge
  else if (v.y < -6) { aL = aR = W(-.35); eL = eR = .1; zL = .25; zR = -.25; lL = lR = W(-.35); kL = kR = .8; } // il tombe : les pattes se tendent vers le sol
  else { aL = W(-.6); aR = W(-.45); eL = eR = .4; lL = W(.05); lR = W(.2); kL = kR = .7; } // en l'air
  if (swTr && hold) { // figures au bout du fil
    const t = swTr.t, e = Math.min(1, t / .15, (swTr.d - t) / .15), m = (o, w) => o + (w - o) * e;
    if (swTr.k === 'vrille') { aL = m(aL, -.1); aR = m(aR, -.1); eL = m(eL, .1); eR = m(eR, .1); lL = m(lL, .05); lR = m(lR, -.05); kL = m(kL, .1); kR = m(kR, .1); } // gainé, serré
    else if (swTr.k === 'ciseaux') { const c = Math.sin(t * 15) * .95; lL = m(lL, -.3 + c); lR = m(lR, -.3 - c); kL = m(kL, .35); kR = m(kR, .35); aL = m(aL, -.6 - c * .3); aR = m(aR, -.6 + c * .3); }
    else if (swTr.k === 'superman') { aL = m(aL, -1.8); aR = m(aR, -1.8); eL = m(eL, -.05); eR = m(eR, -.05); lL = m(lL, .65); lR = m(lR, .65); kL = m(kL, .05); kR = m(kR, .05); } // pattes avant devant, arrière derrière
    else if (swTr.k === 'boule') { aL = m(aL, -1.0); aR = m(aR, -1.0); eL = m(eL, 1.5); eR = m(eR, 1.5); lL = m(lL, -1.7); lR = m(lR, -1.7); kL = m(kL, 2.4); kR = m(kR, 2.4); } // roulé en boule
  }
  // --- mimiques : après quelques secondes sans toucher à rien, immobile au sol, collé au mur ou suspendu ---
  const still = !anyKey() && mode === 'play' && flipT <= 0 && spinT <= 0 && !sliding && !zipping && !sling &&
    ((grounded && hs < 1.5 && !ride) || (cling && wallN) || ledge || (anchor && !grounded)); // au bout de la laine : il se laisse balancer
  const where = grounded ? 'sol' : (cling || ledge) ? 'mur' : 'pendu';
  sfx.purr(still && where !== 'pendu' && catIdleT > 2.5 && mode === 'play' ? 1 : 0); // il ronronne quand il se pose un moment
  if (mimic && mimic === ACCU.mimic && mode !== 'menu') mimic = null; // (la pose de l'accueil ne reste pas une fois la partie lancée)
  if (!still) { catIdleT = 0; mimic = null; mimicNext = 3 + Math.random() * 2; }
  else {
    catIdleT += dt;
    if (!mimic && catIdleT > mimicNext) {
      const L = MIMICS[where]; let k = L[Math.floor(Math.random() * L.length)];
      if (where === 'sol' && catIdleT > SIESTE) k = 'dort'; // laissé tranquille un moment : il fait la sieste
      mimic = { k, t: 0, d: k === 'dort' ? 1e9 : k === 'sit' ? 5.5 : k === 'lick' || k === 'groom' ? 4.8 : k === 'petrit' ? 6 : k === 'look' ? 3.2 : 2.6, where };
      if (k === 'yawn' || (k === 'look' && Math.random() < .5)) sfx.meow(k === 'yawn' ? .3 : .45); // bâillement : petit miaou ; il regarde : il appelle
    }
    if (mimic && (mimic.t += dt) > mimic.d) { mimic = null; mimicNext = catIdleT + 2 + Math.random() * 3; }
  }
  let hx = 0, hy = 0, hz = 0, mo = 0, earBack = 0, tailSwish = 0, sitK = 0;
  if (mode === 'menu') mimic = ACCU.mimic;
  if (mimic) {
    const t = mimic.t, e = mimE(mimic), free = mimic.where === 'sol'; // e : entrée/sortie en douceur
    const mixP = (o, v) => o + (v - o) * e;
    if (mimic.k === 'lick') { // se lèche la patte : la patte monte à la bouche, la tête s'incline et bouge
      sitK = e; hx = (.5 + .07 * Math.sin(t * 9)) * e; hz = .12 * e; mo = .3 * e * (.5 + .5 * Math.sin(t * 9));
    } else if (mimic.k === 'groom') { // fait sa toilette : la patte passe derrière l'oreille en tournant
      sitK = e; hz = -.3 * e; hx = (.25 + .12 * Math.sin(t * 5.2)) * e; hy = .15 * e; earBack = .5 * e;
    } else if (mimic.k === 'yawn') { // bâillement : tête en arrière, gueule grande ouverte, oreilles couchées
      const y = Math.sin(Math.min(1, t / (mimic.d * .8)) * Math.PI);
      hx = -.45 * y; mo = y; earBack = .8 * y;
    } else if (mimic.k === 'look') { // regarde autour de lui, les oreilles suivent
      hy = Math.sin(t * 1.7) * .9 * e; hx = Math.sin(t * 3.1) * .12 * e; tailSwish = .5 * e;
    } else if (mimic.k === 'accueil') { // écran d'accueil : assis, il joue avec sa pelote
      sitK = 1; lL = lR = W(-1.5); kL = kR = 2.6; zL = .1; zR = -.1;
      const P = { aL: -.3, aR: -.3, eL: -.1, eR: -.1, zL, zR, hx: 0, hy: 0, tail: 0, ears: 0 }; accPose(t, P);
      aL = W(P.aL + .3); aR = W(P.aR + .3); eL = P.eL + .1; eR = P.eR + .1; zL = P.zL; zR = P.zR; // (pose écrite pour un chat assis droit) hx = P.hx; hy = P.hy; tailSwish = P.tail; earBack = P.ears;
    } else if (mimic.k === 'sit') { // s'assoit sur son derrière, pattes avant posées, la queue s'enroule
      sitK = e; lL = mixP(lL, W(-1.5)); lR = mixP(lR, W(-1.5)); kL = mixP(kL, 2.6); kR = mixP(kR, 2.6);
      aL = mixP(aL, W(0)); aR = mixP(aR, W(0)); eL = mixP(eL, 0); eR = mixP(eR, 0); hx = Math.sin(t * .9) * .1 * e; hy = Math.sin(t * .6) * .4 * e;
    } else if (mimic.k === 'stretch') { // s'étire : pattes avant loin devant, dos creusé
      aL = mixP(aL, W(-1.2)); aR = mixP(aR, W(-1.2)); eL = mixP(eL, -.05); eR = mixP(eR, -.05); hx = .3 * e; mo = .2 * e; earBack = .4 * e;
    } else if (mimic.k === 'dort') { if ((zzzT += dt) > 3.2) { zzzT = 0; if (t > 2.5) popAtHero('Zzz', 'cy'); }
    } else if (mimic.k === 'petrit') { hx = .28 * e; hz = Math.sin(t * PETRIT.cad) * .07 * e; earBack = .25 * e; tailSwish = .3 * e; // il pétrit (les pattes : petrir, 04d)
    } else if (mimic.k === 'swish') { tailSwish = 1.4 * e; hy = Math.sin(t * 1.2) * .25 * e; } // la queue fouette, il guette
  }
  if (mode === 'menu') sitS = sitK; else { sitS += (sitK - sitS) * Math.min(1, dt * 14); if (sitS < .01) sitS = 0; } // (interrompu, il se relève sans à-coup)
  sitK = sitS;
  if (sitK > .01) hero.position.y -= .3 * sitK;
  // tête : en course à 4 pattes elle compense la bascule du corps pour regarder devant
  const ka = 1 - Math.exp(-dt * 9);
  hdX += (hx - .92 * qpS - (hold && !sling && !swingRun && !zipping ? .55 : 0) + (dive ? .22 + .3 * AIR.pq : zipping ? Math.max(0, -AIR.a0) * .4 : 0) - hdX) * ka; hdY += (hy - hdY) * ka; hdZ += (hz - hdZ) * ka;
  headG.rotation.set(hdX, hdY, hdZ);
  mouthK += (mo - mouthK) * ka; mouthIn.scale.y = .1 + mouthK * .9; tongue.scale.y = .1 + mouthK * .4; mouthG.position.y = -.1 - mouthK * .025;
  // oreilles : couchées en chute rapide / plongeon / zip, frétillement de temps en temps, tournées vers où il regarde
  if ((earTwT -= dt) < 0) { earTwT = 1.5 + Math.random() * 4; earTw = 1; }
  earTw = Math.max(0, earTw - dt * 5);
  const flat = Math.max(earBack, (AIR.pq > .3 || zipping) ? 1 : !grounded && v.y < -22 ? .7 : quadK * .35);
  // le vent de la course les couche peu à peu (elles vibrent à pleine vitesse), le freinage les jette vers l'avant, la réception les plaque : souples, elles rebondissent
  const vit = v.length(), vent = mode === 'play' && !ride ? Math.min(1, Math.max(0, (vit - 8) / 40)) : 0, choc = landT0 === T ? landS : 0;
  if (choc) INER.qv -= INER.qChoc * choc;
  INER.q += INER.qv * dt; INER.qv += (-INER.q * 150 - INER.qv * 8) * dt; // (la queue, plus bas : même ressort, plus lent)
  for (const eg of ears) {
    const tw = eg.side === (earTwT > 3 ? 1 : -1) ? Math.sin(earTw * 12) * .35 * earTw : 0;
    const E = INER.o[eg.side > 0 ? 1 : 0], but = -Math.max(flat * 1.1, INER.vent * vent) + INER.frein * cBrake;
    if (choc) E.v -= INER.choc * choc;
    for (let n = 0; n < 2; n++) { E.v += ((but - E.x) * E.k - E.v * E.f) * dt / 2; E.x += E.v * dt / 2; }
    E.x = Math.max(-1.35, Math.min(.5, E.x)); eg.rotation.x = E.x + Math.sin(T * 47 + eg.side) * .07 * Math.max(0, vent - .5) * 2;
    eg.rotation.z = eg.side * (-.25 - flat * .5) + tw;
    eg.rotation.y = hdY * .4;
  }
  lerpA(armL, 'x', aL, a); lerpA(armR, 'x', aR, a); lerpA(armL, 'z', zL, a); lerpA(armR, 'z', zR, a);
  lerpA(legL, 'x', lL, a); lerpA(legR, 'x', lR, a);
  lerpA(armL.lower, 'x', eL, a); lerpA(armR.lower, 'x', eR, a); lerpA(legL.lower, 'x', kL, a); lerpA(legR.lower, 'x', kR, a);
  hero.updateMatrixWorld(true);
  // --- queue : forme de repos selon la situation + inertie (verlet) ; elle traîne, fouette et se balance comme une vraie
  {
    const air = !grounded && !hold && !wallN;
    // angle de départ (vers le haut > 0) et courbure par segment, dans le repère du héros non basculé (heroQ)
    let pitch0, curl, sway, bias = 0, tourne = 0, bout = 0, onde = 0, cad = 1.6 + tailSwish * 2.4; // bout : courbure du bout ; onde : ondulation de haut en bas ; cad : rythme (rad/s)
    { const a = Math.atan2(face.x, face.z), w = tailYaw === null ? 0 : angWrap(a - tailYaw) / Math.max(dt, 1e-4); tailYaw = a; tailTw += (Math.max(-6, Math.min(6, w)) - tailTw) * Math.min(1, dt * 8); tailVy += (v.y - tailVy) * Math.min(1, dt * 7); }
    if (sitK > .3) { pitch0 = -1.3; curl = .0; sway = .05; }                         // assis : posée au sol (s'enroule ensuite par la physique)
    else if (MIM.dort > .3) { pitch0 = -.05; curl = 0; sway = .02; bias = 2.6; tourne = 1.05; }     // sieste : enroulée autour de lui
    else if (grounded && !sliding) { // au sol : la forme passe en continu d'une allure à l'autre (plus de saut d'une pose à l'autre)
      const kW = Math.min(1, Math.max(0, (hs - .5) / 2)), kT = Math.min(1, Math.max(0, (hs - 4) / 3)), kG = cGal;
      const mix = (s, w, t, g) => { const a = s + (w - s) * kW; const b = a + (t - a) * kT; return b + (g - b) * kG; };
      pitch0 = mix(-.45, 1.05, .6, .02); curl = mix(.17, .03, -.04, 0); sway = mix(.22, .6, .45, .25); // arrêt : crosse ; marche : dressée ; trot : en arrière ; galop : balancier
      bout = mix(0, -1.5, 1, .35); onde = mix(.08, .4, .5, .6); cad = mix(1.6 + tailSwish * 2.4, 5.6, 9, 13); // une onde la parcourt au rythme des pas, le bout retombe (marche) ou se relève (trot)
      pitch0 += cBrake * .95 - cAcc * .15;                                           // il freine : la queue se lève ; il accélère : elle s'abaisse
      bias = Math.max(-.5, Math.min(.5, cTurn * (.06 + hs * .006)));            // virage : la queue part vers l'intérieur et contre la bascule
    }
    else if (FIG.k > .3) { pitch0 = -.5; curl = -.2; sway = .1; }                  // salto : enroulée sous lui
    else if (zipping) { pitch0 = .12; curl = 0; sway = .22; onde = .35; cad = 15; }  // tirée d'un coup : elle file derrière lui
    else if (air) { // en l'air, elle lui sert de balancier : elle s'abaisse quand il monte, se lève quand il retombe, part à l'opposé du virage, et tourne pour l'équilibrer
      pitch0 = Math.max(-.5, Math.min(1.15, .3 - tailVy * .035)); curl = -.02; bout = .55; const eq = Math.min(1, Math.max(0, -tailVy - 3) / 14);
      sway = .3 + .3 * eq; onde = .4 + .4 * eq; cad = 5 + 4 * eq; bias = Math.max(-1, Math.min(1, -tailTw * .22));
      if (AIR.pq || AIR.ap) { const q = Math.max(AIR.pq, AIR.ap); pitch0 += (.15 - pitch0) * q; bout *= 1 - q; sway *= 1 - .6 * q; } } // plongée : droite derrière lui, comme un empennage
    else if (hold && swTr && swTr.k === 'boule') { pitch0 = -.6; curl = -.2; sway = .1; } // en boule : la queue enroulée
    else if (hold) { pitch0 = -.75 - Math.max(-.5, Math.min(.5, tailVy * .03)); curl = .05; bout = .8; sway = .4; onde = .45; cad = 4; bias = Math.max(-.9, Math.min(.9, -tailTw * .25)); } // au bout du fil : gouvernail
    else { pitch0 = -.9; curl = .08; sway = .24 + .16 * cWMove; bout = .1; cad = 2 + 7 * cWMove; } // suspendu / mur : pend, le bout bouge ; elle balance quand il grimpe
    if (LCH.k > .02) { pitch0 += (-.1 - pitch0) * LCH.k; curl *= 1 - LCH.k; sway += .25 * LCH.k; bout += .8 * LCH.k; } // il va bondir : queue basse, le bout s'agite
    sway += tailSwish * .35; pitch0 += INER.q;                                     // réception : elle s'abat, puis se relève d'un coup de fouet
    if (!grounded || cGal > .5) { const q = Math.max(0, vent - .55) / .45; bout *= 1 - .6 * q; sway *= 1 - .4 * q; curl *= 1 - .6 * q; cad += 9 * q; onde += .12 * q; } // très vite : le vent l'étire et la fait vibrer
    // queue hérissée : plongeon, zip, grosse chute
    puffK += (((dive || zipping || (!grounded && !hold && v.y < -32)) ? 1 : 0) - puffK) * Math.min(1, dt * 6);
    // feulement : quand il plonge pour de bon (pas à chaque zip), une fois par plongeon
    const scary = dive || (!grounded && !hold && v.y < -45);
    if (scary && !puffSnd) { puffSnd = true; sfx.hiss(); } else if (!scary && grounded) puffSnd = false;
    tailPh += dt * cad;
    const base = hero.localToWorld(tmpV.copy(TAIL_BASE)), ang = { p: pitch0 };
    tailTg[0].copy(base);
    for (let i = 1; i <= TAIL_N; i++) {
      const kf = i / TAIL_N; ang.p += curl + bout * Math.max(0, kf - .5) * 5 / TAIL_N + onde * Math.cos(tailPh * (grounded ? 2 : 1) - kf * 3.4) * kf * 3 / TAIL_N;
      const lat = Math.sin(tailPh - kf * 3) * sway * (kf * 1.25 + .1), yaw = lat + bias * (i / TAIL_N) + tourne;
      tmpD.set(Math.sin(yaw) * Math.cos(ang.p) + lat * .8 * Math.max(0, Math.sin(ang.p)), Math.sin(ang.p), -Math.cos(yaw) * Math.cos(ang.p)).normalize().applyQuaternion(heroQ); // (dressée, elle se penche aussi de côté)
      tailTg[i].copy(tailTg[i - 1]).addScaledVector(tmpD, TAIL_SEG);
    }
    if (!tailInit || tailP[0].distanceToSquared(base) > 25) { for (let i = 0; i <= TAIL_N; i++) { tailP[i].copy(tailTg[i]); tailO[i].copy(tailTg[i]); } tailInit = true; }
    const st = Math.min(1, dt * 60);
    // elle est emportée par le corps (sinon la vitesse la tirerait toute droite) ; il en reste assez pour qu'elle traîne et fouette
    tmpD.copy(base).sub(tailB0).multiplyScalar(hold ? .7 : .86); tailB0.copy(base);
    if (tmpD.lengthSq() < 9) for (let i = 1; i <= TAIL_N; i++) { tailP[i].add(tmpD); tailO[i].add(tmpD); }
    tailP[0].copy(base); tailO[0].copy(base);
    for (let i = 1; i <= TAIL_N; i++) {
      const P = tailP[i], O = tailO[i];
      tmpV.copy(P).sub(O).multiplyScalar(.86); O.copy(P); P.add(tmpV);          // inertie
      P.y -= 3 * dt * dt;                                                        // un peu de poids
      P.lerp(tailTg[i], (.26 - .17 * i / TAIL_N) * st);                          // rappel vers la forme (plus souple au bout)
    }
    for (let i = 1; i <= TAIL_N; i++) { // longueur des segments conservée
      tmpD.copy(tailP[i]).sub(tailP[i - 1]); const L = tmpD.length() || 1;
      tailP[i].copy(tailP[i - 1]).addScaledVector(tmpD, TAIL_SEG / L);
    }
    for (let i = 0; i < TAIL_N; i++) {
      const m = tailSegs[i], a0 = hero.worldToLocal(tmpV.copy(tailP[i])), a1 = hero.worldToLocal(tmpD.copy(tailP[i + 1]));
      m.position.copy(a0).add(a1).multiplyScalar(.5);
      m.quaternion.setFromUnitVectors(Y, a1.sub(a0).normalize());
      const pf = 1 + puffK * (.55 + .25 * Math.sin(i * 2.1)); m.scale.set(pf, 1, pf); // hérissée : plus épaisse, un peu irrégulière
    }
    hero.updateMatrixWorld(true);
  }
  chatPose(dt, { hold, dive, pounce, running, upRun, swingRun, zipping, ride, lk, sitK, mimic }); // le modèle 3D suit le pilote
  if (hold) {
    // longueur réelle du fil : au balancement, la corde peut être plus longue que la distance → elle pend, souple
    const slack = L => anchor ? L + Math.min(Math.max(0, ropeL + .4 - L), L * .006) : L; // un peu de mou, jamais flasque
    if (webHand === '2') { // deux mains : deux fils côte à côte
      const hR = mouthTip.localToWorld(new V3(-.04, 0, 0)), hL = mouthTip.localToWorld(new V3(.04, 0, 0)); // les deux brins dans la gueule
      const eR = hold.clone().add(webOffR), eL = hold.clone().add(webOffL);
      web.visible = web2.visible = true;
      const tt = sling ? .4 + sling.s / SLING_MAX : 0; // lance-pierre : fils tendus
      webRope(hR, eR, slack(eR.distanceTo(hR)), dt, ROPE1, tt); webRope(hL, eL, slack(eL.distanceTo(hL)), dt, ROPE2, tt);
    } else {
      const hand = mouthTip.getWorldPosition(new V3()); // la laine part de la gueule
      web.visible = true; web2.visible = false; webRope(hand, hold, slack(hold.distanceTo(hand)), dt, ROPE1, zipping && webAge > .1 ? .35 : 0); // clic droit : le fil qui nous tire est tendu, droit
      snapEnd.copy(hold); snapHand.copy(hand);
    }
    snapT = 0; wasHold = !!anchor;
  } else if (wasHold && mode === 'play') { wasHold = false; snapT = SNAP_D; webAge = .1; } // on vient de lâcher : le fil claque
  else if (snapT > 0) { // il se rétracte vers la pelote en fouettant
    snapT = Math.max(0, snapT - dt); const k = 1 - snapT / SNAP_D, e = k * k;
    const hand = mouthTip.getWorldPosition(new V3());
    snapHand.lerpVectors(hand, snapEnd, e);
    web.visible = snapT > 0; web2.visible = false;
    if (web.visible) webRope(snapHand, snapEnd, snapHand.distanceTo(snapEnd) * 1.01, dt, ROPE1);
  } else web.visible = web2.visible = false;
}

// caméra : orbite autour du héros ; si un mur est entre les deux, elle se rapproche tout de suite
// (marge de 1,2 m autour des immeubles), puis ne recule que doucement une fois la vue dégagée
const camT = new V3(), want = new V3(), off = new V3();
let camZ = CAM_K[settings.cam]; // réglage « distance de la caméra » (suivi en douceur)
let camDist = 9, camRoll = 0, camYawPrev = 0, lookUpS = 0;
const camTs = new V3();
const CPAD = 1.2, CRAY = .8; // marge autour du chat, marge du rayon (plus petite : un coin arrondi à 1,2 m passe à 0,85 m)
const IPAD = .75; // (les contours noirs des immeubles dépassent de 45 cm : la caméra ne doit jamais passer dedans)
const insideAny = (pt, list, m = .35) => list.some(b => pt.x > b.min.x - m && pt.x < b.max.x + m && pt.y > b.min.y - m && pt.y < b.max.y + m && pt.z > b.min.z - m && pt.z < b.max.z + m); // (sert à l'accueil)
// écarte un point des immeubles pour garder « pad » mètres de marge ; les coins sont arrondis, pour que la caméra les contourne sans à-coup
const _po = new V3();
function pushOut(pt, list, pad) {
  for (let i = 0; i < 3; i++) {
    let hit = false;
    for (const b of list) {
      _po.set(Math.max(b.min.x, Math.min(b.max.x, pt.x)), Math.max(b.min.y, Math.min(b.max.y, pt.y)), Math.max(b.min.z, Math.min(b.max.z, pt.z)));
      const d = _po.distanceTo(pt); if (d >= pad - 1e-3) continue;
      hit = true;
      if (d > 1e-4) { pt.sub(_po).multiplyScalar(pad / d).add(_po); continue; }
      let bd = 1e9, bk = 'x', bs = 1; // à l'intérieur : on sort par la face la plus proche
      for (const k of AX) { const lo = pt[k] - b.min[k], hi = b.max[k] - pt[k]; if (lo < bd) { bd = lo; bk = k; bs = -1; } if (hi < bd) { bd = hi; bk = k; bs = 1; } }
      pt[bk] += bs * (bd + pad);
    }
    if (!hit) break;
  }
  return pt;
}
// cadrage : distance selon ce qu'il fait (près au repos, plus loin quand il file), sans à-coup d'une situation à l'autre
const CADRE = { sol: 5.4, galop: 3, air: 7.2, mur: 6.2, vite: .06, suit: 2.4, bas: .07, attente: 1.8, quart: .7 }; // galop : recul gagné en courant ; bas : caméra un peu plus basse au sol ; quart : angle de la vue de trois quarts au repos
let cadD = 9, cadSol = 0, camSourisT = -9, camCalme = 0;
function cadrage(dt, s) {
  const mur = wallN && !grounded || ledge, sol = grounded && !sliding;
  const d = sol ? CADRE.sol + CADRE.galop * (1 - Math.exp(-s / 26)) + Math.max(0, s - 44) * .05 : (mur ? CADRE.mur : CADRE.air) + Math.min(s, 90) * CADRE.vite;
  cadD += (d - cadD) * (1 - Math.exp(-dt * CADRE.suit)); cadSol += ((sol ? 1 : 0) - cadSol) * (1 - Math.exp(-dt * CADRE.suit));
  // au repos, sans toucher la souris : la caméra tourne doucement jusqu'à le voir de trois quarts, au lieu de rester dans son dos
  const calme = sol && s < .3 && !ledge && !sling && !groundMover && T - camSourisT > CADRE.attente;
  camCalme = calme ? camCalme + dt : 0;
  if (camCalme > CADRE.attente) {
    let a = yaw - Math.atan2(-catHead.x, -catHead.z); a = Math.atan2(Math.sin(a), Math.cos(a)); // 0 : pile dans son dos ; ±π : pile en face
    const b = Math.abs(a), vise = Math.min(Math.PI - CADRE.quart, Math.max(CADRE.quart, b)), e = (vise - b) * (a < 0 ? -1 : 1);
    yaw += e * (1 - Math.exp(-dt * 1.1)) * Math.min(1, (camCalme - CADRE.attente) / 1.2);
  }
}
let camSlide = 0; const camO = new V3(), camPush = new V3(), camN = new V3(), camDir = new V3();
function updateCamera(dt) {
  const s = v.length();
  if (mode === 'menu') yaw += dt * .12;
  camZ += (CAM_K[settings.cam] - camZ) * (1 - Math.exp(-dt * 6));
  if (mode === 'play') cadrage(dt, s);
  const dist = mode === 'menu' ? 15 + Math.min(s, 90) * .07 : cadD * camZ;
  camT.copy(p); camT.y += (mode === 'menu' ? 1.15 : Math.min(1.15, .09 * dist)) - floorEase; // (chat à 4 pattes : la caméra vise plus bas)
  // bras de caméra amorti : elle suit le chat avec un léger retard (surtout en hauteur, où les arcs secouaient la vue) ;
  // elle se recale d'un coup après une téléportation ou dans le menu
  if (mode !== 'play' || camTs.distanceToSquared(camT) > 400) camTs.copy(camT);
  else { const kh = 1 - Math.exp(-dt * 30), kv = 1 - Math.exp(-dt * (9 + (wallN && !grounded ? 12 : 0) + Math.max(0, Math.abs(v.y) - 18) * .5)); /* (en chute rapide, elle le rattrape : il ne sort plus par le bas de l'écran) */ camTs.x += (camT.x - camTs.x) * kh; camTs.z += (camT.z - camTs.z) * kh; camTs.y += (camT.y - camTs.y) * kv; }
  const cp = Math.max(pitch - (mode === 'play' ? CADRE.bas * cadSol : 0), -.45); // la caméra ne descend pas plus bas ; au-delà, elle lève seulement le regard
  off.set(Math.sin(yaw) * Math.cos(cp), Math.sin(cp), Math.cos(yaw) * Math.cos(cp));
  const L = nearB(camT, dist + 6).filter(b => !b.cable); // les accroches des câbles ne bloquent pas la caméra
  // point de départ : le chat, écarté du mur s'il y est collé (sinon la caméra ne verrait pas ce mur et reculerait dedans)
  camO.copy(pushOut(want.copy(camTs), L, CPAD)).sub(camTs); camPush.lerp(camO, 1 - Math.exp(-dt * 18)); camO.copy(camTs).add(camPush);
  const h = raycast(camO, off, dist, L, CRAY);
  want.copy(off).multiplyScalar(dist);
  // mur juste derrière le chat (accroché, en train de grimper) : la caméra glisse le long de la façade au lieu de s'écraser dessus
  const near = h && !grounded && mode === 'play' ? Math.min(1, Math.max(0, (3 - Math.abs(camO.clone().sub(p).addScaledVector(off, h.t).dot(h.n))) / 1.5)) : 0;
  if (near > 0) { if (camSlide < .02) camN.copy(h.n); else camN.lerp(h.n, 1 - Math.exp(-dt * 6)).normalize(); }
  camSlide += (near - camSlide) * (1 - Math.exp(-dt * 10));
  const into = Math.max(0, -off.dot(camN)); // 0 : elle longe le mur ; 1 : elle est pile en face du vide, le mur dans le dos
  if (camSlide > .01) { want.addScaledVector(camN, into * dist * camSlide); want.y += 2.4 * into * into * camSlide; }
  camDir.copy(want); const wl = camDir.length() || 1; camDir.multiplyScalar(1 / wl);
  const h2 = raycast(camO, camDir, wl, L, CRAY), dd = h2 ? Math.max(.6, h2.t - .1) : wl;
  if (dd < camDist) camDist = dd; else camDist += (dd - camDist) * (1 - Math.exp(-dt * 4));
  want.copy(camO).addScaledVector(camDir, camDist);
  pushOut(want, L, IPAD); // filet de sécurité, sans à-coup
  if (want.y < 1.1) want.y = 1.1;
  camera.position.copy(want);
  const lookUp = Math.max(0, -.45 - pitch) / .65; // 0 → 1 : on vise de plus en plus haut sur les façades
  lookUpS += (lookUp * camDist - lookUpS) * Math.min(1, dt * 8); // (lissé : la vue ne bascule plus d'un coup vers le ciel quand la caméra se rapproche)
  want.set(camTs.x, camTs.y + lookUpS * 1.7, camTs.z);
  if (camSlide > .01 && into > 0) { // le regard reste entre le chat et la direction visée
    want.sub(camera.position).normalize().addScaledVector(off, -2 * into * camSlide).add(camera.position); }
  camera.lookAt(want);
  // inclinaison : la caméra penche vers le fil quand il tire fort, et dans les virages (comme une moto)
  { let want = 0;
    if (mode === 'play' && !grounded) {
      const s2 = Math.min(1, v.length() / 45);
      if (anchor) { const rx = Math.cos(yaw), rz = -Math.sin(yaw); want += -((anchor.x - p.x) * rx + (anchor.z - p.z) * rz) / Math.max(8, p.distanceTo(anchor)) * .3 * s2; }
      let dy = yaw - camYawPrev; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); want += Math.max(-1, Math.min(1, dy / Math.max(dt, 1e-3) * .3)) * .11 * s2;
    }
    camYawPrev = yaw; camRoll += (want * (RM ? .4 : 1) - camRoll) * Math.min(1, dt * 3.5);
    camera.rotateZ(camRoll); }
  hero.visible = camera.position.distanceTo(p) > 1.5; // trop près : on masque le héros plutôt que de voir l'intérieur de son casque
  // champ de vision : s'élargit nettement avec la vitesse (58° à l'arrêt, ~98° lancé), avec des à-coups sur les accélérations
  const fov = (mode === 'play' ? 58 + 40 * Math.pow(Math.min(s, 100) / 100, .85) : 64 + 34 * Math.pow(Math.min(s, 100) / 100, .85)) + fovKick * 12;
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix();
  camFeel(dt);
}

function updateRings(dt) {
  let near = null, nd = 1e9;
  for (const r of rings) {
    if (r.got) continue;
    r.m.rotation.y = r.base + Math.sin(T * 1.5 + r.pos.x) * .3;
    const d = r.pos.distanceTo(p);
    if (mode === 'play' && d < 8.5) {
      r.got = true; r.m.visible = false; got++; sfx.ring(); popAtHero(got === RINGS ? tr().done : '+1', '');
      if (got === RINGS) {
        sfx.win();
        if (!best || runT < best) { best = runT; try { localStorage.setItem('hv-best', String(best)); } catch (e) {} }
        document.exitPointerLock?.(); showMenu('end'); hadLock = false;
      }
      continue;
    }
    if (d < nd) { nd = d; near = r; }
  }
  const mk = $('marker');
  if (!near || mode !== 'play') { mk.style.display = 'none'; return; }
  const s = near.pos.clone().project(camera);
  let x = s.x, y = s.y;
  if (s.z > 1) { x = -x; y = -y; const m = Math.max(Math.abs(x), Math.abs(y)) || 1; x /= m; y /= m; }
  const W = innerWidth, H = innerHeight;
  let px = (x * .5 + .5) * W, py = (-y * .5 + .5) * H - 22;
  px = Math.min(W - 50, Math.max(50, px)); py = Math.min(H - 40, Math.max(110, py));
  mk.style.display = 'block'; mk.style.left = px + 'px'; mk.style.top = py + 'px';
  mk.textContent = Math.round(nd) + ' m';
}

// plus de cible affichée : le point d'accroche est choisi au clic, selon la direction prise
function updateHook() { $('hook').style.display = 'none'; }

let last = performance.now(), figeN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.min((now - last) / 1000, 1 / 20); last = now;
  // en pause, tout se fige (héros, ville, horloge du jeu, délais) : on ne fait que réafficher l'image ; les 2 premières images servent à cadrer si la page s'ouvre en pause
  figeN = mode === 'pause' ? figeN + 1 : 0;
  if (figeN < 3) {
  const dt = figeN ? 1e-4 : raw * timeScale(raw) * BANC.slow; T += dt; bancTick(dt); // ralenti éventuel au sommet d'une figure
  if (mode === 'play') { for (let i = 0; i < 3; i++) step(dt / 3); if (started && got < RINGS) runT += dt; tutoTick(dt); } // course finie : le chrono s'arrête (balade libre)
  else if (mode === 'menu') { step(dt); }
  updateCamera(dt); bancCamera(); animHero(dt); updateAccueil(dt); updateRues(); updateRings(dt); succTick(dt); updateHook(); updateFx(dt); updateSpeedFx(dt); updateCity(dt); updateLife(dt); updateShadows(); updateBlobs(); if (mode === 'play') figureApex();
  }
  sky.position.copy(camera.position);
  const s = v.length();
  postMat.uniforms.spd.value = (RM ? .5 : 1) * Math.min(1, Math.max(0, (s - 22) / 34, dashT / DASH_D * .7));
  postMat.uniforms.blur.value = (RM ? .4 : 1) * Math.min(1, Math.max(0, (s - 60) / 90) + dashT / DASH_D * .5);
  postMat.uniforms.time.value = T; postMat.uniforms.bloom.value = .18 + .7 * nightAmt; water.material.uniforms.time.value = T;
  if (mus) {
    // en pause ou au menu la musique est étouffée ; en vol elle s'ouvre un peu avec la vitesse
    // fondu enchaîné entre les deux morceaux (≈ 2 s) : lo-fi à l'accueil et à la fin, musique de jeu en course et en pause
    const lofiOn = mode === 'menu' || mode === 'end' ? 1 : 0, kx = Math.min(1, raw * .6);
    musMix.lofi += (lofiOn - musMix.lofi) * kx; musMix.jeu += (1 - lofiOn - musMix.jeu) * kx;
    mus.tone.frequency.setTargetAtTime(mode === 'play' ? 4200 + Math.min(s, 90) * 30 : 6000, ac.currentTime, .3);
    mus.out.gain.setTargetAtTime(settings.music * 1.6 * musMix.lofi, ac.currentTime, .08);
    if (jm) {
      jm.tone.frequency.setTargetAtTime(mode === 'play' ? 9000 : 900, ac.currentTime, .3); // en pause, la musique de jeu est étouffée
      jm.out.gain.setTargetAtTime(settings.music * 1.5 * musMix.jeu, ac.currentTime, .08);
    }
  }
  if (sfxOut) sfxOut.gain.setTargetAtTime(settings.sfx, ac.currentTime, .08);
  if (ac && windG) {
    const k = mode === 'play' ? .04 + Math.pow(Math.min(s / 90, 1), 1.3) * 1.6 : 0;
    windG.gain.setTargetAtTime(k, ac.currentTime, .15); windF.frequency.setTargetAtTime(500 + s * 45, ac.currentTime, .15);
    if (windSrc) windSrc.playbackRate.setTargetAtTime(.85 + Math.min(s, 90) / 200, ac.currentTime, .3);
    // la rumeur de la ville s'entend au sol et s'efface en prenant de la hauteur
    const low = Math.max(.15, 1 - p.y / 160);
    cityG.gain.setTargetAtTime((mode === 'play' ? .5 * low : .15) * (.6 + .4 * dayAmt), ac.currentTime, .4); // la ville est plus calme la nuit
    if (jourG) jourG.gain.setTargetAtTime((mode === 'play' ? .45 * Math.max(.3, low) : .12) * dayAmt, ac.currentTime, .6);
    if (nuitG) nuitG.gain.setTargetAtTime((mode === 'play' ? .35 * Math.max(.3, low) : .1) * nightAmt * nightAmt, ac.currentTime, .6);
  }
  $('hRings').textContent = tr().rings + ' ' + got + ' / ' + RINGS;
  $('hTime').textContent = fmt(runT);
  $('hSpd').textContent = Math.round(s * KMH) + ' km/h' + (mode === 'play' && sprintActive() ? ' ⚡' : '');
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
}

