# Móveis e objetos (plano de mobília)

Plano aprovado: lotes M0 a M6, 128 objetos (98 de interior e 30 de exterior).
Este diretório gera os móveis no Blender e o teste de passagem.

| Arquivo | O que faz |
| --- | --- |
| `moveis.py` | Kit de móveis (usa as primitivas de `scripts/construcoes/kit.py`). Cada móvel vira `prototype/assets/moveis/<ID>.glb`; `salvar_catalogo` escreve `moveis.json` (nome, colisões, ponto de vasculhar, cor pintável, cores e tabelas de loot). Versões `_r` = revirado. |
| `textura_tecido.py` | Textura própria de tecido (`assets/construcoes/texturas/tecido_*.jpg`). |
| `passagem.py` | Teste de passagem: para cada arranjo e estado, anda de fora da casa até todos os cômodos e até a frente de cada móvel de vasculhar (raio do jogador 0,42 m). Também acusa móvel dentro da parede ou encostado em outro. |
| `gerar_m0.py` | Gera tudo e roda o teste: `python gerar_m0.py -- R01 R02` (com o módulo `bpy` 5.x). |

Nas construções (`scripts/construcoes/modelos_l*.py`):

- `s.comodo(nome, x0, y0, x1, y1)` marca um cômodo (só para o teste).
- `s.mov('Q01', x, y, giro, grupo='quarto1', v=0, estado='r', cor='azul', z=...)` põe um móvel. `giro` em graus (0 = frente para −Y, parede atrás em +Y). `grupo` é o cômodo; `v` a variante do arranjo (o jogo sorteia uma por cômodo); `estado` `'a'` só arrumado, `'r'` só revirado. No revirado, o móvel troca para a versão `_r` quando ela existe.

No jogo (`prototype/world/moveis.js`): a casa sorteia arranjo e estado sempre iguais para o mesmo lugar, junta os móveis numa malha por material (até 7 por casa), monta perto de 50 m e mostra até 35 m. As colisões entram com as da casa; os pontos de vasculhar viram `kind: 'busca'` na lista de loot. Vitrine: `prototype/moveis.html`. Teste no jogo: `node scripts/test-moveis.mjs http://localhost:8765/index.html`.
