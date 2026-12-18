# Escolhe lugares vazios para as construções novas do lote L2 (e troca as 4 casas antigas restantes).
import sys, json, math, numpy as np
sys.path.insert(0, '/home/user/work')
from glbread import load
rng = np.random.default_rng(7)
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
cat = json.load(open('/home/user/arena-survival-playable/prototype/assets/construcoes/catalogo.json'))
MD = '/home/user/arena-survival-playable/prototype/assets/construcoes/modelos/'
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
    cen = T.mean(axis=1)
    out = np.zeros(len(P), bool)
    for n, p in enumerate(P):
        sel = np.linalg.norm(cen[:, [0, 2]] - p, axis=1) < 15
        if not sel.any(): continue
        a, b, c = T[sel][:, 0, [0, 2]], T[sel][:, 1, [0, 2]], T[sel][:, 2, [0, 2]]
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
        elif rua:
            yaw, dr = frente_para_rua(x, z)
            yaw = round(yaw / (math.pi / 36)) * (math.pi / 36)
        else:
            yaw = rng.uniform(-math.pi, math.pi); dr = 0
        if rua and rua != 'centro' and not (rua[0] <= dr <= rua[1] + FOOT[model][3]): continue
        if vizinho is not None and not (len(trees[np.hypot(trees[:, 0] - x, trees[:, 1] - z) < vizinho]) >= 4): continue
        info = avalia(model, x, z, yaw, faixa=faixa)
        if not info: continue
        coloca(model, x, z, yaw, info, zona); feitos_aqui += 1
    return feitos_aqui

# 1) Fazenda Boa Vista: sede (R10) e casa de empregados (R11)
print('R10 fazenda', busca('R10', -585, -585, 25, 90, 1, 'fazenda', rua='centro', faixa=.45, passo=2.0))
print('R11 fazenda', busca('R11', -585, -585, 25, 110, 2, 'fazenda', rua='centro', faixa=.35, sep=12))
print('R08 fazenda', busca('R08', -585, -585, 30, 130, 1, 'fazenda', rua='centro', faixa=.35))
# 2) Serraria e mata: cabanas de caça
print('R15 serraria', busca('R15', -780, 300, 15, 140, 3, 'serraria', rua=None, faixa=.4, sep=25, vizinho=20))
for (cx, cz) in ((-300, 450), (420, 650), (-850, -150), (200, -600), (700, 300)):
    print('R15 mata', busca('R15', cx, cz, 0, 160, 1, f'mata_{cx}_{cz}', rua=None, faixa=.4, vizinho=20))
# 3) Vila: conjunto habitacional (R11), chalés (R08) e casas inacabadas (R09)
def fileira(cx, cz, r0, r1, n_fileiras, por_fileira, zona):
    pts = [(x, z) for x in np.arange(cx - r1, cx + r1, 2.0) for z in np.arange(cz - r1, cz + r1, 2.0) if r0 <= math.hypot(x - cx, z - cz) <= r1]
    rng.shuffle(pts); feitas = 0
    for x, z in pts:
        if feitas >= n_fileiras: break
        if any(math.hypot(e['x'] - x, e['z'] - z) < 60 for e in escolhas if e['zona'] == zona): continue
        yaw, dr = frente_para_rua(x, z); yaw = round(yaw / (math.pi / 36)) * (math.pi / 36)
        if not (5 <= dr <= 9 + 4.5): continue
        c, s = math.cos(yaw), math.sin(yaw)
        lote = []
        for k in range(por_fileira):
            px, pz = x + 7.6 * k * c, z - 7.6 * k * s
            _, d2 = frente_para_rua(px, pz)
            info = avalia('R11', px, pz, yaw, faixa=.35, pad=.3) if 4 <= d2 <= 14 else None
            if not info: break
            lote.append((px, pz, info))
        if len(lote) < 3: continue
        for px, pz, info in lote: coloca('R11', px, pz, yaw, info, zona)
        feitas += 1
    return feitas
print('R11 fileiras', fileira(130, 20, 150, 360, 3, 5, 'vila_conjunto'))
print('R08 vila', busca('R08', 130, 20, 120, 420, 4, 'vila', rua=(6, 12), sep=40))
print('R09 vila', busca('R09', 130, 20, 120, 420, 3, 'vila_obra', rua=(6, 12), sep=40))
# 4) estrada para o posto e a ponte: um chalé e uma obra
print('R08 estrada', busca('R08', 420, -40, 0, 120, 1, 'estrada', rua=(6, 14)))
print('R09 estrada', busca('R09', -200, 60, 0, 120, 1, 'estrada2', rua=(6, 14)))
for e in escolhas: print(e)
json.dump(escolhas, open('/home/user/work/lugares_l2.json', 'w'), indent=1)
