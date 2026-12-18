# Lote L6: escola I01, igreja matriz I02, prefeitura I05 e quartel de bombeiros I07.
# Depende de kit.py e de modelos_l0..l5 (executados antes, no mesmo namespace).
import math


def bloco(s, x0, x1, y0, y1, niv, ops_por_andar, m, **kw):
    """Paredes externas de um bloco de vários andares. ops_por_andar(k) -> dict de aberturas."""
    for k in range(len(niv) - 1):
        fachada(s, x0, x1, y0, y1, niv[k], niv[k] + PD, ops_por_andar(k), m, **kw)
        faixas(s, x0, x1, y0, y1, niv[k], niv[k] + PD + (PISO2 if k < len(niv) - 2 else 0))


def torre_escada(s, tx0, tx1, ty0, ty1, niv, lado_xa, m, porta_lado, porta_c, janelas=True, mat_ext=None, pular=None):
    """Torre com escada em U por dentro (um lance por nível). lado_xa: −1 = coluna xa encostada em tx0.
    pular: lado ('x0', 'x1', 'y0', 'y1') cuja parede não é feita (já existe outra parede ali)."""
    if lado_xa < 0:
        xa = tx0 + TE + .6
        xb = xa + 1.25
    else:
        xa = tx1 - TE - .6
        xb = xa - 1.25
    ya = ty0 + TE + 1.2
    yb, furos = caixa_escada(s, xa, xb, ya, niv)
    for k in range(1, len(niv)):
        laje(s, tx0, tx1, ty0, ty1, niv[k], furo=furos[k])
    me = mat_ext or m
    cx = (tx0 + tx1) / 2
    lado_faixa = 'x1' if lado_xa < 0 else 'x0'
    for k in range(len(niv) - 1):
        z0, z1 = niv[k], niv[k] + PD
        ops = {'y0': [], 'y1': [], 'x0': [], 'x1': []}
        if janelas and k > 0:
            ops['y0'].append(janela(cx, .9, sill=1.0, top=2.2))
            ops[lado_faixa].append(janela((ya + yb) / 2, .9, sill=1.0, top=2.2))
        if k == 0 and porta_lado != pular:
            ops[porta_lado].append(porta(porta_c, 1.0))
        walls = {'y0': ('x', ty0 + TE / 2, tx0, tx1, -1), 'y1': ('x', ty1 - TE / 2, tx0, tx1, 1),
                 'x0': ('y', tx0 + TE / 2, ty0 + TE, ty1 - TE, -1), 'x1': ('y', tx1 - TE / 2, ty0 + TE, ty1 - TE, 1)}
        for lado, (ax, fx, a0, a1, e) in walls.items():
            if lado == pular:
                continue
            s.wall(ax, fx, a0, a1, z0, z1, TE, ops[lado], ext=e, mat_ext=me)
        faixas(s, tx0, tx1, ty0, ty1, z0, z1 + PISO2)
    return xa, xb, ya, yb


# --------------------------------------------------------------------------
# I07 — Quartel de bombeiros (20 × 16 m + torre de treino de 4 andares atrás)
# --------------------------------------------------------------------------
def I07(s, v):
    s.floor = FH
    niv = niveis(2)
    x0, x1, y0, y1 = -10.0, 10.0, -8.0, 8.0
    m = v.get('parede', 'reboco')
    piso_e_forro(s, x0, x1, y0, y1, niv[0], niv[0] + PD, piso='concreto', forro=False)
    # alojamento (x 2..10) com escada em U encostada em x1
    xa, xb, ya = x1 - TE - .6, x1 - TE - .6 - 1.25, y0 + TE + 1.3
    yb, furos = caixa_escada(s, xa, xb, ya, niv[:2])
    laje(s, 2.0, x1, y0, y1, niv[1], furo=furos[1])
    xh = xb - .6 - 1.1
    zt = niv[2]
    # garagem de pé-direito duplo (x −10..2)
    fy0, fy1, fx0 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2
    s.wall('x', fy0, x0, 2.0, niv[0], zt, TE, [{'c': -6.5, 'w': 4.0, 'sill': 0, 'top': 4.2}, {'c': -1.5, 'w': 4.0, 'sill': 0, 'top': 4.2}], ext=-1, mat_ext=m)
    porta_enrolar(s, 'x', fy0, -6.5, 4.0, niv[0], 4.2, -1, aberta=3.6)
    porta_enrolar(s, 'x', fy0, -1.5, 4.0, niv[0], 4.2, -1, aberta=4.0)
    s.wall('x', fy1, x0, 2.0, niv[0], zt, TE, [{'c': -4.0, 'w': 4.0, 'sill': 0, 'top': 4.2}, janela(0.0, 1.2, sill=3.6, top=4.8)], ext=1, mat_ext=m)
    porta_enrolar(s, 'x', fy1, -4.0, 4.0, niv[0], 4.2, 1, aberta=1.2)
    s.wall('y', fx0, y0 + TE, y1 - TE, niv[0], zt, TE, [janela(-4.0, 2.0, sill=3.6, top=4.8), janela(2.0, 2.0, sill=3.6, top=4.8)], ext=-1, mat_ext=m)
    s.wall('y', 2.0, y0 + TE, y1 - TE, niv[0], zt, TE, [porta(-3.0, 1.0), porta(4.0, 1.0)], interior=True)
    # alojamento: dois andares
    for k in range(2):
        z0, z1 = niv[k], niv[k] + PD
        fy = [janela(xa - .6, 1.0, sill=1.3), janela(4.0, 1.2)] if k else [porta(xa - .6, 1.0), janela(4.0, 1.2)]
        s.wall('x', fy0, 2.0, x1, z0, z1, TE, fy, ext=-1, mat_ext=m, grille=(k == 0))
        s.wall('x', fy1, 2.0, x1, z0, z1, TE, [janela(4.0, 1.2), janela(xa - .6, 1.0, sill=1.3)], ext=1, mat_ext=m, grille=(k == 0))
        s.wall('y', x1 - TE / 2, y0 + TE, y1 - TE, z0, z1, TE, [janela(3.5, 1.2)], ext=1, mat_ext=m)
        s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [porta(yb + .6 if k else 0.0, 1.0)], interior=True)
        s.wall('x', 1.0, 2.0 + TE / 2, xh - TI / 2, z0, z1, TI, [porta(4.2, .96)], interior=True)
        if k == 0:
            movel(s, (4.2, -5.5, z0 + .38), (1.6, .8, .76), 'madeira')
            prateleira_z(s, 2.6, 4.5, z0, 3.0, eixo='y', alt=2.0, prof=.5)
            s.loot_point((2.6, 4.5, z0 + 1.5), 'incomum', 'bombeiros')
            s.loot_point((4.2, -5.5, z0 + .8), 'comum', 'bombeiros')
        else:
            for y in (-6.0, -3.6):
                cama_z(s, 3.4, y, z0, rot=True)
            for y in (3.0, 5.6):
                cama_z(s, 3.4, y, z0, rot=True)
            movel(s, (5.6, -1.2, z0 + .95), (.55, 1.4, 1.9), 'metal')
            s.loot_point((5.6, -1.2, z0 + .6), 'comum', 'alojamento')
    faixas(s, x0, x1, y0, y1, niv[0], zt)
    platibanda(s, x0, x1, y0, y1, zt, .9, m)
    # caminhão (carcaça grande) e equipamentos
    s.box((-6.5, 0.0, niv[0] + 1.6), (2.5, 8.0, 2.6), {'*': 'madeira_pintada', '+z': 'metal'}, col=True, bevel=.08)
    s.box((-6.5, -4.6, niv[0] + 1.3), (2.5, 1.4, 2.0), {'*': 'madeira_pintada', '-y': 'vidro'}, col=True, bevel=.08)
    prateleira_z(s, x0 + .5, 0.0, niv[0], 6.0, eixo='y', alt=2.2, prof=.6)
    s.loot_point((x0 + .5, -1.0, niv[0] + 1.7), 'incomum', 'garagem')
    s.loot_point((-1.5, 3.0, niv[0] + .1), 'comum', 'garagem')
    for (c, w) in ((-6.5, 4.0), (-1.5, 4.0)):
        degraus(s, 'x', fy0, c, w, -1)
    degraus(s, 'x', fy1, -4.0, 4.0, 1)
    degraus(s, 'x', fy0, xa - .6, 1.0, -1)
    letreiro(s, -4.0, y0 - .14, 5.4, 8.0)
    # torre de treino (x −9..−4, y 9..16), 4 andares e laje no topo com parapeito
    tn = niveis(4)
    tx0, tx1, ty0, ty1 = -9.0, -4.0, 10.0, 17.0
    piso_e_forro(s, tx0, tx1, ty0, ty1, tn[0], tn[0] + PD, piso='concreto', forro=False)
    torre_escada(s, tx0, tx1, ty0, ty1, tn, -1, 'concreto', 'x1', ty0 + TE + .6, mat_ext='tijolo')
    parapeito(s, tx0, tx1, ty0, ty1, tn[4], 1.1, 'tijolo')
    degraus(s, 'y', tx1 - TE / 2, ty0 + TE + .6, 1.0, 1)
    s.loot_point((-5.0, 16.0, tn[4] + .1), 'raro', 'torre')
    s.barrado = (1.0, v.get('barra', 'concreto'))


# --------------------------------------------------------------------------
# I05 — Prefeitura (28 × 18 m, porão alto com arquivo + 3 andares), fachada com
# colunas, frontão e relógio
# --------------------------------------------------------------------------
def I05(s, v):
    s.floor = 0.1
    m = v.get('parede', 'reboco')
    x0, x1, y0, y1 = -14.0, 14.0, -9.0, 9.0
    ZB = 2.7                                         # piso do térreo elevado
    niv = [ZB + i * ANDAR for i in range(4)]         # 3 andares + cobertura
    # porão: piso no chão, paredes de 0 a ZB, janelinhas, porta nos fundos
    s.box((0, 0, .05), (x1 - x0 + .1, y1 - y0 + .1, .1), {'*': 'concreto', '+z': 'concreto'}, col=True, bevel=0)
    fachada(s, x0, x1, y0, y1, .1, ZB - PISO2, {'y0': [janela(x, 1.0, sill=1.4, top=2.1) for x in (-11.0, -7.0, 7.0, 11.0)],
                                              'y1': [porta(6.0, 1.0)] + [janela(x, 1.0, sill=1.4, top=2.1) for x in (-11.0, -7.0, -2.0, 11.0)],
                                              'x0': [janela(-4.0, 1.0, sill=1.4, top=2.1), janela(4.0, 1.0, sill=1.4, top=2.1)],
                                              'x1': [janela(-4.0, 1.0, sill=1.4, top=2.1)]}, m, grille=True)
    s.wall('x', 3.0, x0 + TE, x1 - TE, .1, ZB - PISO2, TI, [porta(6.0, 1.0), porta(-6.0, 1.0)], interior=True)
    for x in (-11.5, -9.0, -6.5, -4.0, -1.5, 1.0, 3.5):
        prateleira_z(s, x, -3.0, .1, 6.0, eixo='y', alt=2.0, prof=.5, mat='metal')
    s.loot_point((-6.5, -3.0, 1.6), 'raro', 'arquivo')
    s.loot_point((1.0, -5.0, 1.6), 'incomum', 'arquivo')
    s.loot_point((8.0, 6.0, .3), 'comum', 'porao')
    degraus(s, 'x', y1 - TE / 2, 6.0, 1.0, 1, alto=.1, n=1)
    # escada em U no fundo do hall central
    xa, xb = -.65, .65
    ya = y1 - TE - 1.2 - comp_lance(niv[0], niv[1])
    yb, furos = caixa_escada(s, xa, xb, ya, niv[:3], guarda_fora_a=True)
    laje(s, x0, x1, y0, y1, niv[0])
    for k in (1, 2):
        laje(s, x0, x1, y0, y1, niv[k], furo=furos[k])
    def ops(k):
        cols = [-11.0, -7.5, -4.0, 4.0, 7.5, 11.0]
        o = {'y0': ([porta(0.0, 1.6)] if k == 0 else [janela(0.0, 1.4, sill=.6, top=2.6)]) + [janela(x, 1.2, sill=.6, top=2.6) for x in cols],
             'y1': [janela(x, 1.2, sill=.6, top=2.6) for x in cols] + [janela(0.0, 1.4, sill=1.2, top=2.6)],
             'x0': [janela(-4.5, 1.2, sill=.6, top=2.6), janela(0.0, 1.2, sill=.6, top=2.6), janela(4.5, 1.2, sill=.6, top=2.6)],
             'x1': [janela(-4.5, 1.2, sill=.6, top=2.6), janela(0.0, 1.2, sill=.6, top=2.6), janela(4.5, 1.2, sill=.6, top=2.6)]}
        return o
    bloco(s, x0, x1, y0, y1, niv, ops, m, shutters=True)
    for k in range(3):
        z0, z1 = niv[k], niv[k] + PD
        # hall central (x −2.4..2.4) e alas de salas dos dois lados, com corredor em y −1..1
        for sx in (-1, 1):
            s.wall('y', sx * 2.4, y0 + TE, y1 - TE, z0, z1, TI, [porta(0.0, 1.2)] if k else [vao(0.0, 1.6)], interior=True)
            s.wall('x', 1.2, sx * 2.4 + sx * TI / 2, sx * (x1 - TE), z0, z1, TI, [porta(sx * 4.5, .96), porta(sx * 10.0, .96)], interior=True) if sx > 0 else \
                s.wall('x', 1.2, sx * (x1 - TE), sx * 2.4 + sx * TI / 2, z0, z1, TI, [porta(sx * 4.5, .96), porta(sx * 10.0, .96)], interior=True)
            s.wall('x', -1.2, min(sx * 2.4 + sx * TI / 2, sx * (x1 - TE)), max(sx * 2.4 + sx * TI / 2, sx * (x1 - TE)), z0, z1, TI,
                   [porta(sx * 6.0, .96), porta(sx * 11.0, .96)], interior=True)
            s.wall('y', sx * 8.0, y0 + TE, -1.2, z0, z1, TI, [], interior=True)
            s.wall('y', sx * 8.0, 1.2, y1 - TE, z0, z1, TI, [], interior=True)
            movel(s, (sx * 5.0, -5.5, z0 + .38), (1.6, .8, .76), 'madeira')
            movel(s, (sx * 11.0, 5.0, z0 + .38), (1.6, .8, .76), 'madeira')
            movel(s, (sx * (x1 - .45), -6.5, z0 + .7), (.6, 1.0, 1.4), 'metal')
            s.loot_point((sx * (x1 - .45), -6.5, z0 + 1.42), 'comum' if k != 2 else 'incomum', 'escritorio')
        if k == 2:
            movel(s, (0.0, -5.5, z0 + .4), (3.0, 1.2, .8), 'madeira')                 # gabinete
            s.loot_point((0.0, -5.5, z0 + .82), 'raro', 'gabinete')
    platibanda(s, x0, x1, y0, y1, niv[3], 1.0, m)
    # pórtico: escadaria, 6 colunas, frontão e relógio
    n = 14
    for i in range(n):
        top = ZB * (n - i) / n
        s.box((0, y0 - .15 - i * .3, top / 2), (12.0 - i * .1, .3, top), {'*': 'concreto', '+z': 'calcada'}, col=True, bevel=.01)
    zc = niv[2] + PD
    for x in (-5.0, -3.0, -1.0, 1.0, 3.0, 5.0):
        s.box((x, y0 - .6, (ZB + zc) / 2), (.6, .6, zc - ZB), {'*': 'reboco', '+z': 'concreto'}, col=True, bevel=.05)
        s.box((x, y0 - .6, ZB + .15), (.8, .8, .3), 'concreto', bevel=.02, lod_max=1)
        s.box((x, y0 - .6, zc - .15), (.8, .8, .3), 'concreto', bevel=.02, lod_max=1)
    s.box((0, y0 - .7, zc + .25), (12.6, 1.6, .5), 'concreto', bevel=.02)
    s._prism_y([(-6.3, 0, zc + .5), (6.3, 0, zc + .5), (0, 0, zc + 2.8)], y0 - 1.5, y0 + .1, 'reboco')                 # frontão
    # torrezinha do relógio no meio da cobertura
    zr = niv[3]
    s.box((0, 0, zr + 1.6), (3.0, 3.0, 3.2), m, bevel=.03)
    for (dx, dy, w, d) in ((0, -1.53, 1.6, .06), (0, 1.53, 1.6, .06), (-1.53, 0, .06, 1.6), (1.53, 0, .06, 1.6)):
        s.box((dx, dy, zr + 2.0), (w, d, 1.6), 'metal', bevel=0, lod_max=1)
        s.box((dx * 1.02, dy * 1.02, zr + 2.05), (.08 if w < 1 else .7, .08 if d < 1 else .7, .08), 'escuro', bevel=0, lod_max=0)
    s.roof('quatro_aguas', -1.6, 1.6, -1.6, 1.6, zr + 3.2, pitch=40, overhang=.2)
    s.box((0, y0 - .14, niv[1] - .3), (8.0, .08, .55), 'madeira_pintada', bevel=.01, lod_max=1)
    s.box((12.5, y0 - 3.0, 4.0), (.1, .1, 8.0), 'metal', bevel=0, lod_max=1)                       # mastro
    s.barrado = (ZB, v.get('barra', 'concreto'))


# --------------------------------------------------------------------------
# I02 — Igreja matriz (nave 13 × 40 m, duas torres de 25 m acessíveis, adro murado)
# --------------------------------------------------------------------------
def I02(s, v):
    s.floor = FH
    m = v.get('parede', 'reboco')
    NX, Y0, Y1 = 6.5, -20.0, 20.0
    zn = FH + 10.0                                   # altura das paredes da nave
    piso_e_forro(s, -NX, NX, Y0, Y1, FH, zn, piso='piso', forro=False)
    fy0, fy1 = Y0 + TE / 2, Y1 - TE / 2
    janelas_lat = [janela(y, 1.4, sill=3.5, top=8.0) for y in (-8.0, -2.0, 4.0, 10.0)]
    s.wall('x', fy0, -NX, NX, FH, zn, TE, [{'c': 0.0, 'w': 2.4, 'sill': 0, 'top': 4.0}], ext=-1, mat_ext=m)
    # rosácea (vitral redondo) sobre o portal: placa de vidro com moldura, sem furo na parede
    s.box((0, fy0 - TE / 2 - .07, FH + 6.6), (2.2, .06, 2.2), 'vidro', bevel=.5, lod_max=1)
    s.box((0, fy0 - TE / 2 - .02, FH + 6.6), (2.6, .04, 2.6), 'concreto', bevel=.6, lod_max=1)
    s.wall('x', fy1, -NX, NX, FH, zn, TE, [janela(-3.0, 1.0, sill=4.0, top=8.0), janela(3.0, 1.0, sill=4.0, top=8.0)], ext=1, mat_ext=m)
    for sx in (-1, 1):
        lado = 'x0' if sx < 0 else 'x1'
        ops = list(janelas_lat) + [porta(-19.2, 1.0), porta(14.5, 1.0)]
        s.wall('y', sx * (NX - TE / 2), Y0 + TE, Y1 - TE, FH, zn, TE, ops, ext=sx, mat_ext=m)
        degraus(s, 'y', sx * (NX - TE / 2), 14.5, 1.0, sx)
    faixas(s, -NX, NX, Y0, Y1, FH, zn)
    s.roof('duas_aguas', -NX, NX, Y0, Y1, zn, pitch=32, overhang=.6, ridge_axis='y')
    s.gable_wall('x', fy0, -NX, NX, zn, 32, TE, m)
    s.gable_wall('x', fy1, -NX, NX, zn, 32, TE, m)
    # interior: bancos, presbitério elevado, altar
    for k in range(10):
        for x in (-3.4, 3.4):
            s.box((x, -13.0 + k * 2.0, FH + .23), (4.4, .5, .46), 'madeira', col=True, bevel=.02, lod_max=1, interior=True)
    s.box((0, 17.2, FH + .3), (2 * NX - .4, 5.2, .6), {'*': 'concreto', '+z': 'piso'}, col=True, bevel=.01)
    for i in range(2):
        s.box((0, 14.4 - i * .3, FH + (.4 - i * .2) / 2 + 0.0), (6.0, .3, .4 - i * .2 + .0), 'concreto', col=True, bevel=.01)
    movel(s, (0, 18.5, FH + .6 + .5), (3.0, 1.0, 1.0), 'reboco', top='madeira')
    s.loot_point((0, 18.5, FH + 1.65), 'incomum', 'altar')
    s.loot_point((-5.5, 16.0, FH + .7), 'comum', 'sacristia')
    # torres (5 × 7 m) dos dois lados da fachada, 8 níveis de 3 m até o campanário
    tn = niveis(8)
    for sx in (-1, 1):
        tx0, tx1 = (-NX - 5.0, -NX) if sx < 0 else (NX, NX + 5.0)
        ty0, ty1 = Y0, Y0 + 7.0
        piso_e_forro(s, tx0, tx1, ty0, ty1, tn[0], tn[0] + PD, piso='piso', forro=False)
        # porta da torre pela nave (parede comum em x = ±NX), no patamar antes do 1º lance
        lado_nave = 'x1' if sx < 0 else 'x0'
        torre_escada(s, tx0, tx1, ty0, ty1, tn, 1 if sx < 0 else -1, m, lado_nave, ty0 + TE + .6, pular=lado_nave)
        s.wall('y', sx * (NX - TE / 2), ty0 + TE, ty1 - TE, zn, tn[8], TE, [], ext=-sx, mat_ext=m)
        # campanário: arcos abertos e telhado em pirâmide
        zt = tn[8]
        for (ax, fixed, a0, a1, e) in (('x', ty0 + .1, tx0, tx1, -1), ('x', ty1 - .1, tx0, tx1, 1), ('y', tx0 + .1, ty0 + .2, ty1 - .2, -1), ('y', tx1 - .1, ty0 + .2, ty1 - .2, 1)):
            L = a1 - a0
            s.wall(ax, fixed, a0, a1, zt, zt + 3.4, .2, [{'c': (a0 + a1) / 2, 'w': L - 1.6, 'sill': 1.0, 'top': 3.0}], ext=e, mat_ext=m, frames=False)
        s.box(((tx0 + tx1) / 2, (ty0 + ty1) / 2, zt + 2.0), (1.0, 1.0, 1.0), 'metal', bevel=.2, lod_max=1)     # sino
        s.roof('quatro_aguas', tx0, tx1, ty0, ty1, zt + 3.4, pitch=55, overhang=.3)
        s.box(((tx0 + tx1) / 2, (ty0 + ty1) / 2, zt + 3.4 + 4.2), (.12, .12, 1.6), 'metal', bevel=0, lod_max=1)
        s.box(((tx0 + tx1) / 2, (ty0 + ty1) / 2, zt + 3.4 + 4.5), (.8, .12, .12), 'metal', bevel=0, lod_max=1)
        s.loot_point(((tx0 + tx1) / 2 + .8, ty1 - 1.0, zt + .1), 'raro', 'torre')
    # adro: escadaria na frente, muro baixo com portão
    for i in range(2):
        s.box((0, Y0 - .175 - i * .35, (FH * (2 - i) / 3 - .5) / 2), (8.0 + i, .35, FH * (2 - i) / 3 + .5), 'concreto', col=True, bevel=.01)
    s.box((0, Y0 - 5.0, .02), (24.0, 9.0, .04), 'calcada', bevel=0, lod_max=1)
    AX, AY0, AY1 = 13.5, -29.0, 23.0
    for (ax, fixed, a0, a1, e, ops) in (('x', AY0, -AX, AX, -1, [{'c': 0.0, 'w': 4.0, 'sill': 0, 'top': 1.1}]), ('x', AY1, -AX, AX, 1, []),
                                       ('y', -AX, AY0, AY1, -1, []), ('y', AX, AY0, AY1, 1, [{'c': 10.0, 'w': 2.0, 'sill': 0, 'top': 1.1}])):
        s.wall(ax, fixed, a0, a1, 0, 1.1, .3, ops, ext=e, mat_ext=m, mat_int=m, frames=False)
    for x in (-2.15, 2.15):
        s.box((x, AY0, .9), (.5, .5, 1.8), 'concreto', col=True, bevel=.03)
    s.barrado = (1.2, v.get('barra', 'concreto'))


# --------------------------------------------------------------------------
# I01 — Escola (50 × 30 m, 2 andares em U): salas, corredores, pátio coberto,
# quadra e refeitório
# --------------------------------------------------------------------------
def I01(s, v):
    s.floor = FH
    niv = niveis(2)
    m = v.get('parede', 'reboco')
    X0, X1, Y0, Y1 = -25.0, 25.0, -15.0, 15.0
    BY0 = 7.0                                        # ala do fundo: y 7..15
    AW = 8.0                                         # largura das alas laterais (x −25..−17 e 17..25)
    # ala do fundo (salas no fundo, corredor do lado do pátio) + escada central
    piso_e_forro(s, X0, X1, BY0, Y1, niv[0], niv[0] + PD, forro=False)
    xa, xb = -.65, .65
    ya = BY0 + TE + 1.2
    yb, furos = caixa_escada(s, xa, xb, ya, niv[:2], guarda_fora_a=True)
    laje(s, X0, X1, BY0, Y1, niv[1], furo=furos[1])
    salas_x = [(-17.0, -9.0), (-9.0, -2.6), (2.6, 9.0), (9.0, 17.0)]
    jun = X0 + AW - 1.0                              # x do corredor das alas laterais (passagem na junção)
    for k in range(2):
        z0, z1 = niv[k], niv[k] + PD
        frente = [janela(c, 1.6, sill=1.0, top=2.4) for c in (-13.0, -5.5, 5.5, 13.0)]
        if k == 0:
            frente += [porta(0.0, 1.6)]
        else:
            frente += [janela(0.0, 1.6, sill=1.0, top=2.4)]
        fundo = [janela(c + d, 1.6, sill=1.0, top=2.4) for (a, b) in salas_x for c in ((a + b) / 2,) for d in (-1.6, 1.6)] + [janela(0.0, 1.0, sill=1.3)]
        fundo += [janela(-21.0, 1.2), janela(21.0, 1.2)]
        s.wall('x', BY0 + TE / 2, X0 + AW, X1 - AW, z0, z1, TE, frente, ext=-1, mat_ext=m)
        s.wall('x', Y1 - TE / 2, X0, X1, z0, z1, TE, fundo, ext=1, mat_ext=m)
        s.wall('y', X0 + TE / 2, BY0, Y1 - TE, z0, z1, TE, [janela(11.0, 1.2)], ext=-1, mat_ext=m)
        s.wall('y', X1 - TE / 2, BY0, Y1 - TE, z0, z1, TE, [janela(11.0, 1.2)], ext=1, mat_ext=m)
        # corredor (y 7..9.4) e salas atrás
        cy = BY0 + 2.4
        portas_sala = [porta(a + 1.2, 1.0) for (a, b) in salas_x] + [porta(-21.0, 1.0), porta(21.0, 1.0)]
        s.wall('x', cy, X0 + TE, -2.6, z0, z1, TI, [p for p in portas_sala if p['c'] < -2.6], interior=True)
        s.wall('x', cy, 2.6, X1 - TE, z0, z1, TI, [p for p in portas_sala if p['c'] > 2.6], interior=True)
        for x in (-17.0, -9.0, -2.6, 2.6, 9.0, 17.0):
            s.wall('y', x, cy, Y1 - TE, z0, z1, TI, [], interior=True)
        # carteiras e lousas
        for (a, b) in salas_x:
            c = (a + b) / 2
            s.box((c, Y1 - .3, z0 + 1.5), (3.0, .05, 1.2), 'escuro', bevel=0, lod_max=1, interior=True)
            for r in range(2):
                for q in (-1.5, 0.0, 1.5):
                    movel(s, (c + q, cy + 1.4 + r * 1.3, z0 + .38), (1.0, .5, .76), 'madeira')
            if (k + int(c)) % 2 == 0:
                s.loot_point((c, Y1 - .6, z0 + .9), 'comum', 'sala')
        faixas(s, X0, X1, BY0, Y1, z0, z1 + (PISO2 if k == 0 else 0))
    platibanda(s, X0, X1, BY0, Y1, niv[2], .9, m)
    # alas laterais (y −15..7): refeitório (esq.) e biblioteca/diretoria (dir.)
    for sx in (-1, 1):
        ax0, ax1 = (X0, X0 + AW) if sx < 0 else (X1 - AW, X1)
        piso_e_forro(s, ax0, ax1, Y0, BY0, niv[0], niv[0] + PD, forro=False)
        laje(s, ax0, ax1, Y0, BY0, niv[1])
        dentro = 'x1' if sx < 0 else 'x0'
        fora = 'x0' if sx < 0 else 'x1'
        cx = (ax0 + ax1) / 2
        for k in range(2):
            z0, z1 = niv[k], niv[k] + PD
            ops = {'y0': [porta(cx, 1.4)] if k == 0 else [janela(cx, 1.6)],
                   'y1': [porta(ax1 - 1.4 if sx < 0 else ax0 + 1.4, 1.0)],
                   fora: [janela(y, 1.6, sill=1.0, top=2.4) for y in (-11.0, -5.0, 1.0)],
                   dentro: [janela(y, 1.6, sill=1.0, top=2.4) for y in (-11.0, -5.0)] + ([porta(3.0, 1.2)] if k == 0 else [janela(3.0, 1.6)])}
            fachada(s, ax0, ax1, Y0, BY0, z0, z1, ops, m)
            faixas(s, ax0, ax1, Y0, BY0, z0, z1 + (PISO2 if k == 0 else 0))
        platibanda(s, ax0, ax1, Y0, BY0, niv[2], .9, m)
    # refeitório (ala esq., térreo): mesas e cozinha; biblioteca (ala dir.)
    for y in (-11.5, -8.5, -5.5, -2.5):
        s.box((-21.0, y, niv[0] + .75), (3.2, .9, .06), 'madeira', bevel=.01, lod_max=1)
        s.box((-21.0, y, niv[0] + .38), (.15, .15, .72), 'metal', col=True, bevel=0, lod_max=1)
    movel(s, (X0 + .5, 3.5, niv[0] + .45), (.6, 4.0, .9), 'metal', top='concreto')
    s.loot_point((X0 + .5, 3.5, niv[0] + .92), 'comum', 'cozinha')
    for y in (-12.0, -9.0, -6.0, -3.0):
        prateleira_z(s, 21.0, y, niv[0], 4.0, eixo='x', alt=2.0, prof=.5, mat='madeira')
    s.loot_point((21.0, -6.0, niv[0] + 1.5), 'comum', 'biblioteca')
    movel(s, (21.0, 4.0, niv[1] + .4), (2.0, 1.0, .8), 'madeira')
    movel(s, (X1 - .45, 2.0, niv[1] + .7), (.6, 1.0, 1.4), 'metal')
    s.loot_point((X1 - .45, 2.0, niv[1] + 1.42), 'incomum', 'diretoria')
    s.loot_point((-21.0, 3.0, niv[1] + .1), 'comum', 'sala')
    # pátio coberto (x −10..10, y −2..6.5) e quadra (x −14..14, y −14..−3)
    for x in (-10.0, -3.4, 3.4, 10.0):
        for y in (-2.0, 6.5):
            s.box((x, y, 3.0), (.25, .25, 6.0), 'metal', col=True, bevel=0)
    s.box((0, 2.25, 6.1), (21.0, 9.4, .12), {'*': 'metal', '-z': 'metal'}, bevel=0)
    s.box((0, 2.25, .03), (20.0, 8.5, .06), 'concreto', bevel=0, lod_max=1)
    s.box((0, -8.5, .03), (28.0, 11.0, .06), 'concreto', bevel=0, lod_max=1)
    for (x, y, w, d) in ((0, -3.0, 28.0, .08), (0, -14.0, 28.0, .08), (-14.0, -8.5, .08, 11.0), (14.0, -8.5, .08, 11.0), (0, -8.5, .08, 11.0)):
        faixa_pintada(s, x, y, w, d, z=.07)
    for x in (-13.2, 13.2):
        s.box((x, -8.5, 1.5), (.12, .12, 3.0), 'metal', col=True, bevel=0, lod_max=1)
        s.box((x * .98, -8.5, 3.0), (.05, 1.8, 1.05), 'reboco', bevel=0, lod_max=1)
    s.loot_point((8.0, 4.0, .2), 'comum', 'patio')
    # muro da frente com portão (y −15, entre as alas)
    s.wall('x', Y0 + .1, X0 + AW, X1 - AW, 0, 2.2, .2, [{'c': 0.0, 'w': 4.0, 'sill': 0, 'top': 2.2}], ext=-1, mat_ext=m, mat_int=m, frames=False)
    letreiro(s, 0.0, Y0 - .1, 2.6, 6.0)
    for (c, w) in ((0.0, 1.6),):
        degraus(s, 'x', BY0 + TE / 2, c, w, -1)
    for sx in (-1, 1):
        cx = sx * (X1 - AW / 2)
        degraus(s, 'x', Y0 + TE / 2, cx, 1.4, -1)
        degraus(s, 'y', (X0 + AW - TE / 2) if sx < 0 else (X1 - AW + TE / 2), 3.0, 1.2, -sx)
    s.barrado = (1.1, v.get('barra', 'azulejo'))


MODELOS.update({'I01': I01, 'I02': I02, 'I05': I05, 'I07': I07})
