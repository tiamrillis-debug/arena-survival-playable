# Arena Survival — demonstração jogável

Protótipo independente de navegador em Three.js. A build mantém o estande de treinamento e inclui um blockout jogável do Arquipélago de Várzea.

## Acessar a build

[Jogar no navegador](https://tiamrillis-debug.github.io/arena-survival-playable/)

A tela inicial oferece **Treinamento** e **Mapa**. O código principal está em [`prototype/index.html`](prototype/index.html); o gerador do cenário está em [`prototype/island-map.js`](prototype/island-map.js). O registro da versão está em [`MAP_CHANGELOG.md`](MAP_CHANGELOG.md). A biblioteca manual de árvores está documentada em [`prototype/BUILD_TREES.md`](prototype/BUILD_TREES.md).

## Modos de jogo

**Treinamento:** preserva a câmera em primeira pessoa, o galpão com divisória, os quatro bots passivos, a arma e os controles já existentes. Os bots caminham, agacham e pulam, mas não atiram no jogador.

**Mapa:** abre uma representação procedural de 10 × 10 km com três ilhas separadas, duas pontes elevadas caminháveis, grade de 10 × 10 setores, rios, relevo, rotas e 18 POIs. Seis soldados hostis começam perto do ponto de entrada e podem causar dano. Os cadáveres permanecem no local para saque pela ação LUTEAR; não há drop automático de bot.

## Controles

- **Computador:** WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar, Q abrir/fechar mira, F lanterna/laser, C agachar e Espaço pular. No editor, V ativa/desativa o voo; durante o voo, Espaço sobe, C desce e Ctrl encerra. No parkour, corra contra obstáculos baixos para fazer vault, pressione Espaço diante de um muro para subir e use C ou Ctrl para soltar uma borda. E recolhe itens próximos.
- **Celular:** abra em orientação horizontal. Use o joystick à esquerda, arraste a área do jogo para olhar e use os botões de ação à direita. No editor, use os controles de voo disponíveis na tela: mantenha PULAR pressionado para subir, AGACHAR para descer e PARAR VOO para encerrar. No parkour, PULAR inicia a subida e AGACHAR solta uma borda.

## Validação desta build

Em Chromium headless com SwiftShader, o menu mostrou os dois modos sem erros JavaScript. No Treinamento, os quatro bots permaneceram passivos e a integridade ficou em 100% após três segundos. No Mapa, os seis soldados causaram dano: a integridade caiu de 100% para 86% em sete segundos.

A rotina de disparo eliminou um soldado após três tiros controlados. O fluxo atual cria um cadáver persistente com inventário para saque pela ação LUTEAR; a validação visual interativa desse painel ainda está pendente. O console não registrou erros. `node --check`, a validação dos sete JSONs e `git diff --check` passaram.

O teste usou viewport de 640 × 360 e renderização por software. A responsividade e o desempenho em aparelhos Android físicos ainda não foram medidos.

## Limites do blockout

O Arquipélago de Várzea está em fase de blockout, não é o mapa final. Os centros dos POIs, relevo, rios, estradas e pontes são propostas procedurais; apenas seis soldados aparecem no encontro inicial, e inimigos/loot não são distribuídos por todos os POIs. Não há streaming de setores nem distribuição global de spawns.

O jogo é uma página web, não um APK nem um projeto Unreal. Three.js 0.160 e os módulos usados ficam em `prototype/vendor/three/` (licença MIT), sem depender de CDN. Os modelos e suas licenças estão descritos em [`prototype/assets/ATTRIBUTION.md`](prototype/assets/ATTRIBUTION.md).


### Passe visual 1.1

O Mapa recebeu grama procedural, margens de rio e estradas texturizadas, vegetação em camadas, POIs com detalhes arquitetônicos e uma luneta ADS 4x do Mosin com retículo visível.

### Passe visual 1.32 — luz, céu e pós-processamento

Céu físico, iluminação ambiente, neblina com perspectiva aérea, sombra que acompanha o jogador e pós-processamento, com presets Baixo, Médio e Alto (botão GRÁFICOS no menu ou tecla G). O código está em [`prototype/render/graphics.js`](prototype/render/graphics.js). Comparação: [`docs/img/etapa1_antes_depois.jpg`](docs/img/etapa1_antes_depois.jpg).

## Regra de importação de modelos 3D

**REGRA OBRIGATÓRIA: Todo modelo 3D importado de fontes externas, incluindo Google Drive, deve receber o identificador `_JOGO` antes da extensão na cópia incorporada ao projeto. Antes de importar, verificar se o modelo já existe. Nunca duplicar o identificador ou importar novamente um modelo já integrado. Depois de testar a integração, marcar o original do Drive adicionando ` OK` ao nome. Consulte `docs/SISTEMA_MODELOS_3D.md`.**
