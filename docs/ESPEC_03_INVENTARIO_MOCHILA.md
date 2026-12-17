# Especificação 03 — Inventário, mochila em grade e munição

Legenda: **[O]** observado (referência pública de jogos do gênero: print enviado pelo dono do projeto em 2026-12-17), **[I]** inferido, **[D]** a definir.

Regra de assets: a referência serve só para layout e mecânica. Ícones, nomes, cores e silhueta são próprios do Arena Survival.

## 1. Requisitos

1. Tela de inventário em painel único, estilo "equipamento à esquerda, recipientes à direita" [O].
2. Mochila com **módulos de volume**: cada recipiente (bolsos, colete, mochila) é formado por grades separadas; um item ocupa L×A células e só cabe inteiro dentro de um módulo [O].
3. A mochila de teste é grande o bastante para levar **todas as 19 armas, as 7 miras acopláveis**, carregadores e munição ao mesmo tempo [pedido].
4. O jogador pode **largar** qualquer item no chão; ele aparece no mundo e na coluna PRÓXIMO, de onde pode ser pego de volta [pedido].
5. Ao **entrar no jogo** (TREINAMENTO, MAPA ou CONSTRUÇÃO) e ao **renascer**, a mochila é recarregada com o kit completo [pedido]. Itens largados ficam no chão até a próxima entrada no jogo [I] (evita acumular cópias do kit a cada entrada).
6. Munição em três níveis [pedido]: **cartuchos soltos → carregador → arma**. A recarga (R) só troca carregadores que já têm munição; quem enche o carregador é o jogador, na mochila.
7. Tudo funciona no toque (Poco X5 Pro, paisagem) e no mouse [projeto].

## 2. Itens

| Tipo | Tamanho (L×A) | Dados |
|---|---|---|
| Fuzil / escopeta / metralhadora | 5×2 (precisão e metralhadoras 6×2, compactos 4×2) | munição na arma, mira acoplada |
| Pistola | 2×2 | carregador na arma, mira 1× |
| Carregador | 1×2 (pistola 1×1) | arma compatível, cartuchos/capacidade |
| Caixa de cartuchos | 1×1 | calibre, quantidade (pilha máx. 60; calibre 12: 30; .338: 20) |
| Mira 1×/2×/3× | 1×1 | id da mira |
| Luneta 4×/6×/8× | 2×1 | id da mira |
| Suprimento genérico | 1×1 | rótulo e quantidade |

Itens podem ser **girados** (L↔A) [O]. Ao soltar um item que não cabe na orientação atual, o jogo tenta girado [I].

## 3. Recipientes do kit

- BOLSOS: 4 módulos 1×1.
- COLETE TÁTICO: 6 módulos 1×2 + 2 módulos 2×2.
- MOCHILA DE EXPEDIÇÃO: módulos 10×6 empilhados (5 módulos) [I: dimensionado para o kit caber com sobra].
- Slots de arma: PRINCIPAL 1, PRINCIPAL 2, PISTOLA (pistolas só no slot PISTOLA; armas longas só nos principais).

## 4. Munição

- Armas de **carregador destacável**: AKM, M4, Carabina, HK G3, Honey Badger, RPK-16, LMG, Beretta PMX, SVD, AWM e as 5 pistolas. Cada arma usa o carregador do próprio modelo [I].
- Armas de **carga interna** (Mosin, Bolt Action 7.62, Romero, SPAS-12, SPAS animada): a recarga põe cartuchos soltos direto na arma.
- Calibres [I]: 7.62×54R (Mosin, SVD), 7.62×51 (HK G3, Bolt Action), 7.62×39 (AKM), 5.56×45 (M4, Carabina, LMG), 5.45×39 (RPK-16), .300 BLK (Honey Badger), .338 LM (AWM), 9×19 (pistolas e PMX), calibre 12 (escopetas).
- **Encher carregador**: tocar no carregador → ENCHER, ou arrastar a caixa de cartuchos para cima dele. Um cartucho a cada 0,12 s, consumindo as caixas do calibre [I]. **Esvaziar** devolve os cartuchos para caixas.
- **Recarregar (R)**: arma de carregador pega o carregador com mais cartuchos do inventário; o carregador tirado volta para a vaga do novo. Sem carregador com munição: aviso "SEM CARREGADOR CHEIO — ENCHA NA MOCHILA". Carga interna: põe cartuchos soltos até a capacidade.
- HUD: `na arma / reserva`, onde reserva = cartuchos em carregadores compatíveis (destacável) ou cartuchos soltos do calibre (interna).

## 5. Estados da interação

`fechado → aberto → (item selecionado | arrastando) → aberto`. Toque curto seleciona e mostra a barra de ações; no celular, segurar 0,22 s e arrastar move (deslizar rápido rola a lista); no mouse, arrastar move. Durante o arraste, R ou o botão GIRAR gira o item. Destinos de arraste: célula de grade, slot de arma (equipa/troca), coluna PRÓXIMO (larga), carregador (enche, se for munição do calibre), slot de arma com mira (acopla).

Ações por tipo: arma → EQUIPAR/GUARDAR, TIRAR CARREGADOR, TIRAR MIRA, GIRAR, LARGAR; carregador → ENCHER, ESVAZIAR, GIRAR, LARGAR; munição/mira/suprimento → GIRAR, LARGAR (mira: ACOPLAR na arma da mão).

## 6. Critérios de aceite

1. Ao entrar no jogo o inventário mostra as 3 armas nos slots e as outras 16 armas, as 7 miras, carregadores e cartuchos na mochila.
2. Um item nunca sobrepõe outro nem sai do módulo.
3. Largar um item tira o item da grade, cria um volume no chão e lista em PRÓXIMO; pegar devolve à primeira vaga livre.
4. Entrar de novo (voltar ao menu e iniciar) restaura o kit completo.
5. Disparar consome o carregador da arma; R com carregador vazio na mochila não recarrega; depois de ENCHER, R recarrega.
6. A mira acoplada vira item: tirar a mira devolve o item para a mochila; só miras presentes no inventário podem ser acopladas.
7. Painel usável em 915×412 (celular em paisagem) sem cortar os botões principais.

## 7. A definir

- [D] Peso por item e penalidade de movimento.
- [D] Persistência real no servidor (hoje o kit é de teste e recarrega na entrada).
- [D] Mochilas de tamanhos diferentes como loot.
