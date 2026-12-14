# Plano — Estande de Treinamento (Mapa 001)

**Atualizado:** 13/12/2026. **Estado:** protótipo web build 0.5, parcial; não idêntico aos vídeos.

![Planta do estande](img/planta_mapa001.png)

## Objetivo

Evoluir o protótipo para um estande de treino original, inspirado na composição observada nos vídeos do Google Drive: galpão industrial amplo, postos/muretas, faixa do jogador separada da pista dos alvos, marcações de distância, coberturas, containers, alvos variados, monitores e HUD de FPS. O Google Drive é a fonte oficial de referências; consulte [MEDIA_LIBRARY_GOOGLE_DRIVE.md](MEDIA_LIBRARY_GOOGLE_DRIVE.md).

A planta 28 × 52 m e a setorização abaixo são um blockout proposto, não dimensões confirmadas dos vídeos. Não copiar assets proprietários: criar geometria/texturas próprias ou licenciadas.

## Espaço planejado (28 × 52 m, pé-direito 9 m)

| Zona | Conteúdo pretendido |
|---|---|
| A · Preparação | spawn e bancada de apoio |
| B · Linha de tiro | divisória de tijolo/madeira entre a faixa do jogador e a pista; postos de tiro |
| C · Pista central | marcações de distância, coberturas e containers |
| D · Baia de precisão | placa, monitor funcional e bancada |
| E · Trilho de alvos | alvos que possam oscilar lateralmente |
| F · Parede de alvos | silhuetas, gongos e suportes |
| Passarela | passarela técnica com guarda-corpo e escada |

## Estado implementado na build 0.5

- Casca procedural industrial (tijolo, chapa metálica, teto, treliças, claraboias, iluminação quente e poeira).
- Faixa frontal do jogador e pista separadas por mureta contínua; colisão impede o jogador de passar para a pista.
- Quatro bonecos-alvo estáticos e não hostis; não patrulham nem atiram.
- Containers, caixotes, linhas/marcações selecionadas, dois gongos circulares e monitor meramente visual.
- Rifle procedural em primeira pessoa, óptica holográfica, luvas, recuo/recarga visual, ADS, lanterna e laser.
- HUD com bússola, integridade, contagem de alvos e munição; joystick e botões touch de disparo, corrida, recarga, ADS e luz/laser.

A pista ainda é um blockout, sem todos os postos e variedades de alvo previstos. O monitor não recebe impactos reais. Os bonecos, arma, materiais, iluminação, HUD e animações são simplificados; ainda não há tela de inventário/equipamento. A build não foi executada no APK original nem em telefone Android físico e não deve ser descrita como idêntica.

## Lógica futura do treinamento

- Cronômetro, pontuação por alvo/região, combo, decals/efeitos e indicador de impacto.
- Monitor com acertos/distância, munição infinita opcional e troca de armas/faca.
- Ao fim: painel com pontos, precisão, acertos por tipo e combo.
- No estande atual, manter bonecos-alvo estáticos e não hostis; bots não devem perseguir nem atirar no jogador.

## Visual, arma e interface — objetivos ainda em evolução

- Ampliar a variedade e escala da pista com referências observáveis, sem inventar dimensões do jogo original.
- Substituir o blockout dos bonecos por modelos próprios/licenciados de aparência mais próxima aos alvos de treino observados.
- Refinar proporções, materiais, mãos e animações da arma; ampliar fidelidade de HUD e controles touch.
- Implementar telas de inventário/equipamento somente com regras apoiadas pelas referências e decisões do projeto.

## Validação da build 0.5

`node --check` e `git diff --check` passaram. No Chromium com emulação touch horizontal 844×390: sem exceções JavaScript; joystick para cima aproximou até a divisória e não atravessou, para baixo recuou; disparo/recarga alteraram munição 30→29→30; ADS e luz/laser alternaram; em ADS, um boneco foi desativado e a contagem caiu 4→3; integridade permaneceu intacta. Há capturas locais de teste, mas nenhuma captura foi incluída no repositório público. Emulação não substitui teste em aparelho.

## Fases

| Fase | Estado |
|---|---|
| F1 · Casca | Blockout implementado; qualidade/fidelidade e desempenho ainda precisam evoluir. |
| F2 · Divisória e pista | Divisória, containers/caixotes, marcações e gongos parciais. Postos, passarela e composição completa pendentes. |
| F3 · Alvos e treinamento | Quatro bonecos fixos e desativação básica; cronômetro, placar e alvos variados pendentes. |
| F4 · Arma | Rifle/óptica, ADS, recuo simples, recarga visual, lanterna/laser; animações e fidelidade pendentes. |
| F5 · HUD/mobile | Bússola, integridade, munição e controles touch; telas de inventário/equipamento pendentes. |
| F6 · Polimento | Sem validação em Android físico, medição de FPS, áudio ou publicação validada nesta documentação. |

## Próximos passos

1. Validar a publicação no navegador após o workflow de Pages completar.
2. Continuar a melhoria visual da pista e dos modelos originais dos bonecos/arma.
3. Só então expandir telemetria do monitor, variedade de alvos e animações.
4. Testar no navegador de um telefone real e medir desempenho antes de declarar pronto.