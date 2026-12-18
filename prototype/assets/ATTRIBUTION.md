# Atribuição de asset 3D

- **Modelo:** “Mosin rifle”
- **Autor:** GoldGryphon
- **Fonte:** [Sketchfab — Mosin rifle](https://sketchfab.com/3d-models/mosin-rifle-fae54440ba2140b3a071468197cce63a)
- **Licença:** [Creative Commons Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)
- **Arquivo incluído:** `mosin_rifle.glb`
- **Adaptação:** texturas sem transparência foram redimensionadas de 2048×2048 para 1024×1024 e reencodadas em JPEG (qualidade 86) para reduzir o download em celulares; a geometria do modelo foi mantida.

Este protótipo não é endossado pelo autor do modelo.

## Modelo Soldado

- **Modelo:** “Soldado Body_ (juggernaut Astro Toilet)”
- **Autor:** Boom163Source
- **Fonte:** [Sketchfab — Soldado Body_](https://sketchfab.com/3d-models/soldado-body--juggernaut-astro-toilet-580988a7df5c4e679938dc9829fc2a2f)
- **Licença:** [Creative Commons Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)
- **Arquivo incluído:** `soldado.glb`
- **Adaptação:** versão WebP/Meshopt otimizada para web e celulares; animações de caminhada, agachamento e pulo são procedurais porque o rig ValveBiped do modelo não é compatível com o rig Mixamo do arquivo `Strafing.fbx`.

Este protótipo não é endossado pelo autor do modelo.

## Animações dos personagens (bots e jogadores vistos de fora)

- **Pacote:** Universal Animation Library (versão Standard gratuita), por **Quaternius**
- **Fonte:** [quaternius.com](https://quaternius.com/packs/universalanimationlibrary.html) · cópia glTF em [J-Ponzo/gltf-universal-animation-library](https://github.com/J-Ponzo/gltf-universal-animation-library)
- **Licença:** [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (domínio público)
- **Arquivo:** `soldado_animado.glb` = `soldado.glb` + 21 animações passadas para o esqueleto do soldado no Blender (`scripts/animacoes/`).

## Animações de fuzil e zumbi do soldado

- **Fonte:** [Mixamo](https://www.mixamo.com) (Adobe), baixadas pela conta do dono do projeto, sem malha (só esqueleto), 30 fps
- **Licença:** uso livre de royalties em jogos, inclusive comerciais; os arquivos de animação não podem ser redistribuídos soltos ([FAQ Adobe](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html)). Por isso os FBX originais não ficam no repositório: só o resultado embutido no modelo.
- **Arquivo:** `soldado_animado.glb` recebeu mais 20 animações passadas para o esqueleto do soldado (`scripts/animacoes/retarget_mixamo_para_soldado.py`): `fuzil_parado`, `fuzil_mirando`, `fuzil_andar`, `fuzil_andar_mira`, `fuzil_correr`, `fuzil_agachado_andar`, `fuzil_agachado_parado`, `fuzil_atirar`, `fuzil_recarregar`, `fuzil_morte`, `fuzil_morte_correndo`, `fuzil_impacto`, `zumbi_parado`, `zumbi_andar`, `zumbi_correr`, `zumbi_ataque`, `zumbi_morder`, `zumbi_grito`, `zumbi_morte`, `zumbi_morte_frente`.

## Texturas das construções novas (`assets/construcoes/texturas/`)

- **Fonte:** [Poly Haven](https://polyhaven.com), licença **CC0** (domínio público, uso livre inclusive comercial, sem atribuição obrigatória).
- **Arquivos:** reduzidos para 1024 px (cor `_diff`, normal OpenGL `_nor`, oclusão/rugosidade/metal `_arm`).
- reboco: [painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall) · reboco_gasto: [worn_plaster_wall](https://polyhaven.com/a/worn_plaster_wall) · tijolo: [large_red_bricks](https://polyhaven.com/a/large_red_bricks) · concreto: [concrete_wall_008](https://polyhaven.com/a/concrete_wall_008) · madeira: [wood_shutter](https://polyhaven.com/a/wood_shutter) · madeira_pintada: [wood_peeling_paint_weathered](https://polyhaven.com/a/wood_peeling_paint_weathered) · piso: [old_wood_floor](https://polyhaven.com/a/old_wood_floor) · azulejo: [dirty_tiles](https://polyhaven.com/a/dirty_tiles) · interno: [decrepit_wallpaper](https://polyhaven.com/a/decrepit_wallpaper) · metal: [rusty_corrugated_iron](https://polyhaven.com/a/rusty_corrugated_iron) · telha: [clay_roof_tiles_02](https://polyhaven.com/a/clay_roof_tiles_02) · calcada: [concrete_pavement](https://polyhaven.com/a/concrete_pavement)
- Os modelos (`assets/construcoes/modelos/`) são do projeto, gerados pelos scripts de `scripts/construcoes/`.
