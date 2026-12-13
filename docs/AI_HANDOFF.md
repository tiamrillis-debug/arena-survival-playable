# ARENA SURVIVAL — contexto para continuidade por IA

## Identidade do projeto

Este repositório contém o projeto ARENA SURVIVAL, um jogo FPS em desenvolvimento. Ele deve permanecer independente dos projetos Lyra CRM e Lyracalls.

## Fonte de vídeos de referência

A IA que continuará o desenvolvimento já tem o **conector do Google Drive conectado**. Deve utilizar esse conector para localizar e consultar os vídeos de referência do ARENA SURVIVAL.

**Não utilizar Cloudflare para vídeos.** Cloudflare não faz parte do fluxo de armazenamento, visualização, consulta ou catalogação dos vídeos do ARENA. Não criar integração com R2 para essa finalidade.

Instruções completas: [MEDIA_LIBRARY_GOOGLE_DRIVE.md](MEDIA_LIBRARY_GOOGLE_DRIVE.md).

## Estado — 13/12/2026

O plano visual do estande de treinamento (Mapa 001) foi documentado em [PLANO_ESTANDE_TREINAMENTO.md](PLANO_ESTANDE_TREINAMENTO.md), com planta baixa em `docs/img/planta_mapa001.png`. Ele descreve o galpão de 28 × 52 m, as seis zonas, os alvos, o HUD e as fases F1–F6 de implementação.

**Build 0.4** em `prototype/index.html`: além da casca industrial de 28 × 52 m, o jogador se movimenta numa faixa frontal separada da pista por mureta baixa de tijolo com tampo de madeira. Os quatro bots móveis foram substituídos por bonecos estáticos: não patrulham, perseguem ou disparam; o jogador pode acertá-los e desativá-los. A arma recebeu mira holográfica e detalhes procedurais, e os controles touch foram redesenhados com ícones. O joystick mantém o eixo corrigido: para cima avança e para baixo recua. Foram consultadas 19 capturas recentes do Drive, além dos vídeos já catalogados. `node --check` passou. Testado em Chromium headless no desktop e em emulação touch horizontal: a cena iniciou sem exceções, os bonecos permaneceram imóveis, a colisão bloqueou o avanço através da mureta e um disparo reduziu a vida do boneco-alvo. Em touch emulado, os botões de disparo/recarga alteraram a munição de 30→29→30. Não testado em aparelho Android físico.

## Antes de cada tarefa

1. Ler este documento e o README.
2. Examinar o código atual antes de propor alterações.
3. Quando a tarefa envolver aparência, animações, armas, bots, cenário ou movimentos, consultar os vídeos pertinentes pelo conector Google Drive disponível na IA.
4. Não inventar que um vídeo foi consultado se o conector não estiver acessível.
5. Implementar mudanças no repositório e validar o resultado sempre que possível.
6. Atualizar esta documentação quando decisões importantes mudarem.

## Regras de escopo

- Manter o ARENA separado de Lyra CRM e Lyracalls.
- Não presumir pastas, IDs ou arquivos específicos no Google Drive; localizar pelo conector e pelas permissões existentes.
- Não introduzir serviços de armazenamento de vídeo que contrariem a decisão registrada.
- Distinguir claramente mudanças feitas, testes executados e itens ainda não verificados.

## Links

- Jogo: https://tiamrillis-debug.github.io/arena-survival-playable/
- Repositório: https://github.com/tiamrillis-debug/arena-survival-playable

Última atualização: 2026-12-13.
