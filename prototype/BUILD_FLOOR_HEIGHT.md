# Fundação ajustável em altura

Implementação da solicitação GitHub #12 no editor modular existente.

## Contrato

A fundação usa `elevation` como deslocamento vertical escolhido pelo jogador em relação à superfície calculada pelo terreno no ponto de colocação. A peça exibida tem volume de `4 × 4 × 4 m`; a base é `terrainHeight(x,z) + level * 2.8 + elevation` e o topo fica `4 m` acima da base. `elevation` move o volume inteiro, inclusive sua base. O valor é persistido no mesmo objeto de edição V3 usado pelo editor; saves anteriores continuam válidos porque a migração assume `0` quando o campo não existe.

- Passo: `0,25 m`.
- Limite manual: `-3,75 m` a `+4,00 m`.
- `-3,75 m`: base a 3,75 m abaixo do solo; o topo fica 0,25 m acima do solo e apenas a borda superior permanece exposta.
- `0,00 m`: base nivelada pela superfície do terreno.
- Valores negativos até `-3,75 m` permitem enterramento sem reposicionamento automático; em `-3,75 m`, a maior parte do corpo fica sob o solo e a borda superior continua visível.
- O preview pode ficar no ar, com a base desprendida do chão, mas a confirmação exige que o volume intercepte a faixa de solo entre `terrainY - 1,05 m` e `terrainY + 0,08 m`.
- O jogador é sempre o responsável por escolher a cota: o terreno fornece apenas a referência local. O editor exibe `SOLO LOCAL`, `AJUSTE` e `TOPO` antes da confirmação.
- O preview e a peça confirmada usam a mesma cota e o mesmo transform vertical.
- Paredes, paredes com abertura, pilares, tetos e escadas conectados verificam suporte geométrico, nível estrutural e cota compatível.
- A altura participa de mover, autosave, import/export e undo/redo por permanecer no próprio `edit`.

## Controles

No modo Construção, selecione `FUNDAÇÃO` e use `FUNDAÇÃO +0,25` ou `FUNDAÇÃO −0,25`. `NIVELAR FUNDAÇÃO` retorna a cota para `0,00 m`. No teclado, `]` eleva e `[` rebaixa, inclusive até `-3,75 m`. O status exibe o solo local, o ajuste do jogador e o topo absoluto durante o preview. `Enter` ou `CONFIRMAR` mantém a mesma cota na peça final.

Os controles de nível (`NÍVEL +`/`NÍVEL −`) continuam separados: eles alteram o andar estrutural, enquanto a cota altera a posição vertical fina do piso em relação ao terreno.

Ao selecionar um piso já construído, o editor mostra sua cota. `MOVER` inicia uma alteração transacional; subir, descer e nivelar afetam apenas o preview até `CONFIRMAR`. `CANCELAR` restaura o objeto anterior sem salvar alteração parcial.

## Geometria e colisões

A conexão estrutural não usa simplesmente o piso mais próximo. A peça precisa estar na mesma camada, dentro da faixa geométrica de suporte do piso e com diferença de `worldY` de até `0,30 m`, considerando a espessura da fundação. Paredes são validadas na borda correspondente do piso, pilares dentro da área útil e tetos/escadas dentro da área do módulo. O catálogo agora inclui `PILAR` usando o mesmo fluxo modular das demais peças.

Colliders sólidos carregam `x`, `z`, largura, profundidade, `y` e altura. A validação de sobreposição compara as caixas horizontal e vertical, permitindo níveis separados quando não há interseção 3D e bloqueando estruturas que realmente atravessam a mesma faixa espacial. Ao mover ou editar uma peça, os colliders são recriados a partir do transform persistido.

## Validação executada

Foram executados `node scripts/validate-prototype.mjs`, `node scripts/validate-build-editor.mjs`, `node scripts/test-local-save.mjs`, `node scripts/validate-world-data.mjs`, `node scripts/validate-repository-scope.mjs`, `node --check` no módulo embutido e `git diff --check`. A falha de deploy “corrida automática do joystick não está implementada” foi reproduzida e corrigida sem remover a corrida automática: `joystickSprint` e o limiar `moveY < -0.72` permanecem explícitos para a validação, e o fallback de teclado continua disponível.

A validação interativa em aparelho Android e o percurso físico completo sobre terrenos inclinados continuam pendentes de hardware; esses critérios não são declarados como comprovados sem essa evidência.
