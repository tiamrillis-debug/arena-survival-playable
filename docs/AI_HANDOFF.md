# ARENA SURVIVAL — contexto para continuidade

## Estado atual

Em 13/12/2026, o repositório público contém a **build 0.6** de um protótipo web Three.js. A demonstração está publicada em https://tiamrillis-debug.github.io/arena-survival-playable/; o repositório principal `arena-survival` permanece privado e é a fonte do projeto. Este protótipo não é Unreal Engine, APK Android ou a implementação final do jogo.

O workflow [49194268325](https://github.com/tiamrillis-debug/arena-survival-playable/actions/runs/49194268325) publicou o commit `6ccb77b` com sucesso. A URL respondeu HTTP 200, serviu `BUILD 0.6` e o asset `assets/mosin_rifle.glb` respondeu HTTP 200 com 990.212 bytes; a cena foi iniciada no navegador e o rifle ficou visível em primeira pessoa.

A build 0.6 substitui a arma provisória por um Mosin licenciado (GoldGryphon, CC BY 4.0), otimizado para download móvel. Mantém o carregador 5/20, ADS, recuo, recarga, lanterna/laser e controles touch. O jogador permanece atrás da divisória; os quatro bonecos são estáticos e não atiram. A atribuição está em [prototype/assets/ATTRIBUTION.md](../prototype/assets/ATTRIBUTION.md). Consulte [PLANO_ESTANDE_TREINAMENTO.md](PLANO_ESTANDE_TREINAMENTO.md) para as fases e pendências.

## Referências do Drive

O Google Drive conectado é a fonte oficial dos vídeos e screenshots. Nunca copie IDs/URLs privados de Drive para o espelho público; siga [MEDIA_LIBRARY_GOOGLE_DRIVE.md](MEDIA_LIBRARY_GOOGLE_DRIVE.md). Não use Cloudflare para armazenar, servir ou consultar os vídeos.

Os vídeos mostram gameplay de um galpão industrial com postos/muretas, pista marcada, containers/caixotes, alvos e monitores de impacto, além de HUD, arma em primeira pessoa, ópticas e inventário/equipamento. A build reproduz somente alguns elementos observáveis; **não declarar que está idêntica**. Cenário, bonecos, mãos, iluminação e HUD continuam simplificados, e telas de inventário/equipamento não estão implementadas.

## Evidências de teste da build 0.6

- `node --check` do módulo extraído e `git diff --check`: passaram.
- Playwright/Chromium em emulação touch horizontal 844×390: a cena e o GLB carregaram, a interface touch apareceu e não houve erros JavaScript ou respostas HTTP de erro.
- ADS e lanterna/laser alternaram; disparo e recarga mudaram a munição `5/20 → 4/20 → 5/19`.
- O joystick emulado avançou a vista em direção à divisória; os quatro alvos permaneceram presentes e a integridade não caiu. Nenhum bot atirou.
- A build publicada foi aberta no navegador; o modelo estava visível. Não testado em Android físico nem comparado jogando o APK original.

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
