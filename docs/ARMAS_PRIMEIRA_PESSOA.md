# Armas em primeira pessoa (mãos humanas em todas as armas)

Código: `prototype/weapons/fp-arsenal.js`. Ajustes: `prototype/assets/viewmodel/armas.json`.

- Os braços são os do Blender (`maos_fp.glb`, com esqueleto, poses `Grip_R` e `Grip_L`).
  Eles seguram **todas** as armas do inventário. As mãos simples (cápsulas) só voltam
  com `?viewmodel=simples` ou se o arsenal não carregar.
- Mãos e arma são desenhadas numa cena própria por cima do mundo (FOV 58°): a arma não
  entra nas paredes.
- Cada arma é levada ao "quadro da carabina": metros, +Y para cima, cano para −Z e origem
  no topo do punho, onde a mão direita fecha. A mão direita fica parada; a esquerda vai
  até o guarda-mão de cada arma.
- A carabina feita no Blender (`carabina_fp.glb`) já vem nesse quadro (`"native": true`).

## Campos de cada arma (`weapons.<id>`)

Os números de posição estão no **quadro F**: a arma já girada e no tamanho real, com o
centro em x = 0, o topo em y = 0 e a ponta do cano em z = 0 (z cresce para a coronha).

| Campo | Uso |
|---|---|
| `modelId` / `file` | Modelo da biblioteca (`assets/models/catalog.json`) ou arquivo próprio. |
| `rotation` | Graus (x, y, z) para o cano apontar para −Z. |
| `length` | Comprimento real da arma, em metros. |
| `hideIndex`, `hide`, `keep` | Malhas a esconder (braços e peças soltas que vieram no modelo). |
| `dropBones` | Ossos cujos triângulos saem (ex.: carregador reserva preso a um osso). |
| `grip` | Topo do punho (onde a mão direita fecha). |
| `leftHand` | Centro do guarda-mão (onde a mão esquerda segura). |
| `rear`, `front` | z da alça e da massa. A altura vem da própria malha, e a mira gira a arma o pouco que falta para a reta alça–massa ficar no centro da tela. |
| `sight` | Ponto de mira explícito (luneta ou red dot). |
| `scope` | Aumento da luneta (ex.: 4). A arma ganha uma luneta 3D própria (ver abaixo). |
| `scopeMount` | `{y, z}` do eixo e da ocular da luneta, no quadro F. Sem isto: ocular 2 cm à frente do punho e eixo logo acima da culatra. |
| `scopeModel` | Medidas da luneta (`length`, `tube`, `ocular`, `objective`, `lens`, `ringHeight`, `eyeRelief`), ou `false` para não pôr luneta. |
| `hip`, `eyeRelief` | Posição na cintura e distância do olho até a alça na mira. |

Para conferir uma arma, use a página de inspeção descrita no PR (vistas de cima, de lado e
a mira) ou entre no estande de treino e troque de arma pela tecla I.

## Luneta 3D

Não existe mais a tela preta com o retículo. Na mira, o olho fica a uns 8 cm da ocular
de uma luneta 3D própria (`buildScope` em `weapons/fp-arsenal.js`): o corpo da luneta, a
arma e o braço continuam visíveis em volta, e só a lente mostra o mundo aumentado.

- A lente recebe o mundo renderizado de novo por uma câmera estreita (`renderScope`, chamada
  antes de `graphics.render()`), só enquanto a luneta está no olho. A imagem na lente fica
  `scope` vezes maior que o mundo em volta. Resolução da imagem por qualidade: 320 / 448 / 640 / 768 px.
- O retículo é desenhado na própria lente (cruz fina, barras grossas e marcas de queda).
  À noite acende um ponto vermelho fraco no centro.
- Olho fora do eixo (entrando na mira, balanço, recuo) escurece a borda: sombra da ocular.
- O mundo em volta aproxima pouco (FOV 54°); a roda do mouse não muda o FOV com luneta.
- AWM e ferrolho têm `scopeMount`/`scopeModel` para a luneta própria cobrir a do modelo.
