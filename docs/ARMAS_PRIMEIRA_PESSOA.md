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
| `scopeMount` | `{x, y, z}` do eixo e da ocular da luneta, no quadro F. Sem isto: ocular 2 cm à frente do punho e eixo logo acima da culatra. |
| `reticle` | Retículo da luneta fixa: `duplex`, `german1`, `mildot`, `chevron`, `crossdot`. |
| `rail` | Miras acopláveis: `false` (não aceita), `"pistol"` (só 1×) ou `{y, z}` (onde a mira assenta). Sem isto: aceita todas, assentada no topo da arma. |
| `scopeModel` | Medidas da luneta (`length`, `tube`, `ocular`, `objective`, `lens`, `ringHeight`, `eyeRelief`). `body: false` = só a lente, na ponta da luneta que já vem no modelo (Mosin). |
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
- Mosin, AWM e ferrolho usam a luneta do próprio modelo: `scopeModel.body: false` põe só a lente na ocular dela (`scopeMount` x/y/z medidos da malha). A SVD vem sem luneta montada (a do arquivo é um objeto solto), então usa a luneta 3D própria.

## Miras acopláveis

Catálogo em `optics` no `armas.json` (modelos e retículos próprios, feitos no código):

| id | mira | retículo |
|---|---|---|
| `holo` | Holográfica 1× (caixa com janela) | anel com ponto |
| `reddot` | Red dot 1× (tubo curto) | ponto |
| `x2` | Mira 2× (prisma compacto) | divisa acesa |
| `x3` | Mira 3× (prisma) | divisa acesa |
| `x4` | Luneta 4× | cruz com ponto aceso |
| `x6` | Luneta 6× | mil-dot |
| `x8` | Luneta 8× | mil-dot |

No jogo: abra o arsenal (tecla I) e escolha em "MIRA DA ARMA NA MÃO". A escolha fica guardada
por arma no navegador (`arena.miras`). Armas com luneta fixa (Mosin, AWM, SVD, ferrolho) não trocam.
Miras 1× não aproximam; o retículo fica no vidro. Miras 2× a 8× usam o sistema da luneta 3D.

## Braços e pegada por arma (18/12/2026)

- **Braço:** a manga do antebraço é mais grossa e afina no punho (`arm.wrist` 1,2× no punho, `arm.elbow` 1,6× no cotovelo, `arm.fore` comprimento). `arm.giroL` / `arm.giroR` (graus `[x, y, z]`) giram cada braço em volta do ponto onde a mão segura (guarda-mão ou punho), para o antebraço sair na diagonal em vez de reto junto da arma. Cada arma pode trocar em `pegada.giroL` / `pegada.giroR` (as pistolas usam `giroL: [0, 0, 0]`).
- **Dedos:** `pegada.L` / `pegada.R` = graus a mais em cada junta `[polegar, indicador, médio, anelar, mínimo]` sobre a pose do clipe (negativo abre). Os valores de todas as armas foram medidos com `arsenal.fitGrip()` (fecha cada dedo até encostar na arma); dá para rodar de novo em `prototype/acoes.html` pelo console e ajustar à mão.
- **Ferrolho da Mosin:** `parts.bolt.knob: "auto"` acha a bolinha da manivela (ponto mais longe do eixo de giro) e a trilha `armR.knob` (0 a 1) nas ações `mosin_ferrolho`, `mosin_abrir` e `mosin_fechar` leva a mão direita até ela; a mão acompanha a peça (gira e corre junto) e fecha em pinça (`pincaR`). `knobHand` corrige a posição da mão na bolinha.

## Empurrar porta com a mão esquerda (18/12/2026)

- Ação `porta_empurrar` em `assets/viewmodel/acoes.json`: a arma desce para a direita, a mão esquerda
  sai da arma (`armL.r` [0,90,60] + `cam.armL.to`), abre a palma (`maoL.aberta`, dedos em `palmaL`,
  padrão [-20,-40,-40,-40,-40]) e empurra. Em pistolas `armL.show` mostra o braço esquerdo.
- No evento `door_push` (0,32 s) a porta começa a girar suave (`updateDoorSwings` em `index.html`:
  abre em 0,55 s, fecha em 0,6 s). O colisor sai no início da abertura e volta no fim do fechamento.
- Sem arma na mão, recarregando ou durante outra ação, a porta só gira, sem o braço.
- Correção: a curvatura dos dedos (`pegada`) agora parte sempre da pose do clipe. Antes ela se somava
  a cada quadro quando o clipe era parado, e os dedos mudavam com o tempo.
