# Gera os modelos de um lote, exporta e faz renders de revisão. Depende de kit.py.
import bpy, math, os
from mathutils import Vector

RENDERS = os.path.join(BASE, 'renders')


def preparar_cena():
    sc = bpy.context.scene
    g = bpy.data.objects.get('CHAO_revisao')
    if g is None:
        me = bpy.data.meshes.new('CHAO_revisao')
        import bmesh as _bm
        b = _bm.new()
        _bm.ops.create_grid(b, x_segments=1, y_segments=1, size=60)
        b.to_mesh(me); b.free()
        g = bpy.data.objects.new('CHAO_revisao', me)
        sc.collection.objects.link(g)
        m = bpy.data.materials.get('M_chao_rev') or bpy.data.materials.new('M_chao_rev')
        m.use_nodes = True
        p = [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
        p.inputs['Base Color'].default_value = (.2, .23, .14, 1)
        p.inputs['Roughness'].default_value = .95
        me.materials.append(m)
    if 'SOL_rev' not in bpy.data.objects:
        ld = bpy.data.lights.new('SOL_rev', 'SUN')
        so = bpy.data.objects.new('SOL_rev', ld)
        sc.collection.objects.link(so)
    sol = bpy.data.objects['SOL_rev']
    sol.data.energy = 4.5
    sol.data.angle = math.radians(1.0)
    sol.rotation_euler = (math.radians(48), 0, math.radians(-35))
    w = sc.world or bpy.data.worlds.new('W')
    sc.world = w
    w.use_nodes = True
    bg = [n for n in w.node_tree.nodes if n.type == 'BACKGROUND'][0]
    bg.inputs['Color'].default_value = (.5, .62, .82, 1)
    bg.inputs['Strength'].default_value = .7
    if 'CAM_rev' not in bpy.data.objects:
        cd = bpy.data.cameras.new('CAM_rev')
        co = bpy.data.objects.new('CAM_rev', cd)
        sc.collection.objects.link(co)
    sc.camera = bpy.data.objects['CAM_rev']
    for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try:
            sc.render.engine = eng
            break
        except Exception:
            pass
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    try:
        sc.view_settings.view_transform = 'AgX'
    except Exception:
        pass
    try:
        sc.eevee.use_shadows = True
    except Exception:
        pass


def mostrar_lods(lod):
    vl = bpy.context.view_layer

    def walk(lc):
        for c in lc.children:
            if c.name.endswith('_lod1'):
                c.exclude = lod != 1
            elif c.name.endswith('_lod2'):
                c.exclude = lod != 2
            elif c.collection.name != 'CONSTRUCOES' and lc.collection.name == 'CONSTRUCOES':
                c.exclude = lod != 0
            walk(c)
    walk(vl.layer_collection)
    for o in bpy.data.objects:
        if o.name.startswith(('COL_', 'LOOT_')):
            o.hide_render = True
            o.hide_set(True)


def foto(nome, loc, alvo, lente=28):
    sc = bpy.context.scene
    cam = bpy.data.objects['CAM_rev']
    cam.data.lens = lente
    cam.location = loc
    cam.rotation_euler = (Vector(alvo) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    os.makedirs(RENDERS, exist_ok=True)
    sc.render.filepath = os.path.join(RENDERS, nome + '.png')
    bpy.ops.render.render(write_still=True)
    return sc.render.filepath
