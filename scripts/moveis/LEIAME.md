# Móveis e objetos (plano de mobília)

Plano aprovado: lotes M0 a M6, 128 objetos (98 de interior e 30 de exterior).
Este diretório gera os móveis no Blender e o teste de passagem.

| Arquivo | O que faz |
| --- | --- |
| `moveis.py` | Kit de móveis (usa as primitivas de `scripts/construcoes/kit.py`). Cada móvel vira `prototype/assets/moveis/<ID>.glb`; `salvar_catalogo` escreve `moveis.json` (nome, colisões, ponto de vasculhar, cor pintável, cores e tabelas de loot). Versões `_r` = revirado. |
| `textura_tecido.py` | Textura própria de tecido (`assets/construcoes/texturas/tecido_*.jpg`). |
| `passagem.py` | Teste de passagem: para cada arranjo e estado, anda de fora da casa até todos os cômodos e até a frente de cada móvel de vasculhar (raio do jogador 0,42 m). Também acusa móvel dentro da parede ou encostado em outro. |
| `gerar_mobilia.py` | Gera os móveis, as casas e roda o teste: `python gerar_mobilia.py -- R01 R02 R03` (com o módulo `bpy` 5.x; `--sem-moveis` reaproveita os .glb dos móveis). Grava `plantas/<ID>.json` para conferir a planta de cada arranjo. |

Nas construções (`scripts/construcoes/modelos_l*.py`):

- `s.comodo(nome, x0, y0, x1, y1, z)` marca um cômodo (só para o teste); `z` é o piso (padrão: térreo).
- `s.no_piso(z)` faz os próximos `s.mov` irem para o piso `z` (andar de cima, porão); `s.no_piso(None)` volta ao térreo.
- `s.entrada(x, y, z)` marca o topo da escada de um andar de cima: o teste de passagem anda dali até os cômodos daquele andar.
- `mesa4(s, x, y, grupo)` põe uma mesa com 4 cadeiras (`giro=90` deixa a mesa ao longo de Y; `mesa='K09'`, `cad=0`...).
- `encosta(s, 'K05', lado, face, pos, grupo=...)` encosta o móvel numa parede: `lado` 'n' (parede em +Y), 's', 'l' (+X) ou 'o' (−X); `face` é a coordenada da face da parede e `pos` a posição ao longo dela. A profundidade vem de `moveis.json`.
- `s.mov('Q01', x, y, giro, grupo='quarto1', v=0, estado='r', cor='azul', z=...)` põe um móvel. `giro` em graus (0 = frente para −Y, parede atrás em +Y). `grupo` é o cômodo; `v` a variante do arranjo (o jogo sorteia uma por cômodo); `estado` `'a'` só arrumado, `'r'` só revirado. No revirado, o móvel troca para a versão `_r` quando ela existe.

No jogo (`prototype/world/moveis.js`): a casa sorteia arranjo e estado sempre iguais para o mesmo lugar, junta os móveis numa malha por material e por andar, monta perto de 50 m e mostra até 35 m, só nas 5 construções mais perto e só no andar do jogador e no de baixo. As colisões entram com as da casa; os pontos de vasculhar viram `kind: 'busca'` na lista de loot. Vitrine: `prototype/moveis.html`. Teste no jogo: `node scripts/test-moveis.mjs http://localhost:8765/index.html` (todas as construções mobiliadas; `SO=R03,B01` testa só essas).

Lotes: M0 (sistema, 30 móveis, R01 e R02), M1 (27 móveis rurais, de garagem e de decoração; R03 a R15) e M2 (25 de comércio, escritório e depósito; B01 a B06 e C01 a C06; os andares de cima do B03 e do B05 ficam quase vazios, como no plano). Os móveis militares (X) e de escola, igreja e saúde entram nos lotes M3 e M4: até lá o armário de armas da R15 mantém o ponto de loot antigo.
