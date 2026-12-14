# Arena Survival — Protótipo jogável 0.5

Protótipo independente de navegador em Three.js para validar controles FPS e uma primeira versão do estande de treinamento do Mapa 001. O módulo Three.js 0.160 é carregado via CDN, portanto é necessária conexão à internet.

## Executar

Abra `index.html` em Chrome, Edge ou Firefox. No celular, use a orientação horizontal e toque em **Entrar no treinamento**.

- **Computador:** WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar, Q alternar ADS e F alternar luz/laser.
- **Celular:** joystick virtual à esquerda (para cima avança; para baixo recua), arraste a área do jogo para olhar e use os botões à direita para disparo, correr, recarregar, ADS e luz/laser.

## Implementado na versão 0.5

- Galpão industrial procedural de blockout, com paredes de tijolo/chapa, teto, treliças, claraboias, iluminação quente e poeira.
- Faixa de movimentação do jogador separada da pista de tiro por mureta de tijolo com tampo de madeira; bonecos-alvo permanecem imóveis e não atiram.
- Containers, caixotes, linhas e marcações de distância, dois gongos circulares em suportes e um monitor visual de impactos.
- Quatro bonecos geométricos estáticos, rifle procedural em primeira pessoa, óptica holográfica, luvas, recuo visual, recarga animada, ADS, lanterna e laser.
- HUD com bússola, indicador de integridade, munição e contagem de alvos; botões touch compactos e joystick circular.

## Limitações conhecidas

Este é um blockout 3D próprio, não uma reprodução idêntica do jogo de referência, não é Unreal Engine, APK Android ou mapa final. Os bonecos, o rifle, o cenário, as texturas e o HUD ainda são simplificados/procedurais; o monitor não registra telemetria real. Não há telas de inventário/equipamento, troca de arma/faca, som, cronômetro, placar detalhado, alvos móveis ou otimização medida em aparelho. O layout é aproximado a partir dos vídeos; não foi comparado em execução com o APK original.

## Testes desta build

`node --check` do módulo JavaScript extraído e `git diff --check` passaram. No Chromium com viewport touch horizontal 844×390, a cena iniciou sem exceções JavaScript; joystick para frente/parou na divisória e para trás recuou; um boneco foi desativado em ADS; disparo/recarga alteraram a munição 30→29→30; ADS e luz/laser alternaram; a integridade permaneceu intacta. A emulação do navegador não substitui teste em aparelho Android físico.

O plano do estande e as próximas etapas estão em [PLANO_ESTANDE_TREINAMENTO.md](../docs/PLANO_ESTANDE_TREINAMENTO.md).