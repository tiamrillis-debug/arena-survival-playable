# Lote L5: comércio e serviços C02–C05, capela I03 e delegacia I04.
# Depende de kit.py e de modelos_l0..l4 (executados antes, no mesmo namespace).
import math


def prateleira_z(s, x, y, z, comp, eixo='y', alt=1.8, prof=.45, mat='metal'):
    sz = (prof, comp, alt) if eixo == 'y' else (comp, prof, alt)
    s.box((x, y, z + alt / 2), sz, mat, col=True, bevel=.01, lod_max=1, interior=True)
    if s.lod == 0:
        for k in range(1, 4):
            szp = (prof + .06, comp, .03) if eixo == 'y' else (comp, prof + .06, .03)
            s.box((x, y, z + alt * k / 4), szp, 'madeira', bevel=0, lod_max=0, interior=True)


def pilar(s, x, y, z0, z1, lado=.35, mat='concreto'):
    s.box((x, y, (z0 + z1) / 2), (lado, lado, z1 - z0), mat, col=True, bevel=.02)


def faixa_pintada(s, x, y, w, d, z=.07, mat='reboco'):
    """Faixa de pintura no chão (vaga de estacionamento etc.), sem colisão."""
    s.box((x, y, z), (w, d, .02), mat, bevel=0, lod_max=0)


def carcaca(s, x, y, z, rot=False, mat='metal'):
    """Carcaça de carro (caixa baixa + cabine), com colisão."""
    L, W = (4.2, 1.8) if not rot else (1.8, 4.2)
    s.box((x, y, z + .45), (L, W, .7), {'*': mat, '+z': 'escuro'}, col=True, bevel=.08)
    cl, cw = (2.0, 1.6) if not rot else (1.6, 2.0)
    s.box((x, y, z + 1.05), (cl, cw, .5), {'*': 'vidro', '+z': mat}, bevel=.08, lod_max=1)


# --------------------------------------------------------------------------
# C02 — Supermercado (30 × 24 m): estacionamento, caixas, câmara fria, doca
# --------------------------------------------------------------------------
def C02(s, v):
    s.floor = FH
    x0, x1, y0, y1 = -15.0, 15.0, -4.0, 12.0          # prédio; estacionamento de y −12 a −4
    z0, z1 = FH, FH + 4.4
    m = v.get('parede', 'reboco')
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='azulejo', forro=False)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    # fachada de vidro com entrada e saída (vãos largos sem folha)
    s.wall('x', fy0, x0, x1, z0, z1, TE, [janela(-10.5, 6.0, sill=.4, top=3.2), vao(-5.5, 2.4), janela(0.0, 6.4, sill=.4, top=3.2),
                                         vao(5.5, 2.4), janela(10.5, 6.0, sill=.4, top=3.2)], ext=-1, mat_ext=m)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [porta(-12.0, 1.0), {'c': 9.0, 'w': 3.2, 'sill': 0, 'top': 3.2}], ext=1, mat_ext=m)
    porta_enrolar(s, 'x', fy1, 9.0, 3.2, z0, 3.2, 1, aberta=2.2)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(2.0, 1.2, sill=1.6, top=2.4)], ext=-1, mat_ext=m, grille=True)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [porta(3.0, 1.0)], ext=1, mat_ext=m, grille=True)
    # fundos: câmara fria (esq.), depósito (dir.), corredor
    s.wall('x', 7.5, x0 + TE, x1 - TE, z0, z0 + 3.2, TI, [porta(-12.0, 1.2), vao(-2.0, 2.4), porta(9.0, 1.6)], interior=True)
    s.wall('y', -6.0, 7.5, y1 - TE, z0, z0 + 3.2, .3, [porta(9.6, 1.0)], interior=True, mat_int='azulejo')
    s.wall('y', 4.0, 7.5, y1 - TE, z0, z0 + 3.2, TI, [], interior=True)
    s.box((-10.5, 9.7, z0 + 3.25), (8.8, 4.4, .1), 'metal', bevel=0, lod_max=1, interior=True)     # teto da câmara
    # loja (scripts/moveis): 5 corredores de gôndolas, açougue, bebidas no fundo, 4 caixas e carrinhos
    s.comodo('c02_loja', x0 + TE, y0 + TE, x1 - TE, 7.44)
    s.comodo('c02_camara', x0 + TE, 7.56, -6.15, y1 - TE)
    s.comodo('c02_corredor', -5.85, 7.56, 3.94, y1 - TE)
    s.comodo('c02_deposito', 4.06, 7.56, x1 - TE, y1 - TE)
    g = 'c02_loja'
    for n, x in enumerate((-11.0, -7.0, -3.0, 1.0, 5.0)):
        for y in (1.0, 2.8, 4.6):
            s.mov('L02', x, y, 90 if (n + int(y)) % 2 else -90, grupo=g)
    for y in (-.6, 1.3, 5.2):
        encosta(s, 'L02', 'l', x1 - TE, y, grupo=g)
    for y in (1.0, 3.0, 5.0):
        encosta(s, 'L03', 'o', x0 + TE, y, grupo=g)
    for x in (4.9, 5.65, 6.4, 7.15, 10.6, 11.35, 12.1, 12.85, 13.6):
        encosta(s, 'L04', 'n', 7.44, x, grupo=g)
    for x in (-9.5, -2.5, 1.5, 9.5):
        s.mov('L05', x, -1.6, 0, grupo=g)
    for x in (-12.6, -12.0, 12.4):
        s.mov('L09', x, -2.8, 0, grupo=g)
    s.mov('L09', -1.0, 3.0, 35, grupo=g, estado='r')
    s.mov('D03', 3.0, 3.0, 0, grupo=g, estado='r')
    s.mov('D03', -9.0, 6.4, 50, grupo=g, estado='r')
    g = 'c02_camara'
    for x in (-14.0, -12.9, -11.8, -10.7):
        encosta(s, 'G02', 'n', y1 - TE, x, grupo=g)
    encosta(s, 'L03', 's', 7.56, -8.6, grupo=g)
    encosta(s, 'G02', 's', 7.56, -10.0, grupo=g, v=0)
    g = 'c02_corredor'
    encosta(s, 'A07', 'n', y1 - TE, -1.0, grupo=g)
    s.mov('G05', -4.5, 10.6, 0, grupo=g)
    s.mov('G03', 2.6, 8.6, 180, grupo=g, v=1)
    g = 'c02_deposito'
    encosta(s, 'A07', 'n', y1 - TE, 5.6, grupo=g)
    encosta(s, 'A07', 'l', x1 - TE, 9.5, grupo=g)
    s.mov('G05', 12.2, 8.4, 0, grupo=g)
    s.mov('G03', 11.0, 10.8, 90, grupo=g, v=0)
    faixas(s, x0, x1, y0, y1, z0, z1)
    platibanda(s, x0, x1, y0, y1, z1, 1.2, m)
    letreiro(s, 0.0, y0 - .14, z1 + .5, 10.0)
    s.box((0.0, y0 - 1.5, z0 + 3.4), (24.0, 3.0, .12), 'metal', bevel=0, lod_max=1)             # marquise
    for x in (-11.0, -3.0, 3.0, 11.0):
        s.box((x, y0 - 2.9, (z0 + 3.4) / 2), (.15, .15, z0 + 3.4), 'metal', col=True, bevel=0, lod_max=1)
    # calçada da frente (degrau) e estacionamento
    s.box((0, y0 - 1.6, .1), (x1 - x0, 3.0, .2), {'*': 'concreto', '+z': 'calcada'}, col=True, bevel=.01)
    s.box((0, -9.0, .02), (x1 - x0, 6.0, .04), 'escuro', bevel=0, lod_max=1)
    for k in range(11):
        faixa_pintada(s, -12.5 + k * 2.5, -9.0, .1, 5.0)
    carcaca(s, -9.95, -9.0, 0.0, rot=True)
    carcaca(s, 4.95, -8.6, 0.0, rot=True, mat='madeira_pintada')
    s.loot_point((-9.95, -9.0, .9), 'comum', 'carro')
    # doca de carga nos fundos: plataforma de 1,2 m e escada
    s.box((9.0, y1 + 1.5, .6), (6.0, 3.0, 1.2), {'*': 'concreto', '+z': 'calcada'}, col=True, bevel=.02)
    for i in range(3):
        top = 1.2 * (3 - i) / 4
        s.box((6.0 - .175 - i * .35, y1 + 2.4, (top - .5) / 2), (.35, 1.2, top + .5), 'concreto', col=True, bevel=.01)
    degraus(s, 'x', fy1, -12.0, 1.0, 1)
    degraus(s, 'y', fx1, 3.0, 1.0, 1)
    s.barrado = (1.0, v.get('barra', 'azulejo'))


# --------------------------------------------------------------------------
# C03 — Posto de combustível com loja e borracharia (26 × 18 m)
# --------------------------------------------------------------------------
def C03(s, v):
    s.floor = FH
    m = v.get('parede', 'reboco')
    # pátio de concreto (sem colisão: 5 cm)
    s.box((0, 0, .025), (26.0, 18.0, .05), 'concreto', bevel=0, lod_max=1)
    # loja (x −12..−2) e borracharia (x −2..5), no fundo (y 1..9)
    x0, x1, y0, y1 = -12.0, -2.0, 1.0, 9.0
    z0, z1 = FH, FH + 3.2
    piso_e_forro(s, x0, 5.0, y0, y1, z0, z1, piso='azulejo', forro=False)
    fy0, fy1 = y0 + TE / 2, y1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, z1, TE, [janela(-10.0, 2.4, sill=.6, top=2.6), porta(-7.2, 1.6), janela(-4.4, 2.4, sill=.6, top=2.6)], ext=-1, mat_ext=m)
    s.wall('x', fy1, x0, 5.0, z0, z1, TE, [porta(-4.0, 1.0), janela(2.0, 1.0, sill=1.5, top=2.4)], ext=1, mat_ext=m, grille=True)
    s.wall('y', x0 + TE / 2, y0 + TE, y1 - TE, z0, z1, TE, [janela(5.0, 1.0, sill=1.4)], ext=-1, mat_ext=m, grille=True)
    s.wall('y', x1, y0 + TE, y1 - TE, z0, z1, TE, [porta(6.5, .96)], interior=True)
    s.wall('x', fy0, x1, 5.0, z0, z1, TE, [{'c': 1.5, 'w': 4.0, 'sill': 0, 'top': 2.8}], ext=-1, mat_ext=m)
    porta_enrolar(s, 'x', fy0, 1.5, 4.0, z0, 2.8, -1, aberta=2.4)
    s.wall('y', 5.0 - TE / 2, y0 + TE, y1 - TE, z0, z1, TE, [], ext=1, mat_ext=m)
    s.wall('x', 6.0, x0 + TE, x1 - TI / 2, z0, z1, TI, [porta(-9.5, .96), porta(-4.5, .96)], interior=True)
    faixas(s, x0, 5.0, y0, y1, z0, z1)
    platibanda(s, x0, 5.0, y0, y1, z1, .8, m)
    # loja de conveniência, fundos (banheiro, escritório e estoque) e borracharia (scripts/moveis)
    s.comodo('c03_loja', x0 + TE, y0 + TE, x1 - TE / 2, 5.94)
    s.comodo('c03_fundos', x0 + TE, 6.06, x1 - TE / 2, y1 - TE)
    s.comodo('c03_borracharia', x1 + TE / 2, y0 + TE, 5.0 - TE, y1 - TE)
    g = 'c03_loja'
    s.mov('L01', -4.0, 3.2, -90, grupo=g)
    for x in (-9.6, -7.8):
        s.mov('L02', x, 3.6, 0, grupo=g)
    for y in (3.0, 3.75, 4.5):
        encosta(s, 'L04', 'o', x0 + TE, y, grupo=g)
    encosta(s, 'L03', 'n', 5.94, -6.0, grupo=g)
    s.mov('D03', -6.0, 2.2, 0, grupo=g, estado='r')
    g = 'c03_fundos'
    encosta(s, 'W01', 'n', y1 - TE, -11.2, grupo=g)
    encosta(s, 'W02', 'o', x0 + TE, 7.3, grupo=g)
    encosta(s, 'O01', 'n', y1 - TE, -8.4, grupo=g)
    s.mov('O02', -8.4, 7.4, 180, grupo=g)
    encosta(s, 'G02', 'n', y1 - TE, -6.6, grupo=g)
    encosta(s, 'G02', 'n', y1 - TE, -5.55, grupo=g, v=0)
    encosta(s, 'G03', 'n', y1 - TE, -5.6, grupo=g, v=1)
    g = 'c03_borracharia'
    for y in (2.6, 4.2, 5.8):
        encosta(s, 'G06', 'l', 5.0 - TE, y, grupo=g)
    encosta(s, 'G01', 'n', y1 - TE, 0.0, grupo=g)
    encosta(s, 'G07', 'n', y1 - TE, 1.6, grupo=g)
    encosta(s, 'G09', 'o', x1 + TE / 2, 5.0, grupo=g)
    s.mov('G04', 3.9, 7.9, 0, grupo=g, cor='vinho')
    s.mov('D03', 1.0, 5.0, 0, grupo=g, estado='r')
    degraus(s, 'x', fy0, -7.2, 1.6, -1)
    degraus(s, 'x', fy0, 1.5, 4.0, -1)
    degraus(s, 'x', fy1, -4.0, 1.0, 1)
    # cobertura das bombas (x −8..10, y −8..−1), 4 pilares, 2 ilhas
    cz = 5.2
    for x in (-5.0, 7.0):
        for y in (-6.5, -2.5):
            pilar(s, x, y, 0, cz, lado=.45)
    s.box((1.0, -4.5, cz + .3), (16.0, 8.0, .6), {'*': 'reboco', '-z': 'metal', '+z': 'metal'}, bevel=.02)
    s.box((1.0, -8.52, cz + .3), (16.0, .04, .5), 'madeira_pintada', bevel=0, lod_max=1)
    for y in (-6.5, -2.5):
        s.box((1.0, y, .12), (8.0, 1.2, .24), {'*': 'concreto', '+z': 'calcada'}, col=True, bevel=.03)
        for x in (-1.0, 3.0):
            s.box((x, y, .24 + .75), (.9, .5, 1.5), {'*': 'metal', '+y': 'madeira_pintada'}, col=True, bevel=.04)
    s.loot_point((3.0, -2.5, 1.0), 'comum', 'bomba')
    # totem de preço (sem marca), calibrador, respiros dos tanques
    s.box((11.5, -8.0, 2.5), (.5, .5, 5.0), 'metal', col=True, bevel=.02)
    s.box((11.5, -8.0, 4.4), (1.8, .3, 1.6), 'madeira_pintada', bevel=.02, lod_max=1)
    s.box((8.0, 4.0, .6), (.4, .4, 1.2), 'metal', col=True, bevel=.02, lod_max=1)
    for x in (9.0, 9.5, 10.0):
        s.box((x, 8.5, 1.5), (.08, .08, 3.0), 'metal', bevel=0, lod_max=1)
    carcaca(s, 9.0, 1.5, 0.0, mat='madeira_pintada')


# --------------------------------------------------------------------------
# C04 — Farmácia e clínica (12 × 14 m, 2 andares): consultório em cima, loot médico
# --------------------------------------------------------------------------
def C04(s, v):
    s.floor = FH
    niv = niveis(2)
    x0, x1, y0, y1 = -6.0, 6.0, -7.0, 7.0
    m = v.get('parede', 'reboco')
    xa = x1 - TE - .6
    xb = xa - 1.25
    ya = 1.2
    piso_e_forro(s, x0, x1, y0, y1, niv[0], niv[0] + PD, piso='azulejo', forro=False)
    yb, furos = caixa_escada(s, xa, xb, ya, niv[:2])
    laje(s, x0, x1, y0, y1, niv[1], furo=furos[1])
    xh = xb - .6 - 1.1
    z0, z1 = niv[0], niv[0] + PD
    fachada(s, x0, x1, y0, y1, z0, z1, {'y0': [janela(-3.4, 3.0, sill=.5, top=2.5), porta(0.4, 1.6), janela(3.8, 2.0, sill=.5, top=2.5)],
                                       'y1': [porta(xa - .6, 1.0), janela(-3.0, 1.0, sill=1.4)],
                                       'x0': [janela(-3.0, 1.4, sill=.9)], 'x1': [janela(-4.0, 1.2, sill=1.2)]}, m, grille=True)
    s.wall('y', xh, 0.0, y1 - TE, z0, z1, TI, [porta(2.4, 1.0)], interior=True)
    s.wall('x', 0.0, x0 + TE, x1 - TE, z0, z1, TI, [porta(-3.0, .96), vao(.6, 1.4), porta(3.0, .96)], interior=True)
    s.wall('y', -2.0, 0.0, y1 - TE, z0, z1, TI, [porta(4.0, .96)], interior=True)
    # farmácia (scripts/moveis): balcão, estantes; estoque e escritório nos fundos
    s.comodo('c04_farmacia', x0 + TE, y0 + TE, x1 - TE, -.06)
    s.comodo('c04_estoque', x0 + TE, .06, -2.06, y1 - TE)
    s.comodo('c04_escritorio', -1.94, .06, xh - .06, y1 - TE)
    s.comodo('c04_hall', xh + .06, .06, x1 - TE, y1 - TE)
    g = 'c04_farmacia'
    s.mov('L01', -1.0, -2.0, 0, grupo=g)
    s.mov('L01', .82, -2.0, 0, grupo=g)
    encosta(s, 'L08', 'n', -.06, -1.8, grupo=g)
    encosta(s, 'L08', 'n', -.06, 1.9, grupo=g)
    encosta(s, 'L08', 'o', x0 + TE, -5.2, grupo=g)
    encosta(s, 'L08', 'o', x0 + TE, -1.4, grupo=g)
    encosta(s, 'L08', 'l', x1 - TE, -5.6, grupo=g)
    encosta(s, 'L08', 'l', x1 - TE, -2.4, grupo=g)
    s.mov('L02', 2.8, -4.4, 90, grupo=g)
    for x in (-4.6, -4.1, -3.6):
        s.mov('K02', x, -6.3, 0, grupo=g)
    s.mov('D03', -1.0, -4.0, 0, grupo=g, estado='r')
    g = 'c04_estoque'
    for y in (2.0, 3.4):
        encosta(s, 'L08', 'o', x0 + TE, y, grupo=g)
    encosta(s, 'O11', 'n', y1 - TE, -4.5, grupo=g)
    encosta(s, 'G03', 'n', y1 - TE, -3.0, grupo=g)
    g = 'c04_escritorio'
    encosta(s, 'O01', 'n', y1 - TE, 0.0, grupo=g)
    s.mov('O02', 0.0, 5.7, 180, grupo=g)
    encosta(s, 'O03', 'o', -1.94, 1.6, grupo=g)
    encosta(s, 'K11', 'l', xh - .06, 4.0, grupo=g)
    faixas(s, x0, x1, y0, y1, z0, z1 + PISO2)
    # clínica em cima: espera, consultório, enfermaria
    z0, z1 = niv[1], niv[1] + PD
    fachada(s, x0, x1, y0, y1, z0, z1, {'y0': [janela(-3.4, 1.4), janela(0.4, 1.4), janela(3.8, 1.4)],
                                       'y1': [janela(xa - .6, 1.0, sill=1.3), janela(-3.0, 1.2)],
                                       'x0': [janela(-3.0, 1.2), janela(3.0, 1.2)], 'x1': [janela(-4.0, 1.2)]}, m, shutters=True)
    s.wall('y', xh, 0.0, y1 - TE, z0, z1, TI, [porta(yb + .6, 1.0)], interior=True)
    s.wall('x', 0.0, x0 + TE, x1 - TE, z0, z1, TI, [porta(-3.0, .96), porta(1.0, .96)], interior=True)
    s.wall('y', -.8, y0 + TE, 0.0, z0, z1, TI, [porta(-3.4, .96)], interior=True)
    s.wall('y', -2.0, 0.0, y1 - TE, z0, z1, TI, [porta(4.0, .96)], interior=True)
    # clínica (scripts/moveis): enfermaria, consultório, espera e arquivo
    s.no_piso(z0)
    s.entrada(4.0, 6.0, z0)
    s.comodo('c04_enfermaria', x0 + TE, y0 + TE, -.86, -.06, z0)
    s.comodo('c04_consultorio', -.74, y0 + TE, x1 - TE, -.06, z0)
    s.comodo('c04_arquivo', x0 + TE, .06, -2.06, y1 - TE, z0)
    s.comodo('c04_espera', -1.94, .06, xh - .06, y1 - TE, z0)
    s.comodo('c04_hall2', xh + .06, .06, x1 - TE, y1 - TE, z0)
    g = 'c04_enfermaria'
    s.mov('O09', -4.6, -4.7, 0, grupo=g)
    s.mov('O09', -2.6, -4.7, 0, grupo=g, v=0)
    s.mov('Q02', -2.6, -4.7, 0, grupo=g, cor='azul_claro', v=1)
    encosta(s, 'O11', 'o', x0 + TE, -1.6, grupo=g)
    s.mov('D03', -3.6, -2.0, 0, grupo=g, estado='r')
    g = 'c04_consultorio'
    encosta(s, 'O01', 'l', x1 - TE, -2.6, grupo=g)
    s.mov('O02', 4.5, -2.6, 90, grupo=g)
    s.mov('O09', 2.9, -5.0, 90, grupo=g)
    encosta(s, 'O11', 'n', -.06, 3.0, grupo=g)
    encosta(s, 'O03', 'o', -.74, -1.4, grupo=g)
    g = 'c04_espera'
    for y in (1.0, 1.6, 2.2):
        s.mov('K02', -1.6, y, 90, grupo=g)
    encosta(s, 'S01', 'l', xh - .06, 2.0, grupo=g, cor='azul')
    s.mov('D03', 0.0, 3.6, 0, grupo=g, estado='r')
    g = 'c04_arquivo'
    encosta(s, 'O03', 'n', y1 - TE, -5.2, grupo=g)
    encosta(s, 'O03', 'n', y1 - TE, -4.6, grupo=g)
    encosta(s, 'L08', 'o', x0 + TE, 2.0, grupo=g)
    encosta(s, 'G03', 'n', y1 - TE, -3.2, grupo=g, v=1)
    s.no_piso(None)
    faixas(s, x0, x1, y0, y1, z0, z1)
    platibanda(s, x0, x1, y0, y1, niv[2], .9, m)
    # cruz verde (placa) e toldo
    s.box((x1 + .05, -5.5, niv[1] + .2), (.1, .9, .9), 'madeira_pintada', bevel=.02, lod_max=1)
    s.box((0.0, y0 - .6, niv[0] + 2.6), (8.0, 1.2, .06), 'metal', bevel=0, lod_max=1)
    letreiro(s, 0.0, y0 - .14, niv[1] - .35, 6.0)
    degraus(s, 'x', y0 + TE / 2, 0.4, 1.6, -1)
    degraus(s, 'x', y1 - TE / 2, xa - .6, 1.0, 1)
    s.barrado = (1.0, v.get('barra', 'azulejo'))


# --------------------------------------------------------------------------
# C05 — Oficina mecânica (16 × 14 m): fosso, elevador de carro, pátio com sucata
# --------------------------------------------------------------------------
def C05(s, v):
    s.floor = FH
    x0, x1, y0, y1 = -8.0, 8.0, -7.0, 3.0              # galpão; pátio murado de y 3 a 7
    z0, z1 = FH, FH + 4.0
    m = v.get('parede', 'reboco_gasto')
    # piso e rampa de troca de óleo (duas pistas elevadas com o vão do fosso no meio)
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='concreto', forro=False)
    zr = z0 + 1.0
    for x in (-6.0, -4.0):
        s.box((x, -2.5, (z0 + zr) / 2), (.7, 5.0, zr - z0), {'*': 'concreto', '+z': 'metal'}, col=True, bevel=.02)
        for i in range(2):                               # degraus na ponta de trás
            top = z0 + (zr - z0) * (2 - i) / 3
            s.box((x, 0.15 + i * .3, (z0 + top) / 2), (.7, .3, top - z0), 'concreto', col=True, bevel=.01)
    s.loot_point((-5.0, .9, z0 + .1), 'incomum', 'fosso')
    # paredes: frente com 2 portões, fundos com porta para o pátio
    fyw0, fyw1 = y0 + TE / 2, y1 - TE / 2
    s.wall('x', fyw0, x0, x1, z0, z1, TE, [{'c': -5.0, 'w': 3.6, 'sill': 0, 'top': 3.2}, {'c': 1.0, 'w': 3.6, 'sill': 0, 'top': 3.2}, porta(5.8, 1.0)], ext=-1, mat_ext=m)
    porta_enrolar(s, 'x', fyw0, -5.0, 3.6, z0, 3.2, -1, aberta=2.8)
    porta_enrolar(s, 'x', fyw0, 1.0, 3.6, z0, 3.2, -1, aberta=2.6)
    s.wall('x', fyw1, x0, x1, z0, z1, TE, [{'c': -2.0, 'w': 3.0, 'sill': 0, 'top': 2.8}, janela(4.0, 1.4, sill=1.4)], ext=1, mat_ext=m, grille=True)
    s.wall('y', x0 + TE / 2, y0 + TE, y1 - TE, z0, z1, TE, [janela(-2.0, 2.4, sill=1.6, top=2.6)], ext=-1, mat_ext=m, grille=True)
    s.wall('y', x1 - TE / 2, y0 + TE, y1 - TE, z0, z1, TE, [janela(-1.0, 1.2, sill=1.4)], ext=1, mat_ext=m, grille=True)
    # escritório (x 4..8, y −7..−3)
    s.wall('y', 4.0, y0 + TE, -3.0, z0, z0 + 2.8, TI, [], interior=True)
    s.wall('x', -3.0, 4.0 - TI / 2, x1 - TE, z0, z0 + 2.8, TI, [porta(5.8, .96)], interior=True)
    s.box((6.0, -5.0, z0 + 2.86), (4.0, 4.0, .12), 'concreto', bevel=0, lod_max=1)
    s.comodo('c05_escritorio', 4.06, y0 + TE, x1 - TE, -3.06)
    encosta(s, 'O01', 'l', x1 - TE, -5.0, grupo='c05_escritorio')
    s.mov('O02', 6.5, -5.0, 90, grupo='c05_escritorio')
    encosta(s, 'O03', 'o', 4.06, -5.8, grupo='c05_escritorio')
    # elevador de carro (2 colunas e braços) e carro erguido
    for x in (-.4, 2.4):
        s.box((x, -3.0, z0 + 1.6), (.35, .35, 3.2), 'metal', col=True, bevel=.02)
    s.box((1.0, -3.0, z0 + 1.55), (2.6, .2, .12), 'metal', bevel=0, lod_max=1)
    s.box((1.0, -3.0, z0 + 1.95), (1.8, 4.2, .7), {'*': 'madeira_pintada', '+z': 'escuro'}, col=True, bevel=.08)
    carcaca(s, -5.0, -2.5, zr, rot=True)
    # bancadas, ferramentas
    s.comodo('c05_galpao', x0 + TE, y0 + TE, x1 - TE, y1 - TE)
    g = 'c05_galpao'
    encosta(s, 'G01', 'o', x0 + TE, 1.6, grupo=g)
    encosta(s, 'G02', 'o', x0 + TE, -4.5, grupo=g)
    encosta(s, 'G07', 'n', y1 - TE, 3.0, grupo=g)
    encosta(s, 'G06', 'n', y1 - TE, 4.6, grupo=g)
    encosta(s, 'G09', 'l', x1 - TE, -1.6, grupo=g)
    s.mov('G04', 7.2, 2.2, 0, grupo=g, cor='vinho')
    s.mov('G04', 6.55, 2.2, 0, grupo=g, v=0)
    s.mov('G08', 6.0, .6, 30, grupo=g, v=1)
    s.mov('D03', -1.6, 1.4, 0, grupo=g, estado='r')
    faixas(s, x0, x1, y0, y1, z0, z1)
    s.roof('duas_aguas', x0, x1, y0, y1, z1, pitch=12, overhang=.4, ridge_axis='x', mat='metal')
    s.gable_wall('y', x0 + TE / 2, y0, y1, z1, 12, TE, m)
    s.gable_wall('y', x1 - TE / 2, y0, y1, z1, 12, TE, m)
    # pátio murado com sucata (y 3..7)
    py1 = 7.0
    s.wall('y', x0 + .1, y1, py1, 0, 2.2, .2, [], ext=-1, mat_ext='tijolo', mat_int='tijolo', frames=False)
    s.wall('y', x1 - .1, y1, py1, 0, 2.2, .2, [{'c': 5.0, 'w': 3.0, 'sill': 0, 'top': 2.2}], ext=1, mat_ext='tijolo', mat_int='tijolo', frames=False)
    s.wall('x', py1 - .1, x0, x1, 0, 2.2, .2, [], ext=1, mat_ext='tijolo', mat_int='tijolo', frames=False)
    carcaca(s, -4.0, 5.2, 0.0, mat='reboco_gasto')
    carcaca(s, 3.0, 5.4, 0.0, mat='metal')
    for (x, y, h) in ((-.5, 6.2, .9), (-.5, 4.6, .6), (6.6, 6.0, .5)):
        s.box((x, y, h / 2), (.8, .8, h), 'escuro', col=h > .44, bevel=.1, lod_max=1)
    entulho(s, 1.0, 4.2, 0.0, n=5, r=.9, mats=('metal', 'escuro', 'madeira'), seed=81)
    s.loot_point((3.0, 5.4, .9), 'comum', 'sucata')
    degraus(s, 'x', fyw0, 5.8, 1.0, -1)
    degraus(s, 'x', fyw0, -5.0, 3.6, -1)
    degraus(s, 'x', fyw0, 1.0, 3.6, -1)
    degraus(s, 'x', fyw1, -2.0, 3.0, 1)
    s.barrado = (1.2, v.get('barra', 'concreto'))


# --------------------------------------------------------------------------
# I03 — Capela de bairro (8 × 14 m): nave, altar, bancos e torre sineira pequena
# --------------------------------------------------------------------------
def I03(s, v):
    s.floor = FH
    x0, x1, y0, y1 = -4.0, 4.0, -7.0, 7.0
    z0, z1 = FH, FH + 4.2
    m = v.get('parede', 'reboco')
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='piso', forro=False)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, z1, TE, [porta(0.0, 1.6)], ext=-1, mat_ext=m)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [janela(0.0, .6, sill=2.0, top=3.6)], ext=1, mat_ext=m)
    for (ax, fx, e) in (('y', fx0, -1), ('y', fx1, 1)):
        ops = [janela(y, .8, sill=1.6, top=3.4) for y in (-4.0, -1.0, 2.0)] + ([porta(6.1, .96)] if e > 0 else [])
        s.wall(ax, fx, y0 + TE, y1 - TE, z0, z1, TE, ops, ext=e, mat_ext=m)
    faixas(s, x0, x1, y0, y1, z0, z1)
    s.roof('duas_aguas', x0, x1, y0, y1, z1, pitch=35, overhang=.5, ridge_axis='y')
    s.gable_wall('x', fy0, x0, x1, z1, 35, TE, m)
    s.gable_wall('x', fy1, x0, x1, z1, 35, TE, m)
    # torre sineira sobre a frente (2,4 × 2,4) com sino e cruz
    tz0 = z1 + math.tan(math.radians(35)) * 4.0
    for (dx, dy) in ((-1.0, -1.0), (1.0, -1.0), (-1.0, 1.0), (1.0, 1.0)):
        s.box((dx, y0 + 1.2 + dy, tz0 + 1.2), (.3, .3, 2.4), m, bevel=.02, lod_max=1)
    s.box((0, y0 + 1.2, tz0 - .2), (2.4, 2.4, .5), m, bevel=.02, lod_max=1)
    s.box((0, y0 + 1.2, tz0 + 2.5), (2.6, 2.6, .2), 'concreto', bevel=.02, lod_max=1)
    s.roof('quatro_aguas', -1.3, 1.3, y0 - .1, y0 + 2.5, tz0 + 2.6, pitch=40, overhang=.15)
    s.box((0, y0 + 1.2, tz0 + 1.4), (.6, .6, .7), 'metal', bevel=.1, lod_max=1)                 # sino
    s.box((0, y0 + 1.2, tz0 + 4.4), (.1, .1, 1.2), 'metal', bevel=0, lod_max=1)
    s.box((0, y0 + 1.2, tz0 + 4.6), (.6, .1, .1), 'metal', bevel=0, lod_max=1)
    # interior: bancos, altar em degrau, sacristia atrás (porta lateral)
    for k in range(6):
        for x in (-2.0, 2.0):
            s.box((x, -4.6 + k * 1.3, z0 + .23), (2.6, .45, .46), 'madeira', col=True, bevel=.02, lod_max=1, interior=True)
    s.box((0, 4.2, z0 + .1), (x1 - x0 - .4, 2.0, .2), {'*': 'concreto', '+z': 'piso'}, col=True, bevel=.01)
    movel(s, (0, 4.4, z0 + .2 + .5), (2.0, .8, 1.0), 'reboco', top='madeira')
    s.wall('x', 5.4, x0 + TE, x1 - TE, z0, z0 + 3.0, TI, [porta(-2.4, .96)], interior=True)
    movel(s, (2.5, 6.4, z0 + .9), (2.0, .5, 1.8), 'madeira')
    s.loot_point((0, 4.4, z0 + 1.25), 'comum', 'altar')
    s.loot_point((2.5, 6.4, z0 + 1.0), 'incomum', 'sacristia')
    degraus(s, 'x', fy0, 0.0, 1.6, -1)
    degraus(s, 'y', fx1, 6.1, .96, 1)
    s.barrado = (1.0, v.get('barra', 'concreto'))


# --------------------------------------------------------------------------
# I04 — Delegacia (18 × 14 m, 2 andares): celas, sala de armas, pátio de viaturas
# --------------------------------------------------------------------------
def I04(s, v):
    s.floor = FH
    niv = niveis(2)
    x0, x1, y0, y1 = -9.0, 9.0, -7.0, 3.0              # prédio; pátio murado de y 3 a 7
    m = v.get('parede', 'reboco')
    xa, xb, ya = x0 + TE + .6, x0 + TE + .6 + 1.25, y0 + TE + 1.3
    piso_e_forro(s, x0, x1, y0, y1, niv[0], niv[0] + PD, forro=False)
    yb, furos = caixa_escada(s, xa, xb, ya, niv[:2])
    laje(s, x0, x1, y0, y1, niv[1], furo=furos[1])
    xh = xb + .6 + 1.1
    z0, z1 = niv[0], niv[0] + PD
    fachada(s, x0, x1, y0, y1, z0, z1, {'y0': [janela(xa + .55, 1.0, sill=1.3), porta(0.0, 1.6), janela(-3.5, 1.4, sill=1.0), janela(4.0, 1.4, sill=1.0), janela(7.0, 1.0, sill=1.3)],
                                       'y1': [porta(xa + .55, 1.0), porta(3.0, 1.2), janela(7.0, .6, sill=1.6, top=2.2)],
                                       'x0': [], 'x1': [janela(-4.0, 1.0, sill=1.6, top=2.3), janela(0.0, 1.0, sill=1.6, top=2.3)]}, m, grille=True)
    # térreo: recepção (frente), corredor (y −1.6..0), celas (x 3..9, y 0..3), sala de armas
    s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [porta(-1.8, 1.0)], interior=True)
    s.wall('x', -2.6, xh + TI / 2, x1 - TE, z0, z1, TI, [vao(0.0, 1.6), porta(6.0, .96)], interior=True)
    s.wall('x', -1.0, xh + TI / 2, x1 - TE, z0, z1, TI, [porta(-2.0, .96), porta(4.0, .96), porta(7.3, .96)], interior=True)
    s.wall('y', 2.4, -1.0, y1 - TE, z0, z1, TI, [], interior=True)
    s.wall('y', 5.6, -1.0, y1 - TE, z0, z1, TI, [], interior=True)
    s.wall('y', 3.0, y0 + TE, -2.6, z0, z1, TI, [], interior=True)
    # grades das celas (barras finas na frente das portas)
    if s.lod == 0:
        for xc in (4.0, 7.3):
            for k in range(-3, 4):
                if abs(k) > 1:
                    s.box((xc + k * .16, -1.0, z0 + 1.05), (.03, .03, 2.1), 'metal', bevel=0, lod_max=0)
    for xc in (4.0, 7.3):
        movel(s, (xc, 2.3, z0 + .22), (2.0, .8, .44), 'concreto', top='reboco_gasto')
        s.loot_point((xc, 2.3, z0 + .5), 'comum', 'cela')
    movel(s, (0.0, -4.2, z0 + .55), (4.0, .7, 1.1), 'madeira', top='concreto')
    for (x, y) in ((-3.0, -5.6), (5.0, -5.5)):
        movel(s, (x, y, z0 + .38), (1.4, .8, .76), 'madeira')
    s.loot_point((0.0, -4.2, z0 + 1.12), 'incomum', 'delegacia')
    # sala de armas (x xh..2.4, y −1..3): armários de aço
    for y in (.2, 1.4, 2.4):
        movel(s, (xh + .4, y, z0 + 1.0), (.5, 1.0, 2.0), 'metal')
    movel(s, (0.5, 2.5, z0 + .5), (2.4, .6, 1.0), 'metal')
    s.loot_point((xh + .4, 1.4, z0 + 1.2), 'raro', 'armas')
    s.loot_point((0.5, 2.5, z0 + 1.02), 'raro', 'armas')
    faixas(s, x0, x1, y0, y1, z0, z1 + PISO2)
    # andar de cima: escritórios e alojamento
    z0, z1 = niv[1], niv[1] + PD
    fachada(s, x0, x1, y0, y1, z0, z1, {'y0': [janela(xa + .55, 1.0)] + [janela(x, 1.4) for x in (-3.5, 0.0, 4.0, 7.0)],
                                       'y1': [janela(xa + .55, 1.0, sill=1.3), janela(-2.0, 1.4), janela(3.0, 1.2), janela(7.0, 1.2)],
                                       'x0': [], 'x1': [janela(-4.0, 1.2), janela(0.0, 1.2)]}, m, grille=True)
    s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [porta(yb + .6 if yb + .6 < y1 - .7 else -1.0, 1.0)], interior=True)
    s.wall('x', -1.6, xh + TI / 2, x1 - TE, z0, z1, TI, [porta(-1.5, .96), porta(5.5, .96)], interior=True)
    s.wall('y', 2.5, y0 + TE, -1.6, z0, z1, TI, [porta(-4.5, .96)], interior=True)
    s.wall('y', 3.4, -1.6, y1 - TE, z0, z1, TI, [], interior=True)
    for (x, y) in ((-2.0, -5.0), (0.5, -5.0), (6.0, -5.0)):
        movel(s, (x, y, z0 + .38), (1.4, .8, .76), 'madeira')
    movel(s, (x1 - .45, -3.5, z0 + .7), (.6, 1.0, 1.4), 'metal')
    for x in (5.0, 7.4):
        cama_z(s, x, 1.4, z0)
    s.loot_point((x1 - .45, -3.5, z0 + 1.42), 'incomum', 'arquivo')
    s.loot_point((6.0, -5.0, z0 + .8), 'comum', 'escritorio')
    s.loot_point((7.4, 1.4, z0 + .5), 'comum', 'alojamento')
    faixas(s, x0, x1, y0, y1, z0, z1)
    platibanda(s, x0, x1, y0, y1, niv[2], 1.0, m)
    letreiro(s, 0.0, y0 - .14, niv[1] - .3, 6.0)
    s.box((0.0, y0 - 1.0, niv[0] + 2.6), (4.0, 2.0, .12), 'concreto', bevel=.01, lod_max=1)
    s.box((8.6, y0 - .4, niv[2] + 2.5), (.08, .08, 5.0), 'metal', bevel=0, lod_max=1)                 # mastro
    degraus(s, 'x', y0 + TE / 2, 0.0, 1.6, -1)
    degraus(s, 'x', y1 - TE / 2, xa + .55, 1.0, 1)
    degraus(s, 'x', y1 - TE / 2, 3.0, 1.2, 1)
    # pátio de viaturas murado (y 3..7) com portão
    py1 = 7.0
    s.wall('y', x0 + .1, y1, py1, 0, 2.4, .2, [], ext=-1, mat_ext=m, mat_int=m, frames=False)
    s.wall('y', x1 - .1, y1, py1, 0, 2.4, .2, [{'c': 5.0, 'w': 3.2, 'sill': 0, 'top': 2.4}], ext=1, mat_ext=m, mat_int=m, frames=False)
    s.wall('x', py1 - .1, x0, x1, 0, 2.4, .2, [], ext=1, mat_ext=m, mat_int=m, frames=False)
    carcaca(s, -3.0, 5.0, 0.0, mat='reboco')
    carcaca(s, 2.5, 5.2, 0.0, mat='metal')
    s.loot_point((-3.0, 5.0, .9), 'incomum', 'viatura')
    s.barrado = (1.1, v.get('barra', 'concreto'))


MODELOS.update({'C02': C02, 'C03': C03, 'C04': C04, 'C05': C05, 'I03': I03, 'I04': I04})
