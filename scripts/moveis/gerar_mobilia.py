# Gera os móveis (assets/moveis + moveis.json), as casas mobiliadas e roda o teste de passagem.
# Uso (fora do Blender, com o módulo bpy 5.x):  python gerar_mobilia.py -- R01 R02 R03 ...
#   --sem-moveis   não regera os .glb dos móveis (só as casas)
# As casas exportadas ficam em $ARENA_CONSTRUCOES/exportados (copiar para assets/construcoes/modelos).
# Também grava $ARENA_CONSTRUCOES/plantas/<ID>.json (paredes e móveis de cada arranjo) para conferir a planta.
import sys, os, json, bpy
REPO = os.environ.get('ARENA_REPO') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.environ.setdefault('ARENA_CONSTRUCOES', '/tmp/construcoes_blender')
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
g = {'__name__': 'kit', 'MOVEIS_JSON': REPO + '/prototype/assets/moveis/moveis.json'}
exec(open(f'{REPO}/scripts/construcoes/kit.py', encoding='utf-8').read(), g)
exec(open(f'{REPO}/scripts/moveis/moveis.py', encoding='utf-8').read(), g)
exec(open(f'{REPO}/scripts/moveis/passagem.py', encoding='utf-8').read(), g)
for f in sorted(os.listdir(f'{REPO}/scripts/construcoes')):
    if f.startswith('modelos_l') and f.endswith('.py'):
        exec(open(f'{REPO}/scripts/construcoes/{f}', encoding='utf-8').read(), g)
dest = REPO + '/prototype/assets/moveis'
if '--sem-moveis' in args:
    cat = json.load(open(os.path.join(dest, 'moveis.json'), encoding='utf-8'))['moveis']
else:
    cat = g['gerar_moveis'](dest)
    g['salvar_catalogo'](dest, cat)
plantas = os.path.join(os.environ['ARENA_CONSTRUCOES'], 'plantas')
os.makedirs(plantas, exist_ok=True)
total = 0
for ident in [a for a in args if not a.startswith('--')]:
    st = g['gerar'](ident, g['MODELOS'][ident])
    print(ident, 'tris', st['tris_lod0'], st['tris_lod1'], st['tris_lod2'], 'moveis', st['moveis'])
    falhas, resumo = g['testar'](st, cat, g['FH'])
    for r in resumo: print('  ', r)
    for f in falhas: print('  FALHA', ident, f)
    total += len(falhas)
    arr = {}
    for v in sorted({m['v'] for m in st['lista_moveis'] if m.get('v') is not None}) or [0]:
        for e in ('a', 'r'):
            arr[f'v{v}{e}'] = g['_rects_moveis'](st['lista_moveis'], cat, v, e)
    json.dump({'cols': [[list(c), list(z)] for c, z, _ in st['cols']], 'comodos': st['comodos'], 'entradas': st['entradas'],
               'arranjos': arr, 'tris': [st['tris_lod0'], st['tris_lod1'], st['tris_lod2']]},
              open(os.path.join(plantas, ident + '.json'), 'w'))
    print(g['exportar'](ident))
print('FALHAS', total)
