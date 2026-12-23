"""Allège un modèle Meshy sans squelette : maillage réduit en deux versions, texture refaite au propre.

blender -b --factory-startup -P outils/blender/objet.py -- MODELE.glb DOSSIER PRES LOIN TAILLE [tete=y0,z0,k]
tete : les îlots au-dessus de y0 et devant z0 (repère glTF du modèle) sont agrandis k fois dans la texture (le visage)
Écrit DOSSIER/maillage.json, texture.png et texture_loin.png ; outils/objet-modele.py en fait les données du jeu.
"""
import bpy, sys, json, os, numpy as np
from bpy_extras.mesh_utils import mesh_linked_uv_islands
a = sys.argv[sys.argv.index('--') + 1:]
src, out = os.path.abspath(a[0]), os.path.abspath(a[1]); pres, loin, taille = (int(x) for x in a[2:5])
tete = next(([float(v) for v in x[5:].split(',')] for x in a[5:] if x.startswith('tete=')), None)
os.makedirs(out, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); sc = bpy.context.scene
haut = max((o for o in sc.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
def seul(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def editer(*f):
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); [g() for g in f]; bpy.ops.object.mode_set(mode='OBJECT')
def reduire(n, nom):
    o = haut.copy(); o.data = haut.data.copy(); o.name = nom; sc.collection.objects.link(o); seul(o)
    editer(lambda: bpy.ops.mesh.remove_doubles(threshold=1e-5))
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = n / len(o.data.polygons); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except RuntimeError: pass
    bpy.ops.object.shade_smooth()
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='uv'); editer(lambda: bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.012, area_weight=.3))
    if tete:
        me = o.data; uv = me.uv_layers[0].data; mw = o.matrix_world
        for ile in mesh_linked_uv_islands(me):
            c = sum((mw @ me.polygons[i].center * me.polygons[i].area for i in ile), mw.translation * 0) / max(1e-9, sum(me.polygons[i].area for i in ile))
            if c.z > tete[0] and -c.y > tete[1]:
                for i in ile:
                    for l in me.polygons[i].loop_indices: uv[l].uv = uv[l].uv * tete[2]
    editer(lambda: bpy.ops.uv.pack_islands(margin=.006, rotate=True, scale=True)); return o
P, L = reduire(pres, 'pres'), reduire(loin, 'loin')
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4
for m in haut.data.materials: # couleur seule, sans éclairage
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); s = b.inputs['Base Color'].links[0].from_socket
    e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(s, e.inputs[0]); nt.links.new(e.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
k = sc.render.bake; k.use_selected_to_active = True; k.cage_extrusion = .03; k.max_ray_distance = .08; k.margin = 6
def cuire(o, t, nom):
    im = bpy.data.images.new(nom, t, t); m = bpy.data.materials.new(nom); m.use_nodes = True; n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
    o.data.materials.clear(); o.data.materials.append(m); seul(o); haut.select_set(True); bpy.context.view_layer.objects.active = o
    for x in (P, L): x.hide_render = x is not o
    bpy.ops.object.bake(type='EMIT'); im.filepath_raw = f'{out}/{nom}.png'; im.file_format = 'PNG'; im.save()
cuire(P, taille, 'texture'); cuire(L, taille // 2, 'texture_loin')
def donnees(o):
    me = o.data; M = np.array(o.matrix_world); N = np.linalg.inv(M[:3, :3]).T; me.calc_loop_triangles(); uv = me.uv_layers[0].data; vus = {}; S = []; F = []
    for t in me.loop_triangles:
        for li, vi in zip(t.loops, t.vertices):
            q = (vi, round(uv[li].uv[0], 5), round(uv[li].uv[1], 5))
            if q not in vus:
                vus[q] = len(S); c = M @ np.array([*me.vertices[vi].co, 1]); n = N @ np.array(me.vertices[vi].normal); n /= np.linalg.norm(n)
                S.append([float(v) for v in (c[0], c[2], -c[1], n[0], n[2], -n[1], q[1], q[2])])
            F.append(vus[q])
    return {'s': S, 'f': F}
json.dump({'pres': donnees(P), 'loin': donnees(L)}, open(f'{out}/maillage.json', 'w'))
print('FINI', [(o.name, len(o.data.polygons)) for o in (P, L)])
