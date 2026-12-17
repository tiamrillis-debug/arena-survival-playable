# Redesign do mapa — Arquipélago de Várzea

## Objetivo e linguagem visual

Evoluir o blockout do mapa de Ilha de Várzea para um arquipélago original de três massas terrestres, com grandes formas de relevo que alteram a silhueta e o horizonte. A imagem de referência orientou a leitura geral de um mapa de sobrevivência — costa, interior, passagens, água e variedade regional — sem copiar contornos, nomes, estruturas ou disposição de outro jogo.

## Geografia implementada

O mundo lógico continua com 10 × 10 km, dividido em 100 setores de 1 km². As áreas são calculadas pelos polígonos cartográficos, antes do recorte suave da costa e sem representar a área 3D exata:

| Massa terrestre | Área aproximada | Identidade do blockout |
|---|---:|---|
| Ilha principal | 61,79 km² | Costa assimétrica, baías, rios, Serra do Vigia, contrafortes e corredores centrais |
| Ilha meridional | 5,11 km² | Massa alongada de baixa altitude relativa, com colinas interiores e Reservatório Limoeiro |
| Ilha do sudeste | 3,16 km² | Dorso de relevo largo, cabeceira de ponte, Morro do Arco e Baía do Sudeste |

As três áreas são separadas por canais de água. O cálculo de terreno mantém as máscaras independentes em vez de preencher os vãos com terra.

## Relevo

O terreno combina quatro macroformas elípticas deformadas — Serra do Vigia, Planalto dos Contrafortes, Colinas da Ilha Meridional e Dorso da Ilha do Sudeste — com cristas, cumes arredondados, espigões secundários, vales e passes. Os maciços usam base ampla e núcleo elevado, de modo que a elevação se estenda por uma região legível, em vez de se resumir a picos isolados. A cadeia da ilha sul foi reposicionada para dentro da silhueta costeira; a baixada do reservatório fica afastada dos cumes para preservar uma clareira jogável.

## Travessias e navegação

Duas pontes elevadas conectam a ilha principal às duas ilhas menores. Cada travessia possui perfil de altura interpolado, tabuleiro, guarda-corpos e pilares. O perfil participa tanto da consulta de altura usada pela física quanto da regra de caminhabilidade; portanto, a ponte não é só um desenho no minimapa. Os extremos ficam em terra e os trechos centrais atravessam canais de água.

Os dados de rota usam polilinhas `path_m` explícitas. As duas travessias possuem `kind: "bridge"` e `bridge_id`; as rotas terrestres são amostradas pelo validador para não cruzarem o oceano. O minimapa mostra vias, pontes e identificadores numéricos dos POIs. O desenho não representa uma rede final levantada nem substitui teste de circulação de veículos.

## Conteúdo e dados canônicos

- 18 POIs, com coordenadas revisadas para ficarem em terra e setores recalculados.
- 100 setores com referências recíprocas entre `poi_ids` e `sector_ids`.
- 18 rotas no grafo conectado, incluindo duas pontes, cabeceiras e caminhos de ligação entre as regiões.
- Regras de spawn atualizadas para os tipos `bridgehead` e `island_highland`.
- Nome visual, manifesto, README e título do navegador atualizados para **Arquipélago de Várzea**.
- Rios e afluente redirecionados para a geografia revisada.

## Validação implementada

O validador `scripts/validate-world-data.mjs` agora confere áreas mínimas, limites, separação entre polígonos, POIs em terra e afastamento das bordas, setor correto e associação recíproca, caminhos terrestres sem pontos sobre água, travessias alinhadas com a geometria física, cabeceiras em terra, interseção das pontes com os canais e conectividade de todos os POIs no grafo.

Testes topográficos verificam dimensões das macroformas, perfis e vales entre os cumes, limites e determinismo das alturas. `npm test`, as verificações de sintaxe dos módulos alterados e `git diff --check` passaram nesta revisão. A página local abriu no navegador e os botões habilitaram; a cena de jogo permaneceu na etapa de preparação de terreno durante a observação, portanto a travessia visual em 3D não é declarada validada.

## Limites que permanecem

Este resultado é um **blockout procedural**, não arte final ou levantamento geográfico. A área da terceira ilha é menor que a principal, embora seja uma massa de 3,16 km² no espaço do protótipo. As estradas são propostas cartográficas; pontes e terreno têm geometria 3D, mas não há uma malha final de pavimento para toda a rede viária. O combate e a distribuição de inimigos continuam limitados aos sistemas já existentes. A cena não terminou de preparar o mundo na sessão de navegador local observada, então não se afirma teste de travessia visual interativa. Não há validação em Android físico.

## Critérios de aceite

- Três massas insulares separadas, com conteúdo próprio nas duas secundárias.
- Morros e planaltos em escala ampla que definem regiões, além dos cumes de detalhe.
- Duas travessias elevadas jogáveis e conectadas no grafo de rotas.
- POIs, setores e caminhos validados contra a costa do blockout.
- Suíte completa aprovada antes do push.
- GitHub Pages só considerada publicada depois de Actions concluir com sucesso e da URL pública ser testada.
