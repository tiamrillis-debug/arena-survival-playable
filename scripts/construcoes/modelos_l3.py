# Lote L3: R12, R13, R14, C01 e C06. Depende de kit.py, modelos_l0.py, modelos_l1.py e
# modelos_l2.py (executados antes, no mesmo namespace).
import math


def viga(s, p0, p1, w, h, mat, lod_max=1):
    """Peça inclinada (viga, caibro, chapa caída) entre dois pontos 3D, largura w e espessura h."""
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    L = math.hypot(dx, dy) or 1e-6
    nx, ny = -dy / L * w / 2, dx / L * w / 2
    face = [(p0[0] + nx, p0[1] + ny, p0[2]), (p1[0] + nx, p1[1] + ny, p1[2]),
            (p1[0] - nx, p1[1] - ny, p1[2]), (p0[0] - nx, p0[1] - ny, p0[2])]
    s.poly_prism([face], mat, mat, mat, h, lod_max=lod_max)


def entulho(s, x, y, z, n=4, r=1.0, mats=('tijolo', 'escuro', 'reboco_gasto'), seed=0):
    """Monte de entulho: blocos baixos espalhados (sem colisão nos pequenos)."""
    k = seed
    for i in range(n):
        k = (k * 1103515245 + 12345) & 0x7fffffff
        a = (k % 628) / 100
        d = r * ((k >> 8) % 100) / 100
        sz = .25 + ((k >> 4) % 40) / 100
        s.box((x + math.cos(a) * d, y + math.sin(a) * d, z + sz * .3), (sz * 1.4, sz, sz * .6), mats[i % len(mats)], bevel=.04, lod_max=0)
    s.box((x, y, z + .25), (r * 1.2, r * 1.0, .5), mats[0], col=True, bevel=.15, lod_max=1)


def fuligem(s, axis, fixed, c, w, z, ext, h=1.0):
    """Mancha de fuligem acima de uma abertura (fogo saindo pela janela)."""
    o = ext * (TE / 2 + .012)
    if axis == 'x':
        s.quad([(c - w / 2 - .1, fixed + o, z), (c + w / 2 + .1, fixed + o, z), (c + w / 2 + .3, fixed + o, z + h), (c - w / 2 - .3, fixed + o, z + h)], 'escuro', lod_max=1)
    else:
        s.quad([(fixed + o, c - w / 2 - .1, z), (fixed + o, c + w / 2 + .1, z), (fixed + o, c + w / 2 + .3, z + h), (fixed + o, c - w / 2 - .3, z + h)], 'escuro', lod_max=1)


def platibanda(s, x0, x1, y0, y1, z, h, mat):
    s.box(((x0 + x1) / 2, (y0 + y1) / 2, z + .1), (x1 - x0 + .06, y1 - y0 + .06, .2), {'*': 'concreto', '-z': 'reboco'}, bevel=0)
    L, W = x1 - x0 + .06, y1 - y0 + .06
    for (c, sz) in ((((x0 + x1) / 2, y0, z + h / 2), (L, .2, h)), (((x0 + x1) / 2, y1, z + h / 2), (L, .2, h)),
                    ((x0, (y0 + y1) / 2, z + h / 2), (.2, W, h)), ((x1, (y0 + y1) / 2, z + h / 2), (.2, W, h))):
        s.box(c, sz, {'*': mat, '+z': 'concreto'}, bevel=.01)


def prateleira(s, x, y, comp, eixo='y', alt=1.8, prof=.45, mat='metal'):
    sz = (prof, comp, alt) if eixo == 'y' else (comp, prof, alt)
    s.box((x, y, FH + alt / 2), sz, mat, col=True, bevel=.01, lod_max=1, interior=True)
    if s.lod == 0:
        for k in range(1, 4):
            z = FH + alt * k / 4
            szp = (prof + .06, comp, .03) if eixo == 'y' else (comp, prof + .06, .03)
            s.box((x, y, z), szp, 'madeira', bevel=0, lod_max=0, interior=True)


# --------------------------------------------------------------------------
# R12 — Casa queimada (9 × 10 m): telhado caído, vigas carbonizadas, cobertura parcial
# --------------------------------------------------------------------------

def degraus(s, ax, fixed, c, w, ext, alto=None, n=2, mat='concreto'):
    """Degraus na frente de uma porta externa: cada um sobe até 1/(n+1) da altura do piso
    e desce até 0,5 m abaixo da origem (cobre terreno um pouco mais baixo)."""
    alto = FH if alto is None else alto
    for i in range(n):
        top = alto * (n - i) / (n + 1)
        d = fixed + ext * (TE / 2 + .175 + i * .35)
        cz, hz = (top - .5) / 2, top + .5
        if ax == 'x':
            s.box((c, d, cz), (w + .4, .35, hz), {'*': mat, '+z': mat}, col=True, bevel=.01)
        else:
            s.box((d, c, cz), (.35, w + .4, hz), {'*': mat, '+z': mat}, col=True, bevel=.01)


def R12(s, v):
    s.floor = FH
    z0, z1 = FH, FH + 2.7
    x0, x1, y0, y1 = -4.5, 4.5, -5.0, 5.0
    m = v.get('parede', 'reboco_gasto')
    s.box((0, 0, z0 / 2), (x1 - x0 + .1, y1 - y0 + .1, z0), {'*': 'concreto', '+z': 'escuro'}, col=True, bevel=.02)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    kw = dict(mat_ext=m, mat_int='escuro', shutters=False)
    of = [porta(-2.4, 1.0), janela(1.0, 1.2), janela(3.2, 1.0)]
    s.wall('x', fy0, x0, x1, z0, z1, TE, of, ext=-1, broken=(1, 2), **kw)
    s.wall('x', fy1, x0, x1, z0, z1 - .9, TE, [janela(-2.0, 1.2, top=1.8), porta(2.4, 1.0)], ext=1, broken=(0,), **kw)
    degraus(s, 'x', fy0, -2.4, 1.0, -1)
    degraus(s, 'x', fy1, 2.4, 1.0, 1)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(-2.0, 1.2), janela(2.4, 1.2)], ext=-1, broken=(0, 1), **kw)
    s.wall('y', fx1, y0 + TE, 1.0, z0, z1, TE, [janela(-2.5, 1.0)], ext=1, broken=(0,), **kw)
    s.wall('y', fx1, 1.0, y1 - TE, z0, z0 + 1.3, TE, [], ext=1, **kw)        # parede que desabou em parte
    s.wall('x', .4, x0 + TE, x1 - TE, z0, z1 - .3, TI, [porta(-2.6, .9), vao(1.6, 1.4)], interior=True, mat_int='escuro')
    s.wall('y', -.6, .4, y1 - TE, z0, z1 - 1.2, TI, [porta(2.6, .9)], interior=True, mat_int='escuro')
    for (ax, fx, c, w, z, e) in (('x', fy0, 1.0, 1.2, z0 + 2.15, -1), ('x', fy0, 3.2, 1.0, z0 + 2.15, -1), ('y', fx0, -2.0, 1.2, z0 + 2.15, -1),
                                 ('y', fx0, 2.4, 1.2, z0 + 2.15, -1), ('x', fy0, -2.4, 1.0, z0 + 2.1, -1)):
        fuligem(s, ax, fx, c, w, z, e, h=z1 - z)
    # metade do telhado ainda de pé (água da frente), a outra caiu
    pitch = 30
    tan = math.tan(math.radians(pitch))
    zr = z1 + (x1 - x0) / 2 * tan
    ov = .4
    frente = [[(x0 - ov, y0 - ov, z1 - ov * tan), (0, y0 - ov, zr), (0, 1.0, zr), (x0 - ov, 1.0, z1 - ov * tan)]]
    s.poly_prism(frente, 'telha', 'escuro', 'escuro', .16)
    s.box((0, 0, zr - .12), (.18, y1 - y0 + .6, .22), 'escuro', bevel=.03)                      # cumeeira queimada
    s.gable_wall('x', fy0, x0, x1, z1, pitch, TE, m)
    for k in range(5):                                                                         # caibros nus
        y = 1.6 + k * .8
        viga(s, (x0 + .1, y, z1 + .05), (0, y, zr - .05), .1, .12, 'escuro', lod_max=1)
        if k % 2 == 0:
            viga(s, (0, y, zr - .05), (x1 - .2, y, z1 - .3 - k * .2), .1, .12, 'escuro', lod_max=1)
    # caibros e telhas caídos dentro da casa
    viga(s, (1.0, -1.0, z0 + .05), (3.8, .2, z1 - .4), .14, .14, 'escuro')
    viga(s, (-.2, 2.2, z0 + .05), (3.2, 4.4, z0 + 1.6), .14, .14, 'escuro')
    s.poly_prism([[(.6, 1.6, z0 + .05), (3.4, 1.6, z0 + 1.3), (3.4, 4.2, z0 + 1.3), (.6, 4.2, z0 + .05)]], 'telha', 'escuro', 'escuro', .1, lod_max=1)
    entulho(s, 2.6, 3.0, z0, n=7, r=1.1, seed=3)
    entulho(s, -3.0, 3.6, z0, n=5, r=.8, seed=9)
    entulho(s, x1 + .9, 3.0, 0, n=6, r=1.0, seed=5)                                             # parede caída para fora
    # móveis carbonizados (scripts/moveis)
    s.comodo('sala', -4.3, -4.8, 4.3, .34)
    s.comodo('quarto', -4.3, .46, -.66, 4.8)
    s.mov('D10_s', -3.86, -1.8, 90, grupo='sala')
    s.mov('D10_a', -4.01, -4.0, 90, grupo='sala')
    s.mov('K05', 3.6, -4.52, 180, grupo='sala')
    s.mov('D09', 1.2, -2.6, 0, grupo='sala')
    s.mov('D09', -1.5, -1.0, 0, grupo='sala', v=1)
    s.mov('D10', -1.7, 3.75, 0, grupo='quarto')
    s.mov('D09', -3.4, 1.4, 0, grupo='quarto', v=0)
    s.box((-2.4, y0 - .3, .1), (1.4, .6, .2), 'concreto', col=True, bevel=.01)
    s.barrado = (1.0, 'escuro')


# --------------------------------------------------------------------------
# R13 — Casa de palafita (7 × 8 m) sobre estacas, com deque e escada
# --------------------------------------------------------------------------
def R13(s, v):
    PF = 1.5                     # piso acima do nível da água (origem = nível da água)
    s.floor = PF
    z0, z1 = PF, PF + 2.5
    x0, x1, y0, y1 = -3.5, 3.5, -4.0, 4.0
    dy0 = -7.0                   # deque na frente (−y), virado para a margem
    m = v.get('parede', 'madeira_pintada')
    # estacas (entram 1,6 m abaixo da água)
    for x in (x0 + .15, 0, x1 - .15):
        for y in (y0 + .15, 0, y1 - .15, dy0 + .2, (dy0 + y0) / 2):
            s.box((x, y, (PF - .12 - 1.6) / 2), (.22, .22, PF - .12 + 1.6), 'madeira', col=True, bevel=.04)
    s.box((0, (dy0 + y1) / 2, PF - .06), (x1 - x0 + .3, y1 - dy0, .12), {'*': 'madeira', '+z': 'madeira'}, col=True, bevel=.01)
    for x in (x0 + .15, x1 - .15):                                                                # vigas
        s.box((x, (dy0 + y1) / 2, PF - .22), (.18, y1 - dy0, .2), 'madeira', bevel=.02, lod_max=1)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    kw = dict(mat_ext=m, mat_int='madeira', shutters=True)
    s.wall('x', fy0, x0, x1, z0, z1, TE, [porta(-1.2, .96), janela(1.4, 1.0)], ext=-1, **kw)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [janela(0, 1.2)], ext=1, **kw)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(-1.4, .9), janela(2.0, .9)], ext=-1, **kw)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [janela(1.0, .9)], ext=1, **kw)
    s.wall('x', .8, x0 + TE, x1 - TE, z0, z1, TI, [porta(-1.6, .96)], interior=True, mat_int='madeira')
    pitch = 22
    s.roof('duas_aguas', x0, x1, y0 - 1.6, y1, z1, pitch=pitch, overhang=.4, ridge_axis='y', mat='metal', gutters=False)
    s.gable_wall('x', fy0, x0, x1, z1, pitch, TE, m)
    s.gable_wall('x', fy1, x0, x1, z1, pitch, TE, m)
    for x in (x0 + .15, x1 - .15):
        s.box((x, y0 - 1.5, z0 + (z1 - z0) / 2), (.16, .16, z1 - z0), 'madeira', col=True, bevel=.03)
    # guarda-corpo do deque (aberto na escada)
    for (a, b) in ((x0, -1.0), (1.0, x1)):
        s.box(((a + b) / 2, dy0 + .1, z0 + .9), (b - a, .06, .06), 'madeira', bevel=0, lod_max=1)
        if s.lod == 0:
            s.cols.append((((a + b) / 2, dy0 + .1, z0 + .55), (b - a, .08, 1.1), None))
    for x in (x0 + .05, x1 - .05):
        s.box((x, (dy0 + y0) / 2, z0 + .9), (.06, y0 - dy0, .06), 'madeira', bevel=0, lod_max=1)
        if s.lod == 0:
            s.cols.append(((x, (dy0 + y0) / 2, z0 + .55), (.08, y0 - dy0, 1.1), None))
    # escada do deque até a margem (desce do nível do piso até 0,2 acima da água)
    n = round((PF - .2) / .18)
    rise = (PF - .2) / n
    for i in range(n):
        top = PF - rise * (i + 1)
        s.box((0, dy0 - (i + .5) * .3, (top - .3) / 2), (1.8, .3, top + .3), {'*': 'madeira', '+z': 'madeira'}, col=True, bevel=.01)
    # barco virado, varas e redes
    s.poly_prism([[(-2.6, dy0 + 1.0, z0 + .35), (-1.4, dy0 + 1.0, z0 + .35), (-1.4, dy0 + 3.6, z0 + .35), (-2.6, dy0 + 3.6, z0 + .35)]], 'madeira_pintada', 'madeira', 'madeira', .3, lod_max=1)
    for k in range(3):
        viga(s, (2.6 + k * .15, dy0 + .4, z0 + .1), (2.9 + k * .15, dy0 + .5, z0 + 2.4), .04, .04, 'madeira', lod_max=0)
    s.loot_point((-2.0, dy0 + 2.2, PF + .7), 'comum', 'pesca')      # tralha de pesca no deque
    # móveis (scripts/moveis)
    s.comodo('cozinha', -3.3, -3.8, 3.3, .74)
    s.comodo('quarto', -3.3, .86, 3.3, 3.8)
    s.mov('K09', 2.2, -2.0, 0, grupo='cozinha')
    s.mov('K03', 3.0, -3.2, -90, grupo='cozinha')
    s.mov('K08', 3.09, -.3, -90, grupo='cozinha')
    s.mov('Q11', -3.0, -2.6, 90, grupo='cozinha')
    s.mov('D04', 2.0, -1.9, 0, z=PF + .76, grupo='cozinha')
    s.mov('D03', -.5, -2.0, 0, grupo='cozinha', estado='r')
    s.mov('Q02', -2.5, 2.75, 0, grupo='quarto', cor='verde', v=0)
    s.mov('Q10', -2.4, 2.75, 0, grupo='quarto', cor='azul', v=1)
    s.mov('S10', 2.6, 2.33, 90, grupo='quarto', cor='mostarda')
    s.mov('G03', .4, 3.5, 0, grupo='quarto', v=0)
    s.barrado = None


# --------------------------------------------------------------------------
# R14 — Casarão murado (20 × 18 m de casa, lote 32 × 30 com muro alto),
#        piscina vazia e edícula
# --------------------------------------------------------------------------
def R14(s, v):
    s.floor = FH
    z0, z1 = FH, FH + 3.0
    f2 = z1 + PISO2
    z2 = f2 + 2.9
    x0, x1, y0, y1 = -10.0, 10.0, -6.0, 6.0          # casa (o lote vai de y −15 a +15)
    m = v.get('parede', 'reboco')
    kw = dict(mat_ext=m, shutters=True)
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, forro=False)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, z1, TE, [janela(-7.5, 1.4, top=2.5), janela(-4.5, 1.4, top=2.5), porta(-1.0, 1.6), janela(3.0, 1.4, top=2.5), janela(6.5, 2.4, sill=.5, top=2.5)], ext=-1, **kw)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [janela(-7.5, 1.2, top=2.5), porta(-4.0, 1.0), {'c': 1.5, 'w': 3.0, 'sill': 0, 'top': 2.5}, janela(7.0, 1.2, top=2.5)], ext=1, **kw)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(-3.0, 1.2, top=2.5), janela(2.5, 1.2, top=2.5)], ext=-1, **kw)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [janela(-3.0, 1.2, top=2.5), porta(3.0, 1.0)], ext=1, **kw)
    s.wall('x', .5, x0 + TE, x1 - TE, z0, z1, TI, [porta(-7.5, .96), vao(-3.0, 2.4), porta(4.0, .96)], interior=True)
    s.wall('y', -5.0, y0 + TE, .5, z0, z1, TI, [vao(-2.8, 1.8)], interior=True)
    s.wall('y', 4.8, y0 + TE, .5, z0, z1, TI, [porta(-2.5, .96)], interior=True)
    s.wall('y', -5.6, .5, y1 - TE, z0, z1, TI, [porta(2.5, .96)], interior=True)
    s.wall('y', 5.4, .5, y1 - TE, z0, z1, TI, [porta(2.5, .96)], interior=True)
    topo = escada(s, -1.5, 1.0, z0, f2, w=1.1)
    laje(s, x0, x1, y0, y1, f2, furo=(-2.1, -.9, 1.0, topo))
    guarda(s, 'y', -.87, 1.0, topo - 1.1, f2)              # saída lateral no topo (a parede do fundo fica perto)
    guarda(s, 'x', .97, -2.1, -.9, f2)
    # andar de cima: suítes e sacada
    s.wall('x', fy0, x0, x1, f2, z2, TE, [janela(-7.5, 1.2), janela(-4.0, 1.2), porta(-1.0, 1.4), janela(3.0, 1.2), janela(7.0, 1.2)], ext=-1, **kw)
    s.wall('x', fy1, x0, x1, f2, z2, TE, [janela(-7.0, 1.2), janela(-2.5, .6, sill=1.5, top=2.1), janela(3.5, 1.2), janela(7.5, .6, sill=1.5, top=2.1)], ext=1, **kw)
    s.wall('y', fx0, y0 + TE, y1 - TE, f2, z2, TE, [janela(-3.0, 1.2), janela(3.0, 1.2)], ext=-1, **kw)
    s.wall('y', fx1, y0 + TE, y1 - TE, f2, z2, TE, [janela(-3.0, 1.2), janela(3.0, 1.2)], ext=1, **kw)
    s.wall('x', -.5, x0 + TE, x1 - TE, f2, z2, TI, [porta(-6.0, .96), porta(-.4, .96), porta(5.0, .96)], interior=True)
    s.wall('x', 1.0, x0 + TE, -2.4, f2, z2, TI, [porta(-6.0, .96)], interior=True)
    s.wall('y', -2.4, 1.0, y1 - TE, f2, z2, TI, [], interior=True)
    s.wall('y', 2.0, y0 + TE, -.5, f2, z2, TI, [], interior=True)
    s.wall('y', 2.0, 1.0, y1 - TE, f2, z2, TI, [porta(2.0, .96)], interior=True)
    s.wall('x', 1.0, 0, x1 - TE, f2, z2, TI, [porta(5.0, .96)], interior=True)
    s.wall('y', 6.5, 1.0, y1 - TE, f2, z2, TI, [porta(3.5, .96)], interior=True)
    faixas(s, x0, x1, y0, y1, z0, z2)
    s.box((0, 0, z2 + .06), (x1 - x0 - .02, y1 - y0 - .02, .12), {'*': 'interno', '-z': 'reboco'}, lod_max=1, bevel=0, interior=True)
    s.barrado = (1.0, v.get('barra', 'tijolo'))
    s.roof('quatro_aguas', x0, x1, y0, y1, z2, pitch=26, overhang=.8, ridge_axis='x')
    # sacada da frente sobre a entrada (com colunas)
    s.box((-1.0, y0 - 1.25, f2 - PISO2 / 2), (5.0, 2.5, PISO2), {'*': 'concreto', '+z': 'piso'}, col=True, bevel=.01)
    guarda(s, 'x', y0 - 2.45, -3.45, 1.45, f2)
    guarda(s, 'y', -3.45, y0 - 2.45, y0, f2)
    guarda(s, 'y', 1.45, y0 - 2.45, y0, f2)
    for x in (-3.3, 1.3):
        s.box((x, y0 - 2.3, (z0 + f2 - PISO2) / 2), (.35, .35, f2 - PISO2 - z0), 'reboco', col=True, bevel=.03)
    degraus(s, 'x', fy0, -1.0, 2.6, -1)
    degraus(s, 'x', fy1, -4.0, 1.0, 1)
    degraus(s, 'x', fy1, 1.5, 3.0, 1)
    degraus(s, 'y', fx1, 3.0, 1.0, 1)
    # muro alto do lote, portão de carro e portão de pedestre (frente em y = −15)
    LX, LY0, LY1, HM = 16.0, -15.0, 15.0, 2.4
    mm = v.get('muro', 'reboco_gasto')
    def muro(ax, fixed, a0, a1, ops=()):
        s.wall(ax, fixed, a0, a1, 0, HM, .2, ops, ext=(-1 if fixed < 0 else 1), mat_ext=mm, mat_int=mm, frames=False)
        if s.lod <= 1:
            L = a1 - a0
            c = (a0 + a1) / 2
            if ax == 'x':
                s.box((c, fixed, HM + .05), (L + .1, .3, .1), 'concreto', bevel=.01, lod_max=1)
            else:
                s.box((fixed, c, HM + .05), (.3, L + .1, .1), 'concreto', bevel=.01, lod_max=1)
    muro('x', LY0, -LX, LX, [{'c': 6.0, 'w': 3.6, 'sill': 0, 'top': HM}, {'c': -1.0, 'w': 1.1, 'sill': 0, 'top': HM}])
    muro('x', LY1, -LX, LX)
    muro('y', -LX, LY0, LY1)
    muro('y', LX, LY0, LY1)
    for x in (4.1, 7.9, -1.65, -.35):
        s.box((x, LY0, HM / 2 + .1), (.4, .4, HM + .2), 'concreto', col=True, bevel=.02)
    s.box((6.9, LY0 + .5, 1.0), (1.8, .06, 2.0), 'metal', col=True, bevel=0)            # portão de correr meio aberto
    viga(s, (-1.0 + .5, LY0 + .05, 1.0), (-1.0 + .95, LY0 + .8, 1.0), 2.0, .04, 'metal', lod_max=1)  # portãozinho aberto
    # caminho e garagem coberta
    s.box((-1.0, (LY0 + y0 - 2.6) / 2, .03), (1.6, y0 - 2.6 - LY0, .06), 'calcada', bevel=0, lod_max=1)
    s.box((6.0, (LY0 + y0) / 2, .03), (3.4, y0 - LY0, .06), 'calcada', bevel=0, lod_max=1)
    for (x, y) in ((4.2, y0 - 1.0), (7.8, y0 - 1.0), (4.2, y0 - 6.0), (7.8, y0 - 6.0)):
        s.box((x, y, 1.3), (.18, .18, 2.6), 'metal', col=True, bevel=0)
    s.box((6.0, y0 - 3.5, 2.65), (4.2, 5.6, .1), {'*': 'metal', '-z': 'metal'}, bevel=0)
    # piscina vazia nos fundos: borda elevada (0,9 m) e fundo no chão
    px0, px1, py0, py1 = -9.0, -1.0, 8.0, 12.5
    s.box(((px0 + px1) / 2, (py0 + py1) / 2, .04), (px1 - px0, py1 - py0, .08), 'azulejo', col=False, bevel=0)
    for (c, sz) in (((((px0 + px1) / 2), py0 - .3, .45), (px1 - px0 + 1.2, .6, .9)), ((((px0 + px1) / 2), py1 + .3, .45), (px1 - px0 + 1.2, .6, .9)),
                    ((px0 - .3, (py0 + py1) / 2, .45), (.6, py1 - py0, .9)), ((px1 + .3, (py0 + py1) / 2, .45), (.6, py1 - py0, .9))):
        s.box(c, sz, {'*': 'azulejo', '+z': 'calcada'}, col=True, bevel=.02)
    s.box((px1 + .9, (py0 + py1) / 2, .2), (.6, 1.0, .4), 'calcada', col=True, bevel=.01)
    entulho(s, -6.0, 10.0, .08, n=5, r=.8, mats=('madeira', 'escuro', 'reboco_gasto'), seed=11)
    # edícula nos fundos (churrasqueira e depósito)
    ex0, ex1, ey0, ey1 = 4.0, 12.0, 9.0, 13.5
    s.box(((ex0 + ex1) / 2, (ey0 + ey1) / 2, .1), (ex1 - ex0 + .1, ey1 - ey0 + .1, .2), {'*': 'concreto', '+z': 'piso'}, col=True, bevel=.01)
    ek = dict(mat_ext=m, grille=True)
    s.wall('x', ey1 - .1, ex0, ex1, .2, 2.8, .2, [janela(10.0, 1.0, sill=1.1)], ext=1, **ek)
    s.wall('y', ex1 - .1, ey0, ey1 - .2, .2, 2.8, .2, [], ext=1, **ek)
    s.wall('y', 8.0, ey0, ey1 - .2, .2, 2.8, .12, [porta(11.0, .96)], interior=True)
    s.wall('x', ey0 + .1, 8.0, ex1, .2, 2.8, .2, [porta(10.0, .96)], ext=-1, **ek)
    for x in (ex0 + .15, 6.0):
        s.box((x, ey0 + .15, 1.5), (.25, .25, 2.6), 'tijolo', col=True, bevel=.02)
    s.box(((ex0 + ex1) / 2, (ey0 + ey1) / 2, 2.95), (ex1 - ex0 + .8, ey1 - ey0 + .8, .14), {'*': 'madeira', '+z': 'telha'}, bevel=.01)
    s.box((4.8, 12.8, 1.4), (1.2, .8, 2.8), 'tijolo', col=True, bevel=.02)                      # churrasqueira
    s.box((4.8, 12.8, 3.4), (.5, .5, 1.4), 'tijolo', bevel=.02, lod_max=1)
    s.loot_point((8.0, 5.4, FH + .82), 'incomum', 'escritorio')     # escrivaninha (o cofre O14 entra no lote M3)
    # móveis (scripts/moveis)
    for nome, a, b, c, d, z in (('jantar', -9.8, -5.8, -5.06, .44, FH), ('estar', -4.94, -5.8, 4.74, .44, FH),
                                ('leitura', 4.86, -5.8, 9.8, .44, FH), ('cozinha', -9.8, .56, -5.66, 5.8, FH),
                                ('hall', -5.54, .56, 5.34, 5.8, FH), ('escritorio', 5.46, .56, 9.8, 5.8, FH),
                                ('suite1', -9.8, -5.8, 1.94, -.56, f2), ('suite2', 2.06, -5.8, 9.8, -.56, f2),
                                ('quarto3', -9.8, 1.06, -2.46, 5.8, f2), ('corredor', -9.8, -.44, -2.46, .94, f2),
                                ('banheiro', 2.06, 1.06, 6.44, 5.8, f2), ('quarto4', 6.56, 1.06, 9.8, 5.8, f2),
                                ('churrasco', 4.2, 9.2, 7.94, 13.3, .2), ('deposito', 8.06, 9.2, 11.8, 13.3, .2)):
        s.comodo(nome, a, b, c, d, z)
    s.entrada(-.5, 4.9, f2)
    s.mov('K10', -7.5, -2.8, 90, grupo='jantar')
    for dy in (-.8, 0, .8):
        s.mov('K02', -8.22, -2.8 + dy, 90, grupo='jantar')
        s.mov('K02', -6.78, -2.8 + dy, -90, grupo='jantar')
    s.mov('K02', -7.5, -4.25, 180, grupo='jantar')
    s.mov('K02', -7.5, -1.35, 0, grupo='jantar')
    s.mov('S06', -5.285, -4.6, -90, grupo='jantar')
    s.mov('D01', -9.79, -1.0, 90, grupo='jantar')
    s.mov('D02', -7.5, -5.79, 180, grupo='jantar', cor='creme')
    s.mov('S01', 2.5, -5.36, 180, grupo='estar', cor='verde', v=0)
    s.mov('S01', 2.5, -5.36, 180, grupo='estar', cor='vinho', v=1)
    s.mov('S03', 2.5, .215, 0, grupo='estar')
    s.mov('S04', 2.5, -3.6, 0, grupo='estar', v=0)
    s.mov('S07', 2.5, -3.0, 0, grupo='estar', cor='azul', v=1)
    s.mov('S02', .9, -3.0, 90, grupo='estar', cor='mostarda')
    s.mov('S02', 4.1, -3.9, -90, grupo='estar', cor='mostarda')
    s.mov('S05', -4.77, -5.0, 90, grupo='estar')
    s.mov('S08', -4.6, -.2, 0, grupo='estar')
    s.mov('D01', -.5, .43, 0, grupo='estar')
    s.mov('D06', -2.4, -5.4, 0, grupo='estar', v=0)
    s.mov('D02', 3.0, -5.79, 180, grupo='estar', cor='creme')
    s.mov('D03', -1.8, -2.0, 0, grupo='estar', estado='r')
    s.mov('S05', 9.63, -1.0, -90, grupo='leitura')
    s.mov('S05', 9.63, -2.0, -90, grupo='leitura', v=0)
    s.mov('S02', 6.0, -4.6, 180, grupo='leitura', cor='verde')
    s.mov('S02', 7.4, -4.6, 180, grupo='leitura', cor='verde')
    s.mov('S04', 6.7, -3.6, 0, grupo='leitura')
    s.mov('S08', 5.2, -5.4, 0, grupo='leitura')
    s.mov('K05', -8.5, 5.52, 0, grupo='cozinha')
    s.mov('K06', -9.2, 5.63, 0, grupo='cozinha')
    s.mov('K03', -7.2, 5.5, 0, grupo='cozinha')
    s.mov('K04', -6.0, 5.47, 0, grupo='cozinha')
    mesa4(s, -7.7, 2.8, 'cozinha')
    s.mov('W06', -9.5, 1.0, 90, grupo='cozinha', v=1)
    s.mov('D06', 4.9, 1.0, 0, grupo='hall')
    s.mov('S08', -5.2, 5.4, 0, grupo='hall', v=0)
    s.mov('K01', 8.0, 5.4, 0, grupo='escritorio')
    s.mov('K02', 8.0, 4.7, 0, grupo='escritorio')
    s.mov('G03', 5.71, 4.8, 90, grupo='escritorio')
    s.mov('S05', 9.63, 1.5, -90, grupo='escritorio')
    s.mov('D05', 7.6, 5.45, 0, z=FH + .76, grupo='escritorio', v=1)
    s.no_piso(f2)
    s.mov('Q01', .89, -3.0, -90, grupo='suite1', cor='vinho')
    s.mov('Q08', 1.74, -4.2, -90, grupo='suite1')
    s.mov('Q06', -9.51, -1.5, 90, grupo='suite1')
    s.mov('Q07', -6.0, -5.575, 180, grupo='suite1')
    s.mov('S02', -9.3, -5.3, 90, grupo='suite1', cor='rosa', v=1)
    s.mov('S07', -1.6, -3.0, 90, grupo='suite1', cor='azul', v=0)
    s.mov('D02', -4.0, -5.79, 180, grupo='suite1', cor='creme')
    s.mov('Q01', 8.75, -1.85, -90, grupo='suite2', cor='azul')
    s.mov('Q08', 9.57, -.8, -90, grupo='suite2')
    s.mov('Q06', 2.35, -3.0, 90, grupo='suite2')
    s.mov('Q07', 5.0, -5.575, 180, grupo='suite2')
    s.mov('D02', 7.0, -5.79, 180, grupo='suite2', cor='rosa')
    s.mov('Q02', -9.0, 4.75, 0, grupo='quarto3', cor='azul')
    s.mov('Q02', -5.5, 4.75, 0, grupo='quarto3', cor='verde', v=0)
    s.mov('Q03', -5.5, 4.72, 0, grupo='quarto3', cor='mostarda', v=1)
    s.mov('Q08', -8.0, 5.58, 0, grupo='quarto3')
    s.mov('Q05', -2.75, 3.0, -90, grupo='quarto3')
    s.mov('D06', -9.5, .5, 0, grupo='corredor')
    s.mov('W03', 2.55, 5.35, 0, grupo='banheiro')
    s.mov('W01', 4.4, 5.47, 0, grupo='banheiro')
    s.mov('W02', 5.5, 5.55, 0, grupo='banheiro')
    s.mov('W04', 5.5, 5.73, 0, grupo='banheiro')
    s.mov('D03', 4.0, 3.0, 0, grupo='banheiro', estado='r')
    s.mov('Q01', 8.1, 4.75, 0, grupo='quarto4', cor='mostarda')
    s.mov('Q05', 6.85, 2.0, 90, grupo='quarto4')
    s.mov('Q08', 9.5, 5.58, 0, grupo='quarto4')
    s.no_piso(.2)
    mesa4(s, 6.0, 11.0, 'churrasco')
    s.mov('G02', 11.575, 12.5, -90, grupo='deposito')
    s.mov('G02', 11.575, 11.4, -90, grupo='deposito', v=0)
    s.mov('G03', 8.6, 12.9, 0, grupo='deposito')
    s.mov('G04', 9.0, 9.8, 0, grupo='deposito')
    s.mov('G06', 10.9, 10.0, 0, grupo='deposito', v=1)
    s.no_piso(None)
    s.loot_point((-9.4, 3.5, f2 + .5), 'incomum', 'quarto')
    s.loot_point((6.0, -3.5, f2 + .5), 'comum', 'quarto')
    s.loot_point((0.0, 5.3, f2 + .82), 'comum', 'banheiro')
    s.loot_point((10.0, 12.6, .2 + .5), 'raro', 'deposito')
    s.loot_point((6.0, 11.0, .2 + .78), 'comum', 'edicula')


# --------------------------------------------------------------------------
# C01 — Mercearia de bairro (10 × 12 m): balcão, prateleiras, depósito
# --------------------------------------------------------------------------
def C01(s, v):
    s.floor = FH
    z0, z1 = FH, FH + 3.2
    x0, x1, y0, y1 = -5.0, 5.0, -6.0, 6.0
    m = v.get('parede', 'reboco')
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='azulejo')
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, z1, TE, [{'c': -2.0, 'w': 2.6, 'sill': 0, 'top': 2.6}, {'c': 2.4, 'w': 2.6, 'sill': 0, 'top': 2.6}], ext=-1, mat_ext=m)
    porta_enrolar(s, 'x', fy0, -2.0, 2.6, z0, 2.6, -1)
    degraus(s, 'x', fy0, -2.0, 2.6, -1)
    degraus(s, 'x', fy0, 2.4, 2.6, -1)
    degraus(s, 'x', fy1, 3.4, 1.2, 1)
    porta_enrolar(s, 'x', fy0, 2.4, 2.6, z0, 2.6, -1, aberta=.9)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [porta(3.4, 1.2), janela(-2.6, 1.0, sill=1.4, top=2.4)], ext=1, mat_ext=m, grille=True)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(-2.0, 1.6, sill=1.0, top=2.4)], ext=-1, mat_ext=m, grille=True)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [], ext=1, mat_ext=m)
    s.wall('x', 2.4, x0 + TE, x1 - TE, z0, z1, TI, [porta(3.4, 1.0), porta(-3.8, .96)], interior=True)
    s.wall('y', -2.6, 2.4, y1 - TE, z0, z1, TI, [], interior=True)
    faixas(s, x0, x1, y0, y1, z0, z1)
    platibanda(s, x0, x1, y0, y1, z1, .9, m)
    s.barrado = (1.0, v.get('barra', 'azulejo'))
    # toldo e letreiro sem marca
    viga(s, (x0 + .2, y0 - .05, z0 + 2.95), (x1 - .2, y0 - .05, z0 + 2.95), .02, .02, 'metal', lod_max=1)
    s.poly_prism([[(x0 + .3, y0 - .1, z0 + 2.95), (x1 - .3, y0 - .1, z0 + 2.95), (x1 - .3, y0 - 1.5, z0 + 2.55), (x0 + .3, y0 - 1.5, z0 + 2.55)]], 'madeira_pintada', 'madeira_pintada', 'metal', .04, lod_max=1)
    s.box((0, y0 - .12, z1 + .45), (7.0, .08, .7), 'madeira_pintada', bevel=.01, lod_max=1)
    s.box((0, y0 - .4, .1), (8.0, .8, .2), 'concreto', col=True, bevel=.01)
    # loja: balcão em L, prateleiras em corredores, freezer
    movel(s, (-3.6, -.2, FH + .5), (2.4, .7, 1.0), 'madeira', top='concreto')
    movel(s, (-4.45, -1.6, FH + .5), (.7, 2.2, 1.0), 'madeira', top='concreto')
    prateleira(s, x1 - .4, -1.8, 4.4)
    for x in (-.6, 1.8):
        prateleira(s, x, -2.2, 3.2, alt=1.6, prof=.7)
    s.box((-1.0, 1.65, FH + .45), (2.4, .8, .9), {'*': 'metal', '+z': 'vidro'}, col=True, bevel=.03)
    # depósito nos fundos
    for y in (3.4, 4.6):
        prateleira(s, x0 + .5, y + .2, 1.0, eixo='y', mat='madeira')
    for (x, y) in ((-.8, 4.8), (-.1, 4.8), (-.45, 4.1)):
        s.box((x, y, FH + .35), (.6, .6, .7), 'madeira', col=True, bevel=.04)
    s.loot_point((x1 - .4, -2.8, FH + 1.1), 'comum', 'comida')
    s.loot_point((x1 - .4, -.6, FH + .7), 'comum', 'comida')
    s.loot_point((-.6, -3.0, FH + 1.0), 'comum', 'comida')
    s.loot_point((1.8, -1.2, FH + 1.0), 'comum', 'comida')
    s.loot_point((-3.6, -.2, FH + 1.02), 'incomum', 'balcao')
    s.loot_point((-.45, 4.1, FH + .72), 'incomum', 'deposito')


# --------------------------------------------------------------------------
# C06 — Bar e restaurante de estrada (14 × 12 m com a cobertura dos carros)
# --------------------------------------------------------------------------
def C06(s, v):
    s.floor = FH
    z0, z1 = FH, FH + 3.0
    x0, x1, y0, y1 = -7.0, 7.0, -1.0, 6.0               # salão + cozinha; cobertura vai até y −6
    m = v.get('parede', 'reboco')
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='azulejo')
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, z1, TE, [janela(-5.0, 2.0, sill=.9, top=2.4), porta(-2.2, 1.6), janela(1.0, 2.2, sill=.9, top=2.4), janela(4.6, 2.0, sill=.9, top=2.4)], ext=-1, mat_ext=m, broken=(2,))
    s.wall('x', fy1, x0, x1, z0, z1, TE, [porta(4.8, 1.0), janela(1.6, 1.0, sill=1.3, top=2.3)], ext=1, mat_ext=m, grille=True)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(2.5, 1.2, sill=1.0, top=2.3)], ext=-1, mat_ext=m)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [porta(1.0, .96), janela(4.0, .8, sill=1.4, top=2.3)], ext=1, mat_ext=m, grille=True)
    s.wall('y', 2.6, y0 + TE, y1 - TE, z0, z1, TI, [porta(3.6, .96)], interior=True)              # cozinha à direita
    degraus(s, 'x', fy0, -2.2, 1.6, -1)
    degraus(s, 'x', fy1, 4.8, 1.0, 1)
    degraus(s, 'y', fx1, 1.0, .96, 1)
    faixas(s, x0, x1, y0, y1, z0, z1)
    s.barrado = (1.0, v.get('barra', 'tijolo'))
    pitch = 18
    s.roof('duas_aguas', x0, x1, y0, y1, z1, pitch=pitch, overhang=.5, ridge_axis='x', mat='telha')
    s.gable_wall('y', fx0, y0, y1, z1, pitch, TE, m)
    s.gable_wall('y', fx1, y0, y1, z1, pitch, TE, m)
    # cobertura dos carros / varanda na frente (−y), telhado de chapa
    cy0 = -6.0
    s.box((0, (cy0 + y0) / 2, .05), (x1 - x0 + 1.0, y0 - cy0, .1), 'calcada', col=False, bevel=0, lod_max=1)
    for x in (x0 + .2, -2.4, 2.4, x1 - .2):
        s.box((x, cy0 + .2, 1.45), (.2, .2, 2.9), 'metal', col=True, bevel=0)
    s.poly_prism([[(x0 - .4, cy0 - .3, 2.95), (x1 + .4, cy0 - .3, 2.95), (x1 + .4, y0, z1 - .2), (x0 - .4, y0, z1 - .2)]], 'metal', 'metal', 'metal', .06)
    for (x, y) in ((-5.0, -3.2), (-1.0, -3.2), (3.0, -4.2)):
        s.box((x, y, .75), (1.2, 1.2, .06), 'madeira', bevel=.01, lod_max=1)
        s.box((x, y, .38), (.12, .12, .72), 'metal', col=True, bevel=0, lod_max=1)
    # banheiros externos (bloco 3 × 2 m com duas portas)
    bx0, bx1, by0, by1 = x1 + 1.5, x1 + 4.5, 1.0, 3.2
    s.box(((bx0 + bx1) / 2, (by0 + by1) / 2, .1), (bx1 - bx0 + .1, by1 - by0 + .1, .2), {'*': 'concreto', '+z': 'azulejo'}, col=True, bevel=.01)
    s.wall('x', by0 + .1, bx0, bx1, .2, 2.6, .2, [porta(bx0 + .8, .96), porta(bx1 - .8, .96)], ext=-1, mat_ext=m)
    s.wall('x', by1 - .1, bx0, bx1, .2, 2.6, .2, [janela((bx0 + bx1) / 2, .6, sill=1.6, top=2.1)], ext=1, mat_ext=m)
    s.wall('y', bx0 + .1, by0 + .2, by1 - .2, .2, 2.6, .2, [], ext=-1, mat_ext=m)
    s.wall('y', bx1 - .1, by0 + .2, by1 - .2, .2, 2.6, .2, [], ext=1, mat_ext=m)
    s.wall('y', (bx0 + bx1) / 2, by0 + .2, by1 - .2, .2, 2.6, .12, [], interior=True)
    s.box(((bx0 + bx1) / 2, (by0 + by1) / 2, 2.7), (bx1 - bx0 + .5, by1 - by0 + .5, .1), 'metal', bevel=0)
    for x in (bx0 + .75, bx1 - .75):
        s.box((x, by1 - .5, .2 + .4), (.45, .55, .8), 'azulejo', col=False, bevel=.05, lod_max=0)
    # salão: balcão do bar, mesas; cozinha: fogão, bancada, freezer
    movel(s, (-2.0, 4.4, FH + .55), (5.0, .7, 1.1), 'madeira', top='concreto')
    movel(s, (-2.0, 5.55, FH + 1.0), (5.0, .4, 2.0), 'madeira')                                # prateleira de garrafas
    for (x, y) in ((-5.4, 1.2), (-5.4, 3.4), (.6, 1.4)):
        s.box((x, y, FH + .75), (1.1, 1.1, .06), 'madeira', bevel=.01, lod_max=1)
        s.box((x, y, FH + .38), (.12, .12, .72), 'metal', col=True, bevel=0, lod_max=1)
    movel(s, (6.45, 2.0, FH + .45), (.6, 3.0, .9), 'metal', top='concreto')
    movel(s, (4.0, 5.4, FH + .45), (1.6, .8, .9), 'metal')
    movel(s, (3.2, .6, FH + .9), (.8, .8, 1.8), 'metal')
    s.loot_point((-2.0, 5.55, FH + 1.2), 'comum', 'bar')
    s.loot_point((-2.0, 4.4, FH + 1.12), 'incomum', 'bar')
    s.loot_point((6.45, 2.0, FH + .92), 'comum', 'cozinha')
    s.loot_point((3.2, .6, FH + 1.0), 'comum', 'comida')
    s.loot_point((bx1 - .75, by1 - .5, 1.05), 'comum', 'banheiro')


MODELOS.update({'R12': R12, 'R13': R13, 'R14': R14, 'C01': C01, 'C06': C06})
