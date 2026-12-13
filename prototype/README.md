# Arena Survival — Protótipo jogável 0.3

Protótipo independente de navegador em Three.js para validar combate FPS e a primeira etapa visual do Mapa 001. Depende do módulo Three.js carregado via CDN.

## Executar

Abra `index.html` em Chrome, Edge ou Firefox com acesso à internet para carregar Three.js. Clique em **Iniciar combate**.

- Computador: WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar.
- Celular: gire para a horizontal, use o joystick virtual à esquerda (para cima avança; para baixo recua), arraste o lado direito para olhar e os botões à direita.

## Implementado na versão 0.3

- Galpão industrial de blockout com paredes de tijolo e chapa metálica corrugada, dimensões propostas 28 × 52 m.
- Teto escuro, treliças, faixas de claraboia, iluminação industrial quente e poeira procedural.
- Movimento FPS, colisão com limites, arma provisória, disparo e recarga.
- Quatro bots com patrulha e resposta de combate; vida e munição no HUD.

## Próximas etapas

Linha de tiro, postos, marcações de distância, coberturas e alvos ainda não fazem parte desta versão. Consulte [PLANO_ESTANDE_TREINAMENTO.md](../docs/PLANO_ESTANDE_TREINAMENTO.md).

## Limitações

Ainda não é Unreal Engine, APK Android ou mapa final. O teste foi feito em navegador desktop; desempenho e controles em aparelho Android real não foram validados. Os modelos e materiais são blockout procedural original.
