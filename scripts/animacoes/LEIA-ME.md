# Animações de corpo inteiro do soldado

Como `prototype/assets/soldado_animado.glb` é feito (Blender 5.3.1 como módulo Python `bpy`, mais Node com gltf-transform):

1. `node descomprimir_glb.mjs prototype/assets/soldado.glb /tmp/soldado_raw.glb` (tira meshopt e quantização para o Blender ler).
2. `python retarget_ual_para_soldado.py /tmp/soldado_raw.glb AnimationLibrary_Godot_Standard.gltf /tmp/soldado_animado_raw.glb`
   Mapeia os ossos do Quaternius (`DEF-*`) para o ValveBiped do soldado. Rotação no mundo = rotação da origem × repouso da origem⁻¹ × repouso do alvo; o quadril também leva a translação, escalada pela altura do quadril.
3. `node enxertar_animacoes.mjs prototype/assets/soldado.glb /tmp/soldado_animado_raw.glb prototype/assets/soldado_animado.glb`
   Copia só as animações (ossos `ValveBiped.Bip01_*`) para o arquivo original: materiais e compressão ficam iguais.

Dependências do Node: `@gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer`.
Conferência visual: `prototype/bonecos.html` (botão por animação; `?vista=frente|lado|tres`).
