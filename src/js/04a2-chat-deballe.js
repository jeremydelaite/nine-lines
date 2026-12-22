// ---------- déballe le modèle du chat (rangé par outils/alleger-chat.py) ----------
// décompression « deflate » (RFC 1951) : une page ouverte par double-clic doit avoir le chat tout de suite, sans attendre
function degonfle(s, taille) {
  const out = new Uint8Array(taille); let i = 0, o = 0, b = 0, nb = 0;
  const bits = n => { while (nb < n) { b |= s[i++] << nb; nb += 8; } const r = b & ((1 << n) - 1); b >>>= n; nb -= n; return r; };
  const arbre = L => { // longueurs des codes → [nombre de codes par longueur, symboles rangés]
    const c = new Uint16Array(16), d = new Uint16Array(16), y = new Uint16Array(L.length);
    for (const l of L) c[l]++; c[0] = 0;
    for (let k = 1; k < 16; k++) d[k] = d[k - 1] + c[k - 1];
    L.forEach((l, k) => { if (l) y[d[l]++] = k; }); return [c, y];
  };
  const lit = ([c, y]) => { let code = 0, prem = 0, k = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const n = c[l]; if (code - prem < n) return y[k + code - prem]; k += n; prem = (prem + n) << 1; code <<= 1; } throw new Error('chat illisible'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = k => k < 8 || k === 28 ? 0 : (k >> 2) - 1;
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = k => k < 4 ? 0 : (k >> 1) - 1;
  const suite = (n, v) => new Array(n).fill(v), fixe = [arbre([...suite(144, 8), ...suite(112, 9), ...suite(24, 7), ...suite(8, 8)]), arbre(suite(30, 5))];
  for (let fin = 0; !fin;) {
    fin = bits(1); const type = bits(2); let [A, D] = fixe;
    if (type === 0) { b = nb = 0; const n = s[i] | s[i + 1] << 8; i += 4; out.set(s.subarray(i, i + n), o); i += n; o += n; continue; }
    if (type === 2) {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, C = suite(19, 0), L = [];
      for (let k = 0; k < nc; k++) C[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][k]] = bits(3);
      const H = arbre(C);
      while (L.length < nl + nd) { const y = lit(H); if (y < 16) L.push(y); else L.push(...(y === 16 ? suite(3 + bits(2), L[L.length - 1]) : suite(y === 17 ? 3 + bits(3) : 11 + bits(7), 0))); }
      A = arbre(L.slice(0, nl)); D = arbre(L.slice(nl));
    }
    for (;;) {
      let y = lit(A); if (y < 256) { out[o++] = y; continue; } if (y === 256) break;
      y -= 257; let n = LB[y] + bits(LX(y)); const q = lit(D), d = DB[q] + bits(DX(q)); while (n--) { out[o] = out[o - d]; o++; }
    }
  }
  return out;
}
const CHAT_MODELE = (() => {
  const C = CHAT_PAQUET, n = C.n, oct = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), Z = degonfle(oct(C.z), C.brut);
  let k = 0;
  const nombres = m => { const r = new Int32Array(m); for (let i = 0; i < m; i++) { const z = Z[k + i] | Z[k + m + i] << 8; r[i] = z & 1 ? -(z + 1) / 2 : z / 2; } k += 2 * m; return r; };
  const colonnes = (m, c) => { const r = nombres(m * c), o = new Int32Array(m * c); for (let j = 0; j < c; j++) for (let i = 0, a = 0; i < m; i++) o[i * c + j] = a += r[j * m + i]; return o; }; // différences → valeurs
  const octets = c => { const o = new Uint8Array(n * c); for (let j = 0; j < c; j++) for (let i = 0; i < n; i++) o[i * c + j] = Z[k + j * n + i]; k += n * c; return o; };
  const pos = Float32Array.from(colonnes(n, 3), (x, i) => C.p0[i % 3] + x * C.pe), O = colonnes(n, 2), nrm = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { // normale repliée depuis l'octaèdre
    let x = O[i * 2] / C.mn, y = O[i * 2 + 1] / C.mn; const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
    const l = Math.hypot(x, y, z); nrm[i * 3] = x / l; nrm[i * 3 + 1] = y / l; nrm[i * 3 + 2] = z / l;
  }
  const uv = Float32Array.from(colonnes(n, 2), x => x / C.mu), wgt = Float32Array.from(octets(4), x => x / 255), jnt = octets(4), ink = Float32Array.from(octets(1));
  const idx = new Uint16Array(C.ni); { const r = nombres(C.ni); let neuf = 0; for (let i = 0; i < C.ni; i++) { const v = neuf - r[i]; idx[i] = v; if (v === neuf) neuf++; } }
  const anims = {};
  for (const [nom, os, t] of C.anims) for (const ji of os) {
    const v = Float32Array.from(colonnes(t.length, 4), x => (x * 2 + .5) / 32767);
    for (let i = 0; i < v.length; i += 4) { const l = Math.hypot(v[i], v[i + 1], v[i + 2], v[i + 3]); for (let j = 0; j < 4; j++) v[i + j] /= l; }
    (anims[nom] = anims[nom] || []).push([ji, 'rotation', Float32Array.from(t), v]);
  }
  return { pos, nrm, uv, wgt, jnt, ink, idx, ibm: new Float32Array(oct(C.ibm).buffer), os: C.os, racine: C.racine, ymin: C.ymin, ymax: C.ymax, tex: C.tex, anims: Object.entries(anims).map(([nom, c]) => ({ n: nom, c })) };
})();
