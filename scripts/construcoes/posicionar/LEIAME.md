# Escolha de lugares das construções (fora do jogo)

Scripts Python (numpy) usados para decidir onde cada construção nova entra no
mapa da Vila Esperança. Eles usam a pasta de trabalho `/home/user/work` (troque
os caminhos se rodar em outro lugar).

1. `coletar.py` (rodar dentro de `prototype/assets/map`): casas antigas
   (`blds.json`) e triângulos das ruas (`roads.npy`).
2. `mapa_dados.py`: chão, água, árvores/objetos (instâncias) e caixas `COL_`
   de todos os blocos (`mapa_dados.npz`).
3. `escolher.py` (L0) e `escolher_l1.py` (L1): qual modelo troca cada casa
   antiga e com que giro (frente para a rua, sem invadir vizinhos nem a rua).
4. `lugares_l2.py` (L2): lugares vazios para `adicoes` (terreno plano, sem
   árvores, colisões, ruas ou água; perto da rua ou virado para o centro da
   fazenda; fileiras de casas de conjunto).
5. `lugares_l3.py` (L3): palafitas (R13) com a casa sobre a Lagoa (fundo até
   2,4 m abaixo da lâmina 3,6) e o pé da escada do deque em terra firme;
   mercearias, bares de estrada, casarão e casas queimadas. Também conta as
   `adicoes` já feitas como ocupadas e testa água pela caixa de cada triângulo.
6. `lugares_l4.py` (L4): prédios no centro da Vila (lojas e esquinas perto das
   ruas, hotel, prédios residenciais) e o bloco de conjunto na periferia.
7. `lugares_l5.py` (L5): supermercado, dois postos nas estradas, farmácias,
   oficinas, capelas (Vila e Lagoa) e delegacia.
8. `lugares_l6.py` (L6): prefeitura no centro da Vila, igreja matriz longe
   da capela, escola e quartel de bombeiros em ruas principais.
9. `lugares_l7.py` (L7): base militar M05 no planalto do sudoeste (portão
   virado para a Vila) com as 4 torres M02 e a guarita M03 nas posições de
   `M05_ANEXOS`; bunkers, torres de madeira espalhadas e posto de controle na
   entrada da Vila. Prédios com porta ficam girados em ângulo reto (`rua='quad'`).
10. `lugares_l8.py` (L8): celeiro, silos e caixa-d'água na fazenda do
   sudoeste, serraria junto das cabanas do oeste, galpões nas bordas da Vila e
   um segundo conjunto de celeiro e silos no leste.
11. `lugares_l9.py` (L9): hospital, fábrica e estação de trem, escolhendo o
   lugar plano mais perto da Vila (variação de até 1,2–1,4 m) com giro em
   ângulo reto.

A saída vai para `catalogo.json` (`substituicoes` e `adicoes`).
