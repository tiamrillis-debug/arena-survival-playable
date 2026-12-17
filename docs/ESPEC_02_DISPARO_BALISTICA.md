# Spec 02 — Disparo, balística, fôlego e energia

Legenda: **[O]** observado (fonte pública: física real de munição ou vídeos públicos do gênero) · **[I]** inferido / escolha nossa · **[D]** a definir.

Código: `prototype/weapons/ballistics.js` (física pura + efeitos) e integração em `prototype/index.html`.

## 1. Tempo de voo do projétil
- O tiro deixa de ser instantâneo (hitscan). Cada disparo cria um projétil simulado quadro a quadro, com subpassos de no máximo 1/120 s. **[I]**
- Velocidade de boca por arma (m/s): Mosin 860, AWM 900, AKM 715, PMX 390, pistolas 360–375, escopetas 420. **[O]** ordem de grandeza de munições reais (7,62×54R, .338, 7,62×39, 9 mm, balote 12).
- Arrasto: a velocidade cai com a distância (coeficiente por arma). Fuzil a 500 m chega com ~60–65% da velocidade. **[O]**/**[I]**
- Dano proporcional à energia restante (mínimo 45% do dano base). **[I]**
- Alcance máximo simulado: 1 500 m ou 4 s de voo. **[I]**

Aceite: a 300 m, o Mosin leva ~0,4 s até o alvo; a pistola a 50 m leva ~0,15 s; um alvo a 10 m é atingido no mesmo quadro.

## 2. Queda do projétil
- Gravidade 9,81 m/s² sobre o projétil. **[O]**
- Zeragem: cada arma vem zerada numa distância (fuzis de precisão 100 m, fuzis 100 m, SMG/pistola 25–50 m, escopeta 25 m). Na distância de zeragem o tiro cai exatamente no centro da mira; antes passa um pouco acima, depois cai abaixo. **[O]** é como armas reais são zeradas.
- Ajuste de zeragem pelo jogador. **[D]**

Aceite: Mosin a 300 m cai ~0,45–0,95 m abaixo do centro; a 500 m cai ~2–3,5 m (munição real 7,62×54R zerada a 100 m: ~0,5 m e ~2 m).

## 3. Mira trêmula e fôlego
- Com a mira aberta (ADS), a visão oscila em curva suave (não aleatória a cada quadro). Amplitude depende da arma (pesada/precisão oscila mais devagar e mais longe), postura (agachado −40%), movimento (+120%) e energia baixa (até +100%). **[I]**
- Segurar o fôlego: botão **FÔLEGO** no celular (aparece só com a mira aberta) ou **Shift** no PC com a mira aberta. Reduz a oscilação a ~12% por até 4 s. **[I]**
- Depois de 4 s (ou soltando), o fôlego recarrega; se esgotar, há 2,5 s de tremor forte (2×) antes de poder segurar de novo. **[I]**
- Segurar o fôlego gasta um pouco de energia. **[I]**

Aceite: com fôlego segurado, a mira fica praticamente parada; ao estourar o tempo, treme mais que o normal.

## 4. Barra de energia (stamina) e corrida
- Corrida pelo botão CORRER / Shift: **6,2 m/s**, só um pouco mais rápida que o movimento normal (4,2 m/s). Antes era 30 m/s. **[I]** pedido do jogador: "apenas um pouco mais rápido, como na vida real".
- Energia 0–100. Correr gasta 11/s (~9 s de corrida cheia). Pular gasta 8. **[I]**
- Recupera 14/s parado e 8/s andando, depois de 0,8 s sem gastar. **[I]**
- Com energia em 0 não corre até voltar a 25. **[I]**
- HUD: barra ENERGIA embaixo da INTEGRIDADE. **[I]**

## 5. Projétil visível
- Todo projétil desenha um rastro luminoso fino + ponto (traçante) do cano até o impacto. Em tiro curto ele atinge no mesmo quadro e não aparece; em tiro longo dá para ver o projétil indo e caindo, inclusive pela luneta. **[I]**

## 6. Recuo
- O recuo sobe a mira (~50% mais que antes) com leve desvio lateral aleatório e **não volta sozinho**: soma direto no ângulo de visão do jogador. O jogador desce a mira (arrastar para baixo / mouse) ou compensa enquanto atira. **[I]** pedido do jogador.
- A subida é aplicada em ~70 ms (suave), não num salto. Agachado reduz 20%. **[I]**

## 7. Impactos
- Ao bater em superfície: nuvem de poeira (partículas que sobem e somem em ~0,8 s) na cor da superfície + marca de tiro (decal escuro) que **fica** no lugar. **[I]**
- Limite de 80 marcas; a mais antiga some quando passa disso (desempenho no celular). **[I]**
- Ao acertar soldado/boneco: borrifo vermelho, sem marca. **[I]**
- Marcas presas ao objeto atingido (porta que abre leva a marca). **[I]**

## Fora de escopo agora **[D]**
Penetração de paredes, ricochete, vento, ajuste de zeragem, balística dos tiros dos bots, sincronização em servidor dedicado (o modelo de projétil já é determinístico por subpasso para isso).
