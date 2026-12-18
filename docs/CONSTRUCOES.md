# Construções novas (Blender) no mapa da Vila Esperança

Plano completo: catálogo de 46 modelos em lotes (L0 a L9). As construções novas
substituem **aos poucos** as casas simples do mapa atual de 2 × 2 km
(`?mapa=blender`): cada publicação troca um grupo de casas e o mapa continua
jogável o tempo todo.

## Como funciona

- `scripts/construcoes/kit.py`: kit modular para o Blender 5.x (paredes com
  aberturas, molduras, venezianas, grades, telhados de duas e quatro águas,
  pisos, móveis, colisões `COL_`, loot `LOOT_`, UV em metros, sujeira em cor de
  vértice, 3 níveis de detalhe e exportação `.glb` sem imagens).
- `scripts/construcoes/modelos_l0.py`: R01 (casa térrea de alvenaria) e R02
  (casa com varanda). `modelos_l1.py`: R03 (casa de madeira com alpendre), R04
  (sobrado geminado), R05 (sobrado com garagem e sacada), R06 (casa de esquina
  com venda) e R07 (fileira de 4 casas de vila); os sobrados têm escada, laje
  com vão e guarda-corpo. `modelos_l2.py`: R08 (chalé com sótão e lareira),
  R09 (casa inacabada), R10 (sede de fazenda com porão alto e varanda em L),
  R11 (casa de conjunto habitacional) e R15 (cabana de caça de toras).
  `modelos_l3.py`: R12 (casa queimada, meio telhado e entulho), R13 (palafita
  de pescador: origem no nível da água, estacas, deque e escada até a margem),
  R14 (casarão de 2 andares com muro, portões, garagem, piscina vazia e
  edícula), C01 (mercearia de bairro com portas de enrolar) e C06 (bar de
  estrada com cobertura e banheiros externos). `modelos_l4.py`: prédios B01
  (residencial de tijolo, 3 andares), B02 (com sacadas e caixa-d'água, 4), B03
  (bloco de conjunto em H, 5), B04 (3 lojas e escritórios, 2), B05 (hotel com
  terraço, 4) e B06 (misto de esquina chanfrada com bar, 3). Todos usam
  `caixa_escada()`: escada em U (um lance por andar, colunas lado a lado,
  guarda-corpo nos furos e faixa de passagem de 1,1 m ao lado) e casinha de
  acesso ao telhado quando o último lance chega na cobertura. `modelos_l5.py`:
  C02 (supermercado com estacionamento, caixas, câmara fria e doca), C03 (posto
  com cobertura das bombas, loja e borracharia), C04 (farmácia com clínica em
  cima), C05 (oficina com rampa de troca de óleo, elevador e pátio de sucata),
  I03 (capela com torre sineira) e I04 (delegacia com celas, sala de armas e
  pátio de viaturas). `modelos_l6.py`: I01 (escola em U de 2 andares, pátio
  coberto, quadra e muro com portão), I02 (igreja matriz com duas torres de 25 m
  que se sobem por dentro até o campanário, adro murado), I05 (prefeitura de 3
  andares sobre porão-arquivo, escadaria, colunas, frontão e relógio) e I07
  (quartel de bombeiros com garagem e torre de treino de 4 andares);
  `torre_escada()` faz uma torre com escada em U por dentro. Numa mesma parede,
  não empilhe dois vãos com o mesmo centro (porta e janela em cima): a colisão
  fecha a porta. `modelos_l7.py`: M01 (torre de vigia de madeira com escada
  íngreme em U até a plataforma a 6 m), M02 (torre de concreto com cabine a 9 m),
  M03 (guarita com cancela, sacos de areia e barreiras), M04 (bunker meio
  enterrado com aterro, rampa, sala de rádio e paiol) e M05 (base militar de
  150 × 100 m com cerca dupla, comando, alojamentos, refeitório, hangar, paiol,
  heliponto e contêineres; as torres M02 e a guarita M03 entram como construções
  próprias, nas posições de `M05_ANEXOS`). Os prédios da base têm piso a 0,8 m e
  degraus. `lance_ingreme()`/`escada_u_ingreme()` fazem escadas de torre (degrau
  até 0,3 m). `modelos_l8.py`: F01 (celeiro com portão de correr, jirau de
  feno e baias), F02 (três silos com torre de escada de metal e passarela no topo
  a 16 m, esteira e balança), F03 (galpão metálico com portas de enrolar e
  mezanino com escritório), F04 (serraria aberta com serra de fita, ponte
  rolante e pátio de toras) e F06 (caixa-d'água elevada com escada até a
  plataforma de vigia a 16 m). `cilindro()`/`cone()` fazem silos e tanques;
  `GUARDA_PASSO` (modelos_l1) afasta as barras dos guarda-corpos das torres
  industriais. `modelos_l9.py`: I06 (hospital regional: bloco de 60 × 16 m
  com 4 andares de enfermarias, dois núcleos de escada até a laje, heliponto,
  ala do pronto-socorro com marquise de ambulância e casa do gerador), F05
  (fábrica com dois galpões, escritório de 3 andares, tanques com passarela e
  torre de escada, chaminé de 40 m e cerca) e F07 (estação de trem com prédio
  de 2 andares, plataforma de 70 m coberta, duas linhas, vagões parados, um
  deles aberto com loot, e caixa-d'água de locomotiva). Com o L9, o catálogo
  tem os 46 modelos do plano. `revisao.py` faz renders de revisão.
- `exportar()` sempre grava o modelo com a origem em (0, 0, 0), mesmo que ele
  tenha sido gerado deslocado para a revisão lado a lado.
- `prototype/assets/construcoes/catalogo.json`: modelos, cores de pintura e
  `substituicoes` (casa antiga `BLD_<bloco>_<nome>` → modelo, `giro` em graus,
  `cor`) e `adicoes` (construção em lugar vazio: `x`, `y`, `z` do mundo, `giro`
  absoluto em graus, `cor`; o bloco sai da posição). Os lugares vazios são
  escolhidos fora do jogo: terreno plano (variação de até 0,3–0,45 m), sem
  árvores, colisões, ruas nem água no terreno, de frente para a rua mais perto.
- `prototype/world/construcoes.js`: carrega o catálogo; ao carregar um bloco do
  mapa, esconde a casa antiga, tira as colisões e o loot de dentro dela e coloca
  o modelo novo no mesmo lugar (colisões, portas e loot do modelo). Cada material
  `M_<nome>` vira um material compartilhado com as texturas de
  `assets/construcoes/texturas/` (Poly Haven, CC0).

## Gerar no Blender

```
exec(open(r'...\scripts\kit.py', encoding='utf-8').read(), ns)
exec(open(r'...\scripts\modelos_l0.py', encoding='utf-8').read(), ns)
ns['gerar']('R01', ns['MODELOS']['R01']); ns['exportar']('R01')
```

A pasta de trabalho (`ARENA_CONSTRUCOES`) tem `texturas/` (2k da Poly Haven) e
`exportados/`. Para o jogo, as texturas vão reduzidas a 1024 px.

Sem o Blender instalado, o módulo `bpy` 5.3.1 do PyPI (Python 3.13) gera o
mesmo .glb: um script executa `kit.py` e os `modelos_l*.py` num dicionário,
chama `gerar()` e `exportar()` e roda com `ARENA_CONSTRUCOES` apontando para a
pasta de saída.

## Teste

`node scripts/test-construcoes.mjs http://localhost:8765/index.html` (com
`python3 -m http.server 8765` em `prototype/`): casa antiga escondida, modelo
novo no lugar (com colisões em volta dele), escadas dos sobrados que levam ao
andar de cima, colisões, portas que bloqueiam fechadas e deixam passar abertas,
loot e prints em `/tmp/construcoes`. Com `SO=I01,I02` na frente do comando, testa só esses
modelos (lote novo); sem `SO`, o catálogo inteiro.
Com `PREFIXO=P2_`, cada modelo é testado no lugar posto pela fase de urbanismo (a Vila nova).

## Urbanismo (P1 e P2): a Vila Esperança nova

A Vila foi refeita no mesmo mapa com ruas novas (traçado P1 aprovado): duas avenidas em
cruz, ruas, becos no centro, calçadas com meio-fio, praça com a igreja matriz e chafariz,
postes, muros e cercas nos lotes, estradas de terra até a Lagoa, a Serraria, a Base, a
Fazenda Boa Vista e a Fazenda do Leste, e o distrito ferroviário (estação, fábrica e galpões
com a ferrovia). As casas e galpões antigos da vila saem (`"ocultar": true` nas
substituições) e as construções entram em lotes (`adicoes` `P2_*`), com terraplenagem
onde o terreno é inclinado.

Os scripts e a ordem de execução estão em `scripts/construcoes/urbanismo/LEIAME.md`. No
jogo, `world/vias.js` lê `assets/map/vias/vias.json` e, em cada bloco: põe as malhas novas
(`ROAD_VIA_*`, `CALCADA_*`, `MURO_*`, `CERCA_*`, `POSTE_*`, `TRILHO_*` e as colisões `COL_*`),
tira as ruas antigas, os postes e as árvores que ficaram no caminho, recorta a rodovia sob a
avenida e aplana o chão sob os prédios. As calçadas entram na altura do chão (o jogador anda
por cima) e não deixam a grama nascer.

Com a vila cheia, os blocos carregados têm ~25 mil caixas de colisão; `map-chunks.js` deixa em
`buildingColliders` só as dos quadrados de 32 m em volta do jogador (até ~96 m).
