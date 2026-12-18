# Lote L7: militar e vigilância — M01 a M05. Depende de kit.py e modelos_l0..l6 (mesmo namespace).
import math


def lance_ingreme(s, x, ya, z0, z1, w=.9, sent=1, tread=.25, rise_max=.3, mat='madeira'):
    """Lance reto mais íngreme (torres): degraus de até rise_max (o jogador sobe 0,44 m)."""
    n = max(1, math.ceil((z1 - z0) / rise_max - 1e-6))
    rise = (z1 - z0) / n
    for i in range(n):
        top = z0 + rise * (i + 1)
        yc = ya + sent * (i + .5) * tread
        s.box((x, yc, (z0 + top) / 2), (w, tread, top - z0), {'*': mat, '+z': mat}, col=True, bevel=0, lod_max=1)
    return ya + sent * n * tread


def comp_ingreme(z0, z1, tread=.25, rise_max=.3):
    return math.ceil((z1 - z0) / rise_max - 1e-6) * tread


def escada_u_ingreme(s, xa, xb, ya, niv, w=.9, tread=.25, rise_max=.3, mat='madeira', guarda_fora=True):
    """Como caixa_escada (L4), mas com lances íngremes. Devolve (yb, furos)."""
    L = comp_ingreme(niv[0], niv[1], tread, rise_max)
    yb = ya + L
    furos = {}
    for i in range(len(niv) - 1):
        par = i % 2 == 0
        x = xa if par else xb
        lance_ingreme(s, x, ya if par else yb, niv[i], niv[i + 1], w=w, sent=1 if par else -1, tread=tread, rise_max=rise_max, mat=mat)
        fx0, fx1 = x - w / 2 - .05, x + w / 2 + .05
        furos[i + 1] = (fx0, fx1, ya, yb)
        z = niv[i + 1]
        meio = (xa + xb) / 2
        guarda(s, 'y', meio, ya, yb, z)
        fora = 1 if (x - meio) > 0 else -1
        if guarda_fora:
            guarda(s, 'y', (fx1 + .03) if fora > 0 else (fx0 - .03), ya, yb, z)
        guarda(s, 'x', ya - .03 if par else yb + .03, fx0, fx1, z)
    return yb, furos


def tablado(s, x0, x1, y0, y1, z, furo=None, mat='madeira', esp=.15):
    """Piso de tábuas (com furo opcional para a escada), com colisão."""
    pecas = [(x0, x1, y0, y1)]
    if furo:
        hx0, hx1, hy0, hy1 = furo
        pecas = [(x0, x1, y0, hy0), (x0, x1, hy1, y1), (x0, hx0, hy0, hy1), (hx1, x1, hy0, hy1)]
    for a0, a1, b0, b1 in pecas:
        if a1 - a0 > .01 and b1 - b0 > .01:
            s.box(((a0 + a1) / 2, (b0 + b1) / 2, z - esp / 2), (a1 - a0, b1 - b0, esp), {'*': mat, '+z': mat}, col=True, bevel=0)


def holofote(s, x, y, z, giro=0.0):
    s.box((x, y, z + .5), (.08, .08, 1.0), 'metal', bevel=0, lod_max=1)
    c, sn = math.cos(giro), math.sin(giro)
    s.box((x + .15 * sn, y - .15 * c, z + 1.1), (.45, .45, .4), 'metal', bevel=.05, lod_max=1)
    s.box((x + .38 * sn, y - .38 * c, z + 1.1), (.36, .06, .36) if abs(c) > .5 else (.06, .36, .36), 'vidro', bevel=0, lod_max=0)


def sacos(s, ax, fixed, a0, a1, z=0.0, h=1.0, camadas=None):
    """Parede de sacos de areia (fiadas desencontradas), com colisão única."""
    L = a1 - a0
    camadas = camadas or max(2, round(h / .25))
    hz = h / camadas
    for k in range(camadas):
        off = .3 if k % 2 else 0.0
        n = max(1, int((L - off) / .6))
        for i in range(n):
            a = a0 + off + (i + .5) * (L - off) / n
            c = (a, fixed, z + (k + .5) * hz) if ax == 'x' else (fixed, a, z + (k + .5) * hz)
            sz = ((L - off) / n - .04, .55, hz) if ax == 'x' else (.55, (L - off) / n - .04, hz)
            s.box(c, sz, 'reboco_gasto', bevel=.08, lod_max=1 if k == camadas - 1 else 0)
    if s.lod == 0:
        c = ((a0 + a1) / 2, fixed, z + h / 2) if ax == 'x' else (fixed, (a0 + a1) / 2, z + h / 2)
        s.cols.append((c, (L, .6, h) if ax == 'x' else (.6, L, h), None))
    if s.lod == 2:
        c = ((a0 + a1) / 2, fixed, z + h / 2) if ax == 'x' else (fixed, (a0 + a1) / 2, z + h / 2)
        s.box(c, (L, .55, h) if ax == 'x' else (.55, L, h), 'reboco_gasto', bevel=0)


def bloco_jersey(s, x, y, rot=False):
    """Barreira de concreto tipo 'new jersey' (3 m), com colisão."""
    L, W = (3.0, .6) if not rot else (.6, 3.0)
    s.box((x, y, .2), (L, W, .4), 'concreto', col=True, bevel=.03)
    s.box((x, y, .6), (L - .05, W * .5, .45) if not rot else (W * .5, L - .05, .45), 'concreto', col=True, bevel=.04)


def cerca(s, ax, fixed, a0, a1, h=2.6, vaos=(), base=-1.5, arame=True):
    """Cerca de tela com postes a cada 3 m e arame no topo. vaos: lista de (c, w) sem tela (portões)."""
    def segs():
        cur = a0
        for (c, w) in sorted(vaos):
            if c - w / 2 > cur:
                yield cur, c - w / 2
            cur = c + w / 2
        if a1 > cur:
            yield cur, a1
    for (b0, b1) in segs():
        L = b1 - b0
        n = max(1, round(L / 3.0))
        for i in range(n + 1):
            a = b0 + L * i / n
            p = (a, fixed) if ax == 'x' else (fixed, a)
            s.box((p[0], p[1], (base + h + .3) / 2), (.08, .08, h + .3 - base), 'metal', bevel=0, lod_max=1)
        c = ((b0 + b1) / 2, fixed) if ax == 'x' else (fixed, (b0 + b1) / 2)
        sz = (L, .03, h - base) if ax == 'x' else (.03, L, h - base)
        s.box((c[0], c[1], (base + h) / 2), sz, 'metal', bevel=0, lod_max=1)
        if arame and s.lod == 0:
            for k in range(3):
                s.box((c[0], c[1], h + .1 + k * .12), (L, .02, .02) if ax == 'x' else (.02, L, .02), 'escuro', bevel=0, lod_max=0)
        if s.lod == 0:
            s.cols.append(((c[0], c[1], (base + h + .3) / 2), (L, .2, h + .3 - base) if ax == 'x' else (.2, L, h + .3 - base), None))


# --------------------------------------------------------------------------
# M01 — Torre de vigia de madeira (plataforma a 6 m, 3 × 4,6 m), escada íngreme em U,
# guarda-corpo, telhadinho e holofote
# --------------------------------------------------------------------------
def M01(s, v):
    s.floor = 0.0
    x0, x1, y0, y1 = -1.5, 1.5, -2.6, 2.0
    zp = 6.0
    # pernas e contraventamento
    for x in (x0, x1):
        for y in (y0, y1):
            s.box((x, y, (zp + 2.4 - 1.0) / 2), (.22, .22, zp + 2.4 + 1.0), 'madeira', col=True, bevel=.02)
    for z in (2.3, 4.6):
        for (ax, fixed, a0, a1) in (('x', y0, x0, x1), ('x', y1, x0, x1), ('y', x0, y0, y1), ('y', x1, y0, y1)):
            c = ((a0 + a1) / 2, fixed, z) if ax == 'x' else (fixed, (a0 + a1) / 2, z)
            s.box(c, (a1 - a0, .12, .14) if ax == 'x' else (.12, a1 - a0, .14), 'madeira', bevel=0, lod_max=1)
    if s.lod <= 1:
        for (ax, fixed, a0, a1) in (('x', y0, x0, x1), ('x', y1, x0, x1), ('y', x0, y0, y1), ('y', x1, y0, y1)):
            for (zA, zB) in ((2.3, 4.6),):
                if ax == 'x':
                    viga(s, (a0, fixed, zA), (a1, fixed, zB), .1, .1, 'madeira')
                else:
                    viga(s, (fixed, a0, zA), (fixed, a1, zB), .1, .1, 'madeira')
    # escada em U: lance A (x −.55) até o patamar a 3 m, lance B (x .55) até a plataforma
    xa, xb, ya = -.55, .55, -1.6
    niv = [0.0, 3.0, zp]
    L = comp_ingreme(0.0, 3.0)
    yb = ya + L
    lance_ingreme(s, xa, ya, 0.0, 3.0, sent=1)
    lance_ingreme(s, xb, yb, 3.0, zp, sent=-1)
    tablado(s, x0 + .1, x1 - .1, yb, y1 - .05, 3.0)                       # patamar
    guarda(s, 'x', y1 - .08, x0 + .1, x1 - .1, 3.0)
    guarda(s, 'y', x0 + .12, yb, y1 - .1, 3.0)
    guarda(s, 'y', x1 - .12, yb, y1 - .1, 3.0)
    furo = (xb - .5, xb + .5, ya, yb)
    tablado(s, x0 - .1, x1 + .1, y0 - .1, y1 + .1, zp, furo=furo)
    guarda(s, 'y', xb - .53, ya, yb, zp)
    guarda(s, 'x', yb + .03, xb - .5, xb + .5, zp)
    # guarda-corpo de tábuas na volta da plataforma
    for (ax, fixed, a0, a1) in (('x', y0 - .05, x0 - .1, x1 + .1), ('x', y1 + .05, x0 - .1, x1 + .1), ('y', x0 - .05, y0 - .1, y1 + .1), ('y', x1 + .05, y0 - .1, y1 + .1)):
        c = ((a0 + a1) / 2, fixed, zp + .5) if ax == 'x' else (fixed, (a0 + a1) / 2, zp + .5)
        s.box(c, (a1 - a0, .06, 1.0) if ax == 'x' else (.06, a1 - a0, 1.0), 'madeira', col=True, bevel=0)
    # telhado
    s.roof('quatro_aguas', x0, x1, y0, y1, zp + 2.4, pitch=25, overhang=.4, mat='metal', soffit='madeira', gutters=False)
    holofote(s, x0 + .1, y0 + .1, zp + .95, giro=-.6)
    s.loot_point((x1 - .5, y1 - .5, zp + .05), 'incomum', 'torre')
    # caixa e saco de lixo no chão
    movel(s, (x1 + .7, y1 - .4, .3), (.8, .6, .6), 'madeira')
    s.barrado = (0.0, 'madeira')


# --------------------------------------------------------------------------
# M02 — Torre de vigia de concreto (4,4 × 6 m, cabine a 9 m), escada interna em U
# --------------------------------------------------------------------------
def M02(s, v):
    s.floor = FH
    m = v.get('parede', 'concreto')
    x0, x1, y0, y1 = -2.2, 2.2, -3.0, 3.0
    niv = [FH, FH + 3.0, FH + 6.0, FH + 9.0]
    xa, xb = -.95, .95
    ya = y0 + TE + 1.05
    piso_e_forro(s, x0, x1, y0, y1, niv[0], niv[0] + 2.8, piso='concreto', forro=False)
    yb, furos = escada_u_ingreme(s, xa, xb, ya, niv, w=1.0, tread=.26, rise_max=.25, mat='concreto', guarda_fora=False)
    for k in range(1, 4):
        laje(s, x0, x1, y0, y1, niv[k], furo=furos[k])
    # fuste: paredes cheias com seteiras
    for k in range(3):
        z0, z1 = niv[k], niv[k + 1]
        ops = {'y0': [porta(xa, 1.0)] if k == 0 else [janela(0.0, .3, sill=1.4, top=2.2)],
               'y1': [janela(0.0, .3, sill=1.4, top=2.2)],
               'x0': [janela(0.0, .3, sill=1.4, top=2.2)], 'x1': [janela(0.0, .3, sill=1.4, top=2.2)]}
        fachada(s, x0, x1, y0, y1, z0, z1 - PISO2 if k < 2 else z1 - PISO2, ops, m, frames=False)
        faixas(s, x0, x1, y0, y1, z0, z1)
    # cabine: janelões nos quatro lados, laje de cobertura e parapeito
    zc = niv[3]
    ops = {'y0': [janela(c, 1.2, sill=1.0, top=2.1) for c in (-1.0, 1.0)],
           'y1': [janela(c, 1.2, sill=1.0, top=2.1) for c in (-1.0, 1.0)],
           'x0': [janela(c, 1.4, sill=1.0, top=2.1) for c in (-1.6, 1.6)],
           'x1': [janela(c, 1.4, sill=1.0, top=2.1) for c in (-1.6, 1.6)]}
    fachada(s, x0 - .3, x1 + .3, y0 - .3, y1 + .3, zc, zc + 2.6, ops, m)
    for (a0, a1, b0, b1) in ((x0 - .3, x1 + .3, y0 - .3, y0), (x0 - .3, x1 + .3, y1, y1 + .3), (x0 - .3, x0, y0, y1), (x1, x1 + .3, y0, y1)):
        s.box(((a0 + a1) / 2, (b0 + b1) / 2, zc - .1), (a1 - a0, b1 - b0, .2), {'*': 'concreto', '+z': 'piso'}, col=True, bevel=0)
    s.box((0, 0, zc + 2.7), (x1 - x0 + 1.2, y1 - y0 + 1.2, .2), {'*': 'concreto', '-z': 'reboco'}, bevel=.01)
    faixas(s, x0 - .3, x1 + .3, y0 - .3, y1 + .3, zc, zc + 2.6)
    holofote(s, x1 - .4, y0 - .1, zc + 2.8, giro=0.4)
    s.box((x0 + .5, y1 - .5, zc + 3.8), (.06, .06, 2.0), 'metal', bevel=0, lod_max=1)          # antena
    movel(s, (x1 - .6, y1 - 1.0, zc + .4), (.7, 1.6, .8), 'madeira')
    s.loot_point((x1 - .6, y1 - 1.0, zc + .82), 'incomum', 'torre')
    s.loot_point((x1 - .6, -1.0, niv[0] + .1), 'comum', 'torre')
    degraus(s, 'x', y0 + TE / 2, xa, 1.0, -1)
    s.barrado = (1.0, v.get('barra', 'concreto'))


# --------------------------------------------------------------------------
# M03 — Guarita e posto de controle (guarita 3 × 4 m, cancela, sacos de areia, barreiras)
# --------------------------------------------------------------------------
def M03(s, v):
    s.floor = FH
    m = v.get('parede', 'reboco')
    x0, x1, y0, y1 = 3.0, 6.0, -2.0, 2.0                    # guarita à direita da pista
    z0, z1 = FH, FH + 2.6
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='concreto', forro=False)
    fachada(s, x0, x1, y0, y1, z0, z1, {'x0': [janela(-.8, 1.4, sill=1.0), janela(1.0, 1.0, sill=1.0)],
                                       'y0': [janela((x0 + x1) / 2, 1.4, sill=1.0)], 'y1': [porta((x0 + x1) / 2, 1.0)],
                                       'x1': [janela(0.0, .8, sill=1.2)]}, m, grille=True)
    faixas(s, x0, x1, y0, y1, z0, z1)
    s.box(((x0 + x1) / 2, 0, z1 + .1), (x1 - x0 + .8, y1 - y0 + .8, .2), {'*': 'concreto', '-z': 'reboco'}, bevel=.01)
    movel(s, (x0 + .5, 0, z0 + .4), (.6, 2.0, .8), 'madeira')
    s.loot_point((x0 + .5, 0, z0 + .82), 'comum', 'guarita')
    degraus(s, 'x', y1 - TE / 2, (x0 + x1) / 2, 1.0, 1)
    letreiro(s, (x0 + x1) / 2, y0 - .12, z1 - .3, 2.4)
    # cancela (braço levantado pela metade, sem colisão no braço) e pedestal
    s.box((2.4, -1.0, .55), (.4, .4, 1.1), {'*': 'metal', '+z': 'escuro'}, col=True, bevel=.03)
    ang = math.radians(20)
    L = 5.2
    if s.lod <= 1:
        viga(s, (2.4, -1.0, 1.0), (2.4 - L * math.cos(ang), -1.0, 1.0 + L * math.sin(ang)), .1, .12, 'madeira_pintada')
    # pista: faixas pintadas e lombada
    faixa_pintada(s, 0.0, -3.0, 5.0, .3, z=.03)
    s.box((0.0, -4.5, .04), (5.0, .5, .08), 'concreto', bevel=.02, lod_max=1)
    # sacos de areia em L na frente da guarita e barreiras em zigue-zague na pista
    sacos(s, 'x', -3.2, 2.8, 6.4, h=1.1)
    sacos(s, 'y', 6.7, -3.2, .5, h=1.1)
    bloco_jersey(s, -1.6, -7.0)
    bloco_jersey(s, 1.6, -10.0)
    bloco_jersey(s, -1.6, -13.0)
    # pilha de pneus e tambor
    for k in range(3):
        s.box((-4.0, 1.0, .12 + k * .24), (.7, .7, .24), 'escuro', bevel=.1, lod_max=1, col=(k == 0))
    s.box((-4.2, -1.0, .45), (.6, .6, .9), 'metal', col=True, bevel=.05)
    s.barrado = (.8, v.get('barra', 'concreto'))


# --------------------------------------------------------------------------
# M04 — Bunker (12 × 10 m) meio enterrado: rampa de entrada, corredor, sala de rádio,
# dormitório e paiol; aterro de terra por cima
# --------------------------------------------------------------------------
def M04(s, v):
    s.floor = FH
    x0, x1, y0, y1 = -6.0, 6.0, -5.0, 5.0
    T = .6                                             # paredes grossas
    z0, z1 = FH, FH + 2.6
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='concreto', forro=False)
    # paredes externas grossas (porta blindada na frente, à esquerda)
    s.wall('x', y0 + T / 2, x0, x1, z0, z1, T, [porta(-3.5, 1.2)], ext=-1, mat_ext='concreto', mat_int='concreto')
    s.wall('x', y1 - T / 2, x0, x1, z0, z1, T, [janela(3.0, .5, sill=1.8, top=2.2)], ext=1, mat_ext='concreto', mat_int='concreto')
    s.wall('y', x0 + T / 2, y0 + T, y1 - T, z0, z1, T, [], ext=-1, mat_ext='concreto', mat_int='concreto')
    s.wall('y', x1 - T / 2, y0 + T, y1 - T, z0, z1, T, [janela(0.0, .5, sill=1.8, top=2.2)], ext=1, mat_ext='concreto', mat_int='concreto')
    # laje grossa e aterro (prismas de terra nos quatro lados e por cima)
    s.box((0, 0, z1 + .3), (x1 - x0 + .2, y1 - y0 + .2, .6), {'*': 'concreto', '-z': 'concreto'}, col=True, bevel=.02)
    zt = z1 + .6
    if s.lod <= 2:
        s.box((0, .5, zt + .25), (x1 - x0 - 1.0, y1 - y0 - 1.0, .5), {'*': 'escuro', '+z': 'escuro'}, bevel=.2)
        for sx in (-1, 1):
            xa = x0 if sx < 0 else x1
            s._prism_y([(xa, 0, zt), (xa + sx * 3.2, 0, -.2), (xa, 0, -.2)], y0 + .6, y1 + 2.0, 'escuro')
        # aterro do fundo (y1 → y1 + 3,2)
        for (xa_, xb_) in ((x0, x1),):
            pts = [[(xa_, y1, zt), (xb_, y1, zt), (xb_, y1 + 3.2, -.2), (xa_, y1 + 3.2, -.2)]]
            s.poly_prism(pts, 'escuro', 'escuro', 'escuro', .3)
        # aterro da frente, com o corte da rampa à esquerda
        pts = [[(-1.6, y0, zt), (x1, y0, zt), (x1, y0 - 3.0, -.2), (-1.6, y0 - 3.0, -.2)]]
        s.poly_prism(pts, 'escuro', 'escuro', 'escuro', .3)
    if s.lod == 0:
        s.cols.append(((0, y1 + 1.2, zt / 2 - .2), (x1 - x0 + 4, 2.4, zt), None))
        s.cols.append(((x0 - 1.2, 0, zt / 2 - .2), (2.4, y1 - y0, zt), None))
        s.cols.append(((x1 + 1.2, 0, zt / 2 - .2), (2.4, y1 - y0, zt), None))
        s.cols.append((((-1.6 + x1) / 2, y0 - 1.0, zt / 2 - .2), (x1 + 1.6, 2.0, zt), None))
    # rampa/trincheira de entrada: muros de arrimo em L dos dois lados
    for x in (-5.4, -1.6):
        s.box((x, y0 - 2.0, (z1 + .6) / 2 - .2), (.4, 4.0, z1 + 1.0), 'concreto', col=True, bevel=.02)
    s.box((-3.5, y0 - 2.0, .02), (3.4, 4.0, .04), 'concreto', bevel=0, lod_max=1)
    degraus(s, 'x', y0 + TE / 2, -3.5, 1.2, -1)
    sacos(s, 'x', y0 - 4.3, -5.2, -4.0, h=.9)
    # interior: corredor (x −6..−1), sala de rádio, dormitório e paiol
    s.wall('y', -1.0, y0 + T, y1 - T, z0, z1, TI, [porta(-2.6, 1.0), porta(2.6, 1.0)], interior=True)
    s.wall('x', 0.0, -1.0 + TI / 2, x1 - T, z0, z1, TI, [porta(3.4, 1.0)], interior=True)
    # sala de rádio (x −1..6, y −5..0)
    movel(s, (2.0, y0 + T + .4, z0 + .4), (3.0, .7, .8), 'metal')
    movel(s, (2.0, y0 + T + .3, z0 + 1.3), (2.4, .4, 1.0), 'escuro', col=False)
    movel(s, (x1 - T - .3, -2.5, z0 + .9), (.5, 1.2, 1.8), 'metal')
    s.loot_point((2.0, y0 + T + .4, z0 + .82), 'incomum', 'radio')
    # dormitório (x −1..6, y 0..5): beliches
    for x in (1.0, 3.5):
        movel(s, (x, y1 - T - 1.1, z0 + .25), (.9, 2.0, .5), 'metal', top='reboco_gasto')
        movel(s, (x, y1 - T - 1.1, z0 + 1.45), (.9, 2.0, .15), 'metal', top='reboco_gasto', col=False)
    s.loot_point((x1 - T - .5, 1.0, z0 + .1), 'comum', 'dormitorio')
    # corredor/paiol: caixas de munição
    for (x, y) in ((-5.0, 2.5), (-5.0, 3.6), (-4.0, 3.6)):
        movel(s, (x, y, z0 + .3), (.8, .5, .6), 'madeira_pintada')
    prateleira_z(s, -5.3, 0.0, z0, 2.4, eixo='y', alt=1.8, prof=.45, mat='metal')
    s.loot_point((-4.0, 3.6, z0 + .62), 'raro', 'paiol')
    # periscópio, respiros e antena no aterro
    for (x, y) in ((3.0, 2.0), (-3.0, 2.5)):
        s.box((x, y, zt + .9), (.3, .3, .8), 'concreto', bevel=.03, lod_max=1)
        s.box((x, y, zt + 1.35), (.45, .45, .1), 'metal', bevel=0, lod_max=1)
    s.box((4.5, -2.0, zt + 2.0), (.06, .06, 3.0), 'metal', bevel=0, lod_max=1)
    s.barrado = (1.0, 'concreto')


# --------------------------------------------------------------------------
# M05 — Base militar (150 × 100 m): cerca dupla, portão, comando de 2 andares,
# alojamentos, hangar, paiol, heliponto e pátio de viaturas.
# As torres M02 e a guarita M03 entram no mapa como construções próprias (catálogo).
# --------------------------------------------------------------------------
BASE_W, BASE_D = 150.0, 100.0
FB = .8          # piso dos prédios da base (cobre um pouco o terreno irregular)


def _predio_simples(s, x0, x1, y0, y1, m, portas_y0=(), portas_y1=(), janelas_passo=3.0, telhado='duas_aguas', pitch=18, mat_tel='metal', z0=FB):
    z1 = z0 + PD
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='concreto', forro=False)
    jan = [janela(x, 1.2, sill=1.0) for x in [x0 + 2.0 + i * janelas_passo for i in range(int((x1 - x0 - 3.0) / janelas_passo) + 1)]
           if all(abs(x - p) > 1.4 for p in list(portas_y0) + list(portas_y1))]
    fachada(s, x0, x1, y0, y1, z0, z1, {'y0': [porta(p, 1.2) for p in portas_y0] + jan,
                                       'y1': [porta(p, 1.0) for p in portas_y1] + jan,
                                       'x0': [janela((y0 + y1) / 2, 1.2, sill=1.0)], 'x1': [janela((y0 + y1) / 2, 1.2, sill=1.0)]}, m)
    faixas(s, x0, x1, y0, y1, z0, z1)
    s.roof(telhado, x0, x1, y0, y1, z1, pitch=pitch, overhang=.5, mat=mat_tel, ridge_axis='x' if x1 - x0 > y1 - y0 else 'y')
    for p in portas_y0:
        degraus(s, 'x', y0 + TE / 2, p, 1.2, -1, alto=z0, n=3)
    for p in portas_y1:
        degraus(s, 'x', y1 - TE / 2, p, 1.0, 1, alto=z0, n=3)


def M05(s, v):
    s.floor = FB
    m = v.get('parede', 'reboco')
    X, Y = BASE_W / 2, BASE_D / 2
    # cerca dupla (interna a 2 m da externa), portão na frente (y −50) no meio
    for (d, arame) in ((0.0, True), (2.5, False)):
        cerca(s, 'x', -Y + d, -X + d, X - d, vaos=[(0.0, 8.0)], arame=arame)
        cerca(s, 'x', Y - d, -X + d, X - d, arame=arame)
        cerca(s, 'y', -X + d, -Y + d, Y - d, arame=arame)
        cerca(s, 'y', X - d, -Y + d, Y - d, arame=arame)
    # portão: dois pilares e folhas abertas
    for x in (-4.2, 4.2):
        for d in (0.0, 2.5):
            s.box((x, -Y + d, 1.2), (.5, .5, 3.4), 'concreto', col=True, bevel=.03)
        s.box((x, -Y, 3.05), (.5, .5, .3), 'concreto', bevel=.02, lod_max=1)
    for sx in (-1, 1):
        s.box((sx * 4.0, -Y + 2.0, 1.2), (.06, 3.6, 2.2), 'metal', bevel=0, lod_max=1)
    s.box((0.0, -Y, 3.05), (8.9, .4, .3), 'concreto', bevel=.02, lod_max=1)
    letreiro(s, 0.0, -Y - .1, 3.5, 7.0, mat='madeira_pintada')
    # vias internas (concreto) e pátio de formatura
    s.box((0.0, -Y + 25.0, .03), (8.0, 50.0, .06), 'concreto', bevel=0, lod_max=1)
    s.box((0.0, 0.0, .03), (120.0, 8.0, .06), 'concreto', bevel=0, lod_max=1)
    s.box((-30.0, -24.0, .03), (30.0, 20.0, .06), 'concreto', bevel=0, lod_max=1)          # pátio de formatura
    s.box((-30.0, -24.0, 4.0), (.12, .12, 8.0), 'metal', bevel=0, lod_max=1)              # mastro
    # comando (2 andares, 20 × 12) à direita do portão
    cx0, cx1, cy0, cy1 = 12.0, 32.0, -36.0, -24.0
    niv = [FB, FB + ANDAR, FB + 2 * ANDAR]
    piso_e_forro(s, cx0, cx1, cy0, cy1, niv[0], niv[0] + PD, piso='piso', forro=False)
    xa, xb = cx1 - TE - .6, cx1 - TE - .6 - 1.25
    ya = cy0 + TE + 1.2
    yb, furos = caixa_escada(s, xa, xb, ya, niv[:2])
    laje(s, cx0, cx1, cy0, cy1, niv[1], furo=furos[1])
    def ops_cmd(k):
        jan = [janela(x, 1.4, sill=1.0) for x in (14.5, 18.0, 25.5)]
        return {'y0': jan + ([porta(22.0, 1.6)] if k == 0 else [janela(22.0, 1.6, sill=1.0)]),
                'y1': [janela(x, 1.2, sill=1.0) for x in (15.0, 20.0, 25.0)] + ([porta(29.5, 1.0)] if k == 0 else []),
                'x0': [janela(-30.0, 1.2, sill=1.0)], 'x1': [janela(-27.0, 1.0, sill=1.3)]}
    bloco(s, cx0, cx1, cy0, cy1, niv, ops_cmd, m, grille=True)
    platibanda(s, cx0, cx1, cy0, cy1, niv[2], .8, m)
    s.box(((cx0 + cx1) / 2, (cy0 + cy1) / 2, niv[2] - PISO2 / 2), (cx1 - cx0 + .06, cy1 - cy0 + .06, PISO2), {'*': 'concreto', '+z': 'concreto', '-z': 'reboco'}, col=True, bevel=0)
    xh = xb - .6 - 1.1
    for k in range(2):
        z0, z1 = niv[k], niv[k] + PD
        s.wall('y', xh, cy0 + TE, cy1 - TE, z0, z1, TI, [porta(-28.0 if k == 0 else yb + .6, 1.0)], interior=True)
        s.wall('x', -30.5, cx0 + TE, xh - TI / 2, z0, z1, TI, [porta(14.5, .96), porta(20.0, .96), porta(25.0, .96)], interior=True)
        s.wall('y', 17.5, cy0 + TE, -30.5 - TI / 2, z0, z1, TI, [], interior=True)
        s.wall('y', 23.5, -30.5 + TI / 2, cy1 - TE, z0, z1, TI, [], interior=True)
    degraus(s, 'x', cy0 + TE / 2, 22.0, 1.6, -1, alto=FB, n=3)
    degraus(s, 'x', cy1 - TE / 2, 29.5, 1.0, 1, alto=FB, n=3)
    for (x, y, k) in ((15.0, -33.5, 0), (20.0, -27.0, 1), (14.5, -27.0, 1)):
        movel(s, (x, y, niv[k] + .38), (1.6, .8, .76), 'madeira')
    movel(s, (cx0 + .5, -33.0, niv[1] + .7), (.6, 1.0, 1.4), 'metal')
    s.loot_point((cx0 + .5, -33.0, niv[1] + 1.42), 'raro', 'comando')
    s.loot_point((20.0, -27.0, niv[1] + .78), 'incomum', 'comando')
    s.loot_point((15.0, -33.5, niv[0] + .78), 'comum', 'comando')
    caixa_dagua(s, 16.0, -30.0, niv[2])
    s.box((28.0, -27.0, niv[2] + 3.0), (.08, .08, 6.0), 'metal', bevel=0, lod_max=1)       # antena
    # alojamentos (2 × 30 × 9) no lado esquerdo, atrás do pátio
    for (yA, nome) in ((6.0, 'aloj1'), (18.0, 'aloj2')):
        x0, x1, y0, y1 = -62.0, -32.0, yA, yA + 9.0
        _predio_simples(s, x0, x1, y0, y1, m, portas_y0=(-47.0,), portas_y1=(-36.0,))
        s.wall('y', -55.0, y0 + TE, y1 - TE, FB, FB + PD, TI, [porta(y0 + 6.5, 1.0)], interior=True)
        s.wall('y', -39.0, y0 + TE, y1 - TE, FB, FB + PD, TI, [porta(y0 + 6.5, 1.0)], interior=True)
        if s.lod == 0:
            for x in (-53.0, -51.0, -49.0, -45.0, -43.0, -41.0):
                for y in (y0 + 1.4, y1 - 1.4):
                    movel(s, (x, y, FB + .25), (.9, 2.0, .5), 'metal', top='reboco_gasto')
        movel(s, (-58.0, y1 - 1.0, FB + .9), (1.6, .6, 1.8), 'metal')
        s.loot_point((-58.0, y1 - 1.0, FB + 1.82), 'incomum', 'alojamento')
        s.loot_point((-45.0, y0 + 1.4, FB + .52), 'comum', 'alojamento')
    # refeitório (20 × 10) ao lado dos alojamentos
    _predio_simples(s, -26.0, -6.0, 14.0, 24.0, m, portas_y0=(-16.0,), portas_y1=(-10.0,))
    for x in (-22.0, -16.0, -11.0):
        movel(s, (x, 19.0, FB + .38), (3.0, .9, .76), 'madeira')
    s.loot_point((-24.0, 22.5, FB + .1), 'comum', 'refeitorio')
    # hangar (30 × 22, 9 m de altura) à direita, com portão grande aberto para a via
    hx0, hx1, hy0, hy1 = 22.0, 52.0, 12.0, 34.0
    hz = FB + 7.0
    s.box(((hx0 + hx1) / 2, (hy0 + hy1) / 2, FB / 2 - .25), (hx1 - hx0, hy1 - hy0, FB + .5), {'*': 'concreto', '+z': 'concreto'}, col=True, bevel=0)
    for i in range(3):
        top = FB * (3 - i) / 4
        s.box((37.0, hy0 - .2 - i * .4, (top - .5) / 2), (18.4, .4, top + .5), 'concreto', col=True, bevel=.01)
    s.wall('x', hy0 + .1, hx0, hx1, FB, hz, .2, [{'c': 37.0, 'w': 18.0, 'sill': 0, 'top': 6.5}], ext=-1, mat_ext='metal', mat_int='metal', frames=False)
    s.wall('x', hy1 - .1, hx0, hx1, FB, hz, .2, [porta(46.0, 1.0)], ext=1, mat_ext='metal', mat_int='metal', frames=False)
    s.wall('y', hx0 + .1, hy0 + .2, hy1 - .2, FB, hz, .2, [janela(y, 2.0, sill=4.0, top=6.0) for y in (18.0, 28.0)], ext=-1, mat_ext='metal', mat_int='metal', frames=False)
    s.wall('y', hx1 - .1, hy0 + .2, hy1 - .2, FB, hz, .2, [janela(y, 2.0, sill=4.0, top=6.0) for y in (18.0, 28.0)] + [porta(30.0, 1.0)], ext=1, mat_ext='metal', mat_int='metal', frames=False)
    s.roof('duas_aguas', hx0, hx1, hy0, hy1, hz, pitch=14, overhang=.6, mat='metal', soffit='metal', ridge_axis='y')
    s.gable_wall('x', hy0 + .1, hx0, hx1, hz, 14, .2, 'metal')
    s.gable_wall('x', hy1 - .1, hx0, hx1, hz, 14, .2, 'metal')
    for x in (hx0 + .4, hx1 - .4):
        for y in (hy0 + 7.0, hy0 + 15.0):
            s.box((x, y, hz / 2), (.35, .35, hz), 'metal', bevel=0, lod_max=1)
    degraus(s, 'x', hy1 - .1, 46.0, 1.0, 1, alto=FB, n=3)
    degraus(s, 'y', hx1 - .1, 30.0, 1.0, 1, alto=FB, n=3)
    carcaca(s, 32.0, 22.0, FB, rot=True, mat='metal')
    carcaca(s, 42.0, 26.0, FB, rot=True, mat='metal')
    for (x, y) in ((25.0, 31.0), (26.2, 31.0), (25.6, 29.8)):
        s.box((x, y, FB + .45), (.6, .6, .9), 'metal', col=True, bevel=.05)
    prateleira_z(s, hx1 - .5, 22.0, FB, 6.0, eixo='y', alt=2.4, prof=.6, mat='metal')
    s.loot_point((hx1 - .5, 22.0, FB + 1.2), 'incomum', 'hangar')
    s.loot_point((32.0, 25.0, FB + .1), 'comum', 'hangar')
    # paiol (8 × 6, concreto, aterro dos lados) no fundo direito, cercado por sacos
    px0, px1, py0, py1 = 54.0, 62.0, 36.0, 42.0
    z0, z1 = FB, FB + 2.6
    piso_e_forro(s, px0, px1, py0, py1, z0, z1, piso='concreto', forro=False)
    fachada(s, px0, px1, py0, py1, z0, z1, {'y0': [porta(58.0, 1.2)]}, 'concreto', frames=False)
    s.box(((px0 + px1) / 2, (py0 + py1) / 2, z1 + .2), (px1 - px0 + .4, py1 - py0 + .4, .4), 'concreto', col=True, bevel=.02)
    degraus(s, 'x', py0 + TE / 2, 58.0, 1.2, -1, alto=FB, n=3)
    for (x, y) in ((55.2, 40.5), (56.4, 40.5), (60.8, 40.5), (60.8, 38.6)):
        movel(s, (x, y, z0 + .3), (.9, .55, .6), 'madeira_pintada')
    s.loot_point((56.0, 40.5, z0 + .62), 'raro', 'paiol')
    s.loot_point((60.8, 38.6, z0 + .62), 'raro', 'paiol')
    sacos(s, 'x', py0 - 3.0, px0 - 1.0, 56.5, h=1.2)
    sacos(s, 'x', py0 - 3.0, 59.5, px1 + 1.0, h=1.2)
    sacos(s, 'y', px0 - 1.0, py0 - 3.0, py1, h=1.2)
    sacos(s, 'y', px1 + 1.0, py0 - 3.0, py1, h=1.2)
    # heliponto (círculo de 16 m aproximado por placa octogonal) no fundo esquerdo
    hxc, hyc = -50.0, 38.0
    s.box((hxc, hyc, .08), (16.0, 16.0, .16), {'*': 'concreto', '+z': 'concreto'}, col=False, bevel=.05, lod_max=1)
    for (w, d, dx) in ((.6, 6.0, -1.8), (.6, 6.0, 1.8), (3.0, .6, 0.0)):
        faixa_pintada(s, hxc + dx, hyc, w, d, z=.17)
    # pátio de viaturas (carcaças e tambores) e posições de sacos
    for (x, y) in ((-8.0, -40.0), (-14.0, -40.0)):
        carcaca(s, x, y, .0, rot=True, mat='metal')
    for (x, y) in ((62.0, -12.0), (65.0, -12.0), (62.0, 6.0)):
        s.box((x, y, .45), (.6, .6, .9), 'metal', col=True, bevel=.05)
    sacos(s, 'x', -Y + 7.0, -10.0, -5.5, h=1.1)
    sacos(s, 'x', -Y + 7.0, 5.5, 10.0, h=1.1)
    for (x, y, r) in ((-3.0, -Y + 12.0, False), (3.0, -Y + 16.0, False)):
        bloco_jersey(s, x, y, rot=r)
    # contêineres empilhados (depósito) entre o hangar e o comando, um aberto com loot
    for (x, y, z, rot) in ((40.0, -14.0, 0.0, False), (40.0, -10.8, 0.0, False), (40.0, -14.0, 2.6, False), (52.0, -14.0, 0.0, False),
                           (58.0, -26.0, 0.0, True), (61.2, -26.0, 0.0, True)):
        sz = (6.0, 2.4, 2.6) if not rot else (2.4, 6.0, 2.6)
        s.box((x, y, z + 1.3), sz, {'*': 'metal', '+z': 'metal'}, col=True, bevel=.03)
        if s.lod == 0:
            for k in range(-4, 5):
                o = (x + k * .65, y - 1.22, z + 1.3) if not rot else (x - 1.22, y + k * .65, z + 1.3)
                s.box(o, (.08, .04, 2.4) if not rot else (.04, .08, 2.4), 'metal', bevel=0, lod_max=0)
    s.loot_point((52.0, -12.4, .1), 'incomum', 'deposito')
    # barracas de lona (2) perto do pátio
    for (x, y) in ((-58.0, -20.0), (-58.0, -30.0)):
        s._prism_y([(x - 2.5, 0, 0.0), (x + 2.5, 0, 0.0), (x, 0, 2.6)], y - 3.0, y + 3.0, 'madeira_pintada')
        if s.lod == 0:
            s.cols.append(((x, y, .9), (3.6, 6.0, 1.8), None))
    s.barrado = (1.0, v.get('barra', 'concreto'))


# Posições (no espaço da base M05) das torres M02 e da guarita M03 que vão junto da base.
M05_ANEXOS = [('M02', -66.0, -41.0, 180.0), ('M02', 66.0, -41.0, 180.0), ('M02', -66.0, 41.0, 0.0), ('M02', 66.0, 41.0, 0.0),
              ('M03', 0.0, -60.0, 0.0)]

MODELOS.update({'M01': M01, 'M02': M02, 'M03': M03, 'M04': M04, 'M05': M05})
