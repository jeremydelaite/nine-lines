"""Données d'un modèle sans squelette pour le jeu : maillages allégés (outils/blender/objet.py) → src/js/SORTIE

python outils/objet-modele.py SORTIE.js NOM=DOSSIER[:dx,dy,dz] [NOM=DOSSIER…]     (dx, dy, dz : ce point du modèle devient l'origine)
"""
import sys, json, zlib, base64, io
import numpy as np
from PIL import Image
res = {}
for x in sys.argv[2:]:
    nom, dos = x.split('=', 1); o = np.zeros(3); t = dos.rsplit(':', 1)
    if len(t) == 2 and ',' in t[1]: dos = t[0]; o = np.array([float(v) for v in t[1].split(',')])
    M = json.load(open(dos + '/maillage.json')); flux = bytearray(); D = {}
    def col(v): # (n, c) entiers → colonnes de différences, octets bas puis hauts (lu par colonnes, 04r)
        d = np.diff(np.asarray(v, np.int64), axis=0, prepend=0).T.ravel(); z = np.where(d < 0, -2 * d - 1, 2 * d); assert z.max() < 65536; flux.extend((z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes())
    for cle, fic, q in (('pres', 'texture', 84), ('loin', 'texture_loin', 80)):
        F = M[cle]['f']; ordre = {}; [ordre.setdefault(i, len(ordre)) for i in F]; S = np.array([M[cle]['s'][i] for i in ordre])
        col(np.round((S[:, :3] - o) * 8000)); col(np.round(S[:, 3:6] * 127)); col(np.round(S[:, 6:] * 4096)); col(np.array([ordre[i] for i in F]).reshape(-1, 1))
        b = io.BytesIO(); Image.open(f'{dos}/{fic}.png').convert('RGB').save(b, 'WEBP', quality=q, method=6); D[cle] = {'n': len(S), 'f': len(F), 'tex': 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()}
        print(nom, cle, len(S), 'points', len(F) // 3, 'triangles, texture', len(b.getvalue()), 'boite', (S[:, :3] - o).min(0).round(3), (S[:, :3] - o).max(0).round(3))
    c = zlib.compressobj(9, zlib.DEFLATED, -15); D['brut'] = len(flux); D['z'] = base64.b64encode(c.compress(bytes(flux)) + c.flush()).decode(); res[nom] = D
out = 'src/js/' + sys.argv[1]
open(out, 'w', encoding='utf-8', newline='\n').write('// généré par outils/objet-modele.py (modèles Meshy allégés dans Blender) : ne pas modifier à la main\n' + ''.join(f'OBJET_3D.{n} = ' + json.dumps(d, separators=(',', ':')) + ';\n' for n, d in res.items())); print(out, round(len(open(out).read()) / 1024), 'Ko')
