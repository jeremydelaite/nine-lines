"""Redresse un animal Meshy à quatre pattes sorti tordu : tronc, tête et queue remis dans l'axe, puis une moitié recopiée en miroir.

blender -b --factory-startup -P outils/blender/redresser-chien.py -- MODELE.glb SORTIE.glb COTE   (COTE : 1 ou -1, la moitié gardée)
Les angles sont ceux des plans de symétrie mesurés sur chaque partie du modèle (repère glTF : x côté, y haut, z avant).
"""
import bpy, bmesh, sys, os, numpy as np
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; src, out, cote = os.path.abspath(a[0]), os.path.abspath(a[1]), int(a[2])
TRONC, TETE, QUEUE = (np.radians(-9.1), -.005), (np.radians(34.5), .317), (np.radians(-22.6), .122) # lacet du plan, distance à l'origine
COU, CROUPE = np.array([.05, .25, .40]), np.array([-.10, .12, -.55]) # points autour desquels tournent la tête et la queue
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); o = next(x for x in bpy.context.scene.objects if x.type == 'MESH')
bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = o.data; P = np.array([[v.co.x, v.co.z, -v.co.y] for v in me.vertices]); y, z = P[:, 1], P[:, 2]
sm = lambda lo, hi, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - lo) / (hi - lo), 0, 1))
def tourne(X, an, c): u, w = np.cos(an), np.sin(an); d = X - c; return np.stack([d[..., 0] * u + d[..., 2] * w, d[..., 1], -d[..., 0] * w + d[..., 2] * u], -1)
def droit(X): r = tourne(X, TRONC[0], np.zeros(3)); r[..., 0] -= TRONC[1]; return r
def partie(Q, plan, c, w): # w : 0 = suit le tronc, 1 = suit son propre axe ; le pivot reste attaché au tronc
    an = TRONC[0] + (plan[0] - TRONC[0]) * w; e = c[0] * np.cos(plan[0]) + c[2] * np.sin(plan[0]) - plan[1]; c1 = droit(c)
    r = tourne(P, an, c) + c1; r[:, 0] += (e - c1[0]) * w; return r
cou = y + .55 * (z - .4); wt = sm(.12, .42, cou) * (z > -.1); wq = sm(-.52, -.68, z) * (y > -.1)
N = droit(P); H = partie(P, TETE, COU, wt); Q = partie(P, QUEUE, CROUPE, wq); N = np.where(wt[:, None] > 0, H, np.where(wq[:, None] > 0, Q, N))
# la queue : recentrée tranche par tranche, sinon le miroir dédouble son bout
t = N[:, 1] * .8 - N[:, 2]; q = wq > .5; T = np.linspace(t[q].min(), t[q].max(), 14); pas = T[1] - T[0]
C = [(lambda x: (x.min() + x.max()) / 2)(N[q & (abs(t - k) <= pas * .75), 0]) for k in T]; N[:, 0] -= np.interp(t, T, C) * wq
for v, n in zip(me.vertices, N): v.co = (n[0], -n[2], n[1])
try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
except RuntimeError: pass
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=(0, 0, 0), plane_no=(-cote, 0, 0), clear_outer=True)
g = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:])['geom']; nf = [f for f in g if isinstance(f, bmesh.types.BMFace)]
for v in g:
    if isinstance(v, bmesh.types.BMVert): v.co.x = -v.co.x
bmesh.ops.reverse_faces(bm, faces=nf); bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if abs(v.co.x) < .002], dist=.0015)
# la couture du milieu est lissée : la moitié gardée n'arrivait pas toujours bien à plat
bord = [v for v in bm.verts if abs(v.co.x) < .035]
for _ in range(6): bmesh.ops.smooth_vert(bm, verts=bord, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
libres = sum(1 for e in bm.edges if len(e.link_faces) == 1); bm.to_mesh(me); bm.free(); bpy.ops.object.shade_smooth()
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True); print('FINI', len(me.vertices), 'points,', len(me.polygons), 'faces, bords ouverts', libres)
