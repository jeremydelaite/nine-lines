"""Données d'un passant pour le jeu : GLB Meshy (squelette et animations) + maillage allégé (outils/blender/passant.py) → src/js/04p-NOM.js

python outils/passant-modele.py NOM GLB DOSSIER
Le squelette est simplifié : 22 os (doigts confondus avec la main), tous droits dans la pose de départ. Une pose = une rotation par os,
par rapport à la pose de départ et dans le repère du parent : les mêmes poses et animations vont donc à tous les passants.
"""
import sys, json, struct, zlib, base64, io
import numpy as np
from PIL import Image
nom, glb, dos = sys.argv[1:4]
b = open(glb, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); BIN = b[28 + n:]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16, 'VEC2': 2}[a['type']]
    d = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}[a['componentType']]
    assert not v.get('byteStride') or v['byteStride'] == c * d().itemsize
    return np.frombuffer(BIN, d, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c).astype(float)
def R(q): x, y, z, w = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def quat(m): # matrice → quaternion (x y z w)
    K = np.array([[m[0,0]-m[1,1]-m[2,2], 0, 0, 0], [m[1,0]+m[0,1], m[1,1]-m[0,0]-m[2,2], 0, 0], [m[2,0]+m[0,2], m[2,1]+m[1,2], m[2,2]-m[0,0]-m[1,1], 0], [m[2,1]-m[1,2], m[0,2]-m[2,0], m[1,0]-m[0,1], m.trace()]]) / 3
    w, V = np.linalg.eigh(K); q = V[:, -1]; return q if q[3] >= 0 else -q
def pur(m): U, _, V = np.linalg.svd(m[:3, :3]); return U @ V
N = J['nodes']; par = {c: i for i, x in enumerate(N) for c in x.get('children', [])}; sk = J['skins'][0]; jn = sk['joints']; ibm = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
court = lambda i: N[i]['name'].split(':')[-1]
OS = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [c + x for c in ('Left', 'Right') for x in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]
PA = {'Hips': None, 'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
for c in ('Left', 'Right'): PA.update({c+'Shoulder': 'Spine2', c+'Arm': c+'Shoulder', c+'ForeArm': c+'Arm', c+'Hand': c+'ForeArm', c+'UpLeg': 'Hips', c+'Leg': c+'UpLeg', c+'Foot': c+'Leg', c+'ToeBase': c+'Foot'})
bind = {court(j): np.linalg.inv(ibm[k]) for k, j in enumerate(jn)}
M = json.load(open(dos + '/maillage.json'))
brut = acc(J['meshes'][0]['primitives'][0]['attributes']['POSITION']); pts = np.array([s['p'] for s in M['pres']['s']])
print('boite origine', brut.min(0).round(3), brut.max(0).round(3), 'allege', pts.min(0).round(3), pts.max(0).round(3))
ech = 1 / (pts[:, 1].max() - pts[:, 1].min()); sol = pts[:, 1].min() # le modèle est ramené à 1 de haut, pieds à 0
k0 = (pts[:, 1].max() - pts[:, 1].min()) / np.ptp(brut[:, 1]); of = pts.min(0) - brut.min(0) * k0 # même repère que la peau d'origine
print('echelle peau', round(k0, 4), 'decalage', of.round(4))
norm = lambda p: (np.asarray(p) * k0 + of - [0, sol, 0]) * ech
P0 = {o: norm(bind[o][:3, 3]) for o in OS}
def pose(anim, t):
    loc = {}
    for ch in anim['channels']:
        s = anim['samplers'][ch['sampler']]; T, V = acc(s['input'])[:, 0], acc(s['output']); i = min(max(np.searchsorted(T, t, 'right') - 1, 0), len(T) - 1); j = min(i + 1, len(T) - 1)
        u = 0 if i == j else (t - T[i]) / (T[j] - T[i]); u = min(max(u, 0), 1); a, c = V[i], V[j]
        if ch['target']['path'] == 'rotation' and a @ c < 0: c = -c
        v = a + (c - a) * u; loc.setdefault(ch['target']['node'], {})[ch['target']['path']] = v / np.linalg.norm(v) if ch['target']['path'] == 'rotation' else v
    memo = {}
    def monde(i):
        if i in memo: return memo[i]
        x = {**{k: np.array(N[i][k], float) for k in ('translation', 'rotation', 'scale') if k in N[i]}, **loc.get(i, {})}
        m = np.eye(4); m[:3, :3] = R(x.get('rotation', [0, 0, 0, 1])) * x.get('scale', np.ones(3)); m[:3, 3] = x.get('translation', np.zeros(3))
        memo[i] = m if i not in par else monde(par[i]) @ m; return memo[i]
    W = {court(j): monde(j) for j in jn}; D = {o: pur(W[o]) @ pur(bind[o]).T for o in OS}
    return {o: D[o] if PA[o] is None else D[PA[o]].T @ D[o] for o in OS}, W
# le vêtement principal est repeint en turquoise dans la texture : le jeu remplace ce turquoise par la couleur de chaque passant (04q)
# (teinte de a à b en degrés, saturation minimale, valeur moyenne du vêtement)
VETEMENT = {'ado': (105, 175, .28, .33), 'mamie': (340, 372, .75, .77), 'cadre': (195, 232, .55, .32), 'ouvrier': (12, 42, .78, .99)}
def repeindre(im):
    if nom not in VETEMENT: return im
    a, b, s0, v0 = VETEMENT[nom]; c = np.asarray(im, float) / 255; V = c.max(2); C = V - c.min(2); r, g, bl = c[..., 0], c[..., 1], c[..., 2]; k = np.where(C > 0, C, 1)
    h = np.where(V == r, ((g - bl) / k) % 6, np.where(V == g, (bl - r) / k + 2, (r - g) / k + 4)) * 60; h = np.where(h < a, h + 360, h)
    m = (h <= b) & (C / np.maximum(V, 1e-3) > s0) & (V > v0 * .45); l = np.clip(V / v0, .5, 1.15)[..., None]
    print('vetement', round(100 * m.mean(), 1), '% de la texture'); return Image.fromarray((np.where(m[..., None], np.clip(np.array([.035, .757, .867]) * l, 0, 1), c) * 255).round().astype(np.uint8))
NF = 32; ANIMS = {}
for cle, src in (('marche', 'Walking'), ('course', 'Running')):
    A = next(a for a in J['animations'] if a['name'] == src); T = max(acc(s['input'])[-1, 0] for s in A['samplers']); L = []
    for f in range(NF): L.append(pose(A, T * f / NF))
    fin = pose(A, T)[1]['Hips'][:3, 3]; H = np.array([w['Hips'][:3, 3] for _, w in L]); H = np.array([norm(h - (fin - H[0]) * f / NF) for f, h in enumerate(H)])
    H = H - P0['Hips']; H[:, [0, 2]] -= H[:, [0, 2]].mean(0)
    # cinématique refaite avec le squelette simplifié : appui des pieds et longueur d'une foulée
    def places(loc, h):
        D, X = {}, {}
        for o in OS:
            q = PA[o]; D[o] = loc[o] if q is None else D[q] @ loc[o]; X[o] = P0[o] + h if q is None else X[q] + D[q] @ (P0[o] - P0[q])
        return D, X
    Z = {c: [] for c in ('Left', 'Right')}; Yb = []
    for (l, _), h in zip(L, H):
        D, X = places(l, h)
        for c in Z: Z[c].append(X[c + 'ToeBase'])
        Yb.append(min(X[c + 'ToeBase'][1] - P0[c + 'ToeBase'][1] for c in Z))
    v = []
    for c in Z:
        z = np.array(Z[c]); dz = np.roll(z[:, 2], -1) - z[:, 2]; bas = z[:, 1] < z[:, 1].min() + .012; v += list(-dz[bas])
    foulee = float(np.median(v) * NF); H[:, 1] -= np.percentile(Yb, 20)
    pas = max(range(NF), key=lambda f: Z['Left'][f][2]); L = L[pas:] + L[:pas]; H = np.roll(H, -pas, 0) # les cycles partent tous du pied gauche devant : marche et course se mélangent
    print(cle, 'duree', round(T, 3), 'foulee', round(foulee, 3), 'x taille ; pieds au plus bas', round(min(Yb), 4), round(max(Yb), 4), 'bassin', H.min(0).round(3), H.max(0).round(3))
    Q = np.array([[quat(l[o]) for o in OS] for l, _ in L])
    for f in range(1, NF): Q[f][(Q[f] * Q[f - 1]).sum(1) < 0] *= -1
    ANIMS[cle] = (Q, H, foulee)
# --- rangement : entiers, colonnes, différences, « deflate » (lu par degonfle, 04a2)
flux = bytearray(); info = {}
def col(x, t): # x : (n, c) entiers → colonnes de différences, octets bas puis hauts
    d = np.diff(np.asarray(x, np.int64), axis=0, prepend=0).T.ravel(); z = np.where(d < 0, -2 * d - 1, 2 * d); assert z.max() < 65536; flux.extend((z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes())
def parent_main(w):
    r = {}
    for o, x in w.items():
        o = o.split(':')[-1]; o = o if o in OS else ('LeftHand' if o.startswith('LeftHand') else 'RightHand' if o.startswith('RightHand') else 'Head'); r[o] = r.get(o, 0) + x
    return sorted(r.items(), key=lambda k: -k[1])[:4]
for cle in ('pres', 'loin'):
    S_, F = M[cle]['s'], np.array(M[cle]['f']).reshape(-1, 3)
    ordre = {}; [ordre.setdefault(i, len(ordre)) for i in F.ravel()]; S_ = [S_[i] for i in ordre]; F = np.array([ordre[i] for i in F.ravel()])
    p = (np.array([s['p'] for s in S_]) - [0, sol, 0]) * ech; w = [parent_main(s['w']) for s in S_]
    jt = np.array([[OS.index(o) for o, _ in x] + [0] * (4 - len(x)) for x in w]); wt = np.array([[v for _, v in x] + [0] * (4 - len(x)) for x in w]); wt = np.round(wt / wt.sum(1, keepdims=True) * 255).astype(int); wt[:, 0] += 255 - wt.sum(1)
    uv = np.array([s['uv'] for s in S_])
    col(np.round(p * 16000), 0); col(np.round(np.array([s['n'] for s in S_]) * 127), 0); col(np.round(uv * 4096), 0); col(jt, 0); col(wt, 0); col(F.reshape(-1, 1), 0)
    im = Image.open(f"{dos}/{'texture' if cle == 'pres' else 'texture_loin'}.png").convert('RGB'); im = repeindre(im); im = im if cle == 'pres' else im.resize((160, 160), Image.LANCZOS); buf = io.BytesIO(); im.save(buf, 'WEBP', quality=80, method=6)
    info[cle] = {'n': len(S_), 'f': len(F), 'tex': 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()}; print(cle, len(S_), 'points', len(F) // 3, 'triangles, texture', len(buf.getvalue()))
an = {}
for cle, (Q, H, fo) in ANIMS.items(): col(np.round(Q.reshape(NF, -1) * 16000), 0); col(np.round(H * 16000), 0); an[cle] = round(fo, 4)
c = zlib.compressobj(9, zlib.DEFLATED, -15); z = c.compress(bytes(flux)) + c.flush()
D = {'os': [[o, -1 if PA[o] is None else OS.index(PA[o]), *P0[o].round(4).tolist()] for o in OS], 'nf': NF, 'foulee': an, 'pres': info['pres'], 'loin': info['loin'], 'brut': len(flux), 'z': base64.b64encode(z).decode()}
out = f'src/js/04p-{nom}.js'
open(out, 'w', encoding='utf-8', newline='\n').write(f'// généré par outils/passant-modele.py (modèle Meshy « {nom} », allégé dans Blender) : ne pas modifier à la main\nPASSANT_3D.{nom} = ' + json.dumps(D, separators=(',', ':')) + ';\n')
print(out, round(len(open(out).read()) / 1024), 'Ko')
