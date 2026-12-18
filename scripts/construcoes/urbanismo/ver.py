import json, numpy as np, math
from PIL import Image, ImageDraw
from base import *
import sys
R = 1000; S = 0.5  # px por m
img = Image.new('RGB', (int(2000 * S), int(2000 * S)), (120, 150, 100)); dr = ImageDraw.Draw(img)
px = lambda p: ((p[0] + R) * S, (p[1] + R) * S)
for t in WATER: dr.polygon([px((v[0], v[2])) for v in t], fill=(60, 100, 170))
dados = json.load(open('/home/user/work/p2/vias_p2.json'))
cores = {'avenida': (235, 230, 220), 'rua': (200, 195, 185), 'beco': (160, 150, 140), 'terra': (170, 130, 80), 'trilho': (60, 50, 40)}
for v in dados['vias']:
    dr.line([px(p) for p in v['pontos']], fill=cores[v['tipo']], width=max(1, int(v['largura'] * S)))
for s in CAT['substituicoes']:
    b = BLDS[s['alvo']]
    if na_zona(b['x'], b['z']): continue
    a0, a1, b0, b1 = FOOT[s['modelo']]; dr.polygon([px(c) for c in corners(b['x'], b['z'], b['yaw'] + math.radians(s['giro']), a0, a1, b0, b1)], fill=(200, 60, 50))
for a in CAT['adicoes']:
    if na_zona(a['x'], a['z']): continue
    a0, a1, b0, b1 = FOOT[a['modelo']]; dr.polygon([px(c) for c in corners(a['x'], a['z'], math.radians(a['giro']), a0, a1, b0, b1)], fill=(230, 200, 40))
for p in dados.get('pontes', []): dr.line([px(p['a']), px(p['b'])], fill=(255, 0, 255), width=4)
img.save(sys.argv[1] if len(sys.argv) > 1 else '/tmp/vias.png')
