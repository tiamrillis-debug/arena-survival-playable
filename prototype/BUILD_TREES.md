# Biblioteca de árvores — Floresta → Árvores

A categoria `Floresta → Árvores` usa os modelos glTF CC0 do Quaternius Stylized Nature MegaKit já presentes em `assets/vegetation/`.

## Espécies disponíveis

- **Carvalho grande:** copa ampla, tronco robusto e altura variável de aproximadamente 12 a 14,5 m.
- **Árvore de copa ampla:** silhueta alternativa baseada no segundo modelo, com altura aproximada de 10 a 12,5 m.
- **Árvore jovem:** variante menor, com escala aproximada de 6,2 a 8,4 m.
- **Árvore seca:** modelo sem a camada de folhas, preservando tronco e ramificações expostas, com altura aproximada de 9,5 a 12 m.

A seleção fica registrada no `pieceId` da construção e continua compatível com o registro legado `forestTree01`, que é renderizado como `treeOak01`.

## Renderização e posicionamento

O mesmo modelo normalizado é usado no objeto final e no preview. A base do glTF é alinhada ao solo pela caixa envolvente do asset, sem permitir nível ou elevação manual para árvores. A rotação e a escala recebem uma variação determinística derivada do ID da construção, portanto a mesma árvore continua igual após salvar e recarregar.

Materiais, mapas de textura e mapas normais dos assets são preservados. Cada instância recebe materiais próprios para que a transparência do preview não altere árvores já construídas. A variante seca oculta somente os materiais de folhas.

## Colisão e desempenho

Cada espécie tem largura e profundidade próprias no catálogo e usa o colisor OBB existente do editor. O carregamento ocorre junto com os modelos do jogo, com fallback procedural caso um arquivo glTF não esteja disponível. Os modelos têm `frustumCulled` e sombras controladas pelo modo de preview; não há geração automática de floresta.

A distribuição continua exclusivamente manual: o jogador abre o menu, escolhe `Floresta`, entra em `Árvores`, seleciona a espécie, confere o preview e confirma a construção.

## Limitações conhecidas

O blockout ainda usa o pipeline web Three.js. LOD dedicado para árvores muito distantes e instancing das árvores construídas ficam como otimizações futuras caso o volume de construções exija essa etapa. A colisão atual é uma aproximação retangular do tronco e da base, não uma malha física detalhada.
