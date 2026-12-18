# Escolhe lugares vazios para as construções novas do lote L2 (e troca as 4 casas antigas restantes).
import sys, json, math, numpy as np
sys.path.insert(0, '/home/user/work')
from glbread import load
rng = np.random.default_rng(17)
d = np.load('/home/user/work/mapa_dados.npz')
G = d['ground'].reshape(-1, 3); N = 513; STEP = 2000 / 512
H = np.full((N, N), np.nan)
ix = np.round((G[:, 0] + 1000) / STEP).astype(int); iz = np.round((G[:, 2] + 1000) / STEP).astype(int)
H[iz, ix] = G[:, 1]
def hgt(x, z):
    fx, fz = (x + 1000) / STEP, (z + 1000) / STEP
    i, k = int(math.floor(fx)), int(math.floor(fz)); u, w = fx - i, fz - k
    i = min(max(i, 0), N - 2); k = min(max(k, 0), N - 2)
    return (H[k, i] * (1 - u) + H[k, i + 1] * u) * (1 - w) + (H[k + 1, i] * (1 - u) + H[k + 1, i + 1] * u) * w
trees = d['trees']; cols = d['cols']; water = d['water']
roads = np.load('/home/user/work/roads.npy'); rc = roads.mean(axis=1)
blds = json.load(open('/home/user/work/blds.json'))
cat = json.load(open('/home/user/work/cat_l8.json'))
MD = '/home/user/work/md_l8/'
FOOT = {}
for k in cat['modelos']:
    j, b = load(MD + k + '.glb'); mn = np.array([1e9] * 3); mx = -mn
    for m in j['meshes']:
        if m['name'].startswith('__cubo'): continue
        for p in m['primitives']:
            a = j['accessors'][p['attributes']['POSITION']]; mn = np.minimum(mn, a['min']); mx = np.maximum(mx, a['max'])
    FOOT[k] = (mn[0], mx[0], mn[2], mx[2])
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
# ocupação: casas antigas (ou o modelo novo que as troca)
feitos = {s['alvo']: s for s in cat['substituicoes']}
ocup = []
for b in blds:
    if b['nome'] in feitos:
        s = feitos[b['nome']]; a0, a1, b0, b1 = FOOT[s['modelo']]
        ocup.append(corners(b['x'], b['z'], b['yaw'] + math.radians(s['giro']), a0 - 1, a1 + 1, b0 - 1, b1 + 1))
    else:
        ocup.append(corners(b['x'], b['z'], b['yaw'], b['min'][0] - 1.5, b['max'][0] + 1.5, b['min'][2] - 1.5, b['max'][2] + 1.5))
def in_tris(P, T):
    if not len(T): return np.zeros(len(P), bool)
    T2 = T[:, :, [0, 2]]; lo = T2.min(1); hi = T2.max(1)
    out = np.zeros(len(P), bool)
    for n, p in enumerate(P):
        sel = np.all((lo - .5 <= p) & (p <= hi + .5), axis=1)
        if not sel.any(): continue
        a, b, c = T2[sel][:, 0], T2[sel][:, 1], T2[sel][:, 2]
        v0 = c - a; v1 = b - a; v2 = p - a
        d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1); d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1)
        den = d00 * d11 - d01 * d01 + 1e-12; u = (d11 * d20 - d01 * d21) / den; v = (d00 * d21 - d01 * d20) / den
        out[n] = np.any((u >= -.02) & (v >= -.02) & (u + v <= 1.02))
    return out
ROADS3 = np.concatenate([roads[:, :, :1], np.zeros((len(roads), 3, 1)), roads[:, :, 1:]], axis=2)

def avalia(model, x, z, yaw, faixa=.3, pad=1.0):
    a0, a1, b0, b1 = FOOT[model]
    C = corners(x, z, yaw, a0 - pad, a1 + pad, b0 - pad, b1 + pad)
    xs = [p[0] for p in C]; zs = [p[1] for p in C]
    if min(xs) < -980 or max(xs) > 980 or min(zs) < -980 or max(zs) > 980: return None
    for O in ocup:
        if abs(O[0][0] - x) < 60 and abs(O[0][1] - z) < 60 and sat(C, O): return None
    c, s = math.cos(yaw), math.sin(yaw)
    L = lambda lx, lz: (x + lx * c + lz * s, z - lx * s + lz * c)
    grid = np.array([L(lx, lz) for lx in np.linspace(a0 - pad, a1 + pad, 8) for lz in np.linspace(b0 - pad, b1 + pad, 8)])
    # árvores / objetos
    near = trees[(np.abs(trees[:, 0] - x) < 40) & (np.abs(trees[:, 1] - z) < 40)]
    for tx, tz, r in near:
        dx, dz = tx - x, tz - z; lx, lz = dx * c - dz * s, dx * s + dz * c
        if a0 - pad - r < lx < a1 + pad + r and b0 - pad - r < lz < b1 + pad + r: return None
    nc = cols[(np.abs(cols[:, 0] - x) < 40) & (np.abs(cols[:, 1] - z) < 40)]
    for cx, cz, sx, sz, _ in nc:
        dx, dz = cx - x, cz - z; lx, lz = dx * c - dz * s, dx * s + dz * c; r = max(sx, sz) / 2
        if a0 - pad - r < lx < a1 + pad + r and b0 - pad - r < lz < b1 + pad + r: return None
    hs = np.array([hgt(px, pz) for px, pz in grid])
    if np.isnan(hs).any() or hs.max() - hs.min() > faixa: return None
    if in_tris(grid[::3], ROADS3).any() or in_tris(grid[::4], water).any(): return None
    df = float(np.min(np.linalg.norm(rc - np.array(L(0, b1 + 4)), axis=1)))
    return dict(C=C, y=float((hs.max() + hs.min()) / 2 - .05), df=df, faixa=float(hs.max() - hs.min()))

def frente_para_rua(x, z):
    k = np.argmin(np.linalg.norm(rc - np.array([x, z]), axis=1)); dx, dz = rc[k] - np.array([x, z])
    return math.atan2(dx, dz), float(math.hypot(dx, dz))

escolhas = []
def coloca(model, x, z, yaw, info, zona):
    ocup.append(corners(x, z, yaw, *[v + (-1 if i % 2 == 0 else 1) for i, v in enumerate(FOOT[model])]))
    escolhas.append(dict(modelo=model, x=round(x, 2), z=round(z, 2), y=round(info['y'], 2), giro=round(math.degrees(yaw), 1), zona=zona, df=round(info['df'], 1)))

def busca(model, cx, cz, r0, r1, n, zona, rua=(6, 14), faixa=.3, sep=0, passo=3.0, vizinho=None):
    pts = [(x, z) for x in np.arange(cx - r1, cx + r1, passo) for z in np.arange(cz - r1, cz + r1, passo) if r0 <= math.hypot(x - cx, z - cz) <= r1]
    rng.shuffle(pts)
    feitos_aqui = 0
    for x, z in pts:
        if feitos_aqui >= n: break
        if sep and any(math.hypot(e['x'] - x, e['z'] - z) < sep for e in escolhas if e['zona'] == zona): continue
        if rua == 'centro':
            yaw = math.atan2(cx - x, cz - z); yaw = round(yaw / (math.pi / 36)) * (math.pi / 36); dr = 0
        elif rua == 'quad':
            yaw = [0.0, math.pi / 2, math.pi, -math.pi / 2][int(rng.integers(4))]; dr = 0
        elif rua:
            yaw, dr = frente_para_rua(x, z)
            yaw = round(yaw / (math.pi / 36)) * (math.pi / 36)
        else:
            yaw = rng.uniform(-math.pi, math.pi); dr = 0
        if rua and rua not in ('centro', 'quad') and not (rua[0] <= dr <= rua[1] + FOOT[model][3]): continue
        if vizinho is not None and not (len(trees[np.hypot(trees[:, 0] - x, trees[:, 1] - z) < vizinho]) >= 4): continue
        info = avalia(model, x, z, yaw, faixa=faixa)
        if not info: continue
        coloca(model, x, z, yaw, info, zona); feitos_aqui += 1
    return feitos_aqui


# construções já postas pelo L2 (e anteriores) também ocupam espaço
for a in cat['adicoes']:
    a0, a1, b0, b1 = FOOT[a['modelo']]
    ocup.append(corners(a['x'], a['z'], math.radians(a['giro']), a0 - 1, a1 + 1, b0 - 1, b1 + 1))
    escolhas_prev = True

def in_water(P, lvl=None):
    T = water if lvl is None else water[np.abs(water[:, :, 1].mean(1) - lvl) < .05]
    return in_tris(P, T)

NIVEL_LAGOA = 3.6
def avalia_palafita(x, z, yaw):
    a0, a1, b0, b1 = FOOT['R13']
    C = corners(x, z, yaw, a0 - .5, a1 + .5, b0 - .5, b1 + .5)
    for O in ocup:
        if abs(O[0][0] - x) < 60 and abs(O[0][1] - z) < 60 and sat(C, O): return None
    c, s = math.cos(yaw), math.sin(yaw)
    L = lambda lx, lz: (x + lx * c + lz * s, z - lx * s + lz * c)
    casa = np.array([L(lx, lz) for lx in np.linspace(a0, a1, 5) for lz in np.linspace(b0, 3.5, 5)])
    hs = np.array([hgt(px, pz) for px, pz in casa])
    if np.isnan(hs).any(): return None
    # casa sobre a água: fundo abaixo da lâmina, mas não fundo demais para as estacas
    if hs.max() > NIVEL_LAGOA - .15 or hs.min() < NIVEL_LAGOA - 2.4: return None
    # pé da escada em terra firme, pouco acima da água
    pe = np.array([L(lx, lz) for lx in (-.6, 0, .6) for lz in (8.0, 8.8)])
    hp = np.array([hgt(px, pz) for px, pz in pe])
    if np.isnan(hp).any() or hp.min() < NIVEL_LAGOA + .02 or hp.max() > NIVEL_LAGOA + .7: return None
    if not (-660 < x < -280 and 510 < z < 770): return None
    near = trees[(np.abs(trees[:, 0] - x) < 30) & (np.abs(trees[:, 1] - z) < 30)]
    for tx, tz, r in near:
        dx, dz = tx - x, tz - z; lx, lz = dx * c - dz * s, dx * s + dz * c
        if a0 - .5 - r < lx < a1 + .5 + r and b0 - .5 - r < lz < b1 + .5 + r: return None
    return dict(C=C, y=NIVEL_LAGOA, df=0.0, faixa=float(hs.max() - hs.min()))

def palafitas(cx, cz, r1, n, zona, sep=18):
    pts = [(x, z) for x in np.arange(cx - r1, cx + r1, 2.0) for z in np.arange(cz - r1, cz + r1, 2.0)]
    rng.shuffle(pts); feitas = 0
    for x, z in pts:
        if feitas >= n: break
        if any(math.hypot(e['x'] - x, e['z'] - z) < sep for e in escolhas if e['zona'] == zona): continue
        for yaw_d in range(0, 360, 15):
            yaw = math.radians(yaw_d)
            info = avalia_palafita(x, z, yaw)
            if info:
                coloca('R13', x, z, yaw, info, zona); feitas += 1; break
    return feitas


VC = (130, 20)
print('F01 celeiro fazenda', busca('F01', -540, -600, 20, 160, 1, 'celeiro', rua='quad', faixa=.6, passo=3.0))
print('F02 silos fazenda', busca('F02', -540, -600, 20, 180, 1, 'silos', rua='quad', faixa=.6, passo=3.0))
print('F06 caixa fazenda', busca('F06', -540, -600, 10, 140, 1, 'caixa_fazenda', rua='quad', faixa=.5, passo=3.0))
print('F04 serraria', busca('F04', -790, 180, 10, 200, 1, 'serraria_f04', rua='quad', faixa=.6, passo=3.0))
print('F03 galpao vila', busca('F03', 420, 0, 0, 260, 1, 'galpao', rua=(5, 16), faixa=.6, passo=3.0))
print('F03 galpao 2', busca('F03', -250, -250, 0, 300, 1, 'galpao2', rua=(5, 20), faixa=.6, passo=3.0))
print('F01 celeiro 2', busca('F01', 500, -450, 0, 350, 1, 'celeiro2', rua='quad', faixa=.6, passo=4.0))
print('F02 silos 2', busca('F02', 500, -450, 0, 350, 1, 'silos2', rua='quad', faixa=.6, passo=4.0, vizinho=None))
print('F06 caixa vila', busca('F06', *VC, 60, 300, 1, 'caixa_vila', rua='quad', faixa=.5, passo=3.0))
print('F06 caixa lagoa', busca('F06', -560, 560, 0, 200, 1, 'caixa_lagoa', rua='quad', faixa=.5, passo=3.0))
for e in escolhas: print(e)
json.dump(escolhas, open('/home/user/work/lugares_l8.json', 'w'), indent=1, default=float)
