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

A saída vai para `catalogo.json` (`substituicoes` e `adicoes`).
