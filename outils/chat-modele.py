"""Convertit le modèle Meshy du chat (ref/chat-meshy.glb) en données lisibles : ref/chat-donnees-completes.js.

Le jeu reste un fichier unique : la géométrie (positions, normales, UV, os, poids, indices), le squelette et la
texture (réduite en JPEG 1024 px) sont rangés en base64 dans une constante CHAT_MODELE, lue par 04b-chat-modele.js.

Usage : python outils/chat-modele.py   (à relancer si le modèle change), puis python outils/contour-moustaches.py,
python outils/alleger-chat.py et python outils/construire.py
"""
import base64, io, json, os, struct, sys
import numpy as np
from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RACINE, 'ref', 'chat-meshy.glb')
DST = os.path.join(RACINE, 'ref', 'chat-donnees-completes.js')  # précision complète ; outils/alleger-chat.py en fait le fichier du jeu
JOUEES = ('cat_idle', 'Walking', 'Running')  # animations du fichier que le jeu utilise

b = open(SRC, 'rb').read()
L = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20 + L])
BIN = 20 + L + 8
TAILLE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
OCTETS = {5121: 1, 5123: 2, 5125: 4, 5126: 4}


def brut(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    n = a['count'] * TAILLE[a['type']] * OCTETS[a['componentType']]
    assert not bv.get('byteStride') or bv['byteStride'] == TAILLE[a['type']] * OCTETS[a['componentType']]
    off = BIN + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    return base64.b64encode(b[off:off + n]).decode(), a['componentType'], a['count']


prim = j['meshes'][0]['primitives'][0]; at = prim['attributes']
out = {}
NP = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}


def tab(i):
    s64, t, n = brut(i); a = j['accessors'][i]
    return np.frombuffer(base64.b64decode(s64), dtype=NP[t]).reshape(n, -1), t


def b64(x):
    return base64.b64encode(np.ascontiguousarray(x).tobytes()).decode()


A = {nom: tab(at[k]) for k, nom in (('POSITION', 'pos'), ('NORMAL', 'nrm'), ('TEXCOORD_0', 'uv'), ('JOINTS_0', 'jnt'), ('WEIGHTS_0', 'wgt'))}
I = tab(prim['indices'])[0].reshape(-1, 3).astype(np.int64)
P, Nn, UV, J, W = (A[k][0].astype(np.float64) for k in ('pos', 'nrm', 'uv', 'jnt', 'wgt'))
if A['wgt'][1] != 5126: W = W / {5121: 255, 5123: 65535}[A['wgt'][1]]


def lineaire(P, h):
    # forme du nuage de points voisins (cellules 3x3x3 de taille h) : ~0 sur un brin (moustache), ~1 sur la peau
    c = np.floor((P - P.min(0)) / h).astype(np.int64) + 1; dims = c.max(0) + 2
    key = lambda c: (c[:, 0] * dims[1] + c[:, 1]) * dims[2] + c[:, 2]
    uk, first, inv = np.unique(key(c), return_index=True, return_inverse=True); inv = inv.ravel(); m = len(uk)
    S1 = np.zeros((m, 3)); S2 = np.zeros((m, 3, 3)); Nb = np.zeros(m)
    np.add.at(Nb, inv, 1); np.add.at(S1, inv, P); np.add.at(S2, inv, P[:, :, None] * P[:, None, :])
    T1 = np.zeros((m, 3)); T2 = np.zeros((m, 3, 3)); TN = np.zeros(m)
    for d in np.array(np.meshgrid([-1, 0, 1], [-1, 0, 1], [-1, 0, 1])).reshape(3, -1).T:
        kk = key(c[first] + d); pos = np.clip(np.searchsorted(uk, kk), 0, m - 1); ok = uk[pos] == kk
        T1[ok] += S1[pos[ok]]; T2[ok] += S2[pos[ok]]; TN[ok] += Nb[pos[ok]]
    mu = T1 / TN[:, None]; C = T2 / TN[:, None, None] - mu[:, :, None] * mu[:, None, :]
    ev = np.sqrt(np.maximum(np.linalg.eigvalsh(C), 0))
    return (ev[:, 1] / np.maximum(ev[:, 2], 1e-9))[inv]


INK = None
NPZ = os.path.join(RACINE, 'ref', 'chat-allege.npz')  # maillage allégé par Blender (outils/blender/alleger.py)
if os.path.exists(NPZ):
    ext = P.max(0) - P.min(0); h = ext.max() * .0062
    tete = P[:, 2] > P[:, 2].max() - ext[2] * .2
    fin = (np.minimum(lineaire(P, h), lineaire(P, ext.max() * .0041)) < .6) & tete  # moustaches (sur le maillage complet)
    cell = lambda X: np.floor((X - P.min(0)) / h).astype(np.int64) @ np.array([1, 4096, 4096 * 4096])
    finc = set(cell(P[fin]).tolist())
    Z = np.load(NPZ); noms_os = [j['nodes'][i]['name'] for i in j['skins'][0]['joints']]
    P, Nn, UV, W, I = (Z[k].astype(np.float64) for k in ('pos', 'nrm', 'uv', 'wgt', 'idx')); I = I.astype(np.int64)
    J = np.array([[noms_os.index(n) if n else 0 for n in r] for r in Z['jn']])
    INK = np.array([0. if c in finc else 1. for c in cell(P).tolist()])
    # contour : 0 = aucun (moustaches), 1 = normal, 2 = tête et oreilles (le jeu le fait passer derrière le visage)
    oreille = (W * np.isin(J, [i for i, n in enumerate(noms_os) if n.startswith('ear')])).sum(1) > .5
    zt = P[:, 2] > P[:, 2].max() - ext[2] * .2; INK[zt & (INK > 0) | oreille] = 2
    print('maillage allégé par Blender : %d points, %d triangles' % (len(P), len(I)))
out['pos'], out['posT'] = b64(P.astype(np.float32)), 5126
out['nrm'], out['nrmT'] = b64(Nn.astype(np.float32)), 5126
out['uv'], out['uvT'] = b64(UV.astype(np.float32)), 5126
out['jnt'], out['jntT'] = b64(J.astype(np.uint8 if J.max() < 256 else np.uint16)), (5121 if J.max() < 256 else 5123)
out['wgt'], out['wgtT'] = b64(W.astype(np.float32)), 5126
out['idx'], out['idxT'] = b64(I.astype(np.uint32 if len(P) > 65535 else np.uint16)), (5125 if len(P) > 65535 else 5123)
out['ymin'], out['ymax'] = float(P[:, 1].min()), float(P[:, 1].max())
if INK is not None: out['ink'] = b64(INK.astype(np.float32))
sk = j['skins'][0]
out['ibm'], _, _ = brut(sk['inverseBindMatrices'])
N = j['nodes']
out['os'] = [{'n': N[i]['name'], 't': N[i].get('translation', [0, 0, 0]), 'r': N[i].get('rotation', [0, 0, 0, 1]),
              'c': [sk['joints'].index(c) for c in N[i].get('children', [])]} for i in sk['joints']]
racine = [k for k, i in enumerate(sk['joints']) if not any(i in N[p].get('children', []) for p in sk['joints'])]
out['racine'] = racine
# animations faites par Meshy (Walking, Running, cat_idle) : par canal, l'os, la propriété, les temps et les valeurs
out['anims'] = []
for an in j.get('animations', []):
    if an['name'] not in JOUEES: continue
    ch = []
    for c in an['channels']:
        sp = an['samplers'][c['sampler']]; t = c['target']
        if t['node'] not in sk['joints']: continue
        ch.append([sk['joints'].index(t['node']), t['path'], brut(sp['input'])[0], brut(sp['output'])[0], sp.get('interpolation', 'LINEAR')])
    out['anims'].append({'n': an['name'], 'c': ch})
# animations faites dans Blender (outils/blender/*.py → ref/anims/*.json) : rotations locales par os, même repère
import glob
noms = [N[i]['name'] for i in sk['joints']]
for fj in sorted(glob.glob(os.path.join(RACINE, 'ref', 'anims', '*.json'))):
    for nom, an in json.load(open(fj)).items():
        t = b64(np.array(an['t'], np.float32))
        out['anims'].append({'n': nom, 'c': [[noms.index(b), 'rotation', t, b64(np.array(q, np.float32)), 'LINEAR']
                                              for b, q in an['rot'].items() if b in noms]})
        print('animation Blender :', nom, '%.2f s' % an['t'][-1])
# texture → JPEG 1024
# (la texture de couleur : celle du matériau, le fichier peut en contenir d'autres)
mt = j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']
im = j['images'][j['textures'][mt]['source']]; bv = j['bufferViews'][im['bufferView']]
png = b[BIN + bv.get('byteOffset', 0):BIN + bv.get('byteOffset', 0) + bv['byteLength']]
img = Image.open(io.BytesIO(png)).convert('RGB').resize((1024, 1024), Image.LANCZOS)
jb = io.BytesIO(); img.save(jb, 'JPEG', quality=86); out['tex'] = 'data:image/jpeg;base64,' + base64.b64encode(jb.getvalue()).decode()
with io.open(DST, 'w', encoding='utf-8', newline='\n') as f:
    f.write('// généré par outils/chat-modele.py depuis ref/chat-meshy.glb (modèle Meshy du chat) : ne pas modifier à la main\n')
    f.write('const CHAT_MODELE = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print('%s : %d Ko (texture %d Ko)' % (os.path.basename(DST), os.path.getsize(DST) // 1024, len(jb.getvalue()) // 1024))
