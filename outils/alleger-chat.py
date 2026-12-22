"""Range les données du chat au plus serré : ref/chat-donnees-completes.js → src/js/04a-chat-donnees.js.

Chaque valeur est arrondie bien en dessous de ce qui se voit (positions au dixième de millimètre, normales à 0,1°),
codée par différence avec la précédente, puis le tout est compressé. 04a2-chat-deballe.js fait l'inverse dans le jeu.

Usage : python outils/alleger-chat.py   (après outils/chat-modele.py et outils/contour-moustaches.py)
"""
import base64, io, json, os, struct, zlib
import numpy as np
from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RACINE, 'ref', 'chat-donnees-completes.js')
GLB = os.path.join(RACINE, 'ref', 'chat-meshy.glb')
DST = os.path.join(RACINE, 'src', 'js', '04a-chat-donnees.js')
BITS_POS, BITS_NRM, BITS_UV, WEBP = 14, 11, 13, 85

s = io.open(SRC, encoding='utf-8').read()
D, _ = json.JSONDecoder().raw_decode(s[s.index('const CHAT_MODELE = ') + 20:])
lire = lambda x, t: np.frombuffer(base64.b64decode(x), t)
P, N, UV, W, J = (lire(D[k], t).reshape(-1, n) for k, t, n in (('pos', '<f4', 3), ('nrm', '<f4', 3), ('uv', '<f4', 2), ('wgt', '<f4', 4), ('jnt', 'u1', 4)))
K = lire(D['ink'], '<f4'); I = lire(D['idx'], '<u2').astype(np.int64)

# points dans l'ordre où les triangles les utilisent : les voisins se suivent, les différences sont petites
_, prem = np.unique(I, return_index=True); ordre = I[np.sort(prem)]
rang = np.empty(len(P), np.int64); rang[ordre] = np.arange(len(ordre)); I = rang[I]
P, N, UV, W, J, K = (x[ordre] for x in (P, N, UV, W, J, K))

paquet = []
def zig(x): x = np.asarray(x, np.int64); return np.where(x >= 0, 2 * x, -2 * x - 1)
def ranger16(x):  # différences, puis octets de poids faible et fort séparés
    z = zig(x).ravel(); assert z.max() < 65536; paquet.append((z & 255).astype(np.uint8).tobytes()); paquet.append((z >> 8).astype(np.uint8).tobytes())
def differences(q): ranger16(np.diff(q, axis=0, prepend=np.zeros((1, q.shape[1]), np.int64)).T)  # colonne par colonne

p0 = P.min(0); pe = float((P.max(0) - p0).max() / (2 ** BITS_POS - 1))
Qp = np.round((P - p0) / pe).astype(np.int64); differences(Qp)
n = N / np.abs(N).sum(1, keepdims=True)  # normales sur un octaèdre déplié : deux nombres au lieu de trois
o = n[:, :2].copy(); bas = n[:, 2] < 0; sg = np.where(o >= 0, 1, -1)
o[bas] = ((1 - np.abs(n[:, 1::-1])) * sg)[bas]
Mn = 2 ** (BITS_NRM - 1) - 1; differences(np.round(o * Mn).astype(np.int64))
Mu = 2 ** BITS_UV - 1; differences(np.round(UV * Mu).astype(np.int64))
w = np.round(W * 255).astype(np.int64); w[np.arange(len(w)), W.argmax(1)] += 255 - w.sum(1); jo = np.where(w > 0, J, 0)
paquet += [w.astype(np.uint8).T.tobytes(), jo.astype(np.uint8).T.tobytes(), K.astype(np.uint8).tobytes()]
haut = np.maximum.accumulate(np.concatenate([[-1], I[:-1]])) + 1  # numéro du prochain point neuf : 0 = c'est lui
ranger16(haut - I)

anims = []
for a in D['anims']:  # seules les rotations servent
    c = [(ji, lire(t, '<f4'), lire(v, '<f4').reshape(-1, 4)) for ji, pr, t, v, _ in a['c'] if pr == 'rotation']
    t = max((x[1] for x in c), key=len); tous = all(len(x[1]) == len(t) and np.allclose(x[1], t) for x in c)
    groupes = [(t, c)] if tous else [(x[1], [x]) for x in c]
    for t, g in groupes:
        anims.append([a['n'], [x[0] for x in g], [round(float(x), 5) for x in t]])
        for _, _, q in g:
            q = q / np.linalg.norm(q, axis=1, keepdims=True)
            for i in range(1, len(q)):
                if q[i] @ q[i - 1] < 0: q[i] = -q[i]
            differences(np.round(q * 32767).astype(np.int64) // 2)
z = zlib.compressobj(9, zlib.DEFLATED, -15, 9); brut = b''.join(paquet); z = z.compress(brut) + z.flush()

# pelage : depuis l'image d'origine, en WebP
b = open(GLB, 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L]); BIN = 28 + L
im = j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; bv = j['bufferViews'][im['bufferView']]
png = b[BIN + bv.get('byteOffset', 0):][:bv['byteLength']]
ref = Image.open(io.BytesIO(png)).convert('RGB').resize((1024, 1024), Image.LANCZOS)
wb = io.BytesIO(); ref.save(wb, 'WEBP', quality=WEBP, method=6)
psnr = lambda x: 10 * np.log10(255 ** 2 / ((np.asarray(ref, float) - np.asarray(x.convert('RGB'), float)) ** 2).mean())
print('pelage : avant %d Ko, %.1f dB ; maintenant %d Ko, %.1f dB' % (len(D['tex']) * 3 // 4096, psnr(Image.open(io.BytesIO(base64.b64decode(D['tex'].split(',')[1])))), len(wb.getvalue()) // 1024, psnr(Image.open(io.BytesIO(wb.getvalue())))))

b64 = lambda x: base64.b64encode(x).decode()
out = {'n': len(P), 'ni': len(I), 'brut': len(brut), 'p0': [float(x) for x in p0], 'pe': pe, 'mn': Mn, 'mu': Mu, 'ymin': D['ymin'], 'ymax': D['ymax'],
       'os': D['os'], 'racine': D['racine'], 'ibm': D['ibm'], 'anims': anims, 'z': b64(z), 'tex': 'data:image/webp;base64,' + b64(wb.getvalue())}
with io.open(DST, 'w', encoding='utf-8', newline='\n') as f:
    f.write('// modèle du chat, compressé par outils/alleger-chat.py et lu par 04a2-chat-deballe.js : ne pas modifier à la main\n')
    f.write('const CHAT_PAQUET = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print('%d points, %d triangles, %d Ko puis %d Ko ; formes et animations : %d Ko' % (len(P), len(I) // 3, os.path.getsize(SRC) // 1024, os.path.getsize(DST) // 1024, len(z) // 1024))
