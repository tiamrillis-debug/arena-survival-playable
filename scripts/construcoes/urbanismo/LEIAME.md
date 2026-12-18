# Urbanismo da Vila Esperança (fases P1 e P2)

Scripts que redesenham a malha de ruas da Vila Esperança no mesmo mapa (2 × 2 km) e
encaixam as construções do catálogo em lotes. Rodam em Python 3 com numpy (sem Blender).
Os caminhos de trabalho são `/home/user/work` (dados extraídos do mapa) e `/home/user/work/p2`.

Ordem:

1. `../posicionar/mapa_dados.py` → `mapa_dados.npz` (chão, água, árvores, colisões dos blocos).
2. `layout_p1.py` → `layout_p1.json` (eixo da vila, avenidas, ruas, becos, quadras, lotes, marcos);
   `render_p1.py` desenha o SVG/PNG para revisão (P1, aprovado em 18/12/2026).
3. `vias_finais.py` → `vias_p2.json`: malha da vila + estradas de terra roteadas por A* (`rotas.py`,
   evita água e construções) + ferrovia.
4. `plano.py` → `plano_p2.json`: marcos (igreja na praça, prefeitura, escola, delegacia, supermercado,
   bombeiros, conjunto, hospital), lotes por zona (centro, esquina, bairro, sítio, industrial) com
   regra contra repetição, muros/cercas/alambrados, distrito ferroviário e terraplenagem
   (plataformas sob prédios em terreno inclinado).
5. `geo.py` → `vias/<bloco>.glb` e `<bloco>_lod1.glb`: ruas, faixas de pedestre, calçadas (anel por
   quadra), praça com chafariz e bancos, muros, cercas, postes, ferrovia e caixas de colisão `COL_`.
6. `limpeza.py` → `vias/vias.json` (o que sai do mapa antigo por bloco: ruas antigas, postes,
   árvores no caminho, recorte da rodovia sob a avenida, plataformas) e `catalogo_p2.json`
   (casas e galpões antigos da vila com `ocultar: true`, adições `P2_*`).
7. `node comprime.mjs <entrada> <saída>` (gltf-transform + meshoptimizer) e copiar para
   `prototype/assets/map/vias/`; o catálogo vai para `prototype/assets/construcoes/catalogo.json`.

No jogo: `world/vias.js` aplica `vias.json` em cada bloco antes de extrair altura e colisões.
`world/map-chunks.js` mantém em `buildingColliders` só as colisões perto do jogador (quadrados de 32 m).
