# Arena Survival — Protótipo jogável 0.8

Protótipo independente de navegador em Three.js para validar a câmera em primeira pessoa e o blockout do estande de treinamento. O módulo Three.js 0.160 e o `GLTFLoader` são carregados por CDN; é necessária conexão à internet.

## Executar

Na raiz do repositório, inicie um servidor estático, por exemplo:

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000/prototype/` no navegador. No celular, use orientação horizontal e toque em **Entrar no treinamento**.

- **Computador:** WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar, Q alternar ADS, F alternar lanterna/laser, C agachar e Espaço pular.
- **Celular:** joystick virtual à esquerda (para cima avança; para baixo recua), arraste a área do jogo para olhar e use os botões à direita para disparo, corrida, recarga, luz/laser, **ABRIR MIRA**, **AGACHAR** e **PULAR**. Mira e agachamento alternam ao toque; os rótulos ativos indicam **FECHAR MIRA** e **LEVANTAR**.

## O que mudou na versão 0.8

- Adicionados os três controles touch solicitados, com ícones, estados visuais/acessíveis e equivalentes de teclado. Os controles podem receber foco e ser acionados com Enter/Espaço; C alterna o agachamento.
- Agachar baixa a câmera de 1,68 m para 1,15 m e reduz a velocidade de movimento. Pular aplica impulso vertical com gravidade, impede pulo duplo em voo e retorna ao chão; a divisória continua bloqueando a faixa dos alvos.
- Os controles e o HUD foram reposicionados/ajustados para landscape estreito, sem sobreposição observada em 844×390, 640×360 e 550×390.
- Mantidas a câmera em primeira pessoa, a divisória, o Mosin do jogador e os controles da versão 0.7. Os quatro alvos agora usam o modelo Soldado e carregam uma cópia do mesmo Mosin.

- Os bots patrulham lateralmente dentro da pista e executam ciclos procedurais de caminhada, agachamento e pulo. Não perseguem nem atiram no jogador.
- O GLB Soldado é carregado com MeshoptDecoder e clonado com SkeletonUtils. O FBX Strafing tem rig Mixamo incompatível com o rig ValveBiped do modelo; por isso, a animação usa ossos proceduralmente.
- Atribuições/licenças dos dois modelos estão em `assets/ATTRIBUTION.md`.

## Testes desta build

- `node --check` do módulo JavaScript extraído e `git diff --check`: passaram.
- Chromium/Playwright com toque emulado: botões visíveis, dentro do viewport e sem sobreposição entre controles ou com HUD em 844×390, 640×360 e 550×390.
- Mira ADS e agachamento alternaram por toque; os atributos ARIA e rótulos corresponderam aos estados. Enter, Espaço e C foram exercitados com foco/teclado.
- Capturas em jogo confirmaram a alteração visual da altura da câmera ao agachar e pular e o retorno após aterrissar.
- Chromium headless com SwiftShader carregou Soldado/Mosin; patrulha, agachamento e pulo foram exercitados. O raycast desativou um bot após três acertos e o reset repôs os quatro; a integridade não sofreu dano.
- `node --check` e `git diff --check`: passaram. A renderização foi testada em Chromium com SwiftShader porque o navegador compartilhado deste ambiente não disponibiliza contexto WebGL.
- Teste de build 0.6 anterior: disparo e recarga `5/20 → 4/20 → 5/19`, mira, lanterna/laser e joystick; a integridade permaneceu cheia e os quatro alvos continuaram presentes.

Os testes foram feitos em navegador emulado, não em aparelho Android físico.

## Limitações conhecidas

É um blockout próprio, não uma reprodução idêntica do jogo de referência, não é Unreal Engine nem APK Android. O cenário, as animações procedurais, as mãos, a iluminação e o HUD continuam simplificados; ainda não há inventário/equipamento, áudio, telemetria real ou otimização medida em aparelho. Os vídeos foram usados como referência visual, mas não houve comparação executável com o APK original nem teste em telefone Android físico. A performance real, especialmente em aparelhos de entrada, ainda precisa ser medida.
