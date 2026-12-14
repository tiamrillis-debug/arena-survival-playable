# Arena Survival — demonstração jogável

Projeto independente de jogo FPS em desenvolvimento. Este repositório contém uma demonstração web separada do projeto principal; o jogo final ainda não está implementado.

## Versão jogável — build 0.7

Acesse: https://tiamrillis-debug.github.io/arena-survival-playable/

A publicação final da build 0.7 foi confirmada em 13/12/2026: o [workflow do GitHub Actions](https://github.com/tiamrillis-debug/arena-survival-playable/actions/runs/49196694533) concluiu com sucesso no commit `e6f050a`. A URL serviu `BUILD 0.7` por HTTP 200, com rótulos touch de 7 px; o Mosin GLB respondeu HTTP 200 com 990.212 bytes.

Código do protótipo: [prototype/index.html](prototype/index.html). No celular, abra em orientação horizontal. A build mantém a câmera em primeira pessoa, o Mosin “Mosin rifle” de GoldGryphon sob CC BY 4.0 (veja [atribuição](prototype/assets/ATTRIBUTION.md)), o galpão com divisória e quatro bonecos estáticos que não atiram no jogador.

### Controles

- **Computador:** WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar, Q alternar mira ADS, F alternar lanterna/laser, C agachar e Espaço pular.
- **Celular:** joystick à esquerda, arraste a área do jogo para olhar; botões à direita para disparo, corrida, recarga, lanterna/laser, **ABRIR MIRA**, **AGACHAR** e **PULAR**. A mira e o agachamento alternam; os rótulos mudam para “FECHAR MIRA” e “LEVANTAR” enquanto ativos.

### O que mudou na build 0.7

- Adicionados os controles touch **ABRIR MIRA**, **AGACHAR** e **PULAR**, com equivalentes de teclado e atributos de acessibilidade.
- Agachar baixa a câmera e reduz a velocidade de movimento; pular aplica impulso vertical e gravidade, retorna ao chão e não permite pulo duplo no ar. O jogador continua bloqueado pela divisória.
- A posição da munição e os botões foram ajustados para manter separação em telas landscape estreitas. O protótipo segue em primeira pessoa; os bonecos continuam imóveis e não hostis.

## Testes da build 0.7

`node --check` do módulo JavaScript e `git diff --check` passaram. Em Chromium/Playwright com toque emulado, os botões foram validados em 844×390, 640×360 e 550×390: permaneceram visíveis, dentro da tela e sem sobreposição entre controles e HUD. Mira e agachamento alternaram por toque; pulo foi acionado por toque e teclado; C, Enter e Espaço foram testados com foco/acessibilidade. Capturas durante agachamento e salto mostraram a mudança de altura da câmera e o retorno após o salto. Não houve exceções JavaScript, erros de console, respostas HTTP de erro nem requisições falhas nesse teste.

Na build 0.6, também foram verificados o disparo e a recarga (`5/20 → 4/20 → 5/19`), a mira, a lanterna/laser, o joystick, a integridade cheia e a permanência dos quatro alvos. Os testes de interação foram feitos em navegador emulado, não em aparelho Android físico.

## Comparação e limites

A build usa os vídeos como referência, mas **não é idêntica**: cenário, bonecos, mãos, iluminação, materiais e HUD continuam simplificados/procedurais; não há inventário/equipamento, alvos móveis nem telemetria real. O APK original não está instalado/conectado a este ambiente e não houve teste em Android físico. A demonstração não é Unreal Engine nem APK.

## Referências e continuidade

A fonte oficial dos vídeos é o Google Drive conectado; veja [docs/MEDIA_LIBRARY_GOOGLE_DRIVE.md](docs/MEDIA_LIBRARY_GOOGLE_DRIVE.md). Os critérios e as pendências estão em [docs/PLANO_ESTANDE_TREINAMENTO.md](docs/PLANO_ESTANDE_TREINAMENTO.md) e [docs/AI_HANDOFF.md](docs/AI_HANDOFF.md). Não publique IDs ou links privados dos arquivos do Drive.
