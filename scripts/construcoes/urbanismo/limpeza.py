# P2 — o que sai do mapa antigo na Vila + configuração de execução (assets/map/vias/vias.json).
import json, math, glob, os, numpy as np
from collections import defaultdict, Counter
from base import *
from glbread import load
import os
PL = json.load(open(os.environ.get('PLANO', '/home/user/work/p2/plano_p2.json')))
QUAD = {q['id']: q for q in LAY['quadras']}
CALC = {'centro': 3.0, 'praca': 4.0, 'bairro': 2.0, 'industrial': 2.0, 'borda': 0.0}
def ch(x, z): return f'{math.floor(x / 250)}_{math.floor(z / 250)}'
# --- obstáculos (polígonos no mundo) ---
obst = []
def rect_uv(u0, u1, v0, v1): return [tuple(W(u0, v0)), tuple(W(u1, v0)), tuple(W(u1, v1)), tuple(W(u0, v1))]
for v in PL['vias']:
    P = np.array(v['pontos']); half = v['largura'] / 2 + 1.2
    for a, b in zip(P[:-1], P[1:]):
        d = b - a; L = np.linalg.norm(d)
        if L < 1e-6: continue
        t = d / L; n = np.array([-t[1], t[0]])
        obst.append([tuple(a - n * half - t), tuple(b - n * half + t), tuple(b + n * half + t), tuple(a + n * half - t)])
for q in LAY['quadras']:
    w = CALC[q['zona']]
    if w <= 0: continue
    u0, u1 = q['u']; v0, v1 = q['v']
    if q['zona'] == 'praca': obst.append(rect_uv(u0, u1, v0, v1)); continue
    for r in (rect_uv(u0, u1, v0, v0 + w + 1), rect_uv(u0, u1, v1 - w - 1, v1), rect_uv(u0, u0 + w + 1, v0, v1), rect_uv(u1 - w - 1, u1, v0, v1)): obst.append(r)
for p in PL['predios']:
    a0, a1, b0, b1 = FOOT[p['modelo']]; obst.append(corners(p['x'], p['z'], math.radians(p['giro']), a0 - 1.5, a1 + 1.5, b0 - 1.5, b1 + 1.5))
for sg in PL.get('segmentos', []):
    a, b = np.array(sg['a']), np.array(sg['b']); d = b - a; L = np.linalg.norm(d)
    if L > 1e-6:
        t = d / L; n = np.array([-t[1], t[0]]); obst.append([tuple(a - n), tuple(b - n), tuple(b + n), tuple(a + n)])
for cp in PL.get('campos', []) + PL.get('patios', []): obst.append(corners(cp['x'], cp['z'], cp['giro_rad'], -cp['hw'] - 1, cp['hw'] + 1, -cp['hd'] - 1, cp['hd'] + 1))
for pt in PL['plataformas']:
    e = pt['rampa'] * .8
    obst.append(corners(pt['x'], pt['z'], pt['giro_rad'], -pt['hw'] - e, pt['hw'] + e, -pt['hd'] - e, pt['hd'] + e))
for m in PL['muros']:
    for (a, b) in ((W(m['sa'], m['frente_v']), W(m['sb'], m['frente_v'])), (W(m['sa'], m['fundo_v']), W(m['sb'], m['fundo_v'])),
                   (W(m['sa'], m['frente_v']), W(m['sa'], m['fundo_v'])), (W(m['sb'], m['frente_v']), W(m['sb'], m['fundo_v']))):
        d = b - a; L = np.linalg.norm(d); t = d / L; n = np.array([-t[1], t[0]]) * 1.0
        obst.append([tuple(a - n), tuple(b - n), tuple(b + n), tuple(a + n)])
obst = [np.array(o) for o in obst]
lo = np.array([o.min(0) for o in obst]); hi = np.array([o.max(0) for o in obst])
def dentro_poly(p, P):
    s = None
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]
        c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
        if abs(c) < 1e-12: continue
        if s is None: s = c > 0
        elif s != (c > 0): return False
    return True
def bate(x, z, r):
    sel = np.where((lo[:, 0] - r <= x) & (x <= hi[:, 0] + r) & (lo[:, 1] - r <= z) & (z <= hi[:, 1] + r))[0]
    for i in sel:
        P = obst[i]
        if dentro_poly((x, z), P): return True
        # distância às arestas
        for k in range(len(P)):
            a, b = P[k], P[(k + 1) % len(P)]; ab = b - a; t = np.clip(((x - a[0]) * ab[0] + (z - a[1]) * ab[1]) / (ab @ ab + 1e-12), 0, 1)
            if math.hypot(x - a[0] - ab[0] * t, z - a[1] - ab[1] * t) < r * .8: return True
    return False
cfg = defaultdict(lambda: {'ocultar': [], 'inst': [], 'colisoes': []})
# --- instâncias (árvores, arbustos, postes, cercas) ---
tipo_r = {1.0: 'arbusto', 1.2: 'pedra', .6: 'cerca', .4: 'poste', 1.3: 'arvore'}
rem = Counter()
for x, z, r in TREES:
    k = tipo_r.get(round(r, 1), 'arvore')
    if k in ('poste', 'cerca') and na_zona(x, z, 20): rem[k] += 1; cfg[ch(x, z)]['inst'].append([round(x, 2), round(z, 2)]); continue
    if bate(x, z, r): rem[k] += 1; cfg[ch(x, z)]['inst'].append([round(x, 2), round(z, 2)])
print('instâncias removidas', rem)
# --- nós antigos: ruas da vila, colisões de postes ---
D = REPO + 'assets/map/chunks/'
for f in sorted(glob.glob(D + '*.glb')):
    if 'lod' in f: continue
    cid = f.split('/')[-1][:-4]; j, b = load(f)
    for n in j['nodes']:
        nm = n.get('name', ''); t = n.get('translation', [0, 0, 0])
        if nm.startswith('ROAD_RUA_'): cfg[cid]['ocultar'].append(nm)
        if nm.startswith('COL_') and 'poste' in nm and na_zona(t[0], t[2], 20): cfg[cid]['colisoes'].append(nm)
        if nm.startswith('COL_') and 'cerca' in nm and na_zona(t[0], t[2], 20): cfg[cid]['colisoes'].append(nm)
# --- recorte da rodovia sob a Avenida Central ---
av = [v for v in PL['vias'] if v['nome'] == 'Avenida Central'][0]
A, B = np.array(av['pontos'][0]), np.array(av['pontos'][-1]); c = (A + B) / 2; L = np.linalg.norm(B - A)
recorte = {'x': round(c[0], 2), 'z': round(c[1], 2), 'hw': round(L / 2, 2), 'hd': 11.0, 'giro_rad': round(-ANG, 6)}
# no formato de "plataforma": giro_rad tal que x local = ao longo da avenida
# arquivos de vias e plataformas por bloco
import os
for f in sorted(glob.glob(os.environ.get('VIAS_OUT', '/home/user/work/p2/vias/') + '*.glb')):
    nm = os.path.basename(f)[:-4]
    if nm.endswith('_lod1'): continue
    cfg[nm]['arquivo'] = nm + '.glb'; cfg[nm]['lod1'] = nm + '_lod1.glb'
def bloco_toca(cid, x, z, r):
    cx, cz = map(int, cid.split('_')); return cx * 250 - r <= x <= cx * 250 + 250 + r and cz * 250 - r <= z <= cz * 250 + 250 + r
for cid in list(cfg.keys()) + [f'{i}_{k}' for i in range(-4, 4) for k in range(-4, 4)]:
    pl = [p for p in PL['plataformas'] if bloco_toca(cid, p['x'], p['z'], max(p['hw'], p['hd']) * 1.5 + p['rampa'] + 8)]
    if pl: cfg[cid]['plataformas'] = [{k: p[k] for k in ('x', 'z', 'hw', 'hd', 'giro_rad', 'y', 'rampa')} for p in pl]
    if bloco_toca(cid, recorte['x'], recorte['z'], L / 2 + 20): cfg[cid]['recortar'] = {'nos': '^ROAD_BR', 'retangulo': recorte}
out = {'versao': 1, 'descricao': 'P2 — Vila Esperança nova: ruas, calçadas, muros, postes e terraplenagem por bloco. Gerado por scripts/construcoes/urbanismo/.',
       'blocos': {k: v for k, v in sorted(cfg.items())}}
json.dump(out, open(os.environ.get('VIAS_OUT', '/home/user/work/p2/vias/') + 'vias.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('blocos', len(cfg), 'tamanho', os.path.getsize(os.environ.get('VIAS_OUT', '/home/user/work/p2/vias/') + 'vias.json') // 1024, 'KB')
print({k: (len(v['inst']), len(v['colisoes']), v['ocultar'], len(v.get('plataformas', []))) for k, v in cfg.items() if v['inst'] or v['colisoes'] or v['ocultar']})
# --- catálogo ---
cat = json.load(open('/home/user/work/p2/catalogo_base.json'))   # catálogo de antes do urbanismo
subs = []
for s in cat['substituicoes']:
    b = BLDS[s['alvo']]
    if na_zona(b['x'], b['z']): subs.append({'alvo': s['alvo'], 'ocultar': True})
    else: subs.append(s)
ja = {s['alvo'] for s in cat['substituicoes']}
for nm, b in BLDS.items():
    if nm not in ja and na_zona(b['x'], b['z']): subs.append({'alvo': nm, 'ocultar': True})
adds = [a for a in cat['adicoes'] if not str(a['id']).startswith(('P2_', 'P3_')) and (not na_zona(a['x'], a['z']) or a['id'] in PL['mantidas'])]
for i, p in enumerate(PL['predios']):
    adds.append({'id': p.get('pref', 'P2_') + f'{i:03d}', 'modelo': p['modelo'], 'x': p['x'], 'y': p['y'], 'z': p['z'], 'giro': p['giro'], 'cor': p['cor'], 'zona': 'vila_' + p['zona']})
cat['substituicoes'] = subs; cat['adicoes'] = adds
json.dump(cat, open(os.environ.get('CAT_OUT', '/home/user/work/p2/catalogo_p2.json'), 'w'), ensure_ascii=False, indent=1)
print('substituições', len(subs), Counter('ocultar' if s.get('ocultar') else 'modelo' for s in subs), 'adições', len(adds))
