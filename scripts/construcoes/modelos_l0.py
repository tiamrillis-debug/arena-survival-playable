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


def mesa4(s, x, y, grupo, mesa='K01', v=None, estado=None, z=None, cad=4, giro=0):
    """Mesa com cadeiras K02 em volta (mesa ao longo de X; giro 90 a deixa ao longo de Y)."""
    s.mov(mesa, x, y, giro, z=z, grupo=grupo, v=v, estado=estado)
    pos = [(-.3, -.7, 180), (.3, -.7, 180), (-.3, .7, 0), (.3, .7, 0)][:cad]
    for dx, dy, g in pos:
        if giro in (90, -90):
            dx, dy, g = -dy, dx, g + 90
        s.mov('K02', x + dx, y + dy, g, z=z, grupo=grupo, v=v, estado=estado)


_FUNDO = {}


def _fundo(ident):
    """Quanto o móvel avança para trás (+Y) da origem, lido de assets/moveis/moveis.json."""
    if not _FUNDO:
        import json as _j, os as _o
        cam = globals().get('MOVEIS_JSON') or _o.environ.get('MOVEIS_JSON') or _o.path.join(
            _o.environ.get('ARENA_REPO', _o.getcwd()), 'prototype', 'assets', 'moveis', 'moveis.json')
        for k, it in _j.load(open(cam, encoding='utf-8'))['moveis'].items():
            _FUNDO[k] = it['caixa'][4]
    return _FUNDO[ident]


def encosta(s, ident, lado, face, pos, **kw):
    """Móvel com as costas na parede: lado 'n' (parede em +Y), 's' (−Y), 'l' (+X) ou 'o' (−X);
    face = coordenada da face da parede; pos = posição ao longo da parede."""
    f = _fundo(ident) + .01
    if lado == 'n':
        s.mov(ident, pos, face - f, 0, **kw)
    elif lado == 's':
        s.mov(ident, pos, face + f, 180, **kw)
    elif lado == 'o':
        s.mov(ident, face + f, pos, 90, **kw)
    else:
        s.mov(ident, face - f, pos, -90, **kw)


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
    # móveis do kit de mobília (scripts/moveis); cada cômodo sai arrumado ou revirado
    s.comodo('sala', -3.8, -4.8, .54, -.46)
    s.comodo('cozinha', .66, -4.8, 3.8, -.46)
    s.comodo('corredor', -3.8, -.34, 3.8, .74)
    s.comodo('quarto1', -3.8, .86, -.66, 4.8)
    s.comodo('banheiro', -.54, .86, .94, 4.8)
    s.comodo('quarto2', 1.06, .86, 3.8, 4.8)
    # sala: sofá na parede da esquerda, TV na frente dele, mesa de centro
    s.mov('S01', -3.36, -3.3, 90, grupo='sala', cor='mostarda', v=0)
    s.mov('S01', -3.36, -3.3, 90, grupo='sala', cor='verde', v=1)
    s.mov('S03', .315, -4.2, -90, grupo='sala')
    s.mov('S04', -2.6, -3.3, 90, grupo='sala', v=0)
    s.mov('S07', -2.2, -3.3, 90, grupo='sala', v=1)
    s.mov('S08', -3.55, -4.55, 0, grupo='sala')
    s.mov('S02', -3.3, -1.0, 0, grupo='sala', cor='vinho', v=1)
    s.mov('D01', -3.79, -1.2, 90, grupo='sala', v=0)
    s.mov('D02', -.4, -4.79, 180, grupo='sala', cor='creme')
    s.mov('D03', -1.6, -2.4, 0, grupo='sala', estado='r')
    # cozinha: pia, fogão e geladeira na parede da direita, mesa no meio
    s.mov('K05', 3.52, -3.9, -90, grupo='cozinha')
    s.mov('K06', 3.63, -3.9, -90, grupo='cozinha')
    s.mov('K03', 3.5, -1.9, -90, grupo='cozinha')
    s.mov('K04', 3.47, -1.05, -90, grupo='cozinha')
    s.mov('K01', 1.7, -2.6, 0, grupo='cozinha')
    for x, y, g in ((1.4, -3.3, 180), (2.0, -3.3, 180), (1.4, -1.9, 0), (2.0, -1.9, 0)):
        s.mov('K02', x, y, g, grupo='cozinha')
    s.mov('D05', 1.9, -2.5, 0, z=FH + .76, grupo='cozinha', v=1)
    s.mov('D06', 3.5, -.75, 0, grupo='corredor', v=0)
    # quarto do casal
    s.mov('Q01', -2.5, 3.76, 0, grupo='quarto1', cor='vinho', v=0)
    s.mov('Q01', -2.5, 3.76, 0, grupo='quarto1', cor='azul', v=1)
    s.mov('Q08', -1.5, 4.58, 0, grupo='quarto1')
    s.mov('Q05', -3.51, 1.55, 90, grupo='quarto1')
    s.mov('Q07', -.885, 2.0, -90, grupo='quarto1')
    s.mov('D02', -2.2, 4.79, 0, grupo='quarto1', cor='rosa', v=1)
    s.mov('D03', -2.4, 2.0, 0, grupo='quarto1', estado='r')
    # banheiro
    s.mov('W03', .49, 4.35, 0, grupo='banheiro')
    s.mov('W01', -.21, 3.3, 90, grupo='banheiro')
    s.mov('W02', -.31, 2.2, 90, grupo='banheiro')
    s.mov('W04', -.47, 2.2, 90, grupo='banheiro')
    # quarto das crianças (duas camas) ou de hóspedes (casal e cômoda)
    s.mov('Q02', 3.3, 3.76, 0, grupo='quarto2', cor='azul', v=0)
    s.mov('Q02', 1.6, 3.76, 0, grupo='quarto2', cor='verde', v=0)
    s.mov('Q01', 2.5, 3.76, 0, grupo='quarto2', cor='mostarda', v=1)
    s.mov('Q08', 3.52, 4.58, 0, grupo='quarto2', v=1)
    s.mov('Q05', 3.3, 1.15, 180, grupo='quarto2')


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
    # móveis do kit de mobília (scripts/moveis); cada cômodo sai arrumado ou revirado
    s.comodo('sala', -4.8, -5.8, .94, -.56)
    s.comodo('cozinha', 1.06, -5.8, 4.8, -.56)
    s.comodo('corredor', -4.8, -.44, 4.8, .64)
    s.comodo('quarto1', -4.8, .76, -1.66, 5.8)
    s.comodo('banheiro', -1.54, .76, .34, 5.8)
    s.comodo('quarto2', .46, .76, 4.8, 5.8)
    s.comodo('varanda', -4.8, -8.4, 4.8, -6.2)
    # sala de estar e de jantar
    s.mov('S01', -4.36, -4.4, 90, grupo='sala', cor='verde', v=0)
    s.mov('S01', -4.36, -4.4, 90, grupo='sala', cor='vinho', v=1)
    s.mov('S04', -3.4, -4.4, 90, grupo='sala')
    s.mov('S07', -3.2, -4.4, 90, grupo='sala', cor='azul', v=1)
    s.mov('S03', .715, -4.9, -90, grupo='sala')
    s.mov('S06', -4.575, -1.95, 90, grupo='sala', v=0)
    s.mov('S05', -4.63, -1.95, 90, grupo='sala', v=1)
    s.mov('S02', -3.6, -1.0, 0, grupo='sala', cor='mostarda')
    s.mov('S08', -4.5, -5.5, 0, grupo='sala')
    s.mov('K01', -2.3, -2.8, 0, grupo='sala')
    for x, y, g in ((-2.6, -3.5, 180), (-2.0, -3.5, 180), (-2.6, -2.1, 0), (-2.0, -2.1, 0)):
        s.mov('K02', x, y, g, grupo='sala')
    s.mov('D01', -4.79, -.95, 90, grupo='sala', v=1)
    s.mov('D02', -3.4, -5.79, 180, grupo='sala', cor='creme')
    s.mov('D03', -1.6, -4.6, 0, grupo='sala', estado='r')
    # cozinha
    s.mov('K05', 4.52, -4.9, -90, grupo='cozinha')
    s.mov('K06', 4.63, -4.9, -90, grupo='cozinha')
    s.mov('K03', 4.5, -1.9, -90, grupo='cozinha')
    s.mov('K04', 4.47, -1.0, -90, grupo='cozinha')
    s.mov('K01', 2.4, -3.4, 90, grupo='cozinha', v=1)
    s.mov('K02', 2.4, -2.55, 0, grupo='cozinha', v=1)
    s.mov('D05', 1.4, -5.5, 0, grupo='cozinha', v=0)
    # quarto 1
    s.mov('Q01', -3.25, 4.76, 0, grupo='quarto1', cor='rosa')
    s.mov('Q08', -2.25, 5.58, 0, grupo='quarto1')
    s.mov('Q05', -4.51, 1.6, 90, grupo='quarto1')
    s.mov('Q07', -1.885, 2.2, -90, grupo='quarto1')
    s.mov('D03', -3.2, 2.6, 0, grupo='quarto1', estado='r')
    # banheiro
    s.mov('W03', -.11, 5.35, 0, grupo='banheiro')
    s.mov('W01', -1.21, 4.0, 90, grupo='banheiro')
    s.mov('W02', -1.31, 2.6, 90, grupo='banheiro')
    s.mov('W04', -1.47, 2.6, 90, grupo='banheiro')
    # quarto 2 (casal)
    s.mov('Q01', 3.85, 4.76, 0, grupo='quarto2', cor='azul', v=0)
    s.mov('Q02', 4.3, 4.74, 0, grupo='quarto2', cor='verde', v=1)
    s.mov('Q02', 3.0, 4.74, 0, grupo='quarto2', cor='vinho', v=1)
    s.mov('Q08', 2.65, 5.58, 0, grupo='quarto2', v=0)
    s.mov('Q06', 3.9, 1.05, 180, grupo='quarto2')
    s.mov('Q07', .685, 3.5, 90, grupo='quarto2')
    s.mov('D02', 2.6, 5.79, 0, grupo='quarto2', cor='azul_claro')
    # varanda
    s.mov('S02', -3.6, -7.3, 0, grupo='varanda', cor='verde')
    s.mov('S02', -2.6, -7.3, 0, grupo='varanda', cor='mostarda', v=0)
    s.mov('D06', 4.3, -7.9, 0, grupo='varanda')


MODELOS = {'R01': R01, 'R02': R02}
