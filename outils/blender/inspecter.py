"""Ouvre le chat (ref/chat-meshy.glb) dans Blender et décrit son squelette et ses animations.
Usage : blender -b --factory-startup -P outils/blender/inspecter.py"""
import bpy, os
RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(RACINE, 'ref', 'chat-meshy.glb'))
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
print('ARMATURE', arm.name, 'os', len(arm.data.bones), 'rot', tuple(round(a, 3) for a in arm.rotation_euler), 'echelle', tuple(arm.scale))
for b in arm.data.bones[:8]: print('  os', b.name, 'parent', b.parent.name if b.parent else None, 'tete', tuple(round(v, 3) for v in b.head_local), 'queue', tuple(round(v, 3) for v in b.tail_local))
for a in bpy.data.actions: print('ACTION', a.name, 'images', tuple(a.frame_range), 'fps', bpy.context.scene.render.fps)
print('MAILLAGES', [(o.name, len(o.data.vertices)) for o in bpy.context.scene.objects if o.type == 'MESH'])
