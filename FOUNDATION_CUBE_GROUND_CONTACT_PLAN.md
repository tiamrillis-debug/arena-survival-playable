# Plano da fundação cúbica com contato obrigatório com o terreno

## Decisões de produto

A peça exibida na categoria de fundação será chamada **FUNDAÇÃO**. O editor não apresentará uma peça separada chamada piso nesta etapa. O identificador interno `floor` será mantido apenas para preservar saves V3 e conexões já existentes.

A fundação será um cubo modular de `4 m × 4 m × 4 m`. Ela terá volume vertical visível e collider físico. A antiga placa de `0,22 m` deixa de ser usada no preview e na peça confirmada.

A barra textual central do preview será removida. A mira central continuará existindo como referência do ponto de construção, sem uma faixa sobreposta no meio da tela.

## Regra de altura

A cota escolhida pelo jogador representa a base da fundação em relação ao solo local:

```text
bottomY = terrainY + level * 2,8 m + elevation
topY = bottomY + 4,0 m
```

A base agora se desloca com o ajuste. Isso produz os estados principais:

| Ajuste | Topo | Base | Resultado |
|---:|---:|---:|---|
| `-3,75 m` | `solo + 0,25 m` | `solo - 3,75 m` | A maior parte do corpo fica enterrada e a borda superior permanece exposta |
| `0,00 m` | `solo + 4,00 m` | `solo` | Cubo alto com a base apoiada no solo |
| `+0,25 m` ou mais | `acima do solo` | `acima do solo` | Base desprendida; preview permitido, confirmação bloqueada |

A câmera pode ser levantada durante o preview. O cubo não deve ser achatado nem preso visualmente a uma placa. Os controles de elevação movem a base inteira. A peça acima do solo continua visível como preview inválido quando não houver contato.


## Ajuste vertical pela mira

O raycast do preview usa a direção completa da câmera. A componente horizontal define `x/z` e a componente vertical define um deslocamento de altura em passos de `0,25 m`. Olhar para cima eleva a fundação. Olhar para baixo reduz a altura até o limite mínimo de `-3,75 m`, mantendo a borda superior exposta.

A altura visual é calculada por `aimElevation = clamp(buildElevation + (sin(player.pitch) - sin(0.04)) * 6, -3.75, 4)`. A inclinação inicial do modo construção (`0,04`) é a referência neutra, portanto o preview começa em `0,00 m`; a partir daí, olhar para cima eleva e olhar para baixo enterra a fundação. `player.pitch` é a fonte de verdade da inclinação atual da câmera. A matriz mundial da câmera é atualizada antes do raycast. O valor é aplicado somente ao preview até a confirmação. O botão de soltar usa a posição recalculada no instante do drop.

A implementação anterior intersectava apenas um plano horizontal e dependia de uma matriz de câmera que podia estar desatualizada no frame do cálculo. Por isso, a inclinação da mira era descartada e a fundação permanecia presa na mesma altura.

## Regra de confirmação

O jogador pode visualizar a fundação em qualquer altura dentro da faixa técnica. A função de drop só confirma quando alguma parte do volume intersecta a faixa de terreno do ponto de colocação.

A regra é:

```text
bottomY <= terrainY + 0,08 m
&& topY >= terrainY - 1,05 m
```

O limite inferior de `1,05 m` representa a camada de solo considerada para uma fundação enterrada. A cota controlada pela mira nunca fica abaixo de `-3,75 m`; saves antigos com cotas menores que esse limite são normalizados para `-3,75 m`. A tolerância superior de `0,08 m` permite contato estável sem exigir igualdade perfeita de ponto flutuante.

Com a altura de `4,00 m`, qualquer ajuste positivo desprende a base do solo e permanece bloqueado para confirmação; os ajustes de `-3,75 m` a `0,00 m` mantêm contato físico com a faixa de terreno. Valores positivos continuam disponíveis para inspeção visual.

A regra não será substituída por uma distância aproximada ao piso mais próximo. O contato é calculado usando a posição real, a espessura da fundação e a altura do terreno local.

## Estados do preview

- `PREVIEW`: cubo semitransparente seguindo a mira.
- `VÁLIDO`: cubo verde; possui contato com o terreno e não colide com outra construção.
- `SEM CONTATO`: cubo vermelho; está totalmente acima ou abaixo da faixa válida do terreno.
- `COLISÃO`: cubo vermelho; intersecta outro volume confirmado.
- `CONFIRMADO`: mesh, collider, save e histórico atualizados.
- `CANCELADO`: preview removido sem alterar o mundo.

O status deve continuar mostrando solo local, ajuste e topo. A mensagem central de faixa não será usada. O motivo da invalidez deve aparecer no status do painel e na mensagem de ação, sem criar outro painel sobre a mira.

## Fluxo de construção

1. O jogador abre `CONSTRUIR`.
2. Seleciona `FUNDAÇÃO`.
3. O cubo aparece no centro da mira.
4. O jogador gira a câmera para escolher a posição horizontal.
5. O jogador usa os controles de altura para subir ou descer o cubo.
6. O jogador pode olhar para cima e inspecionar a parte exposta do volume.
7. O preview fica verde somente quando toca a faixa de solo e passa nas colisões.
8. **SOLTAR** ou **CONFIRMAR** executa uma validação final.
9. Uma fundação sem contato é recusada e não entra no save.
10. **CANCELAR** restaura o estado anterior.

## Estrutura técnica integrada

O sistema mantém o mesmo catálogo, editor, save, histórico, snap e validação existentes.

- `pieceId: "floor"` continua válido para migração e compatibilidade.
- `label: "FUNDAÇÃO"` é o texto exibido ao jogador.
- `height: 4` representa o volume físico.
- `solid: true` permite collider 3D da fundação.
- `buildFoundationBaseY` calcula a base da fundação.
- `buildWorldY` usa a base como origem do volume.
- `buildFoundationTopY` calcula a superfície de suporte.
- `foundationTouchesTerrain` valida a interseção com o solo.

Paredes, pilares, escadas e elementos superiores continuam usando a superfície superior da fundação. O nível estrutural permanece separado da cota relativa ao terreno.

## Colisões

O collider da fundação usa a mesma largura e profundidade do módulo e altura `4,00 m`. Seu `y` é `bottomY`. A validação compara X, Y e Z.

Uma fundação no preview pode ficar acima de uma construção sem ser colocada. Uma fundação confirmada não pode ocupar a mesma faixa vertical de outra peça. O collider é reconstruído no carregamento, na confirmação, no undo, no redo e na edição.

## Interface

A categoria e a peça exibidas devem usar `FUNDAÇÃO`. Os controles devem usar:

- `FUNDAÇÃO +0,25`;
- `FUNDAÇÃO −0,25`;
- `NIVELAR FUNDAÇÃO`;
- `CONFIRMAR`;
- `CANCELAR`.

A antiga faixa `PREVIEW DE CONSTRUÇÃO` fica desativada. A mira compacta no centro não deve bloquear a visão do cubo.

## Testes de aceite

### Visual

- A peça selecionada aparece como cubo vertical de `4 × 4 × 4 m`; em `-3,75 m`, a malha continua inteira e o terreno oculta 3,75 m do corpo, mantendo 0,25 m da borda superior visível.
- A barra central de texto não aparece.
- A parte acima do solo fica visível quando a cota é positiva.
- A parte enterrada continua existindo no volume e no collider.
- Levantar a câmera permite enxergar a face superior e as laterais do cubo.

### Cota e contato

- `-3,75 m` pode ser confirmado com a maior parte do corpo enterrada e a borda superior exposta.
- `0,00 m` pode ser confirmado com o topo no solo.
- `0,00 m` pode ser confirmado com a base no solo.
- `+0,25 m` ou mais pode ser visualizado pela mira, mas não pode ser confirmado enquanto a base estiver desprendida.
- Um cubo totalmente acima do solo fica vermelho e não altera o save.
- Um cubo totalmente fora da faixa de solo fica vermelho e não cria collider.

### Regressão

- O celular continua usando a mira central para o preview.
- Arrastar o lado direito continua girando a câmera.
- O botão **SOLTAR** continua sendo o gatilho de colocação.
- Paredes e pilares ainda se apoiam no topo real da fundação.
- Undo, redo, save, import e export preservam o `pieceId` interno e a cota.
- Os validadores existentes continuam verdes.
- O fluxo é repetido em aparelho Android real na orientação horizontal.

## Critério de conclusão

A alteração será considerada concluída quando a interface mostrar apenas **FUNDAÇÃO**, a barra central desaparecer, o cubo puder ser inspecionado acima e abaixo do solo e somente uma fundação com interseção física com a faixa de terreno puder ser confirmada.
