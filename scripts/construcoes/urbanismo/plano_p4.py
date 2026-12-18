# P4 — pontos isolados e base: trilhas de terra das cabanas, torres, bunkers e ruínas até a
# estrada mais próxima, e pátio de concreto na entrada da base. Lê plano_p3.json, escreve plano_p4.json.
import json, math, numpy as np
from base import *
import rotas
PL = json.load(open('/home/user/work/p2/plano_p3.json'))
CATP = json.load(open('/home/user/work/p2/catalogo_p3.json'))
terra = [v for v in PL['vias'] if v['tipo'] in ('terra', 'rua', 'avenida')]
pts = np.concatenate([np.array(v['pontos']) for v in terra])
# rodovia antiga (fora da vila) também serve de acesso
rc = ROADS.mean(1); pts = np.concatenate([pts, rc[::3]])
ISOL = ('mata', 'torre_madeira', 'bunker', 'ruina', 'estrada2', 'estrada_bar2', 'caixa_lagoa', 'lagoa')
novas = []
for a in CATP['adicoes']:
    if not str(a['zona']).startswith(ISOL): continue
    yaw = math.radians(a['giro']); b1 = FOOT[a['modelo']][3]
    frente = np.array([a['x'] + (b1 + 3) * math.sin(yaw), a['z'] + (b1 + 3) * math.cos(yaw)])
    d = np.hypot(pts[:, 0] - frente[0], pts[:, 1] - frente[1]); k = int(np.argmin(d))
    if d[k] < 12 or d[k] > 420: print('sem trilha', a['id'], a['modelo'], round(float(d[k]))); continue
    try: p = rotas.rota(tuple(frente), tuple(pts[k]))
    except Exception as e: print('sem rota', a['id'], e); continue
    q = rotas.chaikin(rotas.dp(p, 3), 2)
    if agua_pts(np.array(q)[::2]).any(): print('trilha na água', a['id']); continue
    novas.append({'tipo': 'terra', 'largura': 2.5, 'nome': 'Trilha ' + a['zona'], 'pontos': [[round(x, 1), round(z, 1)] for x, z in q]})
    print('trilha', a['id'], a['modelo'], round(float(d[k])), 'm')
PL['vias'] = PL['vias'] + novas
# pátio na entrada da base (a leste da guarita M03 em (−360, −500))
PL['campos'] = PL.get('campos', [])
PL['patios'] = [{'x': -332.0, 'z': -500.0, 'giro_rad': 0.0, 'hw': 14.0, 'hd': 18.0}]
json.dump(PL, open('/home/user/work/p2/plano_p4.json', 'w'), ensure_ascii=False)
print(len(novas), 'trilhas')
