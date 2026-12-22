"""Allège le maillage du chat avec l'outil de Blender (Decimate, réduction par arêtes : garde la forme, la texture et
l'attache aux os), puis l'écrit pour le convertisseur : ref/chat-allege.npz, dans le repère du fichier glTF.
Usage : blender -b --factory-startup -P outils/blender/alleger.py -- [triangles visés, 27000 par défaut]"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from commun import *
import numpy as np
from mathutils import Matrix
cible = int(sys.argv[-1]) if sys.argv[-1].isdigit() else 27000
arm = ouvrir()
obj = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and len(o.data.polygons) > 1000)
n0 = sum(len(p.vertices) - 2 for p in obj.data.polygons)
m = obj.modifiers.new('allege', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = cible / n0; m.use_collapse_triangulate = True
# (le modificateur passe avant l'armature : on veut la forme au repos)
while obj.modifiers[0].name != 'allege': bpy.ops.object.modifier_move_up({'object': obj}, modifier='allege') if False else obj.modifiers.move(len(obj.modifiers) - 1, 0)
for md in obj.modifiers:
    if md.type == 'ARMATURE': md.show_viewport = False
dg = bpy.context.evaluated_depsgraph_get(); ev = obj.evaluated_get(dg); me = ev.to_mesh()
me.calc_loop_triangles()
A = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))); M = A.inverted() @ obj.matrix_world; R = M.to_3x3().normalized()
uvl = me.uv_layers.active.data
noms = [g.name for g in obj.vertex_groups]
P, Nn, UV, J, W, I = [], [], [], [], [], []; vu = {}
for tri in me.loop_triangles:
    t = []
    for li, vi in zip(tri.loops, tri.vertices):
        u, v = uvl[li].uv; k = (vi, round(u, 5), round(v, 5))
        if k not in vu:
            vu[k] = len(P); vx = me.vertices[vi]
            P.append(tuple(M @ vx.co)); Nn.append(tuple((R @ vx.normal).normalized())); UV.append((u, 1 - v))
            gs = sorted(((g.weight, noms[g.group]) for g in vx.groups if g.weight > 0), reverse=True)[:4]
            s = sum(w for w, _ in gs) or 1
            J.append([n for _, n in gs] + [None] * (4 - len(gs))); W.append([w / s for w, _ in gs] + [0] * (4 - len(gs)))
        t.append(vu[k])
    I.append(t)
os_noms = sorted({n for j in J for n in j if n})
np.savez(os.path.join(RACINE, 'ref', 'chat-allege.npz'), pos=np.array(P, np.float32), nrm=np.array(Nn, np.float32), uv=np.array(UV, np.float32),
         jn=np.array([[n or '' for n in j] for j in J]), wgt=np.array(W, np.float32), idx=np.array(I, np.uint32))
print('ALLEGE %d -> %d triangles, %d points' % (n0, len(I), len(P)))
