# Biblioteca de vídeos — Google Drive

## Decisão oficial

A biblioteca de vídeos e referências visuais do ARENA SURVIVAL será consultada pelo **conector do Google Drive** já conectado à IA responsável por dar continuidade ao projeto.

O Google Drive é a fonte de consulta dos vídeos de referência. A IA deve usar o conector disponível para localizar, abrir e analisar os materiais pertinentes antes de propor ou executar mudanças visuais e de gameplay.

## Cloudflare fora do fluxo de vídeos

Cloudflare não será mais utilizado para:
- armazenar vídeos de referência do ARENA;
- visualizar ou consultar esses vídeos;
- organizar a biblioteca de vídeos;
- servir como catálogo ou origem de mídia para a IA.

Não criar buckets R2, integrações, rotinas de upload ou dependências Cloudflare para esse propósito.

## Como a próxima IA deve trabalhar

1. Usar o conector Google Drive já conectado à IA.
2. Localizar no Drive a pasta ou os arquivos relacionados ao ARENA SURVIVAL, sem presumir nomes, IDs ou caminhos.
3. Consultar os vídeos relevantes para a tarefa atual.
4. Comparar as referências com o estado atual do jogo e explicar quais elementos serão reproduzidos.
5. Registrar no GitHub decisões técnicas importantes e alterações no projeto.

## Limites e cuidados

- Esta documentação registra a decisão de arquitetura; ela não concede acesso ao Drive por si só.
- O acesso aos vídeos depende das permissões e da conexão do Google Drive disponíveis na IA que executará a consulta.
- Não copiar vídeos para Cloudflare como etapa intermediária.
- Não misturar materiais do ARENA com os projetos Lyra CRM ou Lyracalls.

Última atualização: 2026-12-13.
