// ---------- rues vivantes : arbres d'alignement, lampadaires qui s'allument la nuit, bancs, jardinières ----------
// posés au bord des trottoirs (entre les passants et la chaussée), sans collision (des milliers d'objets ralentiraient
// les rayons de la laine) ; on évite les carrefours, le parc, le chantier, les escaliers du métro et les rampes des ponts
const rueHash = (x, z, k) => { const s = Math.sin(x * 91.17 + z * 47.53 + k * 13.31) * 24634.6345; return s - Math.floor(s); };
const RUE_T = [], RUE_L = [], RUE_B = [], RUE_P = [];
{
  const off = BS / 2 + 2.6; // au bord de la bordure, côté rue
  const onRamp = (x, z) => RAMPS.some(r => x > r.x0 - 3 && x < r.x1 + 3 && z > r.z0 - 3 && z < r.z1 + 3);
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    const cx = i * P, cz = j * P;
    if (inPark(cx, cz, 2) || inSite(cx, cz, 2)) continue;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tx = -nz, tz = nx; // le long du trottoir
      for (const u of [-28, -14, 0, 14, 28]) {
        const x = cx + nx * off + tx * u, z = cz + nz * off + tz * u;
        if (Math.abs(x) > EDGE - 6 || Math.abs(z) > EDGE - 6 || onRamp(x, z)) continue;
        const r = rueHash(x, z, 1);
        if (Math.abs(u) === 28) { if (r < .85) RUE_L.push({ x, z, nx, nz }); continue; } // lampadaires aux deux bouts
        if (r < .72) RUE_T.push({ x, z, h: 3.2 + rueHash(x, z, 2) * 2.2, s: 2.1 + rueHash(x, z, 3) * 1.3, c: new THREE.Color().setHSL(.24 + rueHash(x, z, 4) * .14, .5, .3 + rueHash(x, z, 5) * .12) });
        else if (r < .86) RUE_B.push({ x: x + tx * 3, z: z + tz * 3, nx, nz });
        else RUE_P.push({ x, z, c: new THREE.Color().setHSL(rueHash(x, z, 6) < .5 ? .95 : .12, .7, .6) });
      }
    }
  }
}
// dans le parc : des lampadaires le long de l'allée ronde et des diagonales
{
  const pose = (x, z, nx, nz) => { if (x > PARK.x0 + 4 && x < PARK.x1 - 4 && z > PARK.z0 + 4 && z < PARK.z1 - 4 && !trees.some(t => Math.hypot(t.x - x, t.z - z) < 3)) RUE_L.push({ x, z, nx, nz, y: 0 }); };
  for (let k = 0; k < 12; k++) { const a = (k + .5) / 12 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pose(PARK.cx + c * 37.6, PARK.cz + s * 37.6, -c, -s); }
  for (const [c, s] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const [r, d] of [[46, 1], [64, -1], [82, 1]]) pose(PARK.cx + (c * r - s * d * 3.4) * Math.SQRT1_2, PARK.cz + (s * r + c * d * 3.4) * Math.SQRT1_2, s * d * Math.SQRT1_2, -c * d * Math.SQRT1_2);
}
// arbres : tronc fin, houppier en deux boules (plus naturel qu'une seule), petit carré de terre au pied
const rueTrunk = inst(new THREE.CylinderGeometry(.18, .26, 1, 6), toon(0x5e4232), RUE_T.length, 1.3);
const rueLeaf = inst(new THREE.IcosahedronGeometry(1, 1), toon(0xffffff), RUE_T.length * 2, 1.08);
const rueSoil = inst(new THREE.BoxGeometry(1.8, .06, 1.8), toon(0x3a2a22), RUE_T.length);
RUE_T.forEach((t, i) => {
  rueTrunk.set(i, PO.set(t.x, CURB + t.h / 2, t.z), Q0, SC.set(1, t.h, 1));
  rueLeaf.set(i * 2, PO.set(t.x, CURB + t.h + t.s * .45, t.z), QT.setFromEuler(EU.set(rueHash(t.x, t.z, 7) * 3, rueHash(t.x, t.z, 8) * 3, 0)), SC.set(t.s, t.s * .9, t.s), t.c);
  const c2 = t.c.clone().offsetHSL(.02, 0, .06);
  rueLeaf.set(i * 2 + 1, PO.set(t.x + t.s * .35, CURB + t.h + t.s * 1.05, t.z - t.s * .25), QT.setFromEuler(EU.set(1, 2, 0)), SC.set(t.s * .7, t.s * .65, t.s * .7), c2);
  rueSoil.set(i, PO.set(t.x, CURB + .03, t.z), Q0, SC.set(1, 1, 1));
});
rueTrunk.done(); rueLeaf.done(); rueSoil.done();
// lampadaires : mât, bras vers la chaussée, lanterne (éteinte le jour, jaune chaud la nuit)
const rueLampM = new THREE.MeshBasicMaterial({ color: 0x8a8478 });
const ruePole = inst(new THREE.CylinderGeometry(.09, .13, 1, 6), toon(0x2a2a3a), RUE_L.length, 1.4);
const rueArm = inst(new THREE.BoxGeometry(.1, .1, 1.6), toon(0x2a2a3a), RUE_L.length, 1.4);
const rueHead = inst(new THREE.BoxGeometry(.5, .18, .8), rueLampM, RUE_L.length, 1.25);
const RUE_LH = 7.5;
RUE_L.forEach((l, i) => {
  const yw = Math.atan2(l.nx, l.nz); QT.setFromAxisAngle(Y, yw);
  const y0 = l.y ?? CURB;
  ruePole.set(i, PO.set(l.x, y0 + RUE_LH / 2, l.z), Q0, SC.set(1, RUE_LH, 1));
  rueArm.set(i, PO.set(l.x + l.nx * .75, y0 + RUE_LH - .1, l.z + l.nz * .75), QT, SC.set(1, 1, 1));
  rueHead.set(i, PO.set(l.x + l.nx * 1.45, y0 + RUE_LH - .25, l.z + l.nz * 1.45), QT, SC.set(1, 1, 1));
});
ruePole.done(); rueArm.done(); rueHead.done();
// bancs (assise + dossier, tournés vers la rue) et jardinières fleuries
const rueSeat = inst(new THREE.BoxGeometry(2.2, .12, .55), toon(0x9a6a40), RUE_B.length, 1.2);
const rueBack = inst(new THREE.BoxGeometry(2.2, .5, .1), toon(0x9a6a40), RUE_B.length, 1.2);
const rueFoot = inst(new THREE.BoxGeometry(2.0, .45, .4), toon(0x2a2a3a), RUE_B.length);
RUE_B.forEach((b, i) => {
  QT.setFromAxisAngle(Y, Math.atan2(b.nx, b.nz));
  rueSeat.set(i, PO.set(b.x, CURB + .5, b.z), QT, SC.set(1, 1, 1));
  rueBack.set(i, PO.set(b.x - b.nx * .28, CURB + .82, b.z - b.nz * .28), QT, SC.set(1, 1, 1));
  rueFoot.set(i, PO.set(b.x, CURB + .23, b.z), QT, SC.set(1, 1, .8));
});
rueSeat.done(); rueBack.done(); rueFoot.done();
const ruePot = inst(new THREE.BoxGeometry(1.6, .6, 1.6), toon(0x8a8478), RUE_P.length, 1.15);
const rueBush = inst(new THREE.IcosahedronGeometry(.85, 1), toon(0x3f8a3a), RUE_P.length, 1.1);
const rueFlow = inst(new THREE.IcosahedronGeometry(.32, 0), toon(0xffffff), RUE_P.length * 3);
RUE_P.forEach((q, i) => {
  ruePot.set(i, PO.set(q.x, CURB + .3, q.z), Q0, SC.set(1, 1, 1));
  rueBush.set(i, PO.set(q.x, CURB + .95, q.z), Q0, SC.set(1, .8, 1));
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + rueHash(q.x, q.z, 9); rueFlow.set(i * 3 + k, PO.set(q.x + Math.cos(a) * .55, CURB + 1.3, q.z + Math.sin(a) * .55), Q0, SC.set(1, 1, 1), q.c); }
});
ruePot.done(); rueBush.done(); rueFlow.done();
for (const I of [rueTrunk, rueLeaf, ruePole, rueArm, rueSeat, rueBack, ruePot, rueBush]) { I.m.castShadow = true; I.m.receiveShadow = true; }
// la nuit : lanternes allumées (la lumière qu'elles donnent : 13i2)
const RUE_OFF = new THREE.Color(0x8a8478), RUE_ON = new THREE.Color(0xffe09a);
function updateRues() {
  const k = eclK();
  rueLampM.color.copy(RUE_OFF).lerp(RUE_ON, k);
}
