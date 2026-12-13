# Arena Survival — Protótipo jogável 0.4

Protótipo independente de navegador em Three.js para validar controles FPS e o estande de treinamento do Mapa 001. Depende do módulo Three.js carregado via CDN.

## Executar

Abra `index.html` em Chrome, Edge ou Firefox com acesso à internet para carregar Three.js. Clique em **Entrar no treinamento**.

- Computador: WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar.
- Celular: gire para a horizontal, use o joystick virtual à esquerda (para cima avança; para baixo recua), arraste o lado direito para olhar e os botões à direita.

## Implementado na versão 0.4

- Galpão industrial de blockout com paredes de tijolo e chapa metálica corrugada, dimensões propostas 28 × 52 m.
- Teto escuro, treliças, faixas de claraboia, iluminação industrial quente e poeira procedural.
- Faixa de movimento do jogador separada da área dos alvos por mureta baixa de tijolo com tampo de madeira.
- Quatro bonecos fixos amarelo/laranja e preto em pedestais metálicos; não se movem nem disparam contra o jogador. O jogador pode acertá-los e desativá-los.
- Rifle original de primeira pessoa com mira holográfica e detalhes procedurais.
- Controles mobile redesenhados: joystick circular e botões de disparo, corrida e recarga com ícones SVG.

## Próximas etapas

A pista completa, postos detalhados, marcações de distância, coberturas e variedade de alvos de papel/discos ainda não fazem parte desta versão. Consulte [PLANO_ESTANDE_TREINAMENTO.md](../docs/PLANO_ESTANDE_TREINAMENTO.md).

## Limitações

Ainda não é Unreal Engine, APK Android ou mapa final. Foi testada em Chromium headless (desktop) e emulação de tela touch horizontal; não houve teste em aparelho Android real nem medição de desempenho mobile. Os modelos e materiais são blockout procedural original.
