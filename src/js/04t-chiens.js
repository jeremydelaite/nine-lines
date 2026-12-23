// ---------- chiens en 3D : labradors et corgis (données dans 04r-chiens.js), sans squelette : la carte graphique plie pattes, tête et queue ----------
// Dans la rue, ils marchent à côté de leur maître ; au parc, ils courent en liberté autour de lui.
// T : taille (unité du modèle) ; amp : demi-pas d'une patte (unité du modèle) ; trot : vitesse où il passe de la marche au trot
// loin : au-delà, on ne les dessine plus ; pres : distance du modèle détaillé
const CHIEN = { pres: 30, loin: 190, vu: 16, libre: 6.5, course: 3.4 };
const RACES = {
  labrador: { T: .66, amp: .36, trot: 2.1, robes: [[.86, .77, .84], [.86, .77, .84], [.92, 1.02, 1.6], [.46, .36, .42], [.17, .2, .44]] }, // sable, crème, chocolat, noir
  corgi: { T: .5, amp: .25, trot: .9, robes: [[.92, .74, .9], [.92, .74, .9], [.8, .6, .8], [.24, .36, 1.3]] },                              // roux, roux foncé, noir
};
// pA = phase du pas, élan (0 arrêté, 1 en marche), trot (0 marche, 1 trot), assise au sol ; pB = tête (côté, hauteur), queue, rien
const plieChien = (av, ar, hanche, cou, pivot, queue) => `
 vec3 nn = normal; { float y0 = q.y, z0 = q.z, c = step(0., q.x), f = smoothstep(${av}, z0), h = 1. - smoothstep(${ar}, z0), l = max(f, h);
  float t = clamp((${hanche} - y0) / (${hanche} - .1), 0., 1.) * l * smoothstep(0., .09, abs(q.x)), e = step(h, f);
  float d = mix(.62, .5, pA.z), u = fract(pA.x - c * .5 - e * mix(.25, .5, pA.z)), w = clamp((u - d) / (1. - d), 0., 1.);
  float x = u < d ? 1. - 2. * u / d : -cos(3.14159 * w), v = sin(3.14159 * w) * pA.y, b = 4. * t * (1. - t);
  q.z += AMP * pA.y * x * t + v * b * mix(-.05, .1, e); q.y += v * t * t * AMP * .75; q.y -= v * (z0 - mix(${ar.split(',')[0]} - .2, ${av.split(',')[1]}, e)) * .35 * (1. - smoothstep(.1, .3, y0)) * l;
  q.y += .022 * pA.y * cos(12.5664 * pA.x) * (1. - t); }
 { float g = q.y + .55 * (q.z - .4), te = smoothstep(${cou}, g) * step(-.2, position.z); if (te > 0.) { vec3 c = vec3(0., ${pivot}); q -= c;
  float a = pB.y * te, u = cos(a), w = sin(a); q.yz = mat2(u, w, -w, u) * q.yz; nn.yz = mat2(u, w, -w, u) * nn.yz;
  a = pB.x * te; u = cos(a); w = sin(a); q.xz = mat2(u, -w, w, u) * q.xz; nn.xz = mat2(u, -w, w, u) * nn.xz; q += c; } }
 { float te = 1. - smoothstep(${queue}, position.z); if (te > 0.) { float a = pB.z * te, u = cos(a), w = sin(a), zq = ${queue.split(',')[1]}; q.z -= zq; q.xz = mat2(u, -w, w, u) * q.xz; nn.xz = mat2(u, -w, w, u) * nn.xz; q.z += zq; } }`;
const PLIE_CHIEN = { // devant et arrière : où commencent les pattes en z ; hauteur des hanches ; cou ; pivot de la tête ; racine de la queue
  labrador: plieChien('.12, .32', '-.2, -.02', '.9', '1.0, 1.32', '1.08, .36', '-.72, -.52'),
  corgi: plieChien('.1, .3', '-.36, -.14', '.58', '.74, 1.0', '.82, .38', '-.86, -.73'),
};
// la robe ne colore que le poil fauve : le blanc, le collier, le nez et les yeux gardent leur couleur
const POIL = `{ vec3 k = texture2D(map, vUv).rgb; float r = max(k.r, .01), m = smoothstep(.3, .45, k.g / r) * (1. - smoothstep(.5, .68, k.b / r)) * smoothstep(.4, .6, k.r); diffuseColor.rgb *= mix(vec3(1.), vColor, m); }`;
{
  const maitres = [...DOGS.map(g => g.pd), ...RP.folk.filter((f, i) => f.parc && i % 3 !== 1)];
  DOGS.length = 0;
  maitres.forEach((o, i) => { const race = i % 2 ? 'corgi' : 'labrador', R = RACES[race]; DOGS.push({ pd: o, race, R, libre: !!o.parc, c: new THREE.Color(...R.robes[(i * 7 >> 1) % R.robes.length]), s: R.T * (.9 + (i * .618) % 1 * .2), ph: (i * .37) % 1, vit: 0, go: 0, tr: 0, bk: 0, barkT: (i * .7) % 2, hop: 0, tx: 0, tz: 0, pause: i % 4, tete: 0, haut: 0, vise: 0, flaire: 0 }); });
}
const CHIENS_3D = {}; for (const r in RACES) CHIENS_3D[r] = objet3D(r, Math.max(1, DOGS.filter(g => g.race === r).length), PLIE_CHIEN[r].replaceAll('AMP', RACES[r].amp.toFixed(3)), RACES[r].T, { couleur: 0x868686, poil: POIL });
const CHI = { A: [0, 0, 0, 0], B: [0, 0, 0, 0], q: new THREE.Quaternion(), p: new V3(), s: new V3(), m: new THREE.Matrix4() };
function solLibre(x0, z0, x1, z1, murs) { // aucun arbre ni objet sur ce trajet
  const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l)); if (Math.hypot(x1 - PARK.cx, z1 - PARK.cz) < 34) return false;
  for (let k = 0; k <= n; k++) if (insideAny(CHI.p.set(x0 + (x1 - x0) * k / n, .6, z0 + (z1 - z0) * k / n), murs, .5)) return false;
  return true;
}
function updateDogs(dt) {
  const cp = camera.position, { A, B: Bp } = CHI; for (const r in CHIENS_3D) CHIENS_3D[r].debut();
  for (const g of DOGS) {
    const o = g.pd, R = g.R, ox = g.libre ? o.px : o.x, oz = g.libre ? o.pz : o.z; g.vu = false;
    if (o.loin || ox === undefined || Math.hypot(ox - cp.x, oz - cp.z) > CHIEN.loin) { g.x = undefined; continue; }
    const fx = Math.sin(o.yaw || 0), fz = Math.cos(o.yaw || 0);
    if (g.x === undefined) { g.x = ox + fz * .85 + fx * .5; g.z = oz - fx * .85 + fz * .5; g.yaw = o.yaw || 0; g.tx = g.x; g.tz = g.z; g.vit = 0; }
    const dx = p.x - g.x, dz = p.z - g.z, dh = Math.hypot(dx, dz), voit = mode === 'play' && dh < CHIEN.vu && Math.abs(p.y - (g.libre ? 1 : 2)) < 8 && !o.fallT;
    let ax, az, vm; // ax, az : le déplacement voulu ; vm : la vitesse voulue
    if (g.libre) { // en liberté : il file d'un coin à l'autre autour de son maître, flaire, puis repart ; il s'arrête pour aboyer après le chat
      ax = g.tx - g.x; az = g.tz - g.z; const l = Math.hypot(ax, az);
      if (voit) vm = 0; else if (g.pause > 0) { g.pause -= dt; vm = 0; if (g.pause <= 0) { const m = nearB(CHI.p.set(ox, 0, oz), 12); for (let k = 0; k < 8; k++) { const a = Math.random() * 6.283, r = 1.4 + Math.random() * CHIEN.libre, x = ox + Math.cos(a) * r, z = oz + Math.sin(a) * r; if (solLibre(g.x, g.z, x, z, m)) { g.tx = x; g.tz = z; break; } } g.vif = Math.random() < .5 ? CHIEN.course : 1.5; } }
      else if (l < .15) { g.pause = 1 + Math.random() * 4; g.flaire = Math.random() < .6 ? 1 : 0; vm = 0; } else vm = Math.min(g.vif || 1.5, .5 + l * 2);
      g.vit += (vm - g.vit) * Math.min(1, dt * 5);
      if (l > .01 && g.vit > .02) { const k = Math.min(l, g.vit * dt) / l; g.x += ax * k; g.z += az * k; }
    } else { // en laisse : à côté de son maître, un peu devant
      ax = ox + fz * .85 + fx * .5 - g.x; az = oz - fx * .85 + fz * .5 - g.z; const k = Math.min(1, dt * 6), l = Math.hypot(ax, az); g.x += ax * k; g.z += az * k;
      if (dt > 0) g.vit += (Math.min(6, l * k / dt) - g.vit) * Math.min(1, dt * 9);
      if (g.vit < .2 && Math.random() < dt * .35) g.flaire = g.flaire ? 0 : 1; if (g.vit > .4) g.flaire = 0;
    }
    const d = Math.hypot(g.x - cp.x, cp.y - 1, g.z - cp.z), marche = g.vit > .2, cap = marche && Math.hypot(ax, az) > .01 ? Math.atan2(ax, az) : voit ? Math.atan2(dx, dz) : g.libre ? g.yaw : o.yaw || 0;
    g.yaw += Math.max(-7 * dt, Math.min(7 * dt, angleVers(g.yaw, cap) * Math.min(1, dt * 8)));
    g.go += (Math.min(1, g.vit / (R.trot * .55)) - g.go) * Math.min(1, dt * 9); g.tr += ((g.vit > R.trot ? 1 : 0) - g.tr) * Math.min(1, dt * 5);
    g.ph = (g.ph + g.vit * dt * (.62 - .12 * g.tr) / (2 * R.amp * g.s * Math.max(.35, g.go))) % 1; // les pattes avancent d'autant que le corps : elles ne glissent pas
    if (voit && dh < 6 && !g.salue) { g.salue = true; succPlus('chiens', 1); }
    // le chat est là : il le suit de la tête, sautille et aboie
    g.bk += ((voit ? 1 : 0) - g.bk) * Math.min(1, dt * 5);
    if (voit && (g.barkT -= dt) < 0) { g.barkT = 1.1 + Math.random() * 1.4; g.hop = .3; if (dh < CHIEN.vu) sfx.bark(Math.hypot(g.x - cp.x, g.z - cp.z)); if (Math.random() < .2) popAtHero('OUAF!', 'pk'); }
    g.hop = Math.max(0, g.hop - dt); const saut = Math.sin(g.hop / .3 * Math.PI);
    if (!voit && Math.random() < dt * .6) g.vise = (Math.random() - .5) * 1.4;
    const but = voit ? Math.max(-1.15, Math.min(1.15, angleVers(g.yaw, Math.atan2(dx, dz)))) : g.vise * (marche ? .4 : 1), bas = voit ? -Math.min(.5, Math.max(-.1, Math.atan2(p.y - .8, dh))) : g.flaire && !marche ? .75 + Math.sin(T * 7 + g.barkT) * .06 : 0;
    g.tete += (but - g.tete) * Math.min(1, dt * 7); g.haut += (bas - g.haut) * Math.min(1, dt * 6);
    A[0] = g.ph; A[1] = g.go; A[2] = g.tr; A[3] = 0; Bp[0] = g.tete; Bp[1] = g.haut - saut * .35; Bp[2] = Math.sin(T * (g.bk > .5 || g.libre ? 17 : 9) + g.barkT * 0 + g.s * 40) * (g.race === 'corgi' ? .35 : .5); Bp[3] = 0;
    g.vu = true; g.y = (g.libre ? .02 : CURB + .01) + saut * .12;
    CHI.q.setFromAxisAngle(Y, g.yaw); CHIENS_3D[g.race].place(CHI.m.compose(CHI.p.set(g.x, g.y, g.z), CHI.q, CHI.s.setScalar(g.s)), d < CHIEN.pres, A, Bp, g.c);
  }
  for (const r in CHIENS_3D) CHIENS_3D[r].fin();
}
