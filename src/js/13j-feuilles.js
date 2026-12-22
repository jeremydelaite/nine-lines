// ---------- feuilles : quand le chat fonce dans un houppier, quelques feuilles s'envolent puis retombent en voletant ----------
const FEUIL = { vmin: 12, n: 9, taille: [.34, .54], vie: [1, 1.9], repos: .5 }; // vitesse minimale ; feuilles par arbre (plus vite = un peu plus) ; repos entre deux gerbes (s)
const feuilles = makeParts(70, 0xffffff, { feuille: true });
const HOUP = new Map(), HOUP_C = 12; // houppiers rangés par cases, pour ne regarder que les plus proches
const houpCle = (x, z) => Math.floor(x / HOUP_C) + ',' + Math.floor(z / HOUP_C);
const houp = (x, y, z, r, h, c) => { const k = houpCle(x, z), o = { x, y, z, r, h, c: [.08, .17, .27].map((l, i) => c.clone().offsetHSL(-.03 * i, .12, l)), dedans: false, t: -9 }; HOUP.has(k) ? HOUP.get(k).push(o) : HOUP.set(k, [o]); };
for (const t of trees) houp(t.x, t.h + t.s * .55, t.z, t.s, t.s * .85, t.c);
for (const t of RUE_T) houp(t.x + t.s * .12, CURB + t.h + t.s * .7, t.z - t.s * .08, t.s, t.s * 1.1, t.c);
function updateFeuilles(dt) {
  const s = v.length();
  if (mode === 'play') for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const L = HOUP.get(houpCle(p.x + i * HOUP_C, p.z + j * HOUP_C)); if (!L) continue;
    for (const o of L) {
      const d = Math.hypot((p.x - o.x) / (o.r + .7), (p.y - o.y) / (o.h + .7), (p.z - o.z) / (o.r + .7)), dans = d < 1;
      // la vitesse d'avant le choc : les arbres du parc sont pleins, il s'y arrête net
      if (dans && !o.dedans && Math.max(s, FEUIL.v0 || 0) > FEUIL.vmin && T - o.t > FEUIL.repos) { o.t = T; feuGerbe(o, Math.max(s, FEUIL.v0 || 0)); }
      if (!dans && o.dedans && s > FEUIL.vmin && T - o.t < 1.5) feuGerbe(o, s, .6); // il ressort : quelques-unes le suivent
      o.dedans = dans;
    }
  }
  FEUIL.v0 = s;
  feuilles.mat.uniforms.color.value.setScalar(1 - .6 * nightAmt); // (la nuit, elles ne brillent pas)
  feuilles.mat.uniforms.scale.value = rt.height / 2; feuilles.update(dt, 5, 1.7, 0);
}
function feuGerbe(o, s, part = 1) {
  const D = new V3((p.x - o.x) / o.r, (p.y - o.y) / o.h, (p.z - o.z) / o.r).normalize(), x = o.x + D.x * (o.r + .3), y = o.y + D.y * (o.h + .3), z = o.z + D.z * (o.r + .3); // au bord du houppier (dedans, on ne les verrait pas)
  const n = Math.round(FEUIL.n * Math.min(1.6, .7 + s / 60) * PF * part), k = Math.min(.3, 6 / s); // (elles suivent un peu son élan)
  for (let i = 0; i < n; i++) {
    const a = frnd(0, 6.28), u = frnd(2, 5);
    feuilles.emit(x + frnd(-.7, .7), y + frnd(-.4, .7), z + frnd(-.7, .7), v.x * k + Math.cos(a) * u + D.x * 2.5, frnd(1, 5) + D.y * 2, v.z * k + Math.sin(a) * u + D.z * 2.5, frnd(...FEUIL.vie), frnd(...FEUIL.taille), o.c[i % 3]);
  }
}
