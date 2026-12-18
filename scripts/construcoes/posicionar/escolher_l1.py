import json, math, numpy as np, sys
sys.path.insert(0, '/home/user/work')
blds = json.load(open('/home/user/work/blds.json')); roads = np.load('/home/user/work/roads.npy')
cent = roads.mean(axis=1)
cat = json.load(open(sys.argv[1]))
FOOT = {'R01': (-4.6, 4.6, -5.6, 5.6), 'R02': (-5.6, 5.6, -6.6, 9.2),
        'R03': (-4.2, 4.7, -5.1, 7.5), 'R04': (-6.6, 6.6, -6.2, 6.6), 'R05': (-5.6, 5.6, -6.9, 8.4),
        'R06': (-6.2, 5.6, -6.0, 6.2), 'R07': (-12.6, 12.6, -5.6, 5.7)}
feitos = {s['alvo']: s for s in cat['substituicoes']}
byname = {b['nome']: b for b in blds}

def corners(x, z, y, a0, a1, b0, b1):
    c, s = math.cos(y), math.sin(y)
    return [(x + lx * c + lz * s, z - lx * s + lz * c) for lx, lz in ((a0, b0), (a1, b0), (a1, b1), (a0, b1))]

def sat(A, B):
    for P in (A, B):
        for i in range(4):
            p, q = P[i], P[(i + 1) % 4]; nx, nz = -(q[1] - p[1]), q[0] - p[0]
            pa = [nx * u + nz * v for u, v in A]; pb = [nx * u + nz * v for u, v in B]
            if max(pa) < min(pb) or max(pb) < min(pa): return False
    return True

def in_roads(P):
    d = np.linalg.norm(cent - P.mean(0), axis=1); sel = d < 40
    a, b, c = roads[sel, 0], roads[sel, 1], roads[sel, 2]
    if not len(a): return 0
    hit = 0
    for p in P:
        v0 = c - a; v1 = b - a; v2 = p - a
        d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1); d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1)
        den = d00 * d11 - d01 * d01 + 1e-12; u = (d11 * d20 - d01 * d21) / den; v = (d00 * d21 - d01 * d20) / den
        if np.any((u >= 0) & (v >= 0) & (u + v <= 1)): hit += 1
    return hit

# footprints ocupados: casas já trocadas usam o footprint do modelo novo
ocup = {}
for b in blds:
    if b['nome'] in feitos:
        s = feitos[b['nome']]; a0, a1, b0, b1 = FOOT[s['modelo']]
        ocup[b['nome']] = corners(b['x'], b['z'], b['yaw'] + math.radians(s['giro']), a0, a1, b0, b1)
    else:
        ocup[b['nome']] = corners(b['x'], b['z'], b['yaw'], b['min'][0] - .3, b['max'][0] + .3, b['min'][2] - .3, b['max'][2] + .3)

def dist_road(x, z):
    return float(np.min(np.linalg.norm(cent - np.array([x, z]), axis=1)))

def avalia(b, model, g):
    a0, a1, b0, b1 = FOOT[model]
    y = b['yaw'] + math.radians(g)
    C = corners(b['x'], b['z'], y, a0, a1, b0, b1)
    for n, O in ocup.items():
        if n != b['nome'] and math.hypot(byname[n]['x'] - b['x'], byname[n]['z'] - b['z']) < 50 and sat(C, O):
            return None
    c, s = math.cos(y), math.sin(y)
    grid = np.array([(b['x'] + lx * c + lz * s, b['z'] - lx * s + lz * c) for lx in np.linspace(a0, a1, 9) for lz in np.linspace(b0, b1, 9)])
    if in_roads(grid): return None
    P = lambda lx, lz: (b['x'] + lx * c + lz * s, b['z'] - lx * s + lz * c)
    df = dist_road(*P(0, b1 + 4)); dbk = dist_road(*P(0, b0 - 4))
    dl = dist_road(*P(a0 - 4, 0)); dr = dist_road(*P(a1 + 4, 0))
    return dict(score=df - .3 * dbk, df=df, lado=min(dl, dr), C=C)

ordem = ['R05', 'R04', 'R03', 'R07', 'R06']
res = []; cont = {}
casas = [b for b in blds if b['tipo'].startswith('casa') and b['nome'] not in feitos]
casas.sort(key=lambda b: (b['x'], b['z']))
for i, b in enumerate(casas):
    melhores = []
    for model in ordem:
        best = None
        for g in (0, 90, 180, 270):
            r = avalia(b, model, g)
            if r and r['df'] < 12 and (best is None or r['score'] < best[0]['score']):
                best = (r, g)
        if best: melhores.append((model, best))
    if not melhores: continue
    # lógica de rua: venda de esquina só onde há rua na frente e no lado
    esquina = [m for m in melhores if m[0] == 'R06' and m[1][0]['lado'] < 9]
    fileira = [m for m in melhores if m[0] == 'R07']
    if esquina and cont.get('R06', 0) < 6:
        pick = esquina[0]
    elif fileira and cont.get('R07', 0) < 4:
        pick = fileira[0]
    else:
        outros = [m for m in melhores if m[0] in ('R03', 'R04', 'R05')]
        if not outros: continue
        outros.sort(key=lambda m: cont.get(m[0], 0))
        pick = outros[0]
    model, (r, g) = pick
    cont[model] = cont.get(model, 0) + 1
    ocup[b['nome']] = r['C']
    res.append(dict(alvo=b['nome'], modelo=model, giro=g, x=round(b['x']), z=round(b['z']), df=round(r['df'], 1)))
print(len(casas), 'restantes;', len(res), 'trocáveis', cont)
for r in res: print(r)
json.dump(res, open('/home/user/work/escolha_l1.json', 'w'))
