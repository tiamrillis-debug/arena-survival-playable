# Checklist de regressão — Construção

## Menu e entrada

- [ ] Abrir `🔨 CONSTRUIR`, navegar categoria → subcategoria → peça e fechar tocando fora.
- [ ] Selecionar piso, parede, parede para porta, parede para janela, porta, janela, escada e teto.
- [ ] Confirmar por touch sem Pointer Lock; confirmar por mouse/teclado no desktop.
- [ ] Escape/BACK fecha menu; Cancelar não cria peça.

## Posicionamento e estrutura

- [ ] Preview acompanha a mira/toque, muda entre válido e inválido e confirma na mesma posição.
- [ ] Rotação, níveis, grade, bordas, cantos e conexões permanecem estáveis.
- [ ] Peça suspensa inválida; piso → parede → teto é aceito.
- [ ] Porta fechada bloqueia, porta aberta libera; vão de parede permanece livre.

## Edição e dados

- [ ] Selecionar peça do jogador, mover, girar, duplicar e remover.
- [ ] Undo/redo após construir, mover, girar, duplicar e remover.
- [ ] Recarregar restaura peças; exportar/importar V3 valida dados inválidos sem apagar mapa.
- [ ] Migrar rascunhos V1/V2 sem transformar mapa nativo em construção.

## Regressão de jogo

- [ ] Alternar Construção, Mapa e Treinamento sem listeners/objetos duplicados.
- [ ] Combate, bots, câmera, joystick, inventário, portas nativas e mapa seguem funcionais.
- [ ] Verificar console sem erros críticos em desktop, Android retrato e Android paisagem.
