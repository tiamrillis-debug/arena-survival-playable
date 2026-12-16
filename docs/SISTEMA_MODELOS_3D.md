# Sistema de Modelos 3D

## Estado

O editor de construção possui o botão **MODELOS EM 3D**. Ele abre uma biblioteca visual carregada de `prototype/assets/models/catalog.json`, com miniaturas, nomes, categorias, pesquisa e indicação de itens novos.

Os modelos importados do Google Drive ficam em `prototype/assets/models/` como arquivos glTF binário (`.glb`) com o identificador `_JOGO` antes da extensão. As miniaturas ficam em `prototype/assets/models/thumbs/`. O jogo carrega os modelos via `GLTFLoader` e os posiciona usando o sistema de construção existente; não existe um sistema paralelo de posicionamento.

## Como importar

1. Levante os arquivos da pasta `MODELOS 3D` no Google Drive.
2. Verifique extensão, validade, texturas, materiais e recursos auxiliares. ZIP não é modelo utilizável diretamente: deve ser extraído e avaliado.
3. Para `.glb` compatível, preserve o original localmente como referência, otimize somente a cópia de runtime quando necessário e salve a cópia do jogo como `<nome>_JOGO.glb`.
4. Para `.blend`, `.fbx` ou `.obj`, converta para `.glb` mantendo materiais e texturas; registre o formato original no catálogo e no relatório.
5. Antes de copiar, procure o nome original e a versão `_JOGO` no projeto. Nunca crie `_JOGO_JOGO` nem importe uma cópia já integrada.
6. No Google Drive, depois de confirmar a integração real, acrescente ` OK` ao nome do arquivo original, sem alterar sua extensão (por exemplo `arma47.glb` vira `arma47 OK.glb`). O Drive não recebe `_JOGO`; esse identificador pertence à cópia do jogo.
7. Cadastre o modelo no `catalog.json`, incluindo `source.originalName`, `source.nameNoDrive`, categoria, escala, tamanho, estatísticas e miniatura.

## Biblioteca e posicionamento

A biblioteca aceita pesquisa pelo nome e filtros de categoria. Ao selecionar um card, o catálogo carrega o `.glb` verdadeiro com `GLTFLoader`, ativa o preview e reutiliza `placeBuildObject()` para posicionar o objeto. Escala, orientação, colisão, terreno e salvamento usam as rotinas do editor. Materiais e texturas embutidos no `.glb` são preservados; a cópia de preview clona os materiais apenas para aplicar transparência temporária.

## Categorias

As categorias são derivadas do conteúdo importado: armas, equipamentos, personagens e veículos nesta primeira carga. O código suporta também vegetação, rochas, terrenos, construções, estruturas, caixas, containers, decoração e outros.

## Desempenho

Modelos de runtime devem ser validados antes da publicação. Texturas podem ser redimensionadas na cópia de runtime, sem substituir o original de referência. Use compressão Meshopt, instancing e carregamento sob demanda quando aplicável. Modelos muito pesados devem ser sinalizados no catálogo; não devem ser duplicados indiscriminadamente no mapa.

## Regra permanente

**REGRA OBRIGATÓRIA: Todo modelo 3D importado de fontes externas, incluindo Google Drive, deve receber o identificador `_JOGO` antes da extensão na cópia incorporada ao projeto. Antes de importar, verificar se o modelo já existe. Nunca duplicar o identificador ou importar novamente um modelo já integrado. Depois de testar a integração, marcar o original do Drive adicionando ` OK` ao nome. Essa regra deve ser respeitada por qualquer IA ou desenvolvedor que continuar o projeto.**

## Testes

O teste E2E deve confirmar o botão, abertura/fechamento, cards, pesquisa, filtros, seleção, carregamento do `.glb`, colocação no mapa e persistência em `localStorage`. Não declare um modelo integrado apenas porque foi baixado: ele precisa aparecer no catálogo, carregar como 3D e ser posicionável.
