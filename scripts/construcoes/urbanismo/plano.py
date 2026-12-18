# P2 — plano completo da Vila Esperança nova: prédios nos lotes, muros, calçadas, postes,
# praça, distrito ferroviário, e o que sai do mapa antigo. Saída: plano_p2.json.
import json, math, numpy as np
from collections import defaultdict, Counter
from base import *
rng = np.random.default_rng(2026)
VIAS = json.load(open('/home/user/work/p2/vias_p2.json'))
vias = VIAS['vias']
# ferrovia: reta na linha da estação (F07 em z = 130,5, linha principal a z local −6,5)
ZR = 43.5; F07X = 672.0
for v in vias:
    if v['tipo'] == 'trilho': v['pontos'] = [[999.0, ZR], [F07X + 60.5, ZR]]; v2 = dict(v); 
vias.append({'tipo': 'trilho', 'largura': 4.0, 'nome': 'Ramal do pátio', 'pontos': [[F07X - 60.5, ZR], [575.0, ZR]]})
for v in vias:
    if v['nome'] == 'Acesso do Distrito':
        import rotas
        p = rotas.rota((471.7, 100.8), (F07X, ZR + 6.5 + 20.0)); v['pontos'] = [[round(x, 1), round(z, 1)] for x, z in rotas.chaikin(rotas.dp(p, 4), 3)]
QUAD = {q['id']: q for q in LAY['quadras']}
CALC = {'centro': 3.0, 'praca': 4.0, 'bairro': 2.0, 'industrial': 2.0, 'borda': 0.0}
# ---------- obstáculos: vias como retângulos ----------
def seg_rects(pts, half):
    out = []
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.array(a), np.array(b); d = b - a; L = np.linalg.norm(d)
        if L < 1e-6: continue
        t = d / L; n = np.array([-t[1], t[0]])
        out.append([tuple(a - n * half), tuple(b - n * half), tuple(b + n * half), tuple(a + n * half)])
    return out
VIA_RECTS = []
for v in vias:
    VIA_RECTS += seg_rects(v['pontos'], v['largura'] / 2 + .3)
def bate_via(C):
    cx = np.mean([c[0] for c in C]); cz = np.mean([c[1] for c in C])
    for R in VIA_RECTS:
        if min(abs(R[0][0] - cx), abs(R[1][0] - cx)) > 120 or min(abs(R[0][1] - cz), abs(R[1][1] - cz)) > 120: 
            if not (min(R[0][0], R[1][0]) - 60 < cx < max(R[0][0], R[1][0]) + 60 and min(R[0][1], R[1][1]) - 60 < cz < max(R[0][1], R[1][1]) + 60): continue
        if sat(C, R): return True
    return False
def faixa(model, x, z, yaw, pad=.5):
    a0, a1, b0, b1 = FOOT[model]; c, s = math.cos(yaw), math.sin(yaw)
    g = np.array([(x + lx * c + lz * s, z - lx * s + lz * c) for lx in np.linspace(a0 - pad, a1 + pad, 7) for lz in np.linspace(b0 - pad, b1 + pad, 7)])
    hs = hgtv(g); return float(hs.max() - hs.min()), float((hs.max() + hs.min()) / 2 - .05), g
predios = []      # {modelo, x, y, z, giro, cor, zona, id}
CORES = list(CAT.get('cores', {}).keys())
def poe(model, x, z, yaw, zona, cor=None, y=None):
    f, ym, g = faixa(model, x, z, yaw)
    predios.append({'modelo': model, 'x': round(float(x), 2), 'y': round(ym if y is None else y, 2), 'z': round(float(z), 2),
                    'giro': round(math.degrees(yaw), 2), 'cor': cor or CORES[int(rng.integers(len(CORES)))], 'zona': zona, 'faixa': round(f, 2)})
    return predios[-1]
def foot_world(p, pad=0):
    a0, a1, b0, b1 = FOOT[p['modelo']]
    return corners(p['x'], p['z'], math.radians(p['giro']), a0 - pad, a1 + pad, b0 - pad, b1 + pad)
yawF = lambda F: math.atan2(F[0], F[1])
# ---------- marcos da Vila (u, v do ponto, frente, recuo) ----------
def marco_uv(model, quadra_id, frente, u=None, v=None, recuo=4.0, zona='marco'):
    q = QUAD[quadra_id]; a0, a1 = q['u']; b0, b1 = q['v']; sw = CALC[q['zona']]
    A0, A1, B0, B1 = FOOT[model]
    if frente == '-V':
        F = -V; vf = b0 + sw + recuo; vo = vf + B1; uo = u + (A0 + A1) / 2
    elif frente == '+V':
        F = V; vf = b1 - sw - recuo; vo = vf - B1; uo = u - (A0 + A1) / 2
    elif frente == '-U':
        F = -U; uf = a0 + sw + recuo; uo = uf + B1; vo = v - (A0 + A1) / 2      # x local = −V? (ver abaixo)
    else:
        F = U; uf = a1 - sw - recuo; uo = uf - B1; vo = v + (A0 + A1) / 2
    # x local = (F.z, −F.x): para −U isso é +V, para +U é −V
    if frente == '-U': vo = v - (A0 + A1) / 2
    if frente == '+U': vo = v + (A0 + A1) / 2
    p = W(uo, vo); return poe(model, p[0], p[1], yawF(F), zona)
def qid(u, v):
    for q in LAY['quadras']:
        if q['u'][0] - 4 <= u <= q['u'][1] + 4 and q['v'][0] - 4 <= v <= q['v'][1] + 4: return q['id']
igreja = marco_uv('I02', qid(48, -36), '-U', v=-34.0, recuo=22.0, zona='praca')
marco_uv('I05', qid(48, 36), '-V', u=46.0, recuo=4.0)
marco_uv('I01', qid(-130, 150), '-V', u=-130.0, recuo=3.0)
marco_uv('C02', qid(-48, 33), '-V', u=-46.0, recuo=8.0)
marco_uv('I04', qid(-48, -36), '+V', u=-46.0, recuo=4.0)
marco_uv('I07', qid(130, 33), '-V', u=118.0, recuo=2.0)
marco_uv('B03', qid(210, 215), '-V', u=210.0, recuo=5.0)
# hospital na saída norte, a leste da avenida da Matriz, de frente para ela
A0, A1, B0, B1 = FOOT['I06']; uo = 6 + 10 + B1; vo = -318.0 - (A0 + A1) / 2 * 0
p = W(uo, -318.0); poe('I06', p[0], p[1], yawF(-U), 'marco')
# ---------- lotes ----------
MARCO_FOOT = [foot_world(p, 2.0) for p in predios]
ESCOLHA = {
    'predio': [('B01', 4), ('B02', 3), ('B05', 1), ('B06', 2), ('C04', 2), ('C01', 2), ('R04', 2), ('R05', 1), ('C05', 1), ('R06', 1)],
    'esquina': [('R06', 4), ('B06', 3), ('C01', 3), ('C04', 2), ('B01', 1), ('R04', 1)],
    'casa': [('R01', 5), ('R02', 5), ('R03', 3), ('R05', 3), ('R08', 3), ('R09', 1), ('R12', 1), ('R11', 2), ('R04', 1)],
    'sitio': [('R10', 2), ('R03', 3), ('R08', 3), ('R15', 2), ('R09', 1), ('R02', 2), ('F01', 1)],
    'industrial': [('F03', 3), ('C05', 2), ('C03', 1)],
}
RECUO = {'predio': .4, 'esquina': .4, 'casa': 3.0, 'sitio': 6.0, 'industrial': 6.0}
LADO = {'predio': .3, 'esquina': .3, 'casa': 1.1, 'sitio': 3.0, 'industrial': 3.0}
OCUPA = {'predio': .96, 'esquina': .94, 'casa': .66, 'sitio': .5, 'industrial': 1.0}
lotes = []
for L in LAY['lotes']:
    q = QUAD[L['quadra']]; P = UVof(np.array(L['poligono']))
    la0, la1 = float(P[:, 0].min()), float(P[:, 0].max()); lb0, lb1 = float(P[:, 1].min()), float(P[:, 1].max())
    lotes.append(dict(L, la0=la0, la1=la1, lb0=lb0, lb1=lb1, zona=q['zona']))
# ordena por quadra/frente/u para vizinhança
lotes.sort(key=lambda L: (L['quadra'], L['frente'], L['la0']))
viz_model = {}
TOTAL = Counter(); TETO = {'R12': 4, 'R15': 4, 'F01': 1, 'R09': 6, 'R11': 10, 'C05': 2}
muros, cercas = [], []
vagos = 0
for idx, L in enumerate(lotes):
    q = QUAD[L['quadra']]; a0, a1 = q['u']; b0, b1 = q['v']; sw = CALC[q['zona']]; tipo = L['tipo']
    if tipo == 'esquina' and q['zona'] == 'bairro' and rng.random() < .35: tipo = 'casa'
    ua = L['la0'] + (sw if abs(L['la0'] - a0) < .5 else 0) + LADO[tipo]; ub = L['la1'] - (sw if abs(L['la1'] - a1) < .5 else 0) - LADO[tipo]
    if L['frente'] == 'v0': vf = L['lb0'] + sw + RECUO[tipo]; vb = L['lb1'] - (.3 if tipo in ('predio', 'esquina') else 1.0 if tipo != 'industrial' else 3.0); F = -V
    else: vf = L['lb1'] - sw - RECUO[tipo]; vb = L['lb0'] + (.3 if tipo in ('predio', 'esquina') else 1.0 if tipo != 'industrial' else 3.0); F = V
    prof = abs(vb - vf); larg = ub - ua
    # marcos ocupam?
    lot_world = [tuple(W(L['la0'], L['lb0'])), tuple(W(L['la1'], L['lb0'])), tuple(W(L['la1'], L['lb1'])), tuple(W(L['la0'], L['lb1']))]
    if any(sat(lot_world, M) for M in MARCO_FOOT): L['uso'] = 'marco'; continue
    if rng.random() > OCUPA[tipo]: L['uso'] = 'vago'; vagos += 1; continue
    key = (L['quadra'], L['frente'])
    prev = viz_model.get(key, [])
    opcoes = [(m, w) for m, w in ESCOLHA[tipo] if (FOOT[m][1] - FOOT[m][0] if m != 'F03' else FOOT[m][3] - FOOT[m][2]) <= larg and (FOOT[m][3] - FOOT[m][2] if m != 'F03' else FOOT[m][1] - FOOT[m][0]) <= prof and (not prev or m != prev[-1]) and prev.count(m) < 2 and TOTAL[m] < TETO.get(m, 999)]
    if not opcoes: L['uso'] = 'vago'; vagos += 1; continue
    ms = [m for m, _ in opcoes]; ws = np.array([w for _, w in opcoes], float); m = ms[int(rng.choice(len(ms), p=ws / ws.sum()))]
    yaw = yawF(F) + (math.pi / 2 if m == 'F03' else 0)
    A0, A1, B0, B1 = FOOT[m]
    cuv = np.array([UVof(np.array(c) + C) - UVof(C) for c in corners(0, 0, yaw, A0, A1, B0, B1)])
    du0, du1, dv0, dv1 = cuv[:, 0].min(), cuv[:, 0].max(), cuv[:, 1].min(), cuv[:, 1].max()
    folga = larg - (du1 - du0); uc = (ua + ub) / 2 + (rng.uniform(-folga / 2, folga / 2) * .6 if tipo in ('casa', 'sitio') else 0)
    vo = vf - dv0 if L['frente'] == 'v0' else vf - dv1
    uo = uc - (du0 + du1) / 2
    p = W(uo, vo)
    fx, ym, g = faixa(m, p[0], p[1], yaw)
    if fx > .9: L['uso'] = 'vago'; vagos += 1; continue
    pr = poe(m, p[0], p[1], yaw, {'predio': 'centro', 'esquina': 'esquina', 'casa': 'bairro', 'sitio': 'sitio', 'industrial': 'industrial'}[tipo])
    viz_model[key] = prev + [m]; TOTAL[m] += 1
    L['uso'] = m; L['uc'] = uc
    # muros / cercas do lote
    if tipo in ('casa', 'sitio', 'industrial') or (tipo == 'esquina' and m.startswith('R')):
        sa = L['la0'] + (sw if abs(L['la0'] - a0) < .5 else 0); sb = L['la1'] - (sw if abs(L['la1'] - a1) < .5 else 0)
        frente_v = L['lb0'] + sw if L['frente'] == 'v0' else L['lb1'] - sw
        fundo_v = L['lb1'] if L['frente'] == 'v0' else L['lb0']
        kind = {'casa': 'muro', 'esquina': 'muro', 'sitio': 'cerca', 'industrial': 'alambrado'}[tipo]
        gate = 4.0 if tipo != 'industrial' else 8.0
        muros.append({'tipo': kind, 'quadra': L['quadra'], 'frente_v': frente_v, 'fundo_v': fundo_v, 'sa': sa, 'sb': sb, 'portao_u': uc, 'portao': gate,
                      'cor': CORES[int(rng.integers(len(CORES)))]})

# ---------- distrito ferroviário ----------
poe('F07', F07X, ZR + 6.5, 0.0, 'distrito')
def busca_lugar(model, cx, cz, r, zona, yaws=(0.0, math.pi / 2), passo=5.0):
    best = None
    OC = [foot_world(p, 4.0) for p in predios] + [foot_world({'modelo': a['modelo'], 'x': a['x'], 'z': a['z'], 'giro': a['giro']}, 4.0) for a in CAT['adicoes'] if not na_zona(a['x'], a['z'])]
    for x in np.arange(cx - r, cx + r + .1, passo):
        for z in np.arange(cz - r, cz + r + .1, passo):
            for yaw in yaws:
                C4 = foot_world({'modelo': model, 'x': x, 'z': z, 'giro': math.degrees(yaw)}, 3.0)
                if bate_via(C4) or any(sat(C4, O) for O in OC): continue
                f, ym, g = faixa(model, x, z, yaw)
                if agua_pts(g[::5]).any(): continue
                if best is None or f < best[0]: best = (f, x, z, yaw)
    print('busca', model, best)
    return poe(model, best[1], best[2], best[3], zona)
busca_lugar('F05', 830, 90, 60, 'distrito')
busca_lugar('F03', 600, 90, 40, 'distrito')
busca_lugar('F03', 720, 0, 40, 'distrito')
busca_lugar('R14', -60, 230, 70, 'vila_casarao', yaws=tuple(math.radians(a) for a in (-173.33, -83.33, 6.67, 96.67)))
# ---------- adições antigas que ficam (fora de conflito) ----------
FICA = {'L5_01', 'L3_07', 'L7_08', 'L7_15', 'L7_13', 'L8_08'}
mantidas = []
OCUP_NOVA = [foot_world(p, 1.5) for p in predios]
for a in CAT['adicoes']:
    if a['id'] not in FICA: continue
    pa = {'modelo': a['modelo'], 'x': a['x'], 'z': a['z'], 'giro': a['giro']}
    C4 = foot_world(pa, 1.0)
    ok = not bate_via(C4) and not any(sat(C4, O) for O in OCUP_NOVA)
    print('mantém?', a['id'], a['modelo'], ok)
    if ok: mantidas.append(a['id'])

# ---------- terraplenagem ----------
def plataforma(p, margem=1.5):
    a0, a1, b0, b1 = FOOT[p['modelo']]; yaw = math.radians(p['giro'])
    cx, cz = (a0 + a1) / 2, (b0 + b1) / 2; c, s = math.cos(yaw), math.sin(yaw)
    x, z = p['x'] + cx * c + cz * s, p['z'] - cx * s + cz * c
    g = np.array(foot_world(p)); fx, ym, grid = faixa(p['modelo'], p['x'], p['z'], yaw, pad=0)
    y = float(np.mean(hgtv(grid)))
    return {'x': round(x, 2), 'z': round(z, 2), 'hw': round((a1 - a0) / 2 + margem, 2), 'hd': round((b1 - b0) / 2 + margem, 2),
            'giro_rad': round(yaw, 5), 'y': round(y, 2), 'rampa': round(max(5.0, 4.0 * fx), 1), 'modelo': p['modelo']}
plats = []
for p in predios:
    if p['faixa'] > .15: plats.append(plataforma(p))
aplica_plataformas(plats)
for p in predios:
    fx, ym, g = faixa(p['modelo'], p['x'], p['z'], math.radians(p['giro']))
    p['faixa'] = round(fx, 2); p['y'] = round(ym, 2)
extra = [plataforma(p) for p in predios if p['faixa'] > .15]
aplica_plataformas(extra); plats += extra
for p in predios:
    fx, ym, g = faixa(p['modelo'], p['x'], p['z'], math.radians(p['giro']))
    p['faixa'] = round(fx, 2); p['y'] = round(ym, 2)
print('plataformas', len(plats), 'faixa máx depois', max(p['faixa'] for p in predios), sorted(((p['faixa'], p['modelo']) for p in predios), reverse=True)[:5])
print('prédios', len(predios), Counter(p['zona'] for p in predios), 'vagos', vagos)
print(Counter(p['modelo'] for p in predios).most_common())
NCOL = {'R01': 61, 'R02': 71, 'R03': 42, 'R04': 157, 'R05': 110, 'R06': 91, 'R07': 92, 'R08': 64, 'R09': 72, 'R10': 227, 'R11': 31, 'R15': 25, 'R12': 44, 'R13': 56, 'R14': 202, 'C01': 41, 'C06': 66, 'B01': 271, 'B02': 373, 'B03': 641, 'B04': 141, 'B05': 367, 'B06': 221, 'C02': 69, 'C03': 58, 'C04': 114, 'C05': 59, 'I03': 52, 'I04': 144, 'I01': 368, 'I02': 611, 'I05': 420, 'I07': 240, 'F01': 57, 'F03': 78, 'I06': 942}
print('colisões', sum(NCOL.get(p['modelo'], 100) for p in predios))
json.dump({'vias': vias, 'predios': predios, 'muros': muros, 'lotes': lotes, 'mantidas': mantidas, 'plataformas': plats}, open('/home/user/work/p2/plano_p2.json', 'w'), ensure_ascii=False)
