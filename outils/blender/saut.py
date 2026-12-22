"""Saut du chat, posé clé par clé : accroupi, détente, en l'air (pattes rentrées), pattes tendues vers le sol,
réception, amorti, retour debout. 24 images/s. Sortie : ref/anims/saut.json (+ planche de contrôle si demandée)."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from commun import *


def pose(f=(0, 0, 0), r=(0, 0, 0), s=0, n=0, h=0):
    a = {'frontUpr.L': (f[0], 0, 0), 'frontLwr.L': (f[1], 0, 0), 'frontHorselink.L': (f[2], 0, 0),
         'frontUpr.R': (f[0], 0, 0), 'frontLwr.R': (f[1], 0, 0), 'frontHorselink.R': (f[2], 0, 0),
         'rearLeg.L_01': (r[0], 0, 0), 'rearLwr.L': (r[1], 0, 0), 'rearHorselink.L': (r[2], 0, 0),
         'rearLeg.R_01': (r[0], 0, 0), 'rearLwr.R': (r[1], 0, 0), 'rearHorselink.R': (r[2], 0, 0),
         'spine1': (s * .35, 0, 0), 'spine_03': (s * .35, 0, 0), 'chest': (s * .3, 0, 0), 'neck_01': (n, 0, 0), 'head': (h, 0, 0)}
    return a


CLES = [  # image, pose, hauteur du corps
    (0, pose(), 0),
    (7, pose(f=(-.15, .55, -.45), r=(-.45, .95, -.85), s=.22, n=.15, h=-.1), -.11),      # accroupi, le poids sur l'arrière
    (11, pose(f=(-1.25, -.05, .2), r=(.95, -.3, .45), s=-.18, n=-.15, h=.1), .06),       # détente : tout le corps s'étire
    (17, pose(f=(-.85, 1.35, -.5), r=(-.75, 1.35, -.95), s=.25, n=.1), .1),               # en l'air, pattes rentrées
    (23, pose(f=(-.55, .2, -.15), r=(-.3, .4, -.35), s=-.05, n=.05), .04),                # pattes tendues vers le sol
    (26, pose(f=(-.1, .65, -.55), r=(-.4, .9, -.8), s=.18, n=.2, h=-.08), -.1),           # réception : amorti
    (30, pose(f=(.02, .1, -.08), r=(-.1, .25, -.2), s=.03, n=.05), -.02),                 # (léger rebond)
    (36, pose(), 0),
]
arm = ouvrir(); act = nouvelle_action(arm, 'saut')
for img, p, m in CLES: poser(arm, p, m); cle(arm, img)
# pattes clouées au sol pendant les appuis : l'arrière pousse plus longtemps, l'avant se reçoit en premier
ik = pattes_au_sol(arm)
appuis(ik, {'arG': [(0, 1), (9, 1), (11, 0), (25, 0), (26, 1)], 'arD': [(0, 1), (9, 1), (11, 0), (25, 0), (26, 1)],
            'avG': [(0, 1), (8, 1), (10, 0), (23, 0), (24, 1)], 'avD': [(0, 1), (8, 1), (10, 0), (23, 0), (24, 1)]})
for fc in act.fcurves if hasattr(act, 'fcurves') else []:
    for k in fc.keyframe_points: k.interpolation = 'BEZIER'; k.easing = 'AUTO'
act.frame_range = (0, 36)
os.makedirs(os.path.join(RACINE, 'ref', 'anims'), exist_ok=True)
sortir_actions(arm, ['saut'], os.path.join(RACINE, 'ref', 'anims', 'saut.json'))
if '--apercu' in sys.argv: apercu(arm, 'saut', sys.argv[-1], n=12, vues=('cote',))
