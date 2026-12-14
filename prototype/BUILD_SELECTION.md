# Seleção final da peça

O catálogo e os selects legados não são mais a fonte usada para confirmar uma construção. Ao escolher a peça final, `buildPlacementPieceId` é armado e permanece como fonte exclusiva do preview, do raycast e da confirmação até cancelar ou concluir o posicionamento.

Isso impede que a atualização de categoria reponha silenciosamente o primeiro item — anteriormente o piso — depois que o jogador escolhia parede, teto, porta ou outra peça.
