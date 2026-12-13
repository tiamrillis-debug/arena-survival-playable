# Plano — Estande de Treinamento (Mapa 001)

**Data:** 13/12/2026  
**Status:** F1 autorizada e implementada; fases F2–F6 aguardam revisão após teste no link público.

![Planta do estande](img/planta_mapa001.png)

## Objetivo

Transformar o protótipo atual (galpão 40 × 40 m com caixotes e 4 bots) em um **estande de treinamento industrial** inspirado na composição dos vídeos de referência do Drive: galpão longo de tijolo e metal, linha de tiro com três postos, pista com marcações de distância, alvos de papel, discos suspensos, placa de precisão, containers, passarela técnica e iluminação quente com claraboias frias.

Tudo é original: geometria, texturas procedurais, modelos, HUD e sons são criados para o ARENA. Nenhum arquivo do jogo de referência é usado.

## O espaço (28 × 52 m, pé-direito 9 m)

| Zona | Conteúdo |
|---|---|
| A · Preparação | spawn, armazém de armas, bancada |
| B · Linha de tiro | muro de tijolo 1,1 m, 3 postos com bancada e sacos de areia |
| C · Pista central | marcações de 5/10/25/40 m, coberturas, faixas amarelas |
| D · Baia de precisão | placa Ø1,8 m, monitor CRT, alvos móveis, mesa de munição |
| E · Trilho de alvos | 5 discos a 3,2 m, oscilando lateralmente |
| F · Parede de alvos | 4 silhuetas de papel e 2 gongos a 40 m |
| Passarela | 5,5 m de altura com guarda-corpo amarelo e escada |

## Lógica do treinamento

- Cronômetro de 10 minutos, iniciado no primeiro disparo.
- Pontuação por alvo e por região atingida; multiplicador de combo até ×5.
- Marcadores de acerto, decalques, som de impacto e monitor CRT com a última região atingida.
- Munição infinita ativável; recarga e troca para faca funcionando.
- Ao final: painel com pontos, precisão, acertos por tipo e melhor combo.
- O modo Combate atual (bots) continua disponível em um seletor na tela inicial.

## Visual

- Paleta: concreto `#5c5b53`, tijolo `#7a3f31`, metal `#4b5453`, container `#7d2a25`, madeira `#6b4b32`, amarelo `#c9a227`, papel `#e8e4d8`.
- Névoa escura, 6–8 luminárias quentes, claraboias emissivas com feixes, poeira suspensa, tone mapping ACES e vinheta.
- Texturas geradas em canvas (tijolo, concreto, chapa corrugada, madeira, piso) — sem arquivos externos.

## Arma e HUD

- Rifle estilo AK com mira holográfica e magnifier; ADS com FOV 78° → 55°, recuo com padrão, recarga em dois tempos e faca.
- HUD com bússola no topo, cronômetro, postura, munição/modo, indicador circular de pontuação e botões touch.

## Fases

**F1 concluída no protótipo web:** casca 28 × 52 m, base de tijolo, chapa corrugada, teto/treliças, claraboias, luzes e poeira procedural. A versão publicada preserva os 4 bots e o combate. As próximas fases descritas abaixo ainda não foram implementadas.


| Fase | Entrega |
|---|---|
| F1 | Casca do galpão: piso, paredes, teto, treliças, claraboias, luz e névoa |
| F2 | Linha de tiro, muro, postos, containers, coberturas, passarela |
| F3 | Alvos e modo treinamento (pontuação, cronômetro, reinício) |
| F4 | Arma, ADS, recuo, recarga, faca e efeitos |
| F5 | HUD completo e layout mobile |
| F6 | Som, otimização, testes em celular e publicação |

Cada fase é um commit próprio, com screenshot de validação e registro em `docs/AI_HANDOFF.md`.

## Orçamento de desempenho

≤ 120 mil triângulos, ≤ 120 draw calls, ≤ 8 luzes dinâmicas, sombra 2048/1024, 60 FPS no desktop e 30 FPS estável em celular médio.

## Próximo passo

Aguardar confirmação do plano para iniciar a F1 (casca do galpão) na branch `feature/estande-treinamento`.
