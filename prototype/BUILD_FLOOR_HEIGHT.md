# Piso ajustável em altura

Implementação da solicitação GitHub #12 no editor modular existente.

## Contrato

O piso usa `elevation` como deslocamento vertical relativo à superfície calculada pelo terreno no ponto de colocação. O valor é persistido no mesmo objeto de edição V3 usado pelo editor; saves anteriores continuam válidos porque a migração assume `0` quando o campo não existe.

- Passo: `0,25 m`.
- Limite manual: `-1,50 m` a `+4,00 m`.
- `0,00 m`: nivelado pela superfície do terreno.
- Valores negativos permitem enterramento parcial sem reposicionamento automático.
- O preview e a peça confirmada usam a mesma cota e o mesmo transform vertical.
- Paredes e outras peças estruturais conectadas a um piso próximo herdam a cota do piso para manter a conexão visual.
- A altura participa de mover, autosave, import/export e undo/redo por permanecer no próprio `edit`.

## Controles

No modo Construção, selecione `PISO` e use `PISO +0,25` ou `PISO −0,25`. `NIVELAR TERRENO` retorna a cota para `0,00 m`. No teclado, `]` eleva e `[` rebaixa. O status exibe `COTA: ±x,xx m` durante o preview. `Enter` ou `CONFIRMAR` mantém a mesma cota na peça final.

Os controles de nível (`NÍVEL +`/`NÍVEL −`) continuam separados: eles alteram o andar estrutural, enquanto a cota altera a posição vertical fina do piso em relação ao terreno.

## Auditoria e validação executada

- Mesh: o grupo da peça recebe `terrainHeight + level * 2.8 + elevation`.
- Raycast/grade: o posicionamento horizontal existente foi preservado; somente a cota foi adicionada ao resultado do placement.
- Terreno: a validação não reposiciona o piso e permite valores negativos dentro do limite; posições abaixo do limite seguro do mapa continuam bloqueadas.
- Persistência: `normalizeBuildEdit`, `saveBuildEdits`, import/export e histórico usam o mesmo campo `elevation`.
- Sintaxe: `node --check /tmp/arena-script.js` passou.
- Integridade: `git diff --check` passou.

## Limitação conhecida

A validação completa de touch em aparelho Android e a caminhada física sobre todos os casos de terreno inclinado exigem execução no dispositivo; não são declaradas como concluídas apenas por compilação.
