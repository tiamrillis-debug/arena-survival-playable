# Arena Survival — Protótipo jogável 0.6

Protótipo independente de navegador em Three.js para validar a câmera em primeira pessoa e o blockout do estande de treinamento. O módulo Three.js 0.160 e o `GLTFLoader` são carregados por CDN; é necessária conexão à internet.

## Executar

Na raiz do repositório, inicie um servidor estático, por exemplo:

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000/prototype/` no navegador. No celular, use orientação horizontal e toque em **Entrar no treinamento**.

- **Computador:** WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar, Q alternar ADS e F alternar lanterna/laser.
- **Celular:** joystick virtual à esquerda (para cima avança; para baixo recua), arraste a área do jogo para olhar e use os botões à direita para disparo, corrida, recarga, ADS e luz/laser.

## O que mudou na versão 0.6

- A arma provisória foi substituída pelo Mosin “Mosin rifle”, de GoldGryphon, mantendo a câmera em primeira pessoa. As mãos procedurais continuam visíveis; o rifle provisório fica como fallback caso o GLB falhe ao carregar.
- O arquivo `assets/mosin_rifle.glb` tem 990.212 bytes (aprox. 0,99 MB). Suas três texturas sem transparência foram reduzidas de 2048×2048 para 1024×1024 e reencodadas em JPEG, qualidade 86; a geometria foi preservada. A atribuição e a licença CC BY 4.0 estão em [`assets/ATTRIBUTION.md`](assets/ATTRIBUTION.md).
- HUD e estado de gameplay foram ajustados para carregador de 5 cartuchos e 20 de reserva; o HUD atualiza também a reserva. O protótipo usa 0,85 s entre disparos e 2,2 s para recarregar; são valores de implementação, não parâmetros confirmados do jogo de referência.
- O ADS, o recuo, a recarga visual, a lanterna e o laser continuam disponíveis. O galpão, a divisória e os quatro bonecos-alvo permanecem; os bonecos são estáticos e não atiram no jogador.

## Testes desta build

- `node --check` do módulo JavaScript extraído e `git diff --check`: passaram.
- Chromium/Playwright em emulação móvel touch horizontal **844×390**: a cena e o GLB carregaram; a interface touch apareceu; não houve erros JavaScript nem respostas HTTP de erro.
- Mira ADS e lanterna alternaram; um disparo mudou **5/20 → 4/20**; recarregar mudou para **5/19**. A integridade permaneceu cheia e os quatro alvos continuaram presentes.
- O joystick emulado deslocou a vista para a frente até perto da divisória; a pista dos alvos permaneceu do outro lado. A movimentação foi exercitada no navegador emulado, não em um aparelho físico.

## Limitações conhecidas

É um blockout próprio, não uma reprodução idêntica do jogo de referência, não é Unreal Engine nem APK Android. O cenário, os bonecos, as mãos, a iluminação e o HUD continuam simplificados; ainda não há inventário/equipamento, áudio, alvos móveis, telemetria real ou otimização medida em aparelho. Os vídeos foram usados como referência visual, mas não houve comparação executável com o APK original nem teste em telefone Android físico. A performance real, especialmente em aparelhos de entrada, ainda precisa ser medida.
