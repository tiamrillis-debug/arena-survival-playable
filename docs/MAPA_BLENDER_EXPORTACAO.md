# Mapa do Blender → jogo (blocos .glb)

O jogo procura `prototype/assets/map/manifest.json` ao abrir o modo mapa.
Se o arquivo existir, o mapa do Blender substitui o mapa procedural. Se não
existir, o jogo usa o mapa procedural de sempre. Para forçar o procedural mesmo
com o manifesto presente, abra o jogo com `?mapa=procedural`.

Código: `prototype/world/map-chunks.js`. Teste: `scripts/test-blender-assets.mjs`.

## Unidades e eixos

- O Blender trabalha em metros. A origem do Blender é a origem do mundo do jogo.
- No Blender, **+X é leste**, **+Y é norte** e **+Z é para cima**.
- O exportador glTF converte para +Y para cima, e o norte vira −Z. É a mesma
  convenção do jogo: x é leste e z é sul.
- Na prática, um ponto em Blender (X, Y, Z) fica no jogo em x = X, altura = Z
  e z = −Y.
- O mapa inteiro tem 10 × 10 km, de −5000 a +5000 m nos dois eixos. Comece por
  uma região (a cidade e o entorno).

## Blocos

- Divida o mapa em blocos de **250 × 250 m**. Cada bloco vira um `.glb` com
  geometria em **coordenadas do mundo**: não mova a origem do bloco para o
  centro dele.
- Nome sugerido: `chunks/c_<i>_<j>.glb`, com i = floor(x / 250) e
  j = floor(z / 250), ambos em coordenadas do jogo (z = −Y do Blender).
- Uma versão leve opcional, para longe, vai em `chunks/c_<i>_<j>_lod1.glb`.
  Ela pode ter menos detalhe, sem colisões e sem objetos pequenos.

### Nomes dos objetos dentro do bloco

| Prefixo do nome | Para que serve |
|---|---|
| `GROUND_` (ou `TERRAIN_`, `TERRENO_`, `CHAO_`) | Malha do chão. O jogo tira dela a altura do terreno, numa grade de 1 m. Tudo o que pisa (chão, estrada, calçada) deve estar numa malha com esse prefixo. |
| `COL_` (ou `COLISAO_`) | Caixa de colisão. Vira uma caixa alinhada aos eixos e não é desenhada. Use cubos simples, sem rotação, cobrindo paredes e objetos sólidos. |
| qualquer outro | Só visual. Projeta sombra, a não ser que tenha a propriedade `arena_cast_shadow = false`. |

As propriedades personalizadas do Blender viram `extras` no glTF. O jogo também
aceita estas propriedades no lugar dos prefixos de nome:

- `arena_ground = true`
- `arena_collider = true`
- `arena_cast_shadow = false`

### Opções de exportação (Arquivo > Exportar > glTF 2.0)

- Formato: **glTF Binário (.glb)**.
- Incluir: Objetos selecionados (apenas os do bloco), Propriedades personalizadas ligado.
- Transformar: **+Y para cima** ligado.
- Malha: Aplicar modificadores ligado.
- Materiais: Exportar. Texturas em JPEG para albedo e PNG para normal, no
  máximo 1024 px por textura de bloco.
- Compressão: deixe **desligada** por enquanto. O jogo lê meshopt, mas não
  lê Draco.

## manifest.json

```json
{
  "version": 1,
  "name": "Cidade de teste",
  "chunkSize": 250,
  "defaultHeight": 0,
  "spawn": {"x": -300, "z": -840, "yaw": 0},
  "streaming": {"load": 450, "lod1": 900, "unload": 1200},
  "minimap": "minimap.jpg",
  "chunks": [
    {"id": "c_-2_-4", "bounds": [-500, -1000, -250, -750], "file": "chunks/c_-2_-4.glb", "lod1": "chunks/c_-2_-4_lod1.glb"}
  ]
}
```

- `bounds` é `[xMin, zMin, xMax, zMax]` em coordenadas do jogo, em metros. Se
  faltar, o jogo usa `x`/`z` do bloco vezes `chunkSize`.
- `spawn`: onde o jogador nasce. `yaw` está em radianos, e 0 olha para o norte.
- `streaming`, em metros a partir do jogador:
  - Até `load`, o bloco aparece completo e com colisão.
  - Até `lod1`, aparece a versão leve.
  - Além de `unload`, o bloco é descartado.
  - No máximo 2 blocos carregam ao mesmo tempo.
- `minimap`: imagem quadrada vista de cima, com o norte para cima, cobrindo o
  mapa inteiro. É opcional.
- Fora de qualquer bloco carregado, a altura do chão é `defaultHeight`.

A altura e as colisões vêm sempre da versão completa do bloco. Por isso, o
jogador só pisa em blocos que estão dentro do raio `load`.

## Onde colocar os arquivos

```
prototype/assets/map/manifest.json
prototype/assets/map/minimap.jpg
prototype/assets/map/chunks/c_<i>_<j>.glb
prototype/assets/map/chunks/c_<i>_<j>_lod1.glb
```

Os arquivos vão no repositório `arena-survival-playable`, numa branch própria.
Antes de publicar, rode:
`node scripts/validate-prototype.mjs` e
`node scripts/test-blender-assets.mjs http://localhost:8765/index.html`.

## Orçamento por bloco (celular)

| Item | Alvo |
|---|---|
| Triângulos (LOD0) | até 60 mil |
| Triângulos (LOD1) | até 8 mil |
| Materiais | até 8 |
| Tamanho do `.glb` | até 4 MB |
