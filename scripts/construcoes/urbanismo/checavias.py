import base, numpy as np, math, json, sys
from base import *
def amostra(pts, passo=3):
    out = []
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.array(a), np.array(b); n = max(1, int(np.linalg.norm(b - a) / passo))
        out += [a + (b - a) * t for t in np.linspace(0, 1, n, endpoint=False)]
    out.append(np.array(pts[-1])); return np.array(out)
# ocupação fora da zona
ocup = []
for s in CAT['substituicoes']:
    b = BLDS[s['alvo']]
    if na_zona(b['x'], b['z']): continue
    a0, a1, b0, b1 = FOOT[s['modelo']]; ocup.append((s['alvo'], corners(b['x'], b['z'], b['yaw'] + math.radians(s['giro']), a0 - 2, a1 + 2, b0 - 2, b1 + 2)))
for a in CAT['adicoes']:
    if na_zona(a['x'], a['z']): continue
    a0, a1, b0, b1 = FOOT[a['modelo']]; ocup.append((a['id'] + ':' + a['modelo'], corners(a['x'], a['z'], math.radians(a['giro']), a0 - 2, a1 + 2, b0 - 2, b1 + 2)))
def checa(nome, pts, larg):
    P = amostra(pts); ag = agua_pts(P)
    probs = []
    if ag.any(): probs.append('agua em ' + str([tuple(p.round()) for p in P[ag]][:6]))
    for nm, Cn in ocup:
        cx = np.mean([c[0] for c in Cn]); cz = np.mean([c[1] for c in Cn])
        if np.min(np.hypot(P[:, 0] - cx, P[:, 1] - cz)) > 80: continue
        for p in P:
            sq = [(p[0] - larg, p[1] - larg), (p[0] + larg, p[1] - larg), (p[0] + larg, p[1] + larg), (p[0] - larg, p[1] + larg)]
            if sat(sq, Cn): probs.append('predio ' + nm + ' em ' + str(tuple(p.round()))); break
    print(nome, 'OK' if not probs else probs)
if __name__ == '__main__':
    for v in LAY['vias']:
        if v['tipo'] in ('terra', 'trilho'): checa(v['nome'], v['pontos'], v['largura'] / 2)
