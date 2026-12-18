# Lote L1: R03 a R07. Depende de kit.py e modelos_l0.py (executados antes, no mesmo namespace).

PISO2 = .20   # espessura da laje entre andares


def escada(s, x, y0, z0, z1, w=.9, mat='concreto'):
    """Escada reta subindo no sentido +Y a partir de y0. Devolve o y do topo."""
    n = max(1, round((z1 - z0) / .19))
    rise, tread = (z1 - z0) / n, .26
    for i in range(n):
        top = z0 + rise * (i + 1)
        yc = y0 + (i + .5) * tread
        s.box((x, yc, (z0 + top) / 2), (w, tread, top - z0), {'*': mat, '+z': 'madeira'}, col=True, bevel=0, interior=True, lod_max=0)
    return y0 + n * tread


def laje(s, x0, x1, y0, y1, ztop, furo=None, ext=.03, furos_x=None):
    """Laje entre andares (piso em cima, forro embaixo) com furo(s) para escada.
    furo=(hx0, hx1, hy0, hy1) ou furos_x=([(hx0, hx1), ...], hy0, hy1) para vários furos na mesma faixa de y."""
    z = ztop - PISO2 / 2
    pecas = [(x0 - ext, x1 + ext, y0 - ext, y1 + ext)]
    if furo:
        furos_x = ([(furo[0], furo[1])], furo[2], furo[3])
    if furos_x:
        xs, hy0, hy1 = furos_x
        pecas = [(x0 - ext, x1 + ext, y0 - ext, hy0), (x0 - ext, x1 + ext, hy1, y1 + ext)]
        cur = x0 - ext
        for hx0, hx1 in sorted(xs):
            pecas.append((cur, hx0, hy0, hy1))
            cur = hx1
        pecas.append((cur, x1 + ext, hy0, hy1))
    for a0, a1, b0, b1 in pecas:
        if a1 - a0 > .01 and b1 - b0 > .01:
            s.box(((a0 + a1) / 2, (b0 + b1) / 2, z), (a1 - a0, b1 - b0, PISO2), {'*': 'concreto', '+z': 'piso', '-z': 'reboco'}, col=True, bevel=0)


def forro(s, x0, x1, y0, y1, z):
    s.box(((x0 + x1) / 2, (y0 + y1) / 2, z + .06), (x1 - x0 - .02, y1 - y0 - .02, .12), {'*': 'interno', '-z': 'reboco'}, lod_max=1, bevel=0, interior=True)


GUARDA_PASSO = .12   # distância entre as barras do guarda-corpo (torres industriais usam mais)


def guarda(s, ax, fixed, a0, a1, z, h=1.0):
    """Guarda-corpo de metal (colisão de 1,35 m para não virar 'verga' de porta)."""
    L = a1 - a0
    c = (a0 + a1) / 2
    if ax == 'x':
        s.box((c, fixed, z + h - .03), (L, .05, .05), 'metal', lod_max=1, bevel=0)
        if s.lod == 0:
            s.cols.append(((c, fixed, z + .675), (L, .06, 1.35), None))
        n = max(2, int(L / GUARDA_PASSO))
        for k in range(n + 1):
            s.box((a0 + L * k / n, fixed, z + h / 2), (.025, .025, h), 'metal', lod_max=0, bevel=0)
    else:
        s.box((fixed, c, z + h - .03), (.05, L, .05), 'metal', lod_max=1, bevel=0)
        if s.lod == 0:
            s.cols.append(((fixed, c, z + .675), (.06, L, 1.35), None))
        n = max(2, int(L / GUARDA_PASSO))
        for k in range(n + 1):
            s.box((fixed, a0 + L * k / n, z + h / 2), (.025, .025, h), 'metal', lod_max=0, bevel=0)


def porta_enrolar(s, ax, fixed, c, w, z0, top, ext, aberta=2.05):
    """Porta de aço de enrolar meio aberta: caixa do rolo em cima e a lâmina até 'aberta' m."""
    for (zz0, zz1, mat) in ((z0 + aberta, z0 + top, 'metal'),):
        if ax == 'x':
            s.box((c, fixed + ext * .02, (zz0 + zz1) / 2), (w, .06, zz1 - zz0), mat, bevel=0)
            s.box((c, fixed + ext * .14, z0 + top + .15), (w + .2, .3, .3), 'metal', bevel=.01, lod_max=1)
        else:
            s.box((fixed + ext * .02, c, (zz0 + zz1) / 2), (.06, w, zz1 - zz0), mat, bevel=0)
            s.box((fixed + ext * .14, c, z0 + top + .15), (.3, w + .2, .3), 'metal', bevel=.01, lod_max=1)


# --------------------------------------------------------------------------
# R03 — Casa de madeira rural (7 × 9 m) com alpendre e telhado de zinco
# --------------------------------------------------------------------------
def R03(s, v):
    s.floor = FH
    z0, z1 = FH, FH + 2.6
    x0, x1, y0, y1 = -3.5, 3.5, -4.5, 4.5
    py0 = -6.5
    m = v.get('parede', 'madeira')
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='madeira')
    s.box((0, (py0 + y0) / 2, z0 / 2), (x1 - x0 + .1, y0 - py0, z0), {'*': 'madeira', '+z': 'madeira'}, col=True, bevel=.01)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, z1, TE, [porta(-1.0, .9), janela(1.6, 1.0)], ext=-1, mat_ext=m, mat_int=m, shutters=True)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [janela(-1.8, 1.0), janela(1.8, .6, sill=1.4, top=2.0)], ext=1, mat_ext=m, mat_int=m, shutters=True, broken=(0,))
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(-2.0, 1.0), janela(2.4, 1.0)], ext=-1, mat_ext=m, mat_int=m, shutters=True)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [janela(-2.4, 1.0)], ext=1, mat_ext=m, mat_int=m, shutters=True)
    s.wall('x', .5, x0 + TE, x1 - TE, z0, z1, TI, [porta(-1.6, .8), porta(1.6, .8)], interior=True, mat_int=m)
    s.wall('y', 0, .5 + TI / 2, y1 - TE, z0, z1, TI, [], interior=True, mat_int=m)
    # cunhais de madeira
    for x in (x0, x1):
        for y in (y0, y1):
            s.box((x, y, (z0 + z1) / 2), (.22, .22, z1 - z0), 'madeira_pintada', lod_max=1, bevel=.01)
    # alpendre: esteios e mureta de tábua
    for x in (-3.4, -.4, 3.4):
        s.box((x, py0 + .12, z0 + (z1 - z0) / 2), (.18, .18, z1 - z0), 'madeira_pintada', col=True, bevel=.01)
    s.box((1.5, py0 + .12, z0 + .45), (3.7, .08, .9), 'madeira', col=True, bevel=0)
    s.box((-1.9, py0 + .12, z0 + .9), (2.9, .1, .08), 'madeira', bevel=0, lod_max=1)
    pitch = 32
    s.roof('duas_aguas', x0, x1, py0, y1, z1, pitch=pitch, overhang=.45, ridge_axis='y', mat='metal')
    s.gable_wall('x', fy0, x0, x1, z1, pitch, TE, m)
    s.gable_wall('x', fy1, x0, x1, z1, pitch, TE, m)
    # chaminé de tijolo encostada na parede direita
    s.box((x1 + .35, 2.0, 2.9), (.6, .8, 5.8), 'tijolo', bevel=.01)
    s.box((-1.0, py0 - .25, .1), (1.4, .5, .2), 'madeira', col=True, bevel=.01)
    # móveis (scripts/moveis): cozinha com fogão a lenha, quarto, depósito e lenha no alpendre
    s.comodo('cozinha', -3.25, -4.25, 3.25, .44)
    s.comodo('quarto', -3.25, .56, -.06, 4.25)
    s.comodo('deposito', .06, .56, 3.25, 4.25)
    s.mov('K07', 2.92, -.6, -90, grupo='cozinha')
    s.mov('K08', 3.04, -3.6, -90, grupo='cozinha')
    mesa4(s, -.3, -2.2, 'cozinha', v=0)
    mesa4(s, -.6, -1.6, 'cozinha', v=1, giro=90)
    s.mov('D04', -.1, -2.1, 0, z=FH + .76, grupo='cozinha', v=0)
    s.mov('D04', -.6, -1.4, 0, z=FH + .76, grupo='cozinha', v=1)
    s.mov('S02', -2.8, -3.6, 90, grupo='cozinha', cor='verde')
    s.mov('Q11', -2.95, -1.0, 90, grupo='cozinha', v=1)
    s.mov('D03', 1.2, -3.0, 0, grupo='cozinha', estado='r')
    s.mov('Q01', -2.2, 3.2, 0, grupo='quarto', cor='vinho', v=0)
    s.mov('Q01', -2.2, 3.2, 0, grupo='quarto', cor='verde', v=1)
    s.mov('Q11', -2.2, 1.6, 180, grupo='quarto', v=0)
    s.mov('Q05', -.35, 2.8, -90, grupo='quarto')
    s.mov('Q08', -1.15, 4.03, 0, grupo='quarto')
    s.mov('D02', -1.8, 4.24, 0, grupo='quarto', cor='rosa')
    s.mov('D04', -1.15, 4.03, 0, z=FH + .58, grupo='quarto', v=1)
    s.mov('G02', 1.0, 4.02, 0, grupo='deposito')
    s.mov('G02', 2.4, 4.02, 0, grupo='deposito', v=0)
    s.mov('G03', 3.0, 1.4, -90, grupo='deposito')
    s.mov('A04', 2.97, 2.95, -90, grupo='deposito', v=1)
    s.mov('G04', .45, 1.0, 0, grupo='deposito')
    s.mov('A04', 2.5, -4.78, 180, grupo='alpendre')


# --------------------------------------------------------------------------
# R04 — Sobrado geminado (2 casas de 6 × 10 m, dois andares)
# --------------------------------------------------------------------------
def _unidade_r04(s, sx, mat, z0, z1, f2, z2):
    X = lambda x: sx * x
    R = lambda a, b: tuple(sorted((sx * a, sx * b)))
    fy0, fy1 = -5 + TE / 2, 5 - TE / 2
    # térreo
    a, b = R(-6, 0)
    s.wall('x', fy0, a, b, z0, z1, TE, [porta(X(-4.6), .9), janela(X(-2.2), 1.4)], ext=-1, mat_ext=mat, shutters=True)
    s.wall('x', fy1, a, b, z0, z1, TE, [janela(X(-4.4), 1.0, sill=1.1), porta(X(-1.6), .9)], ext=1, mat_ext=mat, shutters=True)
    s.wall('y', X(-6 + TE / 2), -5 + TE, 5 - TE, z0, z1, TE, [janela(-2.0, 1.0), janela(2.6, 1.0, sill=1.1)], ext=-sx, mat_ext=mat, shutters=True)
    a, b = R(-5.8, -.2)
    s.wall('x', .8, a, b, z0, z1, TI, [vao(X(-3.4))], interior=True)
    # escada junto da parede do meio
    xe = X(-.65)
    topo = escada(s, xe, -4.0, z0, f2)
    # andar de cima
    a, b = R(-6, 0)
    s.wall('x', fy0, a, b, f2, z2, TE, [janela(X(-4.4), 1.2), janela(X(-1.9), 1.2)], ext=-1, mat_ext=mat, shutters=True, broken=(1,) if sx > 0 else ())
    s.wall('x', fy1, a, b, f2, z2, TE, [janela(X(-4.4), 1.2), janela(X(-2.0), .6, sill=1.5, top=2.1)], ext=1, mat_ext=mat, shutters=True)
    s.wall('y', X(-6 + TE / 2), -5 + TE, 5 - TE, f2, z2, TE, [janela(-2.6, 1.0), janela(3.4, 1.0)], ext=-sx, mat_ext=mat, shutters=True)
    s.wall('y', X(-1.2), -4.8, 4.8, f2, z2, TI, [porta(.45, .8), porta(1.8, .7), porta(3.7, .8)], interior=True)
    a, b = R(-5.8, -1.26)
    s.wall('x', 1.0, a, b, f2, z2, TI, [], interior=True)
    s.wall('x', 2.6, a, b, f2, z2, TI, [], interior=True)
    a, b = R(-1.15, -.15)
    guarda(s, 'x', -4.0, a, b, f2)
    s.box((X(-3.5), 1.8, f2 + .005), (4.5, 1.5, .01), 'azulejo', lod_max=0, bevel=0, interior=True)
    # móveis (scripts/moveis): sala e cozinha embaixo, 2 quartos e banheiro em cima
    G = lambda g: g * sx
    u = 'a' if sx > 0 else 'b'
    for nome, (xa, xb), (ya, yb), zz in (('sala', (-5.8, -1.15), (-4.8, .74), FH), ('cozinha', (-5.8, -.1), (.86, 4.8), FH),
                                         ('quarto1', (-5.8, -1.26), (-4.8, .94), f2), ('banheiro', (-5.8, -1.26), (1.06, 2.54), f2),
                                         ('quarto2', (-5.8, -1.26), (2.66, 4.8), f2)):
        a, b = R(xa, xb)
        s.comodo(u + '_' + nome, a, ya, b, yb, zz)
    s.entrada(X(-.65), .7, f2)
    sala, coz, q1, ban, q2 = (u + '_' + n for n in ('sala', 'cozinha', 'quarto1', 'banheiro', 'quarto2'))
    s.mov('S01', X(-5.36), -2.0, G(90), grupo=sala, cor='verde' if sx > 0 else 'vinho')
    s.mov('S03', X(-1.33), -2.0, G(-90), grupo=sala)
    s.mov('S04', X(-4.2), -2.0, G(90), grupo=sala, v=0)
    s.mov('S07', X(-4.0), -2.0, G(90), grupo=sala, v=1, cor='azul')
    s.mov('S02', X(-5.3), -.2, G(90), grupo=sala, cor='mostarda', v=1)
    s.mov('D02', X(-2.2), -4.79, 180, grupo=sala, cor='creme')
    s.mov('D03', X(-3.6), -3.4, 0, grupo=sala, estado='r')
    s.mov('K05', X(-5.52), 3.4, G(90), grupo=coz)
    s.mov('K06', X(-5.63), 3.4, G(90), grupo=coz)
    s.mov('K04', X(-3.3), 4.47, 0, grupo=coz)
    s.mov('K03', X(-5.5), 1.6, G(90), grupo=coz)
    mesa4(s, X(-3.2), 2.6, coz)
    s.mov('D05', X(-3.0), 2.7, 0, z=FH + .76, grupo=coz, v=1)
    s.no_piso(f2)
    s.mov('Q01', X(-4.75), -1.0, G(90), grupo=q1, cor='vinho', v=0)
    s.mov('Q01', X(-4.75), -1.0, G(90), grupo=q1, cor='azul', v=1)
    s.mov('Q08', X(-5.57), .45, G(90), grupo=q1)
    s.mov('Q05', X(-3.2), -4.51, 180, grupo=q1)
    s.mov('Q07', X(-1.485), -2.0, G(-90), grupo=q1)
    s.mov('D03', X(-3.0), -2.6, 0, grupo=q1, estado='r')
    s.mov('W01', X(-5.47), 1.8, G(90), grupo=ban)
    s.mov('W03', X(-4.6), 2.09, 0, grupo=ban)
    s.mov('W02', X(-3.4), 2.29, 0, grupo=ban)
    s.mov('W04', X(-3.4), 2.47, 0, grupo=ban)
    s.mov('Q02', X(-3.2), 3.75, 0, grupo=q2, cor='azul', v=0)
    s.mov('Q02', X(-3.2), 3.75, 0, grupo=q2, cor='mostarda', v=1)
    s.mov('Q08', X(-2.25), 4.58, 0, grupo=q2)
    s.mov('Q07', X(-5.575), 3.2, G(90), grupo=q2, v=1)
    s.no_piso(None)


def R04(s, v):
    s.floor = FH
    z0, z1 = FH, FH + PD
    f2 = z1 + PISO2
    z2 = f2 + PD
    x0, x1, y0, y1 = -6.0, 6.0, -5.0, 5.0
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, forro=False)
    n = max(1, round((f2 - z0) / .19))
    topo = -4.0 + n * .26
    laje(s, x0, x1, y0, y1, f2, furos_x=([(-1.15, -.15), (.15, 1.15)], -4.0, topo))
    _unidade_r04(s, 1, v.get('parede_a', 'reboco'), z0, z1, f2, z2)
    _unidade_r04(s, -1, v.get('parede_b', 'tijolo'), z0, z1, f2, z2)
    # parede do meio (os dois andares)
    s.wall('y', 0, y0 + TE, y1 - TE, z0, z2, TE, [], interior=True)
    faixas(s, x0, x1, y0, y1, z0, z2)
    forro(s, x0, x1, y0, y1, z2)
    s.barrado = (1.1, v.get('barra', 'reboco_gasto'))
    pitch = 27
    s.roof('duas_aguas', x0, x1, y0, y1, z2, pitch=pitch, overhang=.5, ridge_axis='x')
    s.gable_wall('y', x0 + TE / 2, y0, y1, z2, pitch, TE, v.get('parede_a', 'reboco'))
    s.gable_wall('y', x1 - TE / 2, y0, y1, z2, pitch, TE, v.get('parede_b', 'tijolo'))
    for x in (-4.6, 4.6):
        s.box((x, y0 - .25, .1), (1.2, .5, .2), 'concreto', col=True, bevel=.01)
        # marquise sobre a porta
        s.box((x, y0 - .45, z0 + 2.45), (1.5, .9, .1), 'concreto', bevel=.01, lod_max=1)
    for x in (-1.6, 1.6):
        s.box((x, y1 + .25, .1), (1.1, .5, .2), 'concreto', col=True, bevel=.01)


# --------------------------------------------------------------------------
# R05 — Sobrado com garagem e sacada (10 × 12 m), telhado de 4 águas
# --------------------------------------------------------------------------
def R05(s, v):
    s.floor = FH
    z0, z1 = FH, FH + PD
    f2 = z1 + PISO2
    z2 = f2 + PD
    x0, x1, y0, y1 = -5.0, 5.0, -6.0, 6.0
    m = v.get('parede', 'reboco')
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, forro=False)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    # térreo
    s.wall('x', fy0, x0, x1, z0, z1, TE, [{'c': -2.9, 'w': 2.6, 'sill': 0, 'top': 2.4}, porta(.6, 1.0), janela(3.2, 1.4)], ext=-1, mat_ext=m, grille=True)
    porta_enrolar(s, 'x', fy0, -2.9, 2.6, z0, 2.4, -1)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [janela(-3.0, 1.2, sill=1.1), porta(-.8, .9), janela(2.0, 1.2)], ext=1, mat_ext=m, grille=True)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(-3.0, .8, sill=1.4), janela(3.0, 1.0)], ext=-1, mat_ext=m, grille=True)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [janela(-3.0, 1.4)], ext=1, mat_ext=m, grille=True)
    s.wall('y', -1.0, y0 + TE, .4, z0, z1, TI, [porta(-1.0, .9)], interior=True)
    s.wall('x', .4, x0 + TE, 3.75, z0, z1, TI, [porta(-2.9, .9), vao(1.2, 2.2)], interior=True)
    s.wall('y', 3.75, .4, 2.6, z0, z1, TI, [], interior=True)
    topo = escada(s, 4.3, .5, z0, f2)
    laje(s, x0, x1, y0, y1, f2, furo=(3.8, 4.85, .5, topo))
    guarda(s, 'x', .47, 3.8, 4.85, f2)
    # andar de cima
    s.wall('x', fy0, x0, x1, f2, z2, TE, [janela(-2.6, 1.4), porta(2.5, 1.0)], ext=-1, mat_ext=m, shutters=True)
    s.wall('x', fy1, x0, x1, f2, z2, TE, [janela(-3.3, .6, sill=1.5, top=2.1), janela(.2, 1.2), janela(3.0, 1.0)], ext=1, mat_ext=m, shutters=True)
    s.wall('y', fx0, y0 + TE, y1 - TE, f2, z2, TE, [janela(-3.0, 1.2), janela(3.0, 1.2)], ext=-1, mat_ext=m, shutters=True)
    s.wall('y', fx1, y0 + TE, y1 - TE, f2, z2, TE, [janela(-3.0, 1.2)], ext=1, mat_ext=m, shutters=True)
    s.wall('x', .4, x0 + TE, 3.75, f2, z2, TI, [porta(-2.5, .9), porta(2.0, .9)], interior=True)
    s.wall('y', 0, y0 + TE, .4, f2, z2, TI, [], interior=True)
    s.wall('y', 3.75, .4, topo, f2, z2, TI, [], interior=True)
    s.wall('x', 2.8, x0 + TE, -1.8, f2, z2, TI, [porta(-3.3, .8)], interior=True)
    s.wall('y', -1.8, 2.8, y1 - TE, f2, z2, TI, [], interior=True)
    # sacada
    s.box((2.5, y0 - .45, f2 - PISO2 / 2), (4.0, .9, PISO2), {'*': 'concreto', '+z': 'calcada'}, col=True, bevel=.01)
    guarda(s, 'x', y0 - .87, .55, 4.45, f2)
    guarda(s, 'y', .55, y0 - .85, y0, f2)
    guarda(s, 'y', 4.45, y0 - .85, y0, f2)
    faixas(s, x0, x1, y0, y1, z0, z2)
    forro(s, x0, x1, y0, y1, z2)
    s.barrado = (1.1, v.get('barra', 'concreto'))
    s.roof('quatro_aguas', x0, x1, y0, y1, z2, pitch=25, overhang=.6, ridge_axis='y')
    s.box((.6, y0 - .25, .1), (1.4, .5, .2), 'concreto', col=True, bevel=.01)
    s.box((-2.9, y0 - .9, .2), (2.8, 1.8, .4), {'*': 'concreto', '+z': 'calcada'}, col=True, bevel=.01)   # rampa da garagem
    s.box((-.8, y1 + .25, .1), (1.1, .5, .2), 'concreto', col=True, bevel=.01)
    s.box((-3.3, 4.3, f2 + .005), (2.9, 2.9, .01), 'azulejo', lod_max=0, bevel=0, interior=True)
    # móveis (scripts/moveis): garagem, sala, cozinha com lavanderia; em cima 2 quartos, banheiro e quarto dos fundos
    s.comodo('garagem', -4.8, -5.8, -1.06, .34)
    s.comodo('sala', -.94, -5.8, 4.8, .34)
    s.comodo('cozinha', -4.8, .46, 3.69, 5.8)
    s.comodo('quarto1', -4.8, -5.8, -.06, .34, f2)
    s.comodo('suite', .06, -5.8, 4.8, .34, f2)
    s.comodo('banheiro', -4.8, 2.86, -1.86, 5.8, f2)
    s.comodo('quarto2', -1.74, .46, 3.69, 5.8, f2)
    s.entrada(4.3, 5.2, f2)
    s.mov('G01', -4.45, -3.0, 90, grupo='garagem')
    s.mov('G02', -4.2, .11, 0, grupo='garagem')
    s.mov('G04', -4.45, -1.5, 0, grupo='garagem')
    s.mov('G06', -1.9, -4.9, 0, grupo='garagem')
    s.mov('G08', -2.0, -2.6, 90, grupo='garagem', v=1)
    s.mov('S01', 4.36, -2.4, -90, grupo='sala', cor='mostarda', v=0)
    s.mov('S01', 4.36, -2.4, -90, grupo='sala', cor='azul', v=1)
    s.mov('S03', -.715, -2.4, 90, grupo='sala')
    s.mov('S04', 3.4, -2.4, -90, grupo='sala', v=0)
    s.mov('S07', 2.4, -2.4, 90, grupo='sala', cor='vinho', v=1)
    s.mov('S02', 4.35, -5.0, -90, grupo='sala', cor='verde')
    s.mov('S05', -.42, -5.63, 180, grupo='sala')
    s.mov('S08', 4.5, -.05, 0, grupo='sala', v=0)
    s.mov('D02', 3.2, -5.79, 180, grupo='sala', cor='creme')
    s.mov('D03', 1.6, -3.6, 0, grupo='sala', estado='r')
    s.mov('K05', -4.18, 5.52, 0, grupo='cozinha')
    s.mov('K06', -4.18, 5.63, 0, grupo='cozinha')
    s.mov('K03', -2.95, 5.5, 0, grupo='cozinha')
    s.mov('K04', -4.47, 4.25, 90, grupo='cozinha')
    mesa4(s, -1.0, 3.0, 'cozinha')
    s.mov('W06', 3.2, 5.5, 0, grupo='cozinha')
    s.mov('W05', 2.3, 5.52, 0, grupo='cozinha', v=1)
    s.mov('D06', 3.4, 1.0, 0, grupo='cozinha', v=0)
    s.no_piso(f2)
    s.mov('Q01', -3.75, -1.8, 90, grupo='quarto1', cor='vinho', v=0)
    s.mov('Q03', -3.73, -1.6, 90, grupo='quarto1', v=1)
    s.mov('Q08', -4.6, -.55, 90, grupo='quarto1', v=0)
    s.mov('Q05', -.65, -5.51, 180, grupo='quarto1')
    s.mov('Q07', -4.575, -4.6, 90, grupo='quarto1')
    s.mov('D02', -2.6, -5.79, 180, grupo='quarto1', cor='azul')
    s.mov('D03', -2.4, -3.4, 0, grupo='quarto1', estado='r')
    s.mov('Q01', 1.11, -3.0, 90, grupo='suite', cor='azul', v=0)
    s.mov('Q01', 1.11, -3.0, 90, grupo='suite', cor='mostarda', v=1)
    s.mov('Q08', .29, -4.1, 90, grupo='suite')
    s.mov('Q06', 4.51, -1.0, -90, grupo='suite')
    s.mov('Q07', 4.0, -5.575, 180, grupo='suite')
    s.mov('S02', 4.3, -3.8, -90, grupo='suite', cor='rosa', v=1)
    s.mov('W03', -4.35, 5.35, 0, grupo='banheiro')
    s.mov('W01', -2.19, 5.2, -90, grupo='banheiro')
    s.mov('W02', -2.11, 3.9, -90, grupo='banheiro')
    s.mov('W04', -1.93, 3.9, -90, grupo='banheiro')
    s.mov('Q02', -1.2, 4.75, 0, grupo='quarto2', cor='verde')
    s.mov('Q05', 1.65, 5.51, 0, grupo='quarto2')
    s.mov('S05', -.6, .63, 180, grupo='quarto2', v=0)
    s.mov('Q11', 1.65, 4.9, 180, grupo='quarto2', v=1)
    s.no_piso(None)


# --------------------------------------------------------------------------
# R06 — Casa de esquina com venda no térreo (10 × 10 m), laje com platibanda
# --------------------------------------------------------------------------
def R06(s, v):
    s.floor = FH
    z0, z1 = FH, FH + PD
    f2 = z1 + PISO2
    z2 = f2 + PD
    x0, x1, y0, y1 = -5.0, 5.0, -5.0, 5.0
    m = v.get('parede', 'reboco')
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, forro=False, piso='azulejo')
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, z1, TE, [{'c': -2.0, 'w': 2.4, 'sill': 0, 'top': 2.4}, janela(2.4, 2.0, sill=.9, top=2.3)], ext=-1, mat_ext=m, grille=True)
    porta_enrolar(s, 'x', fy0, -2.0, 2.4, z0, 2.4, -1)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [{'c': -2.0, 'w': 2.2, 'sill': 0, 'top': 2.4}, janela(2.6, 1.0, sill=1.2)], ext=-1, mat_ext=m, grille=True)
    porta_enrolar(s, 'y', fx0, -2.0, 2.2, z0, 2.4, -1, aberta=2.1)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [porta(-1.0, .9), janela(2.0, .8, sill=1.4)], ext=1, mat_ext=m, grille=True)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [janela(-2.0, 1.2)], ext=1, mat_ext=m, grille=True)
    s.wall('x', 1.2, x0 + TE, 3.75, z0, z1, TI, [porta(-2.0, .9)], interior=True)
    topo = escada(s, 4.3, 0.0, z0, f2)
    laje(s, x0, x1, y0, y1, f2, furo=(3.8, 4.85, 0.0, topo))
    guarda(s, 'x', -.03, 3.8, 4.85, f2)
    # andar de cima (moradia)
    s.wall('x', fy0, x0, x1, f2, z2, TE, [janela(-2.6, 1.2), janela(1.6, 1.2)], ext=-1, mat_ext=m, shutters=True)
    s.wall('x', fy1, x0, x1, f2, z2, TE, [janela(-2.6, 1.2), janela(1.6, .6, sill=1.5, top=2.1)], ext=1, mat_ext=m, shutters=True, broken=(0,))
    s.wall('y', fx0, y0 + TE, y1 - TE, f2, z2, TE, [janela(-2.4, 1.2), janela(2.6, 1.2)], ext=-1, mat_ext=m, shutters=True)
    s.wall('y', fx1, y0 + TE, y1 - TE, f2, z2, TE, [janela(-2.4, 1.2)], ext=1, mat_ext=m, shutters=True)
    # a parede da escada para antes do topo: o patamar de cima precisa de passagem (> 0,9 m) para o banheiro
    s.wall('y', 3.75, y0 + TE, topo - .5, f2, z2, TI, [porta(-2.4, .9)], interior=True)
    s.wall('x', .6, x0 + TE, 3.75, f2, z2, TI, [porta(-2.6, .9), porta(1.6, .8)], interior=True)
    s.wall('y', -.6, .6, y1 - TE, f2, z2, TI, [], interior=True)
    faixas(s, x0, x1, y0, y1, z0, z2)
    # laje de cobertura, platibanda e caixa-d'água
    s.box((0, 0, z2 + .1), (x1 - x0 + .06, y1 - y0 + .06, .2), {'*': 'concreto', '-z': 'reboco'}, bevel=0)
    for (c, sz) in (((0, y0, z2 + .6), (10.06, .2, .8)), ((0, y1, z2 + .6), (10.06, .2, .8)),
                    ((x0, 0, z2 + .6), (.2, 10.06, .8)), ((x1, 0, z2 + .6), (.2, 10.06, .8))):
        s.box(c, sz, {'*': m, '+z': 'concreto'}, bevel=.01)
    s.box((2.0, 2.0, z2 + .85), (1.6, 1.6, 1.3), 'concreto', bevel=.02)
    s.box((2.0, 2.0, z2 + 1.55), (1.7, 1.7, .1), 'metal', bevel=0, lod_max=1)
    # letreiro (sem marca) e toldo
    s.box((0, y0 - .12, z1 - .25), (6.0, .06, .5), 'madeira_pintada', bevel=0, lod_max=1)
    s.box((2.4, y0 - .55, z0 + 2.55), (2.4, 1.0, .06), 'metal', bevel=0, lod_max=1)
    s.box((-1.0, y1 + .25, .1), (1.1, .5, .2), 'concreto', col=True, bevel=.01)
    s.box((-2.0, y0 - .3, .1), (2.6, .6, .2), 'concreto', col=True, bevel=.01)
    s.box((x0 - .3, -2.0, .1), (.6, 2.4, .2), 'concreto', col=True, bevel=.01)
    s.barrado = (1.0, v.get('barra', 'azulejo'))
    # loja
    movel(s, (-1.5, -1.8, FH + .5), (3.0, .6, 1.0), 'madeira', top='concreto')        # balcão
    s.box((1.6, 2.8, f2 + .005), (4.2, 4.2, .01), 'azulejo', lod_max=0, bevel=0, interior=True)
    s.loot_point((-1.5, -1.8, FH + 1.02), 'comum', 'loja')
    # móveis (scripts/moveis): prateleiras da venda, depósito e moradia em cima
    s.comodo('loja', -4.8, -4.8, 4.8, 1.14)
    s.comodo('deposito', -4.8, 1.26, 3.69, 4.8)
    s.comodo('sala', -4.8, -4.8, 3.69, .54, f2)
    s.comodo('quarto', -4.8, .66, -.66, 4.8, f2)
    s.comodo('banheiro', -.54, .66, 3.69, 4.8, f2)
    s.entrada(4.3, 4.35, f2)
    s.mov('G02', 4.575, -3.6, -90, grupo='loja')
    s.mov('G02', -4.575, -4.0, 90, grupo='loja')
    s.mov('G02', -4.575, .2, 90, grupo='loja')
    s.mov('G03', 2.6, .75, 0, grupo='loja', v=1)
    s.mov('G02', -4.2, 4.575, 0, grupo='deposito')
    s.mov('G02', -3.0, 4.575, 0, grupo='deposito', v=0)
    s.mov('G05', 2.6, 3.9, 0, grupo='deposito')
    s.mov('G03', -4.3, 2.2, 90, grupo='deposito')
    s.mov('G04', 1.0, 1.8, 0, grupo='deposito')
    s.mov('G04', .3, 1.8, 0, grupo='deposito', v=1)
    s.no_piso(f2)
    s.mov('K05', 2.9, -4.52, 180, grupo='sala')
    s.mov('K04', 3.36, -.9, -90, grupo='sala')
    s.mov('K03', 3.39, -3.5, -90, grupo='sala')
    mesa4(s, -.5, -2.6, 'sala', mesa='K09', cad=0, v=0)
    mesa4(s, -.5, -2.6, 'sala', v=1)
    s.mov('S01', -4.36, -1.0, 90, grupo='sala', cor='vinho')
    s.mov('S03', -1.5, .315, 180, grupo='sala')
    s.mov('D02', -2.6, -4.79, 180, grupo='sala', cor='creme')
    s.mov('D03', -2.4, -1.4, 0, grupo='sala', estado='r')
    s.mov('Q01', -3.75, 3.6, 90, grupo='quarto', cor='azul')
    s.mov('Q05', -.95, 3.8, -90, grupo='quarto')
    s.mov('Q08', -4.58, 2.5, 90, grupo='quarto')
    s.mov('D06', -1.0, 1.0, 0, grupo='quarto', v=1)
    s.mov('W03', -.09, 4.35, 0, grupo='banheiro')
    s.mov('W01', 1.2, 4.47, 0, grupo='banheiro')
    s.mov('W02', 2.3, 4.55, 0, grupo='banheiro')
    s.mov('W04', 2.3, 4.73, 0, grupo='banheiro')
    s.mov('W06', -.2, 1.0, 90, grupo='banheiro')
    s.no_piso(None)


# --------------------------------------------------------------------------
# R07 — Fileira de 4 casas de vila (24 × 9 m)
# --------------------------------------------------------------------------
def R07(s, v):
    s.floor = FH
    z0, z1 = FH, FH + 2.7
    x0, x1, y0, y1 = -12.0, 12.0, -4.5, 4.5
    mats = v.get('paredes', ['reboco', 'tijolo', 'reboco', 'reboco'])
    piso_e_forro(s, x0, x1, y0, y1, z0, z1)
    fy0, fy1 = y0 + TE / 2, y1 - TE / 2
    for i in range(4):
        a = x0 + 6 * i
        b = a + 6
        mm = mats[i % len(mats)]
        s.wall('x', fy0, a, b, z0, z1, TE, [porta(a + 1.4, .9), janela(a + 4.0, 1.4)], ext=-1, mat_ext=mm, shutters=i % 2 == 0, grille=i % 2 == 1, broken=(1,) if i == 2 else ())
        s.wall('x', fy1, a, b, z0, z1, TE, [janela(a + 1.5, 1.0, sill=1.1), porta(a + 4.3, .8)], ext=1, mat_ext=mm, shutters=i % 2 == 0)
        s.wall('x', .5, a + TE / 2 + .06, b - TE / 2 - .06, z0, z1, TI, [porta(a + 3.0, .9)], interior=True)
        s.box((a + 1.4, y0 - .25, .1), (1.2, .5, .2), 'concreto', col=True, bevel=.01)
        s.box((a + 4.3, y1 + .25, .1), (1.0, .5, .2), 'concreto', col=True, bevel=.01)
        s.box((a + 1.4, y0 - .4, z0 + 2.35), (1.4, .8, .08), 'metal', bevel=0, lod_max=1)   # marquise
        if 0 < i:
            s.wall('y', a, y0 + TE, y1 - TE, z0, z1, TE, [], interior=True)
        # móveis (scripts/moveis): quitinete — quarto na frente, cozinha atrás
        q, k = f'u{i}_quarto', f'u{i}_cozinha'
        b = a + (.1 if i == 0 else 0)          # as paredes das pontas são mais grossas
        e = 5.8 if i in (0, 3) else 5.9         # face de dentro da parede da direita (b + e)
        s.comodo(q, b + .1, -4.3, b + e, .44)
        s.comodo(k, b + .1, .56, b + e, 4.3)
        s.mov('Q02', b + 1.15, -1.2, 90, grupo=q, cor=['azul', 'vinho', 'verde', 'mostarda'][i])
        s.mov('Q05', b + e - .29, -1.2, -90, grupo=q)
        s.mov('S02', b + e - .45, -3.6, -90, grupo=q, cor='verde', v=1)
        s.mov('Q11', b + e - .3, -3.6, -90, grupo=q, v=0)
        s.mov('D02', b + 4.0, -4.29, 180, grupo=q, cor=['creme', 'rosa', 'azul_claro', 'creme'][i])
        s.mov('D03', b + 3.0, -2.6, 0, grupo=q, estado='r')
        s.mov('K04', b + .43, 1.3, 90, grupo=k)
        s.mov('K03', b + .4, 2.4, 90, grupo=k)
        s.mov('K05', b + 2.7, 4.02, 0, grupo=k)
        s.mov('K06', b + 2.7, 4.13, 0, grupo=k, v=1)
        s.mov('K09', b + 3.0, 2.2, 0, grupo=k)
        s.mov('W05', b + e - .4, 4.02, 0, grupo=k)
        if i % 2 == 0:
            s.box((a + 3.0, 2.0, z1 + 2.0), (.5, .5, 2.6), 'tijolo', bevel=.01)
    s.wall('y', x0 + TE / 2, y0 + TE, y1 - TE, z0, z1, TE, [janela(-2.0, 1.0)], ext=-1, mat_ext=mats[0], shutters=True)
    s.wall('y', x1 - TE / 2, y0 + TE, y1 - TE, z0, z1, TE, [janela(2.0, 1.0)], ext=1, mat_ext=mats[3 % len(mats)], shutters=True)
    faixas(s, x0, x1, y0, y1, z0, z1)
    s.barrado = (1.0, v.get('barra', 'reboco_gasto'))
    pitch = 26
    s.roof('duas_aguas', x0, x1, y0, y1, z1, pitch=pitch, overhang=.5, ridge_axis='x')
    s.gable_wall('y', x0 + TE / 2, y0, y1, z1, pitch, TE, mats[0])
    s.gable_wall('y', x1 - TE / 2, y0, y1, z1, pitch, TE, mats[3 % len(mats)])


MODELOS.update({'R03': R03, 'R04': R04, 'R05': R05, 'R06': R06, 'R07': R07})
