# Colisões e aberturas

Portas construídas possuem colisor próprio. Fechadas bloqueiam o jogador; abertas desativam o colisor e giram a folha visual. A interação é a mesma tecla/ação das portas nativas, mas fica limitada aos registros do jogador.

Paredes com porta/janela são compostas por segmentos, mantendo o vão livre. Objetos nativos continuam usando os colliders do mapa.

Janelas construídas têm regra de passagem definida: `windowWall` mantém o vão estrutural, enquanto a peça `window` instala um colisor de vidro ativo e não atravessável. O vidro também recebe o valor de cobertura físico do catálogo. Não existe, nesta etapa, estado persistente de janela quebrada.
