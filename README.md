# Arena Survival — demonstração jogável

Projeto independente de jogo FPS em desenvolvimento. Este repositório contém uma demonstração web separada do projeto principal; o jogo final ainda não está implementado.

## Versão jogável — build 0.8

Acesse: https://tiamrillis-debug.github.io/arena-survival-playable/

A build 0.8 foi publicada em 14/12/2026. O workflow de GitHub Pages [49203352801](https://github.com/tiamrillis-debug/arena-survival-playable/actions/runs/49203352801) concluiu com sucesso no commit `f92c5feb850df356969a60912a76edd26ce58716`. Verificação HTTP: a página (título “ARENA SURVIVAL — Estande de Treinamento 0.8”), `assets/soldado.glb` (3.914.956 bytes) e `assets/mosin_rifle.glb` (990.212 bytes) responderam `200`.

Código do protótipo: [prototype/index.html](prototype/index.html). No celular, abra em orientação horizontal. A build mantém primeira pessoa e a divisória, usa o Mosin “Mosin rifle” de GoldGryphon no jogador e nos quatro Soldados controlados por patrulha procedural (atribuições e licenças em [ATTRIBUTION.md](prototype/assets/ATTRIBUTION.md)). Os bots caminham, agacham e pulam, mas não atiram no jogador.

### Controles

- **Computador:** WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar, Q alternar mira ADS, F alternar lanterna/laser, C agachar e Espaço pular.
- **Celular:** joystick à esquerda, arraste a área do jogo para olhar; botões à direita para disparo, corrida, recarga, lanterna/laser, **ABRIR MIRA**, **AGACHAR** e **PULAR**. A mira e o agachamento alternam; os rótulos mudam para “FECHAR MIRA” e “LEVANTAR” enquanto ativos.

### O que mudou na build 0.8

- Substituídos os quatro alvos procedurais pelo modelo 3D Soldado, com o mesmo Mosin do jogador posicionado nas mãos.
- Bots patrulham de lado a lado dentro da pista, caminham, agacham e pulam em ciclos desencontrados; não perseguem nem disparam contra o jogador.
- Carregamento do GLB Soldado com MeshoptDecoder e clones independentes do rig para cada bot; a câmera continua em primeira pessoa e a divisória permanece.
- Os controles da build 0.7 foram mantidos: ADS, agachar, pular, corrida, disparo, recarga e lanterna/laser.

## Testes da build 0.8

- `node --check` do módulo JavaScript e `git diff --check`: passaram.
- Chromium headless com SwiftShader: os GLBs Soldado/Mosin carregaram; os quatro bots e o Mosin foram confirmados; a patrulha mudou as posições laterais; ciclos procedurais de agachamento e salto foram exercitados.
- O raycast do jogador acertou um bot três vezes, desativou-o e reduziu a contagem de 4 para 3; o reset repôs quatro bots, munição e pontuação. A integridade do jogador permaneceu cheia.
- O teste de interação rodou em navegador emulado/local; não foi feito em telefone Android físico. A instância de navegador compartilhada deste ambiente não oferece WebGL; por isso, a renderização 3D foi validada separadamente em Chromium com SwiftShader.

## Comparação e limites

A build usa os vídeos como referência, mas **não é idêntica**: cenário, animações, mãos, iluminação, materiais e HUD continuam simplificados/procedurais; não há inventário/equipamento, telemetria real nem comparação executável com o APK original. O asset Strafing.fbx tem rig Mixamo incompatível com o ValveBiped do Soldado, então os movimentos atuais são procedurais. O APK original não está instalado/conectado a este ambiente e não houve teste em Android físico. A demonstração não é Unreal Engine nem APK.

## Referências e continuidade

A fonte oficial dos vídeos é o Google Drive conectado; veja [docs/MEDIA_LIBRARY_GOOGLE_DRIVE.md](docs/MEDIA_LIBRARY_GOOGLE_DRIVE.md). Os critérios e as pendências estão em [docs/PLANO_ESTANDE_TREINAMENTO.md](docs/PLANO_ESTANDE_TREINAMENTO.md) e [docs/AI_HANDOFF.md](docs/AI_HANDOFF.md). Não publique IDs ou links privados dos arquivos do Drive.
