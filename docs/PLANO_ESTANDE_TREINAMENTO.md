# Plano — Estande de Treinamento (Mapa 001)

**Data:** 13/12/2026  
**Status:** Build 0.4 implementa a divisória, quatro bonecos fixos não hostis, rifle com mira holográfica e revisão visual dos controles touch. A pista completa e o teste em aparelho Android continuam pendentes; Chromium headless e emulação touch horizontal foram verificados sem exceções: a mureta bloqueia a passagem e os botões de disparo/recarga funcionam. Android físico pendente.

![Planta do estande](img/planta_mapa001.png)

## Objetivo

Evoluir o protótipo do galpão industrial para um **estande de treinamento dividido em duas áreas** inspirado na composição dos vídeos de referência do Drive: galpão longo de tijolo e metal, linha de tiro com três postos, pista com marcações de distância, alvos de papel, discos suspensos, placa de precisão, containers, passarela técnica e iluminação quente com claraboias frias.

Tudo é original: geometria, texturas procedurais, modelos, HUD e sons são criados para o ARENA. Nenhum arquivo do jogo de referência é usado.

## O espaço (28 × 52 m, pé-direito 9 m)

| Zona | Conteúdo |
|---|---|
| A · Preparação | spawn, armazém de armas, bancada |
| B · Linha de tiro | divisória/mureta de tijolo com tampo de madeira; bonecos de treino do outro lado |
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
- Na build 0.4, os quatro bonecos são alvos estáticos: não perseguem, não atacam e não disparam no jogador. Um modo de combate separado não está implementado neste protótipo.

## Visual

- Paleta: concreto `#5c5b53`, tijolo `#7a3f31`, metal `#4b5453`, container `#7d2a25`, madeira `#6b4b32`, amarelo `#c9a227`, papel `#e8e4d8`.
- Névoa escura, 6–8 luminárias quentes, claraboias emissivas com feixes, poeira suspensa, tone mapping ACES e vinheta.
- Texturas geradas em canvas (tijolo, concreto, chapa corrugada, madeira, piso) — sem arquivos externos.

## Arma e HUD

- Rifle original de primeira pessoa com mira holográfica quadrada, trilhos, carregador, coronha e detalhes procedurais. ADS, magnifier e faca continuam planejados, não implementados.
- A interface atual mostra estande, contagem de alvos e munição. No celular, os controles têm joystick circular e botões com ícones de disparo, corrida e recarga; bússola, cronômetro e ADS touch seguem planejados.

## Fases

**Build 0.4 implementada no código:** casca industrial, divisória baixa, quatro bonecos estáticos não hostis, arma com mira holográfica e controles touch com novos ícones. Postos, marcações, variedade adicional de alvos e teste em aparelho ainda não foram validados.


| Fase | Entrega |
|---|---|
| F1 | Casca do galpão: piso, paredes, teto, treliças, claraboias, luz e névoa |
| F2 | Linha de tiro, muro, postos, containers, coberturas, passarela |
| F3 | Alvos e modo treinamento (pontuação, cronômetro, reinício) |
| F4 | Arma, ADS, recuo, recarga, faca e efeitos |
| F5 | HUD completo e layout mobile |
| F6 | Som, otimização, testes em celular e publicação |

As próximas entregas devem ter commit próprio e registro em `docs/AI_HANDOFF.md`; o critério de aceite inclui testar a faixa do jogador, a divisória e os botões em tela touch.

## Orçamento de desempenho

≤ 120 mil triângulos, ≤ 120 draw calls, ≤ 8 luzes dinâmicas, sombra 2048/1024, 60 FPS no desktop e 30 FPS estável em celular médio.

## Próximo passo

Próximo passo: validar a build publicada em desktop e celular, e avançar na pista de treino sem reintroduzir NPCs hostis neste estande.
