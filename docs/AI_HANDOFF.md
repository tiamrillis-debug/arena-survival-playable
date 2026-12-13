# ARENA SURVIVAL — contexto para continuidade por IA

## Identidade do projeto

Este repositório contém o projeto ARENA SURVIVAL, um jogo FPS em desenvolvimento. Ele deve permanecer independente dos projetos Lyra CRM e Lyracalls.

## Fonte de vídeos de referência

A IA que continuará o desenvolvimento já tem o **conector do Google Drive conectado**. Deve utilizar esse conector para localizar e consultar os vídeos de referência do ARENA SURVIVAL.

**Não utilizar Cloudflare para vídeos.** Cloudflare não faz parte do fluxo de armazenamento, visualização, consulta ou catalogação dos vídeos do ARENA. Não criar integração com R2 para essa finalidade.

Instruções completas: [MEDIA_LIBRARY_GOOGLE_DRIVE.md](MEDIA_LIBRARY_GOOGLE_DRIVE.md).

## Estado — 13/12/2026

O plano visual do estande de treinamento (Mapa 001) foi documentado em [PLANO_ESTANDE_TREINAMENTO.md](PLANO_ESTANDE_TREINAMENTO.md), com planta baixa em `docs/img/planta_mapa001.png`. Ele descreve o galpão de 28 × 52 m, as seis zonas, os alvos, o HUD e as fases F1–F6 de implementação.

O responsável autorizou a F1. **F1 foi implementada** em `prototype/index.html` (galpão 28 × 52 m, paredes de tijolo e chapa, teto/treliças, claraboias, iluminação e poeira procedural). Os 4 bots e a lógica de combate foram preservados. F2–F6 continuam pendentes de revisão do responsável após testar esta etapa. Teste desktop no navegador interno iniciou sem erro; Correção de eixo do joystick touch publicada em 13/12/2026: empurrar para cima avança e puxar para baixo recua. Android físico ainda não foi testado.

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
