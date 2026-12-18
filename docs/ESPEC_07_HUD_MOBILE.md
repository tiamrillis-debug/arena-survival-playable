# ESPEC 07 — HUD mobile (layout de referência, botões semitransparentes)

Pedido (2026-12-18): HUD do celular com as mesmas posições de botões de um print
de referência do gênero (shooter mobile em primeira pessoa), botões redondos e
semitransparentes, e slots de arma mostrando a silhueta da arma que está em cada
slot. Arte e ícones próprios: o print serve só para layout e posição (convenções
comuns do gênero). Câmera sempre em primeira pessoa: **não existe botão de 3ª pessoa**.

Legenda: **[O]** observado no print · **[I]** inferido · **[D]** a definir.

## Requisitos

1. Posições em fração da tela (centro do botão), tamanhos em `vh`, para valer em
   qualquer celular deitado. Referência: Poco X5 Pro (2400×1080, ~915×412 CSS).
2. Botões redondos, fundo escuro com ~30% de opacidade, borda clara fina, ícone
   branco em traço; sem texto (exceto ações de contexto PORTA/VEÍCULO). **[O]**
3. Slots de arma: retângulo arredondado semitransparente com a silhueta branca da
   arma do slot; o slot em uso fica realçado (borda âmbar) e mostra munição
   `pente / reserva` e o modo de tiro (AUTO / TIRO ÚNICO). Slot vazio: sem
   silhueta, texto "VAZIO". Toque no slot = sacar / guardar (como antes). **[O]**
4. Silhuetas geradas dos próprios modelos 3D do jogo
   (`scripts/render-weapon-silhouettes.mjs` → `prototype/assets/hud/armas/<id>.png`),
   vista lateral, cano para a direita.
5. Layout salvo pelo editor de controles continua tendo prioridade; layouts salvos
   antes desta versão são descartados uma vez (senão o HUD novo não aparece). **[I]**
6. PC (mouse) não muda.

## Mapa de posições (centro, % largura × % altura)

| Elemento | Posição | Tamanho | Nota |
|---|---|---|---|
| Nome do jogo / objetivo (`#brand`, `#stats`) | canto sup. esquerdo | caixa compacta | [O] caixa no canto |
| Disparo esquerdo (`#fireLeft`, novo) | 20,5 × 16 | 23vh | [O] mesmo efeito do disparo |
| Bússola em fita (`#compass`) | 50 × 4 | 40% largura | [O] graus + N/NE/E… |
| Minimapa (`#mapHud`) | 57,75 × 17 | 18vh | [O] |
| Configurações (`#settingsTouch`) | 78,25 × 6 | 10vh | [O] |
| Disparo direito (`#fire`) | 88,25 × 13 | 24vh | [I] botão grande do canto |
| Correr (`#run`) | 76,25 × 20,5 | 10vh | [I] |
| Luz (`#lamp`) / Fôlego (`#breath`) | 81,5 × 35,5 / 92,5 × 34,5 | 12vh | [I] no lugar dos botões de inclinar (não temos inclinar) |
| Porta / Veículo (contexto) | 73,5 × 45,5 / 65 × 45,5 | 11vh | [I] só aparecem ao alcance |
| Mira ADS (`#aim`) | 96,25 × 52 | 11vh | [I] lugar do seletor de zoom |
| Pular (`#jump`) | 93 × 68 | 12vh | [O] |
| Recarregar (`#reload`) | 87,25 × 78 | 12vh | [O] |
| Agachar (`#crouch`) | 91 × 91 | 14vh | [O] |
| Slot arma 1 / arma 2 | 71,5 × 76,5 / 71 × 89 | 26×9vh | [O] |
| Slot pistola | 62,75 × 90,5 | 10vh redondo | [I] lugar do slot de granada |
| Vida + energia (`#bodyStatus`) | 50 × 97 | 21% largura | [O] barra fina embaixo |
| Joystick (`#stick`) | 19,5 × 69 | 21vh | [O] |
| Mochila (`#inventoryTouch`) | 9,25 × 91 | 13vh | [O] |
| Deitar, chat, voz, 3ª pessoa | — | — | não existem no jogo; espaço fica livre |

Munição avulsa (`#ammo`) some no celular: o número fica no slot em uso.

## Critérios de aceite

- No tamanho do Poco X5 Pro (915×412) nenhum botão se sobrepõe e todos ficam na tela.
- Cada slot mostra a silhueta da arma certa; ao trocar a arma do slot na mochila a silhueta muda.
- Disparo esquerdo e direito atiram (automáticas continuam atirando enquanto segura).
- Mochila aberta, mapa ampliado, modo construção e configurações escondem os slots.
- Nenhum botão de 3ª pessoa.
