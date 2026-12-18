# Lote L2: R08, R09, R10, R11 e R15. Depende de kit.py, modelos_l0.py e modelos_l1.py
# (executados antes, no mesmo namespace).
import math


def toras(s, axis, fixed, a0, a1, z0, z1, ext, openings=(), passo=.24):
    """Toras horizontais aparentes na face externa de uma parede (cabana de toras)."""
    if s.lod > 1:
        return
    ops = [(o['c'] - o['w'] / 2, o['c'] + o['w'] / 2, z0 + o.get('sill', 0), z0 + o.get('top', 2.1)) for o in openings]
    off = ext * (TE / 2 + .05)
    n = int((z1 - z0) / passo)
    for k in range(n):
        zc = z0 + (k + .5) * passo
        cur = a0 - .18
        pedacos = []
        for (l, r, zb, zt) in sorted(ops):
            if zb - .05 < zc < zt + .05:
                pedacos.append((cur, l - .04)); cur = r + .04
        pedacos.append((cur, a1 + .18))
        for (b0, b1) in pedacos:
            if b1 - b0 < .1:
                continue
            c = (b0 + b1) / 2
            if axis == 'x':
                s.box((c, fixed + off, zc), (b1 - b0, .12, passo - .02), 'madeira', bevel=.045, lod_max=1)
            else:
                s.box((fixed + off, c, zc), (.12, b1 - b0, passo - .02), 'madeira', bevel=.045, lod_max=1)


def janela_oitao(s, axis, fixed, c, z, w, h, ext):
    """Janela pintada no oitão (só visual): moldura, vidro e venezianas."""
    o = ext * (TE / 2 + .02)
    if axis == 'x':
        s.box((c, fixed + o, z), (w + .16, .05, h + .16), 'madeira_pintada', bevel=.01, lod_max=1)
        s.box((c, fixed + o + ext * .03, z), (w, .02, h), 'vidro', bevel=0)
        for sx in (-1, 1):
            s.box((c + sx * (w / 2 + .2), fixed + o + ext * .02, z), (.38, .04, h), 'madeira', bevel=.01, lod_max=0)
    else:
        s.box((fixed + o, c, z), (.05, w + .16, h + .16), 'madeira_pintada', bevel=.01, lod_max=1)
        s.box((fixed + o + ext * .03, c, z), (.02, w, h), 'vidro', bevel=0)


def lareira(s, x, y, z0, altura, lado):
    """Lareira de tijolo encostada numa parede (lado = +1/−1 no eixo x para a boca)."""
    s.box((x, y, z0 + .55), (.7, 1.5, 1.1), {'*': 'tijolo', '+z': 'concreto'}, col=True, bevel=.02)
    s.box((x + lado * .36, y, z0 + .4), (.02, .8, .6), 'escuro', bevel=0, lod_max=0)
    s.box((x, y, (z0 + 1.1 + altura) / 2), (.5, .9, altura - z0 - 1.1), 'tijolo', col=True, bevel=.01)


def beliche(s, x, y):
    for zz in (.22, 1.32):
        movel(s, (x, y, FH + zz), (.95, 2.0, .3), 'madeira', top='reboco_gasto')
    for dx in (-.45, .45):
        for dy in (-.97, .97):
            s.box((x + dx, y + dy, FH + .8), (.06, .06, 1.6), 'madeira', lod_max=0, bevel=0)
    if s.lod == 0:
        s.cols.append(((x, y, FH + .8), (.95, 2.0, 1.6), None))


# --------------------------------------------------------------------------
# R08 — Chalé de telhado alto (8 × 10 m) com sótão e lareira
# --------------------------------------------------------------------------
def R08(s, v):
    s.floor = FH
    z0, z1 = FH, FH + 2.6
    f2 = z1 + PISO2           # piso do sótão
    zb = f2 + 1.2             # base do telhado (meia-parede do sótão)
    x0, x1, y0, y1 = -4.0, 4.0, -5.0, 5.0
    m = v.get('parede', 'reboco')
    pitch = 50
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='madeira', forro=False)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, zb, TE, [porta(-1.2, .9), janela(1.6, 1.2)], ext=-1, mat_ext=m, shutters=True)
    s.wall('x', fy1, x0, x1, z0, zb, TE, [janela(-2.0, 1.0), porta(1.8, .8)], ext=1, mat_ext=m, shutters=True)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, zb, TE, [janela(-2.4, 1.0), janela(2.6, .6, sill=1.4, top=2.0)], ext=-1, mat_ext=m, shutters=True)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, zb, TE, [janela(-3.3, 1.0)], ext=1, mat_ext=m, shutters=True)
    # térreo: sala com lareira na frente, cozinha e quarto atrás, banheiro
    s.wall('x', 1.0, x0 + TE, 1.5, z0, z1, TI, [porta(-2.0, .9)], interior=True)
    s.wall('y', -1.0, 1.0, y1 - TE, z0, z1, TI, [porta(4.4, .8)], interior=True)      # longe do encontro com a parede x = 3,0
    s.wall('x', 3.0, x0 + TE, -1.0, z0, z1, TI, [porta(-2.3, .96)], interior=True)
    lareira(s, x0 + .55, -1.4, z0, zb + 2.2, 1)
    # escada até o sótão (ao longo de x = 2,45)
    topo = escada(s, 2.45, -1.6, z0, f2, mat='madeira')
    laje(s, x0, x1, y0, y1, f2, furo=(1.95, 2.95, -1.6, topo))
    guarda(s, 'y', 1.92, -1.6, topo, f2)
    guarda(s, 'x', -1.63, 1.95, 2.95, f2)
    # sótão: meias-paredes onde o telhado fica baixo
    for xx in (-3.4, 3.4):
        s.wall('y', xx, y0 + TE, y1 - TE, f2, f2 + 1.9, TI, [], interior=True)
    # telhado alto e oitões com janela do sótão
    s.roof('duas_aguas', x0, x1, y0 - .4, y1 + .4, zb, pitch=pitch, overhang=.5, ridge_axis='y', mat='telha')
    s.gable_wall('x', fy0, x0, x1, zb, pitch, TE, m)
    s.gable_wall('x', fy1, x0, x1, zb, pitch, TE, m)
    janela_oitao(s, 'x', fy0, 0, zb + 1.4, 1.0, 1.2, -1)
    janela_oitao(s, 'x', fy1, 0, zb + 1.4, .8, 1.0, 1)
    faixas(s, x0, x1, y0, y1, z0, zb)
    s.barrado = (.9, v.get('barra', 'tijolo'))
    s.box((-1.2, y0 - .3, .1), (1.6, .6, .2), 'concreto', col=True, bevel=.01)
    s.box((1.8, y1 + .3, .1), (1.2, .6, .2), 'concreto', col=True, bevel=.01)
    # móveis (scripts/moveis): sala da lareira, cozinha, banheiro, despensa e quarto no sótão
    s.comodo('sala', -3.8, -4.8, 3.8, .94)
    s.comodo('cozinha', -.94, 1.06, 3.8, 4.8)
    s.comodo('banheiro', -3.8, 1.06, -1.06, 2.94)
    s.comodo('despensa', -3.8, 3.06, -1.06, 4.8)
    s.comodo('sotao', -3.34, -4.8, 3.34, 4.8, f2)
    s.entrada(2.45, 2.7, f2)
    s.mov('S07', -2.0, -1.4, 90, grupo='sala', cor='vinho')
    s.mov('S02', -.9, -2.2, -90, grupo='sala', cor='verde')
    s.mov('S02', -.9, -.6, -90, grupo='sala', cor='mostarda', v=0)
    s.mov('S04', -1.9, -1.4, 90, grupo='sala', v=1)
    s.mov('S05', 3.2, -4.63, 180, grupo='sala')
    mesa4(s, .6, -3.2, 'sala')
    s.mov('D04', .8, -3.1, 0, z=FH + .76, grupo='sala')
    s.mov('S08', -3.5, -4.5, 0, grupo='sala', v=0)
    s.mov('D02', 1.6, -4.79, 180, grupo='sala', cor='creme')
    s.mov('D03', -2.2, -3.4, 0, grupo='sala', estado='r')
    s.mov('K05', 3.52, 3.8, -90, grupo='cozinha')
    s.mov('K06', 3.63, 3.8, -90, grupo='cozinha')
    s.mov('K03', 3.5, 2.6, -90, grupo='cozinha')
    s.mov('K04', .55, 4.47, 0, grupo='cozinha')
    s.mov('K09', .5, 2.6, 0, grupo='cozinha')
    s.mov('W01', -1.39, 2.4, -90, grupo='banheiro')
    s.mov('W03', -3.33, 2.49, 0, grupo='banheiro')
    s.mov('W02', -3.55, 1.5, 90, grupo='banheiro')
    s.mov('W04', -3.73, 1.5, 90, grupo='banheiro')
    s.mov('G02', -3.575, 4.0, 90, grupo='despensa')
    s.mov('A04', -1.9, 4.52, 0, grupo='despensa')
    s.no_piso(f2)
    s.mov('Q01', -2.29, 2.8, 90, grupo='sotao', cor='vinho', v=0)
    s.mov('Q01', -2.29, 2.8, 90, grupo='sotao', cor='verde', v=1)
    s.mov('Q11', 0.0, -4.5, 180, grupo='sotao')
    s.mov('Q10', 1.2, -2.6, 0, grupo='sotao', cor='azul', v=1)
    s.mov('Q07', -2.9, -1.0, 90, grupo='sotao', v=0)
    s.no_piso(None)


# --------------------------------------------------------------------------
# R09 — Casa inacabada (9 × 11 m), tijolo aparente, laje sem telhado, ferros
# --------------------------------------------------------------------------
def ferros(s, x, y, z, n=4, h=.9):
    if s.lod > 0:
        return
    for i in range(n):
        dx, dy = (-.07 if i % 2 else .07), (-.07 if i // 2 else .07)
        s.box((x + dx, y + dy, z + h / 2), (.016, .016, h), 'metal', lod_max=0, bevel=0)


def R09(s, v):
    s.floor = FH
    z0, z1 = FH, FH + PD
    f2 = z1 + PISO2
    x0, x1, y0, y1 = -4.5, 4.5, -5.5, 5.5
    t = 'tijolo'
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='concreto', forro=False)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    kw = dict(mat_ext=t, mat_int=t, frames=False)
    s.wall('x', fy0, x0, x1, z0, z1, TE, [porta(-2.6, 1.0), janela(.4, 1.4), janela(3.0, 1.2)], ext=-1, **kw)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [porta(2.6, .9), janela(-1.5, 1.2)], ext=1, **kw)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(-2.5, 1.2), janela(2.0, 1.2)], ext=-1, **kw)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [janela(1.5, 1.0)], ext=1, **kw)
    s.wall('x', .6, x0 + TE, 3.2, z0, z1, TI, [vao(-2.6, 1.0), porta(1.0, .9)], interior=True, mat_int=t, frames=False)
    # pilares e vigas de concreto aparentes
    for x in (x0 + .12, 0, x1 - .12):
        for y in (y0 + .12, y1 - .12):
            s.box((x, y, (z0 + f2) / 2), (.26, .26, f2 - z0 + .01), 'concreto', bevel=.01, lod_max=1)
    for y in (y0 + .1, y1 - .1):
        s.box((0, y, z1 + .02), (x1 - x0 + .02, .24, .36), 'concreto', bevel=.01, lod_max=1)
    # escada de concreto sem acabamento
    topo = escada(s, 3.9, .9, z0, f2)
    laje(s, x0, x1, y0, y1, f2, furo=(3.4, 4.4, .9, topo))
    # andar de cima por terminar: paredes em alturas diferentes, sem telhado
    s.wall('x', fy0, x0, x1, f2, f2 + 1.6, TE, [janela(-2.5, 1.2, sill=.9, top=1.6), janela(1.5, 1.2, sill=.9, top=1.6)], ext=-1, **kw)
    s.wall('y', fx0, y0 + TE, 1.5, f2, f2 + 2.4, TE, [janela(-2.2, 1.0, sill=.9, top=2.2)], ext=-1, **kw)
    s.wall('y', fx0, 1.5, y1 - TE, f2, f2 + .9, TE, [], ext=-1, **kw)
    s.wall('x', fy1, x0, 1.0, f2, f2 + 1.1, TE, [], ext=1, **kw)
    s.wall('y', fx1, y0 + TE, -1.0, f2, f2 + 2.0, TE, [], ext=1, **kw)
    for x in (x0 + .12, 0, x1 - .12):
        for y in (y0 + .12, y1 - .12):
            ferros(s, x, y, f2, h=1.1)
    for x in (-2.2, 2.2):
        ferros(s, x, 0, f2, n=2, h=.6)
    guarda(s, 'x', .87, 3.4, 4.4, f2)
    # obra: pilha de tijolos, areia, betoneira, andaime
    s.box((-2.8, y0 - 1.6, .45), (1.4, 1.0, .9), 'tijolo', col=True, bevel=.03)
    s.box((1.6, y0 - 1.8, .3), (2.2, 1.6, .6), {'*': 'calcada', '+z': 'calcada'}, col=True, bevel=.25)
    s.box((x1 + .9, -3.0, .6), (.8, .8, 1.2), 'metal', col=True, bevel=.08)
    for yy in (-1.0, 1.4):
        for xx in (x1 + .55, x1 + 1.45):
            s.box((xx, yy, 1.6), (.05, .05, 3.2), 'metal', bevel=0, lod_max=1)
    s.box((x1 + 1.0, .2, 3.2), (1.0, 2.6, .05), 'madeira', bevel=0, lod_max=1)
    s.box((-2.6, y0 - .3, .1), (1.4, .6, .2), 'concreto', col=True, bevel=.01)
    # móveis (scripts/moveis): obra parada com acampamento de sobrevivente
    s.comodo('frente', -4.3, -5.3, 4.3, .54)
    s.comodo('fundos', -4.3, .66, 3.34, 5.3)
    s.comodo('laje', -4.3, -5.3, 3.3, 5.3, f2)
    s.entrada(2.9, 4.7, f2)
    s.mov('G05', -3.6, -3.0, 90, grupo='frente')
    s.mov('G08', 1.5, -3.0, 90, grupo='frente')
    s.mov('D09', 2.5, -1.2, 0, grupo='frente')
    s.mov('D07', .4, -5.29, 180, grupo='frente', v=1)
    s.mov('G03', -3.9, -.6, 90, grupo='frente', v=0)
    s.mov('D08', -3.0, 3.6, 0, grupo='fundos')
    s.mov('D04', -2.2, 4.9, 0, grupo='fundos')
    s.mov('Q10', 1.6, 3.8, 0, grupo='fundos', cor='verde', v=1)
    s.mov('D09', 1.0, 2.4, 0, grupo='fundos', v=0)
    s.mov('D03', -1.0, 2.0, 0, grupo='fundos', estado='r')
    s.no_piso(f2)
    s.mov('G05', 2.0, -4.6, 0, grupo='laje')
    s.mov('D09', -2.0, 2.0, 0, grupo='laje')
    s.mov('G03', -3.6, -4.6, 0, grupo='laje', v=1)
    s.no_piso(None)
    s.barrado = None


# --------------------------------------------------------------------------
# R10 — Sede de fazenda (18 × 16 m), porão alto, varanda em L, escritório
# --------------------------------------------------------------------------
def R10(s, v):
    zb = 2.6                 # piso do térreo (sobre o porão alto)
    s.floor = zb
    z1 = zb + 3.0
    f2 = z1 + PISO2
    z2 = f2 + 2.9
    x0, x1, y0, y1 = -9.0, 9.0, -8.0, 8.0
    m = v.get('parede', 'reboco')
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    # porão: piso no nível do chão, paredes de pedra/reboco gasto, pilares
    s.box((0, 0, .05), (x1 - x0 + .1, y1 - y0 + .1, .1), {'*': 'concreto', '+z': 'concreto'}, col=True, bevel=.02)
    pk = dict(mat_ext='reboco_gasto', mat_int='reboco_gasto', grille=True)
    zp0, zp1 = .1, zb - PISO2
    s.wall('x', fy0, x0, x1, zp0, zp1, TE, [janela(-5.0, .9, sill=1.3, top=2.0), janela(5.0, .9, sill=1.3, top=2.0)], ext=-1, **pk)
    s.wall('x', fy1, x0, x1, zp0, zp1, TE, [porta(-3.0, 1.2), janela(4.0, .9, sill=1.3, top=2.0)], ext=1, **pk)
    s.wall('y', fx0, y0 + TE, y1 - TE, zp0, zp1, TE, [janela(0, .9, sill=1.3, top=2.0)], ext=-1, **pk)
    s.wall('y', fx1, y0 + TE, y1 - TE, zp0, zp1, TE, [janela(-3.0, .9, sill=1.3, top=2.0)], ext=1, **pk)
    for x in (-4.5, 0, 4.5):
        for y in (-3.5, 3.5):
            s.box((x, y, (zp0 + zp1) / 2), (.4, .4, zp1 - zp0), 'reboco_gasto', col=True, bevel=.02, interior=True)
    s.box((0, 0, zb - PISO2 / 2), (x1 - x0 + .06, y1 - y0 + .06, PISO2), {'*': 'concreto', '+z': 'madeira', '-z': 'madeira'}, col=True, bevel=0)
    # térreo
    kw = dict(mat_ext=m, shutters=True)
    s.wall('x', fy0, x0, x1, zb, z1, TE, [janela(-6.5, 1.3, top=2.4), porta(-3.0, 1.4), janela(.5, 1.3, top=2.4), janela(4.5, 1.3, top=2.4), janela(7.3, 1.0, top=2.4)], ext=-1, **kw)
    s.wall('x', fy1, x0, x1, zb, z1, TE, [janela(-6.5, 1.2, top=2.4), porta(-3.0, 1.0), janela(1.0, 1.2, top=2.4), janela(5.5, .8, sill=1.4, top=2.4)], ext=1, **kw)
    s.wall('y', fx0, y0 + TE, y1 - TE, zb, z1, TE, [janela(-4.5, 1.2, top=2.4), janela(2.0, 1.2, top=2.4), janela(5.5, 1.2, top=2.4)], ext=-1, **kw)
    s.wall('y', fx1, y0 + TE, y1 - TE, zb, z1, TE, [porta(-4.0, 1.0), janela(.5, 1.2, top=2.4), janela(5.0, 1.2, top=2.4)], ext=1, **kw)
    s.wall('x', 0.0, x0 + TE, x1 - TE, zb, z1, TI, [porta(-6.5, .9), vao(-3.0, 1.6), porta(1.5, .9), porta(5.5, .9)], interior=True)
    s.wall('y', -1.2, y0 + TE, 0, zb, z1, TI, [porta(-2.0, .9)], interior=True)
    s.wall('y', 3.4, y0 + TE, 0, zb, z1, TI, [porta(-1.4, .9)], interior=True)
    s.wall('y', 3.4, 0, y1 - TE, zb, z1, TI, [porta(4.0, .9)], interior=True)
    s.wall('y', -4.6, 0, y1 - TE, zb, z1, TI, [porta(1.2, .9)], interior=True)
    # escada para o andar de cima (no corredor dos fundos, x = -1,8)
    topo = escada(s, -2.4, 1.0, zb, f2, w=1.0)
    laje(s, x0, x1, y0, y1, f2, furo=(-2.95, -1.85, 1.0, topo))
    guarda(s, 'y', -1.82, 1.0, topo, f2)
    guarda(s, 'x', .97, -2.95, -1.85, f2)
    # andar de cima: 4 quartos e banheiro
    s.wall('x', fy0, x0, x1, f2, z2, TE, [janela(-6.5, 1.2), janela(-2.5, 1.2), janela(1.5, 1.2), janela(5.5, 1.2)], ext=-1, **kw)
    s.wall('x', fy1, x0, x1, f2, z2, TE, [janela(-6.5, 1.2), janela(-1.0, .6, sill=1.5, top=2.1), janela(5.5, 1.2)], ext=1, **kw)
    s.wall('y', fx0, y0 + TE, y1 - TE, f2, z2, TE, [janela(-4.0, 1.2), janela(4.0, 1.2)], ext=-1, **kw)
    s.wall('y', fx1, y0 + TE, y1 - TE, f2, z2, TE, [janela(-4.0, 1.2), janela(4.0, 1.2)], ext=1, **kw)
    s.wall('x', -.6, x0 + TE, x1 - TE, f2, z2, TI, [porta(-6.0, .9), porta(-.5, .9), porta(4.5, .9)], interior=True)
    s.wall('x', 1.2, x0 + TE, -3.1, f2, z2, TI, [porta(-6.0, .9)], interior=True)
    s.wall('y', -3.1, 1.2, y1 - TE, f2, z2, TI, [], interior=True)
    s.wall('y', 0.0, y0 + TE, -.6, f2, z2, TI, [], interior=True)
    s.wall('y', 0.0, 3.0, y1 - TE, f2, z2, TI, [porta(4.5, .8)], interior=True)
    s.wall('x', 3.0, 0, x1 - TE, f2, z2, TI, [porta(2.0, .9)], interior=True)
    faixas(s, x0, x1, y0, y1, zp0, z2)
    s.box((0, 0, z2 + .06), (x1 - x0 - .02, y1 - y0 - .02, .12), {'*': 'interno', '-z': 'reboco'}, lod_max=1, bevel=0, interior=True)
    s.barrado = (zb + .3, v.get('barra', 'reboco_gasto'))
    s.roof('quatro_aguas', x0, x1, y0, y1, z2, pitch=24, overhang=.7, ridge_axis='x')
    # varanda em L (frente e lado direito) no nível do térreo
    vw = 2.6
    for (c, sz) in (((0, y0 - vw / 2, zb - PISO2 / 2), (x1 - x0 + 2 * vw, vw, PISO2)),
                    ((x1 + vw / 2, 0, zb - PISO2 / 2), (vw, y1 - y0, PISO2))):
        s.box(c, sz, {'*': 'concreto', '+z': 'madeira'}, col=True, bevel=.01)
    pilares = [(x, y0 - vw + .15) for x in (-9.0, -5.0, -1.0, 3.0, 7.0, x1 + vw - .15)] + [(x1 + vw - .15, y) for y in (-4.0, 0.0, 4.0, y1 - .15)]
    for (x, y) in pilares:
        s.box((x, y, (zb - PISO2) / 2), (.45, .45, zb - PISO2), 'reboco_gasto', col=True, bevel=.02)
        s.box((x, y, zb + 1.5), (.2, .2, 3.0), 'madeira_pintada', col=True, bevel=.02)
    # cobertura da varanda (telhado de uma água em duas peças)
    s.box((0, y0 - vw / 2 - .1, z1 + .15), (x1 - x0 + 2 * vw + .4, vw + .6, .14), {'*': 'madeira', '+z': 'telha'}, bevel=.01)
    s.box((x1 + vw / 2 + .1, 0, z1 + .15), (vw + .6, y1 - y0, .14), {'*': 'madeira', '+z': 'telha'}, bevel=.01)
    # guarda-corpo de madeira da varanda (com abertura na escada)
    gx = [(-9.0 - vw + .1, -4.6), (-1.4, x1 + vw - .2)]
    for a, b in gx:
        s.box(((a + b) / 2, y0 - vw + .1, zb + .95), (b - a, .08, .08), 'madeira_pintada', bevel=0, lod_max=1)
        if s.lod == 0:
            s.cols.append((((a + b) / 2, y0 - vw + .1, zb + .675), (b - a, .1, 1.35), None))
        n = max(2, int((b - a) / .35))
        for k in range(n + 1):
            s.box((a + (b - a) * k / n, y0 - vw + .1, zb + .5), (.05, .05, 1.0), 'madeira_pintada', bevel=0, lod_max=0)
    s.box((x1 + vw - .1, 0, zb + .95), (.08, y1 - y0, .08), 'madeira_pintada', bevel=0, lod_max=1)
    if s.lod == 0:
        s.cols.append(((x1 + vw - .1, 0, zb + .675), (.1, y1 - y0, 1.35), None))
    # escadaria da frente (desce da varanda até o chão)
    n = round(zb / .18)
    rise = zb / n
    for i in range(n):
        top = rise * (i + 1)
        yy = y0 - vw - (n - i - .5) * .28
        s.box((-3.0, yy, top / 2), (2.6, .28, top), {'*': 'concreto', '+z': 'concreto'}, col=True, bevel=.005)
    # porão: barris (o loot raro fica no barril do meio)
    for (x, y) in ((2.0, 5.5), (2.9, 5.5), (2.45, 6.3)):
        s.box((x, y, .1 + .45), (.7, .7, .9), 'madeira', col=True, bevel=.06)
    s.loot_point((2.45, 6.3, .1 + .92), 'raro', 'porao')
    s.loot_point((1.5, -6.9, zb + .82), 'incomum', 'escritorio')     # escrivaninha (cofre e armário de armas no lote M3/M4)
    # móveis (scripts/moveis)
    for nome, a, b, c, d, z in (('porao', -8.8, -7.8, 8.8, 7.8, .1),
                                ('jantar', -8.8, -7.8, -1.26, -.06, zb), ('escritorio', -1.14, -7.8, 3.34, -.06, zb),
                                ('estar', 3.46, -7.8, 8.8, -.06, zb), ('despensa', -8.8, .06, -4.66, 7.8, zb),
                                ('corredor', -4.54, .06, 3.34, 7.8, zb), ('cozinha', 3.46, .06, 8.8, 7.8, zb),
                                ('quarto1', -8.8, -7.8, -.06, -.66, f2), ('quarto2', .06, -7.8, 8.8, -.66, f2),
                                ('quarto3', -8.8, 1.26, -3.16, 7.8, f2), ('sala_intima', .06, -.54, 8.8, 2.94, f2),
                                ('banheiro', .06, 3.06, 8.8, 7.8, f2)):
        s.comodo(nome, a, b, c, d, z)
    s.entrada(-2.4, 5.7, f2)
    s.no_piso(.1)
    s.mov('G02', -8.575, -6.4, 90, grupo='porao')
    s.mov('G02', -8.575, -5.3, 90, grupo='porao')
    s.mov('G02', 8.575, 6.4, -90, grupo='porao')
    s.mov('G04', -7.5, -7.4, 0, grupo='porao')
    s.mov('G04', 8.4, 3.0, 0, grupo='porao', v=1)
    s.mov('G03', 6.5, 7.4, 0, grupo='porao')
    s.mov('A04', -7.0, 7.5, 0, grupo='porao', v=0)
    s.mov('G05', 5.0, -6.8, 0, grupo='porao')
    s.no_piso(None)
    s.mov('K10', -5.0, -4.0, 0, grupo='jantar')
    for dx in (-.8, 0, .8):
        s.mov('K02', -5.0 + dx, -4.72, 180, grupo='jantar')
        s.mov('K02', -5.0 + dx, -3.28, 0, grupo='jantar')
    s.mov('K02', -6.45, -4.0, 90, grupo='jantar')
    s.mov('K02', -3.55, -4.0, -90, grupo='jantar')
    s.mov('S06', -8.575, -2.3, 90, grupo='jantar')
    s.mov('D01', -5.0, -.07, 0, grupo='jantar')
    s.mov('S08', -8.5, -7.5, 0, grupo='jantar', v=0)
    s.mov('D02', -6.5, -7.79, 180, grupo='jantar', cor='creme')
    s.mov('D03', -3.0, -6.0, 0, grupo='jantar', estado='r')
    s.mov('S05', -.97, -4.5, 90, grupo='escritorio')
    s.mov('S05', -.97, -3.5, 90, grupo='escritorio')
    s.mov('K01', 1.5, -7.38, 0, grupo='escritorio')
    s.mov('K02', 1.5, -6.68, 0, grupo='escritorio')
    s.mov('D05', 1.9, -7.4, 0, z=zb + .76, grupo='escritorio', v=1)
    s.mov('G03', 2.9, -3.0, -90, grupo='escritorio')
    s.mov('Q11', 2.6, -.4, 0, grupo='escritorio', v=0)
    s.mov('S01', 7.3, -7.36, 180, grupo='estar', cor='verde')
    s.mov('S03', 7.6, -.285, 0, grupo='estar')
    s.mov('S04', 7.3, -5.6, 0, grupo='estar', v=0)
    s.mov('S07', 7.0, -4.5, 0, grupo='estar', cor='vinho', v=1)
    s.mov('S02', 4.0, -6.0, 90, grupo='estar', cor='mostarda')
    s.mov('S02', 4.0, -2.6, 90, grupo='estar', cor='mostarda', v=0)
    s.mov('S05', 3.63, -4.3, 90, grupo='estar')
    s.mov('D02', 4.5, -7.79, 180, grupo='estar', cor='rosa')
    s.mov('G02', -4.885, 3.0, -90, grupo='despensa')
    s.mov('G02', -4.885, 4.1, -90, grupo='despensa')
    s.mov('A04', -8.0, 7.52, 0, grupo='despensa')
    s.mov('G05', -7.7, 1.0, 0, grupo='despensa')
    s.mov('G03', -8.3, 5.0, 90, grupo='despensa', v=1)
    s.mov('K08', 3.13, 7.4, -90, grupo='corredor')
    s.mov('D06', 2.9, .5, 0, grupo='corredor')
    s.mov('K07', 5.0, 7.47, 0, grupo='cozinha')
    s.mov('K05', 8.52, 6.8, -90, grupo='cozinha')
    s.mov('K06', 8.63, 6.8, -90, grupo='cozinha')
    s.mov('K04', 8.47, 3.0, -90, grupo='cozinha')
    mesa4(s, 6.0, 3.8, 'cozinha')
    s.mov('K08', 3.67, 6.6, 90, grupo='cozinha', v=1)
    s.mov('D03', 5.0, 2.0, 0, grupo='cozinha', estado='r')
    s.no_piso(f2)
    s.mov('Q01', -1.11, -4.2, -90, grupo='quarto1', cor='vinho')
    s.mov('Q08', -.28, -5.4, -90, grupo='quarto1')
    s.mov('Q06', -8.51, -2.0, 90, grupo='quarto1')
    s.mov('Q07', -4.5, -7.575, 180, grupo='quarto1')
    s.mov('S02', -8.3, -6.8, 90, grupo='quarto1', cor='rosa', v=1)
    s.mov('D02', -6.5, -7.79, 180, grupo='quarto1', cor='creme')
    s.mov('Q02', 1.11, -5.6, 90, grupo='quarto2', cor='azul')
    s.mov('Q02', 1.11, -3.0, 90, grupo='quarto2', cor='verde')
    s.mov('Q08', .29, -4.3, 90, grupo='quarto2')
    s.mov('Q05', 8.51, -2.0, -90, grupo='quarto2')
    s.mov('Q07', 4.0, -7.575, 180, grupo='quarto2', v=0)
    s.mov('Q03', -7.73, 6.6, 90, grupo='quarto3', cor='mostarda')
    s.mov('Q02', -4.21, 4.0, -90, grupo='quarto3', cor='vinho', v=0)
    s.mov('Q05', -5.2, 7.51, 0, grupo='quarto3')
    s.mov('Q11', -7.6, 4.9, 90, grupo='quarto3', v=1)
    s.mov('S01', 5.5, 2.5, 0, grupo='sala_intima', cor='azul')
    s.mov('S03', 6.5, -.315, 180, grupo='sala_intima')
    s.mov('S05', 8.63, 1.2, -90, grupo='sala_intima')
    s.mov('D06', .4, -.2, 0, grupo='sala_intima')
    s.mov('W03', .51, 7.35, 0, grupo='banheiro')
    s.mov('W01', 1.6, 7.47, 0, grupo='banheiro')
    s.mov('W02', 2.6, 7.55, 0, grupo='banheiro')
    s.mov('W04', 2.6, 7.73, 0, grupo='banheiro')
    s.mov('W06', 8.5, 3.4, -90, grupo='banheiro')
    s.mov('W05', 8.52, 6.3, -90, grupo='banheiro')
    s.mov('D03', 5.0, 5.0, 0, grupo='banheiro', estado='r')
    s.no_piso(None)


# --------------------------------------------------------------------------
# R11 — Casa de conjunto habitacional (6 × 8 m), feita para repetir em fileira
# --------------------------------------------------------------------------
def R11(s, v):
    s.floor = FH
    z0, z1 = FH, FH + 2.6
    x0, x1, y0, y1 = -3.0, 3.0, -4.0, 4.0
    m = v.get('parede', 'reboco')
    piso_e_forro(s, x0, x1, y0, y1, z0, z1, piso='azulejo')
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, z1, TE, [porta(-1.5, .8), janela(1.2, 1.2)], ext=-1, mat_ext=m, grille=True)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [janela(-1.6, 1.0), janela(1.8, .6, sill=1.5, top=2.1)], ext=1, mat_ext=m, grille=True)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [porta(1.2, .8)], ext=-1, mat_ext=m)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [janela(-.5, 1.0)], ext=1, mat_ext=m, grille=True)
    s.wall('x', .6, x0 + TE, x1 - TE, z0, z1, TI, [porta(-1.6, .8), porta(1.5, .7)], interior=True)
    s.wall('y', .3, .6, y1 - TE, z0, z1, TI, [], interior=True)
    faixas(s, x0, x1, y0, y1, z0, z1)
    s.barrado = (1.0, v.get('barra', 'concreto'))
    pitch = 16
    s.roof('duas_aguas', x0, x1, y0, y1, z1, pitch=pitch, overhang=.4, ridge_axis='x', mat='metal', gutters=False)
    s.gable_wall('y', fx0, y0, y1, z1, pitch, TE, m)
    s.gable_wall('y', fx1, y0, y1, z1, pitch, TE, m)
    # caixa-d'água de fibra sobre o banheiro (visual), muretinha e medidor
    s.box((1.6, 2.4, z1 + 1.0), (1.0, 1.0, .8), 'azulejo', bevel=.12, lod_max=1)
    s.box((x0 - .02, -3.2, 1.3), (.08, .4, .55), 'metal', bevel=.01, lod_max=1)
    s.box((-1.5, y0 - .25, .1), (1.1, .5, .2), 'concreto', col=True, bevel=.01)
    s.box((x0 - .25, 1.2, .1), (.5, 1.0, .2), 'concreto', col=True, bevel=.01)
    # móveis (scripts/moveis): o mínimo de uma casa de conjunto
    s.comodo('sala', -2.8, -3.8, 2.8, .54)
    s.comodo('quarto', -2.8, .66, .24, 3.8)
    s.comodo('banheiro', .36, .66, 2.8, 3.8)
    s.mov('K04', 2.47, -1.5, -90, grupo='sala')
    s.mov('K03', 2.5, -2.8, -90, grupo='sala')
    s.mov('K09', .3, -1.4, 0, grupo='sala')
    s.mov('S01', -2.36, -1.5, 90, grupo='sala', cor='azul', v=0)
    s.mov('S01', -2.36, -1.5, 90, grupo='sala', cor='vinho', v=1)
    s.mov('D03', -1.0, -2.8, 0, grupo='sala', estado='r')
    s.mov('Q01', -1.3, 2.75, 0, grupo='quarto', cor='verde', v=0)
    s.mov('Q02', -2.3, 2.75, 0, grupo='quarto', cor='azul', v=1)
    s.mov('Q05', -.05, 2.4, -90, grupo='quarto')
    s.mov('W01', 2.47, 3.3, -90, grupo='banheiro')
    s.mov('W03', .81, 3.35, 0, grupo='banheiro')
    s.mov('W02', 2.55, 2.0, -90, grupo='banheiro')
    s.mov('W04', 2.73, 2.0, -90, grupo='banheiro')


# --------------------------------------------------------------------------
# R15 — Cabana de caça (5 × 6 m) de toras, beliche e varandinha
# --------------------------------------------------------------------------
def R15(s, v):
    s.floor = FH
    z0, z1 = FH, FH + 2.4
    x0, x1, y0, y1 = -2.5, 2.5, -3.0, 3.0
    vy0 = -4.4
    mm = 'madeira'
    s.box((0, (vy0 + y1) / 2, z0 / 2), (x1 - x0 + .3, y1 - vy0 + .1, z0), {'*': 'madeira', '+z': 'madeira'}, col=True, bevel=.02)
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    o_f = [porta(-.6, .85), janela(1.4, .8, sill=1.0, top=1.9)]
    o_t = [janela(.8, .7, sill=1.1, top=1.8)]
    o_l = [janela(-.6, .8, sill=1.0, top=1.9)]
    s.wall('x', fy0, x0, x1, z0, z1, TE, o_f, ext=-1, mat_ext=mm, mat_int=mm, shutters=True)
    s.wall('x', fy1, x0, x1, z0, z1, TE, o_t, ext=1, mat_ext=mm, mat_int=mm, shutters=True)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, o_l, ext=-1, mat_ext=mm, mat_int=mm, shutters=True)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, [], ext=1, mat_ext=mm, mat_int=mm)
    toras(s, 'x', fy0, x0, x1, z0, z1, -1, o_f)
    toras(s, 'x', fy1, x0, x1, z0, z1, 1, o_t)
    toras(s, 'y', fx0, y0, y1, z0, z1, -1, o_l)
    toras(s, 'y', fx1, y0, y1, z0, z1, 1, [])
    # pontas das toras cruzadas nos cantos
    if s.lod <= 1:
        for x in (x0, x1):
            for y in (y0, y1):
                for k in range(int((z1 - z0) / .24)):
                    s.box((x, y, z0 + (k + .5) * .24), (.36, .36, .22), 'madeira', bevel=.05, lod_max=0)
    pitch = 35
    s.roof('duas_aguas', x0, x1, vy0, y1, z1, pitch=pitch, overhang=.4, ridge_axis='y', mat='madeira', gutters=False)
    s.gable_wall('x', fy0, x0, x1, z1, pitch, TE, mm)
    s.gable_wall('x', fy1, x0, x1, z1, pitch, TE, mm)
    for x in (x0 + .1, x1 - .1):
        s.box((x, vy0 + .12, z0 + (z1 - z0) / 2), (.2, .2, z1 - z0), 'madeira', col=True, bevel=.04)
    s.box((1.4, vy0 + .12, z0 + .5), (1.9, .08, .08), 'madeira', bevel=.01, lod_max=1)
    if s.lod == 0:
        s.cols.append(((1.4, vy0 + .12, z0 + .5), (1.9, .1, 1.0), None))
    s.box((-.6, vy0 - .25, .15), (1.2, .5, .3), 'madeira', col=True, bevel=.02)
    # chaminé de chapa do fogão a lenha
    s.box((1.6, 2.2, z1 + 1.4), (.22, .22, 2.4), 'metal', bevel=.02)
    s.box((1.6, 2.2, z1 + 2.65), (.4, .4, .1), 'metal', bevel=0, lod_max=1)
    # galhada e lenha na varanda
    s.box((-1.6, vy0 + .6, z0 + .35), (1.2, .5, .7), 'madeira', col=True, bevel=.08)
    s.box((0, y0 - .12, z1 - .3), (.6, .1, .35), 'reboco_gasto', bevel=.03, lod_max=0)
    # armário de armas (vira o móvel X03 no lote M4)
    movel(s, (-1.95, -2.4, FH + .9), (.5, .9, 1.8), 'madeira')
    s.loot_point((-1.95, -2.4, FH + 1.0), 'incomum', 'cacada')
    # móveis (scripts/moveis)
    s.comodo('cabana', -2.3, -2.8, 2.3, 2.8)
    s.mov('Q03', -1.7, 1.72, 0, grupo='cabana', cor='verde')
    s.mov('K07', 1.6, 2.47, 0, grupo='cabana')
    s.mov('K09', 1.2, -1.2, 0, grupo='cabana')
    s.mov('D04', 1.0, -1.1, 0, z=FH + .76, grupo='cabana')
    s.mov('G02', 2.075, .5, -90, grupo='cabana')
    s.mov('Q11', -.4, 2.5, 0, grupo='cabana', v=1)
    s.mov('A04', -2.025, -.6, 90, grupo='cabana', v=0)


MODELOS.update({'R08': R08, 'R09': R09, 'R10': R10, 'R11': R11, 'R15': R15})
