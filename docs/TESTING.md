# Estratégia de testes — Arena Survival

## Princípio

Código escrito não equivale a funcionalidade validada. Toda entrega deve indicar o nível de validação alcançado. O comando agregado local e o CI usam a mesma sequência: `node scripts/validate-all.mjs`.

## Gate principal

O gate executa primeiro os testes comportamentais (`test-local-save.mjs` e `test-physics-domain.mjs`). Se um deles falhar, as validações estáticas são ignoradas e o resultado agregado termina em `FAIL`. Em seguida são executadas as validações de protótipo, editor de construção, dados do mundo e escopo do repositório. Os validadores identificam o arquivo ou regra que falhou; um `PASS` agregado só é emitido após todos os grupos terminarem com sucesso.

## Política de versão de estado

- `SAVE_VERSION` identifica o formato persistido em `prototype/local-save.js`. Uma mudança incompatível exige aumentar a versão e implementar uma migração determinística para cada versão antiga ainda suportada.
- Dados sem versão ou com versão futura não devem ser reinterpretados silenciosamente como estado válido. O comportamento de recuperação precisa preservar o último save válido e ser coberto por teste.
- `BUILD_SYSTEM_VERSION` identifica o formato de peças/edições de construção. Ao alterá-lo, adicionar migração testada; importações inválidas devem ser recusadas sem substituir o mapa válido atual.
- Qualquer mudança na normalização precisa adicionar casos de teste para estado antigo, conflitos entre campos legados e canônicos, limites de valores e round-trip de persistência.

## Estados de validação

- **Planejado:** ainda não implementado.
- **Implementado:** código foi criado/alterado, mas não necessariamente executado.
- **Testado localmente:** a funcionalidade foi executada no ambiente local e os resultados foram verificados.
- **Testado em Android:** executada em dispositivo ou emulador identificado.
- **Testado em desempenho local:** métricas documentadas de FPS, CPU, memória, quantidade de bots e hardware.

Sempre informar ambiente e evidência. Não usar um estado mais forte do que o comprovado.

## Testes mínimos por sistema

### Movimento
- Movimento em todas as direções, câmera, corrida, agachamento e colisão.
- Consistência em diferentes taxas de quadros e resoluções.

### Combate e bots
- Equipar, disparar, bloquear disparo sem munição e recarregar.
- Validar cadência e dano pela lógica local.
- Verificar percepção, navegação, combate, reação a dano e persistência de bots.

### Inventário, morte e persistência
- Coletar item válido e bloquear coleta fora de alcance.
- Transferir/equipar item, aplicar a regra de morte e impedir duplicações.
- Tratar save ausente, inválido, antigo, falha de gravação e recuperação após reabrir o aplicativo.

### Camas e respawn
- Impedir terceira cama, respeitar cooldown de 10 minutos e persistir o cooldown.
- Respawn em ponto seguro ou aleatório quando não houver cama elegível.

## Desempenho local

A primeira versão é offline e single-player. Registrar dispositivo/hardware, build/commit, quantidade de bots e entidades, FPS, CPU, memória, tempo de carregamento, duração e falhas encontradas. Não declarar desempenho Android sem teste no dispositivo/emulador indicado.

## Registro de testes

Para cada teste manual, registrar data, commit, build, ambiente, passos, resultado esperado e observado, logs/evidência, falhas conhecidas e responsável.

## Fase 4 — portas e janelas

Estados de portas nativas são identificados por IDs determinísticos e persistidos no save; portas construídas e o estado de vidro quebrado são gravados no repositório de construção. Validar abrir/fechar, bloqueio físico e de tiros com a porta fechada, e confirmar após recarregar que porta e janela mantêm o mesmo estado. O primeiro tiro no vidro intacto deve quebrar o painel; a moldura continua com colisores próprios. A abertura de portas nativas e construídas deve interpolar a folha em torno da dobradiça, sem alterar o estado persistido e a liberação/bloqueio dos colisores.
## Fase 5 — balística do jogador

Os testes de domínio cobrem zonas (cabeça, torso e membros), multiplicadores por zona e redução linear de dano após o alcance específico de cada arma. No protótipo, validar no mapa um tiro em obstáculo, um acerto no corpo e um tiro de longa distância; feedback de cabeça deve ser distinto quando a hitbox alta for atingida.
## Fase 6 — percepção dos bots

Aquisição do jogador respeita cone frontal de 110°, alcance por bot e a verificação de obstrução já existente. Sem visão, o bot investiga por até três segundos a última posição observada, sem continuar causando dano; ao adquirir o jogador, aguarda de 0,65 a 1,15 s antes de atacar. Testes puros cobrem cone, rotação, expiração da memória e relógio de reação; o smoke test deve verificar que não causa dano atrás de obstáculos ou antes de reagir.


## Fase 10 — percepção por iluminação

O alcance dos bots varia de 45% a 100% do alcance-base e o campo de visão de 80° a 110° conforme a luz do ciclo dia/noite. A função pura de perfil é coberta por testes de dia, noite, limites e entradas inválidas; ainda é necessário validar visualmente os extremos no mapa.


## Fase 6.2 — replanejamento local

Bots que acumulam 1,5 s sem avançar pelo menos 0,22 m escolhem um destino novo em torno da posição atual; vizinhos vivos a menos de 1,3 m contribuem com uma direção de separação suave. A grade local (células de 2,5 m, busca limitada) cria waypoints para contornar bloqueios nos destinos e na última posição vista. O replanejamento por falta de progresso permanece local; ainda não há navmesh global, recálculo por alteração estrutural, colisão rígida entre bots ou navegação completa em escadas/água.


## Fase 7.2 — inclinação do terreno

Nos modos mapa e construção, a velocidade a pé diminui proporcionalmente ao seno da inclinação local; corrida é bloqueada a partir de 0,7 rad. O helper puro é coberto em terreno plano, declive, limite e entrada inválida; o cálculo de inclinação por diferenças centrais de altura está conectado aos mapas procedural e Blender. Ainda é necessário validar movimento real em encostas nos dois caminhos de carregamento.
