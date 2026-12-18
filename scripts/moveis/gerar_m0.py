# Gera os móveis (assets/moveis + moveis.json), as casas mobiliadas e roda o teste de passagem.
# Uso (fora do Blender, com o módulo bpy):  python gerar_m0.py -- R01 R02
# As casas exportadas ficam em $ARENA_CONSTRUCOES/exportados (copiar para assets/construcoes/modelos).
import sys, os, json, bpy
REPO = os.environ.get('ARENA_REPO') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.environ.setdefault('ARENA_CONSTRUCOES', '/tmp/construcoes_blender')
g = {'__name__': 'kit'}
exec(open(f'{REPO}/scripts/construcoes/kit.py', encoding='utf-8').read(), g)
exec(open(f'{REPO}/scripts/moveis/moveis.py', encoding='utf-8').read(), g)
exec(open(f'{REPO}/scripts/moveis/passagem.py', encoding='utf-8').read(), g)
exec(open(f'{REPO}/scripts/construcoes/modelos_l0.py', encoding='utf-8').read(), g)
dest = REPO + '/prototype/assets/moveis'
cat = g['gerar_moveis'](dest)
g['salvar_catalogo'](dest, cat)
total = 0
for ident in sys.argv[sys.argv.index('--') + 1:]:
    st = g['gerar'](ident, g['MODELOS'][ident])
    print(ident, 'tris', st['tris_lod0'], 'moveis', st['moveis'])
    falhas, resumo = g['testar'](st, cat, g['FH'])
    for r in resumo: print('  ', r)
    for f in falhas: print('  FALHA', f)
    total += len(falhas)
    print(g['exportar'](ident))
print('FALHAS', total)
