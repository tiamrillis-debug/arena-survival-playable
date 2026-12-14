# Arena Survival — Protótipo jogável 0.9

Protótipo independente de navegador em Three.js para validar câmera em primeira pessoa e o blockout do estande de treinamento. Three.js 0.160 e `GLTFLoader` são carregados por CDN; é necessária conexão à internet.

## Executar

Na raiz do repositório, inicie um servidor estático, por exemplo:

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000/prototype/` no navegador. No celular, use orientação horizontal e toque em **Entrar no treinamento**.

- **Computador:** WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar, Q alternar ADS, F alternar lanterna/laser, C agachar e Espaço pular.
- **Celular:** joystick virtual à esquerda (para cima avança; para baixo recua), arraste a área do jogo para olhar e use os botões à direita para disparo, corrida, recarga, luz/laser, **ABRIR MIRA**, **AGACHAR** e **PULAR**. Mira e agachamento alternam ao toque; os rótulos ativos indicam **FECHAR MIRA** e **LEVANTAR**.

## O que mudou na build 0.9

- Ajustado somente o Mosin em primeira pessoa: escala maior e posição mais próxima, com parte da arma podendo sair do enquadramento como nas imagens de referência.
- Adicionada/ajustada a luneta no rifle do jogador e reposicionada para acompanhar o corpo da arma.
- As mãos procedurais foram refeitas com mangas em tom cáqui/bege, punhos e luvas escuras acolchoadas; a composição foi comparada em viewport 1600×720 (mesma proporção 20:9 das imagens de referência).
- A câmera continua em primeira pessoa. A divisória, os quatro bots, sua patrulha/animações e os controles existentes não foram alterados por essa revisão visual.
- A semelhança é aproximada, não idêntica: o visual das mãos é procedural e ainda difere dos prints em forma, textura e pose.

## Comportamento preservado da build 0.8

- Os quatro bots usam o modelo Soldado e carregam uma cópia do mesmo Mosin.
- Patrulham lateralmente dentro da pista e executam ciclos procedurais de caminhada, agachamento e pulo. Não perseguem nem atiram no jogador.
- O GLB Soldado é carregado com MeshoptDecoder e clonado com SkeletonUtils. O FBX Strafing tem rig Mixamo incompatível com o rig ValveBiped do modelo; por isso, a animação usa ossos proceduralmente.
- Atribuições/licenças dos dois modelos estão em `assets/ATTRIBUTION.md`.

## Testes da build 0.9

- `node --check` do módulo JavaScript extraído e `git diff --check`: passaram.
- Chromium com SwiftShader, a 1600×720: cena e modelos carregaram; captura hip-fire/ADS analisada; sem erros JavaScript ou de console.
- Teste funcional local: disparo alterou munição de 5 para 4; recarga restaurou 5 cartuchos e reduziu a reserva de 20 para 19; ADS e agachar alternaram; quatro bots permaneceram ativos.
- Controles e HUD da build 0.8 não foram redesenhados nesta revisão. O viewport 844×390 foi renderizado, mas essa execução usou ponteiro desktop; não conta como novo teste touch. Não houve teste em aparelho Android físico.

## Limitações conhecidas

É um blockout próprio, não uma reprodução idêntica do jogo de referência, não é Unreal Engine nem APK Android. Cenário, animações procedurais, mãos, iluminação e HUD continuam simplificados; não há inventário/equipamento, áudio, telemetria real ou otimização medida em aparelho. Não houve comparação executável com o APK original. A performance real, especialmente em aparelhos de entrada, ainda precisa ser medida.
