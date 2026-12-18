# Vias finais do P2: malha da Vila (do P1) + estradas de terra roteadas + ferrovia + pontes.
import json, math, numpy as np
from base import *
import rotas
LARG = LAY['larguras']
vias = []
for v in LAY['vias']:
    if v['tipo'] in ('terra', 'trilho'): continue
    v = dict(v)
    if v['nome'] == 'Avenida Central':
        v['pontos'] = [W(-282, 0).round(1).tolist(), W(462, 0).round(1).tolist()]
    vias.append(v)
def apara_agua(pts):
    P = np.array(pts); ag = agua_pts(P)
    i0 = 0
    while i0 < len(P) - 2 and ag[i0]: i0 += 1
    i1 = len(P) - 1
    while i1 > 1 and ag[i1]: i1 -= 1
    return P[i0:i1 + 1].tolist()
def terra(nome, a, b, tol=4):
    p = rotas.rota(tuple(a), tuple(b))
    q = apara_agua(rotas.chaikin(rotas.dp(p, tol), 3))
    vias.append({'tipo': 'terra', 'largura': LARG['terra'], 'nome': nome, 'pontos': [[round(x, 1), round(z, 1)] for x, z in q]})
terra('Estrada da Lagoa', W(-362, 1.5), (-540, 560))
terra('Estrada da Serraria', (-558, 117), (-770, 225))
terra('Estrada da Base', (-141.5, -149.6), (-342, -500))
terra('Estrada da Fazenda Boa Vista', (-342, -508), (-540, -580))
terra('Estrada do Leste', (355.1, -207.7), (455, -322))
terra('Acesso do Distrito', (471.7, 100.8), (600, 112))
fer = [(1000, 130), (800, 125), (650, 120), (450, 140), (330, 190)]
vias.append({'tipo': 'trilho', 'largura': LARG['trilho'], 'nome': 'Ferrovia', 'pontos': rotas.chaikin(fer, 3)})
# pontes: trechos de água no meio das estradas
pontes = []
for v in vias:
    if v['tipo'] != 'terra': continue
    P = np.array(v['pontos'])
    dense = []
    for a, b in zip(P[:-1], P[1:]):
        n = max(1, int(np.linalg.norm(b - a) / 1.5)); dense += [a + (b - a) * t for t in np.linspace(0, 1, n, endpoint=False)]
    dense = np.array(dense + [P[-1]]); ag = agua_pts(dense)
    i = 0
    while i < len(dense):
        if ag[i]:
            j = i
            while j + 1 < len(dense) and ag[j + 1]: j += 1
            a = dense[max(0, i - 3)]; b = dense[min(len(dense) - 1, j + 3)]
            pontes.append({'via': v['nome'], 'a': a.round(1).tolist(), 'b': b.round(1).tolist(), 'ya': round(hgt(*a), 2), 'yb': round(hgt(*b), 2), 'largura': 5.0})
            i = j + 1
        else: i += 1
json.dump({'vias': vias, 'pontes': pontes}, open('/home/user/work/p2/vias_p2.json', 'w'), indent=1, ensure_ascii=False)
from checavias import checa
for v in vias:
    if v['tipo'] in ('terra', 'trilho'): print(v['nome'], len(v['pontos']), 'pts', round(sum(np.linalg.norm(np.diff(np.array(v['pontos']), axis=0), axis=1)), 0), 'm'); checa(v['nome'], v['pontos'], v['largura'] / 2)
print('pontes', pontes)
