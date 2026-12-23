"""Allège un passant Meshy (GLB riggé, squelette Mixamo) : maillage réduit en deux versions, texture refaite au propre.

blender -b --factory-startup -P outils/blender/passant.py -- ref/modeles/livreur/livreur-meshy.glb DOSSIER [près loin taille]
Écrit DOSSIER/maillage.json (repère glTF) et DOSSIER/texture.png ; outils/passant-modele.py en fait les données du jeu.
"""
import bpy, sys, json, os, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
src, out = os.path.abspath(a[0]), os.path.abspath(a[1])
pres, loin, taille = (int(x) for x in (a[2:5] if len(a) > 4 else (3000, 600, 512)))
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
arm = next(o for o in sc.objects if o.type == 'ARMATURE'); haut = max((o for o in sc.objects if o.type == 'MESH' and o.vertex_groups), key=lambda o: len(o.data.vertices))
arm.data.pose_position = 'REST'
for o in list(sc.objects):
    if o not in (arm, haut): bpy.data.objects.remove(o)
def seul(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def reduire(n, nom):
    o = haut.copy(); o.data = haut.data.copy(); o.name = nom; sc.collection.objects.link(o); seul(o)
    for m in list(o.modifiers): o.modifiers.remove(m)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
    if n:
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = n / sum(len(f.vertices) - 2 for f in o.data.polygons); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    try: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except RuntimeError: pass
    bpy.ops.object.shade_smooth()
    return o
P, L = reduire(pres, 'pres'), reduire(loin, 'loin')
# --- dépliage neuf + couleur recopiée depuis l'original (mêmes UV pour « loin » : recopiées du modèle « près »)
for o in (P, L):
    seul(o)
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='uv')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.012, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
    # le visage prend plus de place que le reste dans la texture : ses îlots sont agrandis, puis tout est rangé
    from bpy_extras.mesh_utils import mesh_linked_uv_islands
    me = o.data; mw = o.matrix_world; g = o.vertex_groups[next(n for n in o.vertex_groups.keys() if n.endswith(':Head'))].index; uv = me.uv_layers[0].data
    zt = max((mw @ v.co).z for v in me.vertices); zb = min((mw @ v.co).z for v in me.vertices); H = zt - zb
    for ile in mesh_linked_uv_islands(me):
        ar = 0; face = 0
        for i in ile:
            p = me.polygons[i]; c = mw @ p.center; n = mw.to_3x3() @ p.normal; ar += p.area
            if n.normalized().y < -.3 and zb + H * .76 < c.z < zb + H * .89 and abs(c.x) < H * .07: face += p.area
        if face > ar * .4:
            for i in ile:
                for l in me.polygons[i].loop_indices: uv[l].uv = uv[l].uv * 2.4
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(margin=.006, rotate=True, scale=True); bpy.ops.object.mode_set(mode='OBJECT')
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4
for m in haut.data.materials: # couleur seule, sans éclairage
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); s = b.inputs['Base Color'].links[0].from_socket
    e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(s, e.inputs[0]); nt.links.new(e.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
sc.render.bake.use_selected_to_active = True; sc.render.bake.cage_extrusion = .02; sc.render.bake.max_ray_distance = .06; sc.render.bake.margin = 6
def cuire(o, t, nom):
    im = bpy.data.images.new(nom, t, t); m = bpy.data.materials.new(nom); m.use_nodes = True
    n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
    o.data.materials.clear(); o.data.materials.append(m)
    seul(o); haut.select_set(True); bpy.context.view_layer.objects.active = o
    for x in (P, L): x.hide_render = x is not o
    bpy.ops.object.bake(type='EMIT'); im.filepath_raw = f'{out}/{nom}.png'; im.file_format = 'PNG'; im.save()
    m.node_tree.links.new(n.outputs[0], next(k for k in m.node_tree.nodes if k.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
cuire(P, taille, 'texture'); cuire(L, taille // 2, 'texture_loin')
def donnees(o):
    me = o.data; M = np.array(o.matrix_world); N = np.linalg.inv(M[:3, :3]).T; me.calc_loop_triangles(); uv = me.uv_layers[0].data; g = {v.index: v.name for v in o.vertex_groups}
    nors = [v.normal[:] for v in me.vertices]; vus = {}; S_ = []; F = []
    for t in me.loop_triangles:
        for li, vi in zip(t.loops, t.vertices):
            k = (vi, round(uv[li].uv[0], 5), round(uv[li].uv[1], 5))
            if k not in vus:
                vus[k] = len(S_); c = M @ np.array([*me.vertices[vi].co, 1]); n = N @ np.array(nors[vi]); n /= np.linalg.norm(n)
                S_.append({'p': [c[0], c[2], -c[1]], 'n': [n[0], n[2], -n[1]], 'uv': [k[1], k[2]], 'w': {g[x.group]: x.weight for x in me.vertices[vi].groups if x.weight > .001}})
            F.append(vus[k])
    return {'s': S_, 'f': F}
json.dump({'pres': donnees(P), 'loin': donnees(L)}, open(f'{out}/maillage.json', 'w'))
# --- planche de contrôle : face, profil, dos, trois quarts
import math
from mathutils import Vector
haut.hide_render = True
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.color_type = 'TEXTURE'; sc.display.shading.light = 'STUDIO'
sc.render.resolution_x, sc.render.resolution_y = 420, 620; sc.view_settings.view_transform = 'Standard'
bb = [P.matrix_world @ Vector(c) for c in P.bound_box]; zc = (min(v.z for v in bb) + max(v.z for v in bb)) / 2; h = max(v.z for v in bb) - min(v.z for v in bb)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = h * 1.1; cam.data.clip_end = 1000
for o, nom in ((P, 'pres'), (L, 'loin')):
    P.hide_render = o is not P; L.hide_render = o is not L
    for i, an in enumerate((0, 90, 180, 35)):
        r = math.radians(an); cam.location = (math.sin(r) * h * 3, -math.cos(r) * h * 3, zc); cam.rotation_euler = (math.pi / 2, 0, r)
        sc.render.filepath = f'{out}/vue_{nom}_{i}.png'; bpy.ops.render.render(write_still=True)
print('FINI', [(o.name, len(o.data.polygons)) for o in (P, L)], 'hauteur', round(h, 3))
