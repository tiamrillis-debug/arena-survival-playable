# Passa animações do Mixamo (FBX sem malha, esqueleto mixamorig:*) para o soldado (esqueleto ValveBiped).
# Mesmo método do retarget_ual_para_soldado.py: rotação no mundo = rotação da origem × (repouso da origem)⁻¹ × repouso do alvo.
# Uso: python retarget_mixamo_para_soldado.py soldado_raw.glb saida.glb pasta_fbx/*.fbx  (o nome do arquivo vira o nome do clipe)
import bpy, sys, os
from mathutils import Matrix, Quaternion, Vector
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
SOLD, OUT, FBXS = args[0], args[1], args[2:]
V = 'ValveBiped.Bip01_'
M = 'mixamorig:'
MAP = {'Hips':'Pelvis','Spine':'Spine','Spine1':'Spine2','Spine2':'Spine4','Neck':'Neck1','Head':'Head1'}
for s, side in (('L','Left'), ('R','Right')):
    MAP.update({f'{side}Shoulder':f'{s}_Clavicle', f'{side}Arm':f'{s}_UpperArm', f'{side}ForeArm':f'{s}_Forearm', f'{side}Hand':f'{s}_Hand',
                f'{side}UpLeg':f'{s}_Thigh', f'{side}Leg':f'{s}_Calf', f'{side}Foot':f'{s}_Foot', f'{side}ToeBase':f'{s}_Toe0'})
    for i, f in enumerate(['Thumb','Index','Middle','Ring','Pinky']):
        for k in range(3):
            MAP[f'{side}Hand{f}{k+1}'] = f'{s}_Finger{i}' + ('' if k == 0 else str(k))
MAP = {M + k: v for k, v in MAP.items()}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 30
bpy.ops.import_scene.gltf(filepath=SOLD)
tgt = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
def tbone(short):
    for b in tgt.data.bones:
        if b.name.startswith(V + short + '_') or b.name == V + short: return b.name
    return None
TW = tgt.matrix_world; TWi = TW.inverted()
order = []
def walk(b):
    order.append(b)
    for c in b.children: walk(c)
for b in tgt.data.bones:
    if not b.parent: walk(b)
for pb in tgt.pose.bones: pb.rotation_mode = 'QUATERNION'
restW = {b.name: (TW @ b.matrix_local) for b in tgt.data.bones}
tgt.animation_data_create()
made = []
for path in FBXS:
    clip = os.path.splitext(os.path.basename(path))[0]
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.fbx(filepath=path)
    new_objs = [o for o in bpy.context.scene.objects if o not in before]
    src = next(o for o in new_objs if o.type == 'ARMATURE')
    act = src.animation_data.action
    bpy.context.view_layer.update()
    SW = src.matrix_world
    pairs = {s: tbone(t) for s, t in MAP.items() if s in src.data.bones and tbone(t)}
    rev = {t: s for s, t in pairs.items()}
    th = (TW @ tgt.data.bones[pairs[M+'Hips']].head_local); sh = (SW @ src.data.bones[M+'Hips'].head_local)
    tf = (TW @ tgt.data.bones[pairs[M+'LeftFoot']].head_local).z; sf = (SW @ src.data.bones[M+'LeftFoot'].head_local).z
    scale = (th.z - tf) / max(1e-6, sh.z - sf)
    srestW = {b.name: (SW @ b.matrix_local) for b in src.data.bones}
    f0, f1 = [int(round(x)) for x in act.frame_range]
    new = bpy.data.actions.new(clip)
    tgt.animation_data.action = new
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
                q = TWi.to_quaternion() @ q
                loc = default.to_translation()
                if s == M + 'Hips':
                    d = (SW @ src.pose.bones[s].matrix).to_translation() - srestW[s].to_translation()
                    loc = TWi @ (restW[b.name].to_translation() + d * scale)
                want = Matrix.LocRotScale(loc, q, default.to_scale())
                basis = rest_rel.inverted() @ parent_pose.inverted() @ want
                pb = tgt.pose.bones[b.name]
                pb.rotation_quaternion = basis.to_quaternion()
                pb.keyframe_insert('rotation_quaternion', frame=f - f0)
                if s == M + 'Hips':
                    pb.location = basis.to_translation(); pb.keyframe_insert('location', frame=f - f0)
                pose[b.name] = want
            else:
                pose[b.name] = default
    tr = tgt.animation_data.nla_tracks.new(); tr.name = clip
    tr.strips.new(clip, 0, new); tgt.animation_data.action = None
    for o in new_objs: bpy.data.objects.remove(o, do_unlink=True)
    made.append(f'{clip}({f1-f0+1}f, escala {scale:.3f})')
print('clipes', made)
for pb in tgt.pose.bones: pb.rotation_quaternion = Quaternion(); pb.location = Vector()
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_range=False)
print('ok', OUT)
