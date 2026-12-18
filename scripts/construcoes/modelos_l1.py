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
    # móveis
    movel(s, (2.9, -3.0, FH + .45), (.6, 2.2, .9), 'madeira', top='concreto')
    movel(s, (-1.8, -2.4, FH + .38), (1.2, .8, .76), 'madeira')
    movel(s, (-2.9, -3.9, FH + .9), (.6, .9, 1.8), 'madeira')
    cama(s, -2.5, 3.1)
    movel(s, (2.2, 4.0, FH + .5), (2.0, .5, 1.0), 'madeira')            # prateleiras do depósito
    movel(s, (3.0, 1.2, FH + .4), (.7, .7, .8), 'madeira')               # caixotes
    s.loot_point((2.9, -3.0, FH + .92), 'comum', 'cozinha')
    s.loot_point((2.2, 4.0, FH + 1.02), 'incomum', 'deposito')
    s.loot_point((3.0, 1.2, FH + .82), 'comum', 'deposito')
    s.loot_point((-2.9, -3.9, FH + .5), 'comum', 'sala')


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
    # móveis
    movel(s, (X(-5.45), 3.0, FH + .45), (.6, 2.4, .9), 'madeira', top='concreto')
    movel(s, (X(-3.6), 2.6, FH + .38), (1.2, .8, .76), 'madeira')
    movel(s, (X(-4.2), -4.4, FH + .4), (1.8, .8, .8), 'reboco_gasto')
    cama(s, X(-3.5), -3.6, rot=True)
    movel(s, (X(-5.45), -1.0, f2 + .95), (.55, 1.0, 1.9), 'madeira', col=True)
    cama(s, X(-3.0), 4.2, rot=True)
    movel(s, (X(-2.0), 1.8, f2 + .4), (.5, .4, .8), 'azulejo', col=False)
    s.box((X(-3.5), 1.8, f2 + .005), (4.5, 1.5, .01), 'azulejo', lod_max=0, bevel=0, interior=True)
    s.loot_point((X(-5.45), 3.0, FH + .92), 'comum', 'cozinha')
    s.loot_point((X(-5.45), -1.0, f2 + .5), 'comum', 'quarto')
    s.loot_point((X(-2.0), 1.8, f2 + .82), 'incomum', 'banheiro')
    s.loot_point((X(-3.0), 3.4, f2 + .3), 'comum', 'quarto')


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
    # móveis
    movel(s, (-4.4, -3.0, FH + .5), (.6, 3.0, 1.0), 'metal')                                # bancada da garagem
    movel(s, (3.0, -3.6, FH + .4), (2.0, .8, .8), 'reboco_gasto')
    movel(s, (-3.6, 5.45, FH + .45), (2.4, .6, .9), 'madeira', top='concreto')
    movel(s, (-1.5, 2.8, FH + .38), (1.4, .9, .76), 'madeira')
    cama(s, -3.0, -3.5, rot=True)
    cama(s, 2.4, -3.0, rot=True)
    movel(s, (-4.45, -1.2, f2 + .95), (.55, 1.2, 1.9), 'madeira')
    movel(s, (-3.3, 5.45, f2 + .4), (.5, .4, .8), 'azulejo', col=False)
    s.box((-3.3, 4.3, f2 + .005), (2.9, 2.9, .01), 'azulejo', lod_max=0, bevel=0, interior=True)
    movel(s, (1.2, 5.45, f2 + .5), (2.0, .45, 1.0), 'madeira')
    s.loot_point((-4.4, -3.0, FH + 1.02), 'incomum', 'garagem')
    s.loot_point((-3.6, 5.45, FH + .92), 'comum', 'cozinha')
    s.loot_point((-4.45, -1.2, f2 + .5), 'comum', 'quarto')
    s.loot_point((-3.3, 5.35, f2 + .82), 'incomum', 'banheiro')
    s.loot_point((1.2, 5.45, f2 + 1.02), 'comum', 'quarto')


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
    s.wall('y', 3.75, y0 + TE, topo, f2, z2, TI, [porta(-2.4, .9)], interior=True)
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
    for (x, y) in ((4.5, -3.6), (-4.5, -4.0)):
        movel(s, (x, y, FH + .9), (.45, 1.2, 1.8), 'metal')
    movel(s, (-4.5, .2, FH + .9), (.45, 1.6, 1.8), 'metal')
    movel(s, (-3.0, 3.0, FH + .6), (2.0, 1.2, 1.2), 'madeira')                        # caixas no depósito
    # moradia
    cama(s, -3.2, 3.2, rot=True)
    movel(s, (-1.5, -3.0, f2 + .38), (1.4, .9, .76), 'madeira')
    movel(s, (-4.45, -3.6, f2 + .4), (.8, 1.8, .8), 'reboco_gasto')
    movel(s, (1.6, 4.45, f2 + .4), (.5, .4, .8), 'azulejo', col=False)
    s.box((1.6, 2.8, f2 + .005), (4.2, 4.2, .01), 'azulejo', lod_max=0, bevel=0, interior=True)
    s.loot_point((-1.5, -1.8, FH + 1.02), 'comum', 'loja')
    s.loot_point((4.5, -3.6, FH + 1.0), 'comum', 'loja')
    s.loot_point((-4.5, -4.0, FH + 1.0), 'incomum', 'loja')
    s.loot_point((-3.0, 3.0, FH + 1.22), 'comum', 'deposito')
    s.loot_point((1.6, 4.35, f2 + .82), 'incomum', 'banheiro')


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
        # móveis
        movel(s, (a + 5.45, 2.8, FH + .45), (.6, 2.2, .9), 'madeira', top='concreto')
        cama(s, a + 1.2, 2.6)
        movel(s, (a + 3.0, -2.4, FH + .38), (1.2, .8, .76), 'madeira')
        movel(s, (a + .6, -1.4, FH + .9), (.6, 1.0, 1.8), 'madeira')
        s.loot_point((a + 5.45, 2.8, FH + .92), 'comum', 'cozinha')
        s.loot_point((a + .6, -1.4, FH + .5), 'comum', 'quarto')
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
