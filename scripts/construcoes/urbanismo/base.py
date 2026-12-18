# Dados comuns do P2: terreno, água, árvores, colisões, casas antigas, catálogo, layout.
import sys, json, math, numpy as np
sys.path.insert(0, '/home/user/work')
from glbread import load, acc
REPO = '/home/user/arena-survival-playable/prototype/'
d = np.load('/home/user/work/mapa_dados.npz')
G = d['ground'].reshape(-1, 3); N = 513; STEP = 2000 / 512
H = np.full((N, N), np.nan)
ix = np.round((G[:, 0] + 1000) / STEP).astype(int); iz = np.round((G[:, 2] + 1000) / STEP).astype(int)
H[iz, ix] = G[:, 1]
def hgt(x, z):
    fx, fz = (x + 1000) / STEP, (z + 1000) / STEP
    i, k = int(math.floor(fx)), int(math.floor(fz)); u, w = fx - i, fz - k
    i = min(max(i, 0), N - 2); k = min(max(k, 0), N - 2)
    return float((H[k, i] * (1 - u) + H[k, i + 1] * u) * (1 - w) + (H[k + 1, i] * (1 - u) + H[k + 1, i + 1] * u) * w)
def hgtv(P):
    P = np.asarray(P, float); fx, fz = (P[:, 0] + 1000) / STEP, (P[:, 1] + 1000) / STEP
    i = np.clip(np.floor(fx).astype(int), 0, N - 2); k = np.clip(np.floor(fz).astype(int), 0, N - 2); u, w = fx - i, fz - k
    return (H[k, i] * (1 - u) + H[k, i + 1] * u) * (1 - w) + (H[k + 1, i] * (1 - u) + H[k + 1, i + 1] * u) * w
WATER = d['water']; TREES = d['trees']; COLS = d['cols']
ROADS = np.load('/home/user/work/roads.npy')
BLDS = {b['nome']: b for b in json.load(open('/home/user/work/blds.json'))}
CAT = json.load(open(REPO + 'assets/construcoes/catalogo.json'))
LAY = json.load(open('/home/user/work/layout_p1.json'))
C = np.array(LAY['centro']); ANG = math.radians(LAY['angulo_grau'])
U = np.array([math.cos(ANG), math.sin(ANG)]); V = np.array([-math.sin(ANG), math.cos(ANG)])
W = lambda u, v: C + u * U + v * V
def UVof(p): p = np.asarray(p, float) - C; return np.stack([p @ U, p @ V], -1) if p.ndim > 1 else np.array([p @ U, p @ V])
def na_zona(x, z, pad=0):
    u, v = UVof([x, z]); return (u / (400 + pad)) ** 2 + (v / (330 + pad)) ** 2 <= 1 or (180 < u < 470 + pad and abs(v) < 110 + pad)
FOOT = {}
for k in CAT['modelos']:
    j, b = load(REPO + 'assets/construcoes/modelos/' + k + '.glb'); mn = np.array([1e9] * 3); mx = -mn
    for m in j['meshes']:
        for p in m['primitives']:
            a = j['accessors'][p['attributes']['POSITION']]; mn = np.minimum(mn, a['min']); mx = np.maximum(mx, a['max'])
    FOOT[k] = (float(mn[0]), float(mx[0]), float(mn[2]), float(mx[2]))
def corners(x, z, y, a0, a1, b0, b1):
    c, s = math.cos(y), math.sin(y)
    return [(x + lx * c + lz * s, z - lx * s + lz * c) for lx, lz in ((a0, b0), (a1, b0), (a1, b1), (a0, b1))]
def sat(A, B):
    for P in (A, B):
        for i in range(len(P)):
            p, q = P[i], P[(i + 1) % len(P)]; nx, nz = -(q[1] - p[1]), q[0] - p[0]
            pa = [nx * u + nz * v for u, v in A]; pb = [nx * u + nz * v for u, v in B]
            if max(pa) < min(pb) or max(pb) < min(pa): return False
    return True
def in_tris(P, T, pad=.5):
    P = np.asarray(P, float)
    if not len(T): return np.zeros(len(P), bool)
    T2 = T[:, :, [0, 2]] if T.shape[2] == 3 else T; lo = T2.min(1); hi = T2.max(1)
    out = np.zeros(len(P), bool)
    for n, p in enumerate(P):
        sel = np.all((lo - pad <= p) & (p <= hi + pad), axis=1)
        if not sel.any(): continue
        a, b, c = T2[sel][:, 0], T2[sel][:, 1], T2[sel][:, 2]
        v0 = c - a; v1 = b - a; v2 = p - a
        d00 = (v0 * v0).sum(1); d01 = (v0 * v1).sum(1); d11 = (v1 * v1).sum(1); d20 = (v2 * v0).sum(1); d21 = (v2 * v1).sum(1)
        den = d00 * d11 - d01 * d01 + 1e-12; u = (d11 * d20 - d01 * d21) / den; v = (d00 * d21 - d01 * d20) / den
        out[n] = np.any((u >= -.02) & (v >= -.02) & (u + v <= 1.02))
    return out
def agua_pts(P): return in_tris(P, WATER)
# Terraplenagem: plataformas retangulares giradas (centro x, z, meia-largura hw/hd, giro, y, rampa).
def aplica_plataformas(plats, Hm=None):
    Hm = H if Hm is None else Hm
    xs = -1000 + STEP * np.arange(N)
    for p in plats:
        r = max(p['hw'], p['hd']) * 1.5 + p['rampa'] + STEP
        i0, i1 = max(0, int((p['x'] - r + 1000) / STEP)), min(N - 1, int((p['x'] + r + 1000) / STEP) + 1)
        k0, k1 = max(0, int((p['z'] - r + 1000) / STEP)), min(N - 1, int((p['z'] + r + 1000) / STEP) + 1)
        X, Z = np.meshgrid(xs[i0:i1 + 1], xs[k0:k1 + 1])
        c, s = math.cos(p['giro_rad']), math.sin(p['giro_rad'])
        dx, dz = X - p['x'], Z - p['z']
        lx, lz = dx * c - dz * s, dx * s + dz * c
        ex, ez = np.maximum(np.abs(lx) - p['hw'], 0), np.maximum(np.abs(lz) - p['hd'], 0)
        dist = np.hypot(ex, ez); t = np.clip(dist / p['rampa'], 0, 1); sm = t * t * (3 - 2 * t)
        blk = Hm[k0:k1 + 1, i0:i1 + 1]
        Hm[k0:k1 + 1, i0:i1 + 1] = p['y'] + (blk - p['y']) * sm
    return Hm
