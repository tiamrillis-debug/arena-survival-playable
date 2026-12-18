# Estradas de terra entre a Vila e os assentamentos: A* numa grade de 4 m.
import heapq, math, json, numpy as np
from base import *
from checavias import ocup, amostra
S = 4.0; NG = 500
xs = -1000 + S * (np.arange(NG) + .5)
GX, GZ = np.meshgrid(xs, xs)
P = np.stack([GX.ravel(), GZ.ravel()], 1)
Hg = hgtv(P).reshape(NG, NG)
# água: rasteriza triângulos (com folga de 6 m)
agua = np.zeros((NG, NG), bool)
for t in WATER:
    x0, x1 = t[:, 0].min() - 6, t[:, 0].max() + 6; z0, z1 = t[:, 2].min() - 6, t[:, 2].max() + 6
    i0, i1 = int((x0 + 1000) / S), int((x1 + 1000) / S) + 1; k0, k1 = int((z0 + 1000) / S), int((z1 + 1000) / S) + 1
    agua[max(k0, 0):k1, max(i0, 0):i1] = True
bloq = np.zeros((NG, NG), bool)
def bloqueia_poly(Cn, pad=7):
    xsP = [c[0] for c in Cn]; zsP = [c[1] for c in Cn]
    i0, i1 = int((min(xsP) - pad + 1000) / S), int((max(xsP) + pad + 1000) / S) + 1
    k0, k1 = int((min(zsP) - pad + 1000) / S), int((max(zsP) + pad + 1000) / S) + 1
    bloq[max(k0, 0):k1, max(i0, 0):i1] = True
for nm, Cn in ocup: bloqueia_poly(Cn)
zona = np.array([[na_zona(GX[k, i], GZ[k, i], 10) for i in range(NG)] for k in range(NG)])
arv = np.zeros((NG, NG))
for x, z, r in TREES:
    i, k = int((x + 1000) / S), int((z + 1000) / S)
    if 0 <= i < NG and 0 <= k < NG: arv[k, i] += 1
def rota(a, b, livre=()):
    """a, b: (x, z). livre: pontos cujo entorno (30 m) não tem custo de zona."""
    ia, ka = int((a[0] + 1000) / S), int((a[1] + 1000) / S); ib, kb = int((b[0] + 1000) / S), int((b[1] + 1000) / S)
    custo_zona = zona.copy(); bl = bloq.copy()
    for p in [a, b] + list(livre):
        custo_zona[(GX - p[0]) ** 2 + (GZ - p[1]) ** 2 < 30 ** 2] = False
    for p in (a, b): bl[(GX - p[0]) ** 2 + (GZ - p[1]) ** 2 < 10 ** 2] = False
    dist = {(ka, ia): 0.0}; prev = {}; pq = [(0.0, 0.0, ka, ia)]
    viz = [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)]
    while pq:
        _, dd, k, i = heapq.heappop(pq)
        if (k, i) == (kb, ib): break
        if dd > dist.get((k, i), 1e18) + 1e-9: continue
        if dd > 1e8: continue
        for dk, di in viz:
            k2, i2 = k + dk, i + di
            if not (0 <= k2 < NG and 0 <= i2 < NG) or bl[k2, i2]: continue
            L = math.hypot(dk, di) * S
            c = L * (1 + 25 * abs(Hg[k2, i2] - Hg[k, i]) / L + (60 if agua[k2, i2] else 0) + (12 if custo_zona[k2, i2] else 0) + .6 * arv[k2, i2])
            nd = dd + c
            if nd < dist.get((k2, i2), 1e18):
                dist[(k2, i2)] = nd; prev[(k2, i2)] = (k, i)
                h = math.hypot(k2 - kb, i2 - ib) * S
                heapq.heappush(pq, (nd + h, nd, k2, i2))
    path = [(kb, ib)]
    while path[-1] != (ka, ia): path.append(prev[path[-1]])
    pts = [(xs[i], xs[k]) for k, i in reversed(path)]
    pts[0] = tuple(a); pts[-1] = tuple(b)
    return pts
def dp(pts, tol):
    pts = np.array(pts)
    if len(pts) < 3: return pts.tolist()
    a, b = pts[0], pts[-1]; ab = b - a; L = np.linalg.norm(ab) + 1e-9
    dists = np.abs(ab[0] * (pts[:, 1] - a[1]) - ab[1] * (pts[:, 0] - a[0])) / L
    i = int(np.argmax(dists))
    if dists[i] > tol: return dp(pts[:i + 1], tol)[:-1] + dp(pts[i:], tol)
    return [a.tolist(), b.tolist()]
def chaikin(pts, n=2):
    pts = np.array(pts)
    for _ in range(n):
        q = [pts[0]]
        for a, b in zip(pts[:-1], pts[1:]): q += [.75 * a + .25 * b, .25 * a + .75 * b]
        q.append(pts[-1]); pts = np.array(q)
    return pts.round(1).tolist()
if __name__ == '__main__':
    print('pronto')
