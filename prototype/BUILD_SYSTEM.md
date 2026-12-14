# Sistema modular de construção — ARENA

## Diagnóstico V1

O protótipo anterior misturava catálogo, seleção, posicionamento, renderização, colisores, histórico e persistência no mesmo fluxo de eventos. A migração preserva `arena-survival.map-edits.v1` e `v2`, mas normaliza cada registro para um contrato versionado.

## Limites definidos

- **Catálogo:** `BUILD_CATALOG`, tipos e dimensões das peças.
- **Interface:** menu hierárquico, seleção, ações e feedback.
- **Posicionamento:** grade, rotação, nível, preview e confirmação.
- **Validação:** limites, colisões e suporte.
- **Montagem/renderização:** `renderBuildPiece`, meshes e colliders.
- **Interação:** seleção, edição, portas e controles de entrada.
- **Persistência:** registros `schemaVersion: 3`, migração explícita e autosave.

Uma construção do jogador é sempre um registro individual com `id`, `pieceId`, posição, rotação, nível, propriedades, conexões e proprietário. O mapa nativo não é convertido em construções do jogador. Não existe prefab de casa nem geração automática de cômodos.

## Critérios de aceite

Construir do zero exige confirmar cada peça; peças continuam identificáveis e editáveis; modos Mapa/Treinamento mantêm seus objetos nativos; dados V1/V2 são aceitos sem perda silenciosa.
