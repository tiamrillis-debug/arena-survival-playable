# P2 — gera a geometria das vias, calçadas, muros, postes, praça e ferrovia em .glb por bloco do mapa.
import json, math, os, numpy as np
from collections import defaultdict
from base import *
from glbw import GLB
import os
PL = json.load(open(os.environ.get('PLANO', '/home/user/work/p2/plano_p2.json')))
aplica_plataformas(PL['plataformas'])
QUAD = {q['id']: q for q in LAY['quadras']}
CALC = {'centro': 3.0, 'praca': 4.0, 'bairro': 2.0, 'industrial': 2.0, 'borda': 0.0}
TILE = {'reboco': 2.0, 'tijolo': 2.0, 'concreto': 2.71, 'madeira': 1.0, 'metal': 2.0, 'calcada': 1.8, 'escuro': 1.0, 'asfalto': 4.0, 'terra': 4.0, 'faixa': 1.0, 'brita': 1.5}
OUT = os.environ.get('VIAS_OUT', '/home/user/work/p2/vias/'); os.makedirs(OUT, exist_ok=True)
def chunk_of(x, z): return f'{math.floor(x / 250)}_{math.floor(z / 250)}'
class Acc:
    def __init__(self): self.P, self.N, self.UV, self.C, self.I = [], [], [], [], []; self.n = 0
    def add(self, P, Nn, UV, Cc, I):
        self.P += P; self.N += Nn; self.UV += UV; self.C += Cc; self.I += [[a + self.n, b + self.n, c + self.n] for a, b, c in I]; self.n += len(P)
# grupos[chunk][(nó, material)] -> Acc ; lod: 0 só no detalhado, 1 nos dois
grupos = defaultdict(lambda: defaultdict(Acc))
colisores = defaultdict(list)
def mat_tile(mat): return TILE.get(mat.split('__')[0], 2.0)
def quad(P4, mat, node, lod1=True, up=False, ao=(1, 1, 1, 1), ch=None):
    P4 = [np.array(p, float) for p in P4]
    n = np.cross(P4[1] - P4[0], P4[3] - P4[0]); ln = np.linalg.norm(n)
    if ln < 1e-9: return
    n = n / ln
    if up: n = np.array([0, 1.0, 0])
    t = mat_tile(mat)
    if abs(n[1]) > .7: uv = [[p[0] / t, p[2] / t] for p in P4]
    else:
        h = np.array([-n[2], 0, n[0]]); hl = np.linalg.norm(h); h = h / hl if hl > 1e-6 else np.array([1, 0, 0])
        uv = [[p @ h / t, p[1] / t] for p in P4]
    c = np.mean(P4, 0); key = ch or chunk_of(c[0], c[2])
    tag = node + ('' if lod1 else '#0')
    grupos[key][(tag, mat)].add([p.tolist() for p in P4], [n.tolist()] * 4, uv, [[a, a, a] for a in ao], [[0, 1, 2], [0, 2, 3]])
def box(c, s, yaw, mat, node, lod1=False, col=None, ch=None, faces='+z-z+x-x+y'):
    """c: centro (x, y, z), s: (sx, sy, sz) com x ao longo do giro."""
    cx, cy, cz = c; sx, sy, sz = s[0] / 2, s[1] / 2, s[2] / 2
    ux = np.array([math.cos(yaw), 0, -math.sin(yaw)]); uz = np.array([math.sin(yaw), 0, math.cos(yaw)]); uy = np.array([0, 1.0, 0])
    o = np.array(c, float); V = lambda a, b, d: o + ux * a * sx + uy * b * sy + uz * d * sz
    key = ch or chunk_of(cx, cz)
    F = {'+z': [V(-1, -1, 1), V(1, -1, 1), V(1, 1, 1), V(-1, 1, 1)], '-z': [V(1, -1, -1), V(-1, -1, -1), V(-1, 1, -1), V(1, 1, -1)],
         '+x': [V(1, -1, 1), V(1, -1, -1), V(1, 1, -1), V(1, 1, 1)], '-x': [V(-1, -1, -1), V(-1, -1, 1), V(-1, 1, 1), V(-1, 1, -1)],
         '+y': [V(-1, 1, 1), V(1, 1, 1), V(1, 1, -1), V(-1, 1, -1)]}
    for k in ('+z', '-z', '+x', '-x', '+y'):
        if k not in faces: continue
        P4 = F[k]
        quad(P4, mat, node, lod1, ch=key, ao=(.75, .75, 1, 1) if P4[0][1] < cy else (1, 1, 1, 1))
    if col: colisores[key].append((col, (cx, cy, cz), (s[0], s[1], s[2]), yaw))
def strip(pts, half, off, mat, node, passo=2.0, across=4, lod1=True, offs=None):
    """faixa sobre o terreno ao longo de uma polilinha."""
    pts = np.array(pts, float)
    dense = []
    for a, b in zip(pts[:-1], pts[1:]):
        n = max(1, int(math.ceil(np.linalg.norm(b - a) / passo))); dense += [a + (b - a) * t for t in np.linspace(0, 1, n, endpoint=False)]
    dense.append(pts[-1]); dense = np.array(dense)
    if len(dense) < 2: return
    T = np.gradient(dense, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    Nn = np.stack([-T[:, 1], T[:, 0]], 1)
    ks = np.linspace(-half, half, across + 1)
    G = dense[:, None, :] + Nn[:, None, :] * ks[None, :, None]
    Y = hgtv(G.reshape(-1, 2)).reshape(G.shape[:2]) + off
    t = mat_tile(mat); key = chunk_of(*dense[len(dense) // 2])
    # divide em pedaços de ~24 m, cada um no bloco do seu meio
    for i0 in range(0, len(dense) - 1, 12):
        i1 = min(len(dense) - 1, i0 + 12)
        sub = G[i0:i1 + 1]; Ys = Y[i0:i1 + 1]
        key = chunk_of(*sub[len(sub) // 2, across // 2])
        P = [[sub[i, j, 0], Ys[i, j], sub[i, j, 1]] for i in range(len(sub)) for j in range(across + 1)]
        UVp = [[p[0] / t, p[2] / t] for p in P]
        I = []
        for i in range(len(sub) - 1):
            for j in range(across):
                a = i * (across + 1) + j; b = a + 1; c = a + across + 1; d = c + 1
                tri = [[a, c, d], [a, d, b]]
                pa, pc, pd = np.array(P[a]), np.array(P[c]), np.array(P[d])
                if np.cross(pc - pa, pd - pa)[1] < 0: tri = [[a, d, c], [a, b, d]]
                I += tri
        tag = node + ('' if lod1 else '#0')
        grupos[key][(tag, mat)].add(P, [[0, 1, 0]] * len(P), UVp, [[1, 1, 1]] * len(P), I)
    return dense, Nn
# ---------------- vias ----------------
OFF = {'avenida': .09, 'rua': .07, 'beco': .06, 'terra': .05}
MAT = {'avenida': 'asfalto', 'rua': 'asfalto', 'beco': 'concreto', 'terra': 'terra'}
vias = PL['vias']
for v in vias:
    if v['tipo'] == 'trilho': continue
    strip(v['pontos'], v['largura'] / 2, OFF[v['tipo']], MAT[v['tipo']], 'ROAD_VIA_' + v['tipo'], passo=2.0 if v['tipo'] != 'terra' else 3.0, across=4 if v['tipo'] in ('avenida', 'rua') else 2)
# cruzamentos (em u, v) para faixas e postes
def uvline(v): P = UVof(np.array(v['pontos'])); return P
grade = [v for v in vias if v['tipo'] in ('avenida', 'rua')]
linhas_u = sorted({round(float(uvline(v)[0, 0]), 1) for v in grade if abs(uvline(v)[0, 0] - uvline(v)[-1, 0]) < .5})   # vias norte-sul (u const)
linhas_v = sorted({round(float(uvline(v)[0, 1]), 1) for v in grade if abs(uvline(v)[0, 1] - uvline(v)[-1, 1]) < .5})
LARGV = {}
for v in grade:
    P = uvline(v)
    if abs(P[0, 0] - P[-1, 0]) < .5: LARGV[('u', round(float(P[0, 0]), 1))] = v['largura']
    else: LARGV[('v', round(float(P[0, 1]), 1))] = v['largura']
# sinalização: linha dupla amarela nas avenidas, faixas de pedestre nos cruzamentos das avenidas
for v in grade:
    if v['tipo'] != 'avenida': continue
    P = uvline(v); eixo_u = abs(P[0, 1] - P[-1, 1]) < .5     # avenida ao longo de u (v const)
    a, b = (P[0, 0], P[-1, 0]) if eixo_u else (P[0, 1], P[-1, 1])
    cruz = linhas_u if eixo_u else linhas_v
    cortes = sorted([c for c in cruz if a < c < b])
    trechos = []; s0 = a
    for c in cortes:
        hw = LARGV.get(('u' if eixo_u else 'v', c), 8) / 2 + 3.5
        if c - hw > s0: trechos.append((s0, c - hw))
        s0 = c + hw
        # faixas de pedestre: na avenida dos dois lados da rua cruzada
        for lado in (-1, 1):
            for k in range(7):
                o = -4.8 + k * 1.6
                cu = c + lado * (hw - 1.5)
                if eixo_u: p0 = W(cu, o); ang = ANG
                else: p0 = W(o, cu); ang = ANG + math.pi / 2
                y = hgt(*p0) + OFF['avenida'] + .012
                box((p0[0], y, p0[1]), (2.6, .01, .6), -ang, 'faixa', 'ROAD_VIA_pintura', lod1=False)
    if b > s0: trechos.append((s0, b))
    for s0, s1 in trechos:
        for d in (-.12, .12):
            pts = [W(s0, d), W(s1, d)] if eixo_u else [W(d, s0), W(d, s1)]
            strip(pts, .06, OFF['avenida'] + .01, 'faixa_amarela', 'ROAD_VIA_pintura', passo=3.0, across=1, lod1=False)
# ---------------- calçadas (anel por quadra) ----------------
def anel(u0, u1, v0, v1, w, ch_node='CALCADA', top=.18, mat='calcada'):
    """anel de calçada: borda externa = retângulo (u0..u1, v0..v1), largura w."""
    lados = [((u0, v0), (u1, v0), (0, 1)), ((u1, v0), (u1, v1), (-1, 0)), ((u1, v1), (u0, v1), (0, -1)), ((u0, v1), (u0, v0), (1, 0))]
    for (pa, pb, inw) in lados:
        L = math.hypot(pb[0] - pa[0], pb[1] - pa[1]); n = max(1, int(math.ceil(L / 5.0)))
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            A = (pa[0] + (pb[0] - pa[0]) * t0, pa[1] + (pb[1] - pa[1]) * t0); B = (pa[0] + (pb[0] - pa[0]) * t1, pa[1] + (pb[1] - pa[1]) * t1)
            # canto: o trecho interno encurta nas pontas para não sobrepor
            dA = w if i == 0 else 0; dB = w if i == n - 1 else 0
            tdir = ((pb[0] - pa[0]) / L, (pb[1] - pa[1]) / L)
            Ai = (A[0] + inw[0] * w + tdir[0] * dA, A[1] + inw[1] * w + tdir[1] * dA); Bi = (B[0] + inw[0] * w - tdir[0] * dB, B[1] + inw[1] * w - tdir[1] * dB)
            ws = [W(*A), W(*B), W(*Bi), W(*Ai)]
            hs = hgtv(np.array(ws))
            P4 = [(p[0], h + top, p[1]) for p, h in zip(ws, hs)]
            if np.cross(np.array(P4[1]) - P4[0], np.array(P4[3]) - P4[0])[1] < 0: P4 = P4[::-1]
            quad(P4, mat, 'CALCADA_top', up=True)
            # meio-fio (face externa) e face interna
            for (p, q2, h1, h2) in ((ws[0], ws[1], hs[0], hs[1]), (ws[2], ws[3], hs[2], hs[3])):
                Pc = [(p[0], h1 - .05, p[1]), (q2[0], h2 - .05, q2[1]), (q2[0], h2 + top, q2[1]), (p[0], h1 + top, p[1])]
                quad(Pc, 'concreto', 'CALCADA_borda', lod1=False, ao=(.7, .7, 1, 1))
for q in LAY['quadras']:
    w = CALC[q['zona']]
    if w <= 0: continue
    anel(q['u'][0], q['u'][1], q['v'][0], q['v'][1], w)
# ---------------- praça ----------------
praca = [q for q in LAY['quadras'] if q['zona'] == 'praca'][0]
pu0, pu1 = praca['u']; pv0, pv1 = praca['v']
igreja = [p for p in PL['predios'] if p['modelo'] == 'I02'][0]
uf = UVof([igreja['x'], igreja['z']])[0] - FOOT['I02'][3] - .5       # frente da igreja (u)
vc = UVof([igreja['x'], igreja['z']])[1]
def laje(u0, u1, v0, v1, top=.18, mat='calcada', node='CALCADA_top'):
    nu = max(1, int(math.ceil((u1 - u0) / 3))); nv = max(1, int(math.ceil((v1 - v0) / 3)))
    us = np.linspace(u0, u1, nu + 1); vs = np.linspace(v0, v1, nv + 1)
    for i in range(nu):
        for j in range(nv):
            ws = [W(us[i], vs[j]), W(us[i + 1], vs[j]), W(us[i + 1], vs[j + 1]), W(us[i], vs[j + 1])]
            hs = hgtv(np.array(ws)); P4 = [(p[0], h + top, p[1]) for p, h in zip(ws, hs)]
            if np.cross(np.array(P4[1]) - P4[0], np.array(P4[3]) - P4[0])[1] < 0: P4 = P4[::-1]
            quad(P4, mat, node, up=True)
w4 = CALC['praca']
laje(pu0 + w4, uf, vc - 2.5, vc + 2.5)                       # passeio central até a igreja
mu = (pu0 + w4 + uf) / 2
laje(mu - 2.0, mu + 2.0, pv0 + w4, pv1 - w4)                 # passeio transversal
laje(uf, pu1 - w4, pv0 + w4, pv1 - w4, top=.2)               # adro da igreja
# chafariz e bancos
pc = W(mu, vc); yc = hgt(*pc) + .18
for k in range(8):
    a = k * math.pi / 4; r = 3.2
    p = (pc[0] + r * math.cos(a), pc[1] + r * math.sin(a))
    box((p[0], yc + .3, p[1]), (2.7, .6, .35), -a + math.pi / 2 + 0, 'concreto', 'PRACA', col='chafariz')
box((pc[0], yc + .02, pc[1]), (5.8, .04, 5.8), -ANG, 'escuro', 'PRACA')
box((pc[0], yc + 1.0, pc[1]), (.6, 2.0, .6), -ANG, 'concreto', 'PRACA', col='chafariz')
for su in (-1, 1):
    for sv in (-1, 1):
        p = W(mu + su * 8.0, vc + sv * 4.2); y = hgt(*p) + .18
        box((p[0], y + .42, p[1]), (2.0, .08, .45), -ANG, 'madeira', 'PRACA')
        for e in (-.8, .8):
            q2 = W(mu + su * 8.0 + e, vc + sv * 4.2); box((q2[0], y + .2, q2[1]), (.12, .4, .4), -ANG, 'concreto', 'PRACA')
        colisores[chunk_of(p[0], p[1])].append(('banco', (p[0], y + .23, p[1]), (2.0, .46, .45), -ANG))
# ---------------- muros, cercas e alambrados ----------------
feitos = set()
def muro_seg(a, b, h, mat, kind, cor=None):
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a)
    if L < .3: return
    t = (b - a) / L; yaw = math.atan2(-t[1], t[0])
    n = max(1, int(math.ceil(L / (8.0 if kind == 'muro' else 6.0))))
    for i in range(n):
        p0 = a + (b - a) * i / n; p1 = a + (b - a) * (i + 1) / n; c = (p0 + p1) / 2; l = np.linalg.norm(p1 - p0)
        hs = hgtv(np.array([p0, c, p1])); base = float(hs.min()) - .3; top = float(hs[1]) + h
        if kind == 'muro':
            fc = '+z-z' + ('-x' if i == 0 else '') + ('+x' if i == n - 1 else '')
            box((c[0], (base + top) / 2, c[1]), (l + .02, top - base, .16), yaw, mat, 'MURO', faces=fc)
            box((c[0], top + .04, c[1]), (l + .06, .08, .24), yaw, 'concreto', 'MURO', faces='+z-z+y')
        elif kind == 'cerca':
            box((c[0] - t[0] * l / 2, (base + top) / 2, c[1] - t[1] * l / 2), (.12, top - base, .12), yaw, 'madeira', 'CERCA', faces='+z-z+x-x')
            for hh in (.45, .95):
                box((c[0], float(hs[1]) + hh, c[1]), (l, .1, .05), yaw, 'madeira', 'CERCA', faces='+z-z+y')
        else:
            box((c[0] - t[0] * l / 2, (base + top) / 2, c[1] - t[1] * l / 2), (.08, top - base, .08), yaw, 'metal', 'CERCA')
            for hh in (.15, h * .5, h - .05):
                box((c[0], float(hs[1]) + hh, c[1]), (l, .05, .05), yaw, 'metal', 'CERCA')
            box((c[0], float(hs[1]) + h * .5, c[1]), (l, h * .9, .02), yaw, 'escuro', 'CERCA')
        colisores[chunk_of(c[0], c[1])].append((kind, (c[0], (base + top) / 2, c[1]), (l, top - base, .2), yaw))
for m in PL['muros']:
    kind = m['tipo']; hf, hl = {'muro': (1.2, 1.9), 'cerca': (1.15, 1.15), 'alambrado': (2.0, 2.0)}[kind]
    mat = 'reboco__' + m['cor'] if kind == 'muro' else 'madeira'
    sa, sb, fv, bv, gu, gw = m['sa'], m['sb'], m['frente_v'], m['fundo_v'], m['portao_u'], m['portao']
    g0, g1 = max(sa + .5, gu - gw / 2), min(sb - .5, gu + gw / 2)
    if g0 > sa + .3: muro_seg(W(sa, fv), W(g0, fv), hf, mat, kind)
    if sb > g1 + .3: muro_seg(W(g1, fv), W(sb, fv), hf, mat, kind)
    k = (m['quadra'], round(fv, 1), round(bv, 1))
    for su in (sa, sb):
        key = k + (round(su, 1),)
        if key in feitos: continue
        feitos.add(key); muro_seg(W(su, fv), W(su, bv), hl, mat, kind)
    muro_seg(W(sa, bv), W(sb, bv), hl, mat, kind)
# ---------------- P3: cercas soltas e roças ----------------
for sg in PL.get('segmentos', []):
    muro_seg(sg['a'], sg['b'], 1.15, 'madeira', sg['tipo'])
for cp in PL.get('campos', []):
    c, s_ = math.cos(cp['giro_rad']), math.sin(cp['giro_rad'])
    L = lambda lx, lz: (cp['x'] + lx * c + lz * s_, cp['z'] - lx * s_ + lz * c)
    strip([L(-cp['hw'], 0), L(cp['hw'], 0)], cp['hd'], .03, 'terra', 'ROAD_VIA_roca', passo=4.0, across=8)
    k = -cp['hd'] + .6
    while k < cp['hd'] - .3:
        strip([L(-cp['hw'] + .5, k), L(cp['hw'] - .5, k)], .22, .13, 'terra', 'ROAD_VIA_sulco', passo=6.0, across=1, lod1=False)
        k += 1.3
for pt in PL.get('patios', []):
    c, s_ = math.cos(pt['giro_rad']), math.sin(pt['giro_rad'])
    L = lambda lx, lz: (pt['x'] + lx * c + lz * s_, pt['z'] - lx * s_ + lz * c)
    strip([L(-pt['hw'], 0), L(pt['hw'], 0)], pt['hd'], .1, 'concreto', 'CALCADA_top_patio', passo=3.0, across=10)
# ---------------- postes ----------------
nposte = 0
for v in grade:
    P = uvline(v); eixo_u = abs(P[0, 1] - P[-1, 1]) < .5
    a, b = sorted((P[0, 0], P[-1, 0]) if eixo_u else (P[0, 1], P[-1, 1])); fixo = P[0, 1] if eixo_u else P[0, 0]
    cruz = linhas_u if eixo_u else linhas_v
    s = a + 10; lado = 1
    while s < b - 6:
        if all(abs(s - c) > 9 for c in cruz):
            off = fixo + lado * (v['largura'] / 2 + .45)
            p = W(s, off) if eixo_u else W(off, s)
            y = hgt(*p) + .18
            yaw = -ANG if eixo_u else -ANG - math.pi / 2
            dirv = -lado * (V if eixo_u else U)
            box((p[0], y + 3.75, p[1]), (.22, 7.5, .22), yaw, 'concreto', 'POSTE', col='poste')
            q = np.array(p) + dirv * .8
            box((q[0], y + 7.3, q[1]), (1.7 if not eixo_u else .08, .08, .08 if not eixo_u else 1.7), yaw, 'metal', 'POSTE')
            q = np.array(p) + dirv * 1.5
            box((q[0], y + 7.2, q[1]), (.3, .12, .5), yaw, 'escuro', 'POSTE'); nposte += 1
            lado = -lado
        s += 32
# ---------------- ferrovia ----------------
for v in vias:
    if v['tipo'] != 'trilho': continue
    dense, Nn = strip(v['pontos'], 1.6, .12, 'brita', 'TRILHO_lastro', passo=4.0, across=2)
    P = np.array(v['pontos']); L = np.linalg.norm(P[-1] - P[0]); t = (P[-1] - P[0]) / L; nrm = np.array([-t[1], t[0]]); yaw = math.atan2(-t[1], t[0])
    for i in range(int(L / .75)):
        c = P[0] + t * (i * .75 + .4); y = hgt(*c) + .22
        box((c[0], y, c[1]), (.25, .1, 2.4), yaw, 'madeira', 'TRILHO_dorm')
    for d in (-.72, .72):
        n = int(math.ceil(L / 6))
        for i in range(n):
            c0 = P[0] + t * (L * i / n); c1 = P[0] + t * (L * (i + 1) / n); c = (c0 + c1) / 2 + nrm * d
            y = hgt(*c) + .34; box((c[0], y, c[1]), (L / n + .02, .14, .08), yaw, 'metal', 'TRILHO_trilho', lod1=True)
print('postes', nposte, 'colisores', sum(len(v) for v in colisores.values()))
# ---------------- escreve os .glb ----------------
tam = {}
for ch in sorted(set(grupos) | set(colisores)):
    for lod in (0, 1):
        g = GLB(); nos = defaultdict(list)
        for (tag, mat), A in grupos[ch].items():
            node = tag.split('#')[0]
            if lod == 1 and tag.endswith('#0'): continue
            nos[node].append((mat, A.P, A.N, A.UV, A.C, A.I))
        for node, prims in nos.items(): g.mesh(f'{node}_{ch}', prims)
        if lod == 0:
            for i, (kind, c, s, yaw) in enumerate(colisores[ch]): g.colisor(f'COL_{ch}_p2{kind}_{i}', c, s, yaw)
        tam[(ch, lod)] = g.salva(OUT + (f'{ch}.glb' if lod == 0 else f'{ch}_lod1.glb'))
print({k: round(v / 1024) for k, v in tam.items() if k[1] == 0})
print('total KB', round(sum(tam.values()) / 1024))
