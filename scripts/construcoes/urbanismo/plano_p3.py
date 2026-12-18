# P3 — vilarejos (Lagoa, Serraria) e fazendas (Boa Vista, Leste): ruas de terra internas,
# casas em quintais cercados, roças aradas e caminhos até os galpões. Lê plano_p2.json,
# escreve plano_p3.json (o mesmo formato, com o que o P3 acrescenta).
import json, math, numpy as np
from collections import Counter
from base import *
import rotas
rng = np.random.default_rng(303)
PL = json.load(open('/home/user/work/p2/plano_p2.json'))
aplica_plataformas(PL['plataformas'])
CORES = list(CAT.get('cores', {}).keys())
CATP2 = json.load(open('/home/user/work/p2/catalogo_p2.json'))
ocup = []      # pegadas ocupadas (com folga)
def foot(m, x, z, giro_deg, pad=0):
    a0, a1, b0, b1 = FOOT[m]; return corners(x, z, math.radians(giro_deg), a0 - pad, a1 + pad, b0 - pad, b1 + pad)
for a in CATP2['adicoes']: ocup.append(foot(a['modelo'], a['x'], a['z'], a['giro'], 3))
for s in CATP2['substituicoes']:
    if s.get('ocultar'): continue
    b = BLDS[s['alvo']]; a0, a1, b0, b1 = FOOT[s['modelo']]; ocup.append(corners(b['x'], b['z'], b['yaw'] + math.radians(s['giro']), a0 - 3, a1 + 3, b0 - 3, b1 + 3))
vias = PL['vias']; novas_vias, predios, segs, campos, plats = [], [], [], [], []
def rects_via(pts, half):
    out = []
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d)
        if L < 1e-6: continue
        t = d / L; n = np.array([-t[1], t[0]])
        out.append([tuple(a - n * half - t), tuple(b - n * half + t), tuple(b + n * half + t), tuple(a + n * half - t)])
    return out
VR = []
for v in vias: VR += rects_via(v['pontos'], v['largura'] / 2 + .5)
def livre(C4):
    cx = np.mean([c[0] for c in C4]); cz = np.mean([c[1] for c in C4])
    for O in ocup:
        if abs(O[0][0] - cx) < 90 and abs(O[0][1] - cz) < 90 and sat(C4, O): return False
    for R in VR:
        if abs(R[0][0] - cx) < 90 and abs(R[0][1] - cz) < 90 and sat(C4, R): return False
    return True
def faixa(m, x, z, yaw):
    a0, a1, b0, b1 = FOOT[m]; c, s = math.cos(yaw), math.sin(yaw)
    g = np.array([(x + lx * c + lz * s, z - lx * s + lz * c) for lx in np.linspace(a0, a1, 7) for lz in np.linspace(b0, b1, 7)])
    h = hgtv(g); return float(h.max() - h.min()), g
def poe(m, x, z, yaw, zona):
    f, g = faixa(m, x, z, yaw)
    p = {'modelo': m, 'x': round(float(x), 2), 'z': round(float(z), 2), 'giro': round(math.degrees(yaw), 2), 'cor': CORES[int(rng.integers(len(CORES)))], 'zona': zona, 'faixa': round(f, 2), 'pref': 'P3_'}
    if f > .15:
        a0, a1, b0, b1 = FOOT[m]; cx, cz = (a0 + a1) / 2, (b0 + b1) / 2; c, s = math.cos(yaw), math.sin(yaw)
        pl = {'x': round(x + cx * c + cz * s, 2), 'z': round(z - cx * s + cz * c, 2), 'hw': round((a1 - a0) / 2 + 1.5, 2), 'hd': round((b1 - b0) / 2 + 1.5, 2),
              'giro_rad': round(yaw, 5), 'y': round(float(np.mean(hgtv(g))), 2), 'rampa': round(max(5.0, 4 * f), 1), 'modelo': m}
        plats.append(pl); aplica_plataformas([pl])
    f, g = faixa(m, x, z, yaw); hs = hgtv(g); p['y'] = round(float((hs.max() + hs.min()) / 2 - .05), 2); p['faixa'] = round(f, 2)
    predios.append(p); ocup.append(foot(m, x, z, p['giro'], 3)); return p
def via(nome, pts, larg=4.0):
    v = {'tipo': 'terra', 'largura': larg, 'nome': nome, 'pontos': [[round(float(x), 1), round(float(z), 1)] for x, z in pts]}
    novas_vias.append(v); VR.extend(rects_via(v['pontos'], larg / 2 + .5)); return v
def cerca_ret(cx, cz, yaw, hw, hd, portao_lado='+z', gate=4.0):
    c, s = math.cos(yaw), math.sin(yaw); L = lambda lx, lz: (cx + lx * c + lz * s, cz - lx * s + lz * c)
    cantos = [L(-hw, hd), L(hw, hd), L(hw, -hd), L(-hw, -hd)]
    # frente (+z local) com portão no meio
    segs.append(('cerca', L(-hw, hd), L(-gate / 2, hd))); segs.append(('cerca', L(gate / 2, hd), L(hw, hd)))
    segs.append(('cerca', cantos[1], cantos[2])); segs.append(('cerca', cantos[2], cantos[3])); segs.append(('cerca', cantos[3], cantos[0]))
# ---------- vilarejo: rua de terra + casas viradas para ela em quintais cercados ----------
def vilarejo(nome, centro, raio, lanes, modelos, zona, maxn=10, recuo=5.0, sep=24.0):
    for ln in lanes: via('Rua do ' + nome, ln)
    cand = []
    for v in vias + novas_vias:
        if v['tipo'] != 'terra': continue
        P = np.array(v['pontos'], float); half = v['largura'] / 2
        for a, b in zip(P[:-1], P[1:]):
            L = np.linalg.norm(b - a)
            if L < 1e-6: continue
            t = (b - a) / L
            for s in np.arange(0, L, 5.0):
                p = a + t * s
                if math.hypot(p[0] - centro[0], p[1] - centro[1]) > raio: continue
                for lado in (1, -1): cand.append((p, t, lado, half))
    rng.shuffle(cand); feitos = 0; ult = None; postos = []
    for p, t, lado, half in cand:
        if feitos >= maxn: break
        if any(math.hypot(p[0] - q[0], p[1] - q[1]) < sep for q in postos): continue
        nrm = np.array([-t[1], t[0]]) * lado; F = -nrm; yaw = math.atan2(F[0], F[1])
        cnt = Counter(q['modelo'] for q in predios if q['zona'] == zona)
        opcoes = [m for m, w in sorted(modelos, key=lambda mw: -mw[1] * rng.random()) if m != ult and cnt[m] < 3]
        for m in opcoes:
            a0, a1, b0, b1 = FOOT[m]
            c = p + nrm * (half + recuo + b1)
            C4 = foot(m, c[0], c[1], math.degrees(yaw), 2.5)
            f, g = faixa(m, c[0], c[1], yaw)
            if f > 2.0 or agua_pts(g[::6]).any() or not livre(C4): continue
            poe(m, c[0], c[1], yaw, zona); ult = m; feitos += 1; postos.append(p)
            hw = max(a1, -a0) + 4.0; dep0 = half + .6; dep1 = half + recuo + b1 - b0 + 6.0
            yc = p + nrm * ((dep0 + dep1) / 2)
            yard = corners(yc[0], yc[1], yaw, -hw, hw, -(dep1 - dep0) / 2, (dep1 - dep0) / 2)
            ok = True
            for O in ocup[:-1]:
                if abs(O[0][0] - yc[0]) < 80 and abs(O[0][1] - yc[1]) < 80 and sat(yard, O): ok = False; break
            if ok:
                cerca_ret(yc[0], yc[1], yaw, hw, (dep1 - dep0) / 2); ocup.append(corners(yc[0], yc[1], yaw, -hw - 1, hw + 1, -(dep1 - dep0) / 2 - 1, (dep1 - dep0) / 2 + 1))
            break
    print(nome, feitos, 'casas')
def rota_curta(a, b):
    p = rotas.rota(tuple(a), tuple(b)); return rotas.chaikin(rotas.dp(p, 3), 2)
CASAS_VILA = [('R03', 4), ('R08', 3), ('R01', 3), ('R02', 2), ('R09', 1), ('R15', 2), ('R12', 1), ('R11', 2)]
vilarejo('Lagoa', (-560, 520), 130, [[(-536.8, 507.3), (-560, 470), (-600, 452), (-640, 455)]], CASAS_VILA, 'p3_lagoa', maxn=10)
vilarejo('Serraria', (-800, 210), 130, [[(-770.0, 225.0), (-800, 255), (-850, 268), (-900, 275)]], [('R15', 4), ('R03', 3), ('R08', 2), ('R09', 1), ('R12', 1), ('R01', 1)], 'p3_serraria', maxn=9)
# ---------- fazendas ----------
def fazenda(nome, centro, extras, zona, n_campos=3, r=(70, 200)):
    cx, cz = centro
    for m in extras:
        best = None
        for _ in range(500):
            ang = rng.uniform(0, 2 * math.pi); d = rng.uniform(25, 90); x, z = cx + d * math.cos(ang), cz + d * math.sin(ang)
            yaw = math.atan2(cx - x, cz - z); yaw = round(yaw / (math.pi / 2)) * (math.pi / 2)
            C4 = foot(m, x, z, math.degrees(yaw), 3); f, g = faixa(m, x, z, yaw)
            if f > 1.5 or agua_pts(g[::6]).any() or not livre(C4): continue
            if best is None or f < best[0]: best = (f, x, z, yaw)
        if best: poe(m, best[1], best[2], best[3], zona)
    # roças: retângulos ~60 × 40 planos, sem água, sem construção, com poucas árvores
    feitos = 0
    for _ in range(1500):
        if feitos >= n_campos: break
        ang = rng.uniform(0, 2 * math.pi); d = rng.uniform(*r); x, z = cx + d * math.cos(ang), cz + d * math.sin(ang)
        yaw = rng.choice([0, math.pi / 2]) + rng.uniform(-.2, .2); hw, hd = rng.uniform(25, 35), rng.uniform(18, 24)
        C4 = corners(x, z, yaw, -hw - 2, hw + 2, -hd - 2, hd + 2)
        if not livre(C4): continue
        g = np.array([(x + lx * math.cos(yaw) + lz * math.sin(yaw), z - lx * math.sin(yaw) + lz * math.cos(yaw)) for lx in np.linspace(-hw, hw, 6) for lz in np.linspace(-hd, hd, 6)])
        if agua_pts(g[::3]).any() or hgtv(g).max() - hgtv(g).min() > 3.0: continue
        nt = int(np.sum((np.abs(TREES[:, 0] - x) < hw + 5) & (np.abs(TREES[:, 1] - z) < hw + 5)))
        if nt > 6: continue
        campos.append({'x': round(x, 2), 'z': round(z, 2), 'giro_rad': round(yaw, 4), 'hw': round(hw, 1), 'hd': round(hd, 1), 'zona': zona})
        ocup.append(C4); cerca_ret(x, z, yaw, hw + 1.5, hd + 1.5, gate=6.0); feitos += 1
    print(nome, 'roças', feitos)
fazenda('Boa Vista', (-560, -580), [], 'p3_boavista', n_campos=4)
fazenda('Leste', (450, -300), ['R10', 'R03', 'R11', 'R08'], 'p3_leste', n_campos=3, r=(60, 170))
# caminhos internos: do fim da estrada até a frente de cada construção da fazenda
for nome, fim, zona, raio in (('Boa Vista', (-540.0, -580.0), 'fazenda', 140), ('Leste', (455.0, -322.0), 'p3_leste', 160)):
    alvos = [a for a in CATP2['adicoes'] if math.hypot(a['x'] - fim[0], a['z'] - fim[1]) < raio and a['modelo'] in ('R10', 'F01', 'F02', 'R08', 'R11', 'R03', 'F06')] + [p for p in predios if p['zona'] == zona]
    for a in alvos:
        yaw = math.radians(a['giro']); b1 = FOOT[a['modelo']][3]
        frente = (a['x'] + (b1 + 4) * math.sin(yaw), a['z'] + (b1 + 4) * math.cos(yaw))
        if math.hypot(frente[0] - fim[0], frente[1] - fim[1]) < 8: continue
        try: pts = rota_curta(fim, frente)
        except Exception as e: print('sem caminho', a['modelo'], e); continue
        via('Caminho ' + nome, pts, 3.5)
print('P3:', len(predios), 'construções', Counter(p['modelo'] for p in predios), len(novas_vias), 'ruas', len(segs), 'cercas', len(campos), 'roças', len(plats), 'plataformas')
out = dict(PL)
out['vias'] = PL['vias'] + novas_vias; out['predios'] = PL['predios'] + predios; out['plataformas'] = PL['plataformas'] + plats
out['segmentos'] = [{'tipo': k, 'a': [round(a[0], 2), round(a[1], 2)], 'b': [round(b[0], 2), round(b[1], 2)]} for k, a, b in segs]; out['campos'] = campos
json.dump(out, open('/home/user/work/p2/plano_p3.json', 'w'), ensure_ascii=False)
