# Mãos e arma do Blender → jogo (primeira pessoa)

O jogo lê `prototype/assets/viewmodel/viewmodel.json`. Se esse arquivo não
existir, voltam as mãos simples.

Código: `prototype/weapons/viewmodel.js`. Teste: `scripts/test-blender-assets.mjs`.

## Arquivos atuais

| Arquivo | Conteúdo |
|---|---|
| `carabina_com_maos_fp.glb` | Mãos e carabina já alinhadas. **É o arquivo que o jogo usa.** |
| `maos_fp.glb` | Os dois braços com esqueleto (`Arm_R_Rig`, `Arm_L_Rig`). |
| `carabina_fp.glb` | Só a carabina, com 9 malhas separadas por material. |

Somados, mãos e arma têm cerca de 57 mil triângulos. As normal maps de 512 px
vão embutidas no arquivo.

## Como o jogo desenha

- Mãos e arma ficam numa cena própria, com uma câmera própria de **FOV 58°**.
  Essa cena é desenhada por cima do mundo com o depth limpo. Assim, a arma
  não entra nas paredes e não muda de tamanho quando a mira aproxima a câmera
  do mundo.
- A luz vem do mundo a cada quadro: direção e cor do sol, céu e mapa de ambiente.
- Com essa arma, a mira (botão direito ou o botão MIRA) alinha o red dot ao
  centro da tela e aproxima pouco: o FOV do mundo vai de 76° para 60°. O
  overlay de luneta da Mosin não aparece.

## Convenções do arquivo

- glTF 2.0 binário, em metros, com +Y para cima.
- **Origem no topo do punho.** O cano aponta para −Z e a coronha para +Z.
- Linha de visada do red dot em y = 0,117; centro do cano em y = 0,04. O
  clarão do tiro sai na ponta da malha mais à frente, na altura do cano.
- As peças da arma se chamam `Weapon_*`. O carregador é uma malha separada,
  `Weapon_Magazine`: na recarga, ele desce e volta.
- Lente do red dot: material com `alphaMode BLEND`. Ponto: material emissivo.
- Pose de empunhadura nas animações de 1 quadro `Grip_R` e `Grip_L`. Elas
  ficam sempre ligadas, como pose base.
- As mangas terminam cerca de 45 cm atrás do pulso e saem pela parte de baixo
  da tela.

## viewmodel.json

```json
{
  "hands": "carabina_com_maos_fp.glb",
  "fov": 58,
  "transform": {"position": [0.11, -0.14, -0.28], "aimPosition": [0, -0.117, -0.17]},
  "basePose": ["Grip_R", "Grip_L"],
  "magazine": "Weapon_Magazine",
  "barrelY": 0.04,
  "reloadSeconds": 1.6
}
```

| Campo | Significado |
|---|---|
| `hands` | O `.glb` com as mãos. Pode já trazer a arma junto. |
| `weapon` | (opcional) Um `.glb` só da arma, preso ao osso `weaponSocket`. |
| `weaponSocket`, `weaponTransform` | (opcional) Osso e ajuste da arma separada. |
| `fov` | FOV da câmera das mãos, em graus. |
| `transform.position` | Posição da origem (o punho) em relação ao olho, com a arma na cintura. |
| `transform.aimPosition` | Posição na mira. y = −0,117 põe o red dot no centro. |
| `transform.rotation`, `transform.scale` | (opcional) Rotação em graus e escala. |
| `basePose` | Animações que ficam sempre ligadas. |
| `clips` | Nomes das animações por estado. Padrão: `Idle`, `Walk`, `Sprint`, `Fire`, `Reload`, `ADS`, `Draw`. |
| `magazine` | Nome da malha do carregador. |
| `muzzle` ou `barrelY` | Ponto do cano para o clarão: `[x, y, z]`, ou só a altura do cano. |
| `reloadSeconds` | Duração da recarga procedural. |

## Próximas animações (opcional)

Se o Blender exportar ações com estes nomes, o jogo toca cada uma no momento
certo, e elas substituem o movimento procedural:

- `Idle`, `Walk`, `Sprint` e `ADS`: em loop.
- `Fire`, `Reload` e `Draw`: uma vez.

Elas podem vir no mesmo `.glb`, animando os ossos dos dois rigs e o nó
`Weapon_Magazine`.
