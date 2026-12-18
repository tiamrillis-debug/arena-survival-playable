# P1 — malha de ruas, quarteirões e lotes da Região 1 (Vila Esperança e ligações).
# Saída: layout_p1.json (dados para o P2), layout_p1.svg e layout_p1.png (revisão).
import numpy as np, json, math
from PIL import Image, ImageDraw, ImageFont

d = np.load('/home/user/work/mapa_dados.npz')
G = d['ground'].reshape(-1, 3)
WATER = d['water']
cat = json.load(open('/home/user/arena-survival-playable/prototype/assets/construcoes/catalogo.json'))

# ---------- eixo da Vila: alinhado com a estrada principal (leste-oeste) ----------
C = np.array([130.0, 20.0])
ang = math.atan2(-0.117, 1.0)
U = np.array([math.cos(ang), math.sin(ang)])          # ao longo da avenida (leste)
V = np.array([-math.sin(ang), math.cos(ang)])         # perpendicular (sul, +z)
W = lambda u, v: C + u * U + v * V

LARG = {'avenida': 12.0, 'rua': 8.0, 'beco': 3.0, 'terra': 5.0, 'trilho': 4.0}

def agua(p):
    x, z = p
    for t in WATER:
        xs, zs = t[:, 0], t[:, 2]
        if xs.min() - 8 <= x <= xs.max() + 8 and zs.min() - 8 <= z <= zs.max() + 8:
            return True
    return False

# Grade: colunas (u) e linhas (v) das ruas. Quadras de 80 × 60 m no centro, maiores na borda.
US = [-330, -250, -170, -90, -6, 6, 90, 170, 250, 330, 410]     # −6/+6 = avenida norte-sul (12 m)
VS = [-270, -200, -130, -66, -6, 6, 60, 120, 180, 250, 310]     # −6/+6 = avenida leste-oeste
def dentro(u, v):                                    # contorno da cidade (elipse)
    return (u / 370.0) ** 2 + (v / 300.0) ** 2 <= 1.0

vias, quadras, lotes, marcos = [], [], [], []

def via(tipo, pts, nome=''):
    vias.append({'tipo': tipo, 'largura': LARG[tipo], 'nome': nome, 'pontos': [[round(float(p[0]), 1), round(float(p[1]), 1)] for p in pts]})

# avenidas
via('avenida', [W(-420, 0), W(470, 0)], 'Avenida Central')
via('avenida', [W(0, -340), W(0, 330)], 'Avenida da Matriz')
# ruas: segmentos da grade que ficam dentro do contorno e fora da água
def seg_ok(a, b):
    m = (a + b) / 2
    return dentro(*m) and not agua(W(*m)) and not agua(W(*a)) and not agua(W(*b))
for u in [x for x in US if abs(x) > 10]:
    run = []
    for i in range(len(VS) - 1):
        v0, v1 = VS[i], VS[i + 1]
        if abs(v0) < 10 and abs(v1) < 10:
            continue
        ok = seg_ok(np.array([u, v0]), np.array([u, v1]))
        if ok:
            run += [(u, v0), (u, v1)]
        elif run:
            via('rua', [W(*run[0]), W(*run[-1])]); run = []
    if run: via('rua', [W(*run[0]), W(*run[-1])])
for v in [y for y in VS if abs(y) > 10]:
    run = []
    for i in range(len(US) - 1):
        u0, u1 = US[i], US[i + 1]
        if abs(u0) < 10 and abs(u1) < 10:
            continue
        ok = seg_ok(np.array([u0, v]), np.array([u1, v]))
        if ok:
            run += [(u0, v), (u1, v)]
        elif run:
            via('rua', [W(*run[0]), W(*run[-1])]); run = []
    if run: via('rua', [W(*run[0]), W(*run[-1])])

# quadras
PRACA = (5, 3)       # (coluna, linha) da quadra da praça: logo ao norte da avenida, a leste da avenida da Matriz
for i in range(len(US) - 1):
    for j in range(len(VS) - 1):
        u0, u1, v0, v1 = US[i], US[i + 1], VS[j], VS[j + 1]
        if u1 - u0 < 20 or v1 - v0 < 20:
            continue
        cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
        if not dentro(cu, cv) or agua(W(cu, cv)):
            continue
        hu = LARG['avenida'] / 2 if abs(u0) < 10 else LARG['rua'] / 2
        hu1 = LARG['avenida'] / 2 if abs(u1) < 10 else LARG['rua'] / 2
        hv = LARG['avenida'] / 2 if abs(v0) < 10 else LARG['rua'] / 2
        hv1 = LARG['avenida'] / 2 if abs(v1) < 10 else LARG['rua'] / 2
        a0, a1, b0, b1 = u0 + hu - 6, u1 - hu1 + 6, v0 + hv - 6, v1 - hv1 + 6   # as linhas US/VS já são bordas da avenida
        a0, a1, b0, b1 = u0 + (0 if abs(u0) < 10 else 4), u1 - (0 if abs(u1) < 10 else 4), v0 + (0 if abs(v0) < 10 else 4), v1 - (0 if abs(v1) < 10 else 4)
        r = math.hypot(cu / 370, cv / 300)
        if (i, j) == PRACA:
            zona = 'praca'
        elif r < .38:
            zona = 'centro'
        elif cu > 200 and abs(cv) < 80:
            zona = 'industrial'
        elif r < .8:
            zona = 'bairro'
        else:
            zona = 'borda'
        q = {'id': f'Q{i:02d}{j:02d}', 'zona': zona, 'u': [a0, a1], 'v': [b0, b1],
             'poligono': [[round(float(p[0]), 1), round(float(p[1]), 1)] for p in (W(a0, b0), W(a1, b0), W(a1, b1), W(a0, b1))]}
        quadras.append(q)
        # beco no meio das quadras do centro e dos bairros (ao longo de u)
        if zona == 'centro' and b1 - b0 >= 50:
            vm = (b0 + b1) / 2
            via('beco', [W(a0, vm), W(a1, vm)])
        # lotes
        def lote(la0, la1, lb0, lb1, tipo):
            lotes.append({'quadra': q['id'], 'tipo': tipo, 'frente': 'v0' if lb0 == b0 else 'v1',
                          'poligono': [[round(float(p[0]), 1), round(float(p[1]), 1)] for p in (W(la0, lb0), W(la1, lb0), W(la1, lb1), W(la0, lb1))]})
        if zona == 'praca':
            continue
        if zona == 'industrial':
            w = (a1 - a0) / 2
            for k in range(2):
                lote(a0 + k * w + 1, a0 + (k + 1) * w - 1, b0, b1, 'industrial')
            continue
        fr, prof = {'centro': (15.0, 20.0), 'bairro': (14.0, 25.0), 'borda': (26.0, 30.0)}[zona]
        prof = min(prof, (b1 - b0) / 2 - (1.5 if zona in ('centro', 'bairro') else 0))
        n = max(1, int((a1 - a0) // fr))
        fr2 = (a1 - a0) / n
        for k in range(n):
            tipo = {'centro': 'predio', 'bairro': 'casa', 'borda': 'sitio'}[zona]
            if k in (0, n - 1) and zona != 'borda' and min(abs(u0), abs(u1), abs(v0), abs(v1)) < 10:
                tipo = 'esquina'
            lote(a0 + k * fr2, a0 + (k + 1) * fr2, b0, b0 + prof, tipo)
            lote(a0 + k * fr2, a0 + (k + 1) * fr2, b1 - prof, b1, tipo)

# marcos (pontos de referência) na Vila: onde os prédios grandes vão ficar no P2
def marco(nome, modelo, u, v):
    p = W(u, v); marcos.append({'nome': nome, 'modelo': modelo, 'x': round(float(p[0]), 1), 'z': round(float(p[1]), 1)})
marco('Igreja matriz', 'I02', 48, -36)
marco('Prefeitura', 'I05', 48, 36)
marco('Praça', '-', 48, -36 + 0.0)
marco('Escola', 'I01', -130, 150)
marco('Hospital (saída norte)', 'I06', 0 + 50, -300)
marco('Supermercado', 'C02', -48, 33)
marco('Conjunto habitacional', 'B03', 210, 215)
marco('Delegacia', 'I04', -48, -36)
marco('Bombeiros', 'I07', 130, 33)
marcos = [m for m in marcos if m['nome'] != 'Praça']

# ---------- região: estradas de terra para os assentamentos e ferrovia ----------
ASSENT = [('Vila Esperança', 130, 20, 'cidade'), ('Distrito ferroviário', 610, 120, 'industrial'),
          ('Vilarejo da Lagoa', -560, 600, 'vilarejo'), ('Vilarejo da Serraria', -800, 230, 'vilarejo'),
          ('Fazenda Boa Vista', -540, -580, 'fazenda'), ('Base militar', -420, -500, 'militar'),
          ('Fazenda do Leste', 460, -330, 'fazenda')]
via('terra', [W(-200, 120), (-260, 300), (-420, 480), (-540, 560)], 'Estrada da Lagoa')
via('terra', [(-560, 108), (-640, 160), (-760, 210)], 'Estrada da Serraria')
via('terra', [W(-330, -130), (-300, -250), (-360, -420), (-380, -470)], 'Estrada da Base')
via('terra', [(-380, -470), (-470, -540), (-520, -570)], 'Estrada da Fazenda')
via('terra', [W(330, -200), (420, -260), (460, -300)], 'Estrada do Leste')
via('terra', [(560, -10), (600, 60), (610, 100)], 'Acesso do Distrito')
via('trilho', [(1000, 130), (800, 125), (650, 120), (450, 140), (330, 190)], 'Ferrovia')
DISTRITO = []
for (nome, modelo, x, z) in (('Estação', 'F07', 610, 135), ('Fábrica', 'F05', 680, 60), ('Galpão', 'F03', 540, 75), ('Galpão', 'F03', 560, 170)):
    marcos.append({'nome': nome, 'modelo': modelo, 'x': x, 'z': z})

lay = {'centro': C.tolist(), 'angulo_grau': round(math.degrees(ang), 2), 'larguras': LARG, 'vias': vias, 'quadras': quadras,
       'lotes': lotes, 'marcos': marcos, 'assentamentos': [{'nome': a, 'x': x, 'z': z, 'tipo': t} for a, x, z, t in ASSENT]}
json.dump(lay, open('/home/user/work/layout_p1.json', 'w'), indent=1, ensure_ascii=False)
from collections import Counter
print(len(vias), 'vias', Counter(v['tipo'] for v in vias), len(quadras), 'quadras', Counter(q['zona'] for q in quadras), len(lotes), 'lotes', Counter(l['tipo'] for l in lotes))
