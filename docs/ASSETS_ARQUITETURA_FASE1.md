# Assets de arquitetura — Fase 1

## Seleção aprovada

### Quaternius — Farm Buildings Pack

- Fonte oficial: https://quaternius.com/packs/farmbuildings.html
- Licença informada pela página oficial: **CC0**.
- Escopo: 13 modelos de edificações rurais, disponíveis em FBX, OBJ e Blend.
- Uso planejado: casas da vila rural, celeiro, estruturas agrícolas e apoio da fazenda.
- Estado: fonte selecionada; modelos ainda não importados nesta etapa.

### Kenney — City Kit (Industrial)

- Fonte oficial: https://kenney.nl/assets/city-kit-industrial
- Licença informada pela página oficial: **CC0**.
- Escopo: 40 assets industriais, com variações para fábrica, armazém e área de serviço.
- Uso planejado: galpão industrial, docas, pátio técnico, estruturas metálicas e depósitos.
- Estado: fonte selecionada; modelos ainda não importados nesta etapa.

## Regra de integração

Os packs acima são fontes autorizadas para a futura versão detalhada. A importação deverá preservar arquivos de licença, dependências e atribuição. Nenhum asset proprietário de outro jogo será usado.

A implementação atual usa um **kit modular próprio de blockout jogável** (`prototype/region-architecture.js`) para validar escala, entradas externas, cobertura, rotas e colisões antes da importação dos packs. Ele não é declarado como arte final nem substitui a etapa futura de normalização dos modelos CC0.

## Critério para importar os packs

Antes da importação final, cada modelo deverá ser verificado quanto a:

- Escala em metros e origem coerente.
- Materiais e texturas locais.
- Dependências completas.
- Número de materiais e draw calls.
- Colisores simplificados separados da malha visual.
- LOD ou versão de média distância.
- Compatibilidade com Three.js e dispositivos móveis.
- Registro de licença no catálogo do projeto.
