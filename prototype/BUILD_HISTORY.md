# Histórico de construção

O histórico registra transações concluídas, não movimentos do preview. Cada operação guarda dados suficientes para reconstruir meshes, colliders e registros: `add`, `remove` e `move` (incluindo rotação). Undo aplica o estado anterior; redo reaplica o posterior.

Uma nova operação após undo limpa o redo. Importação é transação de substituição e inicia um histórico limpo.
