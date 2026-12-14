# Arena Survival — demonstração jogável

Projeto independente de FPS em desenvolvimento. Este repositório contém uma demonstração web separada do projeto principal; o jogo final ainda não está implementado.

## Versão jogável — build 0.9

Acesse: https://tiamrillis-debug.github.io/arena-survival-playable/

Publicada em 14/12/2026. O workflow de GitHub Pages [49208414089](https://github.com/tiamrillis-debug/arena-survival-playable/actions/runs/49208414089) concluiu com sucesso no commit público `e7f5f078665b49483a0405fc06a9633a5f1d33d0`. A página e os arquivos `assets/soldado.glb` (3.914.956 bytes) e `assets/mosin_rifle.glb` (990.212 bytes) responderam HTTP 200; o título servido é “ARENA SURVIVAL — Estande de Treinamento 0.9”.

A build 0.9 aproxima o enquadramento em primeira pessoa do Mosin e das mãos às imagens de referência: rifle maior e mais próximo, com luneta, mangas cáqui/bege e luvas escuras. O modelo procedural das mãos ainda não é idêntico aos prints. A alteração visual fica no rifle do jogador; câmera FPS, divisória, bots, regras e controles existentes foram preservados. Veja o [README técnico do protótipo](prototype/README.md) e o [código jogável](prototype/index.html).

## Controles

- **Computador:** WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar, Q alternar mira ADS, F alternar lanterna/laser, C agachar e Espaço pular.
- **Celular:** abrir em orientação horizontal; joystick à esquerda, arraste a área do jogo para olhar e botões à direita para disparar, correr, recarregar, lanterna/laser, **ABRIR MIRA**, **AGACHAR** e **PULAR**. Os rótulos da mira e do agachamento mudam enquanto ativos.

## Comportamento do estande

O cenário mantém a câmera em primeira pessoa e a divisória. Quatro bots usam o modelo 3D Soldado e levam o mesmo Mosin do jogador. Eles patrulham lateralmente e executam ciclos de caminhada, agachamento e pulo; não perseguem nem atiram no jogador. Créditos e licenças dos modelos estão em [ATTRIBUTION.md](prototype/assets/ATTRIBUTION.md).

## Testes desta revisão

`node --check` e `git diff --check` passaram. Chromium com SwiftShader, em viewport panorâmica 1600×720, carregou a cena sem erros; disparo e recarga mudaram a munição de 5 para 4 e de volta para 5 (reserva 20→19), ADS e agachar alternaram e os quatro bots permaneceram ativos. O teste de 844×390 nesta sessão usou ponteiro desktop, não emulação touch; não houve validação em aparelho Android físico.

## Limites da demonstração

Este protótipo é um blockout próprio, não uma reprodução idêntica, não é Unreal Engine nem APK Android. Cenário, mãos, animações, iluminação e HUD permanecem simplificados; não há inventário/equipamento, áudio, telemetria real ou medição de performance em aparelho. Não houve comparação executável com o APK original. A build 0.9 aproxima o visual do rifle e das mãos em relação aos prints, mas ainda apresenta diferenças de pose, textura e proporção.
