# Teste de passagem dos móveis (roda no Blender ou em Python puro, depois de kit.gerar):
# para cada arranjo (variante 0/1) e estado (arrumado/revirado), monta a planta com as
# colisões da construção e dos móveis, engorda os obstáculos pelo raio do jogador e
# anda de fora da casa até todos os cômodos e até a frente de cada móvel de vasculhar.
#
# Falha quando: um cômodo fica sem área livre alcançável, um móvel de vasculhar não pode
# ser alcançado, um móvel entra na parede ou em outro móvel.
import math
from collections import deque

RAIO = .42          # raio do jogador
ALCANCE = 1.3       # distância máxima da mão até o ponto de vasculhar (no jogo: 1,6 m)
CEL = .05


def _rects_moveis(lista, catalogo, v, estado):
    """Caixas (x0, y0, x1, y1, z0, z1, id) dos móveis ativos, já giradas (só 90°)."""
    out, pontos = [], []
    for k, m in enumerate(lista):
        if m.get('v') is not None and m['v'] != v:
            continue
        if m.get('estado') and m['estado'] != estado:
            continue
        ident = m['movel']
        if estado == 'r' and ident + '_r' in catalogo:
            ident = ident + '_r'
        info = catalogo[ident]
        g = math.radians(m['giro'])
        c, s = round(math.cos(g)), round(math.sin(g))
        px, py, pz = m['p']
        for cx, cy, cz, sx, sy, sz in info['colisoes']:
            wx, wy = px + cx * c - cy * s, py + cx * s + cy * c
            if abs(s) > .5:
                sx, sy = sy, sx
            out.append((wx - sx / 2, wy - sy / 2, wx + sx / 2, wy + sy / 2, pz + cz - sz / 2, pz + cz + sz / 2, ident, k))
        b = info.get('vasculhar')
        if b:
            bx, by, bz = b['p']
            pontos.append((px + bx * c - by * s, py + bx * s + by * c, ident))
    return out, pontos


def testar(stats, catalogo, piso):
    cols = [(c[0] - z[0] / 2, c[1] - z[1] / 2, c[0] + z[0] / 2, c[1] + z[1] / 2, c[2] - z[2] / 2, c[2] + z[2] / 2)
            for c, z, _ in stats['cols']]
    lista, comodos = stats['lista_moveis'], stats['comodos']
    falhas, resumo = [], []
    xs = [r[0] for r in cols] + [r[2] for r in cols]
    ys = [r[1] for r in cols] + [r[3] for r in cols]
    X0, X1, Y0, Y1 = min(xs) - 1.5, max(xs) + 1.5, min(ys) - 1.5, max(ys) + 1.5
    nx, ny = int((X1 - X0) / CEL) + 1, int((Y1 - Y0) / CEL) + 1
    banda = (piso + .45, piso + 1.75)
    variantes = sorted({m['v'] for m in lista if m.get('v') is not None}) or [0]
    for v in variantes:
        for estado in ('a', 'r'):
            moveis, pontos = _rects_moveis(lista, catalogo, v, estado)
            obst = [r[:4] for r in cols if r[5] > banda[0] and r[4] < banda[1]]
            obst += [r[:4] for r in moveis if r[5] > banda[0] and r[4] < banda[1]]
            # móvel dentro da parede ou de outro móvel (folga de 1 cm)
            paredes = [r for r in cols if r[5] > piso + .05 and r[4] < piso + 2.0 and (r[2] - r[0]) * (r[3] - r[1]) < 30]
            for i, a in enumerate(moveis):
                for w in paredes:
                    if a[0] < w[2] - .01 and a[2] > w[0] + .01 and a[1] < w[3] - .01 and a[3] > w[1] + .01 and a[4] < w[5] - .01 and a[5] > w[4] + .01:
                        falhas.append(f'v{v}/{estado}: {a[6]} entra na parede/colisão em ({(a[0]+a[2])/2:.2f}, {(a[1]+a[3])/2:.2f})')
                        break
                for b in moveis[i + 1:]:
                    if b[7] != a[7] and a[0] < b[2] - .01 and a[2] > b[0] + .01 and a[1] < b[3] - .01 and a[3] > b[1] + .01 and a[4] < b[5] - .01 and a[5] > b[4] + .01:
                        falhas.append(f'v{v}/{estado}: {a[6]} e {b[6]} se encostam')
            livre = [[True] * ny for _ in range(nx)]
            for (x0, y0, x1, y1) in obst:
                i0, i1 = max(0, int((x0 - RAIO - X0) / CEL)), min(nx - 1, int((x1 + RAIO - X0) / CEL) + 1)
                j0, j1 = max(0, int((y0 - RAIO - Y0) / CEL)), min(ny - 1, int((y1 + RAIO - Y0) / CEL) + 1)
                for i in range(i0, i1 + 1):
                    px = X0 + i * CEL
                    dx = max(x0 - px, 0, px - x1)
                    for j in range(j0, j1 + 1):
                        py = Y0 + j * CEL
                        dy = max(y0 - py, 0, py - y1)
                        if dx * dx + dy * dy < RAIO * RAIO:
                            livre[i][j] = False
            vis = [[False] * ny for _ in range(nx)]
            q = deque([(0, 0)])
            vis[0][0] = True
            while q:
                i, j = q.popleft()
                for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    a, b = i + di, j + dj
                    if 0 <= a < nx and 0 <= b < ny and not vis[a][b] and livre[a][b]:
                        vis[a][b] = True
                        q.append((a, b))
            for nome, x0, y0, x1, y1 in comodos:
                n = sum(1 for i in range(max(0, int((x0 - X0) / CEL)), min(nx, int((x1 - X0) / CEL) + 1))
                        for j in range(max(0, int((y0 - Y0) / CEL)), min(ny, int((y1 - Y0) / CEL) + 1)) if vis[i][j])
                area = n * CEL * CEL
                if area < .5:
                    falhas.append(f'v{v}/{estado}: cômodo {nome} sem passagem (área alcançável {area:.2f} m²)')
                resumo.append(f'v{v}/{estado} {nome}: {area:.1f} m² livres')
            for px, py, ident in pontos:
                ok = False
                r = int(ALCANCE / CEL) + 1
                ci, cj = int((px - X0) / CEL), int((py - Y0) / CEL)
                for i in range(max(0, ci - r), min(nx, ci + r + 1)):
                    for j in range(max(0, cj - r), min(ny, cj + r + 1)):
                        if vis[i][j] and (X0 + i * CEL - px) ** 2 + (Y0 + j * CEL - py) ** 2 <= ALCANCE ** 2:
                            ok = True
                            break
                    if ok:
                        break
                if not ok:
                    falhas.append(f'v{v}/{estado}: não dá para vasculhar {ident} em ({px:.2f}, {py:.2f})')
    return falhas, resumo
