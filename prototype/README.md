# Arena Survival — protótipo web

Protótipo independente de FPS em Three.js 0.160. A demonstração mantém o Treinamento e oferece um blockout explorável do Arquipélago de Várzea.

## Executar

Na raiz do repositório, inicie um servidor estático:

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000/prototype/`. No celular, use orientação horizontal.

## Modos

A tela inicial tem dois botões. **Treinamento** mantém o estande com divisória e quatro bots passivos. **Mapa** carrega o blockout procedural do Arquipélago de Várzea, em escala de 10 × 10 km, com três massas terrestres separadas, duas pontes elevadas caminháveis, grade de 10 × 10 setores, rios, estradas, vegetação, 18 POIs, minimapa e 60 soldados hostis: seis perto da entrada e 54 em grupos junto aos POIs.

Os soldados do Mapa têm pontos de vida, patrulham, miram no jogador e disparam em intervalos. Ao serem eliminados, permanecem como cadáveres saqueáveis a até 2 metros pela ação LUTEAR. Ao entrar novamente no Mapa, os 60 soldados reaparecem; cadáveres ainda dentro do período de persistência conservam o saque. Não há drop automático de bot no chão. Os quatro bots do Treinamento permanecem passivos.

## Controles

- **Computador:** WASD mover, Shift correr, mouse olhar, clique esquerdo disparar, R recarregar, Q abrir/fechar mira ADS, F alternar lanterna/laser, C agachar, Espaço pular e E recolher itens próximos.
- **Celular:** joystick virtual à esquerda, arraste a área do jogo para olhar e use os botões à direita para disparo, corrida, recarga, luz/laser, mira, agachamento e salto. Os rótulos da mira e do agachamento mudam enquanto ativos.

A câmera continua em primeira pessoa e o rifle usa o Mosin existente. As mãos procedurais, a iluminação, as animações e o HUD continuam simplificados. A atribuição e as licenças dos modelos estão em `assets/ATTRIBUTION.md`.

## Blockout e dados

O gerador de terreno e POIs está em `island-map.js`; as cadeias de relevo, passes e macroformas amplas estão em `world/mountain-relief.js`. Os JSONs em `data/island_of_varzea/` registram o manifesto, os 18 POIs, 100 setores, 18 conexões de estrada (incluindo as duas pontes), regras de spawn, loot e catálogo de assets.

O mapa é um blockout autoral guiado pela leitura geral da referência, não uma cópia de sua silhueta. As áreas cartográficas aproximadas são 61,79 km² para a ilha principal, 5,11 km² para a ilha meridional e 3,16 km² para a ilha sudeste. Duas pontes elevadas cruzam os canais e integram a consulta física/caminhabilidade; os caminhos são propostas ainda não levantadas em campo. Os centros de POI, rios, estradas e relevo não são arte final. As contagens de inimigos por POI e as tabelas de loot são dados de ajuste; a build inicial não distribui inimigos e loot por todos os setores.

O cenário é um blockout procedural. Não há streaming de setores, LOD ou inventário completo. A escala cobre 10 × 10 km, mas os detalhes e a distribuição do mundo ainda não equivalem ao mapa final.

## Terreno e física do chão

A malha do relevo é um `PlaneGeometry` de 160 × 160 divisões rotacionado em -90° no eixo X. Depois dessa rotação o eixo local Y aponta para -Z no mundo, por isso a coordenada lógica de um vértice é `z = 5000 + pa.getY(i)`. Até a correção da queda perto da água o código usava `5000 - pa.getY(i)`, o que espelhava o relevo em relação à física: o personagem afundava nas encostas e caminhava sobre o oceano em 10,7% do mapa, sem fundo para pousar.

Agora `createIslandMap` guarda a grade de alturas 641 × 641 usada na própria malha e `terrainHeight(x, z)` interpola essa grade com os mesmos triângulos do `PlaneGeometry`, então o chão visível e o chão físico são o mesmo. Sobre essa base, a altura física composta também inclui os perfis das pontes; `index.html` usa `WATER_WALK_LIMIT = -0,35` como limite de água rasa, chama `enforceTerrainContact()` depois de `resolveEmbeddedPlayer()` para recolocar o personagem na superfície e `recoverPlayerFromWater()` para devolver à margem quem estiver submerso por um save antigo.

O contorno cartográfico usa três massas separadas: uma ilha principal assimétrica, a ilha meridional e a ilha do sudeste. O minimapa usa a mesma máscara e grade de alturas do terreno 3D, com hillshade, faixas de altitude, rios, rotas explicitamente roteadas, as duas pontes e identificadores dos POIs.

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
