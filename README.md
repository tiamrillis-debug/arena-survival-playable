# ARENA SURVIVAL

Projeto independente de jogo FPS em desenvolvimento. Este repositório é exclusivo do ARENA SURVIVAL e não deve ser misturado aos projetos Lyra CRM ou Lyracalls.

## Versão jogável

Acesse: https://tiamrillis-debug.github.io/arena-survival-playable/

Código principal do protótipo: [prototype/index.html](prototype/index.html).

## Biblioteca de vídeos e referências

**Google Drive é a fonte oficial dos vídeos de referência do projeto.** A IA que dará continuidade ao desenvolvimento já possui o conector do Google Drive conectado; ela deve consultar os vídeos e materiais armazenados no Drive por esse conector.

**Cloudflare não será utilizado para visualizar, armazenar, organizar ou consultar os vídeos do ARENA.** Não criar dependência de R2, buckets ou catálogo de mídia Cloudflare para esse fluxo.

Consulte [docs/MEDIA_LIBRARY_GOOGLE_DRIVE.md](docs/MEDIA_LIBRARY_GOOGLE_DRIVE.md) para as regras de uso da biblioteca e [docs/AI_HANDOFF.md](docs/AI_HANDOFF.md) para passar o contexto à próxima IA.

## Atualização visual — F1 (casca do galpão)

A versão 0.3 atualiza a casca do galpão para 28 × 52 m e inclui paredes de alvenaria e chapa corrugada, cobertura industrial, claraboias, luminárias quentes e poeira procedural. A lógica de combate e os quatro bots foram preservados. As zonas detalhadas, postos de tiro, alvos e HUD de treinamento ainda não foram implementados.

O plano das fases F1–F6 está em [docs/PLANO_ESTANDE_TREINAMENTO.md](docs/PLANO_ESTANDE_TREINAMENTO.md).

## Diretrizes de continuidade

- Antes de alterar o jogo, consultar o código e a documentação atual deste repositório.
- Usar os vídeos do Google Drive como referências visuais quando necessário.
- Não presumir nomes de pastas, IDs ou permissões do Drive: localizar os materiais pelo conector já conectado e respeitar a estrutura existente.
- Registrar no GitHub as decisões relevantes, mudanças de arquitetura e instruções necessárias para a próxima IA.
- Manter este projeto separado de Lyra CRM e Lyracalls.

## Controles do protótipo

- **Computador:** WASD para mover, Shift para correr, mouse para olhar, clique esquerdo para disparar e R para recarregar.
- **Celular:** joystick virtual à esquerda, arraste a área do jogo para olhar e use os botões na tela.

O protótipo está em evolução; os recursos efetivamente implementados devem ser verificados diretamente no código.
