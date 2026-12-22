"""Outils communs aux scripts Blender du chat : ouvrir le modèle, exporter en GLB."""
import bpy, os
RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(RACINE, 'ref', 'chat-meshy.glb')


def ouvrir():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # (os orientés comme dans le fichier : les rotations restent celles du jeu, repos = identité)
    bpy.ops.import_scene.gltf(filepath=SRC, bone_heuristic='TEMPERANCE')
    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    return arm


def exporter(chemin):
    bpy.ops.export_scene.gltf(filepath=chemin, export_format='GLB', export_animation_mode='ACTIONS',
                              export_force_sampling=True, export_optimize_animation_size=False, export_apply=False)


def sortir_actions(arm, noms, chemin):
    """Écrit les actions demandées en JSON, rotations locales des os dans le repère du fichier glTF d'origine
    (celui que lit le jeu : os au repos sans rotation). Blender réoriente les os à l'import ; on annule ce changement.
    N = A⁻¹ · M · K⁻¹, avec A le passage Y-haut → Z-haut, M la matrice de l'os dans Blender, K sa correction au repos."""
    import json
    from mathutils import Matrix
    A = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))); Ai = A.inverted()
    bones = arm.data.bones
    K = {}
    for b in bones:  # repos glTF : translation seule (cumulée depuis la racine)
        N = Ai @ b.matrix_local; T = Matrix.Translation(N.to_translation())
        K[b.name] = (A @ T).inverted() @ b.matrix_local
    sc = bpy.context.scene; out = {}
    for nom in noms:
        act = bpy.data.actions[nom]; arm.animation_data.action = act
        f0, f1 = (int(round(x)) for x in act.frame_range); fr = list(range(f0, f1 + 1))
        ch = {b.name: [] for b in bones}; tr = []
        for f in fr:
            sc.frame_set(f)
            Nw = {pb.name: Ai @ (arm.matrix_world @ pb.matrix) @ K[pb.name].inverted() for pb in arm.pose.bones}
            for pb in arm.pose.bones:
                L = (Nw[pb.parent.name].inverted() @ Nw[pb.name]) if pb.parent else Nw[pb.name]
                q = L.to_quaternion(); ch[pb.name].append([q.x, q.y, q.z, q.w])
            tr.append(list(Nw['root'].to_translation()) if 'root' in Nw else [0, 0, 0])
        out[nom] = {'t': [(f - f0) / sc.render.fps for f in fr], 'rot': ch, 'root': tr}
    with open(chemin, 'w') as fh: json.dump(out, fh)


def apercu(arm, action, dossier, n=8, vues=('cote', 'dessus', 'face'), taille=320):
    """Planche de contrôle : n images de l'action, vue de côté / de dessus / de face (rendu Workbench, texture)."""
    import math
    from mathutils import Vector
    sc = bpy.context.scene; act = bpy.data.actions[action]; arm.animation_data.action = act
    for o in sc.objects:
        if o.type == 'MESH' and o.name.lower().startswith('ico'): o.hide_render = True
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.color_type = 'TEXTURE'; sc.display.shading.light = 'STUDIO'
    sc.render.resolution_x = sc.render.resolution_y = taille; sc.render.film_transparent = False
    sc.world = sc.world or bpy.data.worlds.new('m'); sc.display.shading.background_type = 'VIEWPORT'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.4
    pos = {'cote': ((4, 0, .1), (math.pi / 2, 0, math.pi / 2)), 'dessus': ((0, 0, 4), (0, 0, math.pi / 2)), 'face': ((0, -4, .1), (math.pi / 2, 0, 0)),
           'arriere': ((0, 4, .1), (math.pi / 2, 0, math.pi))}
    f0, f1 = act.frame_range; os.makedirs(dossier, exist_ok=True)
    for v in vues:
        cam.location, cam.rotation_euler = pos[v]
        for i in range(n):
            sc.frame_set(int(round(f0 + (f1 - f0) * i / n)))
            sc.render.filepath = os.path.join(dossier, '%s_%02d.png' % (v, i)); bpy.ops.render.render(write_still=True)


def poser(arm, angles, monte=0.0):
    """Pose le squelette : angles = {os: (x, y, z)} en radians, dans le repère des os du jeu (x = axe des épaules,
    x > 0 envoie une patte vers l'arrière ; dos : x > 0 l'arrondit). monte : le corps monte (+) ou descend (-)."""
    from mathutils import Matrix, Euler
    A = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))); Ai = A.inverted()
    Nw = {}
    for b in arm.data.bones:  # (les parents avant les enfants)
        Nr = Ai @ b.matrix_local; T = Matrix.Translation(Nr.to_translation())
        R = Euler(angles.get(b.name, (0, 0, 0)), 'XYZ').to_matrix().to_4x4()
        if b.parent:
            Pr = Matrix.Translation((Ai @ b.parent.matrix_local).to_translation())
            Nw[b.name] = Nw[b.parent.name] @ (Pr.inverted() @ T) @ R
        else:
            Nw[b.name] = Matrix.Translation((0, monte, 0)) @ T @ R
        K = (A @ T).inverted() @ b.matrix_local
        pb = arm.pose.bones[b.name]; pb.rotation_mode = 'QUATERNION'
        pb.matrix = A @ Nw[b.name] @ K
        bpy.context.view_layer.update()


def cle(arm, image):
    for pb in arm.pose.bones:
        pb.keyframe_insert('rotation_quaternion', frame=image); pb.keyframe_insert('location', frame=image)


def nouvelle_action(arm, nom):
    act = bpy.data.actions.new(nom); arm.animation_data_create(); arm.animation_data.action = act
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.matrix_basis.identity()
    return act


PATTES = {  # os dont la tête touche le sol, longueur de la chaîne pliée par l'IK
    'avG': ('frontHorselink.L', 2), 'avD': ('frontHorselink.R', 2), 'arG': ('rearFoot.L', 3), 'arD': ('rearFoot.R', 3)}


def pattes_au_sol(arm):
    """IK : chaque patte peut être clouée au sol, à sa place de repos (le corps qui descend plie alors les pattes).
    Renvoie {patte: contrainte} ; on anime ensuite contrainte.influence (1 = posée, 0 = libre)."""
    out = {}
    for k, (os_, n) in PATTES.items():
        e = bpy.data.objects.new('sol_' + k, None); bpy.context.scene.collection.objects.link(e)
        e.location = arm.matrix_world @ arm.data.bones[os_].head_local
        c = arm.pose.bones[os_].constraints.new('IK'); c.target = e; c.chain_count = n; c.use_tail = False; c.use_stretch = False
        out[k] = c
    return out


def appuis(contraintes, cles):
    """cles = {patte: [(image, influence), ...]}"""
    for k, l in cles.items():
        for img, w in l: contraintes[k].influence = w; contraintes[k].keyframe_insert('influence', frame=img)
