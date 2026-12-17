# Passa animações do Universal Animation Library (Quaternius, CC0) para o soldado (esqueleto ValveBiped).
# Método: para cada osso mapeado, a rotação no mundo = rotação da origem × (repouso da origem)⁻¹ × repouso do alvo.
import bpy, sys
from mathutils import Matrix, Quaternion, Vector
SOLD, UAL, OUT = sys.argv[-3:]
CLIPS = ['Idle_Loop','Walk_Loop','Jog_Fwd_Loop','Sprint_Loop','Crouch_Idle_Loop','Crouch_Fwd_Loop','Death01','Hit_Chest','Hit_Head',
         'Jump_Start','Jump_Loop','Jump_Land','Pistol_Idle_Loop','Pistol_Aim_Neutral','Pistol_Aim_Up','Pistol_Aim_Down','Pistol_Shoot',
         'Pistol_Reload','PickUp_Table','Interact','Roll']
V = 'ValveBiped.Bip01_'
MAP = {'DEF-hips':'Pelvis','DEF-spine.001':'Spine','DEF-spine.002':'Spine2','DEF-spine.003':'Spine4','DEF-neck':'Neck1','DEF-head':'Head1'}
for s in 'LR':
    MAP.update({f'DEF-shoulder.{s}':f'{s}_Clavicle', f'DEF-upper_arm.{s}':f'{s}_UpperArm', f'DEF-forearm.{s}':f'{s}_Forearm', f'DEF-hand.{s}':f'{s}_Hand',
                f'DEF-thigh.{s}':f'{s}_Thigh', f'DEF-shin.{s}':f'{s}_Calf', f'DEF-foot.{s}':f'{s}_Foot', f'DEF-toe.{s}':f'{s}_Toe0'})
    for i, f in enumerate(['thumb','f_index','f_middle','f_ring','f_pinky']):
        for k in range(3):
            src = f'DEF-{f}.0{k+1}.{s}'
            MAP[src] = f'{s}_Finger{i}' + ('' if k == 0 else str(k))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SOLD)
tgt = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
sold_objs = set(bpy.context.scene.objects)
bpy.ops.import_scene.gltf(filepath=UAL)
src = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE' and o not in sold_objs)
ual_objs = [o for o in bpy.context.scene.objects if o not in sold_objs]

def tbone(short):
    for b in tgt.data.bones:
        if b.name.startswith(V + short + '_') or b.name == V + short: return b.name
    return None
pairs = {s: tbone(t) for s, t in MAP.items() if s in src.data.bones and tbone(t)}
rev = {t: s for s, t in pairs.items()}
print('ossos mapeados', len(pairs))
TW, SW = tgt.matrix_world, src.matrix_world
TWi = TW.inverted()
# Escala do quadril: altura do quadril do alvo / da origem (no mundo).
th = (TW @ tgt.data.bones[pairs['DEF-hips']].head_local); sh = (SW @ src.data.bones['DEF-hips'].head_local)
tf = (TW @ tgt.data.bones[pairs['DEF-foot.L']].head_local).z; sf = (SW @ src.data.bones['DEF-foot.L'].head_local).z
scale = (th.z - tf) / max(1e-6, sh.z - sf)
print('escala', round(scale, 3))
order = []
def walk(b):
    order.append(b)
    for c in b.children: walk(c)
for b in tgt.data.bones:
    if not b.parent: walk(b)
for pb in tgt.pose.bones: pb.rotation_mode = 'QUATERNION'
restW = {b.name: (TW @ b.matrix_local) for b in tgt.data.bones}
srestW = {b.name: (SW @ b.matrix_local) for b in src.data.bones}
made = []
for clip in CLIPS:
    act = bpy.data.actions.get(clip)
    if not act: print('falta', clip); continue
    src.animation_data.action = act
    f0, f1 = [int(round(x)) for x in act.frame_range]
    new = bpy.data.actions.new(clip)
    tgt.animation_data_create(); tgt.animation_data.action = new
    for f in range(f0, f1 + 1):
        bpy.context.scene.frame_set(f)
        pose = {}
        for b in order:
            p = b.parent
            rest_rel = (p.matrix_local.inverted() @ b.matrix_local) if p else b.matrix_local
            parent_pose = pose[p.name] if p else Matrix.Identity(4)
            default = parent_pose @ rest_rel
            s = rev.get(b.name)
            if s:
                q = (SW @ src.pose.bones[s].matrix).to_quaternion() @ srestW[s].to_quaternion().inverted() @ restW[b.name].to_quaternion()
                q = (TWi.to_quaternion() @ q)
                loc = default.to_translation()
                if s == 'DEF-hips':
                    d = (SW @ src.pose.bones[s].matrix).to_translation() - srestW[s].to_translation()
                    loc = (TWi @ (restW[b.name].to_translation() + d * scale))
                want = Matrix.LocRotScale(loc, q, default.to_scale())
                basis = rest_rel.inverted() @ parent_pose.inverted() @ want
                pb = tgt.pose.bones[b.name]
                pb.rotation_quaternion = basis.to_quaternion()
                pb.keyframe_insert('rotation_quaternion', frame=f)
                if s == 'DEF-hips':
                    pb.location = basis.to_translation(); pb.keyframe_insert('location', frame=f)
                pose[b.name] = want
            else:
                pose[b.name] = default
    tr = tgt.animation_data.nla_tracks.new(); tr.name = clip
    tr.strips.new(clip, f0, new); tgt.animation_data.action = None
    made.append(clip)
print('clipes', made)
for o in ual_objs: bpy.data.objects.remove(o, do_unlink=True)
for pb in tgt.pose.bones: pb.rotation_quaternion = Quaternion(); pb.location = Vector()
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_range=False)
print('ok', OUT)
