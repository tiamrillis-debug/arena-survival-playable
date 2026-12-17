import bpy
import os
import sys
import math
from pathlib import Path
from mathutils import Vector


def fail(message):
    print(f"[BLENDER-SPLIT] ERRO: {message}")
    raise RuntimeError(message)

argv = sys.argv
if "--" not in argv:
    fail("Uso: blender -b --python blender_split_trees.py -- entrada.blend pasta_saida nome_base")
args = argv[argv.index("--") + 1:]
if len(args) != 3:
    fail("Uso: blender -b --python blender_split_trees.py -- entrada.blend pasta_saida nome_base")

input_path = os.path.abspath(args[0])
output_dir = Path(os.path.abspath(args[1]))
base_name = args[2]
output_dir.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=input_path, load_ui=False)

def enable_layer_collections(layer_collection):
    layer_collection.exclude = False
    layer_collection.hide_viewport = False
    for child in layer_collection.children:
        enable_layer_collections(child)

enable_layer_collections(bpy.context.view_layer.layer_collection)
meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
if not meshes:
    fail("O arquivo não contém objetos de malha")
print(f"[BLENDER-SPLIT] Malhas encontradas: {len(meshes)}")
print("[BLENDER-SPLIT] Objetos: " + ", ".join(obj.name for obj in meshes))

# Agrupa as malhas em três árvores pela posição espacial dos objetos.
centers = []
for obj in meshes:
    corners = [obj.matrix_world @ Vector((x, y, z)) for x, y, z in obj.bound_box]
    cx = sum(v.x for v in corners) / len(corners)
    cy = sum(v.y for v in corners) / len(corners)
    centers.append((obj, cx, cy))

k = min(3, len(meshes))
if k == 1:
    groups = [meshes]
else:
    seeds = [centers[int(i * (len(centers) - 1) / (k - 1))][1:] for i in range(k)]
    for _ in range(20):
        buckets = [[] for _ in range(k)]
        for item in centers:
            idx = min(range(k), key=lambda j: (item[1] - seeds[j][0]) ** 2 + (item[2] - seeds[j][1]) ** 2)
            buckets[idx].append(item)
        new_seeds = []
        for j, bucket in enumerate(buckets):
            if bucket:
                new_seeds.append((sum(x[1] for x in bucket) / len(bucket), sum(x[2] for x in bucket) / len(bucket)))
            else:
                new_seeds.append(seeds[j])
        if new_seeds == seeds:
            break
        seeds = new_seeds
    groups = [[item[0] for item in bucket] for bucket in buckets]
    groups = [g for g in groups if g]
    groups.sort(key=lambda g: min((obj.location.x for obj in g), default=0))

# Reduz texturas antes da exportação.
max_texture_size = int(os.environ.get("ARENA_TREE_MAX_TEXTURE_SIZE", "512"))
decimate_ratio = float(os.environ.get("ARENA_TREE_DECIMATE_RATIO", "0.35"))
optimized = 0
for image in bpy.data.images:
    if image.type == "RENDER_RESULT" or image.size[0] <= 0 or image.size[1] <= 0:
        continue
    largest = max(image.size[0], image.size[1])
    if largest > max_texture_size:
        ratio = max_texture_size / largest
        image.scale(max(1, int(image.size[0] * ratio)), max(1, int(image.size[1] * ratio)))
        optimized += 1
print(f"[BLENDER-SPLIT] Texturas otimizadas: {optimized}")

for index, group in enumerate(groups, 1):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in group:
        obj.hide_set(False)
        obj.select_set(True)
        if len(group) > 1:
            modifier = obj.modifiers.new(name="ArenaTreeOptimization", type="DECIMATE")
            modifier.ratio = decimate_ratio
    bpy.context.view_layer.objects.active = group[0]
    output = output_dir / f"{base_name}_{chr(64 + index)}_JOGO.glb"
    result = bpy.ops.export_scene.gltf(
        filepath=str(output),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_image_format="JPEG",
        export_jpeg_quality=50,
        export_materials="EXPORT",
        export_animations=True,
    )
    if result != {"FINISHED"} or not output.is_file() or output.stat().st_size < 128:
        fail(f"Falha ao exportar grupo {index}: {result}")
    print(f"[BLENDER-SPLIT] OK grupo {index}: {output.name} ({output.stat().st_size} bytes; {len(group)} malhas)")

print(f"[BLENDER-SPLIT] Total de grupos exportados: {len(groups)}")
