# Arena Survival — protótipo web 1.0

Protótipo independente de FPS em Three.js 0.160. Three.js e `GLTFLoader` são carregados por CDN; o jogo precisa de internet.

## Executar

Na raiz do repositório, inicie um servidor estático:

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000/prototype/`. No celular, use orientação horizontal.

## Modos

A tela inicial tem dois botões. **Treinamento** mantém o estande com divisória e quatro bots passivos. **Mapa** carrega o blockout procedural da Ilha de Várzea, em escala de 10 × 10 km, com grade de 10 × 10 setores, costa, rio, estradas, vegetação, POIs, minimapa e seis soldados hostis na área inicial.

Os soldados do Mapa têm pontos de vida, patrulham perto do ponto inicial, miram no jogador e disparam em intervalos. Os tiros causam dano. Ao serem eliminados, os soldados permanecem no local como cadáveres persistentes. O inventário é saqueado pela ação LUTEAR a até 2 metros; não há drop automático de bot no chão. Os quatro bots do Treinamento permanecem passivos.

## Controles

- **Computador:** WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar, Q abrir/fechar mira ADS, F alternar lanterna/laser, C agachar, Espaço pular e E recolher itens próximos.
- **Celular:** joystick virtual à esquerda, arraste a área do jogo para olhar e use os botões à direita para disparo, corrida, recarga, luz/laser, mira, agachamento e salto. Os rótulos da mira e do agachamento mudam enquanto ativos.

A câmera continua em primeira pessoa e o rifle usa o Mosin existente. As mãos procedurais, a iluminação, as animações e o HUD continuam simplificados. A atribuição e as licenças dos modelos estão em `assets/ATTRIBUTION.md`.

## Blockout e dados

O gerador de terreno e POIs está em `island-map.js`. Os JSONs em `data/island_of_varzea/` registram o manifesto, os 12 POIs, setores, estradas, regras de spawn, loot e catálogo de assets.

Os centros dos POIs são aproximados. O traçado do rio, as estradas e o relevo são inferidos, porque a especificação recebida não fornece heightmap nem rede final de vias. As contagens de inimigos por POI e as tabelas de loot são dados de ajuste; a build inicial não distribui inimigos e loot por todos os setores.

O cenário é um blockout procedural. Não há streaming de setores, LOD ou inventário completo. A escala cobre 10 × 10 km, mas os detalhes e a distribuição do mundo ainda não equivalem ao mapa final.

## Terreno e física do chão

A malha do relevo é um `PlaneGeometry` de 160 × 160 divisões rotacionado em -90° no eixo X. Depois dessa rotação o eixo local Y aponta para -Z no mundo, por isso a coordenada lógica de um vértice é `z = 5000 + pa.getY(i)`. Até a correção da queda perto da água o código usava `5000 - pa.getY(i)`, o que espelhava o relevo em relação à física: o personagem afundava nas encostas e caminhava sobre o oceano em 10,7% do mapa, sem fundo para pousar.

Agora `createIslandMap` guarda a grade de alturas 161 × 161 usada na própria malha e `terrainHeight(x, z)` interpola essa grade com os mesmos triângulos do `PlaneGeometry`, então o chão visível e o chão físico são o mesmo. Sobre essa base, `index.html` usa `WATER_WALK_LIMIT = -0,35` como limite de água rasa, chama `enforceTerrainContact()` depois de `resolveEmbeddedPlayer()` para recolocar o personagem na superfície e `recoverPlayerFromWater()` para devolver à margem quem estiver submerso por um save antigo.

O contorno cartográfico foi reconstruído para seguir a referência do arquipélago: uma ilha principal assimétrica e larga, com baías, penínsulas e recortes costeiros, mais uma ilha sul separada. O minimapa usa a mesma máscara e a mesma grade de alturas do terreno 3D, com água sombreada, praia, hillshade, relevo por faixas de altitude, curvas discretas, lago, rios e rotas de estrada provenientes dos dados do mundo; rotas de POIs antigos que cairiam fora da nova terra são omitidas para não atravessar o oceano.

A água usa `ShaderMaterial` procedural, sem textura externa. O oceano recebe ondas em duas escalas e brilho amplo; rios recebem ondulação menor, mais rápida e direcional; o lago usa a mesma base com fluxo suave e não direcional. O shader é uma única camada por corpo d’água, com geometria do oceano subdividida em 96 × 96 para deslocamento de vértices, `depthWrite` ativo e material opaco para evitar flickering e problemas de ordenação de transparência. O relógio é atualizado uma vez por frame em `mapState.updateWater(dt)` e os parâmetros foram mantidos leves para mobile.

## Otimização e testes da build 1.0

Para reduzir carga gráfica, o Mapa usa terreno com grade de 160 × 160, água procedural com duas a três ondas matemáticas por fragmento, 240 árvores instanciadas, distância de visão menor e resolução interna limitada. A cena deixa de ser renderizada enquanto o menu ou o resultado final estão abertos. Durante o jogo, o loop aceita deltas de até 250 ms para evitar que os temporizadores de combate parem em taxas de quadros baixas. O treinamento mantém o limite de resolução original.

Teste em Chromium headless com SwiftShader, viewport 640 × 360:

- Quatro bots do Treinamento continuaram sem hostilidade; a integridade ficou em 100% após três segundos.
- No Mapa, seis soldados foram criados como hostis. A integridade caiu de 100% para 86% em sete segundos.
- A validação estática confirma que o fluxo de morte não chama mais o drop legado e que a restauração, transferência e expiração de cadáveres estão conectadas ao save local. O fluxo interativo completo ainda requer navegador com GPU e teste touch/Android.
- Nenhum erro JavaScript ou de console foi registrado. `node --check`, validação dos sete JSONs e `git diff --check` passaram.

O teste não mediu desempenho em celular físico. Controles touch em aparelho Android e comparação com o APK original continuam pendentes.

Consulte [`../MAP_CHANGELOG.md`](../MAP_CHANGELOG.md) para o registro da build 1.0.
