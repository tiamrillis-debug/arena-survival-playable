# Plano — Estande de Treinamento (Mapa 001)

**Atualizado:** 13/12/2026. **Estado:** protótipo web build 0.8, parcial; não idêntico aos vídeos.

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

## Estado implementado na build 0.8

- Casca procedural industrial (tijolo, chapa metálica, teto, treliças, claraboias, iluminação quente e poeira).
- Faixa frontal do jogador e pista separadas por mureta contínua; colisão impede o jogador de passar para a pista.
- Quatro bots usam o modelo Soldado licenciado e levam o Mosin do jogador; patrulham lateralmente e caminham, agacham e pulam em ciclos procedurais, sem perseguir ou atirar no jogador.
- Containers, caixotes, linhas/marcações selecionadas, dois gongos circulares e monitor meramente visual.
- Mosin de GoldGryphon em primeira pessoa com mãos/luvas, recuo/recarga visual, ADS, lanterna e laser; cópias do mesmo modelo são posicionadas nas mãos dos quatro Soldados.
- HUD com bússola, integridade, contagem de alvos e munição; joystick e botões touch de disparo, corrida, recarga, ADS e luz/laser.

A pista ainda é um blockout, sem todos os postos e variedades de alvo previstos. O monitor não recebe impactos reais. As animações dos bots são procedurais: o rig ValveBiped do Soldado não corresponde ao rig Mixamo do `Strafing.fbx`. Materiais, iluminação e HUD ainda são simplificados; não há tela de inventário/equipamento. A build não foi executada no APK original nem em telefone Android físico e não deve ser descrita como idêntica.

## Comparação observacional com os vídeos

Foram analisados os quatro vídeos de referência disponibilizados no Drive. Eles mostram consistentemente câmera em primeira pessoa, galpão industrial amplo, divisória de alvenaria com topo de madeira na altura aproximada da cintura/peito e pista de tiro aberta com marcações e coberturas laterais. Os alvos são humanoides em escala real; vários trechos mostram bonecos estáticos e pelo menos um mostra deslocamento lateral simples. Não se observam disparos dos alvos contra o jogador. A arma e os acessórios variam entre os vídeos; a build mantém o Mosin escolhido pela usuária.

Na comparação direta com quadros extraídos dos quatro vídeos e uma captura local 1280×720 da build em jogo, correspondem FPS, separação das faixas, mureta de tijolo/madeira de cerca de 1,1 m, galpão industrial e alvos na pista. As referências também mostram passarelas/guarda-corpos laterais, trilhos, mais containers/entulho, corredor mais povoado e HUD mobile bem mais completa; esses elementos faltam ou estão simplificados na build. Os dummies de referência amarelo/laranja têm alto contraste, enquanto o Soldado licenciado desta build aparece escuro; a iluminação da build também ficou mais baixa que nos quadros. A caminhada, o agachamento e o pulo articulados foram acrescentados por solicitação, embora os vídeos mostrem sobretudo alvos imóveis ou deslizando. O Mosin é mantido porque foi o modelo de arma escolhido para esta build. A captura confirma a cena carregada, mas cenário, pose, iluminação e HUD ainda não equivalem ao jogo filmado; não há comparação executável com o APK nem teste em telefone físico.

## Validação da build 0.8

`node --check` e `git diff --check` passaram. Chromium headless com SwiftShader confirmou carregamento de Soldado/Mosin, quatro clones equipados, deslocamento lateral e ciclos de caminhada/agachamento/pulo. O raycast acertou e desativou um bot após três tiros; o reset repôs quatro, restaurou munição/pontuação e a integridade ficou cheia. O navegador compartilhado do sandbox não oferece WebGL; por isso, a execução 3D foi validada separadamente em Chromium/SwiftShader. Testes em dispositivo real e validação final de publicação continuam pendentes.

## Lógica futura do treinamento

- Cronômetro, pontuação por alvo/região, combo, decals/efeitos e indicador de impacto.
- Monitor com acertos/distância, munição infinita opcional e troca de armas/faca.
- Ao fim: painel com pontos, precisão, acertos por tipo e combo.
- Manter os quatro bots no lado deles da divisória, sem perseguição nem disparos contra o jogador; movimentação deve permanecer confinada à pista.

## Visual, arma e interface — objetivos ainda em evolução

- Ampliar a variedade e escala da pista com referências observáveis, sem inventar dimensões do jogo original.
- Refinar pose e qualidade visual dos modelos Soldado e da arma com comparação adicional às referências; manter os créditos CC BY 4.0 em `prototype/assets/ATTRIBUTION.md`.
- Refinar proporções, materiais, mãos e animações da arma; ampliar fidelidade de HUD e controles touch.
- Implementar telas de inventário/equipamento somente com regras apoiadas pelas referências e decisões do projeto.

## Validação da build 0.5

`node --check` e `git diff --check` passaram. No Chromium com emulação touch horizontal 844×390: sem exceções JavaScript; joystick para cima aproximou até a divisória e não atravessou, para baixo recuou; disparo/recarga alteraram munição 30→29→30; ADS e luz/laser alternaram; em ADS, um boneco foi desativado e a contagem caiu 4→3; integridade permaneceu intacta. Há capturas locais de teste, mas nenhuma captura foi incluída no repositório público. Emulação não substitui teste em aparelho.

## Fases

| Fase | Estado |
|---|---|
| F1 · Casca | Blockout implementado; qualidade/fidelidade e desempenho ainda precisam evoluir. |
| F2 · Divisória e pista | Divisória, containers/caixotes, marcações e gongos parciais. Postos, passarela e composição completa pendentes. |
| F3 · Alvos e treinamento | Quatro Soldados móveis não hostis, disparo e reset básicos; cronômetro, placar e alvos variados pendentes. |
| F4 · Arma | Rifle/óptica, ADS, recuo simples, recarga visual, lanterna/laser; animações e fidelidade pendentes. |
| F5 · HUD/mobile | Bússola, integridade, munição e controles touch; telas de inventário/equipamento pendentes. |
| F6 · Polimento | Sem validação em Android físico, medição de FPS, áudio ou publicação validada nesta documentação. |

## Próximos passos

1. Validar a publicação no navegador após o workflow de Pages completar.
2. Continuar a melhoria visual da pista, da pose procedural e do ajuste de arma nas mãos dos bots.
3. Só então expandir telemetria do monitor, variedade de alvos e animações.
4. Testar no navegador de um telefone real e medir desempenho antes de declarar pronto.
