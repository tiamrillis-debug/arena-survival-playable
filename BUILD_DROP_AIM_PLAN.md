# Plano de drop e mira do editor de construção

## Decisão de interação

A peça não será colocada quando o jogador apenas tocar ou arrastar a tela. O toque serve para mirar e movimentar a câmera. A colocação é uma ação separada, executada pelo botão **SOLTAR** no celular, pelo botão **CONFIRMAR** no painel ou pela tecla `Enter` no teclado.

O preview deve seguir o ponto central da mira. O dedo não escolhe diretamente a posição da peça. Isso evita que o jogador perca o controle da câmera enquanto tenta ajustar o local da construção.

## Problema corrigido

O fluxo anterior usava o `pointermove` do canvas para atualizar o raycast de construção. No celular, isso fazia o preview seguir o dedo. O mesmo fluxo retornava antes de entregar o gesto à câmera. O resultado era um preview móvel com a cabeça do personagem parada.

O toque no canvas também podia chamar `placeBuildObject()` diretamente. Isso misturava três ações diferentes: olhar, mover o preview e confirmar a construção.

## Fluxo correto

1. O jogador abre o menu de construção.
2. O jogador escolhe piso, parede, pilar, escada ou outra peça.
3. A peça entra em `PREVIEW` e aparece no ponto central da mira.
4. O jogador arrasta o lado direito da tela para girar a cabeça e a câmera.
5. A cada alteração da câmera, o raycast central recalcula o preview.
6. O jogador ajusta rotação, nível e altura da fundação sem confirmar.
7. O sistema mostra `VÁLIDO` ou o motivo da invalidez.
8. O jogador toca em **SOLTAR**.
9. O sistema executa uma validação final usando a posição atual da mira.
10. Se estiver válido, a peça é gravada em uma única operação de histórico.
11. Se estiver inválida, nenhuma peça é criada e o motivo aparece na mensagem.

## Separação dos controles

| Ação | Celular | Desktop | Efeito |
|---|---|---|---|
| Mirar construção | Centro da tela | Cursor/raycast existente | Move o preview sem salvar |
| Girar câmera | Arrastar lado direito | Mouse/pointer lock | Muda a direção da mira |
| Ajustar altura | `PISO +0,25`, `PISO −0,25` | Botões ou `[` e `]` | Altera apenas o ajuste vertical |
| Nivelar | `NIVELAR TERRENO` | Botão | Define ajuste `0,00 m` |
| Colocar | Botão **SOLTAR** | `CONFIRMAR` ou `Enter` | Confirma a peça |
| Cancelar | `CANCELAR` | `CANCELAR` ou `Escape` | Descarta o preview |

## Regras do preview móvel

Em ponteiro de toque, o raycast usa sempre NDC `(0, 0)`, que representa o centro da câmera. O `pointermove` de toque não altera `buildPointerNdc`.

O arraste no lado direito usa `lookPointer` e atualiza `yaw` e `pitch`. O gesto não pode chamar `placeBuildObject()`.

O botão **SOLTAR** usa `pointerdown`, cancela o comportamento nativo e chama o mesmo `placeBuildObject()` do botão `CONFIRMAR`. Não existe uma rotina paralela de colocação.

A mira de construção permanece visível no centro durante o modo de construção. Ela serve como referência do ponto que será usado no próximo drop.

## Regras do preview desktop

O desktop preserva o posicionamento pelo cursor para não remover o fluxo existente. A confirmação deixa de acontecer por clique acidental no canvas quando uma peça está armada. O jogador usa `CONFIRMAR` ou `Enter`.

A seleção de peça existente continua usando clique quando não há uma peça nova armada. `MOVER` inicia a edição transacional existente.

## Estado da operação

A operação usa os estados já presentes no editor:

- `IDLE`: nenhuma peça armada;
- `PREVIEW`: peça seguindo a mira;
- `VALID`: preview pode ser confirmado;
- `INVALID`: preview mostra o motivo da rejeição;
- `DROPPING`: validação final e gravação;
- `CONFIRMED`: mesh, collider, save e histórico atualizados;
- `CANCELLED`: preview removido e snapshot restaurado.

`SOLTAR` não deve ser habilitado como sucesso visual se `buildPreviewValid` for falso. O botão pode permanecer visível, mas deve informar `POSIÇÃO INVÁLIDA` sem alterar o mundo.

## Validação no instante do drop

O preview é uma indicação contínua. A confirmação deve recalcular a posição uma última vez para cobrir uma rotação de câmera ocorrida no mesmo frame.

A validação final deve verificar:

- distância máxima do jogador;
- grade e snap;
- cota de terreno e `elevation` da fundação;
- suporte geométrico;
- sockets e conexões;
- colisão horizontal e vertical;
- nível estrutural;
- limites do mapa.

Quando a validação falhar, o save, o histórico e os colliders permanecem inalterados.

## Acessibilidade e resposta visual

O botão **SOLTAR** deve ter área mínima de toque de `44 × 44 px`, rótulo textual e contraste alto. O preview deve usar verde para válido e vermelho para inválido. A mensagem deve indicar o motivo sem depender somente de cor.

O status deve continuar exibindo peça, rotação, nível, solo local, ajuste e topo. Durante a colocação, a mensagem deve informar `PEÇA CONSTRUÍDA` ou `POSIÇÃO INVÁLIDA`.

## Testes de aceite

### Celular

- Escolher uma parede e arrastar o dedo no lado direito: a câmera gira e o preview não é confirmado.
- Girar a câmera para esquerda e direita: o preview permanece no centro da mira.
- Inclinar a câmera para cima e para baixo: o raycast central atualiza o local projetado.
- Tocar **SOLTAR** com preview válido: uma única peça é criada.
- Tocar o canvas sem usar **SOLTAR**: nenhuma peça é criada.
- Tocar **SOLTAR** com preview inválido: nenhuma peça é criada e o motivo aparece.
- Tocar **CANCELAR**: preview desaparece e nenhum save é alterado.
- Tocar rapidamente em **SOLTAR** duas vezes: apenas uma operação válida deve ser criada por gesto.
- Girar a câmera durante o preview de um piso: altura, snap e conexões continuam consistentes.

### Desktop

- Cursor reposiciona o preview.
- Clique no canvas durante preview não cria peça.
- `CONFIRMAR` e `Enter` criam a peça uma única vez.
- `Escape` cancela.
- Seleção, mover, duplicar, undo e redo continuam funcionando.

### Regressão

- `node --check` no módulo embutido.
- `validate-prototype.mjs`.
- `validate-build-editor.mjs`.
- `test-local-save.mjs`.
- `validate-world-data.mjs`.
- `validate-repository-scope.mjs`.
- `git diff --check`.
- Teste manual em aparelho Android real com orientação horizontal.

## Rollout

A correção deve ser publicada em um commit separado. O workflow do GitHub Actions precisa terminar verde antes de considerar o comportamento disponível na página pública.

O diagnóstico deve registrar o último estado do preview, a posição calculada pelo raycast central, o ID da peça confirmada e a razão da invalidez. Não deve registrar dados de outro sistema de construção.

A conclusão do trabalho exige evidência de que arrastar a câmera não cria peças e de que somente **SOLTAR**, **CONFIRMAR** ou `Enter` executam o drop.
