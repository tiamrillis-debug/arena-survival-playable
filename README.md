# Arena Survival — demonstração jogável

Projeto independente de jogo FPS em desenvolvimento. Este repositório contém apenas uma demonstração web separada do projeto principal; o jogo final ainda não está implementado.

## Versão jogável — build 0.5

Acesse: https://tiamrillis-debug.github.io/arena-survival-playable/

O deploy da build 0.5 foi confirmado em 13/12/2026: [workflow do GitHub Actions](https://github.com/tiamrillis-debug/arena-survival-playable/actions/runs/49186707506) concluiu com sucesso; a URL respondeu HTTP 200 e serviu `BUILD 0.5`.

Código do protótipo: [prototype/index.html](prototype/index.html). No celular, abra em orientação horizontal.

A build 0.5 amplia o blockout do estande com containers, caixotes, marcações de distância, gongos, monitor visual de impactos, bússola e indicador de integridade. Mantém a divisória física entre a faixa do jogador e a pista; os quatro bonecos são estáticos e não atiram. O rifle procedural possui ADS, lanterna/laser e animação de recarga; os controles touch incluem joystick, disparo, corrida e botões de ação.

## Comparação e limites

A build foi comparada visualmente com os quatro vídeos de referência disponíveis no Drive. Ela incorpora elementos observáveis, mas **não é idêntica**: cenário, bonecos, arma, iluminação, materiais e HUD continuam em blockout simplificado/procedural; não há inventário/equipamento, alvos móveis nem telemetria real. O APK original não está instalado/conectado a este ambiente e não houve teste em Android físico. A demonstração não é Unreal Engine nem APK.

## Teste executado

`node --check` do módulo JavaScript e `git diff --check` passaram. Em Chromium touch 844×390, a cena iniciou sem exceções; a movimentação foi exercitada até a divisória e para trás; ADS desativou um boneco; recarga restaurou 29→30 munições; ADS e luz/laser alternaram, sem dano ao jogador. Isso valida a build no navegador emulado, não a compatibilidade/performance em telefone físico.

## Referências e continuidade

A fonte oficial dos vídeos é o Google Drive conectado; veja [docs/MEDIA_LIBRARY_GOOGLE_DRIVE.md](docs/MEDIA_LIBRARY_GOOGLE_DRIVE.md). Os critérios e as pendências estão em [docs/PLANO_ESTANDE_TREINAMENTO.md](docs/PLANO_ESTANDE_TREINAMENTO.md) e [docs/AI_HANDOFF.md](docs/AI_HANDOFF.md). Não publique IDs ou links privados dos arquivos do Drive.

## Controles

- **Computador:** WASD, Shift, mouse, clique esquerdo, R, Q (ADS), F (luz/laser).
- **Celular:** joystick à esquerda, arraste a tela para olhar e botões à direita.
