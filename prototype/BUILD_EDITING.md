# Edição individual

Construções do jogador são selecionáveis por raycast apenas quando o modo de posicionamento não está armado. A seleção percorre meshes-filhos até o grupo com `buildEditId`, destaca a peça e permite mover com preview, girar, duplicar com novo ID e remover.

Mover só altera o registro depois da confirmação. Cancelar restaura a posição anterior; objetos nativos do mapa e o terreno não entram na seleção.
