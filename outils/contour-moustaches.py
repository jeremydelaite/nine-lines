"""Refait le poids du contour noir de la tête dans ref/chat-donnees-completes.js (à relancer après outils/chat-modele.py, puis outils/alleger-chat.py).

Les moustaches et les poils des sourcils sont des brins très denses en points ; la peau autour est clairsemée. Le premier
tri laissait des brins à moitié entourés (taches noires) et trouait le contour de la peau (bord déchiqueté de profil).
Usage : python outils/contour-moustaches.py
"""
import base64, io, json, os, sys
import numpy as np

SEUIL = 14  # voisins à partir desquels un point est sur un brin
F = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'ref', 'chat-donnees-completes.js')
s = io.open(F, encoding='utf-8', newline='').read()
D, _ = json.JSONDecoder().raw_decode(s[s.index('const CHAT_MODELE = ') + 20:])
lire = lambda k, t: np.frombuffer(base64.b64decode(D[k]), t)
P = lire('pos', '<f4').reshape(-1, 3); K = lire('ink', '<f4').copy()
I = lire('idx', '<u4' if D['idxT'] == 5125 else '<u2').reshape(-1, 3).astype(int)
av = K.copy(); tete = np.where(P[:, 2] > P[:, 2].max() - np.ptp(P[:, 2]) * .2)[0]; Q = P[tete]
u, inv = np.unique(np.round(P, 5), axis=0, return_inverse=True); inv = inv.ravel(); T = inv[I]
lab = np.arange(len(u))
while True:  # morceaux : points reliés par des triangles
    n = lab.copy(); np.minimum.at(n, T.ravel(), np.repeat(lab[T].min(1), 3)); n = n[n]
    if (n == lab).all(): break
    lab = n
L = lab[inv]; corps = np.bincount(L).argmax()
uq = np.unique(inv[tete]); dens = np.zeros(len(u))
for i in uq: dens[i] = (((u[uq] - u[i]) ** 2).sum(1) < .01 ** 2).sum()  # voisins à moins de 1 % de la hauteur du chat
brin = (dens >= SEUIL) & (u[:, 2] > .82) & (abs(u[:, 0]) > .045)  # (.82 : devant les oreilles ; .045 : pas le nez ; denses eux aussi)
K[K == 0] = 1; K[tete] = 2; K[brin[inv] | (L != corps)] = 0
print('%d points sans contour (avant : %d)' % ((K == 0).sum(), (av == 0).sum()))
b64 = base64.b64encode(K.astype('<f4').tobytes()).decode()
if s.count(D['ink']) != 1: sys.exit('contour introuvable')
io.open(F, 'w', encoding='utf-8', newline='').write(s.replace(D['ink'], b64))
