import numpy as np, json, math
from PIL import Image, ImageDraw, ImageFont
L = json.load(open('/home/user/work/layout_p1.json'))
d = np.load('/home/user/work/mapa_dados.npz')
base = Image.open('/tmp/estado_base.png') if False else None
COR = {'avenida': '#e8e2d0', 'rua': '#cfc7b0', 'beco': '#a99f86', 'terra': '#b08a5a', 'trilho': '#5a4a3a'}
LOTE = {'casa': '#f3c98b', 'esquina': '#e8875a', 'predio': '#c86a4a', 'sitio': '#d9e3a0', 'industrial': '#9aa7b8'}
ZONA = {'centro': '#b8584044', 'bairro': '#e3b06b33', 'borda': '#c8d48a33', 'industrial': '#7f8fa644', 'praca': '#6fae6a88'}
def svg(view, scale, nome, titulo):
    x0, z0, x1, z1 = view
    Wp, Hp = (x1 - x0) * scale, (z1 - z0) * scale
    P = lambda p: f'{(p[0] - x0) * scale:.1f},{(p[1] - z0) * scale:.1f}'
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{Wp:.0f}" height="{Hp + 60:.0f}" font-family="sans-serif">',
         f'<rect width="100%" height="100%" fill="#8fae6e"/>']
    for t in d['water']:
        if t[:, 0].max() < x0 or t[:, 0].min() > x1 or t[:, 2].max() < z0 or t[:, 2].min() > z1: continue
        o.append(f'<polygon points="{" ".join(P((p[0], p[2])) for p in t)}" fill="#3d6ea8" stroke="#3d6ea8" stroke-width="0.6"/>')
    for x, z, r in d['trees']:
        if x0 <= x <= x1 and z0 <= z <= z1:
            o.append(f'<circle cx="{(x - x0) * scale:.1f}" cy="{(z - z0) * scale:.1f}" r="{max(.8, r * scale):.1f}" fill="#4d7a3d"/>')
    for q in L['quadras']:
        o.append(f'<polygon points="{" ".join(P(p) for p in q["poligono"])}" fill="{ZONA[q["zona"]]}" stroke="#6b5a40" stroke-width="0.6"/>')
    for l in L['lotes']:
        o.append(f'<polygon points="{" ".join(P(p) for p in l["poligono"])}" fill="{LOTE[l["tipo"]]}" stroke="#ffffff" stroke-width="0.5"/>')
    for tipo in ('terra', 'trilho', 'beco', 'rua', 'avenida'):
        for v in L['vias']:
            if v['tipo'] != tipo: continue
            dash = ' stroke-dasharray="6,4"' if tipo == 'trilho' else ''
            o.append(f'<polyline points="{" ".join(P(p) for p in v["pontos"])}" fill="none" stroke="{COR[tipo]}" stroke-width="{max(1.5, v["largura"] * scale):.1f}" stroke-linecap="round" stroke-linejoin="round"{dash}/>')
    for m in L['marcos']:
        X, Z = (m['x'] - x0) * scale, (m['z'] - z0) * scale
        if 0 <= X <= Wp and 0 <= Z <= Hp:
            o.append(f'<circle cx="{X:.1f}" cy="{Z:.1f}" r="5" fill="#222"/><text x="{X + 7:.1f}" y="{Z + 4:.1f}" font-size="12" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">{m["nome"]} ({m["modelo"]})</text>')
    for a in L['assentamentos']:
        X, Z = (a['x'] - x0) * scale, (a['z'] - z0) * scale
        if 0 <= X <= Wp and 0 <= Z <= Hp:
            o.append(f'<text x="{X:.1f}" y="{Z - 14:.1f}" font-size="16" font-weight="bold" text-anchor="middle" fill="#1a1a1a" stroke="#fff" stroke-width="4" paint-order="stroke">{a["nome"]}</text>')
    # legenda
    y = Hp + 22; xl = 10
    o.append(f'<text x="10" y="{Hp + 14:.0f}" font-size="13" font-weight="bold">{titulo}  (norte para cima, grade de 250 m)</text>')
    for k, c in list(COR.items()) + list(LOTE.items()):
        o.append(f'<rect x="{xl}" y="{y + 6:.0f}" width="14" height="14" fill="{c}" stroke="#333" stroke-width=".5"/><text x="{xl + 18}" y="{y + 18:.0f}" font-size="12">{k}</text>'); xl += 95
    for g in range(-1000, 1001, 250):
        if x0 <= g <= x1: o.append(f'<line x1="{(g - x0) * scale:.1f}" y1="0" x2="{(g - x0) * scale:.1f}" y2="{Hp:.0f}" stroke="#ffffff" stroke-opacity=".25"/>')
        if z0 <= g <= z1: o.append(f'<line x1="0" y1="{(g - z0) * scale:.1f}" x2="{Wp:.0f}" y2="{(g - z0) * scale:.1f}" stroke="#ffffff" stroke-opacity=".25"/>')
    o.append('</svg>')
    open(nome, 'w').write('\n'.join(o))
import os
os.makedirs('/mnt/project-files/urbanismo', exist_ok=True)
svg((-1000, -1000, 1000, 1000), .6, '/mnt/project-files/urbanismo/P1_regiao.svg', 'P1 — Região 1: assentamentos, estradas e ferrovia')
svg((-280, -330, 560, 380), 1.6, '/mnt/project-files/urbanismo/P1_vila_esperanca.svg', 'P1 — Vila Esperança: avenidas, ruas, becos, quadras e lotes')
