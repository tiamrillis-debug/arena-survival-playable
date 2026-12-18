# Lote L4: prédios B01–B06. Depende de kit.py e de modelos_l0..l3 (executados antes, no mesmo namespace).
import math

ANDAR = PD + PISO2          # de piso a piso (3,0 m)


def niveis(n):
    """Altura do piso de cada andar (0 = térreo) e, no fim, a da cobertura."""
    return [FH + i * ANDAR for i in range(n + 1)]


def escada_n(s, x, ya, z0, z1, w=1.1, sent=1, mat='concreto'):
    """Lance reto a partir de ya, subindo no sentido +y (sent=1) ou −y (sent=−1). Devolve o y do fim."""
    n = max(1, round((z1 - z0) / .19))
    rise, tread = (z1 - z0) / n, .26
    for i in range(n):
        top = z0 + rise * (i + 1)
        yc = ya + sent * (i + .5) * tread
        s.box((x, yc, (z0 + top) / 2), (w, tread, top - z0), {'*': mat, '+z': mat}, col=True, bevel=0, interior=True, lod_max=0)
    return ya + sent * n * tread


def comp_lance(z0, z1):
    return max(1, round((z1 - z0) / .19)) * .26


def caixa_escada(s, xa, xb, ya, niv, w=1.1, guarda_fora_a=False, guarda_fora_b=True):
    """Escada em 'U' (dois lances lado a lado, colunas xa e xb, entre ya e yb), um lance por andar.
    Lance i liga niv[i] a niv[i + 1]: pares na coluna xa subindo +y, ímpares na xb subindo −y.
    Devolve (yb, furos): furos[k] = furo da laje do nível k (x0, x1, y0, y1)."""
    L = comp_lance(niv[0], niv[1])
    yb = ya + L
    furos = {}
    for i in range(len(niv) - 1):
        par = i % 2 == 0
        x = xa if par else xb
        escada_n(s, x, ya if par else yb, niv[i], niv[i + 1], w=w, sent=1 if par else -1)
        fx0, fx1 = x - w / 2 - .05, x + w / 2 + .05
        furos[i + 1] = (fx0, fx1, ya, yb)
        z = niv[i + 1]
        # guarda-corpo em volta do furo (o lado de saída do lance fica aberto)
        meio = (xa + xb) / 2
        guarda(s, 'y', meio, ya, yb, z)
        fora = 1 if (x - meio) > 0 else -1          # lado do furo longe do outro lance
        if (par and guarda_fora_a) or (not par and guarda_fora_b):
            guarda(s, 'y', (fx1 + .03) if fora > 0 else (fx0 - .03), ya, yb, z)
        guarda(s, 'x', ya - .03 if par else yb + .03, fx0, fx1, z)
    return yb, furos


def lajes(s, x0, x1, y0, y1, niv, furos, de=1):
    for k in range(de, len(niv)):
        f = furos.get(k)
        laje(s, x0, x1, y0, y1, niv[k], furo=f)


def casinha_escada(s, hx0, hx1, hy0, hy1, z, porta_lado, porta_c, mat='reboco'):
    """Casinha da escada na cobertura (acesso ao telhado), com porta para fora."""
    h = 2.5
    ops = {k: [] for k in ('x0', 'x1', 'y0', 'y1')}
    ops[porta_lado].append(porta(porta_c, 1.0))
    s.wall('x', hy0 + .1, hx0, hx1, z, z + h, .2, ops['y0'], ext=-1, mat_ext=mat, frames=False)
    s.wall('x', hy1 - .1, hx0, hx1, z, z + h, .2, ops['y1'], ext=1, mat_ext=mat, frames=False)
    s.wall('y', hx0 + .1, hy0 + .2, hy1 - .2, z, z + h, .2, ops['x0'], ext=-1, mat_ext=mat, frames=False)
    s.wall('y', hx1 - .1, hy0 + .2, hy1 - .2, z, z + h, .2, ops['x1'], ext=1, mat_ext=mat, frames=False)
    s.box(((hx0 + hx1) / 2, (hy0 + hy1) / 2, z + h + .08), (hx1 - hx0 + .3, hy1 - hy0 + .3, .16), {'*': 'concreto', '-z': 'reboco'}, bevel=.01)


def fachada(s, x0, x1, y0, y1, z0, z1, ops, m, **kw):
    """Quatro paredes externas de um andar. ops: dict com listas de aberturas em 'y0', 'y1', 'x0', 'x1'."""
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1, z0, z1, TE, ops.get('y0', []), ext=-1, mat_ext=m, **kw)
    s.wall('x', fy1, x0, x1, z0, z1, TE, ops.get('y1', []), ext=1, mat_ext=m, **kw)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, ops.get('x0', []), ext=-1, mat_ext=m, **kw)
    s.wall('y', fx1, y0 + TE, y1 - TE, z0, z1, TE, ops.get('x1', []), ext=1, mat_ext=m, **kw)


def cama_z(s, x, y, z, rot=False):
    w, d = (.95, 2.0) if not rot else (2.0, .95)
    movel(s, (x, y, z + .22), (w, d, .44), 'madeira', top='reboco_gasto')


def entulho_leve(s, x, y, z, seed):
    entulho(s, x, y, z, n=3, r=.6, mats=('reboco_gasto', 'madeira', 'tijolo'), seed=seed)


def _b01_andar(s, k, z0, xh):
    """Móveis de um andar do B01: apartamento A (sala ao norte, quarto ao sul) e B (cozinha, quarto e banheiro)."""
    a = f'b01_{k}_'
    s.no_piso(z0)
    s.comodo(a + 'hall', -6.8, -4.8, xh - .06, 4.8, z0)
    s.comodo(a + 'sala', xh + .06, .66, 1.54, 4.8, z0)
    s.comodo(a + 'quarto', xh + .06, -4.8, 1.54, .54, z0)
    s.comodo(a + 'cozinha', 1.66, -4.8, 6.8, .14, z0)
    s.comodo(a + 'quarto2', 1.66, .26, 4.54, 4.8, z0)
    s.comodo(a + 'banheiro', 4.66, .26, 6.8, 4.8, z0)
    if k:
        s.entrada(-3.8, 3.0, z0)
    h, sl, q, c, q2, b = (a + n for n in ('hall', 'sala', 'quarto', 'cozinha', 'quarto2', 'banheiro'))
    if k == 0:
        encosta(s, 'D11', 'l', xh - .06, -2.4, grupo=h)
    s.mov('D03', -5.0, 3.6, 0, grupo=h, estado='r')
    # sala
    encosta(s, 'S01', 'n', 4.8, -1.6, grupo=sl, cor=('verde', 'vinho', 'mostarda')[k])
    s.mov('S04', -1.6, 3.3, 0, grupo=sl, v=0)
    s.mov('S07', -1.6, 3.2, 0, grupo=sl, v=1, cor='azul')
    encosta(s, 'S03', 's', .66, -.2, grupo=sl)
    encosta(s, 'S02', 'n', 4.8, .8, grupo=sl, cor='mostarda')
    encosta(s, 'S05', 'o', xh + .06, 3.7, grupo=sl)
    if k == 2:
        s.mov('D08', -.6, 2.2, 90, grupo=sl, v=1)
    s.mov('D03', -.8, 2.0, 0, grupo=sl, estado='r')
    # quarto
    s.mov('Q01', -2.11, -2.2, 90, grupo=q, cor=('vinho', 'azul', 'verde')[k], v=0)
    s.mov('Q10', -2.3, -2.2, 90, grupo=q, cor='vinho', v=1)
    encosta(s, 'Q08', 'o', xh + .06, -3.4, grupo=q)
    encosta(s, 'Q06', 'n', .54, .6, grupo=q)
    encosta(s, 'Q07', 'l', 1.54, -1.0, grupo=q)
    s.mov('D03', -.4, -3.6, 0, grupo=q, estado='r')
    # cozinha
    encosta(s, 'K05', 's', -4.8, 4.6, grupo=c)
    encosta(s, 'K04', 'l', 6.8, -4.15, grupo=c)
    encosta(s, 'K03', 'l', 6.8, -.75, grupo=c)
    encosta(s, 'K06', 'l', 6.8, -.75, grupo=c)
    mesa4(s, 3.6, -2.2, c, v=0)
    s.mov('K09', 3.6, -2.2, 90, grupo=c, v=1)
    s.mov('D03', 5.2, -1.6, 0, grupo=c, estado='r')
    # quarto 2 e banheiro
    encosta(s, 'Q02', 'n', 4.8, 2.6, grupo=q2, cor='azul', v=0)
    encosta(s, 'Q03', 'n', 4.8, 2.6, grupo=q2, v=1)
    encosta(s, 'Q05', 'n', 4.8, 4.0, grupo=q2)
    encosta(s, 'W01', 'l', 6.8, 4.2, grupo=b)
    encosta(s, 'W03', 's', .26, 6.33, grupo=b)
    encosta(s, 'W02', 'n', 4.8, 5.3, grupo=b)
    encosta(s, 'W04', 'n', 4.8, 5.3, grupo=b)
    s.no_piso(None)


# --------------------------------------------------------------------------
# B01 — Prédio residencial de tijolo (14 × 10 m, 3 andares), escada de canto,
# apartamentos abertos (abandonados) e laje com parapeito e acesso ao telhado
# --------------------------------------------------------------------------
def B01(s, v):
    s.floor = FH
    N = 3
    niv = niveis(N)
    x0, x1, y0, y1 = -7.0, 7.0, -5.0, 5.0
    m = v.get('parede', 'tijolo')
    xa, xb, ya = x0 + TE + .6, x0 + TE + .6 + 1.25, y0 + TE + 1.3
    piso_e_forro(s, x0, x1, y0, y1, niv[0], niv[0] + PD, forro=False)
    yb, furos = caixa_escada(s, xa, xb, ya, niv)
    lajes(s, x0, x1, y0, y1, niv[:-1], furos)
    xh = xb + .6 + 1.1            # faixa de passagem ao lado do furo                       # parede entre o hall da escada e os apartamentos
    for k in range(N):
        z0, z1 = niv[k], niv[k] + PD
        frente = [porta(xa + .55, 1.2)] if k == 0 else [janela(xa + .55, 1.0)]
        fundo = [porta(xa + .55, 1.0)] if k == 0 else [janela(xa + .55, 1.0, sill=1.3)]
        ops = {'y0': frente + [janela(-2.2, 1.4), janela(.6, 1.4), janela(3.6, 1.4), janela(5.8, .9)],
               'y1': fundo + [janela(-2.2, 1.4), janela(.6, 1.0, sill=1.3), janela(3.6, 1.4), janela(5.8, .9)],
               'x0': [janela(3.4, .9)],
               'x1': [janela(-2.6, 1.4), janela(2.6, 1.4)]}
        fachada(s, x0, x1, y0, y1, z0, z1, ops, m, shutters=(k > 0), broken=((1,) if k == 2 else ()))
        s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [porta(yb + .75, 1.0)], interior=True)
        # dois apartamentos por andar, ligados (portas arrombadas)
        s.wall('y', 1.6, y0 + TE, y1 - TE, z0, z1, TI, [porta(-2.6, .96), vao(2.6, 1.6)], interior=True)
        s.wall('x', .6, xh + TI / 2, 1.6 - TI / 2, z0, z1, TI, [porta(-1.4, .96)], interior=True)
        s.wall('x', .2, 1.6 + TI / 2, x1 - TE, z0, z1, TI, [vao(4.0, 1.8)], interior=True)
        s.wall('y', 4.6, .2, y1 - TE, z0, z1, TI, [porta(2.4, .96)], interior=True)
        faixas(s, x0, x1, y0, y1, z0, z1 + (PISO2 if k < N - 1 else 0))
        _b01_andar(s, k, z0, xh)
    # cobertura: laje com parapeito e casinha da escada
    zt = niv[N]
    laje(s, x0, x1, y0, y1, zt, furo=furos[N])
    for (c, sz) in ((((x0 + x1) / 2, y0, zt + .5), (x1 - x0 + .06, .2, 1.0)), (((x0 + x1) / 2, y1, zt + .5), (x1 - x0 + .06, .2, 1.0)),
                    ((x0, 0, zt + .5), (.2, y1 - y0 + .06, 1.0)), ((x1, 0, zt + .5), (.2, y1 - y0 + .06, 1.0))):
        s.box(c, sz, {'*': m, '+z': 'concreto'}, col=True, bevel=.01)
    casinha_escada(s, x0, xh + .1, ya - 1.3, yb + 1.4, zt, 'x1', yb + .7)
    s.box((4.0, 2.4, zt + .7), (1.6, 1.6, 1.2), 'concreto', bevel=.02, col=True)                 # caixa-d'água
    s.box((4.0, 2.4, zt + 1.35), (1.7, 1.7, .1), 'metal', bevel=0, lod_max=1)
    s.loot_point((5.5, -3.5, zt + .1), 'raro', 'telhado')
    # degraus de entrada e marquise
    degraus(s, 'x', y0 + TE / 2, xa + .55, 1.2, -1)
    degraus(s, 'x', y1 - TE / 2, xa + .55, 1.0, 1)
    s.box((xa + .55, y0 - .7, niv[0] + 2.5), (2.4, 1.4, .12), 'concreto', bevel=.01, lod_max=1)
    s.barrado = (1.0, v.get('barra', 'concreto'))



def sacada(s, cx, y0f, z, w=3.0, d=1.0, ext=-1):
    """Sacada em balanço na fachada y0 (ext=−1) ou y1 (ext=+1), com grade."""
    yc = y0f + ext * d / 2
    s.box((cx, yc, z - PISO2 / 2), (w, d, PISO2), {'*': 'concreto', '+z': 'calcada'}, col=True, bevel=.01)
    guarda(s, 'x', y0f + ext * (d - .03), cx - w / 2 + .03, cx + w / 2 - .03, z)
    guarda(s, 'y', cx - w / 2 + .03, min(y0f, y0f + ext * d), max(y0f, y0f + ext * d), z)
    guarda(s, 'y', cx + w / 2 - .03, min(y0f, y0f + ext * d), max(y0f, y0f + ext * d), z)


def parapeito(s, x0, x1, y0, y1, z, h, m):
    for (c, sz) in ((((x0 + x1) / 2, y0, z + h / 2), (x1 - x0 + .06, .2, h)), (((x0 + x1) / 2, y1, z + h / 2), (x1 - x0 + .06, .2, h)),
                    ((x0, (y0 + y1) / 2, z + h / 2), (.2, y1 - y0 + .06, h)), ((x1, (y0 + y1) / 2, z + h / 2), (.2, y1 - y0 + .06, h))):
        s.box(c, sz, {'*': m, '+z': 'concreto'}, col=True, bevel=.01)


def caixa_dagua(s, x, y, z, alto=1.8):
    for (dx, dy) in ((-.8, -.8), (.8, -.8), (-.8, .8), (.8, .8)):
        s.box((x + dx, y + dy, z + alto / 2), (.25, .25, alto), 'concreto', col=True, bevel=.02, lod_max=1)
    s.box((x, y, z + alto + .05), (2.1, 2.1, .1), 'concreto', bevel=.01)
    s.box((x, y, z + alto + .85), (2.0, 2.0, 1.5), 'concreto', bevel=.03)
    s.box((x, y, z + alto + 1.65), (2.1, 2.1, .1), 'metal', bevel=0, lod_max=1)


def letreiro(s, cx, y, z, w, mat='madeira_pintada'):
    s.box((cx, y, z), (w, .08, .55), mat, bevel=.01, lod_max=1)


def _b02_andar(s, k, z0, xh):
    """Móveis de um andar do B02: cozinha, quarto e banheiro a oeste, sala e quarto grande no meio."""
    a = f'b02_{k}_'
    s.no_piso(z0)
    s.comodo(a + 'hall', xh + .06, -5.8, 7.8, 5.8, z0)
    s.comodo(a + 'cozinha', -7.8, -5.8, -2.66, .94, z0)
    s.comodo(a + 'quarto', -7.8, 1.06, -4.66, 5.8, z0)
    s.comodo(a + 'banheiro', -4.54, 1.06, -2.66, 5.8, z0)
    s.comodo(a + 'sala', -2.54, -5.8, xh - .06, 1.54, z0)
    s.comodo(a + 'quarto2', -2.54, 1.66, xh - .06, 5.8, z0)
    if k:
        s.entrada(5.0, 3.0, z0)
    h, c, q, b, sl, q2 = (a + n for n in ('hall', 'cozinha', 'quarto', 'banheiro', 'sala', 'quarto2'))
    if k == 0:
        encosta(s, 'D11', 'o', xh + .06, -3.0, grupo=h)
    s.mov('D03', 5.2, 3.6, 0, grupo=h, estado='r')
    # cozinha
    encosta(s, 'K05', 'o', -7.8, -1.0, grupo=c)
    encosta(s, 'K06', 'o', -7.8, -1.0, grupo=c)
    encosta(s, 'K04', 'n', .94, -7.4, grupo=c)
    encosta(s, 'K03', 'n', .94, -3.6, grupo=c)
    mesa4(s, -4.6, -3.2, c, v=0)
    mesa4(s, -4.6, -3.2, c, mesa='K10', cad=0, v=1)
    s.mov('D03', -6.0, -4.6, 0, grupo=c, estado='r')
    # quarto
    encosta(s, 'Q01', 'n', 5.8, -6.6, grupo=q, cor=('vinho', 'azul', 'verde', 'mostarda')[k])
    encosta(s, 'Q08', 'n', 5.8, -5.5, grupo=q)
    encosta(s, 'Q05', 's', 1.06, -7.0, grupo=q, v=0)
    encosta(s, 'Q07', 's', 1.06, -7.0, grupo=q, v=1)
    s.mov('D03', -6.0, 2.2, 0, grupo=q, estado='r')
    # banheiro
    encosta(s, 'W01', 'n', 5.8, -4.1, grupo=b)
    encosta(s, 'W03', 'n', 5.8, -3.2, grupo=b)
    encosta(s, 'W02', 'l', -2.66, 4.25, grupo=b)
    encosta(s, 'W04', 'l', -2.66, 4.25, grupo=b)
    # sala
    encosta(s, 'S01', 'o', -2.54, -3.2, grupo=sl, cor=('mostarda', 'verde', 'vinho', 'azul')[k])
    s.mov('S04', -1.2, -3.2, 90, grupo=sl, v=0)
    s.mov('S07', -1.2, -3.2, 90, grupo=sl, v=1, cor='vinho')
    encosta(s, 'S03', 'l', xh - .06, -2.6, grupo=sl)
    encosta(s, 'S02', 's', -5.8, 3.0, grupo=sl, cor='verde')
    encosta(s, 'S05', 'n', 1.54, -1.6, grupo=sl)
    s.mov('D03', 1.0, -3.6, 0, grupo=sl, estado='r')
    if k == 3:
        s.mov('D08', 1.4, -1.6, 90, grupo=sl, v=1)
    # quarto grande com escrivaninha
    encosta(s, 'Q01', 'n', 5.8, .4, grupo=q2, cor='azul', v=0)
    encosta(s, 'Q02', 'n', 5.8, .4, grupo=q2, cor='verde', v=1)
    encosta(s, 'Q08', 'n', 5.8, -.7, grupo=q2)
    encosta(s, 'Q06', 'n', 5.8, 3.2, grupo=q2)
    encosta(s, 'Q07', 'o', -2.54, 4.0, grupo=q2)
    encosta(s, 'O01', 'l', xh - .06, 3.0, grupo=q2)
    s.mov('O02', 3.1, 3.0, -90, grupo=q2)
    s.mov('D03', 1.4, 2.6, 0, grupo=q2, estado='r')
    s.no_piso(None)


# --------------------------------------------------------------------------
# B02 — Prédio com sacadas (16 × 12 m, 4 andares), caixa-d'água na cobertura
# --------------------------------------------------------------------------
def B02(s, v):
    s.floor = FH
    N = 4
    niv = niveis(N)
    x0, x1, y0, y1 = -8.0, 8.0, -6.0, 6.0
    m = v.get('parede', 'reboco')
    xa = x1 - TE - .6
    xb = xa - 1.25
    ya = y0 + TE + 1.3
    piso_e_forro(s, x0, x1, y0, y1, niv[0], niv[0] + PD, forro=False)
    yb, furos = caixa_escada(s, xa, xb, ya, niv)
    lajes(s, x0, x1, y0, y1, niv[:-1], furos)
    xh = xb - .6 - 1.1
    for k in range(N):
        z0, z1 = niv[k], niv[k] + PD
        if k == 0:
            frente = [porta(xa - .6, 1.4), janela(-5.5, 1.6, sill=.9), porta(-2.0, 1.0), janela(1.5, 1.6, sill=.9)]
        else:
            frente = [janela(xa - .6, 1.0), porta(-5.5, 1.0), janela(-3.4, 1.2), porta(-.5, 1.0), janela(1.8, 1.2)]
            sacada(s, -5.5, y0, z0, w=2.6)
            sacada(s, -.5, y0, z0, w=2.6)
        ops = {'y0': frente,
               'y1': [janela(xa - .6, 1.0, sill=1.3), janela(-6.0, 1.2), janela(-3.0, .6, sill=1.5, top=2.1), janela(.5, 1.2), janela(2.8, .6, sill=1.5, top=2.1)],
               'x0': [janela(-3.0, 1.2), janela(2.4, 1.2)],
               'x1': [janela(3.6, .9)]}
        fachada(s, x0, x1, y0, y1, z0, z1, ops, m, shutters=(k > 0), grille=(k == 0))
        s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [porta(yb + .75, 1.0)], interior=True)
        s.wall('y', -2.6, y0 + TE, y1 - TE, z0, z1, TI, [porta(-.6, .96)], interior=True)     # porta para a cozinha (antes caía no encontro com a parede y=1)
        s.wall('x', 1.0, x0 + TE, -2.6 - TI / 2, z0, z1, TI, [porta(-5.3, .96)], interior=True)
        s.wall('x', 1.6, -2.6 + TI / 2, xh - TI / 2, z0, z1, TI, [porta(0.0, .96), vao(2.4, 1.4)], interior=True)
        s.wall('y', -4.6, 1.0, y1 - TE, z0, z1, TI, [porta(3.2, .96)], interior=True)
        faixas(s, x0, x1, y0, y1, z0, z1 + (PISO2 if k < N - 1 else 0))
        _b02_andar(s, k, z0, xh)
    zt = niv[N]
    laje(s, x0, x1, y0, y1, zt, furo=furos[N])
    parapeito(s, x0, x1, y0, y1, zt, 1.0, m)
    casinha_escada(s, xh - .1, x1, ya - 1.3, yb + 1.4, zt, 'x0', ya - .65)
    caixa_dagua(s, -4.0, 2.0, zt)
    s.loot_point((-6.0, -4.5, zt + .1), 'raro', 'telhado')
    degraus(s, 'x', y0 + TE / 2, xa - .6, 1.4, -1)
    degraus(s, 'x', y0 + TE / 2, -2.0, 1.0, -1)
    s.box((xa - .6, y0 - .7, niv[0] + 2.5), (2.6, 1.4, .12), 'concreto', bevel=.01, lod_max=1)
    s.barrado = (1.1, v.get('barra', 'concreto'))


def _b03_apto(s, k, n, z0, cx):
    """Apartamento de uma ala do B03: sala com cozinha na frente, dois quartos atrás."""
    a = f'b03_{k}{"oe"[n]}_'
    fora, face_fora = ('o', cx - 3.8) if n == 0 else ('l', cx + 3.8)
    dentro = -1 if n == 0 else 1
    s.no_piso(z0)
    s.comodo(a + 'sala', cx - 3.8, -5.8, cx + 3.8, .54, z0)
    s.comodo(a + 'quartoA', cx - 3.8, .66, cx - .06, 5.8, z0)
    s.comodo(a + 'quartoB', cx + .06, .66, cx + 3.8, 5.8, z0)
    sl, qa, qb = a + 'sala', a + 'quartoA', a + 'quartoB'
    cor = ('verde', 'vinho', 'mostarda', 'azul', 'cinza')[(k + n) % 5]
    if k >= 2:
        # andares de cima: apartamentos esvaziados (só o que não dava para levar), como no plano
        encosta(s, 'K05', 's', -5.8, cx + 2.0, grupo=sl)
        s.mov('D09', cx - 1.0, -3.0, (k * 40 + n * 90) % 360, grupo=sl)
        s.mov('D03', cx + 1.4, -2.0, 0, grupo=sl, estado='r')
        s.mov('Q10', cx - 2.2, 4.4, 90, grupo=qa, cor=cor, v=0)
        if (k + n) % 3 == 0:
            s.mov('D08', cx + 2.0, 3.6, 0, grupo=qb, v=1)
        s.no_piso(None)
        return
    encosta(s, 'K05', 's', -5.8, cx + 2.0, grupo=sl)
    encosta(s, 'K06', 's', -5.8, cx + 2.0, grupo=sl)
    encosta(s, 'K04', 's', -5.8, cx + 3.25, grupo=sl)
    encosta(s, 'K03', 's', -5.8, cx + .85, grupo=sl)
    mesa4(s, cx + 1.6, -3.0, sl, v=0)
    s.mov('K09', cx + 1.6, -3.0, 0, grupo=sl, v=1)
    encosta(s, 'S01', fora, face_fora, -1.9, grupo=sl, cor=cor)
    s.mov('S04', face_fora - dentro * 1.45, -1.9, 90, grupo=sl, v=0)
    encosta(s, 'S03', 's', -5.8, cx - 1.0, grupo=sl)
    s.mov('D03', cx - .6, -3.4, 0, grupo=sl, estado='r')
    # quarto A: casal
    encosta(s, 'Q01', 'n', 5.8, cx - 2.4, grupo=qa, cor=cor)
    encosta(s, 'Q08', 'n', 5.8, cx - 1.3, grupo=qa)
    encosta(s, 'Q05', 'o', cx - 3.8, 2.0, grupo=qa, v=0)
    encosta(s, 'Q06', 'o', cx - 3.8, 2.0, grupo=qa, v=1)
    s.mov('D03', cx - 2.0, 2.0, 0, grupo=qa, estado='r')
    # quarto B: dois solteiros ou beliche
    encosta(s, 'Q02', 'n', 5.8, cx + 1.4, grupo=qb, cor='azul', v=0)
    encosta(s, 'Q02', 'n', 5.8, cx + 3.0, grupo=qb, cor='rosa', v=0)
    encosta(s, 'Q03', 'n', 5.8, cx + 3.0, grupo=qb, v=1)
    encosta(s, 'Q11', 'n', 5.8, cx + 1.6, grupo=qb, v=1)
    encosta(s, 'Q07', 's', .66, cx + 2.8, grupo=qb)
    s.no_piso(None)


# --------------------------------------------------------------------------
# B03 — Bloco de conjunto habitacional em H (24 × 12 m, 5 andares),
# escada central e acesso ao telhado
# --------------------------------------------------------------------------
def B03(s, v):
    s.floor = FH
    N = 5
    niv = niveis(N)
    m = v.get('parede', 'reboco')
    alas = ((-12.0, -4.0), (4.0, 12.0))
    Y0, Y1 = -6.0, 6.0
    cy0, cy1 = -4.0, 4.0
    xa, xb = -.65, .65
    ya = cy0 + TE + 1.2
    for (a0, a1) in alas:
        piso_e_forro(s, a0, a1, Y0, Y1, niv[0], niv[0] + PD, forro=False)
    piso_e_forro(s, -4.0, 4.0, cy0, cy1, niv[0], niv[0] + PD, forro=False)
    yb, furos = caixa_escada(s, xa, xb, ya, niv, guarda_fora_a=True)
    for k in range(1, N):
        for (a0, a1) in alas:
            laje(s, a0, a1, Y0, Y1, niv[k])
        laje(s, -4.0 + .03, 4.0 - .03, cy0, cy1, niv[k], furo=furos[k])
    for k in range(N):
        z0, z1 = niv[k], niv[k] + PD
        for n, (a0, a1) in enumerate(alas):
            dentro = 'x1' if n == 0 else 'x0'
            fora = 'x0' if n == 0 else 'x1'
            cx = (a0 + a1) / 2
            ops = {'y0': [janela(cx - 2.2, 1.2), janela(cx + 1.8, 1.2)] if k else [janela(cx - 2.2, 1.2, sill=1.2), janela(cx + 1.8, 1.2, sill=1.2)],
                   'y1': [janela(cx - 2.2, 1.2), janela(cx + .4, .6, sill=1.5, top=2.1), janela(cx + 2.4, 1.0)],
                   fora: [janela(-3.0, 1.2), janela(3.0, 1.2)],
                   dentro: [janela(-5.0, .5, sill=1.3), porta(0.0, 1.0), janela(5.0, .5, sill=1.3)]}
            fachada(s, a0, a1, Y0, Y1, z0, z1, ops, m, shutters=False, grille=(k == 0), broken=((0,) if (k + n) % 3 == 0 else ()))
            # apartamento: sala na frente, dois quartos atrás
            s.wall('x', .6, a0 + TE, a1 - TE, z0, z1, TI, [porta(cx - 2.0, .96), vao(cx + 1.6, 1.4)], interior=True)
            s.wall('y', cx, .6, Y1 - TE, z0, z1, TI, [porta(3.4, .96)], interior=True)
            _b03_apto(s, k, n, z0, cx)
        # bloco central da escada: frente e fundos
        frente = [porta(0.0, 1.4)] if k == 0 else [janela(-2.6, 1.0), janela(2.6, 1.0)]
        s.wall('x', cy0 + TE / 2, -4.0, 4.0, z0, z1, TE, frente, ext=-1, mat_ext=m, grille=(k == 0))
        s.wall('x', cy1 - TE / 2, -4.0, 4.0, z0, z1, TE, [janela(0.0, 1.6, sill=1.2)] if k else [porta(-2.6, 1.0)], ext=1, mat_ext=m, grille=True)
        faixas(s, -12.0, 12.0, Y0, Y1, z0, z1 + (PISO2 if k < N - 1 else 0))
    zt = niv[N]
    for (a0, a1) in alas:
        laje(s, a0, a1, Y0, Y1, zt)
        parapeito(s, a0, a1, Y0, Y1, zt, 1.0, m)
    laje(s, -4.0 + .03, 4.0 - .03, cy0, cy1, zt, furo=furos[N])
    s.box((0, cy0, zt + .5), (8.0, .2, 1.0), {'*': m, '+z': 'concreto'}, col=True, bevel=.01)
    s.box((0, cy1, zt + .5), (8.0, .2, 1.0), {'*': m, '+z': 'concreto'}, col=True, bevel=.01)
    # acesso ao telhado: casinha sobre a escada (último lance é par: sai em +y)
    casinha_escada(s, xa - 1.1, xb + 1.1, ya - 1.2, yb + 1.3, zt, 'y1', xa)
    caixa_dagua(s, -8.0, 0.0, zt)
    caixa_dagua(s, 8.0, 0.0, zt)
    s.loot_point((10.0, 4.5, zt + .1), 'raro', 'telhado')
    s.mov('D08', 8.0, -4.0, 90, z=zt, grupo='b03_telhado')
    for k in range(N):
        s.comodo(f'b03_{k}_hall', -3.8, -3.8, 3.8, 3.8, niv[k])
        if k:
            s.entrada(-2.4, 2.0, niv[k])
        s.mov('D03', 2.4, -2.6 + k * .4, k * 70, z=niv[k], grupo=f'b03_{k}_hall', estado='r')
    s.mov('D11', -3.79 + .21, -2.6, 90, grupo='b03_0_hall')
    degraus(s, 'x', cy0 + TE / 2, 0.0, 1.4, -1)
    degraus(s, 'x', cy1 - TE / 2, -2.6, 1.0, 1)
    s.box((0, cy0 - .7, niv[0] + 2.5), (2.6, 1.4, .12), 'concreto', bevel=.01, lod_max=1)
    s.barrado = (1.1, v.get('barra', 'concreto'))


# --------------------------------------------------------------------------
# B04 — Prédio comercial com 3 lojas no térreo e escritórios em cima (20 × 12 m)
# --------------------------------------------------------------------------
def B04(s, v):
    s.floor = FH
    niv = niveis(2)
    x0, x1, y0, y1 = -10.0, 10.0, -6.0, 6.0
    m = v.get('parede', 'reboco')
    xa, xb, ya = x0 + TE + .6, x0 + TE + .6 + 1.25, y0 + TE + 1.3
    piso_e_forro(s, x0, x1, y0, y1, niv[0], niv[0] + PD, piso='azulejo', forro=False)
    yb, furos = caixa_escada(s, xa, xb, ya, niv[:2])
    laje(s, x0, x1, y0, y1, niv[1], furo=furos[1])
    xh = xb + .6 + 1.1            # faixa de passagem ao lado do furo
    lojas = ((xh, -1.4), (-1.4, 4.4), (4.4, x1 - TE))
    z0, z1 = niv[0], niv[0] + PD
    frente = [porta(xa + .55, 1.2)]
    for (a, b) in lojas:
        c = (a + b) / 2
        frente.append({'c': c, 'w': 3.0, 'sill': 0, 'top': 2.5})
    fachada(s, x0, x1, y0, y1, z0, z1, {'y0': frente, 'y1': [porta(xa + .55, 1.0), janela(-4.0, 1.0, sill=1.4), porta(1.5, 1.0), janela(7.0, 1.0, sill=1.4)],
                                       'x0': [], 'x1': [janela(0.0, 1.4, sill=1.0)]}, m, grille=True)
    for n, (a, b) in enumerate(lojas):
        c = (a + b) / 2
        porta_enrolar(s, 'x', y0 + TE / 2, c, 3.0, z0, 2.5, -1, aberta=(2.05 if n != 1 else .5))
        letreiro(s, c, y0 - .14, z1 - .1, b - a - .6, mat=('madeira_pintada', 'metal', 'madeira_pintada')[n])
        degraus(s, 'x', y0 + TE / 2, c, 3.0, -1)
    s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [], interior=True)
    s.wall('y', -1.4, y0 + TE, y1 - TE, z0, z1, TI, [porta(3.5, .96)], interior=True)
    s.wall('y', 4.4, y0 + TE, y1 - TE, z0, z1, TI, [], interior=True)
    s.wall('x', 2.4, -1.4 + TI / 2, 4.4 - TI / 2, z0, z1, TI, [porta(0.0, .96)], interior=True)
    # lojas (scripts/moveis): roupas, eletro com depósito, papelaria
    s.comodo('b04_hall', x0 + TE, y0 + TE, xh - .06, y1 - TE, z0)
    s.comodo('b04_roupas', xh + .06, y0 + TE, -1.46, y1 - TE, z0)
    s.comodo('b04_eletro', -1.34, y0 + TE, 4.34, 2.34, z0)
    s.comodo('b04_deposito', -1.34, 2.46, 4.34, y1 - TE, z0)
    s.comodo('b04_papelaria', 4.46, y0 + TE, x1 - TE, y1 - TE, z0)
    encosta(s, 'D11', 'l', xh - .06, 3.0, grupo='b04_hall')
    g = 'b04_roupas'
    s.mov('L01', -4.5, 3.0, 0, grupo=g)
    s.mov('L10', -3.8, -2.2, 0, grupo=g)
    s.mov('L10', -3.8, .4, 0, grupo=g, v=0)
    s.mov('L10', -3.6, .4, 20, grupo=g, v=1)
    encosta(s, 'G02', 'o', xh + .06, -1.0, grupo=g)
    encosta(s, 'Q05', 'l', -1.46, -.8, grupo=g, v=1)
    s.mov('D03', -2.6, -.9, 0, grupo=g, estado='r')
    g = 'b04_eletro'
    s.mov('L01', 1.5, .8, 0, grupo=g)
    encosta(s, 'S03', 'l', 4.34, -3.5, grupo=g)
    encosta(s, 'S03', 'l', 4.34, -2.0, grupo=g)
    encosta(s, 'S03', 'o', -1.34, -3.0, grupo=g)
    encosta(s, 'G02', 'o', -1.34, -1.4, grupo=g, v=1)
    s.mov('D03', 2.0, -2.0, 0, grupo=g, estado='r')
    g = 'b04_deposito'
    encosta(s, 'G02', 'n', y1 - TE, -.5, grupo=g)
    encosta(s, 'G03', 'n', y1 - TE, 3.4, grupo=g)
    s.mov('G05', 3.2, 3.5, 0, grupo=g)
    g = 'b04_papelaria'
    s.mov('L01', 7.1, 2.4, 0, grupo=g)
    for x in (5.1, 6.2):
        encosta(s, 'S05', 'n', y1 - TE, x, grupo=g)
    encosta(s, 'S05', 'l', x1 - TE, -3.0, grupo=g)
    encosta(s, 'S05', 'l', x1 - TE, -1.9, grupo=g, v=0)
    encosta(s, 'G03', 'n', y1 - TE, 8.9, grupo=g, v=1)
    s.mov('D03', 6.4, -1.0, 0, grupo=g, estado='r')
    # escritórios em cima
    z0, z1 = niv[1], niv[1] + PD
    fachada(s, x0, x1, y0, y1, z0, z1, {'y0': [janela(xa + .55, 1.0)] + [janela(x, 1.6) for x in (-5.0, -2.2, .6, 3.4, 6.2, 8.6)],
                                       'y1': [janela(xa + .55, 1.0, sill=1.3), janela(-4.0, 1.6), janela(1.0, 1.6), janela(6.0, 1.6)],
                                       'x0': [], 'x1': [janela(-2.5, 1.4), janela(2.5, 1.4)]}, m)
    s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [porta(0.0, 1.0)], interior=True)
    s.wall('x', .8, xh + TI / 2, x1 - TE, z0, z1, TI, [porta(-4.0, .96), porta(2.0, .96), porta(7.0, .96)], interior=True)
    s.wall('x', -.8, xh + TI / 2, x1 - TE, z0, z1, TI, [porta(-1.0, .96), porta(5.0, .96)], interior=True)
    s.wall('y', -1.0 + 2.5, y0 + TE, -.8, z0, z1, TI, [], interior=True)
    s.wall('y', 3.8, .8, y1 - TE, z0, z1, TI, [], interior=True)
    # escritórios (scripts/moveis)
    s.no_piso(z0)
    s.entrada(-7.0, 3.0, z0)
    s.comodo('b04_hall2', x0 + TE, y0 + TE, xh - .06, y1 - TE, z0)
    s.comodo('b04_corredor', xh + .06, -.74, x1 - TE, .74, z0)
    s.comodo('b04_esc_so', xh + .06, y0 + TE, 1.44, -.86, z0)
    s.comodo('b04_esc_se', 1.56, y0 + TE, x1 - TE, -.86, z0)
    s.comodo('b04_esc_no', xh + .06, .86, 3.74, y1 - TE, z0)
    s.comodo('b04_esc_ne', 3.86, .86, x1 - TE, y1 - TE, z0)

    def mesa_esc(x, y, g, **kw):
        s.mov('O01', x, y, 0, grupo=g, **kw)
        s.mov('O02', x, y - .7, 180, grupo=g, **kw)
    g = 'b04_esc_so'
    mesa_esc(-4.0, -3.5, g)
    mesa_esc(-.6, -3.5, g, v=0)
    encosta(s, 'O03', 'o', xh + .06, -2.0, grupo=g)
    encosta(s, 'O03', 'o', xh + .06, -1.45, grupo=g)
    s.mov('D03', -2.4, -2.0, 0, grupo=g, estado='r')
    g = 'b04_esc_se'
    mesa_esc(3.6, -3.5, g)
    mesa_esc(7.0, -3.5, g, v=1)
    encosta(s, 'O03', 'n', -.86, 8.6, grupo=g)
    encosta(s, 'S05', 'n', -.86, 2.4, grupo=g)
    g = 'b04_esc_no'
    for x in (-4.0, -1.0, 2.0):
        mesa_esc(x, 3.6, g)
    encosta(s, 'O03', 'n', y1 - TE, -5.6, grupo=g)
    encosta(s, 'O03', 'n', y1 - TE, -5.05, grupo=g)
    encosta(s, 'S05', 'n', y1 - TE, .4, grupo=g)
    s.mov('D03', -2.5, 1.8, 0, grupo=g, estado='r')
    g = 'b04_esc_ne'
    mesa_esc(6.5, 3.6, g)
    encosta(s, 'S01', 'l', x1 - TE, 4.6, grupo=g, cor='grafite')
    encosta(s, 'O03', 'o', 3.86, 4.5, grupo=g)
    s.mov('D03', 0.0, 0.0, 0, grupo='b04_corredor', estado='r')
    s.no_piso(None)
    faixas(s, x0, x1, y0, y1, niv[0], niv[1])
    faixas(s, x0, x1, y0, y1, niv[1], niv[2])
    platibanda(s, x0, x1, y0, y1, niv[2], 1.0, m)
    s.box((0, y0 - .6, niv[0] + 2.75), (x1 - x0 - 1.0, 1.2, .1), 'metal', bevel=0, lod_max=1)      # marquise
    degraus(s, 'x', y0 + TE / 2, xa + .55, 1.2, -1)
    degraus(s, 'x', y1 - TE / 2, xa + .55, 1.0, 1)
    degraus(s, 'x', y1 - TE / 2, 1.5, 1.0, 1)
    s.barrado = (1.0, v.get('barra', 'azulejo'))


def _b05_terreo(s, z0, xh):
    """Recepção (frente) e restaurante (fundos) do hotel."""
    s.comodo('b05_hall', -8.8, -6.8, xh - .06, 6.8, z0)
    s.comodo('b05_recepcao', xh + .06, -6.8, 8.8, 2.24, z0)
    s.comodo('b05_restaurante', xh + .06, 2.36, 8.8, 6.8, z0)
    g = 'b05_recepcao'
    s.mov('L01', 4.6, -2.6, 0, grupo=g)
    encosta(s, 'D01', 'n', 2.24, 4.6, grupo=g)
    encosta(s, 'S01', 's', -6.8, -3.0, grupo=g, cor='vinho')
    s.mov('S04', -3.0, -5.3, 0, grupo=g)
    encosta(s, 'S02', 'o', xh + .06, -4.4, grupo=g, cor='verde')
    encosta(s, 'S02', 's', -6.8, 6.2, grupo=g, cor='verde', v=0)
    encosta(s, 'D06', 's', -6.8, -1.2, grupo=g)
    s.mov('S08', -4.6, -6.3, 0, grupo=g)
    s.mov('D03', 1.0, -1.0, 0, grupo=g, estado='r')
    g = 'b05_restaurante'
    encosta(s, 'L12', 'l', 8.8, 4.6, grupo=g)
    encosta(s, 'K04', 'n', 6.8, 7.4, grupo=g)
    encosta(s, 'L03', 'o', xh + .06, 4.6, grupo=g, v=1)
    mesa4(s, -3.0, 4.6, g)
    mesa4(s, .4, 4.6, g, v=0)
    mesa4(s, .4, 4.6, g, mesa='K10', cad=0, v=1)
    mesa4(s, 3.4, 5.6, g, cad=2)
    s.mov('D03', 2.0, 3.2, 0, grupo=g, estado='r')


def _b05_andar(s, k, z0, xh, quartos):
    """Andar de quartos do hotel: 4 quartos ao sul e 4 ao norte do corredor."""
    s.no_piso(z0)
    s.comodo(f'b05_{k}_hall', -8.8, -6.8, xh - .06, 6.8, z0)
    s.comodo(f'b05_{k}_corredor', xh + .06, .26, 8.8, 1.74, z0)
    s.entrada(-6.0, 3.0, z0)
    s.mov('D03', 1.0 + k, 1.0, 0, grupo=f'b05_{k}_corredor', estado='r')
    for n, (a, b) in enumerate(quartos):
        af, bf = a + .06, (b - .06) if n < 3 else b
        c = (af + bf) / 2
        cor = ('vinho', 'azul', 'verde', 'mostarda', 'creme')[(n + k) % 5]
        g = f'b05_{k}{n}s'
        s.comodo(g, af, -6.8, bf, .14, z0)
        if k >= 2:
            # andares de cima: só as camas (o hotel foi esvaziado), como no plano (8 quartos montados)
            encosta(s, 'Q02', 's', -6.8, c, grupo=g, cor=cor)
            s.mov('D03', c, -3.2, 0, grupo=g, estado='r')
            g = f'b05_{k}{n}n'
            s.comodo(g, af, 1.86, bf, 6.8, z0)
            encosta(s, 'Q02', 'n', 6.8, c, grupo=g, cor=cor)
            continue
        encosta(s, 'Q01', 's', -6.8, c, grupo=g, cor=cor, v=0)
        encosta(s, 'Q08', 's', -6.8, c + 1.1, grupo=g, v=0)
        encosta(s, 'Q02', 's', -6.8, c - .75, grupo=g, cor=cor, v=1)
        encosta(s, 'Q02', 's', -6.8, c + .75, grupo=g, cor=cor, v=1)
        encosta(s, 'K11', 'n', .14, bf - .4, grupo=g)
        encosta(s, 'S03', 'l', bf, -2.6, grupo=g)
        encosta(s, 'Q05', 'o', af, -2.2, grupo=g)
        s.mov('D03', c, -3.2, 0, grupo=g, estado='r')
        g = f'b05_{k}{n}n'
        s.comodo(g, af, 1.86, bf, 6.8, z0)
        encosta(s, 'Q01', 'n', 6.8, c, grupo=g, cor=cor, v=1)
        encosta(s, 'Q08', 'n', 6.8, c - 1.1, grupo=g, v=1)
        encosta(s, 'Q02', 'n', 6.8, c - .75, grupo=g, cor=cor, v=0)
        encosta(s, 'Q02', 'n', 6.8, c + .75, grupo=g, cor=cor, v=0)
        encosta(s, 'K11', 's', 1.86, af + .4, grupo=g)
        encosta(s, 'S03', 'o', af, 4.0, grupo=g)
        s.mov('D03', c, 3.4, 0, grupo=g, estado='r')
    s.no_piso(None)


# --------------------------------------------------------------------------
# B05 — Hotel de cidade pequena (18 × 14 m, 4 andares): recepção, corredor
# de quartos e terraço na cobertura
# --------------------------------------------------------------------------
def B05(s, v):
    s.floor = FH
    N = 4
    niv = niveis(N)
    x0, x1, y0, y1 = -9.0, 9.0, -7.0, 7.0
    m = v.get('parede', 'reboco')
    xa, xb, ya = x0 + TE + .6, x0 + TE + .6 + 1.25, y0 + TE + 1.3
    piso_e_forro(s, x0, x1, y0, y1, niv[0], niv[0] + PD, piso='azulejo', forro=False)
    yb, furos = caixa_escada(s, xa, xb, ya, niv)
    lajes(s, x0, x1, y0, y1, niv[:-1], furos)
    xh = xb + .6 + 1.1            # faixa de passagem ao lado do furo
    cy0, cy1 = .2, 1.8                              # corredor central (ao longo de x)
    quartos = [(xh, -1.6), (-1.6, 2.0), (2.0, 5.5), (5.5, x1 - TE)]
    for k in range(N):
        z0, z1 = niv[k], niv[k] + PD
        if k == 0:
            ops = {'y0': [porta(xa + .55, 1.0), porta(1.0, 1.8), janela(-3.0, 2.0, sill=.8, top=2.4), janela(5.0, 2.0, sill=.8, top=2.4)],
                   'y1': [porta(xa + .55, 1.0), janela(-2.0, 1.0, sill=1.4), porta(6.0, 1.0)],
                   'x0': [], 'x1': [janela(-3.0, 1.6), janela(4.0, 1.2)]}
        else:
            ops = {'y0': [janela(xa + .55, 1.0)] + [janela((a + b) / 2, 1.2) for (a, b) in quartos],
                   'y1': [janela(xa + .55, 1.0, sill=1.3)] + [janela((a + b) / 2, 1.2) for (a, b) in quartos],
                   'x0': [], 'x1': [janela(1.0, 1.0, sill=1.3)]}
        fachada(s, x0, x1, y0, y1, z0, z1, ops, m, shutters=(k > 0))
        s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [vao(1.0, 1.4) if k == 0 else porta(1.0, 1.2)], interior=True)
        if k == 0:
            # recepção (frente), restaurante (fundos)
            s.wall('x', cy1 + .5, xh + TI / 2, x1 - TE, z0, z1, TI, [vao(-1.0, 1.8), porta(4.5, .96)], interior=True)
            _b05_terreo(s, z0, xh)
        else:
            s.wall('x', cy0, xh + TI / 2, x1 - TE, z0, z1, TI, [porta(a + .8, .96) for (a, b) in quartos], interior=True)
            s.wall('x', cy1, xh + TI / 2, x1 - TE, z0, z1, TI, [porta(b - .8, .96) for (a, b) in quartos], interior=True)
            for (a, b) in quartos[1:]:
                s.wall('y', a, y0 + TE, cy0 - TI / 2, z0, z1, TI, [], interior=True)
                s.wall('y', a, cy1 + TI / 2, y1 - TE, z0, z1, TI, [], interior=True)
            _b05_andar(s, k, z0, xh, quartos)
        faixas(s, x0, x1, y0, y1, z0, z1 + (PISO2 if k < N - 1 else 0))
    # terraço
    zt = niv[N]
    laje(s, x0, x1, y0, y1, zt, furo=furos[N])
    parapeito(s, x0, x1, y0, y1, zt, 1.1, m)
    casinha_escada(s, x0, xh + .1, ya - 1.3, yb + 1.4, zt, 'x1', ya - .65)
    for (x, y) in ((0.0, -3.0), (4.0, -3.0), (2.0, 3.5)):
        s.box((x, y, zt + .75), (1.1, 1.1, .06), 'madeira', bevel=.01, lod_max=1)
        s.box((x, y, zt + .38), (.12, .12, .72), 'metal', col=True, bevel=0, lod_max=1)
    s.box((6.5, 0.0, zt + 1.4), (3.6, 4.0, .08), 'madeira_pintada', bevel=0, lod_max=1)              # pergolado
    for (x, y) in ((4.8, -1.9), (8.2, -1.9), (4.8, 1.9), (8.2, 1.9)):
        s.box((x, y, zt + .7), (.15, .15, 1.4), 'madeira', col=True, bevel=0, lod_max=1)
    caixa_dagua(s, -3.5, 4.5, zt)
    s.loot_point((6.5, 0.0, zt + .1), 'raro', 'terraco')
    # marquise da entrada e letreiro
    s.box((1.0, y0 - 1.0, niv[0] + 2.6), (4.0, 2.0, .12), 'concreto', bevel=.01, lod_max=1)
    letreiro(s, 1.0, y0 - .14, niv[1] - .25, 5.0)
    degraus(s, 'x', y0 + TE / 2, 1.0, 1.8, -1)
    degraus(s, 'x', y0 + TE / 2, xa + .55, 1.0, -1)
    degraus(s, 'x', y1 - TE / 2, xa + .55, 1.0, 1)
    degraus(s, 'x', y1 - TE / 2, 6.0, 1.0, 1)
    s.barrado = (1.1, v.get('barra', 'concreto'))


# --------------------------------------------------------------------------
# B06 — Prédio misto de esquina (12 × 12 m, 3 andares): esquina chanfrada com
# a porta do bar, pilar de canto e apartamentos em cima
# --------------------------------------------------------------------------
def parede_diag(s, p0, p1, z0, z1, t, mat, vao_c=None, vao_w=1.2, vao_top=2.3):
    """Parede inclinada em planta (sem colisão exata: caixas pequenas ao longo dela)."""
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    L = math.hypot(dx, dy)
    ux, uy = dx / L, dy / L
    nx, ny = -uy * t / 2, ux * t / 2

    def peca(a, b, za, zb, col=True):
        q0 = (p0[0] + ux * a, p0[1] + uy * a)
        q1 = (p0[0] + ux * b, p0[1] + uy * b)
        face = [(q0[0] + nx, q0[1] + ny, zb), (q1[0] + nx, q1[1] + ny, zb), (q1[0] - nx, q1[1] - ny, zb), (q0[0] - nx, q0[1] - ny, zb)]
        s.poly_prism([face], mat, mat, mat, zb - za)
        if col and s.lod == 0:
            n = max(1, int((b - a) / .3))
            for i in range(n):
                u = a + (i + .5) * (b - a) / n
                s.cols.append(((p0[0] + ux * u, p0[1] + uy * u, (za + zb) / 2), (.32, .32, zb - za), None))
    if vao_c is None:
        peca(0, L, z0, z1)
    else:
        a, b = vao_c - vao_w / 2, vao_c + vao_w / 2
        peca(0, a, z0, z1)
        peca(b, L, z0, z1)
        peca(a, b, z0 + vao_top, z1, col=False)


def _b06_bar(s, z0, xh):
    """Bar do térreo do B06: balcão, bebidas, sinuca e mesas; cozinha e depósito atrás."""
    s.comodo('b06_hall', -5.8, -5.8, xh - .06, 5.8, z0)
    s.comodo('b06_bar', xh + .06, -2.8, 5.8, 2.54, z0)
    s.comodo('b06_cozinha', xh + .06, 2.66, 2.94, 5.8, z0)
    s.comodo('b06_deposito', 3.06, 2.66, 5.8, 5.8, z0)
    g = 'b06_bar'
    s.mov('L01', .6, -.2, 0, grupo=g)
    encosta(s, 'L04', 'n', 2.54, -1.2, grupo=g)
    encosta(s, 'L03', 'n', 2.54, 3.0, grupo=g)
    for x in (-.3, .6, 1.5):
        s.mov('L07', x, -1.0, 0, grupo=g)
    s.mov('L11', 3.7, -1.0, 0, grupo=g, v=0)
    s.mov('L06', 3.7, -1.0, 0, grupo=g, v=1, cor='vinho')
    s.mov('L06', -1.0, -3.8, 0, grupo=g)
    s.mov('L06', 1.4, -4.4, 0, grupo=g, cor='mostarda')
    s.mov('D03', .6, -2.4, 0, grupo=g, estado='r')
    g = 'b06_cozinha'
    encosta(s, 'L12', 'n', 5.8, 0.0, grupo=g)
    encosta(s, 'K04', 'n', 5.8, 2.4, grupo=g)
    encosta(s, 'K05', 'o', xh + .06, 4.0, grupo=g)
    g = 'b06_deposito'
    encosta(s, 'G03', 'n', 5.8, 3.8, grupo=g)
    s.mov('G04', 3.5, 3.2, 0, grupo=g, cor='vinho')
    s.mov('G04', 3.5, 3.85, 0, grupo=g, v=0)


def _b06_apto(s, k, z0, xh):
    """Apartamento inteiro de um andar do B06: sala com cozinha, quarto de casal e quarto de solteiro."""
    a = f'b06_{k}_'
    s.no_piso(z0)
    s.entrada(-3.5, 3.0, z0)
    s.comodo(a + 'hall', -5.8, -5.8, xh - .06, 5.8, z0)
    s.comodo(a + 'sala', xh + .06, -5.8, 5.8, 1.34, z0)
    s.comodo(a + 'quarto', xh + .06, 1.46, 1.54, 5.8, z0)
    s.comodo(a + 'quarto2', 1.66, 1.46, 5.8, 5.8, z0)
    sl, q, q2 = a + 'sala', a + 'quarto', a + 'quarto2'
    encosta(s, 'S01', 'o', xh + .06, -2.6, grupo=sl, cor=('vinho', 'verde')[k - 1])
    s.mov('S04', -.9, -2.6, 90, grupo=sl)
    encosta(s, 'S03', 's', -5.8, 1.0, grupo=sl)
    encosta(s, 'K05', 'n', 1.34, 1.2, grupo=sl)
    encosta(s, 'K06', 'n', 1.34, 1.2, grupo=sl)
    encosta(s, 'K04', 'n', 1.34, 2.3, grupo=sl)
    encosta(s, 'K03', 'l', 5.8, -1.6, grupo=sl)
    mesa4(s, 2.6, -2.2, sl, v=0)
    s.mov('K09', 2.6, -2.2, 0, grupo=sl, v=1)
    s.mov('D03', .4, -4.2, 0, grupo=sl, estado='r')
    encosta(s, 'Q01', 'n', 5.8, -.6, grupo=q, cor='azul')
    encosta(s, 'Q08', 'n', 5.8, .6, grupo=q)
    encosta(s, 'Q05', 'o', xh + .06, 3.0, grupo=q)
    encosta(s, 'Q02', 'n', 5.8, 4.9, grupo=q2, cor='mostarda', v=0)
    encosta(s, 'Q03', 'n', 5.8, 4.9, grupo=q2, v=1)
    encosta(s, 'Q07', 'l', 5.8, 3.0, grupo=q2)
    s.mov('D03', 3.4, 2.4, 0, grupo=q2, estado='r')
    s.no_piso(None)


def B06(s, v):
    s.floor = FH
    N = 3
    niv = niveis(N)
    x0, x1, y0, y1 = -6.0, 6.0, -6.0, 6.0
    C = 3.0                                          # chanfro da esquina (x1, y0)
    m = v.get('parede', 'reboco')
    xa, xb, ya = x0 + TE + .6, x0 + TE + .6 + 1.25, y0 + TE + 1.3
    xh = xb + .6 + 1.1            # faixa de passagem ao lado do furo
    # térreo chanfrado: piso em L + triângulo da calçada coberta
    s.box(((x0 + x1) / 2, (y0 + C + y1) / 2, niv[0] / 2), (x1 - x0 + .1, y1 - y0 - C, niv[0]), {'*': 'concreto', '+z': 'azulejo'}, col=True, bevel=.02)
    s.box(((x0 + x1 - C) / 2, y0 + C / 2, niv[0] / 2), (x1 - x0 - C + .1, C + .1, niv[0]), {'*': 'concreto', '+z': 'azulejo'}, col=True, bevel=.02)
    s.poly_prism([[(x1 - C, y0, .2), (x1, y0, .2), (x1, y0 + C, .2)]], 'calcada', 'concreto', 'concreto', .7)
    if s.lod == 0:                                    # calçada coberta (meio degrau) em caixinhas
        for i in range(6):
            for j in range(6):
                cx, cy = x1 - C + (i + .5) * .5, y0 + (j + .5) * .5
                if (cx - (x1 - C)) - (cy - y0) > -.25:
                    s.cols.append(((cx, cy, -.15), (.5, .5, .7), None))
    yb, furos = caixa_escada(s, xa, xb, ya, niv[:N])
    lajes(s, x0, x1, y0, y1, niv[:N], furos)
    z0, z1 = niv[0], niv[0] + PD
    fy0, fy1, fx0, fx1 = y0 + TE / 2, y1 - TE / 2, x0 + TE / 2, x1 - TE / 2
    s.wall('x', fy0, x0, x1 - C, z0, z1, TE, [janela(-1.0, 2.0, sill=.9, top=2.4)], ext=-1, mat_ext=m, grille=True)
    s.wall('y', fx1, y0 + C, y1 - TE, z0, z1, TE, [janela(1.5, 2.0, sill=.9, top=2.4), porta(4.6, 1.0)], ext=1, mat_ext=m, grille=True)
    s.wall('x', fy1, x0, x1, z0, z1, TE, [porta(xa + .55, 1.0), janela(2.0, 1.0, sill=1.4)], ext=1, mat_ext=m, grille=True)
    s.wall('y', fx0, y0 + TE, y1 - TE, z0, z1, TE, [janela(-2.0, 1.0, sill=1.4)], ext=-1, mat_ext=m, grille=True)
    pd0, pd1 = (x1 - C - .05, y0 + TE / 2), (x1 - TE / 2, y0 + C + .05)
    parede_diag(s, pd0, pd1, z0, z1, TE, m, vao_c=math.hypot(pd1[0] - pd0[0], pd1[1] - pd0[1]) / 2, vao_w=1.3)
    s.box((x1 - .15, y0 + .15, (z0 + niv[1]) / 2), (.4, .4, niv[1] - z0), 'concreto', col=True, bevel=.03)     # pilar de canto
    s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [porta(yb + .75, 1.0)], interior=True)
    s.wall('x', 2.6, xh + TI / 2, x1 - TE, z0, z1, TI, [porta(1.0, .96), porta(4.6, .96)], interior=True)
    s.wall('y', 3.0, 2.6, y1 - TE, z0, z1, TI, [], interior=True)
    _b06_bar(s, z0, xh)
    faixas(s, x0, x1, y0, y1, z0, z1 + PISO2)
    s.box((x1 - C / 2 - .3, y0 + C / 2 - .3, z1 - .1), (2.6, .08, .5), 'madeira_pintada', bevel=0, lod_max=1)   # letreiro no chanfro (aprox.)
    # andares de cima: apartamentos inteiros, com sacada na esquina
    for k in range(1, N):
        z0, z1 = niv[k], niv[k] + PD
        ops = {'y0': [janela(xa + .55, 1.0), janela(-1.0, 1.4), porta(3.4, 1.0)],
               'y1': [janela(xa + .55, 1.0, sill=1.3), janela(.5, 1.2), janela(3.6, .6, sill=1.5, top=2.1)],
               'x0': [janela(2.6, 1.0)],
               'x1': [porta(-3.4, 1.0), janela(.6, 1.4), janela(3.8, 1.2)]}
        fachada(s, x0, x1, y0, y1, z0, z1, ops, m, shutters=True, broken=((1,) if k == 2 else ()))
        sacada(s, 3.4, y0, z0, w=2.0, d=.9)
        s.box((x1 + .45, -3.4, z0 - PISO2 / 2), (.9, 2.0, PISO2), {'*': 'concreto', '+z': 'calcada'}, col=True, bevel=.01)
        guarda(s, 'y', x1 + .87, -4.37, -2.43, z0)
        guarda(s, 'x', -4.37, x1, x1 + .9, z0)
        guarda(s, 'x', -2.43, x1, x1 + .9, z0)
        s.wall('y', xh, y0 + TE, y1 - TE, z0, z1, TI, [porta(yb + .75, 1.0)], interior=True)
        s.wall('x', 1.4, xh + TI / 2, x1 - TE, z0, z1, TI, [porta(-1.0, .96), vao(3.6, 1.4)], interior=True)
        s.wall('y', 1.6, 1.4, y1 - TE, z0, z1, TI, [porta(2.8, .96)], interior=True)
        _b06_apto(s, k, z0, xh)
        faixas(s, x0, x1, y0, y1, z0, z1 + (PISO2 if k < N - 1 else 0))
    platibanda(s, x0, x1, y0, y1, niv[N], .9, m)
    degraus(s, 'x', y1 - TE / 2, xa + .55, 1.0, 1)
    degraus(s, 'y', x1 - TE / 2, 4.6, 1.0, 1)
    s.barrado = (1.0, v.get('barra', 'azulejo'))


MODELOS.update({'B01': B01, 'B02': B02, 'B03': B03, 'B04': B04, 'B05': B05, 'B06': B06})
