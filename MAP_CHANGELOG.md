## 1.60.0 — 19/12/2026

### Desempenho: memória de GPU (Lote 2) e submissão (Lote 3) do checklist

- **Texturas de bloco compartilhadas:** cada bloco do mapa embutia as mesmas texturas (telha, tijolo, rebocos, asfalto, atlas de árvores) e cada bloco carregado subia uma cópia própria para a GPU. Agora os blocos dividem um conjunto só, com contagem de referências (libera quando o último bloco que usa descarrega); o chão de cada bloco, que é único, continua próprio. Na amostra medida são ~21 MiB de cópia por bloco a menos na GPU, sem nenhuma mudança visual.
- **Biblioteca e móveis com teto de residência:** modelos da biblioteca de construção menos usados saem da memória (nunca os que estão colocados, no preview ou equipados) e as peças de móveis em RAM têm teto com recarga sob demanda. Preview de construção libera geometria/material a cada atualização em vez de acumular buffers.
- **Luneta enxuta:** o alvo de renderização da luneta só é alocado ao mirar pela primeira vez, e grama de perto, interiores e móveis não entram na imagem da luneta (resolução e ritmo da luneta iguais).
- **Menos travessia de cena:** as matrizes da cena são atualizadas uma vez por quadro em vez de a cada passada (principal, luneta, sombra); blocos longe e fora da vista são desligados inteiros em vez de testados malha a malha; sombra de bot além do alcance da sombra do sol sai do passe de sombra.
- Sem itens de custo visual (distâncias de streaming/LOD, MSAA, sombra, texturas e resolução da luneta iguais). KTX2, merge completo de blocos/vias, instancing de casas únicas entre blocos e LRU de casas/armas ficaram para rodada própria com teste visual (risco documentado). Validação local com sintaxe, harness de equivalência do compartilhamento/culling e medições estimadas; sem medição de CPU/FPS em aparelho nesta entrega — o reteste com painel + Gerenciador de Tarefas no mesmo trajeto é o veredito.

## 1.59.0 — 19/12/2026

### Desempenho: medir direito (Lote 0) e build/assets leve (Lote 1)

- **Painel de desempenho completo:** versão/build/commit, posição do jogador, bots acordados, escala adaptativa, preset/modo/pixelRatio e DPR corretos, p95/p99 de quadro/update/render/GPU/etapas e orçamento verde/amarelo/vermelho no painel e no JSON exportado (campos nulos fixos fora). Chamadas/triângulos por categoria (casas, blocos, vias, vegetação, móveis, bots, arma na mão) como teto sem frustum culling, atualizado 1×/s só com o painel ligado.
- **Teste de equivalência versionado:** `tests/equivalencia/cpu-fases.test.mjs` (54.561 verificações de colisão/LOS/altura/mixer contra o código antigo embutido, 0 divergências) — antes vivia fora do repositório.
- **Biblioteca de modelos leve no site:** pipeline por classe na publicação (textura ≤1K, WebP, Meshopt e decimação com erro máximo de 0,3% acima do teto de triângulos da categoria, nunca em modelo com skin). As árvores importadas que pesavam dezenas de MB num clique (pinheiro A: 99 MB) caem para poucos MB; originais intactos no repositório.
- **Soldado enxuto:** animações que o jogo não usa fora da cópia publicada (41 → 21 clipes, incluindo os de zumbi), com Meshopt — antes o soldado servido era maior que o original do repositório.
- **Móveis comprimidos, vegetação em WebP e duplicações fora:** móveis com Meshopt, texturas PNG de vegetação/terreno em WebP nas mesmas dimensões, e Mosin/soldado/carabina servidos uma vez só (a cópia tratada). Guarda em todo o pipeline: se não encolher, mantém o original; modelo da biblioteca acima de 12 MB após o pipeline aborta o deploy.
- Sem itens de custo visual (distâncias, MSAA, sombra e tetos de textura do jogo iguais; decimação só na biblioteca de construção, com erro limitado). Validação local com pipeline sobre amostras reais e teste de equivalência; sem medição de CPU/FPS em aparelho nesta entrega — o reteste com painel + Gerenciador de Tarefas no mesmo trajeto é o veredito.

## 1.58.0 — 19/12/2026

### Desempenho: plano robusto de CPU sem perda visual (fases A a F)

- **Casas do anel médio desenhadas juntas:** casas repetidas entre 45 e 160 m viram um desenho por material (antes cada uma custava 6–12 chamadas); perto, interior, porta e loot iguais. Casa longe dentro de bloco perto usa o nível leve, vidro/interior fora do desenho distante e casa média não projeta mais sombra fora do alcance útil.
- **Resolução dinâmica corrigida:** no AUTO ela agora reduz de verdade sob carga (antes não reduzia pixel nenhum em telas comuns), com piso de 0,85× e teto de pixels; preset explícito não muda. Sombra redesenhada sob demanda com teto de taxa, correção de cor e saída fundidas num passe só, brilho (bloom) mais barato e ambiente refeito com metade da frequência.
- **Colisão do jogador enxuta:** consultas só olham colisores ao alcance, altura do terreno uma vez por ponto, empurrão sem alocar memória e nada recalculado com o jogador parado — equivalência testada (50 mil verificações sintéticas + 12 mil em cena realista, sem divergência de comportamento).
- **Bots, arma na mão e HUD:** animação de bot a 40–70 m a ~18 Hz, arma na mão sem travessia forçada da cena, coleta de loot por índice espacial e HUD sem escrita repetida.
- **Painel de desempenho sem lacunas:** chamadas da luneta separadas das principais, tempo de carga de bloco, tempo de GPU incluindo a luneta e luneta com teto de 448² em todos os presets.
- **Streaming sem pico:** posicionar casa não atravessa mais a cena inteira por casa, bloco longe não reconstrói a grama e interiores/LOD atualizam em ritmo escalonado.
- Sem itens de custo visual (distâncias, MSAA, sombra e texturas iguais). Validação local com testes de equivalência e sintaxe; sem medição de CPU/FPS em aparelho nesta entrega — o reteste no PC (Gerenciador de Tarefas + painel) e no celular é o veredito.

## 1.57.0 — 19/12/2026

### Interface: botões de arma do PC no mesmo visual do celular

- **Slots compactos no canto inferior direito:** no PC, as armas saem dos três cartões laranja gigantes no topo da tela e passam para a mesma lógica do celular — slot principal maior em cima, dois menores embaixo (pistola e segunda principal), fundo escuro translúcido, silhueta branca da arma, munição e destaque dourado na arma na mão.
- **Mesma funcionalidade:** teclas 1/2/3 e clique no slot continuam trocando/guardando a arma; a munição segue atualizando só quando muda. A caixa de munição separada do canto sai no PC, porque o slot já mostra a munição, como no celular.
- **Minimapa reposicionado:** sobe para acima dos slots, sem sobreposição. No celular, nada muda.

## 1.56.0 — 19/12/2026

### Desempenho: plano de CPU sem perda visual (fases 0 a 5)

- **Painel de desempenho sem F3:** nas configurações (⚙), botões **DESEMPENHO** e **EXPORTAR DESEMPENHO (JSON)** mostram FPS, tempos por sistema (jogador, bots, HUD, streaming, render), preset e resolução interna, no PC e no celular. Desligado por padrão.
- **Menos trabalho repetido a cada quadro:** o jogo não salva mais o inventário nem reescreve o HUD das armas quando nada mudou; bússola, mira, câmera e minimapa só atualizam quando o valor muda; tarefas secundárias pesadas (minimapa, prompts, vegetação) têm orçamento por quadro, sem atrasar bots e combate; prompts de porta/busca usam índice espacial.
- **Cena parada não recalcula posição:** blocos do mapa, vias, vegetação e casas têm matrizes fixas; o nível de detalhe das casas é avaliado em ritmo escalonado em vez de a cada quadro.
- **Colisão e visão dos bots mais baratas:** consultas de colisão com índice numérico sem varrer todos os blocos nem alocar memória; linha de vista dos soldados com uma consulta por checagem (mesmos pontos de amostragem, equivalência testada); animação de bot médio (25–70 m) a 30 Hz.
- **Sombra enxuta:** interior, vidro e miudezas não projetam mais sombra; sombra de casa, muro, poste e árvore igual.
- **Streaming sem pico:** inícios de carga de bloco espaçados entre quadros e grama de perto sobe só o trecho usado do buffer.
- Sem perda visual por construção; itens com custo visual ficaram fora. Validação local com testes de equivalência (colisão/LOS/prompts); sem medição de FPS em aparelho nesta entrega — o painel novo serve para medir no PC e no celular.

## 1.55.1 — 19/12/2026

### Correção: câmera dentro do corpo ao sacar arma

- **Mãos fora da compressão Meshopt na publicação:** na 1.54.0 as mãos foram quantizadas junto com as armas e o jogo, que ajusta a manga/braço assumindo as medidas locais do modelo em metros, calculava um braço 3× maior — ao sacar qualquer arma, a bola do cotovelo cobria a tela. Agora as mãos publicadas só passam por teto de textura 2K e WebP (3,33 MB → ~1,5 MB), sem quantização; as 19 armas seguem leves como na 1.54.0 e nenhum código do jogo mudou.

## 1.55.0 — 19/12/2026

### Desempenho: casas e blocos do mapa leves no site publicado

- **Construções da Vila de 63 MB para ~19 MB no site:** na publicação, os modelos das casas (138 arquivos, 66 MB → 19 MB) e os blocos do mapa (128 arquivos, 51 MB → 31 MB) passam por compressão Meshopt da geometria, sem perda visual e com os originais intactos no repositório. As vias já vinham comprimidas do export. Baixar e abrir a Vila Esperança pesa bem menos, principalmente no celular.
- **Casas longe desenhadas juntas:** em bloco distante, as casas repetidas do mesmo tipo e pintura viram um desenho só por material (antes cada casa distante custava 6–12 chamadas de desenho). Perto, nada muda: colisão, portas, loot, interior e sombra iguais.
- **Casa parada não recalcula posição:** as matrizes das construções ficam fixas, sem trabalho repetido a cada quadro.
- Medido no pipeline local sobre os arquivos reais; sem medição de FPS em aparelho físico nesta entrega. Decimação dos prédios grandes foi testada e descartada por enquanto: a geometria é de caixas e esquadrias e a redução ficou em ~2% com risco visual.

## 1.54.0 — 19/12/2026

### Desempenho: armas leves no site publicado e kit pré-carregado

- **Armas de 196 MB para ~20 MB no site:** na publicação, as 19 armas e as mãos passam por teto de textura de 2K, texturas em WebP, compressão Meshopt da geometria e decimação das 5 armas de geometria excessiva (SVD, AWM, G17, Beretta PMX e SPAS-12, de 42–81 mil para ~20–24 mil triângulos). A pistola de serviço cai de 75 MB para ~2,5 MB e a G17 de 17 MB para ~1,4 MB. Os modelos originais continuam intactos no repositório; só a cópia publicada é aligeirada.
- **Limiar de leveza do build de 20 MB para 4 MB:** os demais modelos pesados também têm a textura reduzida na cópia publicada, sem tocar nos originais.
- **Kit equipado pré-carregado:** as armas dos slots carregam em segundo plano ao abrir o jogo (e ao resetar o kit ou atribuir uma arma a um slot), sem travar a entrada; sacar a arma pela primeira vez não paga mais o download no meio da partida.

## 1.53.1 — 19/12/2026

### Correções da Fase 2 (revisão do patch)

- **Bot que dormia não teleporta ao acordar:** o tempo acumulado enquanto o soldado estava longe (>150 m) agora tem teto; antes, ao aproximar, ele podia dar um salto de uma vez.
- **Interior de casa:** o registro de paredes internas agora é limpo quando o bloco do mapa descarrega (antes acumulava a cada recarga) e a distância é medida até a borda da construção, para o interior não sumir com o jogador dentro de prédio grande.

## 1.53.0 — 19/12/2026

### Desempenho: CPU e desenho sem perder qualidade gráfica (Fase 2)

- **Colisão só perto de você:** andar, subir, parkour, encostar a arma, bots e linha de vista consultavam milhares de caixas de colisão a cada quadro. Agora usam o índice de células de 32 m e olham só as caixas próximas, e o teste de colisão não cria mais objetos temporários (equivalência conferida em 200 mil casos sintéticos, sem divergência).
- **Bots longe dormem:** soldado a mais de 150 m não desenha nem anima; entre 70 e 150 m a IA roda poucas vezes por segundo, escalonada; a linha de vista é reaproveitada por ~0,1 s. Perto e em combate, nada muda.
- **Interior de casa fora do desenho da rua:** paredes internas das construções novas não desenham vistas de longe nem projetam sombra; voltam ao aproximar.
- **Tiro mais barato:** a balística testa só os alvos perto da trajetória (grade espacial) em vez de todos os meshes da cena a cada subpasso, e a lista de alvos é refeita quando um bloco do mapa carrega ou descarrega — tiro não atravessa mais casa recém-carregada.
- **Céu e neblina sem engasgo:** o céu físico desenha por último (a placa descarta o que está atrás dos prédios) e a cor da neblina é calculada da hora do sol, sem a leitura síncrona da GPU que travava o quadro a cada ~20 segundos.
- **Blocos do mapa sem recarregar na fronteira:** histerese de ~30 m no streaming evita recarregar o bloco ao andar na borda entre detalhado e leve.
- Sem medição de FPS em aparelho físico nesta entrega; a validação foi de código, equivalência e testes do projeto. Merge de estáticos ficou para rodada seguinte, com teste visual.
- Correção de publicação: o validador do projeto foi atualizado para o novo cache de alvos (o primeiro deploy da 1.53.0 parou nesse gate).

## 1.52.0 — 19/12/2026

### Desempenho: correções rápidas sem perder qualidade gráfica (Fase 1)

- **Gráficos AUTO no celular:** o botão dizia AUTO (MÉDIO), mas o jogo rodava em BAIXO por dentro — e ciclar até o AUTO ligava o MÉDIO com um erro que desenhava a cena duas vezes por quadro. Agora o AUTO no celular é BAIXO de verdade (o que já rodava), o rótulo mostra o preset real e a resolução adaptativa funciona. MÉDIO/ALTO continuam disponíveis no botão.
- **Luzes do Treinamento fora do mapa:** as 4 luzes do estande, a lanterna desligada e o clarão do tiro não entram mais no cálculo de luz de cada pixel da Vila Esperança.
- **Casas carregam só o detalhe necessário:** bloco longe baixa só o modelo leve da casa; bloco perto baixa os níveis detalhado e médio. Antes os três níveis de todas as casas num raio de 540 m entravam na memória já no início.
- **Sombras mais baratas:** ruas, calçadas e pontes não projetam sombra e o mapa de sombras redesenha em quadros alternados (MÉDIO/ALTO), sem congelar a sombra de quem se move.
- **Menos carregamento duplicado:** cada arquivo de árvore do Treinamento baixa uma vez só; a lista de pontos de loot do mapa fica em cache.
- **Bots da Vila dentro da Vila:** os 60 soldados do Mapa agora nascem nos pontos de interesse do mapa em que você está; na Vila Esperança eles não caem mais fora do mapa 2 × 2 km.
- Sem medição de FPS em aparelho físico nesta entrega; a validação foi de código e testes do projeto.

## 1.51.0 — 18/12/2026

### Bots reaparecem ao reentrar no Mapa

- O grupo hostil do Mapa aumentou de 6 para 60 soldados: seis perto da entrada e 54 distribuídos em grupos pelos 18 POIs, com posições escolhidas em terra.
- Ao entrar novamente no Mapa, os soldados derrotados voltam. Cadáveres e saque ainda dentro do período de persistência continuam disponíveis. O Treinamento e o modo Construção não mudam.

## 1.50.0 — 17/12/2026

### Noite mais escura e lanterna sem laser

- A noite ficou bem mais escura. A luz do céu caiu de 0,20 para 0,12 e o luar de 0,22 para 0,18. A exposição da câmera não sobe mais à noite (subia 45%). O brilho avermelhado do céu depois do pôr do sol apaga quase todo, e a neblina noturna ficou mais escura. Nas capturas de teste, uma cena das 23h ficou com cerca de 30% do brilho anterior. Ainda dá para ver as silhuetas das casas e dos postes, mas para enxergar detalhes é preciso usar a lanterna.
- A lanterna (F ou botão) não acende mais o laser vermelho; agora é só luz.

## 1.49.0 — 17/12/2026

### Vila Esperança: janelas transparentes

- O vidro das janelas vinha do Blender opaco, quase preto. Agora é transparente dos dois lados: quem está dentro da casa vê a rua, e quem está fora vê o interior.
- O vidro não projeta sombra, então a luz do sol entra pela janela.
- Novo teste: todo vidro do mapa carregado é transparente e visível dos dois lados.

## 1.48.0 — 17/12/2026

### Vila Esperança: asfalto e portas

- **Asfalto:** as ruas e a rodovia tinham saído do Blender com a face virada para baixo. O jogo mostrava o chão por baixo, borrado, e só a lateral da pista aparecia, como uma linha preta. Agora a malha é desvirada ao carregar: aparecem o asfalto, as faixas brancas e a faixa amarela, com um detalhe de asfalto de perto.
- **Portas:** cada vão de porta das casas, galpões e do posto policial ganhou uma porta de madeira (273 no mapa). Ela abre e fecha com **E** no PC, ou tocando no aviso **ABRIR PORTA** / no botão **PORTA** no celular. Fechada, ela bloqueia a passagem; aberta, gira para dentro da casa. A porta continua do jeito que você deixou quando o bloco sai e volta.
- **Entrar nas casas:** o jogador agora sobe andando degraus de até 44 cm. Antes, o piso das casas (40 cm acima do chão) barrava a entrada mesmo com o vão aberto. A colisão das paredes ao lado do vão também ficou 15 cm mais curta de cada lado, para passar sem enroscar no batente.
- A grama de perto fica a 75 cm das paredes, para não atravessar para dentro das casas.
- Novos testes: porta fechada bloqueia, porta aberta deixa entrar e asfalto com a face para cima.

## 1.47.0 — 17/12/2026

### Vila Esperança: grama de perto

- Tufos de grama 3D em volta do jogador nos campos da Vila Esperança, balançando com o vento.
- A grama só nasce onde o chão é campo verde. Não aparece em ruas, pontes, pisos de casas nem na água.
- A cor de cada tufo segue a cor do chão embaixo dele, e a mesma posição sempre gera a mesma grama.
- O raio depende da qualidade gráfica: 20 m no baixo, 28 m no médio e 40 m no alto. A grama fica mais rala na borda do raio, sem uma linha onde ela acaba.
- Novos testes: a grama aparece em volta do jogador e nenhum tufo fica em rua, casa ou água.

## 1.46.0 — 17/12/2026

### Região 1: Vila Esperança, o primeiro mapa feito no Blender

- Novo botão **VILA ESPERANÇA** no menu inicial (ou `?mapa=blender` no endereço). Ele abre a Vila Esperança, uma área de 2 × 2 km com:
  - a vila (igreja, mercado, escola e casas com interior);
  - um posto de combustível e um posto policial na ponte;
  - uma fazenda com silo, uma serraria, o morro da antena, uma lagoa, um rio e florestas.
- O mapa vem em 64 blocos de 250 m:
  - completos no bloco do jogador e nos vizinhos;
  - versão leve até 540 m;
  - descartados depois disso.
  - A neblina esconde a borda.
- Colisões:
  - As caixas de colisão do Blender giram em Y.
  - Paredes e portas das casas funcionam, e dá para subir nos pisos.
  - A borda do mapa bloqueia.
  - Água funda bloqueia, porque ainda não há natação.
- O chão ganha um detalhe de grama de perto.
- Minimapa gerado a partir do próprio mapa, com os nomes dos lugares (`scripts/render-map-minimap.mjs`).
- Os 120 pontos de loot do Blender ficam disponíveis no código (`mapState.lootPoints`), mas ainda não geram itens.
- O botão MAPA continua abrindo o Arquipélago de Várzea.
- Não testado em Android físico.
## 1.45.0 — 17/12/2026

### Redesign jogável do Arquipélago de Várzea

- A máscara de terreno agora forma três massas terrestres separadas — principal, meridional e sudeste — com áreas cartográficas aproximadas de 61,79 km², 5,11 km² e 3,16 km² dentro do mundo lógico de 10 × 10 km.
- Quatro macroformas de relevo criam massas largas de morros/planaltos; a cadeia da ilha sul foi reposicionada para dentro da costa e a terceira ilha recebeu um dorso próprio.
- Duas pontes elevadas têm malha, guarda-corpos e pilares; os perfis entram na consulta de altura e na caminhada, conectando a ilha principal às duas ilhas secundárias sem preencher os canais ao nível do terreno.
- O conjunto foi ampliado para 18 POIs; coordenadas que estavam na água foram corrigidas, setores recalculados e os 100 setores voltaram a apontar para os POIs corretos.
- As rotas passaram a usar polilinhas explícitas. As duas pontes são rotas tipadas como travessia; estradas antigas que atravessariam canais foram substituídas por conexões entre cabeceiras.
- O minimapa acompanha os novos caminhos, desenha as pontes e identifica POIs por número. Rios e afluente foram redirecionados para permanecer sobre a geografia revisada.
- O nome visual e os documentos da demo passam a usar “Arquipélago de Várzea”.
- O validator verifica pontos em terra, separação entre ilhas, setores correspondentes, rotas terrestres sem cruzar água, conectividade do grafo e extremos das duas pontes.

#### Limites de verificação

Este é um blockout procedural original, guiado pela leitura geral da referência, não uma cópia nem arte final. A validação automatizada é obrigatória antes da publicação; avaliação 3D interativa depende de navegador com WebGL habilitado. Não testado em Android físico.

## 1.44.0 — 17/12/2026

### Velocidade de caminhada e voo

- A velocidade base de caminhada passou de `3.3` para `30`, igualando a velocidade de voo horizontal anterior.
- A velocidade horizontal de voo passou de `30` para `150`, cinco vezes a velocidade anterior.
- A velocidade vertical de voo passou de `24` para `120`, também cinco vezes a anterior.
- O modo Construção deixou de usar um valor separado de `10` e passou a respeitar a mesma velocidade base do personagem.

## 1.43.0 — 17/12/2026

### Mira ADS no botão direito

- Corrigido o botão direito do mouse para abrir a mira ADS enquanto uma arma estiver na mão.
- Ao soltar o botão direito, a mira retorna ao modo normal.
- O menu de contexto do navegador é bloqueado durante a partida para não interromper o controle.
- A causa era a ausência de qualquer listener para `button === 2`; a função `setAim()` existia, mas só era acionada pelo teclado, pelo botão visual e pelo touch.

## 1.42.0 — 17/12/2026

### Correção do saque de arma no modo Construção

- Corrigido o caso mostrado no print em que o slot MOSIN ficava ativo no modo Construção, mas a arma permanecia invisível.
- A raiz da arma agora fica visível sempre que existe uma arma efetivamente sacada (`weaponCarryState === 'held'`), inclusive no modo Construção.
- A arma continua oculta quando está guardada ou enquanto uma peça de construção está sendo posicionada.

## 1.41.0 — 17/12/2026

### Correção de visibilidade ao sacar armas pelos slots

- Corrigido o estado visual da arma em primeira pessoa ao clicar nos slots rápidos ou nos slots do inventário.
- `refreshCarriedWeaponVisual()` agora sincroniza a raiz do grupo da arma com o modo atual: a arma reaparece em Treinamento/Mapa e continua guardada durante a Construção ou a colocação de peças.
- A causa era a visibilidade do grupo raiz permanecer falsa após o fluxo de Construção, enquanto o clique atualizava apenas os filhos (`proceduralGun`, `rifleModel` e mãos); por isso a arma podia estar corretamente equipada, mas invisível no render.

## 1.40.0 — 17/12/2026

### Carregamento progressivo antes do Mapa

- A entrada em MAPA/CONSTRUÇÃO agora mostra uma tela de carregamento antes da preparação do mundo, com porcentagem baseada nas linhas de terreno e nas células de vegetação processadas.
- A geração da grade de terreno e a enumeração das árvores foram divididas em lotes que cedem frames ao navegador, evitando que o overlay fique invisível enquanto o thread principal está ocupado.
- O jogo só libera os controles depois que terreno, vegetação e assets de vegetação terminaram; falhas removem a cena temporária e permitem tentar novamente.
- A validação em Android físico e o E2E interativo do clique em MAPA ainda estão pendentes.

## 1.39.0 — 16/12/2026

### Fase 2.3 — resolução de penetração em OBB

- Criada `resolveCircleObb`, que calcula a menor saída de uma cápsula circular penetrando em um OBB, inclusive com rotação de 90 graus e quando o centro está dentro da parede.
- O movimento do jogador agora aplica até quatro passagens de depenetração para resolver colisores empilhados e casos extremos após carga de save ou deslocamento grande.
- A resolução usa a mesma geometria rotacionada do bloqueio horizontal, evitando o desencaixe axis-aligned que deixava o jogador preso ou apoiado dentro da parede.
- Adicionados testes para penetração interna e OBB rotacionado.

## 1.38.0 — 16/12/2026

### Fase 3.4 — escadas físicas e suporte entre níveis

- Escadas agora usam seis colisores OBB, um por degrau, com altura progressiva e orientação compatível com a rotação da peça.
- O collider de cada degrau é caminhável e bloqueia atravessamento lateral conforme a geometria do degrau.
- A validação estrutural passou a exigir que uma escada tenha dois pisos conectados em níveis diferentes, cobrindo origem e destino.
- A inferência determinística de conexões seleciona os pisos inferior e superior mais próximos dentro do limite estrutural.
- Foram adicionados testes para rejeitar escada sem destino, aceitar escada entre níveis e inferir as duas conexões.

## 1.37.0 — 16/12/2026

### Fase 2/3 — movimento subdividido, parkour e grafo de construção

- O deslocamento horizontal do jogador agora é subdividido em passos curtos e cada subpasso consulta a cápsula contra os colisores OBB, evitando atravessar paredes em corrida ou baixa taxa de quadros.
- O espaço do parkour passou a usar os colisores rotacionados e o destino só é aceito depois da verificação de todos os pontos do arco, incluindo o volume do jogador.
- O grafo estrutural agora infere conexões espaciais determinísticas para mapas antigos e presets, valida conexões ao importar e aplica a mesma validação ao colocar estruturas.
- O preset de casa 8×8 é conectado antes da validação, rejeitando a estrutura se houver peça sem suporte.
- O carregamento de construções antigas preserva as peças e completa conexões possíveis antes de emitir diagnóstico para estruturas ainda incompletas.

Ainda permanecem para a conclusão integral das Fases 2/3: resolução geométrica de penetração em casos extremos, validação física detalhada de escadas por degrau, continuidade mínima de paredes e testes visuais/touch em dispositivo real.

## 1.36.0 — 16/12/2026

### Fase 2 — domínio físico comum e suporte estrutural inicial

- Criado o domínio puro de OBB com rotações válidas em quartos de volta, teste de sobreposição, interseção cápsula/OBB e sweep subdividido contra tunneling.
- Criado o catálogo compartilhado de volumes para fundação, paredes, aberturas, portas, janelas, escadas, tetos, player, bots e veículos, com dimensões, collider, suporte, caminhada, cobertura e material.
- Criada a validação pura da cadeia estrutural para detectar conexões ausentes, paredes órfãs, portas/janelas sem parede compatível, tetos sem suporte e escadas sem piso.
- O modo Construção passou a usar o OBB comum para espaço ocupado e os metadados do catálogo nos colisores renderizados.
- O movimento do jogador passou a consultar a interseção cápsula/OBB, mantendo o comportamento de colisão alinhado às peças rotacionadas.
- Adicionado `scripts/test-physics-domain.mjs` aos gates de validação dos dois repositórios.

Esta unidade não declara concluídas ainda as fases de tunneling em runtime, parkour completo, integridade de estruturas importadas, escadas físicas por degrau ou preset de casa; elas continuam como próximas tarefas da Fase 2/3.

## 1.35.0 — 16/12/2026

### Fase 1 — save determinístico de munição e gate de recuperação

- `weaponAmmo` passou a ser a fonte canônica por arma; `ammoReserve` permanece somente como reflexo de compatibilidade da arma equipada.
- Atualizações legadas que alteram apenas `ammoReserve` são migradas para `weaponAmmo` sem criar duas reservas independentes; em conflito explícito, o bloco canônico vence.
- Saves antigos sem `weaponAmmo` migram a reserva única para a arma equipada, preservando slots válidos.
- Limites de carregador e reservas negativas/acima da capacidade são normalizados.
- O teste local agora cobre save novo, migração legada, três slots, recarga parcial, conflito de fontes, backup, backup corrompido, fallback, autosave/flush e storage indisponível.
- Validadores de protótipo, editor, mundo e escopo passaram nos repositórios principal e jogável.

## 1.34.0 — 15/12/2026

### Mapa do Blender, mãos e carabina do Blender e ciclo de dia e noite

- Mapa do Blender:
  - O mapa feito no Blender pode substituir o procedural, carregado em blocos `.glb` de 250 m por distância: versão completa perto, versão leve longe, e o resto é descartado (`prototype/world/map-chunks.js`).
  - A altura do chão sai das malhas `GROUND_*` e as colisões, das caixas `COL_*`.
  - Sem `prototype/assets/map/manifest.json`, o jogo usa o mapa procedural.
  - Formato de exportação: `docs/MAPA_BLENDER_EXPORTACAO.md`.
- Mãos e carabina do Blender:
  - Mãos com dedos articulados e uma carabina com red dot, ambos feitos no Blender, numa câmera própria de FOV 58°. A arma não atravessa paredes.
  - A mira alinha o red dot ao centro da tela.
  - Recuo, balanço ao andar e correr, clarão do cano, e troca de carregador na recarga.
  - Formato: `docs/MAOS_ARMA_BLENDER_EXPORTACAO.md`.
- Ciclo de dia e noite:
  - Um dia completo dura 48 minutos reais. O sol nasce no leste às 6h e se põe no oeste às 18h.
  - Céu, neblina, luz ambiente, água e correção de cor acompanham a hora. À noite há lua e estrelas.
  - A hora aparece na bússola e fica salva no aparelho. **N** avança 1 hora (teste).
- `scripts/test-blender-assets.mjs` testa os blocos e as mãos.
- Não testado em Android físico.

## 1.33.0 — 15/12/2026

### Etapa 2 do plano gráfico: terreno e natureza (reserva até o mapa do Blender)

- Terreno em blocos de 1 km com LOD (`prototype/world/terrain.js`), grade de 15,6 m perto do jogador (antes 62,5 m). A física usa a mesma grade e a mesma diagonal dos triângulos da malha mais detalhada.
- Material do terreno com camadas de grama, terra, rocha e areia, projeção lateral nas encostas e duas escalas por textura para esconder repetição. Texturas originais geradas por `scripts/generate-terrain-textures.py`.
- Vila, posto, galpão, depósito e checkpoint da região 1 km voltaram ao mapa, sobre platôs nivelados no relevo. Vias com textura e sem piscar sobre o terreno.
- Vegetação (`prototype/world/vegetation.js`): árvores com modelo 3D perto e impostor longe, arbustos, samambaias, pedras e tufos de grama com vento, distribuídos por altura, inclinação, umidade e distância das vias.
- Rio desenhado com amostras a cada 8 m, para não flutuar sobre morros.
- Pendente: árvores sem colisão; medir memória e FPS em Android físico.

## 1.32.0 — 15/12/2026

### Etapa 1 do plano gráfico: luz, céu e pós-processamento

- Three.js 0.160 passa a ser servido do próprio repositório (`prototype/vendor/three/`), sem depender da CDN.
- Novo módulo `prototype/render/graphics.js`: céu físico no mapa, iluminação ambiente (IBL) gerada a partir do céu, neblina exponencial com a cor do horizonte e sombra do sol que acompanha o jogador.
- Pós-processamento: correção de cor, vinheta, FXAA no Médio e MSAA + bloom leve no Alto.
- Presets **AUTO / BAIXO / MÉDIO / ALTO**: botão GRÁFICOS no menu inicial ou tecla G. O AUTO escolhe Médio no celular (Baixo em aparelhos com até 3 GB ou 4 núcleos) e Alto no computador.
- A água recebe neblina, tone mapping e reflexo do céu em ângulo raso.
- `scripts/capture-views.mjs` tira capturas de câmeras fixas para comparar antes e depois de cada etapa.
- Não testado em Android físico; validado em Chromium com renderização por software.

## 1.31.4 — 14/12/2026

### Mouse capturado no modo Construção

- O modo Construção voltou a iniciar o Pointer Lock no desktop, permitindo mover a câmera com o mouse como antes.
- Pressionar **Esc** libera o cursor; clicar novamente no mundo recaptura o mouse sem bloquear o painel de construção.

## 1.31.3 — 14/12/2026

### Correção de exibição do painel de construção

- Restaurada a regra `display:flex` do painel `#buildTools` no modo Construção; dropdowns e botões voltam a ficar visíveis e clicáveis no desktop.

## 1.31.2 — 14/12/2026

### Correção do mouse e pré-visualização

- O mouse do desktop agora move a câmera no modo Construção por arraste no mundo, sem recapturar o cursor e sem bloquear o painel.
- O painel recebeu o botão clicável **PRÉ-VISUALIZAR**; o preview pode ser ativado/desativado sem impedir a confirmação da peça.
- O painel e seus controles receberam prioridade explícita de eventos (`pointer-events` e camada visual), evitando que o canvas intercepte os cliques.

## 1.31.1 — 14/12/2026

### Correção de usabilidade no desktop

- O modo Construção não solicita mais Pointer Lock nem fullscreen no navegador do computador, mantendo o cursor disponível para dropdowns, botões e seleção de peças.
- Pointer Lock continua reservado aos modos Treinamento e Mapa, onde a mira em primeira pessoa precisa dele.

## 1.31.0 — 14/12/2026

### Editor de construção modular

- Removidos os botões legados CASA, RUA e CERCA; o modo Construção agora usa dropdowns por categoria para piso, parede, parede para porta, parede para janela, porta, janela, teto e escada.
- Implementados catálogo de peças com IDs estáveis, grade de 2 m, rotação em 90°, níveis verticais, preview translúcido, validação de terreno/colisão e mensagens de estado.
- As peças individuais são renderizadas como módulos combináveis e registram colisores no mapa; portas/janelas preservam vãos, escadas e pisos não bloqueiam o jogador.
- Adicionados seleção por clique, remoção da peça selecionada, histórico de undo e exportação versionada V2. Rascunhos V1 são migrados sem apagar a chave antiga.

## 1.30.0 — 14/12/2026

### Correção de câmera e renderização no modo Construção

- O loop de câmera agora calcula a altura do terreno também no modo Construção; antes a câmera ficava em Y=0, abaixo da ilha, exibindo o oceano e as faces inferiores do terreno.
- O painel de ferramentas foi deslocado para baixo do cabeçalho para não cobrir a identificação do modo nem os indicadores.

## 1.29.0 — 14/12/2026

### Correção do modo Construção

- O painel de ferramentas foi movido para o HUD do jogo; antes ele ficava dentro da tela inicial e desaparecia ao entrar no editor.
- Casas, ruas e cercas agora são posicionadas à frente do jogador, evitando nascer dentro da câmera ou sobre o jogador.
- O painel ganhou layout responsivo e botão **SAIR** para retornar ao menu.

## 1.28.0 — 14/12/2026

### Passe visual da vila rural

- Adicionada uma malha de acesso curva para a vila, com ramais, caminhos de pedestres e acostamentos, reduzindo a aparência de linhas retas isoladas.
- Acrescentadas duas casas rurais adicionais com variações de fachada e cercas de quintal para melhorar a leitura do assentamento.
- A alteração permanece como blockout jogável; modelos detalhados, materiais finais e validação visual em Android continuam pendentes.

## 1.27.0 — 14/12/2026

### Corrida automática pelo analógico

- Arrastar o analógico para frente além do limiar de direção e intensidade ativa o sprint automaticamente.
- Soltar o analógico ou retornar à zona normal desativa o sprint; o botão CORRER continua funcionando.
- O joystick recebe destaque visual enquanto o sprint automático está ativo.

## 1.26.0 — 14/12/2026

### Mapa ampliado clicável

- O minimapa do modo Ilha de Várzea agora abre um mapa ampliado por toque, clique ou Enter.
- O mapa ampliado desenha as ruas dos dados canônicos, POIs e as casas/estruturas da região Aurora que existem no protótipo.

## 1.25.0 — 14/12/2026

### P18 — gate automatizado de validação e publicação

- O CI privado e o workflow Pages público passaram a executar os validadores de protótipo, save, mundo e escopo antes da etapa seguinte.
- O gate não inventa E2E: navegador real, visual, touch, acessibilidade e Android continuam explicitamente pendentes.

## 1.24.0 — 14/12/2026

### P16 — autosave controlado

- A camada de save agora oferece `schedulePersist`, `flush`, `dispose` e `lastPersistOk`.
- O autosave agrupa gravações por debounce e detecta explicitamente storage ausente ou indisponível.
- Testes cobrem coalescência, flush e falha de storage; migração v1→v2 e integração completa dos eventos continuam pendentes.

## 1.23.0 — 14/12/2026

### P13 — validação estrutural do mundo

- Adicionado `scripts/validate-world-data.mjs` aos dois repositórios.
- O script confirma a integridade referencial dos 100 setores, 12 POIs, coordenadas, estradas e regras básicas de spawn/loot.
- A validação não declara geometria, loot funcional ou NPCs distribuídos como concluídos; o mapa continua blockout.

## 1.22.0 — 14/12/2026

### P12 — auditoria de escopo e segurança do espelho

- Adicionado `scripts/validate-repository-scope.mjs` aos dois repositórios.
- O script verifica arquivos sensíveis rastreados, artefatos essenciais e, no público, impede a exposição de `docs/PLANOS` privados.
- P12 permanece PARCIAL: não existe checkout Unreal/Android nem toolchain físico neste ambiente.

## 1.21.0 — 14/12/2026

### P11 — baseline estática reproduzível

- Adicionado `scripts/benchmark-static.mjs`, que registra commit, tamanho dos arquivos principais e volume dos JSON de dados.
- O validador confirma a instrumentação de FPS e draw calls do painel de desempenho.
- A baseline não inventa FPS, CPU/GPU ou Android: essas medições continuam pendentes de navegador GPU e dispositivo identificado.

## 1.20.0 — 14/12/2026

### P10 — HUD sincronizado após importação

- Importar um save agora atualiza imediatamente `reserve` e o contador de munição do HUD.
- O inventário e o estado persistido continuam sendo a mesma fonte; o validador verifica a sincronização.

### Limite

Auditoria visual completa, áudio licenciado, volume, resoluções, orientação, touch real e acessibilidade permanecem pendentes.

## 1.19.0 — 14/12/2026

### P09 — interação de porta no touch

- Foi adicionado o botão contextual `PORTA` ao conjunto de ações touch.
- O botão reutiliza `toggleNearestDoor()`, preservando a distância, o collider e o estado aberto/fechado existentes.
- O teclado `E` continua funcionando; a ação touch tem verificação reproduzível.

### Limite

Refino visual/arquitetural, interiores, streaming/LOD, orçamento de desempenho e validação GPU/Android permanecem pendentes.

## 1.18.2 — 14/12/2026

### P08 — loot ambiental sem duplicação de munição

- Marcadores ambientais do tipo `ammo` agora somam apenas ao reservatório de munição.
- Itens ambientais futuros de outros tipos continuam usando o inventário de itens.
- A coleta mantém o ID persistido em `collectedLoot` e o validador impede o padrão anterior de dupla contabilização.

## 1.18.1 — 14/12/2026

### P08 — proximidade revalidada no saque

- Cada clique de transferência de item do cadáver agora confirma que o jogador continua a até 2 metros do contêiner.
- A operação é rejeitada com feedback claro quando o jogador se afasta, sem alterar origem nem destino.
- O validador reproduzível verifica a guarda de distância.

## 1.18.0 — 14/12/2026

### P08 — backup e recuperação do save local

- `local-save.js` agora grava a versão anterior em `arena-survival.local-save.v1.backup` antes de substituir o save principal.
- Se o save principal estiver corrompido, o carregamento tenta o backup; se ambos falharem, usa estado novo sem interromper o protótipo.
- `scripts/test-local-save.mjs` cobre backup, recuperação e fallback, e o validador verifica a presença do mecanismo.

### Limite

Migrações entre versões, testes completos de transferência/capacidade, touch e Android permanecem pendentes.

## 1.17.1 — 14/12/2026

### P07 — destinos de navegação validados

- A escolha de destino dos bots agora tenta até oito pontos e rejeita posições bloqueadas por parede, água ou limite do mapa.
- O validador reproduzível verifica a rejeição de pontos inválidos.

## 1.17.0 — 14/12/2026

### P07 — percepção e combate básico de bots

- Bots hostis agora verificam alcance e obstáculos por amostragem da linha entre bot e jogador.
- Quando há visão livre, entram em estado `combat`, orientam-se para o jogador e causam dano em intervalos de 2,5–3,7 s.
- Paredes impedem o disparo; bots mortos continuam fora da atualização hostil.

### Limite

A máquina de estados completa, pathfinding, cobertura, precisão ajustável, áudio e validação interativa permanecem pendentes.

## 1.16.2 — 14/12/2026

### P06 — perfil centralizado de arma

- Capacidade, cadência, dano, dispersão hip-fire/ADS, recarga e limite de reserva foram reunidos em `weaponProfile`.
- Os valores permanecem explicitamente provisórios até tuning aprovado; a lógica deixou de duplicar esses literais.
- O validador reproduzível verifica o perfil e seus parâmetros principais.

## 1.16.1 — 14/12/2026

### P06 — recarga cancelável

- A recarga agora mantém o timer controlado e pode ser cancelada por morte ou reset.
- O callback também valida que a partida continua ativa antes de aplicar munição, evitando atualização tardia ou duplicação de estado.
- O validador reproduzível verifica o cancelamento e o caminho de morte.

## 1.16.0 — 14/12/2026

### P06 — linha de tiro bloqueada por cenário

- O raycast de disparo agora reúne obstáculos visíveis do cenário e meshes de bots.
- O dano só é aplicado se o bot for o primeiro impacto; paredes e props bloqueiam o tiro.
- O validador reproduzível verifica a presença do bloqueio de linha de tiro.

### Limite

A correção é validada estaticamente; teste interativo de alvos atrás de paredes, tuning de armas, áudio e mobile permanece pendente.

## 1.15.2 — 14/12/2026

### P05 — captura de ponteiro em ações touch

- Os botões de disparo e corrida capturam o ponteiro no `pointerdown`, mantendo `pointerup`/`pointercancel` confiáveis mesmo quando o dedo sai da área visual do botão.
- O validador reproduzível passou a conferir os dois handlers.

## 1.15.1 — 14/12/2026

### P05 — captura do joystick invalidada ao liberar controles

- `releaseHeldControls()` agora invalida `stickId`, evitando que um `pointermove` atrasado reative o deslocamento depois de blur, menu, loot ou troca de tela.
- O validador reproduzível verifica a invalidação da captura junto com o reset do vetor e do gesto de câmera.

## 1.15.0 — 14/12/2026

### P05 — controle touch sem estado residual

- Ao liberar foco, abrir menus ou cancelar uma interação, o joystick agora retorna ao centro e zera `moveX/moveY`, impedindo movimento residual.
- O gesto de olhar da câmera agora trata `pointercancel`, além de `pointerup`.
- O validador reproduzível passou a verificar esses invariantes de input nos dois protótipos.

### Evidência e limite

`node scripts/validate-prototype.mjs`, `node --check prototype/local-save.js`, `git diff --check` e sincronização dos protótipos passaram. A auditoria completa de movimento, colisões, animações, touch real e Android permanece pendente.

## 1.14.2 — 14/12/2026

### P04 — auditoria inicial e qualidade reproduzível

- Corrigida a documentação atual que ainda descrevia drops automáticos, alinhando README privado e protótipo público ao ciclo de cadáveres/LUTEAR.
- Criado `scripts/validate-prototype.mjs`, sem dependências externas, para validar sintaxe, JSON, morte sem drop, restauração de cadáver, aparência do equipamento e documentação.
- O workflow de GitHub Pages agora executa o validador antes de publicar o protótipo.
- Registrado o relatório inicial P04 com matriz de sistemas, backlog priorizado, riscos e limitações reais.

### Evidência e limite

O validador, `node --check` de `local-save.js`, `git diff --check` e sincronização dos protótipos passaram nos dois repositórios. A auditoria funcional completa, GPU interativa, touch e Android continuam pendentes.

## 1.14.1 — 14/12/2026

### P03 — integridade do saque e validação final do sandbox

- Transferir uma arma agora falha atomicamente quando o jogador já possui esse equipamento; nenhum item é removido do cadáver nessa situação.
- Ao transferir o Mosin, o rifle visual associado ao cadáver é ocultado; ao restaurar um cadáver sem Mosin, o modelo já inicia sem o rifle.
- A coluna JOGADOR passou a exibir o inventário atual sem botões de transferência inoperantes.
- O carregamento visual do menu foi revisado no navegador local, sem erros no console; a restauração é exercitada por save local sintético e o protótipo permanece sincronizado nos dois repositórios.

### Evidência e limite

`node --check` do módulo extraído, `node --check` de `local-save.js`, validação JSON, `git diff --check`, auditoria de ausência de `addDrop` no fluxo de morte e sincronização entre os protótipos passaram. O sandbox perde o contexto ao iniciar fullscreen no modo Mapa; por isso, a validação interativa completa em GPU, touch real e Android físico continuam pendentes.

## 1.14.0 — 14/12/2026

### P03 — cadáveres persistentes e saque LUTEAR

- Soldados eliminados no Mapa agora permanecem no local como cadáveres visíveis, sem criar drops automáticos de arma ou munição.
- O inventário real do bot é transferido para um registro persistente com `corpseId`, posição, origem, data de criação e itens.
- Ao aproximar-se até 2 m, o jogador recebe a ação **LUTEAR**; o painel mostra CADÁVER e JOGADOR e permite transferir arma, munição e itens.
- A transferência valida o item no save, respeita o limite de munição e remove exatamente a quantidade transferida, evitando duplicação por cliques repetidos.
- Cadáveres expiram após cinco minutos quando o painel não está aberto; o estado é restaurado do save local ao reabrir o Mapa.

### Evidência e limite

`node --check` do módulo JavaScript extraído de `prototype/index.html`, `node --check` de `prototype/local-save.js`, `git diff --check` e teste de normalização do save passaram nos dois repositórios. A validação visual interativa, touch e Android físico continuam pendentes; o protótipo ainda contém a função legada `addDrop`, mas ela não é chamada pelo fluxo de morte dos bots.

## 1.1.0 — 14/12/2026

### Passe visual do mapa e ADS do Mosin

- O terreno deixou de depender de uma cor plana: agora usa textura procedural de grama com variação de cor por altitude e zonas de mata.
- Rio, margens, estradas e caminhos receberam materiais separados, bordas de terra e variação de escala para leitura de superfície.
- A ilha ganhou mais camadas de vegetação instanciada, arbustos/tufts, copas com variação de verde, janelas, portas e detalhes nos POIs.
- A grade de depuração foi removida da cena jogável para não poluir a apresentação do mapa.
- O botão de mirar agora abre uma luneta visual do Mosin com vinheta, retículo, escala e zoom de 4x; o FOV passa de 76° para aproximadamente 28° durante o ADS.

### Evidência e limite

`node --check`, `git diff --check`, sincronização entre os dois repositórios e respostas HTTP dos assets foram validados. O preview local foi aberto no navegador; a validação visual interativa ficou limitada pela disponibilidade de WebGL/SwiftShader do ambiente de teste, então ainda é recomendável conferir a publicação no navegador com GPU habilitada.

## 1.2.0 — 14/12/2026

### Fase 1 — região integrada de 1 km²: planejamento espacial e terreno

- Criado o manifesto independente `prototype/data/region_1km/region_manifest.json`, com limites exatos de `x 4200–5200` e `z 5340–6340` no sistema original, área de `1.000.000 m²` e grade lógica de 4 × 4 células de 250 m.
- Criado `prototype/region-terrain.js`, módulo sem dependência de construções que adiciona setores rurais/militares, zonas de grama, solo, lama, cascalho e concreto, eixo viário leste-oeste, conexão norte-sul, estrada agrícola, acesso industrial, drenagem e coberturas baixas.
- Integrado o módulo em `island-map.js` como sobreposição ao terreno global. O oceano, rio, POIs antigos, modo Treinamento, controles, combate, bots e fallback procedural permanecem preservados.
- O manifesto da região passou a ser validado durante o carregamento do modo Mapa.

### Evidência e limite

`node --check` dos módulos, validação JSON da área exata, `git diff --check`, carregamento HTTP dos módulos/manifesto e sincronização entre repositório privado e espelho jogável passaram. O navegador abriu o menu, mas o sandbox não criou contexto WebGL (`BindToCurrentSequence failed`); portanto, a validação visual da região ainda requer navegador com GPU habilitada. Construções, interiores, vegetação específica da região e streaming ainda não fazem parte desta etapa.

## 1.3.0 — 14/12/2026

### Fase 1 — primeiro conjunto arquitetônico externo

Foi criado `prototype/region-architecture.js`, um kit modular próprio de blockout jogável para a região. O passe adiciona três fachadas de casas rurais com variação de cor, varanda, beiral, chaminé, janelas e cerca; um posto com loja, cobertura, bombas e oficina; e um galpão industrial com painéis, portas de doca, cobertura, plataforma de carga e depósito técnico. Os elementos possuem colisores externos e ficam conectados às estradas e superfícies do passe anterior.

As fontes licenciadas selecionadas foram registradas em `docs/ASSETS_ARQUITETURA_FASE1.md`: Quaternius Farm Buildings Pack, CC0, para a parte rural, e Kenney City Kit (Industrial), CC0, para a parte industrial. Os packs ainda não foram importados; a geometria atual é explicitamente um blockout original para testar escala, rotas, visibilidade e colisão antes da substituição por modelos detalhados.

O estado desta etapa é **implementado como blockout externo**, não como arte final comercial. Interiores, portas funcionais, janelas utilizáveis, objetos ambientais, LOD e materiais PBR detalhados permanecem pendentes.

## 1.4.0 — 14/12/2026

### Fase 1 — interiores navegáveis prioritários

O módulo arquitetônico deixou de usar colisores inteiros e fachadas visualmente maciças nas construções prioritárias. As casas, a loja/oficina e o galpão agora usam cascas de paredes segmentadas, vãos frontais, pisos internos e rotas de entrada. Foram adicionados cama, mesa, prateleira, fogão, balcão, bancada de oficina, racks de armazenamento, docas e objetos de apoio no interior.

Os colisores foram divididos por perímetro, mantendo as portas livres para circulação. Esta alteração prepara a próxima etapa de portas interativas e coleta, mas ainda não implementa abrir/fechar portas, janelas utilizáveis, loot persistente ou inventário.

O estado é **implementado como interior navegável de blockout**, não como versão final. A validação estática passou; a validação 3D interativa continua pendente porque o navegador sandbox não cria contexto WebGL.

## 1.5.0 — 14/12/2026

### Fase 1 — portas, iluminação e loot ambiental

As construções prioritárias agora expõem portas articuladas em casas, loja, baias da oficina, docas do galpão e depósito técnico. A tecla `E` alterna a porta mais próxima; ao abrir, o colisor correspondente é desativado, permitindo atravessar o vão, e ao fechar ele volta a bloquear a passagem. A conversão dos perímetros foi alinhada ao eixo Z invertido do mapa, mantendo os colisores locais coerentes com a geometria visual.

Foram adicionadas luzes pontuais quentes nos interiores e marcadores de suprimentos ambientais nas casas, posto e galpão. A tecla `E` coleta esses marcadores, soma munição à reserva e oculta o objeto coletado. O estado de interação fica exposto em `architecture` com as listas de `doors`, `lights` e `lootSpawns`, sem alterar o modo Treinamento nem substituir os sistemas de combate e loot dos bots.

### Evidência e limite

`node --check` dos módulos, `git diff --check`, validação dos limites exatos de `1.000.000 m²`, carregamento HTTP dos módulos/manifesto e verificação das ligações de interação passaram. O servidor respondeu `200` para os arquivos da demonstração; a atribuição de vegetação fica em `prototype/assets/vegetation/ATTRIBUTION.md`. A validação visual interativa permanece pendente porque o navegador sandbox continua sem contexto WebGL (`Could not create a WebGL context`), portanto esta etapa não é declarada visualmente validada.

## 1.6.0 — 14/12/2026

### Fase 1 — ambientação e cobertura modular

O terreno da região recebeu objetos próprios de ambientação e cobertura curta, distribuídos por função: barreiras de concreto na instalação militar, pallets e sucata no setor industrial, barris próximos ao posto e caixas no terreno abandonado. Os objetos usam materiais locais simples, recebem e projetam sombra, possuem nomes de cena para inspeção e não dependem de downloads externos ou assets proprietários.

As barreiras receberam colisores individuais no estado `region.colliders`, enquanto objetos decorativos menores permanecem atravessáveis para evitar bloqueios artificiais. A lista `region.ambientProps` foi exposta para futuras etapas de LOD, streaming e métricas de densidade. O mapa global, a arquitetura, o sistema de portas/loot e o modo Treinamento permanecem preservados.

### Evidência e limite

`node --check` dos três módulos do mapa, `git diff --check`, validação da área exata da região, verificação das âncoras dentro dos limites de `x 4200–5200` e `z 5340–6340` e respostas HTTP `200` passaram. Como o sandbox continua sem contexto WebGL, a leitura visual dos novos objetos ainda depende de navegador com GPU habilitada e não é declarada concluída nesta etapa.

## 1.7.0 — 14/12/2026

### Fase 1 — iluminação local e atmosfera de segurança

Foram adicionadas três luminárias locais próprias no posto, na área industrial e no setor militar. Cada unidade combina poste simples, braço, material emissivo e `PointLight` com distância limitada. A luz do posto e da indústria usa uma temperatura quente de serviço; a instalação militar usa uma luz fria de vigilância. As sombras dinâmicas dessas luzes permanecem desligadas para preservar o orçamento de dispositivos móveis.

O estado `region.localLights` e `region.userData.localLights` foi exposto para futuras etapas de streaming e controle de qualidade por setor. A iluminação global, os interiores já iluminados, os materiais da arquitetura, o mapa existente e os sistemas de gameplay permanecem intactos.

### Evidência e limite

`node --check` dos módulos, `git diff --check`, verificação de três âncoras dentro dos limites exatos da região e respostas HTTP `200` passaram. Como o sandbox continua sem contexto WebGL, a intensidade visual, o alcance dos halos e a leitura noturna ainda precisam ser conferidos em navegador com GPU habilitada; esta subetapa não é declarada visualmente validada.

## 1.8.0 — 14/12/2026

### Fase 1 — preparação de otimização por setor

Os objetos adicionados na ambientação agora recebem `frustumCulled` explicitamente, e o estado do terreno registra um orçamento inicial de renderização com célula lógica de 250 m, contagem de objetos ambientais, contagem de luzes locais e sombras dinâmicas desativadas. O campo `streaming` permanece deliberadamente como `prepared_not_enabled`: esta etapa prepara os dados, mas não finge que carregamento progressivo já existe.

Essa base mantém o mapa atual e permite que uma futura etapa implemente LOD, ativação por setor e carregamento progressivo com testes de circulação e desempenho. Nenhum objeto foi removido e nenhuma regra de colisão ou gameplay foi alterada.

### Evidência e limite

`node --check` dos módulos, `git diff --check`, verificação do contrato de orçamento e resposta HTTP `200` do módulo passaram. A validação visual e de desempenho em GPU continuam pendentes; o sandbox ainda não fornece contexto WebGL e esta etapa não é declarada como benchmark de dispositivo.

## 1.9.0 — 14/12/2026

### Fase 1 — culling de distância da ambientação

Foi ativado um culling de distância limitado aos objetos decorativos e às luminárias locais. O loop do modo Mapa atualiza esse estado a cada 250 ms: objetos além de 420 m são ocultados e voltam a aparecer abaixo de 360 m, evitando alternância visual na borda. As barreiras militares permanecem sempre visíveis por possuírem colisores de cobertura. Arquitetura, vegetação global, terreno, bots, portas, loot e demais colisores não entram nesse culling.

O orçamento agora declara `ambient_distance_culling_only`, com raio de 420 m e histerese de 60 m. Isso é uma otimização real de renderização, mas ainda não é streaming de setores nem LOD; essas etapas continuam separadas para não criar pop-in ou alterar a navegação sem validação visual.

### Evidência e limite

`node --check` dos módulos, `git diff --check`, validação da ligação entre `mapState.region.updateAmbientVisibility()` e o loop principal, verificação dos parâmetros de distância e respostas HTTP `200` passaram. O comportamento visual do aparecimento/desaparecimento ainda requer navegador com GPU habilitada; o sandbox segue sem contexto WebGL.

## 1.10.0 — 14/12/2026

### Fase 1 — atribuição de ambientação por célula de 250 m

Cada prop decorativo e cada luminária local agora recebe um `sectorId` determinístico entre `R01_G11` e `R01_G44`, correspondente à grade 4×4 de 250 m do manifesto. O estado expõe `visibilityTargetsBySector` e o orçamento de renderização registra as contagens por célula, criando uma base verificável para LOD e streaming futuros.

As barreiras continuam marcadas como sempre visíveis por serem cobertura com colisão. Esta alteração é somente de organização e diagnóstico: não muda o raio de culling, não altera os setores visuais existentes e não remove objetos do mapa.

### Evidência e limite

`node --check` dos módulos, `git diff --check`, validação matemática dos 16 IDs da grade e resposta HTTP `200` do módulo passaram. A atribuição por setor foi validada por coordenadas, mas a inspeção visual e qualquer streaming real continuam pendentes até haver GPU disponível e testes de circulação.

## 1.11.0 — 14/12/2026

### Fase 1 — grupos de renderização por célula

Os objetos de ambientação e as luminárias locais agora são reparentados para grupos neutros nomeados `ambientação R01_Gxx`, conforme a célula lógica de 250 m atribuída a cada alvo. Os grupos ficam ativos por padrão e preservam posição, materiais, culling de distância e colisores; a mudança apenas cria uma fronteira de renderização que poderá ser usada por LOD ou streaming em uma etapa posterior.

O estado `region.ambientSectorGroups` e o orçamento `renderBudget.ambientSectorGroups` expõem a quantidade de grupos criados. Arquitetura, vegetação global, iluminação interna e gameplay continuam fora desses grupos e não são afetados.

### Evidência e limite

`node --check` dos módulos, `git diff --check`, validação dos IDs `R01_G11`–`R01_G44` e resposta HTTP `200` do módulo passaram. A criação dos grupos foi validada estruturalmente; não é declarada como validação visual ou benchmark enquanto o sandbox permanecer sem WebGL.

## 1.12.0 — 14/12/2026

### Fase 1 — instalação militar modular

O setor sudeste recebeu uma instalação militar original em blockout: guarita fechada com interior navegável, janelas, porta interativa, balcão, bancada, iluminação interna e loot de rádio; torre de observação com plataforma, cobertura e beacon; cerca de controle conectada ao ponto de acesso; depósito técnico separado com racks, porta, luz e suprimentos; e três blocos baixos de cobertura no acesso, com vãos para rotas alternativas. A torre, a guarita, o depósito e a cobertura possuem colisores próprios, enquanto as portas usam o mesmo sistema interativo já validado nas demais construções.

O novo POI foi incluído em `architecture.userData.poiIds` como `R01_INSTALACAO_MILITAR`. Nenhum asset externo novo foi importado; a geometria é modular própria e permanece explicitamente como blockout até a etapa de modelos detalhados.

### Evidência e limite

`node --check` dos módulos, `git diff --check`, validação das âncoras dentro do setor de instalação militar e respostas HTTP `200` passaram. A validação visual da guarita, torre, cerca e circulação continua pendente porque o sandbox não cria contexto WebGL.

## 1.13.0 — 14/12/2026

### Fundação da Fase 4 — inventário e morte locais

Foi criado `prototype/local-save.js`, um módulo de persistência local versionada com normalização, recuperação segura de save inválido, limite de munição e histórico de mortes. O protótipo agora carrega a reserva persistida ao iniciar o Mapa, salva coleta e recarga de munição, registra a posição e o modo da morte e zera a reserva ao aplicar a regra inicial de perda. A arma Mosin permanece como equipamento inicial para permitir uma nova sessão.

Esta é uma fundação implementada, não a conclusão da Fase 4: ainda faltam UI de inventário, slots de equipamentos, transferência de itens, respawn e testes de recuperação em navegador real.

### Evidência e limite

O teste unitário do save em armazenamento em memória cobriu estado inicial, round-trip, normalização e limite de munição. A sintaxe do módulo principal extraído, `git diff --check` e respostas HTTP `200` passaram. O comportamento visual e o round-trip em `localStorage` de navegador continuam pendentes de execução com WebGL disponível.

Um teste direto em `http://127.0.0.1:4173/prototype/index.html` reproduziu `Could not create a WebGL context / BindToCurrentSequence failed`. O tratamento de erro foi ajustado para exibir `WEBGL INDISPONÍVEL` nos dois botões, sem deixar o Mapa em estado enganoso de carregamento. A página, o screenshot e o console foram inspecionados no navegador sandbox.

### Fase 4 — painel inicial de inventário

O HUD agora possui um painel de inventário local acionado pela tecla `I`, exibindo arma equipada, munição reserva, itens persistentes e quantidade de mortes registradas. O painel consulta o módulo de save versionado e fecha o ADS/controles mantidos ao abrir, preparando os próximos slots de equipamento e transferência de itens.

O painel agora também oferece a ação explícita `EQUIPAR MOSIN`. Loot ambiental arquitetônico é transferido para a lista de itens persistentes antes da atualização da munição, evitando que a coleta fique apenas como efeito visual temporário.

### Fase 5 — cama elegível e respawn local

O save local agora mantém uma cama inicial elegível (`bed-alpha`), posição segura e `lastUsedAt`. A tela de morte oferece `RESPAWN NA CAMA`; o respawn restaura a integridade, usa a posição persistida e aplica cooldown persistente de 600 segundos. A regra impede respawn quando não há cama elegível ou quando o cooldown ainda está ativo.

O normalizador do save limita a duas camas persistidas. Quando nenhuma cama está elegível — inclusive durante cooldown — o fluxo usa um de quatro pontos seguros aleatórios pré-definidos, sem deixar o jogador bloqueado na tela de morte.

### Fase 6 — loot ambiental persistente

Loot ambiental coletado agora é registrado por identificador em `world.collectedLoot`. Ao criar o Mapa, o estado persistido é reaplicado e os marcadores já coletados permanecem ocultos, evitando reaparecimento indevido após retornar à sessão.

Bots eliminados no Mapa agora são registrados em `world.defeatedBots`; ao recriar a sessão, os IDs persistidos não são instanciados novamente. Os drops continuam sendo criados no momento da eliminação, preservando o ciclo de recompensa.

O protótipo também salva a reserva e o equipamento em `pagehide`, `beforeunload` e quando a página fica oculta, reduzindo perda de sessão ao trocar de aba ou fechar a página.

### Fase 6 — veículo utilitário de teste

O save local agora contém o veículo `utility-01`, com posição, rotação e condição. O Mapa cria um veículo procedural com carroceria, cabine e rodas; a tecla `V` ativa/desativa a condução quando o jogador está próximo, e o movimento usa a movimentação existente com velocidade ampliada. A posição do veículo é salva ao sair da página.

### Fase 7 — instrumentação de desempenho

Foi adicionado um painel opcional de métricas acionado por `F3`, exibindo FPS estimado, quantidade de entidades na cena, draw calls do renderer e memória JavaScript quando `performance.memory` estiver disponível. O painel é desligado por padrão e não altera o HUD normal nem o gameplay.

O HUD mobile recebeu ações touchscreen para abrir a mochila e ativar/desativar o veículo, cobrindo as funções antes disponíveis apenas pelas teclas `I` e `V`. Os controles existentes de movimento, mira, disparo, corrida, recarga, agachamento, pulo e luz permanecem preservados.

Foram adicionados os perfis gráficos `AUTO`, `BAIXO` e `ALTO`, alternados pela tecla `G` e persistidos no save local. O perfil ajusta pixel ratio e sombras; `AUTO` usa uma escala conservadora em ponteiro touchscreen e uma escala maior em desktop.

O painel de inventário agora oferece `EXPORTAR SAVE` e `IMPORTAR SAVE`. A exportação gera um JSON versionado local; a importação passa pelo normalizador do módulo de save antes de substituir o estado, rejeitando JSON inválido sem apagar o save atual.

O veículo passou a exibir condição persistente no inventário, sofrer desgaste proporcional à distância conduzida e aceitar reparo pela tecla `H` quando o jogador está próximo. Posição, rotação e condição são salvas periodicamente durante a condução.

O inventário agora mostra a propriedade da base local e oferece `CONSTRUIR CAMA` no Mapa. A construção grava a posição atual, mantém a cama como pertencente ao jogador e impede mais de duas camas persistidas.

# Registro do blockout da Ilha de Várzea

## 1.0.0 — 14/12/2026

A build acrescenta o modo **Mapa** e mantém o modo **Treinamento** existente. A tela inicial oferece um botão para cada modo.

### Conteúdo implementado

- Terreno procedural de 10 × 10 km, grade de 10 × 10 setores, costa, faixa de rio, vegetação, estradas e estruturas de referência para 12 POIs.
- Minimapa com a posição do jogador, setores, POIs e conexões de estrada.
- Seis soldados hostis na área inicial do Mapa. Eles patrulham localmente, miram no jogador e disparam com dano.
- Ao morrer, um soldado deixa um Mosin e uma caixa de munição. O jogador recolhe os itens ao se aproximar.
- O Treinamento conserva a câmera em primeira pessoa, a divisória e quatro bots móveis que não atiram.
- Resolução, distância de visão, materiais e densidade de árvores reduzidos no modo Mapa. A cena não é renderizada atrás do menu.

### Dados de protótipo

Os arquivos em `prototype/data/island_of_varzea/` registram os POIs, setores, ligações de estrada e parâmetros de spawn e loot. Os centros dos POIs são aproximados. A forma do terreno, a rota do rio e a rede viária são inferidas para este blockout. A especificação recebida não inclui heightmap nem traçado final de vias.

Os valores de inimigos por POI e loot são parâmetros de ajuste, não uma distribuição já implementada no mundo. A versão atual coloca seis soldados no encontro inicial. Ela ainda não possui streaming de setores, LOD, inventário completo nem spawns distribuídos pelos POIs.

### Testes executados

No Chromium headless com SwiftShader, em viewport de 640 × 360, o Treinamento manteve a integridade do jogador em 100% após três segundos. No Mapa, os seis soldados causaram dano e reduziram a integridade de 100% para 86% em sete segundos.

Em uma prova controlada de combate, três disparos eliminaram um soldado e criaram dois itens de loot. A aproximação recolheu ambos e elevou a reserva de munição de 20 para 34. O console não registrou erros. `node --check`, a validação dos sete JSONs e `git diff --check` passaram.

Essa execução usou renderização por software. Ela valida os fluxos de jogo descritos, mas não mede desempenho em aparelhos Android físicos nem valida controles touch em hardware.
