# ESPEC 06 — Animações de personagens e recargas

Versão 0.2 · 17/12/2026 · Status: primeira pessoa e corpo inteiro (Quaternius + Mixamo) implementados

Legenda: **[O]** Observado (fonte pública) · **[I]** Inferido (nossa proposta, pode mudar) · **[D]** A definir (pergunta para a pessoa)

---

## 1. Objetivo

1. Corpo inteiro animado para **outros jogadores** (o jogo é online e um jogador vê o outro), **bots soldados** e, depois, **zumbis**.
2. Animações em **primeira pessoa** (mãos + arma) para:
   - troca de carregador;
   - colocar munição dentro do carregador;
   - ciclo de ferrolho (rifles de ferrolho, ex.: Mosin, AWM);
   - espingarda: ação de repetição (bomba/pump) e recarga cartucho por cartucho.
3. A mesma ação também aparece, simplificada, no corpo de terceira pessoa para quem está olhando de fora.

## 2. Situação atual (conferido no repositório em 17/12)

- `prototype/weapons/viewmodel.js` já toca clipes por nome (`Idle, Walk, Sprint, Fire, Reload, ADS, Draw`). Hoje só existem as poses `Grip_L`/`Grip_R`; a recarga é **procedural** (a arma sobe e o carregador some/volta), sem mãos de verdade.
- Esqueleto das mãos FP (`maos_fp.glb`): `forearm, hand` e 3 falanges por dedo. Serve para animar recargas.
- Bots usam `soldado.glb` (Sketchfab, CC BY 4.0), esqueleto **ValveBiped** de 144 ossos, **sem nenhum clipe**. O andar dos bots é feito girando ossos no código (`animateBots`).
- Alguns modelos importados já trazem clipes de recarga (servem de **referência de tempo**, não de solução final): `m4_…fps_weapon_animations_pack` (Reload, Reload_Empty), `animated_shotgun` (ReloadStart, Reload, ReloadEnd), `pistol_43_tactical` (Reload), `akm_reload_animation`.

## 3. Ferramentas: o que usar para cada coisa

| Necessidade | Ferramenta | Por quê |
|---|---|---|
| Corpo inteiro (andar, correr, agachar, deitar, mirar, atirar, recarregar genérico, levar tiro, morrer, zumbis) | **Mixamo**, via `mixamo-mcp` ou baixando à mão | Biblioteca grande de movimentos humanos prontos, grátis e livres de royalties em jogos comerciais **[O]** ([FAQ Adobe](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html)). Não pode redistribuir os arquivos soltos; dentro do jogo pode. |
| Recargas em primeira pessoa, ferrolho, bomba da espingarda, municiar carregador | **Blender** (addon MCP já instalado, porta 9876), quadros-chave feitos por script | O Mixamo **não tem** essas animações: ele anima só o esqueleto humano, sem peças da arma (carregador, ferrolho, bomba, cartucho) e sem precisão de dedos. |
| Juntar tudo e exportar | Blender → `.glb` com clipes nomeados | O jogo já lê clipes de `.glb` por nome. |

### 3.1 Como o `mixamo-mcp` funciona (lido no código)

- É um programa em Python que abre o site mixamo.com num Chromium controlado (Playwright) e expõe ferramentas: buscar animação, escolher, ajustar “in place”/espelhar, enviar personagem para o Auto-Rigger e baixar FBX.
- Precisa rodar **no notebook da pessoa** (o site do Mixamo não é acessível a partir do meu servidor na nuvem).
- Instalação: Python 3.10+, `pip install -r requirements.txt`, `playwright install chromium`, registrar o servidor no Claude Code do notebook.
- Login: **a pessoa entra uma vez com a conta Adobe** na janela que ele abre; a sessão fica salva.
- Risco: é automação de site não oficial; se a Adobe mudar a página, ele quebra. Plano B: eu passo a lista exata e a pessoa baixa à mão (≈ 30 arquivos).

## 4. Corpo inteiro (terceira pessoa)

### 4.1 Personagem

- **[I]** Passo 1: enviar o `soldado` ao Auto-Rigger do Mixamo (em pose T/A). Ele recebe o esqueleto padrão do Mixamo, e todas as animações servem direto.
- **[I]** Se o Auto-Rigger falhar com esse modelo: no Blender, transferir as animações do esqueleto Mixamo para o ValveBiped (retarget por mapa de ossos).
- **[D]** Personagem definitivo dos jogadores (roupas, variação). O soldado atual é provisório.

### 4.2 Lista de clipes (todos “in place”, 30 fps)

Locomoção (pernas): parado, andar frente/trás/lados, correr, corrida rápida, agachado parado/andando, deitado parado/rastejando, pular (início/ar/queda), girar no lugar.
Tronco/braços (camada de cima): segurar rifle, mirar rifle, atirar rifle, recarregar rifle, segurar/mirar pistola, recarregar pistola, trocar de arma, usar item/curativo, coletar no chão.
Reações: levar tiro (frente/costas), morrer (frente/costas), cair desacordado **[D]**.
Zumbis: andar, correr, atacar, levar tiro, morrer, comer cadáver (Mixamo tem pacote de zumbi) **[O]**.

### 4.3 Como tocar no jogo

- **Duas camadas**: pernas tocam a locomoção, tronco e braços tocam a ação (mira, recarga). O ângulo vertical da mira gira a coluna (olhar para cima/baixo).
- **Rede (multiplayer)**: não se enviam ossos. Cada jogador envia um estado pequeno: postura, direção e velocidade, ângulo da mira, arma, e “ação atual + hora em que começou”. Cada celular toca a animação localmente. Cabe nos 100 jogadores por mapa.
- **Desempenho (Poco X5 Pro)**: perto (< 40 m) anima todo quadro; 40–150 m anima a cada 2–3 quadros; > 150 m pose congelada ou modelo simplificado. Pernas e braços do jogador local nunca aparecem em 3ª pessoa (câmera é toda em 1ª pessoa).
- Bots usam exatamente o mesmo sistema (só trocam o “dono” do estado: a IA no lugar do jogador).

## 5. Primeira pessoa: recargas

Regra geral **[I]**: a munição muda **no momento certo da animação** (evento), não no fim do clipe. Cancelar antes do evento não muda nada; depois do evento, o que já aconteceu fica. Os sons também saem desses eventos.

Respeita a regra do inventário já aprovada: munição solta → carregador → arma.

### 5.1 Troca de carregador (AKM, carabina, pistolas)

| Clipe | Quando | Eventos | Duração [I] |
|---|---|---|---|
| `Reload` (tática) | ainda tem bala na câmara | `mag_out` · `mag_in` | rifle 2,2 s · pistola 1,6 s |
| `Reload_Empty` | arma vazia | `mag_out` · `mag_in` · `charge` (puxar alavanca) | rifle 2,8 s · pistola 2,0 s |

- Usa o carregador com mais balas do colete/bolso. O carregador retirado volta para o colete com as balas que tinha (não some) **[I]**.
- Correr cancela a recarga; mirar não **[I]**.

### 5.2 Colocar munição no carregador

- **[I]** Feito pela tela do inventário (arrastar munição sobre o carregador) ou automático pelo botão de recarga quando não há carregador cheio.
- Animação FP: mão esquerda segura o carregador na frente, polegar direito empurra bala por bala. Clipe `MagLoad_Round` em laço, ~0,5 s por bala, evento `round_in` em cada volta. Pode interromper a qualquer momento.
- 3ª pessoa: mãos na altura do peito com movimento repetido.

### 5.3 Rifle de ferrolho (Mosin, AWM)

| Clipe | Quando | Eventos | Duração [I] |
|---|---|---|---|
| `Bolt` | depois de cada tiro | `bolt_open` (cápsula sai) · `bolt_close` (nova bala na câmara) | 0,9 s |
| `Reload_Start` | abre o ferrolho para municiar | `bolt_open` | 0,5 s |
| `Reload_Clip` | Mosin vazio: pente de 5 | `clip_in` (5 balas) | 1,4 s |
| `Reload_Insert` | bala a bala (laço) | `round_in` | 0,55 s cada |
| `Reload_End` | fecha o ferrolho | `bolt_close` | 0,5 s |

- Na mira com luneta, o ferrolho tira o olho da luneta durante o ciclo e volta sozinho **[I]** (respeitando a regra da luneta 3D real).
- AWM usa carregador destacável: segue 5.1 + `Bolt` **[I]**.

### 5.4 Espingarda (repetição por bomba)

| Clipe | Quando | Eventos | Duração [I] |
|---|---|---|---|
| `Pump` | depois de cada tiro | `pump_back` (cápsula sai) · `pump_forward` | 0,6 s |
| `Reload_Start` | inclina a arma | — | 0,4 s |
| `Reload_Insert` | cartucho a cartucho (laço) | `shell_in` | 0,5 s cada |
| `Reload_End` | volta à posição; faz `Pump` se a câmara estava vazia | `pump_*` | 0,4 / 0,9 s |

- Atirar ou correr durante o laço interrompe depois do cartucho atual **[I]**.

## 6. Formato dos arquivos

- Um `.glb` por arma em FP: mãos + arma, com ossos/objetos móveis chamados `Magazine`, `Bolt`, `Pump`, `Shell`, `Round`, `Clip`.
- Clipes com os nomes das tabelas acima. Eventos ficam em `armas.json` em segundos, ex.: `"events": {"Reload": {"mag_out": 0.55, "mag_in": 1.45}}`.
- Corpo inteiro: `personagem.glb` com todas as animações dentro (sem pele duplicada), comprimido.

## 7. Critérios de aceite

1. Outro jogador/bot visto a 5 m anda, corre, agacha, mira para cima e para baixo e recarrega sem “deslizar” os pés.
2. Na troca de carregador o carregador **sai da arma e vai para a mão**; a contagem de balas muda só no `mag_in`.
3. Mosin: atirar → ferrolho anima → só depois pode atirar de novo. Recarga com pente quando vazio, bala a bala quando não.
4. Espingarda: atirar → bomba; recarregar cartucho por cartucho, interrompível pelo disparo.
5. Municiar carregador mostra bala a bala e pode parar no meio sem perder balas.
6. No Poco X5 Pro, com 20 personagens animados na tela, o jogo não cai mais de 5 fps em relação a hoje.
7. Funciona com e sem o arquivo novo (sem ele, volta ao procedural de hoje).

## 8. Ordem de trabalho proposta

1. Instalar o `mixamo-mcp` no notebook, login Adobe (passo da pessoa).
2. Corpo inteiro: Auto-Rigger + ~30 clipes do Mixamo → Blender → `personagem.glb` → bots passam a usar.
3. FP: Mosin (ferrolho + pente), depois espingarda, depois AKM/carabina, depois municiar carregador.
4. Sincronizar o estado de animação na rede quando o servidor multiplayer existir.

## 8.1 O que já está feito (fase 1, 17/12)

- `prototype/weapons/fp-actions.js`: motor de quadros-chave com eventos, sequências com laço (bala a bala) e interrupção pelo disparo. Testes em `tests/domain/fp-actions.test.mjs`.
- `prototype/assets/viewmodel/acoes.json`: as animações (dados editáveis). `armas.json` liga cada arma às suas peças móveis (`parts`) e ações (`actions`).
- Mosin: ferrolho depois de cada tiro (cápsula sai), recarga com pente de 5 quando vazia e bala a bala quando não.
- Espingarda (`animated_shotgun`, Remington): bomba depois do tiro, recarga cartucho a cartucho, bomba no fim quando vazia.
- AKM e G17: troca de carregador tática e vazia (alavanca/ferrolho no fim).
- Munição muda nos eventos (`round_in`, `clip_in`, `shell_in`, `mag_in`). Atirar durante a recarga bala a bala para depois da bala atual.
- `prototype/acoes.html`: página de conferência (escolhe arma e ação, câmera lateral/perto, velocidade 0,25×).
- Os objetos de mão (bala, pente, cartucho, cápsula) são gerados no código.

- Encher carregador (proposta, aguardando a escolha da pessoa): 0,5 s por bala; com a mochila fechada as mãos aparecem segurando o carregador e empurrando bala a bala (`municiar`); atirar ou mirar interrompe.

- Corpo inteiro (17/12): o login Google recusou o navegador automatizado do mixamo-mcp. A pessoa escolheu usar os dois caminhos: pacote Quaternius CC0 agora e Mixamo pelo Chrome dela depois (fuzil e zumbis). `soldado_animado.glb` tem 21 animações (parado, andar, trotar, correr, agachado, morrer, levar tiro, pular, pistola...). Os bots tocam por estado (parado/andando/correndo/agachado), reagem ao tiro e morrem com animação; longe da câmera a animação atualiza menos vezes. Página `prototype/bonecos.html`.

- Mixamo (17/12): 20 animações baixadas pelo Chrome da pessoa (12 de fuzil e 8 de zumbi) e passadas para o esqueleto do soldado (`retarget_mixamo_para_soldado.py`). `soldado_animado.glb` agora tem 41 clipes (5,7 MB). Os bots usam as de fuzil: parado, andar, correr, agachado, mira quando estão em combate, tiro quando disparam, impacto e morte. O fuzil do bot agora fica preso na mão direita (calibrado na pose de tiro) e acompanha a animação, inclusive ao morrer.

Falta: ajuste fino das mãos (dedos), demais armas, inimigo zumbi (as animações já estão no arquivo; falta o modelo e o comportamento).

## 9. Perguntas em aberto

- **[D]** A mensagem terminou em “Assim como você também deve criar duas novas…”: duas novas o quê?
- **[D]** Prefere instalar o `mixamo-mcp` no notebook (eu controlo o Mixamo) ou baixar à mão pela lista?
- **[D]** Personagem definitivo dos jogadores (o soldado atual serve por enquanto?).
