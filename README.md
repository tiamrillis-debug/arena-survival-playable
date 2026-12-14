# Arena Survival — demonstração jogável

Projeto independente de jogo FPS em desenvolvimento. Este repositório contém apenas uma demonstração web separada do projeto principal; o jogo final ainda não está implementado.

## Versão jogável — build 0.6

Acesse: https://tiamrillis-debug.github.io/arena-survival-playable/

O deploy da build 0.6 foi confirmado em 13/12/2026: [workflow do GitHub Actions](https://github.com/tiamrillis-debug/arena-survival-playable/actions/runs/49194268325) concluiu com sucesso no commit `6ccb77b`. A URL respondeu HTTP 200, serviu `BUILD 0.6` e o Mosin GLB respondeu HTTP 200 com 990.212 bytes; a cena foi aberta no navegador.

Código do protótipo: [prototype/index.html](prototype/index.html). No celular, abra em orientação horizontal.

A build mantém a câmera em primeira pessoa e substitui a arma provisória pelo Mosin “Mosin rifle” de GoldGryphon, licenciado sob CC BY 4.0 (veja [atribuição](prototype/assets/ATTRIBUTION.md)). O arquivo foi otimizado para download móvel, de 13,2 MB para 990.212 bytes, sem alterar a geometria. O carregador tem 5 cartuchos e 20 de reserva. O galpão, a divisória e os quatro bonecos estáticos não hostis permanecem; ADS, recuo, recarga, lanterna/laser e controles touch continuam disponíveis.

## Comparação e limites

A build usa os vídeos como referência visual, mas **não é idêntica**: cenário, bonecos, mãos, iluminação, materiais e HUD continuam simplificados/procedurais; não há inventário/equipamento, alvos móveis nem telemetria real. O APK original não está instalado/conectado a este ambiente e não houve teste em Android físico. A demonstração não é Unreal Engine nem APK.

## Teste executado

`node --check` do módulo JavaScript e `git diff --check` passaram. Em Playwright/Chromium com emulação touch horizontal 844×390, não houve erros JavaScript ou HTTP; ADS, lanterna/laser, disparo e recarga funcionaram (`5/20 → 4/20 → 5/19`), os quatro alvos permaneceram e a integridade não caiu. O joystick avançou a vista em direção à divisória; o teste foi em navegador emulado, não em aparelho Android físico. A versão publicada e o download do asset foram confirmados pelo navegador/HTTP.

## Referências e continuidade

A fonte oficial dos vídeos é o Google Drive conectado; veja [docs/MEDIA_LIBRARY_GOOGLE_DRIVE.md](docs/MEDIA_LIBRARY_GOOGLE_DRIVE.md). Os critérios e as pendências estão em [docs/PLANO_ESTANDE_TREINAMENTO.md](docs/PLANO_ESTANDE_TREINAMENTO.md) e [docs/AI_HANDOFF.md](docs/AI_HANDOFF.md). Não publique IDs ou links privados dos arquivos do Drive.

## Controles

- **Computador:** WASD, Shift, mouse, clique esquerdo, R, Q (ADS), F (luz/laser).
- **Celular:** joystick à esquerda, arraste a tela para olhar e botões à direita.
