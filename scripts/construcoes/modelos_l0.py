# Lote L0: casas piloto R01 e R02. Depende de kit.py (executado antes).
import math

FH = .40      # piso acima do chão (o jogador sobe até 0,44 m)
PD = 2.80     # pé-direito
TE = .20      # parede externa
TI = .12      # parede interna


PORTA_MIN = .96   # o jogador tem raio de 0,42 m: vão menor que ~0,9 m não deixa passar


def porta(c, w=.9):
    return {'c': c, 'w': max(w, PORTA_MIN), 'sill': 0, 'top': 2.1}


def janela(c, w=1.2, sill=.95, top=2.15):
    return {'c': c, 'w': w, 'sill': sill, 'top': top}


def vao(c, w=2.0):
    # passagem larga sem porta (acima de 1,8 m o jogo não cria folha)
    return {'c': c, 'w': w, 'sill': 0, 'top': 2.3}


def piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='piso', forro=True):
    s.box(((x0 + x1) / 2, (y0 + y1) / 2, z0 / 2), (x1 - x0 + .1, y1 - y0 + .1, z0),
          {'*': 'concreto', '+z': piso}, col=True, bevel=.02)
    if forro:
        s.box(((x0 + x1) / 2, (y0 + y1) / 2, z1 + .06), (x1 - x0 - .02, y1 - y0 - .02, .12),
              {'*': 'interno', '-z': 'reboco'}, lod_max=1, bevel=0, interior=True)


def faixas(s, x0, x1, y0, y1, z0, z1, mat_base='concreto', mat_cornija='concreto'):
    """Rodapé de concreto e cornija no topo da parede externa (saliências de 3–5 cm)."""
    for (ax, fixed, a0, a1, ext) in (('x', y0 + TE / 2, x0, x1, -1), ('x', y1 - TE / 2, x0, x1, 1), ('y', x0 + TE / 2, y0, y1, -1), ('y', x1 - TE / 2, y0, y1, 1)):
        e = .035
        L = a1 - a0 + 2 * e
        if ax == 'x':
            s.box(((a0 + a1) / 2, fixed + ext * TE / 2, z1 - .08), (L + .04, .06 + 2 * e, .16), mat_cornija, lod_max=1, bevel=.01)
        else:
            s.box((fixed + ext * TE / 2, (a0 + a1) / 2, z1 - .08), (.06 + 2 * e, L + .04, .16), mat_cornija, lod_max=1, bevel=.01)
    # cunhais: pilaretes salientes nas quatro quinas
    for x in (x0, x1):
        for y in (y0, y1):
            s.box((x, y, (z0 + z1) / 2), (.34, .34, z1 - z0 - .1), mat_cornija, lod_max=1, bevel=.012)


def movel(s, c, sz, mat='madeira', col=True, top=None):
    m = mat if top is None else {'*': mat, '+z': top}
    s.box(c, sz, m, lod_max=0, bevel=.01, col=col and sz[2] > .44, interior=True)


def cama(s, x, y, rot=False):
    w, d = (.95, 2.0) if not rot else (2.0, .95)
    movel(s, (x, y, FH + .22), (w, d, .44), 'madeira', top='reboco_gasto')


# --------------------------------------------------------------------------
# R01 — Casa térrea de alvenaria (8 × 10 m) com quintal murado
# --------------------------------------------------------------------------
def R01(s, v):
    s.floor = FH
    z0, z1 = FH, FH + PD
    x0, x1, y0, y1 = -4.0, 4.0, -5.0, 5.0
    ext = v.get('parede', 'reboco')
    s.barrado = (1.25, v.get('barra', 'reboco_gasto'))
    piso_e_forro(s, x0, x1, y0, y1, z0, z1)
    # paredes externas (linha central a TE/2 da face)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, z1, TE, [porta(-2.4, 1.0), janela(-0.4, 1.4), janela(2.3, 1.2, sill=1.1)],
           ext=-1, mat_ext=ext, shutters=True, broken=(2,))
    s.wall('x', fy1, x0, x1, z0, z1, TE, [janela(-2.2), janela(0.2, .6, sill=1.6, top=2.2), janela(2.4)],
           ext=1, mat_ext=ext, shutters=True)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(-2.6), janela(2.8)], ext=-1, mat_ext=ext, shutters=True)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [janela(-2.6, 1.0, sill=1.1), porta(0.2, .9), janela(2.8)],
           ext=1, mat_ext=ext, shutters=True, broken=(0,))
    faixas(s, x0, x1, y0, y1, z0, z1)
    # paredes internas
    s.wall('x', -.4, x0 + TE, x1 - TE, z0, z1, TI, [vao(-1.6), porta(2.2, .9)], interior=True)
    s.wall('x', .8, x0 + TE, x1 - TE, z0, z1, TI, [porta(-1.4, .9), porta(.2, .8), porta(2.0, .9)], interior=True)
    s.wall('y', .6, y0 + TE, -.4 - TI / 2, z0, z1, TI, [vao(-2.6, 2.0)], interior=True)
    s.wall('y', -.6, .8 + TI / 2, y1 - TE, z0, z1, TI, [], interior=True)
    s.wall('y', 1.0, .8 + TI / 2, y1 - TE, z0, z1, TI, [], interior=True)
    # azulejo do banheiro e da cozinha (placas finas sobre o piso)
    s.box((.2, 2.9, z0 + .005), (1.45, 3.9, .01), 'azulejo', lod_max=0, bevel=0, interior=True)
    # telhado de duas águas com oitões na frente e no fundo
    pitch = 28
    s.roof('duas_aguas', x0, x1, y0, y1, z1, pitch=pitch, overhang=.55, ridge_axis='y')
    s.gable_wall('x', fy0, x0, x1, z1, pitch, TE, ext)
    s.gable_wall('x', fy1, x0, x1, z1, pitch, TE, ext)
    # chaminé de tijolo saindo do telhado (cozinha)
    s.box((2.6, -3.0, z1 + 1.35), (.55, .55, 2.7), 'tijolo', lod_max=2, bevel=.01)
    s.box((2.6, -3.0, z1 + 2.74), (.65, .65, .08), 'concreto', lod_max=1, bevel=0)
    # degraus das portas
    s.box((-2.4, y0 - .25, .1), (1.2, .5, .2), 'concreto', col=True, bevel=.01)
    s.box((x1 + .25, .2, .1), (.5, 1.1, .2), 'concreto', col=True, bevel=.01)
    # móveis
    movel(s, (3.45, -3.1, FH + .45), (.6, 2.6, .9), 'madeira', top='concreto')         # bancada da cozinha
    movel(s, (1.6, -4.55, FH + .9), (1.2, .4, 1.8), 'madeira')                         # armário
    movel(s, (-1.8, -2.4, FH + .38), (1.4, .8, .76), 'madeira')                        # mesa da sala
    movel(s, (-3.4, -1.6, FH + .4), (.8, 1.9, .8), 'reboco_gasto', col=True)           # sofá
    cama(s, -2.9, 3.6)
    movel(s, (-1.1, 4.5, FH + .95), (.9, .55, 1.9), 'madeira')                         # guarda-roupa
    cama(s, 3.2, 3.5)
    movel(s, (1.6, 4.55, FH + .4), (.9, .45, .8), 'madeira')                           # cômoda
    movel(s, (-.15, 4.55, FH + .4), (.5, .4, .8), 'azulejo', col=False)                 # pia do banheiro
    s.loot_point((3.45, -3.1, FH + .92), 'comum', 'cozinha')
    s.loot_point((1.6, -4.55, FH + .5), 'comum', 'cozinha')
    s.loot_point((-1.1, 4.3, FH + .3), 'comum', 'quarto')
    s.loot_point((-.15, 4.45, FH + .82), 'incomum', 'banheiro')
    s.loot_point((1.6, 4.4, FH + .82), 'comum', 'quarto')


# --------------------------------------------------------------------------
# R02 — Casa com varanda frontal (10 × 12 m + varanda de 2,6 m), telhado de 4 águas
# --------------------------------------------------------------------------
def R02(s, v):
    s.floor = FH
    z0, z1 = FH, FH + 2.9
    x0, x1, y0, y1 = -5.0, 5.0, -6.0, 6.0
    py0 = -8.6
    ext = v.get('parede', 'reboco')
    s.barrado = (1.2, v.get('barra', 'tijolo'))
    piso_e_forro(s, x0, x1, y0, y1, z0, z1)
    # piso da varanda
    s.box((0, (py0 + y0) / 2, z0 / 2), (x1 - x0 + .1, y0 - py0, z0), {'*': 'concreto', '+z': 'calcada'}, col=True, bevel=.02)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, z1, TE, [janela(-3.4, 1.6), porta(-1.0, 1.0), janela(3.0, 1.4, sill=1.1)],
           ext=-1, mat_ext=ext, grille=True)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [janela(-3.2), janela(-.6, .6, sill=1.6, top=2.2), janela(2.6, 1.4)],
           ext=1, mat_ext=ext, grille=True, broken=(2,))
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(-3.2), janela(3.2)], ext=-1, mat_ext=ext, grille=True)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [janela(-3.2, 1.0, sill=1.1), porta(.1, .9), janela(3.2)],
           ext=1, mat_ext=ext, grille=True)
    faixas(s, x0, x1, y0, y1, z0, z1)
    # internas
    s.wall('x', -.5, x0 + TE, x1 - TE, z0, z1, TI, [vao(-2.0), porta(3.0, .9)], interior=True)
    s.wall('x', .7, x0 + TE, x1 - TE, z0, z1, TI, [porta(-3.0, .9), porta(-.6, .8), porta(2.0, .9)], interior=True)
    s.wall('y', 1.0, y0 + TE, -.5 - TI / 2, z0, z1, TI, [vao(-3.0)], interior=True)
    s.wall('y', -1.6, .7 + TI / 2, y1 - TE, z0, z1, TI, [], interior=True)
    s.wall('y', .4, .7 + TI / 2, y1 - TE, z0, z1, TI, [], interior=True)
    s.box((-.6, 3.3, z0 + .005), (1.85, 5.0, .01), 'azulejo', lod_max=0, bevel=0, interior=True)
    s.box((2.9, -3.2, z0 + .005), (3.7, 5.2, .01), 'azulejo', lod_max=0, bevel=0, interior=True)
    # varanda: pilares, mureta e forro
    for x in (-4.85, -2.2, .2, 4.85):
        s.box((x, py0 + .15, z0 + (z1 - z0) / 2), (.26, .26, z1 - z0), {'*': ext}, col=True, bevel=.015)
        s.box((x, py0 + .15, z0 + .06), (.36, .36, .12), 'concreto', lod_max=1, bevel=.01)
        s.box((x, py0 + .15, z1 - .08), (.34, .34, .14), 'concreto', lod_max=1, bevel=.01)
    for a, b in ((-4.85, -2.2), (.2, 4.85)):
        s.box(((a + b) / 2, py0 + .15, z0 + .45), (b - a - .26, .16, .9), {'*': ext, '+z': 'concreto'}, col=True, bevel=.01)
    for y in (-6.0 - .1,):
        pass
    for x in (-4.85, 4.85):
        s.box((x, (py0 + y0) / 2 + .1, z0 + .45), (.16, y0 - py0 - .4, .9), {'*': ext, '+z': 'concreto'}, col=True, bevel=.01)
    s.box((0, (py0 + y0) / 2, z1 + .03), (x1 - x0, y0 - py0, .06), {'*': 'madeira'}, lod_max=1, bevel=0)
    # telhado de quatro águas sobre casa e varanda
    s.roof('quatro_aguas', x0, x1, py0, y1, z1, pitch=26, overhang=.6, ridge_axis='y')
    # degraus
    s.box((-1.0, py0 - .25, .1), (2.2, .5, .2), 'concreto', col=True, bevel=.01)
    s.box((x1 + .25, .1, .1), (.5, 1.1, .2), 'concreto', col=True, bevel=.01)
    # móveis
    movel(s, (4.45, -3.2, FH + .45), (.6, 3.0, .9), 'madeira', top='concreto')
    movel(s, (1.35, -1.3, FH + .9), (.4, 1.2, 1.8), 'madeira')
    movel(s, (-2.6, -3.0, FH + .38), (1.6, .9, .76), 'madeira')
    movel(s, (-4.45, -2.0, FH + .4), (.8, 2.0, .8), 'reboco_gasto')
    movel(s, (-4.55, -4.6, FH + .5), (.45, 1.6, 1.0), 'madeira')                       # estante
    cama(s, -3.6, 4.4)
    movel(s, (-2.2, 5.55, FH + .95), (.9, .55, 1.9), 'madeira')
    cama(s, 3.0, 4.6)
    cama(s, 1.4, 4.6)
    movel(s, (4.45, 2.0, FH + .95), (.55, 1.2, 1.9), 'madeira')
    movel(s, (-.6, 5.55, FH + .4), (.5, .4, .8), 'azulejo', col=False)
    s.loot_point((4.45, -3.2, FH + .92), 'comum', 'cozinha')
    s.loot_point((1.35, -1.3, FH + .5), 'comum', 'cozinha')
    s.loot_point((-4.55, -4.6, FH + 1.02), 'comum', 'sala')
    s.loot_point((-2.2, 5.3, FH + .3), 'comum', 'quarto')
    s.loot_point((4.2, 2.0, FH + .3), 'incomum', 'quarto')
    s.loot_point((-.6, 5.45, FH + .82), 'incomum', 'banheiro')


MODELOS = {'R01': R01, 'R02': R02}
