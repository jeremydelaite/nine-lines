// ---------- figures du modèle : saltos, tonneaux, et figures au bout de la laine ----------
// Réglages : poses des figures au bout du fil (pattes le long du corps : 1.4 ; devant : -1.4)
const FIG = { q0: null, fin: -9, k: 0, tour: 0, vit: 0 };
const FPOSE = {
  boule: { f: [-1.0, 2.1, -1.1], r: [-1.55, 2.3, -1.6], s: 1.25, n: .8 },      // vraiment roulé : dos rond, genoux au ventre
  fleche: { f: [1.3, .25, .3], r: [.95, -.15, .25], s: -.12 },                  // vrille : gainé, les pattes le long du corps
  vol: { f: [-1.35, -.05, .3], r: [1.15, -.3, .45], s: -.2, fz: .12, rz: .1 }, // superman : étiré à l'horizontale
};
function figPose(k, t) { // figure au bout du fil
  if (k === 'boule') return FPOSE.boule; if (k === 'superman') return FPOSE.vol; if (k === 'vrille') return swTr.v.pose === 'etoile' ? CPOSE.star : FPOSE[swTr.v.pose];
  // ciseaux : grandes foulées dans le vide, les pattes avant en contretemps ; la patte se plie quand elle revient devant
  const s = Math.sin(t * 13), c = Math.cos(t * 13), pl = x => Math.max(0, x);
  return { f: [.35 - .75 * s, .35 + .8 * pl(-c), .2], fR: [.35 + .75 * s, .35 + .8 * pl(c), .2], r: [.15 + 1.0 * s, .3 + .9 * pl(c), -.3], rR: [.15 - 1.0 * s, .3 + .9 * pl(-c), -.3], s: .1 };
}
const figEnv = () => swTr ? cSmooth(Math.max(0, Math.min(1, swTr.t / .22, (swTr.d - swTr.t) / .22))) : 0;
// temps restant d'une figure à finir avant de toucher le sol : elle accélère au lieu de sauter à la fin
const figHate = (r, presse) => presse ? Math.max(1, r / .09) : 1;
// il se déplie avant la fin du tour (0 : en boule … 1 : pattes tendues, prêt à se recevoir)
const figOuvre = () => { const k = spinT > 0 ? 1 - spinT / SPIN_T : flipT > 0 ? 1 - flipT / flipLen : 1; return cSmooth(Math.max(0, Math.min(1, (k - .55) / .42))); };
function chatFigures(dt) {
  const B = chatBones, tour = spinT > 0 || flipT > 0, side = spinT > 0 && (spinKind === 'left' || spinKind === 'right');
  FIG.k += ((tour && !side ? 1 - figOuvre() : 0) - FIG.k) * Math.min(1, dt * 16);
  if (FIG.k > .01) { B.neck1.rotateX(.35 * FIG.k); B.head.rotateX(.45 * FIG.k); } // le menton rentré
  // tonneau : l'avant part le premier, l'arrière suit (comme un chat qui se retourne)
  const kv = side ? Math.sin(Math.PI * (1 - spinT / SPIN_T)) * (spinKind === 'right' ? 1 : -1) : 0; FIG.vit += (kv - FIG.vit) * Math.min(1, dt * 18);
  if (Math.abs(FIG.vit) > .01) { B.spine1.rotateZ(.3 * FIG.vit); B.spine_03.rotateZ(.3 * FIG.vit); B.chest.rotateZ(.25 * FIG.vit); }
  if (FIG.q0) { // il tourne autour du milieu de son corps, pas autour de ses pattes
    hero.updateMatrixWorld(true);
    const c = B.hips.getWorldPosition(new V3()).add(B.chest.getWorldPosition(_ca)).multiplyScalar(.5).sub(hero.position);
    const r = c.clone().applyQuaternion(hero.quaternion.clone().invert()).applyQuaternion(FIG.q0);
    hero.position.add(r.sub(c)); FIG.q0 = null;
  }
  hero.updateMatrixWorld(true);
}
