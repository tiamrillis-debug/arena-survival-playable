# Lote L8: rural e industrial — F01, F02, F03, F04 e F06. Depende de kit.py e modelos_l0..l7 (mesmo namespace).
import math


def cilindro(s, x, y, z0, z1, r, mat='metal', n=16, col=True, tampa='metal', lod_max=2):
    """Cilindro vertical (prisma de n lados) de z0 a z1; colisão em caixa inscrita."""
    if s.lod > lod_max:
        return
    nn = n if s.lod == 0 else max(8, n // 2)
    pts = [(x + r * math.cos(2 * math.pi * i / nn), y + r * math.sin(2 * math.pi * i / nn), z1) for i in range(nn)]
    s.poly_prism([pts], tampa, mat, mat, z1 - z0)
    if col and s.lod == 0:
        a = r * 1.6
        s.cols.append(((x, y, (z0 + z1) / 2), (a, a, z1 - z0), None))


def cone(s, x, y, z, r, h, mat='metal', n=16):
    nn = n if s.lod == 0 else max(8, n // 2)
    faces = []
    for i in range(nn):
        a0, a1 = 2 * math.pi * i / nn, 2 * math.pi * (i + 1) / nn
        faces.append([(x + r * math.cos(a0), y + r * math.sin(a0), z), (x + r * math.cos(a1), y + r * math.sin(a1), z), (x, y, z + h)])
    s.poly_prism(faces, mat, mat, mat, .08)


def tora(s, x, y, z, comp, eixo='x', d=.5):
    sz = (comp, d, d) if eixo == 'x' else (d, comp, d)
    s.box((x, y, z + d / 2), sz, {'*': 'madeira', '+x': 'madeira_pintada', '-x': 'madeira_pintada'} if eixo == 'x' else 'madeira', bevel=.18, lod_max=1)


def fardo(s, x, y, z, rot=False):
    s.box((x, y, z + .25), (1.1, .55, .5) if not rot else (.55, 1.1, .5), 'madeira_pintada', bevel=.08, lod_max=1, col=False)


def guarda_volta(s, x0, x1, y0, y1, z, pular=()):
    for (lado, ax, fixed, a0, a1) in (('y0', 'x', y0, x0, x1), ('y1', 'x', y1, x0, x1), ('x0', 'y', x0, y0, y1), ('x1', 'y', x1, y0, y1)):
        if lado not in pular:
            guarda(s, ax, fixed, a0, a1, z)


def torre_metalica(s, x0, x1, y0, y1, xa, xb, ya, niv, w=1.0, mat='metal'):
    """Escada em U de metal (aberta) com patamares de chapa em cada nível e guarda-corpo em volta."""
    s.box(((x0 + x1) / 2, (y0 + y1) / 2, (niv[0] - .6) / 2), (x1 - x0 + .4, y1 - y0 + .4, niv[0] + .6), {'*': 'concreto', '+z': 'concreto'}, col=True, bevel=.02)   # base
    yb, furos = escada_u_ingreme(s, xa, xb, ya, niv, w=w, tread=.26, rise_max=.25, mat=mat, guarda_fora=False)
    for k in range(1, len(niv)):
        tablado(s, x0, x1, y0, y1, niv[k], furo=furos[k], mat='metal', esp=.1)
    for x in (x0, x1):
        for y in (y0, y1):
            s.box((x, y, niv[-1] / 2 - .25), (.16, .16, niv[-1] + .5), 'metal', col=True, bevel=0)
    return yb, furos


# --------------------------------------------------------------------------
# F01 — Celeiro grande (20 × 14 m): portão de correr, jirau de feno, baias
# --------------------------------------------------------------------------
def F01(s, v):
    z0 = .2
    s.floor = z0
    m = v.get('parede', 'madeira_pintada')
    x0, x1, y0, y1 = -10.0, 10.0, -7.0, 7.0
    zw = z0 + 5.0
    s.box((0, 0, z0 / 2 - .25), (x1 - x0 + .1, y1 - y0 + .1, z0 + .5), {'*': 'concreto', '+z': 'concreto'}, col=True, bevel=.02)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, zw, TE, [{'c': 0.0, 'w': 4.2, 'sill': 0, 'top': 4.0}, janela(-6.5, 1.0, sill=1.4), janela(6.5, 1.0, sill=1.4)], ext=-1, mat_ext=m, frames=False)
    s.wall('x', fy1, x0, x1, z0, zw, TE, [porta(6.5, 1.2), janela(-6.5, 1.0, sill=1.4)], ext=1, mat_ext=m, frames=False)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, zw, TE, [janela(-3.0, 1.0, sill=1.4), janela(3.0, 1.0, sill=1.4)], ext=-1, mat_ext=m, frames=False)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, zw, TE, [porta(.2, 1.2), janela(4.5, 1.0, sill=1.4)], ext=1, mat_ext=m, frames=False)
    s.roof('duas_aguas', x0, x1, y0, y1, zw, pitch=38, overhang=.6, mat='metal', soffit='madeira', ridge_axis='x')
    s.gable_wall('y', fx0, y0, y1, zw, 38, TE, m)
    s.gable_wall('y', fx1, y0, y1, zw, 38, TE, m)
    # portão de correr aberto (folha ao lado do vão, no trilho)
    s.box((3.4, y0 - .12, z0 + 2.0), (4.4, .08, 4.0), 'madeira_pintada', bevel=.01, lod_max=1)
    s.box((0.0, y0 - .14, z0 + 4.15), (11.0, .1, .12), 'metal', bevel=0, lod_max=1)
    for x in (-2.1, 2.1):
        s.box((x, y0 - .1, z0 + 2.1), (.2, .2, 4.2), 'madeira', bevel=.01, lod_max=1)
    s.box((0, y0 - .1, z0 + 4.1), (4.6, .2, .2), 'madeira', bevel=.01, lod_max=1)
    if s.lod <= 1:                                         # cruz em X na folha
        viga(s, (1.3, y0 - .17, z0 + .1), (5.5, y0 - .17, z0 + 3.9), .12, .06, 'madeira')
        viga(s, (1.3, y0 - .17, z0 + 3.9), (5.5, y0 - .17, z0 + .1), .12, .06, 'madeira')
    # jirau de feno (y 2..7, toda a largura) a 3,2 m, com escada íngreme e guarda-corpo
    zj = z0 + 3.2
    tablado(s, x0 + TE, x1 - TE, 2.0, y1 - TE, zj, mat='madeira')
    for x in (-6.0, -2.0, 2.0, 6.0):
        s.box((x, 2.1, (z0 + zj) / 2), (.25, .25, zj - z0), 'madeira', col=True, bevel=.02)
    guarda(s, 'x', 2.03, -8.6, x1 - TE, zj)
    yt = lance_ingreme(s, -9.1, 2.0 - comp_ingreme(z0, zj, .26, .3), z0, zj, w=.9, sent=1, tread=.26, rise_max=.3)
    guarda(s, 'y', -8.62, 2.0 - comp_ingreme(z0, zj, .26, .3), 2.0, zj)
    for (x, y, r) in ((-4.0, 4.0, False), (-2.6, 4.0, False), (-4.0, 4.6, False), (0.0, 5.5, True), (3.0, 4.2, False), (4.2, 4.2, False), (6.5, 5.5, True)):
        fardo(s, x, y, zj, rot=r)
        fardo(s, x, y, zj + .5, rot=not r) if x < 0 else None
    s.loot_point((7.5, 5.5, zj + .1), 'incomum', 'jirau')
    # baias no lado direito (x 4..10, y −7..1): muretas de tábua de 1,3 m
    for y in (-4.4, -1.8):
        s.box((7.1, y, z0 + .65), (5.6, .1, 1.3), 'madeira', col=False, bevel=0, lod_max=1)
        if s.lod == 0:
            s.cols.append(((7.1, y, z0 + .675), (5.6, .12, 1.35), None))
    s.box((4.35, -3.1, z0 + .65), (.1, 4.2, 1.3), 'madeira', col=False, bevel=0, lod_max=1)
    if s.lod == 0:
        s.cols.append(((4.35, -4.0, z0 + .675), (.12, 2.0, 1.35), None))
    for y in (-5.7, -3.1, -.5):
        movel(s, (9.4, y, z0 + .3), (.6, 1.4, .6), 'madeira')                       # cochos
    s.loot_point((9.4, -.5, z0 + .62), 'comum', 'baia')
    # ferramentas, carroça e trator velho
    movel(s, (-9.4, 5.0, z0 + .9), (.5, 3.0, 1.8), 'madeira')
    s.loot_point((-9.3, 6.0, z0 + 1.0), 'comum', 'ferramentas')
    carcaca(s, -4.0, -3.0, z0, rot=True, mat='metal')
    s.box((-4.0, -3.0, z0 + 1.6), (1.2, 1.2, .1), 'metal', bevel=0, lod_max=1)
    degraus(s, 'x', fy1, 6.5, 1.2, 1, alto=z0, n=1)
    degraus(s, 'y', fx1, .2, 1.2, 1, alto=z0, n=1)
    s.barrado = (1.0, v.get('barra', 'madeira'))


# --------------------------------------------------------------------------
# F02 — Silos de grãos (3 × 15 m + cone), torre de escada até a passarela do topo,
# esteira e casinha da balança
# --------------------------------------------------------------------------
def F02(s, v):
    global GUARDA_PASSO
    GUARDA_PASSO = .45
    try:
        _F02(s, v)
    finally:
        GUARDA_PASSO = .12


def _F02(s, v):
    s.floor = .2
    R = 2.6
    zt = 15.0
    xs = (-5.6, 0.0, 5.6)
    s.box((0, 0, -.15), (17.4, 6.4, .7), {'*': 'concreto', '+z': 'concreto'}, col=True, bevel=.02)
    for x in xs:
        cilindro(s, x, 0, .2, zt, R, mat='metal', n=20)
        cone(s, x, 0, zt, R + .1, 1.0, mat='metal', n=20)
        for z in (3.0, 6.0, 9.0, 12.0):
            cilindro(s, x, 0, z - .06, z + .06, R + .04, mat='escuro', n=20, col=False, lod_max=1)
        s.box((x, -R - .1, 1.2), (1.0, .2, 1.6), 'escuro', bevel=.02, lod_max=1)          # portinhola de descarga
    # passarela no topo (y −.5..+.5), de silo a silo, até a torre de escada
    zp = zt + 1.3
    tx0, tx1, ty0, ty1 = 8.8, 11.4, -2.6, 3.4
    niv = [.2 + i * (zp - .2) / 6 for i in range(7)]
    yb, furos = torre_metalica(s, tx0, tx1, ty0, ty1, tx0 + .7, tx1 - .7, ty0 + 1.0, niv, w=1.0)
    tablado(s, -8.4, tx0, -.6, .6, zp, mat='metal', esp=.1)
    guarda(s, 'x', -.63, -8.4, tx0, zp)
    guarda(s, 'x', .63, -8.4, tx0, zp)
    guarda(s, 'y', -8.43, -.6, .6, zp)
    for k in range(1, 6):
        guarda_volta(s, tx0 - .03, tx1 + .03, ty0 - .03, ty1 + .03, niv[k])
    guarda_volta(s, tx0 - .03, tx1 + .03, ty0 - .03, ty1 + .03, zp, pular=('x0',))
    guarda(s, 'y', tx0 - .03, ty0, -.6, zp)                    # vão da passarela no lado x0
    guarda(s, 'y', tx0 - .03, .6, ty1, zp)
    s.loot_point((0.0, 0.0, zp + .05), 'raro', 'silo')
    # esteira inclinada do chão até o topo do silo da ponta
    if s.lod <= 1:
        viga(s, (-14.0, -.2, .8), (-6.0, -.2, zt + .6), .8, .25, 'metal')
        for (x, z) in ((-12.0, 3.5), (-10.0, 7.0), (-8.0, 10.5)):
            s.box((x, -.2, z / 2), (.2, .2, z), 'metal', bevel=0, lod_max=1)
    s.box((-14.6, -.2, .6), (1.6, 1.6, 1.2), 'metal', col=True, bevel=.03)              # moega
    # casinha da balança e caminhão
    bx0, bx1, by0, by1 = -4.0, 0.0, -9.0, -6.0
    piso_e_forro(s, bx0, bx1, by0, by1, FH, FH + 2.6, piso='concreto', forro=False)
    fachada(s, bx0, bx1, by0, by1, FH, FH + 2.6, {'y0': [janela(-2.0, 1.2, sill=1.0)], 'x1': [porta(-7.5, 1.0)]}, 'reboco')
    s.box((-2.0, -7.5, FH + 2.75), (4.6, 3.6, .2), {'*': 'concreto', '-z': 'reboco'}, bevel=.01)
    movel(s, (-3.3, -7.5, FH + .4), (.6, 1.6, .8), 'madeira')
    s.loot_point((-3.3, -7.5, FH + .82), 'comum', 'balanca')
    degraus(s, 'y', bx1 - TE / 2, -7.5, 1.0, 1)
    s.box((6.0, -8.5, .05), (10.0, 3.2, .1), 'metal', bevel=0, lod_max=1)              # plataforma da balança
    carcaca(s, 6.0, -8.5, .1, mat='metal')
    s.box((8.6, -8.5, 1.5), (2.4, 2.4, 2.0), 'metal', col=True, bevel=.05)              # cabine do caminhão
    s.barrado = (0.0, 'concreto')


# --------------------------------------------------------------------------
# F03 — Galpão metálico (30 × 20 m): portas de enrolar, mezanino com escritório
# --------------------------------------------------------------------------
def F03(s, v):
    z0 = .2
    s.floor = z0
    x0, x1, y0, y1 = -15.0, 15.0, -10.0, 10.0
    zw = z0 + 7.0
    s.box((0, 0, z0 / 2 - .25), (x1 - x0 + .1, y1 - y0 + .1, z0 + .5), {'*': 'concreto', '+z': 'concreto'}, col=True, bevel=.02)
    fy0, fy1, fx0, fx1 = y0 + .1, y1 - .1, x0 + .1, x1 - .1
    s.wall('x', fy0, x0, x1, z0, zw, .2, [{'c': -7.0, 'w': 5.0, 'sill': 0, 'top': 4.6}, {'c': 3.0, 'w': 5.0, 'sill': 0, 'top': 4.6}, porta(11.0, 1.0),
                                          janela(-12.0, 2.4, sill=4.8, top=6.0), janela(8.5, 2.4, sill=4.8, top=6.0)], ext=-1, mat_ext='metal', mat_int='metal', frames=False)
    s.wall('x', fy1, x0, x1, z0, zw, .2, [porta(-11.0, 1.0)] + [janela(c, 2.4, sill=4.8, top=6.0) for c in (-5.0, 3.0)], ext=1, mat_ext='metal', mat_int='metal', frames=False)
    for (fx, e) in ((fx0, -1), (fx1, 1)):
        s.wall('y', fx, y0 + .2, y1 - .2, z0, zw, .2, [janela(c, 2.4, sill=4.8, top=6.0) for c in (-5.0, 5.0)], ext=e, mat_ext='metal', mat_int='metal', frames=False)
    s.roof('duas_aguas', x0, x1, y0, y1, zw, pitch=12, overhang=.5, mat='metal', soffit='metal', ridge_axis='x')
    s.gable_wall('y', fx0, y0, y1, zw, 12, .2, 'metal')
    s.gable_wall('y', fx1, y0, y1, zw, 12, .2, 'metal')
    for c in (-7.0, 3.0):
        porta_enrolar(s, 'x', fy0, c, 5.0, z0, 4.6, -1, aberta=3.0)
    for x in (-7.5, 0.0, 7.5):
        for y in (y0 + .3, y1 - .3):
            s.box((x, y, (z0 + zw) / 2), (.3, .3, zw - z0), 'metal', bevel=0, lod_max=1)
    # mezanino (x 7..15, y 3..10) a 3,4 m com escritório e escada íngreme
    zm = z0 + 3.4
    mx0, mx1, my0, my1 = 7.0, x1 - .2, 3.0, y1 - .2
    tablado(s, mx0, mx1, my0, my1, zm, mat='metal', esp=.15)
    for (x, y) in ((mx0 + .15, my0 + .15), (11.0, my0 + .15)):
        s.box((x, y, (z0 + zm) / 2), (.22, .22, zm - z0), 'metal', col=True, bevel=0)
    ys = 3.0 - comp_ingreme(z0, zm, .26, .25)
    lance_ingreme(s, 5.6, ys, z0, zm, w=1.0, sent=1, tread=.26, rise_max=.25, mat='metal')
    s.box((6.05, 3.6, zm - .075), (1.9, 1.2, .15), 'metal', col=True, bevel=0)      # patamar de chegada
    guarda(s, 'y', 5.07, ys, 4.2, zm)
    guarda(s, 'x', 4.23, 5.1, 7.0, zm)
    guarda(s, 'x', my0 - .03, mx0, mx1, zm)
    # escritório no mezanino (paredes leves, janelas para o galpão)
    s.wall('x', my0 + 1.2, mx0, mx1, zm, zm + 2.6, TI, [porta(mx0 + .7, 1.0), janela(11.5, 2.0, sill=1.0)], interior=True)
    s.wall('y', mx0 + .06, my0 + 1.26, my1, zm, zm + 2.6, TI, [janela(7.5, 1.4, sill=1.0)], interior=True)
    movel(s, (12.0, 7.5, zm + .38), (1.6, .8, .76), 'madeira')
    movel(s, (mx1 - .4, 6.0, zm + .7), (.6, 1.0, 1.4), 'metal')
    s.loot_point((mx1 - .4, 6.0, zm + 1.42), 'incomum', 'escritorio')
    # estantes, paletes e caixas no térreo
    for y in (-6.0, -2.0, 2.0):
        prateleira_z(s, -10.0, y, z0, 8.0, eixo='x', alt=3.0, prof=1.0, mat='metal')
    s.loot_point((-10.0, -2.0, z0 + 1.6), 'comum', 'estante')
    for (x, y) in ((0.0, 5.0), (1.4, 5.0), (0.0, 6.4), (-3.0, 7.5)):
        s.box((x, y, z0 + .55), (1.2, 1.2, 1.1), 'madeira', col=True, bevel=.02, lod_max=1)
    carcaca(s, 2.0, -5.0, z0, mat='metal')
    s.loot_point((1.4, 5.0, z0 + 1.15), 'comum', 'galpao')
    s.barrado = (0.0, 'concreto')


# --------------------------------------------------------------------------
# F04 — Serraria (30 × 18 m): galpão aberto, serra de fita, ponte rolante, pátio de toras
# --------------------------------------------------------------------------
def F04(s, v):
    z0 = .2
    s.floor = z0
    x0, x1, y0, y1 = -15.0, 15.0, -6.0, 6.0               # galpão aberto (pátio de toras de y −6 a −12)
    zw = z0 + 6.0
    s.box((0, 0, z0 / 2 - .25), (x1 - x0 + .1, y1 - y0 + .1, z0 + .5), {'*': 'concreto', '+z': 'concreto'}, col=True, bevel=.02)
    for x in (-15.0, -9.0, -3.0, 3.0, 9.0, 15.0):
        for y in (y0, y1):
            pilar(s, x, y, z0, zw, lado=.4, mat='madeira')
    # meia parede de tábuas no fundo e nas laterais
    s.wall('x', y1 - .08, x0, x1, z0, z0 + 2.2, .15, [porta(-5.0, 1.0)], ext=1, mat_ext='madeira', mat_int='madeira', frames=False)
    for (fx, e) in ((x0 + .08, -1), (x1 - .08, 1)):
        s.wall('y', fx, y0 + .2, y1 - .2, z0, z0 + 1.2, .15, [], ext=e, mat_ext='madeira', mat_int='madeira', frames=False)
    s.roof('duas_aguas', x0, x1, y0, y1, zw, pitch=20, overhang=.8, mat='metal', soffit='madeira', ridge_axis='x')
    # ponte rolante: trilhos nos pilares e viga transversal com talha
    for y in (y0 + .4, y1 - .4):
        s.box((0, y, zw - .6), (x1 - x0, .3, .4), 'metal', bevel=0, lod_max=1)
    s.box((-4.0, 0, zw - .35), (.5, y1 - y0 - .6, .5), {'*': 'metal', '-z': 'escuro'}, bevel=0, lod_max=1)
    s.box((-4.0, 0, zw - 1.0), (.5, .6, .6), 'escuro', bevel=.05, lod_max=1)
    s.box((-4.0, 0, zw - 2.6), (.04, .04, 2.6), 'escuro', bevel=0, lod_max=1)
    # serra de fita (dois volantes, mesa e trilho do carro de toras)
    s.box((2.0, 0, z0 + .45), (14.0, 1.4, .1), 'metal', bevel=0, lod_max=1)
    for x in (-5.0, 9.0):
        s.box((x, 0, z0 + .2), (.2, 1.6, .4), 'metal', col=True, bevel=0)
    s.box((5.0, 2.0, z0 + .5), (1.6, 1.2, 1.0), 'metal', col=True, bevel=.02)
    s.box((5.0, 2.0, z0 + 2.4), (.6, .5, 2.8), 'metal', bevel=.02, lod_max=1)
    for z in (z0 + 1.2, z0 + 3.6):
        s.box((5.0, 2.0, z), (.25, 1.8, 1.8), 'metal', bevel=.5, lod_max=1)
    tora(s, 2.0, 0, z0 + .5, 6.0)
    # pilhas de tábuas
    for (x, y) in ((-11.0, 3.0), (-11.0, -1.0), (12.0, -2.0)):
        for k in range(4):
            s.box((x, y, z0 + .15 + k * .3), (5.0, 1.8, .28), 'madeira', bevel=.02, lod_max=1 if k else 2, col=(k == 0))
        if s.lod == 0:
            s.cols.append(((x, y, z0 + .6), (5.0, 1.8, 1.2), None))
    s.loot_point((-11.0, 3.0, z0 + 1.25), 'comum', 'serraria')
    # escritório (6 × 5) no canto
    ox0, ox1, oy0, oy1 = 9.0, 15.0, 6.3, 11.3
    piso_e_forro(s, ox0, ox1, oy0, oy1, FH, FH + 2.7, piso='madeira', forro=True)
    fachada(s, ox0, ox1, oy0, oy1, FH, FH + 2.7, {'x0': [porta(8.8, 1.0)], 'y1': [janela(12.0, 1.2, sill=1.0)], 'x1': [janela(8.8, 1.0, sill=1.0)]}, 'madeira_pintada')
    s.roof('duas_aguas', ox0, ox1, oy0, oy1, FH + 2.7, pitch=25, overhang=.4, mat='metal', ridge_axis='x')
    s.gable_wall('y', ox0 + TE / 2, oy0, oy1, FH + 2.7, 25, TE, 'madeira_pintada')
    s.gable_wall('y', ox1 - TE / 2, oy0, oy1, FH + 2.7, 25, TE, 'madeira_pintada')
    degraus(s, 'y', ox0 + TE / 2, 8.8, 1.0, -1)
    movel(s, (13.0, 8.0, FH + .38), (1.4, .7, .76), 'madeira')
    movel(s, (14.5, 10.3, FH + .7), (.6, .8, 1.4), 'metal')
    s.loot_point((14.5, 10.3, FH + 1.42), 'incomum', 'escritorio')
    # pátio de toras na frente
    for (x, n) in ((-9.0, 4), (0.0, 3), (9.0, 4)):
        for k in range(n):
            tora(s, x, -8.0 - k * .55, 0.0, 7.0, d=.5)
        for k in range(n - 1):
            tora(s, x, -8.27 - k * .55, .45, 7.0, d=.5)
        if s.lod == 0:
            s.cols.append(((x, -8.0 - (n - 1) * .275, .45), (7.0, n * .55, .95), None))
    s.barrado = (0.0, 'madeira')


# --------------------------------------------------------------------------
# F06 — Caixa-d'água elevada (≈ 22 m): pernas de concreto, escada em U de metal até a
# plataforma a 16 m, tanque em cima
# --------------------------------------------------------------------------
def F06(s, v):
    global GUARDA_PASSO
    GUARDA_PASSO = .45
    try:
        _F06(s, v)
    finally:
        GUARDA_PASSO = .12


def _F06(s, v):
    s.floor = .2
    L = 3.2
    zp = 16.0
    s.box((0, 0, -.1), (2 * L + 1.0, 2 * L + 1.0, .6), {'*': 'concreto', '+z': 'concreto'}, col=True, bevel=.02)
    for x in (-L, L):
        for y in (-L, L):
            s.box((x, y, zp / 2), (.6, .6, zp), 'concreto', col=True, bevel=.03)
    for z in (4.0, 8.0, 12.0):
        for (ax, fixed) in (('x', -L), ('x', L), ('y', -L), ('y', L)):
            c = (0, fixed, z) if ax == 'x' else (fixed, 0, z)
            s.box(c, (2 * L, .3, .4) if ax == 'x' else (.3, 2 * L, .4), 'concreto', bevel=.02, lod_max=1)
    niv = [.2 + i * (zp - .2) / 5 for i in range(6)]
    xa, xb = -.6, .6
    ya = -L + .3 + 1.05
    yb, furos = escada_u_ingreme(s, xa, xb, ya, niv, w=1.0, tread=.26, rise_max=.25, mat='metal', guarda_fora=True)
    for k in range(1, 5):
        tablado(s, -L + .3, L - .3, -L + .3, L - .3, niv[k], furo=furos[k], mat='metal', esp=.1)
        for (ax, fixed) in (('x', -L + .33), ('x', L - .33)):
            guarda(s, ax, fixed, -L + .3, L - .3, niv[k])
        for fixed in (-L + .33, L - .33):
            guarda(s, 'y', fixed, -L + .3, L - .3, niv[k])
    # plataforma de vigia (9 × 9) e tanque sobre pés curtos
    P = 4.5
    tablado(s, -P, P, -P, P, zp, furo=furos[5], mat='concreto', esp=.25)
    guarda_volta(s, -P + .03, P - .03, -P + .03, P - .03, zp)
    zt = zp + 2.4
    for (x, y) in ((-1.8, -1.8), (1.8, -1.8), (-1.8, 1.8), (1.8, 1.8)):
        if not (furos[5][0] - .2 < x < furos[5][1] + .2 and furos[5][2] < y < furos[5][3]):
            s.box((x, y, zp + 1.2), (.4, .4, 2.4), 'concreto', col=True, bevel=.02)
    s.box((0, 0, zt + .15), (6.4, 6.4, .3), 'concreto', bevel=.02)
    cilindro(s, 0, 0, zt + .3, zt + 4.3, 3.0, mat='concreto', n=20, col=False, tampa='concreto')
    cone(s, 0, 0, zt + 4.3, 3.2, .9, mat='concreto', n=20)
    s.box((0, -3.05, zt + 2.3), (2.4, .1, .6), 'madeira_pintada', bevel=0, lod_max=1)
    s.loot_point((P - .8, P - .8, zp + .05), 'raro', 'vigia')
    s.barrado = (0.0, 'concreto')


MODELOS.update({'F01': F01, 'F02': F02, 'F03': F03, 'F04': F04, 'F06': F06})
