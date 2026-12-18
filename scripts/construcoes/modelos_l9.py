# Lote L9: I06 (hospital regional), F05 (fábrica com chaminé) e F07 (estação de trem).
# Depende de kit.py e modelos_l0..l8 (mesmo namespace).
import math


def _nucleo_escada(s, lado, x0, x1, y0, ya_off, niv):
    """Núcleo de escada em U numa ponta do bloco (lado −1 = ponta x0, +1 = ponta x1).
    Devolve (xa, xb, ya, yb, xh, furos)."""
    if lado < 0:
        xa = x0 + TE + .6
        xb = xa + 1.25
        xh = xb + .6 + 1.1
    else:
        xa = x1 - TE - .6
        xb = xa - 1.25
        xh = xb - .6 - 1.1
    ya = y0 + TE + ya_off
    yb, furos = caixa_escada(s, xa, xb, ya, niv)
    return xa, xb, ya, yb, xh, furos


# --------------------------------------------------------------------------
# I06 — Hospital regional: bloco de 60 × 16 m com 4 andares (enfermarias), ala do
# pronto-socorro (24 × 16) na frente com marquise de ambulância, heliponto na laje
# e casa do gerador
# --------------------------------------------------------------------------
def I06(s, v):
    s.floor = FH
    m = v.get('parede', 'reboco')
    N = 4
    niv = niveis(N)
    x0, x1, y0, y1 = -30.0, 30.0, 4.0, 20.0
    cy0, cy1 = 10.8, 13.2                                   # corredor
    piso_e_forro(s, x0, x1, y0, y1, niv[0], niv[0] + PD, forro=False)
    nuc = [_nucleo_escada(s, l, x0, x1, y0, 1.2, niv) for l in (-1, 1)]
    furos_por_nivel = {k: [n[5][k] for n in nuc] for k in range(1, N + 1)}
    for k in range(1, N + 1):
        fs = furos_por_nivel[k]
        laje(s, x0, x1, y0, y1, niv[k], furos_x=([(f[0], f[1]) for f in fs], fs[0][2], fs[0][3]))
    xhw, xhe = nuc[0][4], nuc[1][4]
    yb = nuc[0][3]
    salas = [xhw + i * (xhe - xhw) / 8 for i in range(9)]  # divisórias das enfermarias
    jan = [x0 + 5.0 + i * 3.5 for i in range(15)]
    for k in range(N):
        z0, z1 = niv[k], niv[k] + PD
        y0ops = [janela(x, 1.4, sill=1.0) for x in jan if not (k == 0 and abs(x) < 12.5)]
        if k == 0:
            y0ops += [vao(0.0, 3.0)]
        y1ops = [janela(x, 1.4, sill=1.0) for x in jan if not (k == 0 and abs(x) < 1.6)] + ([porta(0.0, 1.6)] if k == 0 else [])
        endops = [porta(12.0, 1.4)] if k == 0 else [janela(16.5, 1.2, sill=1.0)]
        fachada(s, x0, x1, y0, y1, z0, z1, {'y0': y0ops, 'y1': y1ops, 'x0': list(endops), 'x1': list(endops)}, m,
                shutters=False, broken=((3,) if k == 3 else ()))
        faixas(s, x0, x1, y0, y1, z0, z1 + (PISO2 if k < N - 1 else 0))
        # paredes dos núcleos de escada (porta para o corredor)
        for xh in (xhw, xhe):
            s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [porta(12.0, 1.4), porta(yb + .75, 1.0)] if k else [porta(12.0, 1.4)], interior=True)
        # corredor: paredes com uma porta por enfermaria (no térreo, saguão aberto no meio)
        for (fy, lado) in ((cy0, -1), (cy1, 1)):
            ops = []
            for i in range(8):
                a, b = salas[i], salas[i + 1]
                if k == 0 and lado < 0 and -13.5 < (a + b) / 2 < 13.5:
                    continue
                ops.append(porta(a + 1.4, 1.2))
            if k == 0 and lado < 0:
                ops.append(vao(0.0, 4.0))
            s.wall('x', fy, xhw + TI / 2, xhe - TI / 2, z0, z1, TI, ops, interior=True)
        for i in range(1, 8):
            x = salas[i]
            for (ya_, yb_) in ((y0 + TE, cy0 - TI / 2), (cy1 + TI / 2, y1 - TE)):
                if k == 0 and ya_ < cy0 and -13.5 < x < 13.5:
                    continue
                s.wall('y', x, ya_, yb_, z0, z1, TI, [], interior=True)
        # leitos e armários (variação por andar), loot espalhado
        if s.lod == 0:
            for i in range(8):
                a, b = salas[i], salas[i + 1]
                for (yy, lado) in ((y0 + TE + 1.2, -1), (y1 - TE - 1.2, 1)):
                    if k == 0 and lado < 0 and -13.5 < (a + b) / 2 < 13.5:
                        continue
                    if (i + k) % 3 != 2:
                        for dx in (1.6, 4.2):
                            movel(s, (a + dx, yy, z0 + .3), (1.0, 2.0, .6), 'metal', top='reboco_gasto')
        for (i, lado, tier) in ((1, 1, 'comum'), (6, -1, 'incomum'), (3, 1, 'comum' if k < 2 else 'incomum')):
            a, b = salas[i], salas[i + 1]
            yy = y1 - TE - .45 if lado > 0 else y0 + TE + .45
            movel(s, (b - .6, yy, z0 + .9), (.9, .5, 1.8), 'metal')
            s.loot_point((b - .6, yy, z0 + 1.82), tier, 'hospital')
        entulho_leve(s, -4.0 + 3 * k, 12.0, z0 + .02, seed=40 + k)
    # farmácia interna (térreo, sala norte do meio) e centro cirúrgico (2º andar)
    for x in (-2.0, 0.0, 2.0):
        prateleira_z(s, x, y1 - TE - .4, niv[0], 1.6, eixo='x', alt=2.0, prof=.45, mat='metal')
    s.loot_point((0.0, y1 - TE - .4, niv[0] + 1.2), 'raro', 'farmacia')
    movel(s, (salas[4] - 3.2, 16.5, niv[2] + .45), (1.0, 2.2, .9), 'metal', top='azulejo')
    s.loot_point((salas[4] - 3.2, 16.5, niv[2] + .92), 'raro', 'cirurgia')
    # laje de cobertura: parapeito, casinhas das escadas e heliponto
    zt = niv[N]
    parapeito(s, x0, x1, y0, y1, zt, 1.0, m)
    for (xa, xb, ya, yb_, xh, f) in nuc:
        if xa < 0:
            casinha_escada(s, x0, xh + .1, ya - 1.3, yb_ + 1.4, zt, 'x1', yb_ + .7)
        else:
            casinha_escada(s, xh - .1, x1, ya - 1.3, yb_ + 1.4, zt, 'x0', yb_ + .7)
    hx, hy = 8.0, 12.0
    s.box((hx, hy, zt + .03), (13.0, 13.0, .06), 'concreto', bevel=0, lod_max=1)
    for (x, y, w, d) in ((-2.0, 0, .7, 6.0), (2.0, 0, .7, 6.0), (0, 0, 3.3, .7)):
        faixa_pintada(s, hx + x, hy + y, w, d, z=zt + .08)
    for (x, y, w, d) in ((0, -6.0, 12.0, .3), (0, 6.0, 12.0, .3), (-6.0, 0, .3, 12.0), (6.0, 0, .3, 12.0)):
        faixa_pintada(s, hx + x, hy + y, w, d, z=zt + .08)
    s.loot_point((-12.0, 16.0, zt + .1), 'raro', 'telhado')
    for (x, y) in ((-16.0, 8.0), (-20.0, 8.0)):
        s.box((x, y, zt + .9), (2.0, 1.4, 1.8), 'metal', col=True, bevel=.03)          # condensadoras
    # pronto-socorro (térreo, x −12..12, y −12..4) com laje plana
    ex0, ex1, ey0, ey1 = -12.0, 12.0, -12.0, y0
    piso_e_forro(s, ex0, ex1, ey0, ey1, FH, FH + PD, forro=False)
    z0, z1 = FH, FH + PD
    s.wall('x', ey0 + TE / 2, ex0, ex1, z0, z1, TE, [vao(0.0, 2.6), janela(-7.0, 1.6, sill=1.0), janela(7.0, 1.6, sill=1.0)], ext=-1, mat_ext=m)
    s.wall('y', ex0 + TE / 2, ey0 + TE, ey1, z0, z1, TE, [janela(-8.0, 1.4, sill=1.0), janela(-3.0, 1.4, sill=1.0)], ext=-1, mat_ext=m)
    s.wall('y', ex1 - TE / 2, ey0 + TE, ey1, z0, z1, TE, [porta(-4.0, 1.2), janela(-9.0, 1.4, sill=1.0)], ext=1, mat_ext=m)
    s.box((0, (ey0 + ey1) / 2, z1 + PISO2 / 2), (ex1 - ex0 + .1, ey1 - ey0 + .1, PISO2), {'*': 'concreto', '-z': 'reboco'}, col=True, bevel=0)
    platibanda(s, ex0, ex1, ey0, ey1 + .1, z1 + PISO2, .6, m)
    letreiro(s, 0.0, ey0 - .12, z1 + .6, 8.0)
    # triagem: boxes de cortina e macas, balcão da recepção
    movel(s, (-6.0, -6.0, z0 + .55), (4.0, .8, 1.1), 'madeira', top='concreto')
    s.loot_point((-6.0, -6.0, z0 + 1.12), 'comum', 'recepcao')
    for x in (3.0, 6.0, 9.0):
        s.box((x - 1.4, -1.0, z0 + 1.1), (.04, 3.0, 2.0), 'reboco_gasto', bevel=0, lod_max=0)   # cortina
        movel(s, (x, -1.0, z0 + .4), (.9, 2.0, .8), 'metal', top='reboco_gasto')
    s.loot_point((6.0, -1.0, z0 + .82), 'incomum', 'triagem')
    movel(s, (-10.5, 1.5, z0 + .9), (.6, 2.0, 1.8), 'metal')
    s.loot_point((-10.5, 1.5, z0 + 1.82), 'incomum', 'pronto_socorro')
    # marquise das ambulâncias, rampa e ambulância parada
    s.box((0, ey0 - 3.5, z1 + .1), (12.0, 7.0, .2), {'*': 'concreto', '-z': 'reboco'}, bevel=.01)
    for x in (-5.6, 5.6):
        pilar(s, x, ey0 - 6.6, 0.0, z1, lado=.35)
    for i in range(3):
        top = FH * (3 - i) / 4
        s.box((0, ey0 - .2 - i * .4, (top - .5) / 2), (6.0, .4, top + .5), 'concreto', col=True, bevel=.01)
    carcaca(s, -2.5, ey0 - 4.5, 0.0, rot=True, mat='reboco')
    degraus(s, 'y', ex1 - TE / 2, -4.0, 1.2, 1)
    for x in (x0, x1):
        degraus(s, 'y', x + (TE / 2 if x < 0 else -TE / 2), 12.0, 1.4, -1 if x < 0 else 1)
    degraus(s, 'x', y1 - TE / 2, 0.0, 1.6, 1)
    # casa do gerador (8 × 6) e tanques de diesel
    gx0, gx1, gy0, gy1 = 33.0, 41.0, 6.0, 12.0
    piso_e_forro(s, gx0, gx1, gy0, gy1, FH, FH + 3.0, piso='concreto', forro=False)
    fachada(s, gx0, gx1, gy0, gy1, FH, FH + 3.0, {'x0': [porta(9.0, 1.4)], 'y1': [janela(37.0, 1.6, sill=1.8, top=2.6)]}, 'concreto', grille=True)
    s.box((37.0, 9.0, FH + 3.1), (8.4, 6.4, .2), {'*': 'concreto', '-z': 'reboco'}, bevel=.01)
    s.box((38.0, 9.0, FH + .8), (4.0, 1.6, 1.6), {'*': 'metal', '+z': 'escuro'}, col=True, bevel=.04)
    s.box((38.0, 9.0, FH + 3.6), (.4, .4, 1.0), 'escuro', bevel=0, lod_max=1)
    s.loot_point((34.0, 11.2, FH + .1), 'comum', 'gerador')
    degraus(s, 'y', gx0 + TE / 2, 9.0, 1.4, -1)
    for y in (15.0, 18.0):
        s.box((37.0, y, 1.0), (5.0, 2.0, 2.0), 'metal', col=True, bevel=.6)
    s.barrado = (1.0, v.get('barra', 'azulejo'))


# --------------------------------------------------------------------------
# F05 — Fábrica (≈ 80 × 50 m): dois galpões, escritório de 3 andares, tanques com
# passarela e torre de escada, chaminé de 40 m, cerca com portão
# --------------------------------------------------------------------------
def F05(s, v):
    global GUARDA_PASSO
    GUARDA_PASSO = .45
    try:
        _F05(s, v)
    finally:
        GUARDA_PASSO = .12


def _galpao(s, x0, x1, y0, y1, h, portas_frente, z0=.2):
    s.box(((x0 + x1) / 2, (y0 + y1) / 2, z0 / 2 - .25), (x1 - x0 + .1, y1 - y0 + .1, z0 + .5), {'*': 'concreto', '+z': 'concreto'}, col=True, bevel=.02)
    zw = z0 + h
    fy0, fy1, fx0, fx1 = y0 + .1, y1 - .1, x0 + .1, x1 - .1
    ops0 = [{'c': c, 'w': 5.0, 'sill': 0, 'top': 4.8} for c in portas_frente]
    ops0 += [janela(c, 3.0, sill=5.2, top=7.0) for c in [x0 + 4.0 + i * 6.0 for i in range(int((x1 - x0 - 6) / 6) + 1)] if all(abs(c - p) > 4.2 for p in portas_frente)]
    s.wall('x', fy0, x0, x1, z0, zw, .2, ops0, ext=-1, mat_ext='metal', mat_int='metal', frames=False)
    s.wall('x', fy1, x0, x1, z0, zw, .2, [porta((x0 + x1) / 2, 1.2)] + [janela(c, 3.0, sill=5.2, top=7.0) for c in (x0 + 6.0, x1 - 6.0)], ext=1, mat_ext='metal', mat_int='metal', frames=False)
    for (fx, e) in ((fx0, -1), (fx1, 1)):
        s.wall('y', fx, y0 + .2, y1 - .2, z0, zw, .2, [janela(c, 3.0, sill=5.2, top=7.0) for c in ((y0 + y1) / 2 - 5.0, (y0 + y1) / 2 + 5.0)], ext=e, mat_ext='tijolo', mat_int='metal', frames=False)
    s.roof('duas_aguas', x0, x1, y0, y1, zw, pitch=10, overhang=.5, mat='metal', soffit='metal', ridge_axis='x')
    s.gable_wall('y', fx0, y0, y1, zw, 10, .2, 'tijolo')
    s.gable_wall('y', fx1, y0, y1, zw, 10, .2, 'tijolo')
    for c in portas_frente:
        porta_enrolar(s, 'x', fy0, c, 5.0, z0, 4.8, -1, aberta=3.2)
    degraus(s, 'x', fy1, (x0 + x1) / 2, 1.2, 1, alto=z0, n=1)
    for x in [x0 + 6.0 + i * 6.0 for i in range(int((x1 - x0 - 7) / 6))]:
        for y in (y0 + .3, y1 - .3):
            s.box((x, y, (z0 + zw) / 2), (.3, .3, zw - z0), 'metal', bevel=0, lod_max=1)
    return zw


def _F05(s, v):
    s.floor = .2
    m = v.get('parede', 'tijolo')
    X, Y = 40.0, 26.0
    s.box((0, -Y / 2 + 1.0, .02), (2 * X - 2, Y - 6.0, .04), 'concreto', bevel=0, lod_max=1)          # pátio
    # cerca com portão (y −Y, x 10)
    cerca(s, 'x', -Y, -X, X, vaos=[(10.0, 8.0)])
    cerca(s, 'x', Y, -X, X)
    cerca(s, 'y', -X, -Y, Y)
    cerca(s, 'y', X, -Y, Y)
    for x in (5.8, 14.2):
        s.box((x, -Y, 1.4), (.5, .5, 2.8), 'concreto', col=True, bevel=.03)
    letreiro(s, 10.0, -Y - .1, 3.2, 7.0)
    s.box((10.0, -Y, 2.85), (8.9, .3, .3), 'concreto', bevel=.02, lod_max=1)
    # galpão A (máquinas) e galpão B (depósito)
    _galpao(s, -38.0, -2.0, -2.0, 24.0, 9.0, (-28.0, -12.0))
    _galpao(s, 4.0, 38.0, -2.0, 24.0, 9.0, (12.0, 28.0))
    z0 = .2
    for (x, y) in ((-30.0, 8.0), (-22.0, 8.0), (-14.0, 8.0), (-30.0, 16.0), (-22.0, 16.0)):
        s.box((x, y, z0 + .9), (4.0, 2.2, 1.8), {'*': 'metal', '+z': 'escuro'}, col=True, bevel=.04)       # máquinas
        s.box((x + 1.2, y, z0 + 2.4), (.8, .8, 1.2), 'metal', bevel=.03, lod_max=1)
    s.box((-20.0, 4.0, z0 + .5), (30.0, 1.0, .1), 'escuro', bevel=0, lod_max=1)                      # esteira
    for x in (-34.0, -26.0, -18.0, -10.0):
        s.box((x, 4.0, z0 + .25), (.2, .9, .5), 'metal', col=True, bevel=0)
    s.loot_point((-14.0, 16.0, z0 + .1), 'comum', 'fabrica')
    s.loot_point((-36.5, 22.0, z0 + .1), 'incomum', 'fabrica')
    for y in (4.0, 10.0, 16.0):
        prateleira_z(s, 22.0, y, z0, 20.0, eixo='x', alt=3.5, prof=1.2, mat='metal')
    s.loot_point((22.0, 10.0, z0 + 1.8), 'comum', 'deposito')
    for (x, y) in ((8.0, 20.0), (9.4, 20.0), (8.0, 21.4), (34.0, 1.5)):
        s.box((x, y, z0 + .55), (1.2, 1.2, 1.1), 'madeira', col=True, bevel=.02, lod_max=1)
    carcaca(s, 30.0, 20.0, z0, mat='metal')
    # escritório de 3 andares (18 × 12) na frente à esquerda
    ox0, ox1, oy0, oy1 = -38.0, -20.0, -24.0, -12.0
    niv = niveis(3)
    xa, xb, ya = ox0 + TE + .6, ox0 + TE + .6 + 1.25, oy0 + TE + 1.2
    piso_e_forro(s, ox0, ox1, oy0, oy1, niv[0], niv[0] + PD, forro=False)
    yb, furos = caixa_escada(s, xa, xb, ya, niv)
    lajes(s, ox0, ox1, oy0, oy1, niv[:-1], furos)
    xh = xb + .6 + 1.1
    for k in range(3):
        zz0, zz1 = niv[k], niv[k] + PD
        frente = [porta(xa + .55, 1.2)] if k == 0 else [janela(xa + .55, 1.0)]
        ops = {'y0': frente + [janela(c, 1.6, sill=1.0) for c in (-31.0, -27.5, -24.0, -21.5)],
               'y1': [janela(c, 1.6, sill=1.0) for c in (-31.0, -26.0, -22.0)],
               'x0': [janela(-17.0, 1.0, sill=1.0)], 'x1': [janela(c, 1.4, sill=1.0) for c in (-21.0, -15.0)]}
        fachada(s, ox0, ox1, oy0, oy1, zz0, zz1, ops, m, grille=(k == 0))
        faixas(s, ox0, ox1, oy0, oy1, zz0, zz1 + (PISO2 if k < 2 else 0))
        s.wall('y', xh, oy0 + TE, oy1 - TE, zz0, zz1, TI, [porta(yb + .75, 1.0)], interior=True)
        s.wall('y', -28.0, oy0 + TE, oy1 - TE, zz0, zz1, TI, [porta(-18.0, .96)], interior=True)
        movel(s, (-31.0, -16.0, zz0 + .38), (1.6, .8, .76), 'madeira')
        movel(s, (-21.0, -14.0, zz0 + .38), (1.6, .8, .76), 'madeira')
        movel(s, (ox1 - .45, -21.0, zz0 + .7), (.6, 1.0, 1.4), 'metal')
        s.loot_point((ox1 - .45, -21.0, zz0 + 1.42), 'incomum' if k == 2 else 'comum', 'escritorio')
    zt = niv[3]
    laje(s, ox0, ox1, oy0, oy1, zt, furo=furos[3])
    parapeito(s, ox0, ox1, oy0, oy1, zt, 1.0, m)
    casinha_escada(s, ox0, xh + .1, ya - 1.3, yb + 1.4, zt, 'x1', yb + .7)
    degraus(s, 'x', oy0 + TE / 2, xa + .55, 1.2, -1)
    # tanques com passarela no topo e torre de escada
    zp = 9.4
    for x in (2.0, 10.0, 18.0):
        cilindro(s, x, -16.0, .2, zp - .1, 3.2, mat='metal', n=20)
        s.box((x, -16.0, .1), (7.0, 7.0, .2), 'concreto', bevel=.02, lod_max=1)
    tablado(s, -1.6, 22.6, -16.6, -15.4, zp, mat='metal', esp=.1)
    guarda(s, 'x', -16.63, -1.6, 22.6, zp)
    guarda(s, 'x', -15.37, -1.6, 22.6, zp)
    guarda(s, 'y', -1.63, -16.6, -15.4, zp)
    tx0, tx1, ty0, ty1 = 22.6, 25.2, -19.0, -13.0
    tniv = [.2 + i * (zp - .2) / 4 for i in range(5)]
    torre_metalica(s, tx0, tx1, ty0, ty1, tx0 + .7, tx1 - .7, ty0 + 1.0, tniv, w=1.0)
    for k in range(1, 4):
        guarda_volta(s, tx0 - .03, tx1 + .03, ty0 - .03, ty1 + .03, tniv[k])
    guarda_volta(s, tx0 - .03, tx1 + .03, ty0 - .03, ty1 + .03, zp, pular=('x0',))
    guarda(s, 'y', tx0 - .03, ty0, -16.6, zp)
    guarda(s, 'y', tx0 - .03, -15.4, ty1, zp)
    s.loot_point((10.0, -16.0, zp + .05), 'raro', 'tanques')
    for x in (2.0, 10.0, 18.0):
        if s.lod <= 1:
            viga(s, (x, -12.8, 4.0), (x, -2.2, 6.0), .3, .3, 'metal')                   # tubos para o galpão
    # chaminé de 40 m (tijolo, afinando) com base e anéis
    cx, cy = -12.0, -16.0
    s.box((cx, cy, 1.5), (5.0, 5.0, 3.0), 'tijolo', col=True, bevel=.05)
    zc = 3.0
    for (r, h) in ((2.0, 10.0), (1.8, 10.0), (1.6, 10.0), (1.4, 7.0)):
        cilindro(s, cx, cy, zc, zc + h, r, mat='tijolo', n=16, col=(zc < 4), tampa='escuro')
        cilindro(s, cx, cy, zc + h - .3, zc + h, r + .15, mat='concreto', n=16, col=False, lod_max=1)
        zc += h
    cilindro(s, cx, cy, zc, zc + .6, 1.55, mat='escuro', n=16, col=False, lod_max=1)
    s.barrado = (0.0, 'concreto')


# --------------------------------------------------------------------------
# F07 — Estação de trem: prédio de 2 andares (30 × 12), plataforma de 70 m a 0,9 m com
# cobertura, duas linhas, vagões parados e caixa-d'água de locomotiva
# --------------------------------------------------------------------------
def F07(s, v):
    s.floor = .9
    m = v.get('parede', 'reboco')
    ZP = .9
    # plataforma (y −2..4) e prédio (y −14..−2)
    s.box((0, 1.0, ZP / 2 - .25), (70.0, 6.0, ZP + .5), {'*': 'concreto', '+z': 'calcada'}, col=True, bevel=.02)
    faixa_pintada(s, 0, 3.7, 70.0, .25, z=ZP + .02)
    for sx in (-1, 1):
        for i in range(3):
            top = ZP * (3 - i) / 4
            s.box((sx * (35.0 + .2 + i * .4), 1.0, (top - .5) / 2), (.4, 4.0, top + .5), 'concreto', col=True, bevel=.01)
    x0, x1, y0, y1 = -15.0, 15.0, -14.0, -2.0
    niv = [ZP, ZP + ANDAR, ZP + 2 * ANDAR]
    piso_e_forro(s, x0, x1, y0, y1, niv[0], niv[0] + PD, forro=False)
    xa, xb, ya = x0 + TE + .6, x0 + TE + .6 + 1.25, y0 + TE + 1.2
    yb, furos = caixa_escada(s, xa, xb, ya, niv[:2])
    laje(s, x0, x1, y0, y1, niv[1], furo=furos[1])
    xh = xb + .6 + 1.1
    for k in range(2):
        z0, z1 = niv[k], niv[k] + PD
        frente = ([porta(0.0, 1.8)] if k == 0 else [janela(0.0, 1.6, sill=.6, top=2.4)]) + [janela(c, 1.4, sill=1.0, top=2.4) for c in (-8.0, -4.0, 4.0, 8.0, 12.0)]
        fundo = ([vao(0.0, 2.6), porta(8.0, 1.2)] if k == 0 else [janela(0.0, 1.6, sill=1.0)]) + [janela(c, 1.4, sill=1.0, top=2.4) for c in (-8.0, -4.0, 4.0, 12.0)]
        fachada(s, x0, x1, y0, y1, z0, z1, {'y0': frente, 'y1': fundo, 'x0': [janela(-5.0, 1.2, sill=1.0)], 'x1': [janela(-8.0, 1.2, sill=1.0), janela(-5.0, 1.2, sill=1.0)]}, m)
        faixas(s, x0, x1, y0, y1, z0, z1 + (PISO2 if k == 0 else 0))
        s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [porta(yb + .75, 1.0)], interior=True)
        s.wall('y', 6.0, y0 + TE, y1 - TE, z0, z1, TI, [porta(-8.0, 1.0)] if k == 0 else [porta(-5.0, .96)], interior=True)
    s.roof('duas_aguas', x0, x1, y0, y1, niv[2], pitch=28, overhang=.6, ridge_axis='x')
    s.gable_wall('y', x0 + TE / 2, y0, y1, niv[2], 28, TE, m)
    s.gable_wall('y', x1 - TE / 2, y0, y1, niv[2], 28, TE, m)
    s.box((0, y0 - .15, niv[1] + 2.2), (1.2, .2, 1.2), 'escuro', bevel=.5, lod_max=1)          # relógio
    letreiro(s, 0.0, y0 - .14, niv[0] + 2.75, 9.0)
    # bilheteria: balcão com grade, bancos de espera, bagagens
    movel(s, (7.5, -8.0, ZP + .55), (.7, 6.0, 1.1), 'madeira', top='madeira')
    s.loot_point((8.5, -10.0, ZP + .1), 'comum', 'bilheteria')
    for x in (-6.0, -2.0, 2.0):
        movel(s, (x, -5.0, ZP + .23), (3.0, .5, .46), 'madeira')
    movel(s, (12.0, -4.0, niv[1] + .38), (1.6, .8, .76), 'madeira')
    movel(s, (x1 - .45, -12.0, niv[1] + .7), (.6, 1.0, 1.4), 'metal')
    s.loot_point((x1 - .45, -12.0, niv[1] + 1.42), 'incomum', 'chefe_estacao')
    for i in range(3):
        top = ZP * (3 - i) / 4
        s.box((0, y0 - .2 - i * .4, (top - .5) / 2), (5.0, .4, top + .5), 'concreto', col=True, bevel=.01)
    # cobertura da plataforma
    s.box((0, 1.2, niv[0] + 3.4), (60.0, 5.4, .15), {'*': 'metal', '-z': 'madeira'}, bevel=0)
    for x in range(-28, 29, 8):
        s.box((x, 3.2, niv[0] + 1.7), (.25, .25, 3.4), 'metal', col=True, bevel=0)
    for x in (-22.0, -10.0, 20.0, 26.0):
        movel(s, (x, -.6, ZP + .23), (2.4, .5, .46), 'madeira')
    s.loot_point((-22.0, -.6, ZP + .5), 'comum', 'plataforma')
    # linhas (y 6,5 e 11): lastro, dormentes e trilhos
    for yl in (6.5, 11.0):
        s.box((0, yl, .07), (120.0, 3.0, .3), 'escuro', bevel=.05, lod_max=1)
        for dy in (-.72, .72):
            s.box((0, yl + dy, .28), (120.0, .08, .14), 'metal', bevel=0, lod_max=1)
        if s.lod == 0:
            for i in range(160):
                s.box((-59.6 + i * .75, yl, .2), (.25, 2.4, .1), 'madeira', bevel=0, lod_max=0)
    # vagões parados na linha 2 (fechado, aberto com porta, plataforma com caixas)
    for (xv, tipo) in ((-30.0, 'fechado'), (-14.0, 'porta'), (4.0, 'plataforma')):
        s.box((xv, 11.0, .75), (13.0, 2.4, .5), 'escuro', col=True, bevel=.02)
        for dx in (-4.5, 4.5):
            s.box((xv + dx, 11.0, .45), (2.2, 2.6, .5), 'metal', bevel=.1, lod_max=1)
        if tipo == 'plataforma':
            s.box((xv, 11.0, 1.05), (14.0, 2.9, .1), 'madeira', col=True, bevel=0)
            for (dx, h) in ((-3.0, 1.2), (1.0, 1.0), (3.4, 1.2)):
                s.box((xv + dx, 11.0, 1.1 + h / 2), (1.8, 1.8, h), 'madeira', col=True, bevel=.03)
            for i in range(2):
                s.box((xv - 6.0, 9.2 - i * .4, (.4 * (2 - i) + .1) / 2), (1.2, .4, .4 * (2 - i) + .1), 'metal', col=True, bevel=.01)
            s.loot_point((xv - 5.0, 11.0, 1.15), 'incomum', 'vagao')
        else:
            zb = 1.1
            s.box((xv, 11.0, zb + .05), (14.0, 2.9, .1), 'madeira', col=True, bevel=0)
            ops = [porta(0.0, 2.0)] if tipo == 'porta' else []
            s.wall('x', 9.6, xv - 7.0, xv + 7.0, zb, zb + 2.6, .1, ops, ext=-1, mat_ext='metal', mat_int='madeira', frames=False)
            s.wall('x', 12.4, xv - 7.0, xv + 7.0, zb, zb + 2.6, .1, [], ext=1, mat_ext='metal', mat_int='madeira', frames=False)
            for e in (-1, 1):
                s.wall('y', xv + e * 6.95, 9.65, 12.35, zb, zb + 2.6, .1, [], ext=e, mat_ext='metal', mat_int='madeira', frames=False)
            s.box((xv, 11.0, zb + 2.7), (14.2, 3.1, .2), 'metal', bevel=.08)
            if tipo == 'porta':
                s.box((xv + 2.2, 9.5, zb + 1.3), (2.2, .06, 2.6), 'metal', bevel=0, lod_max=1)     # porta de correr aberta
                for i in range(2):
                    s.box((xv, 9.0 - i * .4, (.37 * (2 - i) + .1) / 2), (2.2, .4, .37 * (2 - i) + .1), 'metal', col=True, bevel=.01)
                s.box((xv - 4.0, 11.6, zb + .5), (1.4, 1.0, 1.0), 'madeira', col=True, bevel=.03)
                s.loot_point((xv - 4.0, 11.6, zb + 1.02), 'raro', 'vagao')
    # caixa-d'água da locomotiva e sinal
    wx, wy = 42.0, 15.5
    for (dx, dy) in ((-1.4, -1.4), (1.4, -1.4), (-1.4, 1.4), (1.4, 1.4)):
        s.box((wx + dx, wy + dy, 2.5), (.3, .3, 5.0), 'madeira', col=True, bevel=.02)
    cilindro(s, wx, wy, 5.0, 8.2, 2.2, mat='madeira', n=16, col=False, tampa='metal')
    cone(s, wx, wy, 8.2, 2.4, .8, mat='metal', n=16)
    if s.lod <= 1:
        viga(s, (wx, wy - 2.0, 6.0), (wx, wy - 4.2, 4.6), .3, .3, 'metal')
    s.box((-40.0, 3.5, 2.5), (.15, .15, 5.0), 'metal', bevel=0, lod_max=1)
    s.box((-40.0, 3.5, 5.2), (.5, .3, 1.0), 'escuro', bevel=.05, lod_max=1)
    s.barrado = (1.0, v.get('barra', 'concreto'))


MODELOS.update({'I06': I06, 'F05': F05, 'F07': F07})
