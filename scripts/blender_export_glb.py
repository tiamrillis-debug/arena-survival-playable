import bpy
import os
import sys


def fail(message):
    print(f"[BLENDER-EXPORT] ERRO: {message}")
    raise RuntimeError(message)


argv = sys.argv
if "--" not in argv:
    fail("Uso: blender -b --python blender_export_glb.py -- entrada.blend saida.glb")

args = argv[argv.index("--") + 1:]
if len(args) != 2:
    fail("Uso: blender -b --python blender_export_glb.py -- entrada.blend saida.glb")

input_path = os.path.abspath(args[0])
output_path = os.path.abspath(args[1])

if not os.path.isfile(input_path):
    fail(f"Arquivo de entrada não encontrado: {input_path}")

os.makedirs(os.path.dirname(output_path), exist_ok=True)

print(f"[BLENDER-EXPORT] Abrindo: {input_path}")
bpy.ops.wm.open_mainfile(filepath=input_path, load_ui=False)

objects = [obj for obj in bpy.context.scene.objects if obj.type in {"MESH", "ARMATURE", "EMPTY", "LIGHT", "CAMERA"}]
meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
if not meshes:
    fail("O arquivo não contém objetos de malha")

bpy.ops.object.select_all(action="SELECT")
for obj in bpy.context.selected_objects:
    obj.select_set(True)

optimize_textures = os.environ.get("ARENA_OPTIMIZE_TEXTURES", "0") == "1"
if optimize_textures:
    max_texture_size = int(os.environ.get("ARENA_MAX_TEXTURE_SIZE", "1024"))
    optimized = 0
    for image in bpy.data.images:
        if image.type == "RENDER_RESULT" or image.size[0] <= 0 or image.size[1] <= 0:
            continue
        largest = max(image.size[0], image.size[1])
        if largest > max_texture_size:
            ratio = max_texture_size / largest
            image.scale(max(1, int(image.size[0] * ratio)), max(1, int(image.size[1] * ratio)))
            optimized += 1
    print(f"[BLENDER-EXPORT] Texturas otimizadas: {optimized} (máximo {max_texture_size}px)")

print(f"[BLENDER-EXPORT] Exportando {len(meshes)} malha(s): {output_path}")
export_options = dict(
    filepath=output_path,
    export_format="GLB",
    use_selection=False,
    export_apply=True,
    export_image_format="AUTO",
    export_materials="EXPORT",
    export_animations=True,
)
if optimize_textures:
    export_options.update(export_image_format="JPEG", export_jpeg_quality=70)
result = bpy.ops.export_scene.gltf(**export_options)

if result != {"FINISHED"} or not os.path.isfile(output_path) or os.path.getsize(output_path) < 128:
    fail(f"Exportação não gerou um GLB válido: {result}")

print(f"[BLENDER-EXPORT] OK: {output_path} ({os.path.getsize(output_path)} bytes)")
