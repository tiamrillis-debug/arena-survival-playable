## 1.1.0 — 14/12/2026

### Passe visual do mapa e ADS do Mosin

- O terreno deixou de depender de uma cor plana: agora usa textura procedural de grama com variação de cor por altitude e zonas de mata.
- Rio, margens, estradas e caminhos receberam materiais separados, bordas de terra e variação de escala para leitura de superfície.
- A ilha ganhou mais camadas de vegetação instanciada, arbustos/tufts, copas com variação de verde, janelas, portas e detalhes nos POIs.
- A grade de depuração foi removida da cena jogável para não poluir a apresentação do mapa.
- O botão de mirar agora abre uma luneta visual do Mosin com vinheta, retículo, escala e zoom de 4x; o FOV passa de 76° para aproximadamente 28° durante o ADS.

### Evidência e limite

`node --check`, `git diff --check`, sincronização entre os dois repositórios e respostas HTTP dos assets foram validados. O preview local foi aberto no navegador; a validação visual interativa ficou limitada pela disponibilidade de WebGL/SwiftShader do ambiente de teste, então ainda é recomendável conferir a publicação no navegador com GPU habilitada.

# Registro do blockout da Ilha de Várzea

## 1.0.0 — 14/12/2026

A build acrescenta o modo **Mapa** e mantém o modo **Treinamento** existente. A tela inicial oferece um botão para cada modo.

### Conteúdo implementado

- Terreno procedural de 10 × 10 km, grade de 10 × 10 setores, costa, faixa de rio, vegetação, estradas e estruturas de referência para 12 POIs.
- Minimapa com a posição do jogador, setores, POIs e conexões de estrada.
- Seis soldados hostis na área inicial do Mapa. Eles patrulham localmente, miram no jogador e disparam com dano.
- Ao morrer, um soldado deixa um Mosin e uma caixa de munição. O jogador recolhe os itens ao se aproximar.
- O Treinamento conserva a câmera em primeira pessoa, a divisória e quatro bots móveis que não atiram.
- Resolução, distância de visão, materiais e densidade de árvores reduzidos no modo Mapa. A cena não é renderizada atrás do menu.

### Dados de protótipo

Os arquivos em `prototype/data/island_of_varzea/` registram os POIs, setores, ligações de estrada e parâmetros de spawn e loot. Os centros dos POIs são aproximados. A forma do terreno, a rota do rio e a rede viária são inferidas para este blockout. A especificação recebida não inclui heightmap nem traçado final de vias.

Os valores de inimigos por POI e loot são parâmetros de ajuste, não uma distribuição já implementada no mundo. A versão atual coloca seis soldados no encontro inicial. Ela ainda não possui streaming de setores, LOD, inventário completo nem spawns distribuídos pelos POIs.

### Testes executados

No Chromium headless com SwiftShader, em viewport de 640 × 360, o Treinamento manteve a integridade do jogador em 100% após três segundos. No Mapa, os seis soldados causaram dano e reduziram a integridade de 100% para 86% em sete segundos.

Em uma prova controlada de combate, três disparos eliminaram um soldado e criaram dois itens de loot. A aproximação recolheu ambos e elevou a reserva de munição de 20 para 34. O console não registrou erros. `node --check`, a validação dos sete JSONs e `git diff --check` passaram.

Essa execução usou renderização por software. Ela valida os fluxos de jogo descritos, mas não mede desempenho em aparelhos Android físicos nem valida controles touch em hardware.
