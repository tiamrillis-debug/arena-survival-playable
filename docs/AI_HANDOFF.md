# ARENA SURVIVAL — contexto para continuidade

## Estado atual

Em 13/12/2026, o repositório público contém a **build 0.5** de um protótipo web Three.js. A demonstração está publicada em https://tiamrillis-debug.github.io/arena-survival-playable/; o repositório principal `arena-survival` permanece privado e é a fonte do projeto. Este protótipo não é Unreal Engine, APK Android ou a implementação final do jogo.

O workflow [49186707506](https://github.com/tiamrillis-debug/arena-survival-playable/actions/runs/49186707506) publicou o commit `16df9d7` com sucesso. A URL respondeu HTTP 200, serviu o título/build 0.5 e o botão de entrada iniciou a cena 3D no navegador.

A build foi ampliada com props da pista, marcações, gongos, monitor visual, HUD compacto, ADS, luz/laser, recarga animada e controles touch menores. O jogador permanece na faixa frontal, separado por uma divisória física; os quatro bonecos são estáticos e não atiram. Consulte [PLANO_ESTANDE_TREINAMENTO.md](PLANO_ESTANDE_TREINAMENTO.md) para as fases e pendências.

## Referências do Drive

O Google Drive conectado é a fonte oficial dos vídeos e screenshots. As referências foram consultadas nesta iteração; a síntese visual está em `reference-index.md` apenas no ambiente de trabalho, não neste repositório. Nunca copie IDs/URLs privados de Drive para o espelho público. Siga [MEDIA_LIBRARY_GOOGLE_DRIVE.md](MEDIA_LIBRARY_GOOGLE_DRIVE.md). Não use Cloudflare para armazenar, servir ou consultar os vídeos.

Os quatro vídeos mostram gameplay de um galpão industrial amplo com postos/muretas, pista marcada, containers/caixotes, alvos e monitores de impacto, além de HUD, arma em primeira pessoa, ópticas e inventário/equipamento. A build 0.5 reproduz apenas elementos visuais selecionados por blockout procedural. **Não declarar que está idêntica.** A arma, os bonecos, o cenário e o HUD continuam substancialmente mais simples; telas de inventário/equipamento não estão implementadas.

## Evidências de teste da build 0.5

- `node --check` do módulo extraído e `git diff --check`: passaram.
- Chromium com emulação touch horizontal 844×390: iniciou sem exceções JavaScript.
- Joystick para cima aproximou o jogador à divisória, sem cruzá-la; para baixo recuou. Evidência visual em capturas locais de teste (não incluídas neste repositório).
- ADS alinhado desativou um boneco: numa série, contagem 4→3 e munição 30→24; após reduzir a largura da óptica, regressão também desativou um boneco (4→3; munição 30→22 após seis acionamentos, devido à cadência/repetição touch observada).
- Disparo/recarga: 30→29→30. ADS e luz/laser alternaram entre ligado/desligado. Integridade não diminuiu e nenhum boneco atirou.
- Não testado em Android físico nem comparado jogando o APK original; esse jogo não estava instalado/conectado ao ambiente.

## Antes de uma nova alteração

1. Leia o README, este documento, o plano e o código atual.
2. Para trabalho visual, reveja os vídeos pertinentes no Google Drive pelo conector disponível; não presuma nomes, pastas ou IDs.
3. Distinga observação, inferência, teste e item planejado. Preserve o isolamento entre o repositório privado e este espelho público.
4. Não reutilize código, mapas, texturas, modelos ou outros assets proprietários sem autorização/licença; produza recursos próprios ou licenciados.
5. Rode validações e teste no navegador. Não alegue validação em Android físico sem realizá-la.
6. Só diga que o Pages foi atualizado depois do workflow de GitHub Actions terminar com sucesso e a URL pública ser aberta/testada.

## Links

- Jogo: https://tiamrillis-debug.github.io/arena-survival-playable/
- Repositório público: https://github.com/tiamrillis-debug/arena-survival-playable
- Repositório privado (fonte): https://github.com/tiamrillis-debug/arena-survival
