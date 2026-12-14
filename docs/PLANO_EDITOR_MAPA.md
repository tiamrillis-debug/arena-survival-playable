# Plano — Editor do mapa e publicação versionada

**Estado:** Fase 1 implementada parcialmente — 14/12/2026

## Objetivo

Oferecer três experiências separadas, usando a mesma base de mapa:

1. **Treinamento:** estande protegido, com bonecos que não atiram.
2. **Mapa jogável:** Ilha de Várzea, com exploração, soldados hostis, combate e loot.
3. **Construção:** mesma Ilha de Várzea, com bots pacíficos e ferramentas para editar o cenário.

## Regra de salvamento

As edições do modo Construção serão tratadas como dados, não como alterações diretas na geometria do código:

- rascunho salvo localmente no navegador;
- exportação/importação em JSON;
- validação antes da publicação;
- publicação versionada no GitHub por commit/branch;
- somente versões aprovadas chegam à versão jogável.

O navegador nunca receberá uma chave do GitHub. A publicação deverá passar por um endpoint seguro ou workflow autorizado.

## Fases

### Fase 1 — modo Construção inicial

- [x] Terceiro botão no menu.
- [x] Reutilizar o mapa da Ilha de Várzea.
- [x] Bots não hostis e sem disparos.
- [x] Ferramentas iniciais para casa, rua, cerca e apagar o último item.
- [x] Rascunho local e exportação JSON.

### Fase 2 — editor visual

- [ ] Selecionar, mover, girar, duplicar e apagar objetos existentes.
- [ ] Grade, encaixe, undo/redo e seleção por toque.
- [ ] Catálogo de casas, ruas, vegetação, loot e pontos de interesse.
- [ ] Colisores gerados junto com os objetos editados.

### Fase 3 — persistência e colaboração

- [ ] Importar JSON no modo Construção.
- [ ] Autosave com histórico local.
- [ ] Banco/endpoint seguro para rascunhos compartilhados.
- [ ] Revisão e aprovação antes de publicar.

### Fase 4 — GitHub e publicação

- [ ] Workflow seguro para validar o JSON.
- [ ] Criar branch de edição e commit descritivo.
- [ ] Abrir revisão/PR quando necessário.
- [ ] Publicar a versão jogável somente após os testes.

## Critérios de aceite

- Treino continua protegido e separado.
- Mapa jogável mantém bots hostis.
- Construção usa o mesmo mapa, mas não causa dano ao jogador.
- Fechar e reabrir o modo Construção preserva o rascunho local.
- Exportar o mapa produz JSON legível e versionável.
