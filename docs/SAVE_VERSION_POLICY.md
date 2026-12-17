# Política de versão de save e dados de construção

## Save local

O save atual usa `version: 1` e as chaves `arena-survival.local-save.v1` e `arena-survival.local-save.v1.backup`. A leitura deve sempre passar por `normalizeState`; nenhum fluxo de gameplay deve consumir JSON bruto do storage.

A compatibilidade legada de `player.inventory.ammoReserve` permanece somente durante a migração. A fonte canônica é `player.inventory.weaponAmmo`, indexada por arma. Ao salvar, `ammoReserve` é apenas o reflexo da arma equipada.

Uma mudança incompatível deve:

1. incrementar `SAVE_VERSION`;
2. definir uma migração determinística da versão anterior;
3. preservar o backup da versão anterior até a nova gravação ser validada;
4. adicionar casos ao `scripts/test-local-save.mjs`;
5. manter o fallback para estado novo quando save e backup forem inválidos.

## Dados de construção

Peças estruturais devem manter um identificador de esquema separado do save do jogador. Alterações incompatíveis em dimensões, conexões, níveis ou colliders devem incrementar esse esquema e passar pela validação de `prototype/physics/structure.js` antes de serem aceitas no carregamento.

## Gate obrigatório

O comando `npm test` executa validações estáticas e testes executáveis. Uma falha em `scripts/test-local-save.mjs` ou no domínio físico deve resultar em falha do gate; não é permitido reportar `PASS` parcial.
