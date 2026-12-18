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
        # móveis e loot (cada andar com uma variação)
        if k != 1:
            cama_z(s, -2.0, 3.6, z0)
        if k < 2:
            movel(s, (-1.2, -3.0, z0 + .38), (1.4, .9, .76), 'madeira')
        movel(s, (x1 - .45, -3.4, z0 + .45), (.6, 2.2, .9), 'madeira', top='concreto')
        movel(s, (6.2, 4.45, z0 + .4), (.5, .4, .8), 'azulejo', col=False)
        movel(s, (.6, 4.45, z0 + .95), (1.2, .55, 1.9), 'madeira')
        entulho_leve(s, 3.2, -2.0 + k, z0 + .02, seed=20 + k)
        s.loot_point((x1 - .45, -3.4, z0 + .92), 'comum', 'cozinha')
        s.loot_point((.6, 4.45, z0 + .6), 'comum' if k < 2 else 'incomum', 'quarto')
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
        s.wall('y', -2.6, y0 + TE, y1 - TE, z0, z1, TI, [porta(1.2, .96)], interior=True)
        s.wall('x', 1.0, x0 + TE, -2.6 - TI / 2, z0, z1, TI, [porta(-5.0, .96)], interior=True)
        s.wall('x', 1.6, -2.6 + TI / 2, xh - TI / 2, z0, z1, TI, [porta(0.0, .96), vao(2.4, 1.4)], interior=True)
        s.wall('y', -4.6, 1.0, y1 - TE, z0, z1, TI, [porta(3.2, .96)], interior=True)
        faixas(s, x0, x1, y0, y1, z0, z1 + (PISO2 if k < N - 1 else 0))
        cama_z(s, -6.0, 3.4, z0)
        cama_z(s, .4, 3.6, z0, rot=True)
        movel(s, (-4.0, -3.4, z0 + .38), (1.4, .9, .76), 'madeira')
        movel(s, (x0 + .45, -1.0, z0 + .45), (.6, 2.0, .9), 'madeira', top='concreto')
        movel(s, (-3.6, 5.45, z0 + .4), (.5, .4, .8), 'azulejo', col=False)
        movel(s, (2.6, 5.5, z0 + .95), (1.2, .55, 1.9), 'madeira')
        s.loot_point((x0 + .45, -1.0, z0 + .92), 'comum', 'cozinha')
        s.loot_point((2.6, 5.5, z0 + .6), 'comum' if k % 2 else 'incomum', 'quarto')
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
            cama_z(s, cx - 2.2, 4.4, z0, rot=True)
            movel(s, (cx + 2.0, Y0 + .5, z0 + .45), (2.0, .6, .9), 'madeira', top='concreto')
            movel(s, (a0 + .45 if n == 0 else a1 - .45, -2.0, z0 + .38), (.6, 1.4, .76), 'madeira')
            if (k + n) % 2 == 0:
                s.loot_point((cx + 2.0, Y0 + .5, z0 + .92), 'comum', 'cozinha')
            else:
                entulho_leve(s, cx - 1.0, -2.5, z0 + .02, seed=40 + k * 2 + n)
                s.loot_point((cx - 2.2, 4.4, z0 + .5), 'comum', 'quarto')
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
    s.loot_point((-1.6, -3.4, niv[0] + .1), 'comum', 'hall')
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
    # lojas: farmácia (prateleiras), loja de ferragens (bancadas), loja vazia
    for y in (-3.5, -1.0, 1.5):
        prateleira(s, xh + .4, y, 2.0, eixo='y')
    movel(s, (-4.5, -3.6, z0 + .5), (2.4, .6, 1.0), 'madeira', top='concreto')
    prateleira(s, 4.0, -2.0, 3.0, eixo='y')
    movel(s, (1.5, -1.5, z0 + .45), (2.4, 1.0, .9), 'metal')
    movel(s, (1.5, 4.0, z0 + .6), (2.0, 1.2, 1.2), 'madeira')
    entulho_leve(s, 7.0, 0.0, z0 + .02, seed=51)
    s.loot_point((xh + .4, -1.0, z0 + 1.2), 'incomum', 'farmacia')
    s.loot_point((-4.5, -3.6, z0 + 1.02), 'comum', 'farmacia')
    s.loot_point((1.5, -1.5, z0 + .92), 'incomum', 'ferragens')
    s.loot_point((1.5, 4.0, z0 + 1.22), 'comum', 'deposito')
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
    for (x, y) in ((-4.0, -3.5), (3.6, -3.5), (-1.0, 3.6), (6.5, 3.6)):
        movel(s, (x, y, z0 + .38), (1.6, .8, .76), 'madeira')
    movel(s, (x1 - .45, -3.0, z0 + .7), (.6, 1.0, 1.4), 'metal')
    s.loot_point((x1 - .45, -3.0, z0 + 1.42), 'incomum', 'escritorio')
    s.loot_point((-1.0, 3.6, z0 + .8), 'comum', 'escritorio')
    faixas(s, x0, x1, y0, y1, niv[0], niv[1])
    faixas(s, x0, x1, y0, y1, niv[1], niv[2])
    platibanda(s, x0, x1, y0, y1, niv[2], 1.0, m)
    s.box((0, y0 - .6, niv[0] + 2.75), (x1 - x0 - 1.0, 1.2, .1), 'metal', bevel=0, lod_max=1)      # marquise
    degraus(s, 'x', y0 + TE / 2, xa + .55, 1.2, -1)
    degraus(s, 'x', y1 - TE / 2, xa + .55, 1.0, 1)
    degraus(s, 'x', y1 - TE / 2, 1.5, 1.0, 1)
    s.barrado = (1.0, v.get('barra', 'azulejo'))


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
            movel(s, (1.0, -3.5, z0 + .55), (3.6, .7, 1.1), 'madeira', top='concreto')
            movel(s, (1.0, -2.55, z0 + 1.0), (2.4, .4, 2.0), 'madeira')
            for (x, y) in ((-3.5, 4.5), (0.0, 4.5), (3.5, 5.2)):
                s.box((x, y, z0 + .75), (1.2, 1.2, .06), 'madeira', bevel=.01, lod_max=1)
                s.box((x, y, z0 + .38), (.12, .12, .72), 'metal', col=True, bevel=0, lod_max=1)
            movel(s, (x1 - .45, 4.5, z0 + .45), (.6, 3.0, .9), 'metal', top='concreto')
            s.loot_point((1.0, -3.5, z0 + 1.12), 'incomum', 'recepcao')
            s.loot_point((1.0, -2.55, z0 + 1.2), 'comum', 'recepcao')
            s.loot_point((x1 - .45, 4.5, z0 + .92), 'comum', 'cozinha')
        else:
            s.wall('x', cy0, xh + TI / 2, x1 - TE, z0, z1, TI, [porta(a + .8, .96) for (a, b) in quartos], interior=True)
            s.wall('x', cy1, xh + TI / 2, x1 - TE, z0, z1, TI, [porta(b - .8, .96) for (a, b) in quartos], interior=True)
            for (a, b) in quartos[1:]:
                s.wall('y', a, y0 + TE, cy0 - TI / 2, z0, z1, TI, [], interior=True)
                s.wall('y', a, cy1 + TI / 2, y1 - TE, z0, z1, TI, [], interior=True)
            for n, (a, b) in enumerate(quartos):
                c = (a + b) / 2
                cama_z(s, c - .3, -4.6, z0)
                cama_z(s, c + .3, 4.6, z0)
                movel(s, (b - .4, -1.2, z0 + .4), (.5, .5, .8), 'madeira')
                if (n + k) % 2 == 0:
                    s.loot_point((b - .4, -1.2, z0 + .82), 'comum', 'quarto')
                else:
                    s.loot_point((c + .3, 4.6, z0 + .5), 'comum' if (n + k) % 3 else 'incomum', 'quarto')
            entulho_leve(s, 3.0 + k, 1.0, z0 + .02, seed=60 + k)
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
    # bar
    movel(s, (0.0, -.6, z0 + .55), (3.6, .7, 1.1), 'madeira', top='concreto')
    movel(s, (0.0, 2.25, z0 + 1.0), (3.6, .4, 2.0), 'madeira')
    for (x, y) in ((-1.6, -3.8), (1.4, -4.0)):
        s.box((x, y, z0 + .75), (1.0, 1.0, .06), 'madeira', bevel=.01, lod_max=1)
        s.box((x, y, z0 + .38), (.12, .12, .72), 'metal', col=True, bevel=0, lod_max=1)
    movel(s, (x1 - .45, 4.2, z0 + .45), (.6, 2.2, .9), 'metal', top='concreto')
    s.loot_point((0.0, 2.25, z0 + 1.2), 'comum', 'bar')
    s.loot_point((0.0, -.6, z0 + 1.12), 'incomum', 'bar')
    s.loot_point((x1 - .45, 4.2, z0 + .92), 'comum', 'cozinha')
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
        cama_z(s, -.8, 4.2, z0)
        movel(s, (3.6, 5.45, z0 + .45), (1.8, .6, .9), 'madeira', top='concreto')
        movel(s, (1.0, -3.0, z0 + .38), (1.4, .9, .76), 'madeira')
        s.loot_point((3.6, 5.45, z0 + .92), 'comum', 'cozinha')
        s.loot_point((-.8, 4.2, z0 + .5), 'comum' if k == 1 else 'incomum', 'quarto')
        faixas(s, x0, x1, y0, y1, z0, z1 + (PISO2 if k < N - 1 else 0))
    platibanda(s, x0, x1, y0, y1, niv[N], .9, m)
    degraus(s, 'x', y1 - TE / 2, xa + .55, 1.0, 1)
    degraus(s, 'y', x1 - TE / 2, 4.6, 1.0, 1)
    s.barrado = (1.0, v.get('barra', 'azulejo'))


MODELOS.update({'B01': B01, 'B02': B02, 'B03': B03, 'B04': B04, 'B05': B05, 'B06': B06})
