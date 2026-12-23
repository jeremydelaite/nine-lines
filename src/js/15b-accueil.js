// ---------- écran d'accueil : le chat assis au bord d'un toit joue avec sa pelote, la ville derrière ----------
// le toit : un immeuble moyen près du départ ; le chat s'assoit au bord qui donne sur le départ, tourné vers la rue
const ACCU = (() => {
  // on cherche un toit près du départ d'où la vue est dégagée : rien de plus haut devant le bord, sur 150 m
  let best = null, bestEx = null, bd = 1e9;
  for (const b of B) {
    if (b.noCol || b.cable || b.vel) continue;
    const h = b.max.y, w = b.max.x - b.min.x, d = b.max.z - b.min.z;
    if (h < 40 || h > 110 || w < 12 || d < 12) continue;
    const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, dd = Math.hypot(cx - START.x, cz - START.z);
    if (dd > 400 || dd > bd) continue;
    for (const ex of [[b.max.x, cz, 1, 0], [b.min.x, cz, -1, 0], [cx, b.max.z, 0, 1], [cx, b.min.z, 0, -1]]) {
      let blocked = false;
      for (const o of B) {
        if (o === b || o.noCol || o.max.y < h - 6) continue;
        const ox = (o.min.x + o.max.x) / 2 - ex[0], oz = (o.min.z + o.max.z) / 2 - ex[1];
        const along = ox * ex[2] + oz * ex[3], lat = Math.abs(ox * ex[3] - oz * ex[2]);
        if (along > 0 && along < 150 && lat < 20 + along * .45) { blocked = true; break; }
      }
      if (blocked) continue;
      // la caméra se pose sur le toit, devant le chat : sa place (et tout son balancement) doit être libre
      const out = new V3(ex[2], 0, ex[3]), sd = new V3().crossVectors(Y, out), cat = new V3(ex[0] - ex[2] * 1.2, h + 1, ex[1] - ex[3] * 1.2);
      for (const sg of [1, -1]) {
        const fc = out.clone().multiplyScalar(-.8).addScaledVector(sd, .6 * sg).normalize(), fs = new V3().crossVectors(Y, fc);
        const free = [-1, 0, 1].every(k => {
          const c = cat.clone().addScaledVector(fc, 4.6).addScaledVector(fs, .9 * k); c.y += .35;
          return !insideAny(c, B) && !B.some(o => o !== b && o.max.y > h + .2 && c.x > o.min.x - 1 && c.x < o.max.x + 1 && c.z > o.min.z - 1 && c.z < o.max.z + 1 && o.min.y < h + 3);
        });
        if (free) { bd = dd; best = b; bestEx = ex.concat(sg); break; }
      }
      if (best === b) break;
    }
  }
  const b = best || { min: new V3(START.x - 8, 0, START.z - 8), max: new V3(START.x + 8, 40, START.z + 8) };
  const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
  const ex = bestEx || [b.max.x, cz, 1, 0];
  const out = new V3(ex[2], 0, ex[3]), side = new V3().crossVectors(Y, out);
  // le chat s'assoit au bord, la rue et la ville dans son dos ; il se tourne à demi vers la caméra posée sur le toit
  const face = out.clone().multiplyScalar(-.8).addScaledVector(side, .6 * (ex[4] || 1)).normalize();
  return { p: new V3(ex[0] - ex[2] * 1.2, b.max.y + 1, ex[1] - ex[3] * 1.2), out, face, side: new V3().crossVectors(Y, face), t: 0, mimic: { k: 'accueil', t: 0, d: 1e9, where: 'sol' } };
})();
// sa pelote : la même que celle du fil, en rose, avec un bout de laine qui traîne
const accBall = yarnBall.clone(true);
accBall.traverse(m => { if (m.material && m.material !== inkMat) { m.material = m.material.clone(); m.material.color.set('#ff4f8b').multiplyScalar(PEL.clair); } });
const ACC_R = .26; accBall.scale.setScalar(ACC_R / .42); accBall.visible = false; scene.add(accBall);
const ACC_A = .34; // la pelote va et vient de ± 34 cm, à portée de pattes
let accX = ACC_A, accRoll = 0;
const ACCU_PER = 2, ACC_TAPES = [2, 1, 2, 0, 1, 2, 1]; // un aller toutes les 2 s ; petits coups donnés avant de renvoyer
function accPhase(t) { const k = Math.floor(t / ACCU_PER), s = t - k * ACCU_PER; return { k, s, D: ACCU_PER, tapes: ACC_TAPES[k % ACC_TAPES.length], f: s / ACCU_PER, sgn: k % 2 ? -1 : 1 }; }
let accCote = 0;
function updateAccueil(dt) {
  const on = mode === 'menu';
  accBall.visible = on && menuSub !== 'skins';
  document.getElementById('menu').classList.toggle('chat', on);
  if (!on) return;
  ACCU.t += dt; ACCU.mimic.t = ACCU.t; ACCU.mimic.k = menuSub === 'skins' ? 'sit' : 'accueil'; // (skins : assis sans sa pelote, la robe bien visible)
  p.copy(ACCU.p); v.set(0, 0, 0);
  // pelote : position latérale ; elle file vite après le coup puis ralentit (le roulement suit)
  const { s, sgn } = accPhase(ACCU.t), e = 1 - Math.pow(1 - Math.min(1, s / 1.7), 2.4);
  const nx = sgn * ACC_A * (1 - 2 * e), dx = nx - accX; accX = nx; accRoll += dx / ACC_R;
  const bp = ACCU.p.clone().addScaledVector(ACCU.face, .78).addScaledVector(ACCU.side, accX); bp.y = ACCU.p.y - 1 + ACC_R;
  accBall.position.copy(bp); accBall.rotation.set(0, 0, 0);
  accBall.rotateOnWorldAxis(ACCU.face, -accRoll); // roule sur le toit
  if (menuSub === 'skins') { p.copy(ACCU.p); return; } // caméra : skinVitrine (15e)
  // caméra : devant lui, un peu plus bas que le titre, elle respire doucement
  const sw = Math.sin(ACCU.t * .22);
  camera.position.copy(ACCU.p).addScaledVector(ACCU.face, 4.6 - .3 * accCote).addScaledVector(ACCU.side, .9 * sw).add(new V3(0, .35, 0));
  // on vise au-dessus du chat : il se retrouve en bas de l'écran, sous les boutons, la ville derrière lui
  // écran large et menu ouvert : le chat joue à droite des boutons, bien visible ; sinon au centre, sous le titre
  const cote = $('gate').hidden && camera.aspect > 1.15 ? 1 : 0; accCote += (cote - accCote) * Math.min(1, dt * 3);
  camera.lookAt(ACCU.p.x + ACCU.out.x * 2, ACCU.p.y + 2.05 - 1.35 * accCote, ACCU.p.z + ACCU.out.z * 2);
  camera.rotateY(Math.atan(.6 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect) * accCote);
}
// la pose : assis, il suit la pelote des yeux et lui donne des coups de patte
function accPose(t, P) { P.hy = -accX * 1.1; P.hx = .34; P.tail = .8; } // (les pattes : chatJoue, dans 04d)
