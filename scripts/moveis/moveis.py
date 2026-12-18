# Kit de móveis e objetos — Arena Survival (Blender 5.x)
#
# Gera os móveis do plano de mobília (lote M0: quarto, sala, cozinha, banheiro e
# decoração) com as mesmas primitivas do kit de construções (scripts/construcoes/kit.py,
# executado antes). Cada móvel vira um .glb próprio em assets/moveis/ (sem imagens:
# o jogo troca cada material M_<nome> pelo material compartilhado das construções) e
# uma entrada em assets/moveis/moveis.json com nome, caixas de colisão, ponto de
# vasculhar e triângulos.
#
# Convenções: origem no centro do móvel, no piso (z = 0). Frente para −Y (o lado
# que o jogador usa). Móvel encostado na parede: a parede fica em +Y.
# Versões "_r" são o mesmo móvel revirado (portas abertas, gavetas para fora, caído).
#
# Uso: exec(kit.py); exec(moveis.py); gerar_moveis(pasta_assets)

import bpy, bmesh, math, os, json
from mathutils import Vector, Matrix

TILE.update({'tecido': .6, 'ceramica': 1.0, 'esmalte': 1.0, 'plastico': 1.0, 'espelho': 1.0, 'inox': 1.0})

# Cores (multiplicam a textura pela cor de vértice).
COR = {
    'branco': (1, 1, 1), 'creme': (.95, .9, .78), 'cinza': (.62, .63, .62), 'grafite': (.28, .29, .3),
    'marrom': (.55, .38, .26), 'vinho': (.52, .16, .16), 'verde': (.36, .48, .34), 'azul': (.32, .42, .58),
    'mostarda': (.78, .62, .28), 'rosa': (.86, .62, .6), 'preto': (.12, .12, .13), 'terracota': (.72, .38, .25),
    'palha': (.78, .7, .5), 'colchao': (.86, .84, .78), 'papel': (.9, .88, .82), 'azul_claro': (.62, .74, .84),
    # marcador: o jogo troca esta cor pela cor escolhida para cada móvel na casa (sofá, cobertor, cortina...)
    'tinta': (1, 0, 1),
}
# cor de cada móvel pintável quando a casa não escolhe outra
TINTA_PADRAO = {'Q01': 'vinho', 'Q02': 'azul', 'S01': 'mostarda', 'S02': 'verde', 'S07': 'vinho', 'D02': 'creme',
                'Q03': 'verde', 'Q10': 'vinho', 'S10': 'mostarda'}


class Movel(Construcao):
    """Construção de um móvel: mesmas primitivas, mais cor por caixa e cilindros."""

    def __init__(self, ident):
        super().__init__(ident, 0)
        self.floor = 0.0
        self.eave = 99
        self.tint = {}        # face -> cor
        self.busca = None

    def box(self, c, s, mat, cor=None, bevel=.008, col=False, **kw):
        antes = set(self.bm.faces) if cor else None
        kw['interior'] = True     # sem a sujeira de chão das paredes de fora
        made = super().box(c, s, mat, bevel=bevel, col=col, **kw) or []
        if cor:
            rgb = COR[cor] if isinstance(cor, str) else cor
            # o bevel cria faces novas: pinta todas as faces criadas por esta caixa
            for f in set(self.bm.faces) - antes:
                self.tint[f] = rgb
        return made

    def cil(self, c, r, h, mat, seg=12, cor=None, r2=None, eixo='z'):
        """Cilindro (ou cone com r2) de centro c, raio r e altura h ao longo do eixo."""
        bm = self.bm
        antes = set(bm.faces)
        res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r,
                                    radius2=r if r2 is None else r2, depth=h)
        vs = res['verts']
        if eixo == 'x':
            bmesh.ops.rotate(bm, verts=vs, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'))
        elif eixo == 'y':
            bmesh.ops.rotate(bm, verts=vs, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
        bmesh.ops.translate(bm, verts=vs, vec=Vector(c))
        idx = self.mi(mat)
        rgb = (COR[cor] if isinstance(cor, str) else cor) if cor else None
        for f in set(bm.faces) - antes:
            f.material_index = idx
            self.interior_faces.add(f)
            if rgb:
                self.tint[f] = rgb

    def girar(self, ang, eixo='Z', centro=(0, 0, 0), faces=None):
        """Gira a geometria já feita (ou só as faces dadas)."""
        vs = list({v for f in (faces or self.bm.faces) for v in f.verts}) if faces else list(self.bm.verts)
        bmesh.ops.rotate(self.bm, verts=vs, cent=centro, matrix=Matrix.Rotation(ang, 3, eixo))

    def vasculhar(self, p, tabela, tempo=2.0):
        self.busca = {'p': [round(v, 3) for v in p], 'tabela': tabela, 'tempo': tempo}

    def finish(self, barrado=None):
        super().finish(None)
        for f, rgb in self.tint.items():
            if not f.is_valid:
                continue
            for loop in f.loops:
                g = loop[self.col]
                loop[self.col] = (g[0] * rgb[0], g[1] * rgb[1], g[2] * rgb[2], 1.0)


# ---------------------------------------------------------------------------
# peças repetidas
# ---------------------------------------------------------------------------
def _pes(s, x0, x1, y0, y1, h, t=.04, mat='madeira', cor=None):
    for x in (x0 + t / 2, x1 - t / 2):
        for y in (y0 + t / 2, y1 - t / 2):
            s.box((x, y, h / 2), (t, t, h), mat, cor=cor, bevel=.004)


def _puxador(s, x, y, z, vertical=True):
    s.box((x, y - .012, z), (.018, .02, .14) if vertical else (.12, .02, .018), 'inox', bevel=.003)


def _porta_armario(s, xc, w, y, z0, h, mat='madeira_pintada', cor=None, aberta=0, dobradica=-1, puxa=True):
    """Folha de porta na frente (y). aberta: 0 fechada, 1 aberta a 90° para a frente."""
    if aberta:
        xh = xc + dobradica * w / 2
        s.box((xh, y - w / 2, z0 + h / 2), (.02, w, h), mat, cor=cor, bevel=.004)
        if puxa:
            _puxador(s, xh - dobradica * .03, y - w + .06, z0 + h / 2, True)
    else:
        s.box((xc, y - .01, z0 + h / 2), (w - .006, .02, h), mat, cor=cor, bevel=.004)
        if puxa:
            _puxador(s, xc - dobradica * (w / 2 - .06), y - .02, z0 + h / 2)


def _gaveta(s, xc, w, y, z0, h, cor=None, aberta=0.0, mat='madeira_pintada'):
    s.box((xc, y - .01 - aberta, z0 + h / 2), (w - .01, .02, h - .01), mat, cor=cor, bevel=.004)
    if aberta:
        s.box((xc, y - aberta / 2, z0 + .04), (w - .06, aberta, .02), 'madeira', bevel=0)
        s.box((xc - w / 2 + .04, y - aberta / 2, z0 + h / 2 - .02), (.015, aberta, h - .08), 'madeira', bevel=0)
        s.box((xc + w / 2 - .04, y - aberta / 2, z0 + h / 2 - .02), (.015, aberta, h - .08), 'madeira', bevel=0)
    s.box((xc, y - .03 - aberta, z0 + h / 2), (.1, .02, .02), 'inox', bevel=.003)


def _roupas(s, x, y, z, n=4, seed=1):
    cores = ['azul', 'vinho', 'cinza', 'mostarda', 'verde', 'branco', 'grafite', 'rosa']
    for i in range(n):
        a = (seed * 7 + i * 3) % 8
        dx = ((seed * 13 + i * 5) % 9 - 4) * .07
        dy = ((seed * 5 + i * 11) % 7 - 3) * .06
        s.box((x + dx, y + dy, z + .015 + i * .012), (.42 - (i % 2) * .1, .3 + (i % 3) * .05, .03), 'tecido', cor=cores[a], bevel=.006)


# ---------------------------------------------------------------------------
# Quarto
# ---------------------------------------------------------------------------
def _cama(s, w, cor_cob, travesseiros):
    d = 2.0
    s.box((0, 0, .2), (w + .06, d + .04, .14), 'madeira', bevel=.01)                        # estrado
    _pes(s, -w / 2 - .03, w / 2 + .03, -d / 2 - .02, d / 2 + .02, .14, .06)
    s.box((0, d / 2 + .03, .5), (w + .1, .05, 1.0), 'madeira', bevel=.012)                  # cabeceira
    s.box((0, d / 2 + .03, .99), (w + .14, .08, .04), 'madeira', bevel=.01)
    s.box((0, -d / 2 - .03, .25), (w + .1, .05, .5), 'madeira', bevel=.012)                 # peseira
    s.box((0, 0, .38), (w - .04, d - .06, .22), 'tecido', cor='colchao', bevel=.03)          # colchão
    s.box((0, -.18, .5), (w + .02, d * .62, .03), 'tecido', cor=cor_cob, bevel=.012)         # cobertor
    s.box((0, -.18 - d * .31, .38), (w + .02, .03, .2), 'tecido', cor=cor_cob, bevel=.008)
    for i in range(travesseiros):
        x = 0 if travesseiros == 1 else (-.33 if i == 0 else .33) * (w / 1.4)
        s.box((x, d / 2 - .3, .53), (min(.6, w - .2), .36, .1), 'tecido', cor='branco', bevel=.035)
    s.cols.append(((0, 0, .3), (w + .1, d + .08, .6), None))


def Q01(s, v):
    _cama(s, 1.4, v.get('cor', 'tinta'), 2)


def Q02(s, v):
    _cama(s, .9, v.get('cor', 'tinta'), 1)


def _guarda_roupa(s, w, portas, revirado=False, espelho=False):
    d, h = .58, 1.95
    s.box((0, 0, h / 2 + .05), (w, d - .02, h - .1), {'*': 'madeira', '-y': 'madeira'}, bevel=.01)
    s.box((0, 0, .025), (w - .04, d - .06, .05), 'madeira', bevel=0)                          # rodapé
    s.box((0, 0, h + .015), (w + .03, d + .01, .03), 'madeira', bevel=.006)                   # tampo
    pw = w / portas
    for i in range(portas):
        xc = -w / 2 + pw * (i + .5)
        dob = -1 if i % 2 == 0 else 1
        aberta = revirado and i != 1
        mat = 'espelho' if (espelho and i == portas // 2 and not aberta) else 'madeira'
        _porta_armario(s, xc, pw, -d / 2 + .01, .08, h - .15, mat=mat, aberta=aberta, dobradica=dob)
    if revirado:
        # cabides e roupas caídas na frente
        s.box((0, -.02, h - .3), (w - .1, .02, .02), 'inox', bevel=0)
        _roupas(s, -.1, -d / 2 - .35, 0, 5, 3)
        _roupas(s, .15, -.05, .08, 2, 5)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, 1.0), 'quarto', 2.5)


def Q05(s, v):
    _guarda_roupa(s, 1.0, 2)


def Q05_r(s, v):
    _guarda_roupa(s, 1.0, 2, revirado=True)


def Q06(s, v):
    _guarda_roupa(s, 1.5, 3, espelho=True)


def Q06_r(s, v):
    _guarda_roupa(s, 1.5, 3, revirado=True, espelho=True)


def _comoda(s, revirado=False):
    w, d, h = .9, .45, .86
    s.box((0, .01, h / 2 + .04), (w, d - .02, h - .08), 'madeira', bevel=.01)
    _pes(s, -w / 2 + .02, w / 2 - .02, -d / 2 + .03, d / 2 - .01, .08, .05)
    s.box((0, 0, h + .015), (w + .03, d + .02, .03), 'madeira', bevel=.008)
    for i in range(4):
        z0 = .1 + i * .185
        ab = (.22 if i == 1 else .12 if i == 3 else 0) if revirado else 0
        _gaveta(s, 0, w - .04, -d / 2 + .01, z0, .18, aberta=ab, mat='madeira')
    if revirado:
        _roupas(s, .05, -d / 2 - .4, 0, 4, 7)
    else:
        s.box((.25, .05, h + .1), (.18, .12, .17), 'madeira', bevel=.006)                  # porta-retrato
        s.box((.25, .04, h + .1), (.14, .01, .13), 'tecido', cor='azul_claro', bevel=0)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, .6), 'quarto', 2.0)


def Q07(s, v):
    _comoda(s)


def Q07_r(s, v):
    _comoda(s, True)


def Q08(s, v):
    w, d, h = .45, .4, .56
    s.box((0, 0, h / 2 + .04), (w, d, h - .08), 'madeira', bevel=.008)
    _pes(s, -w / 2 + .02, w / 2 - .02, -d / 2 + .02, d / 2 - .02, .08, .04)
    s.box((0, 0, h + .012), (w + .02, d + .02, .024), 'madeira', bevel=.006)
    _gaveta(s, 0, w - .04, -d / 2, .32, .2, mat='madeira')
    s.box((0, -d / 2 + .01, .19), (w - .06, .01, .2), 'escuro', bevel=0)                    # nicho
    # abajur
    s.cil((.08, .05, h + .04), .06, .03, 'plastico', cor='creme')
    s.cil((.08, .05, h + .18), .012, .26, 'inox', seg=6)
    s.cil((.08, .05, h + .36), .13, .16, 'tecido', cor='creme', r2=.08)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, .4), 'criado', 1.2)


# ---------------------------------------------------------------------------
# Sala
# ---------------------------------------------------------------------------
def _sofa(s, w, cor, lugares):
    d, h = .88, .82
    s.box((0, .02, .16), (w, d - .04, .2), 'tecido', cor=cor, bevel=.02)                     # base
    _pes(s, -w / 2 + .05, w / 2 - .05, -d / 2 + .06, d / 2 - .06, .07, .05, mat='madeira')
    s.box((0, d / 2 - .1, .52), (w - .02, .2, .6), 'tecido', cor=cor, bevel=.04)            # encosto
    for x in (-w / 2 + .09, w / 2 - .09):
        s.box((x, .0, .42), (.18, d - .02, .44), 'tecido', cor=cor, bevel=.04)              # braços
    lw = (w - .36) / lugares
    for i in range(lugares):
        x = -w / 2 + .18 + lw * (i + .5)
        s.box((x, -.08, .33), (lw - .02, d - .3, .14), 'tecido', cor=cor, bevel=.035)       # assentos
        s.box((x, d / 2 - .26, .58), (lw - .04, .14, .38), 'tecido', cor=cor, bevel=.04)    # almofadas
    s.cols.append(((0, 0, h / 2), (w, d, h), None))


def S01(s, v):
    _sofa(s, 2.0, v.get('cor', 'tinta'), 3)


def S02(s, v):
    _sofa(s, .86, v.get('cor', 'tinta'), 1)


def S03(s, v):
    w, d, h = 1.1, .45, .55
    s.box((0, 0, h / 2 + .05), (w, d, h - .1), 'madeira', bevel=.01)
    _pes(s, -w / 2 + .03, w / 2 - .03, -d / 2 + .03, d / 2 - .03, .1, .04, mat='inox')
    s.box((-.26, -d / 2 + .005, .3), (.48, .01, .36), 'escuro', bevel=0)                       # nicho aberto
    s.box((-.26, -.02, .3), (.46, d - .06, .02), 'madeira', bevel=0)
    _gaveta(s, .27, .5, -d / 2 + .005, .1, .4, mat='madeira')
    # TV de tubo
    tz = h + .24
    s.box((0, .02, tz), (.62, .42, .46), 'plastico', cor='grafite', bevel=.03)
    s.box((0, .2, tz), (.44, .2, .36), 'plastico', cor='grafite', bevel=.04)
    s.box((-.04, -.19, tz + .02), (.46, .02, .36), 'escuro', bevel=.012)
    s.box((.25, -.19, tz - .06), (.06, .015, .18), 'plastico', cor='preto', bevel=0)
    s.cil((.08, .12, tz + .26), .008, .3, 'inox', seg=5, eixo='z')                            # antena
    s.cols.append(((0, 0, (h + .47) / 2), (w, d, h + .47), None))
    s.vasculhar((.27, -d / 2 - .05, .3), 'sala', 1.5)


def S04(s, v):
    w, d, h = .95, .52, .4
    s.box((0, 0, h - .02), (w, d, .04), 'madeira', bevel=.008)
    _pes(s, -w / 2 + .03, w / 2 - .03, -d / 2 + .03, d / 2 - .03, h - .04, .045)
    s.box((0, 0, .1), (w - .06, d - .06, .02), 'madeira', bevel=0)
    s.box((.2, .05, h + .015), (.22, .16, .03), 'tecido', cor='papel', bevel=.004)          # revistas
    s.cols.append(((0, 0, h / 2), (w, d, h), None))


def S05(s, v):
    w, d, h = 1.0, .34, 1.85
    s.box((0, 0, h - .015), (w, d, .03), 'madeira', bevel=.006)
    for x in (-w / 2 + .015, w / 2 - .015):
        s.box((x, 0, h / 2), (.03, d, h), 'madeira', bevel=.006)
    s.box((0, d / 2 - .005, h / 2), (w - .03, .01, h), 'madeira', bevel=0)
    cores = ['vinho', 'azul', 'verde', 'mostarda', 'grafite', 'creme', 'marrom', 'azul_claro']
    for i in range(5):
        z = .06 + i * .43
        s.box((0, 0, z), (w - .03, d - .01, .025), 'madeira', bevel=.004)
        if i == 4:
            continue
        x = -w / 2 + .06
        k = i * 3
        while x < w / 2 - .12:
            bw = .03 + ((k * 7) % 4) * .012
            bh = .22 + ((k * 5) % 5) * .025
            if (k + i) % 9 == 4:
                x += .14
                k += 1
                continue
            s.box((x + bw / 2, -.02, z + .0125 + bh / 2), (bw, .22, bh), 'tecido', cor=cores[k % 8], bevel=0)
            x += bw + .004
            k += 1
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, 1.1), 'estante', 2.0)


def S06(s, v):
    w, d, h = 1.0, .45, 1.85
    s.box((0, 0, .45), (w, d, .82), 'madeira', bevel=.01)
    _pes(s, -w / 2 + .03, w / 2 - .03, -d / 2 + .03, d / 2 - .03, .06, .04)
    for i in range(2):
        _porta_armario(s, -w / 4 + i * w / 2, w / 2, -d / 2 + .01, .1, .7, mat='madeira', dobradica=-1 if i == 0 else 1)
    # parte de cima com portas de vidro e pratos
    s.box((0, .04, 1.36), (w - .02, d - .1, .02), 'madeira', bevel=0)
    s.box((0, .04, 1.84), (w, d - .08, .04), 'madeira', bevel=.006)
    for x in (-w / 2 + .02, w / 2 - .02):
        s.box((x, .04, 1.35), (.04, d - .08, 1.0), 'madeira', bevel=.004)
    s.box((0, d / 2 - .03, 1.35), (w - .04, .02, .98), 'madeira', bevel=0)
    s.box((0, .04, 1.6), (w - .06, d - .12, .015), 'vidro', bevel=0)
    for k in range(4):
        s.cil((-.33 + k * .22, .12, 1.18 + .0), .09, .012, 'ceramica', seg=14, eixo='y')
        s.cil((-.3 + k * .2, .1, 1.7), .035, .14, 'vidro', seg=8)
    s.box((0, -d / 2 + .06, 1.35), (w - .04, .015, .94), 'vidro', bevel=0)
    s.box((0, -d / 2 + .06, 1.35), (.02, .02, .94), 'madeira', bevel=0)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, .5), 'sala', 2.0)


def S07(s, v):
    s.box((0, 0, .006), (2.0, 1.4, .012), 'tecido', cor=v.get('cor', 'tinta'), bevel=0)
    s.box((0, 0, .0125), (1.7, 1.1, .002), 'tecido', cor='creme', bevel=0)
    s.box((0, 0, .014), (1.4, .8, .002), 'tecido', cor=v.get('cor', 'tinta'), bevel=0)


def S08(s, v):
    s.cil((0, 0, .015), .16, .03, 'inox', seg=14)
    s.cil((0, 0, .8), .012, 1.55, 'inox', seg=6)
    s.cil((0, 0, 1.55), .22, .26, 'tecido', cor='creme', r2=.14, seg=14)


# ---------------------------------------------------------------------------
# Cozinha
# ---------------------------------------------------------------------------
def K01(s, v):
    w, d, h = 1.2, .8, .76
    s.box((0, 0, h - .02), (w, d, .04), 'madeira', bevel=.008)
    s.box((0, 0, h - .07), (w - .1, d - .1, .06), 'madeira', bevel=.004)
    _pes(s, -w / 2 + .05, w / 2 - .05, -d / 2 + .05, d / 2 - .05, h - .04, .055)
    s.box((-.15, .05, h + .006), (.5, .34, .012), 'tecido', cor='rosa', bevel=0)             # toalhinha
    s.cil((-.15, .05, h + .05), .05, .09, 'ceramica', cor='terracota', r2=.07)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))


def _cadeira(s):
    sw, sd, sh = .44, .44, .46
    s.box((0, 0, sh - .02), (sw, sd, .04), 'madeira', bevel=.006)
    _pes(s, -sw / 2 + .02, sw / 2 - .02, -sd / 2 + .02, sd / 2 - .02, sh - .04, .035)
    for x in (-sw / 2 + .02, sw / 2 - .02):
        s.box((x, sd / 2 - .02, sh + .22), (.035, .035, .44), 'madeira', bevel=.004)
    s.box((0, sd / 2 - .02, sh + .36), (sw - .02, .025, .14), 'madeira', bevel=.004)
    s.box((0, sd / 2 - .02, sh + .14), (sw - .02, .02, .05), 'madeira', bevel=.003)


def K02(s, v):
    _cadeira(s)


def K02_r(s, v):
    _cadeira(s)
    # caída de costas: gira 90° em X (o encosto vai para o chão atrás)
    s.girar(-math.pi / 2, 'X', centro=(0, .22, 0))
    bmesh.ops.translate(s.bm, verts=list(s.bm.verts), vec=Vector((0, 0, .02)))


def K03(s, v):
    w, d, h = .56, .6, .86
    s.box((0, 0, h / 2), (w, d, h - .02), 'esmalte', bevel=.012)
    s.box((0, 0, h - .005), (w - .04, d - .06, .01), 'inox', bevel=0)
    for x in (-.13, .13):
        for y in (-.12, .14):
            s.cil((x, y, h + .012), .055, .02, 'escuro', seg=10)
            s.box((x, y, h + .025), (.15, .015, .01), 'escuro', bevel=0)
            s.box((x, y, h + .025), (.015, .15, .01), 'escuro', bevel=0)
    s.box((0, d / 2 - .03, h + .09), (w, .04, .18), 'esmalte', bevel=.008)                  # espelho do fogão
    s.box((0, -d / 2 - .005, .45), (w - .08, .02, .5), 'esmalte', bevel=.006)               # porta do forno
    s.box((0, -d / 2 - .016, .48), (.3, .005, .2), 'escuro', bevel=0)                        # visor
    s.box((0, -d / 2 - .035, .74), (.42, .025, .025), 'inox', bevel=.004)                    # puxador
    for k in range(4):
        s.cil((-.18 + k * .12, -d / 2 - .02, .8), .018, .03, 'plastico', cor='preto', seg=8, eixo='y')
    # botijão ao lado
    s.cil((w / 2 + .2, .05, .28), .15, .5, 'esmalte', cor=(.2, .35, .62), seg=14)
    s.cil((w / 2 + .2, .05, .56), .06, .08, 'inox', seg=8)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, .45), 'fogao', 1.5)


def _geladeira(s, aberta=False):
    w, d, h = .66, .66, 1.72
    s.box((0, 0, h / 2 + .03), (w, d, h - .06), 'esmalte', bevel=.03)
    s.box((0, 0, .02), (w - .06, d - .06, .04), 'escuro', bevel=0)
    if aberta:
        # porta de baixo escancarada (dobradiça à direita), prateleiras vazias e uma lata caída
        s.box((0, -d / 2 + .02, .72), (w - .08, .02, 1.2), 'escuro', bevel=0)
        s.box((0, -d / 2 + .04, .7), (w - .1, .04, 1.18), 'esmalte', bevel=0)
        s.box((w / 2 - .02, -d / 2 - w / 2 + .02, .72), (.05, w - .04, 1.24), 'esmalte', bevel=.01)
        for z in (.4, .75, 1.05):
            s.box((0, -d / 2 + .1, z), (w - .12, .02, .01), 'vidro', bevel=0)
        s.cil((-.1, -d / 2 - .25, .05), .035, .1, 'inox', seg=8, eixo='x')
        s.box((0, -d / 2 - .01, 1.55), (w - .02, .02, .3), 'esmalte', bevel=.006)
    else:
        s.box((0, -d / 2 - .01, .72), (w - .02, .02, 1.26), 'esmalte', bevel=.006)
        s.box((0, -d / 2 - .01, 1.55), (w - .02, .02, .32), 'esmalte', bevel=.006)
        s.box((w / 2 - .06, -d / 2 - .04, 1.02), (.025, .03, .5), 'inox', bevel=.004)
    s.box((w / 2 - .06, -d / 2 - .04, 1.5), (.025, .03, .16), 'inox', bevel=.004)
    s.box((.1, -d / 2 - .022, 1.3), (.06, .004, .08), 'tecido', cor='mostarda', bevel=0)      # ímã
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, 1.0), 'geladeira', 1.5)


def K04(s, v):
    _geladeira(s)


def K04_r(s, v):
    _geladeira(s, True)


def K05(s, v):
    w, d, h = 1.2, .56, .9
    s.box((0, .01, h / 2 - .02), (w - .02, d - .04, h - .1), 'esmalte', bevel=.008)
    s.box((0, .02, .04), (w - .06, d - .08, .08), 'escuro', bevel=0)
    for i in range(2):
        _porta_armario(s, -w / 4 + i * w / 2, w / 2 - .01, -d / 2 + .03, .1, .7, mat='esmalte', dobradica=-1 if i == 0 else 1)
    s.box((0, 0, h - .015), (w + .02, d, .03), 'inox', bevel=.004)
    s.box((-.18, .0, h - .018), (.5, .36, .04), 'escuro', bevel=0)                             # cuba
    s.box((-.18, d / 2 - .05, h + .12), (.04, .04, .24), 'inox', bevel=.004)                   # torneira
    s.box((-.18, d / 2 - .14, h + .23), (.03, .2, .03), 'inox', bevel=.004)
    s.box((.32, -.02, h + .06), (.2, .3, .08), 'plastico', cor='verde', bevel=.01)             # escorredor
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, .5), 'pia', 2.0)


def K06(s, v):
    w, d, h, z0 = 1.2, .34, .62, 1.5
    s.box((0, 0, z0 + h / 2), (w, d, h), 'esmalte', bevel=.008)
    for i in range(3):
        _porta_armario(s, -w / 3 + i * w / 3, w / 3 - .01, -d / 2 + .01, z0 + .02, h - .04, mat='esmalte', dobradica=-1 if i < 2 else 1)
    s.cols.append(((0, 0, z0 + h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, z0 + .2), 'armario_cozinha', 1.5)


# ---------------------------------------------------------------------------
# Banheiro e serviço
# ---------------------------------------------------------------------------
def W01(s, v):
    s.cil((0, -.05, .2), .17, .4, 'ceramica', seg=14, r2=.2)
    s.cil((0, -.1, .42), .2, .04, 'ceramica', seg=16)
    s.cil((0, -.1, .45), .21, .02, 'plastico', cor='branco', seg=16)                           # assento
    s.box((0, .23, .62), (.4, .17, .38), 'ceramica', bevel=.02)                               # caixa acoplada
    s.box((0, .23, .82), (.42, .19, .03), 'ceramica', bevel=.008)
    s.box((.12, .23, .85), (.05, .03, .015), 'inox', bevel=0)
    s.cols.append(((0, .02, .4), (.42, .62, .8), None))
    s.vasculhar((0, .23, .85), 'caixa_acoplada', 1.5)


def W02(s, v):
    s.cil((0, .06, .38), .08, .76, 'ceramica', seg=12, r2=.06)
    s.box((0, .02, .8), (.52, .42, .12), 'ceramica', bevel=.03)
    s.box((0, -.0, .855), (.36, .26, .02), 'escuro', bevel=0)
    s.box((0, .18, .92), (.03, .03, .14), 'inox', bevel=.004)
    s.box((0, .12, .98), (.025, .12, .025), 'inox', bevel=.004)


def W03(s, v):
    w = .9
    s.box((0, 0, .03), (w, w, .06), 'ceramica', bevel=.01)
    s.box((-w / 2 + .01, 0, 1.0), (.02, w, 1.88), 'vidro', bevel=0)                          # lateral
    s.box((-w / 2 + .01, 0, 1.95), (.04, w, .03), 'inox', bevel=0)
    s.box((-w / 4, -w / 2 + .01, 1.0), (w / 2, .02, 1.88), 'vidro', bevel=0)                  # porta parcial
    s.box((-w / 4, -w / 2 + .01, 1.95), (w / 2, .04, .03), 'inox', bevel=0)
    s.box((.1, w / 2 - .03, 1.5), (.03, .03, 1.0), 'inox', bevel=.004)                        # cano do chuveiro
    s.box((.1, w / 2 - .17, 2.0), (.03, .3, .03), 'inox', bevel=.004)
    s.cil((.1, w / 2 - .32, 1.96), .1, .05, 'inox', seg=12, r2=.06)
    s.cil((0, 0, .065), .04, .01, 'escuro', seg=8)                                             # ralo
    s.cols.append(((-w / 2 + .01, 0, 1.0), (.04, w, 2.0), None))
    s.cols.append(((-w / 4, -w / 2 + .01, 1.0), (w / 2, .04, 2.0), None))


def W04(s, v):
    w, d, h, z0 = .5, .14, .62, 1.2
    s.box((0, 0, z0 + h / 2), (w, d, h), 'esmalte', bevel=.008)
    s.box((0, -d / 2 - .005, z0 + h / 2), (w - .04, .012, h - .04), 'espelho', bevel=.003)
    s.box((0, -d / 2 + .02, z0 - .03), (w + .06, .12, .02), 'ceramica', bevel=.004)
    s.cil((-.12, -d / 2 - .01, z0 - .0), .025, .1, 'plastico', cor='azul', seg=8)
    s.cols.append(((0, 0, z0 + h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, z0 + .2), 'banheiro', 1.5)


def W05(s, v):
    w, d, h = .62, .56, .86
    s.box((0, 0, h - .14), (w, d, .28), 'concreto', bevel=.012)
    s.box((0, -.04, h - .02), (w - .1, d - .2, .06), 'escuro', bevel=0)
    s.box((0, d / 2 - .06, h + .12), (w, .1, .24), 'concreto', bevel=.01)                    # esfregador
    for x in (-w / 2 + .06, w / 2 - .06):
        s.box((x, 0, (h - .28) / 2), (.08, d - .1, h - .28), 'concreto', bevel=.008)
    s.box((0, d / 2 - .03, h + .32), (.03, .03, .16), 'inox', bevel=.004)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))


# ---------------------------------------------------------------------------
# Decoração e pós-colapso
# ---------------------------------------------------------------------------
def D01(s, v):
    # quadro (paisagem simples) e relógio de parede; a parede fica em +Y
    s.box((0, .0, 1.6), (.64, .03, .48), 'madeira', bevel=.006)
    s.box((0, -.016, 1.64), (.56, .004, .2), 'tecido', cor='azul_claro', bevel=0)
    s.box((0, -.016, 1.5), (.56, .004, .18), 'tecido', cor='verde', bevel=0)
    s.cil((.62, -.0, 1.72), .14, .04, 'plastico', cor='creme', seg=16, eixo='y')
    s.cil((.62, -.022, 1.72), .12, .004, 'tecido', cor='branco', seg=16, eixo='y')
    s.box((.62, -.026, 1.75), (.008, .003, .07), 'escuro', bevel=0)
    s.box((.64, -.026, 1.72), (.05, .003, .008), 'escuro', bevel=0)


def D02(s, v):
    # cortina para janela de 1,2–1,4 m: varão e duas folhas franzidas (parede em +Y)
    cor = v.get('cor', 'tinta')
    s.cil((0, -.06, 2.28), .012, 1.7, 'inox', seg=6, eixo='x')
    for lado in (-1, 1):
        for k in range(4):
            x = lado * (.82 - k * .07)
            s.box((x, -.06 + (k % 2) * .03, 1.2), (.075, .03, 2.12), 'tecido', cor=cor, bevel=.008)


def D03(s, v):
    _roupas(s, 0, 0, 0, 5, 11)
    _roupas(s, .5, .35, 0, 3, 2)
    for k in range(9):
        x = ((k * 37) % 11 - 5) * .11
        y = ((k * 23) % 9 - 4) * .1
        s.box((x, y, .02), (.12 + (k % 3) * .04, .09 + (k % 2) * .05, .03 + (k % 4) * .01), 'tecido', cor='papel', bevel=.01)
    s.cil((-.4, -.3, .04), .035, .12, 'inox', seg=8, eixo='x')
    s.cil((.2, -.42, .04), .04, .14, 'plastico', cor='verde', seg=8, eixo='y')


def D05(s, v):
    s.box((0, 0, .1), (.3, .1, .18), 'plastico', cor='grafite', bevel=.02)
    s.cil((-.06, -.051, .1), .055, .004, 'escuro', seg=14, eixo='y')
    s.box((.08, -.051, .13), (.1, .004, .04), 'vidro', bevel=0)
    s.box((0, 0, .21), (.2, .02, .02), 'inox', bevel=0)
    s.box((.12, .0, .38), (.008, .008, .36), 'inox', bevel=0)
    s.vasculhar((0, -.1, .1), 'radio', 1.0)


def D06(s, v):
    s.cil((0, 0, .16), .14, .32, 'ceramica', cor='terracota', r2=.18, seg=12)
    s.cil((0, 0, .31), .16, .02, 'concreto', seg=12)
    for k in range(7):
        a = k * 0.9
        b = s.bm
        antes = set(b.faces)
        s.box((0, 0, .6), (.012, .012, .6), 'madeira', bevel=0)
        novas = list(set(b.faces) - antes)
        s.girar(.25 + (k % 3) * .12, 'X', centro=(0, 0, .32), faces=novas)
        s.girar(a, 'Z', centro=(0, 0, 0), faces=novas)


# ---------------------------------------------------------------------------
# Lote M1: rural, garagem, decoração (casas R03 a R15)
# ---------------------------------------------------------------------------
def Q03(s, v):
    # beliche de madeira: duas camas de solteiro, escada na lateral
    w, d = .9, 2.0
    for x in (-w / 2 - .02, w / 2 + .02):
        for y in (-d / 2 - .02, d / 2 + .02):
            s.box((x, y, .82), (.07, .07, 1.64), 'madeira', bevel=.008)
    for z, cob in ((.32, v.get('cor', 'tinta')), (1.22, 'azul')):
        s.box((0, 0, z - .05), (w + .04, d, .1), 'madeira', bevel=.008)
        s.box((0, 0, z + .08), (w - .04, d - .06, .16), 'tecido', cor='colchao', bevel=.03)
        s.box((0, -.2, z + .17), (w, d * .6, .03), 'tecido', cor=cob, bevel=.01)
        s.box((0, d / 2 - .28, z + .21), (.55, .34, .09), 'tecido', cor='branco', bevel=.03)
    for y in (-d / 2 - .02, d / 2 + .02):                               # cabeceiras
        s.box((0, y, .62), (w + .04, .04, .35), 'madeira', bevel=.006)
        s.box((0, y, 1.5), (w + .04, .04, .25), 'madeira', bevel=.006)
    s.box((-w / 2 - .02, .15, 1.48), (.04, 1.3, .12), 'madeira', bevel=.006)   # grade de cima
    for k in range(4):                                                    # escada
        s.box((w / 2 + .03, -.6, .45 + k * .3), (.05, .36, .04), 'madeira', bevel=.004)
    s.cols.append(((0, 0, .82), (w + .14, d + .14, 1.64), None))


def Q10(s, v):
    s.box((0, 0, .07), (.9, 1.9, .14), 'tecido', cor='colchao', bevel=.03)
    s.box((.05, -.25, .15), (.95, 1.2, .03), 'tecido', cor=v.get('cor', 'tinta'), bevel=.012)
    s.girar(.12, 'Z')
    s.box((.1, .72, .19), (.5, .3, .1), 'tecido', cor='branco', bevel=.035)
    s.cil((.62, .5, .08), .04, .16, 'inox', seg=8)                        # lata
    s.box((.6, .1, .015), (.3, .22, .03), 'tecido', cor='papel', bevel=.006)


def _bau(s, aberto=False):
    w, d, h = .9, .5, .5
    s.box((0, 0, h / 2), (w, d, h), 'madeira', bevel=.012)
    for x in (-w / 2 + .1, w / 2 - .1):
        s.box((x, 0, h / 2), (.05, d + .02, h + .01), 'metal', bevel=.004)
    if aberto:
        s.box((0, d / 2 + .02, h + d / 2 - .02), (w + .02, .06, d), 'madeira', bevel=.01)
        s.box((0, 0, h - .01), (w - .06, d - .06, .02), 'escuro', bevel=0)
        _roupas(s, -.1, -d / 2 - .3, 0, 3, 4)
    else:
        s.box((0, 0, h + .04), (w + .02, d + .02, .08), 'madeira', bevel=.015)
        s.box((0, -d / 2 - .01, h - .02), (.08, .02, .1), 'metal', bevel=.003)
    s.cols.append(((0, 0, .3), (w, d, .6), None))
    s.vasculhar((0, -d / 2 - .05, .4), 'bau', 2.0)


def Q11(s, v):
    _bau(s)


def Q11_r(s, v):
    _bau(s, True)


def S09(s, v):
    # lareira de tijolo com coifa até o forro (parede em +Y)
    w, d = 1.4, .6
    s.box((0, 0, .45), (w, d, .9), 'tijolo', bevel=.01)
    s.box((0, -.02, .4), (.8, d - .1, .6), 'escuro', bevel=0)            # boca
    s.box((0, -.04, .92), (w + .12, d + .1, .06), 'concreto', bevel=.008)
    s.box((0, .08, 1.65), (.8, .42, 1.4), 'tijolo', bevel=.01)             # coifa
    for k in range(3):
        s.cil((-.15 + k * .15, -.05, .2 + (k % 2) * .06), .05, .5, 'madeira', seg=7, eixo='x')
    s.box((0, -.12, .12), (.5, .3, .02), 'escuro', bevel=0)
    s.cols.append(((0, 0, .47), (w + .12, d + .1, .94), None))


def S10(s, v):
    # rede de dormir presa em dois ganchos (paredes nas pontas, eixo X)
    L = 2.6
    cor = v.get('cor', 'tinta')
    a, n = L / 2 - .45, 10
    zc = lambda x: .5 + (x / a) ** 2 * .55
    for i in range(n):
        xa, xb = -a + 2 * a * i / n, -a + 2 * a * (i + 1) / n
        za, zb = zc(xa), zc(xb)
        xm, zm = (xa + xb) / 2, (za + zb) / 2
        comp = math.hypot(xb - xa, zb - za) + .01
        antes = set(s.bm.faces)
        s.box((xm, 0, zm), (comp, .8 - abs(xm) / a * .35, .03), 'tecido', cor=cor, bevel=.004)
        s.girar(-math.atan2(zb - za, xb - xa), 'Y', centro=(xm, 0, zm), faces=list(set(s.bm.faces) - antes))
    for sx in (-1, 1):
        # cordas do punho até o gancho
        x0, z0 = sx * a, zc(a)
        x1, z1 = sx * (L / 2 - .02), 1.55
        xm, zm = (x0 + x1) / 2, (z0 + z1) / 2
        for dy in (-.16, 0, .16):
            antes = set(s.bm.faces)
            s.box((xm, dy * .5, zm), (math.hypot(x1 - x0, z1 - z0), .012, .012), 'tecido', cor='palha', bevel=0)
            s.girar(-math.atan2(z1 - z0, x1 - x0), 'Y', centro=(xm, dy * .5, zm), faces=list(set(s.bm.faces) - antes))
        s.cil((sx * (L / 2 - .03), 0, 1.56), .025, .06, 'metal', seg=6, eixo='x')
    s.cols.append(((0, 0, .7), (2 * a, .7, .5), None))


def K07(s, v):
    # fogão a lenha de alvenaria com chapa de ferro e cano até o forro (parede em +Y)
    w, d, h = 1.3, .66, .8
    s.box((0, 0, h / 2), (w, d, h), 'tijolo', bevel=.01)
    s.box((0, -.01, h + .015), (w + .04, d + .04, .03), 'concreto', bevel=.006)
    s.box((-.15, -.02, h + .04), (.8, .5, .02), 'metal', cor='grafite', bevel=0)   # chapa
    for x in (-.35, .05):
        s.cil((x, -.04, h + .055), .1, .01, 'metal', cor='preto', seg=12)
    s.box((-.15, -d / 2 - .005, .45), (.36, .02, .26), 'metal', cor='preto', bevel=.004)   # porta da fornalha
    s.box((-.15, -d / 2 - .005, .14), (.36, .02, .12), 'metal', cor='preto', bevel=.004)   # cinzeiro
    s.box((.4, -d / 2 - .005, .42), (.32, .02, .32), 'metal', cor='preto', bevel=.004)     # forno
    s.cil((.48, .18, h + .9), .07, 1.8, 'metal', cor='grafite', seg=10)                    # cano
    s.cil((.3, -.12, h + .1), .12, .16, 'metal', cor='grafite', seg=12)                    # panela
    for k in range(4):                                                                    # lenha embaixo
        s.cil((.38 + (k % 2) * .1, -.5 + (k // 2) * .1, .05 + (k // 2) * .08), .045, .5, 'madeira', seg=6, eixo='x')
    s.cols.append(((0, 0, h / 2), (w, d, h), None))


def K08(s, v):
    # filtro de barro sobre suporte de madeira
    s.box((0, 0, .45), (.42, .38, .9), {'*': 'madeira', '-y': 'madeira'}, bevel=.008)
    s.box((0, -.05, .25), (.36, .3, .02), 'madeira', bevel=0)
    s.cil((0, 0, 1.05), .15, .3, 'ceramica', cor='terracota', seg=14, r2=.14)
    s.cil((0, 0, 1.34), .14, .28, 'ceramica', cor='terracota', seg=14, r2=.12)
    s.cil((0, 0, 1.5), .06, .05, 'ceramica', cor='terracota', seg=10)
    s.cil((0, -.16, .98), .015, .06, 'inox', seg=6, eixo='y')
    s.cil((.1, -.12, .95), .04, .1, 'vidro', seg=8)
    s.cols.append(((0, 0, .75), (.42, .38, 1.5), None))
    s.vasculhar((0, -.25, 1.0), 'filtro', 1.2)


def K09(s, v):
    # mesa de fórmica (tampo azul-claro) com 2 cadeiras de ferro e assento de plástico
    w, d, h = 1.0, .7, .76
    s.box((0, 0, h - .015), (w, d, .03), 'plastico', cor='azul_claro', bevel=.006)
    s.box((0, 0, h - .05), (w - .04, d - .04, .05), 'inox', bevel=0)
    _pes(s, -w / 2 + .03, w / 2 - .03, -d / 2 + .03, d / 2 - .03, h - .05, .03, mat='inox')
    for y, ang in ((-d / 2 - .12, 0), (d / 2 + .12, math.pi)):
        antes = set(s.bm.faces)
        s.box((0, 0, .44), (.4, .4, .04), 'plastico', cor='vinho', bevel=.01)
        _pes(s, -.18, .18, -.18, .18, .42, .025, mat='inox')
        s.box((0, .19, .72), (.38, .03, .24), 'plastico', cor='vinho', bevel=.01)
        for x in (-.17, .17):
            s.box((x, .19, .58), (.025, .025, .3), 'inox', bevel=0)
        novas = list(set(s.bm.faces) - antes)
        s.girar(ang + math.pi, 'Z', faces=novas)
        bmesh.ops.translate(s.bm, verts=list({vv for f in novas for vv in f.verts}), vec=Vector((.15 if y < 0 else -.15, y, 0)))
    s.cols.append(((0, 0, h / 2), (w, d + .5, h), None))


def K10(s, v):
    # mesa grande de madeira de 8 lugares (2,4 × 1,0)
    w, d, h = 2.4, 1.0, .78
    s.box((0, 0, h - .025), (w, d, .05), 'madeira', bevel=.01)
    s.box((0, 0, h - .09), (w - .14, d - .14, .08), 'madeira', bevel=.004)
    for x in (-w / 2 + .1, w / 2 - .1):
        for y in (-d / 2 + .1, d / 2 - .1):
            s.box((x, y, (h - .05) / 2), (.08, .08, h - .05), 'madeira', bevel=.008)
    s.box((0, 0, .18), (w - .3, .06, .06), 'madeira', bevel=.004)
    s.box((-.3, .1, h + .006), (1.2, .45, .012), 'tecido', cor='creme', bevel=0)
    s.cil((.5, -.1, h + .06), .07, .12, 'ceramica', cor='azul', seg=10)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))


def W06(s, v):
    w, d, h = .6, .6, .9
    s.box((0, 0, h / 2), (w, d, h), 'esmalte', bevel=.02)
    s.box((0, .2, h + .06), (w, .14, .12), 'esmalte', bevel=.01)
    s.box((0, -.04, h + .004), (w - .1, .42, .01), 'plastico', cor='grafite', bevel=0)   # tampa
    for k in range(3):
        s.cil((-.15 + k * .15, .13, h + .1), .025, .02, 'plastico', cor='cinza', seg=8, eixo='y')
    s.box((0, -d / 2 - .004, .12), (w - .1, .01, .12), 'escuro', bevel=0)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))


def G01(s, v):
    # bancada de ferramentas com painel perfurado (parede em +Y)
    w, d, h = 1.8, .7, .9
    s.box((0, 0, h - .03), (w, d, .06), 'madeira', bevel=.008)
    _pes(s, -w / 2 + .03, w / 2 - .03, -d / 2 + .03, d / 2 - .03, h - .06, .06, mat='metal')
    s.box((0, .02, .2), (w - .1, d - .1, .03), 'madeira', bevel=0)
    s.box((0, d / 2 - .02, 1.45), (w, .03, .9), 'madeira_pintada', cor='cinza', bevel=.004)
    for k in range(7):
        x = -w / 2 + .2 + k * .23
        s.box((x, d / 2 - .06, 1.35 + (k % 3) * .12), (.04, .03, .28 - (k % 2) * .08), 'metal', cor='vinho' if k % 3 == 0 else None, bevel=.003)
    s.box((.55, 0, h + .08), (.24, .14, .1), 'metal', cor=(.3, .4, .55), bevel=.008)      # morsa
    s.box((-.4, -.1, h + .05), (.4, .2, .1), 'plastico', cor='vinho', bevel=.01)           # caixa de ferramentas
    s.box((-.2, .1, .3), (.5, .35, .17), 'plastico', cor='mostarda', bevel=.01)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, h), 'bancada', 2.0)


def _prateleira_aco(s, revirado=False):
    w, d, h = 1.0, .45, 1.9
    for x in (-w / 2 + .02, w / 2 - .02):
        for y in (-d / 2 + .02, d / 2 - .02):
            s.box((x, y, h / 2), (.035, .035, h), 'metal', bevel=.003)
    cores = ['mostarda', 'vinho', 'azul', 'verde', 'cinza']
    for i in range(5):
        z = .08 + i * .44
        s.box((0, 0, z), (w, d, .02), 'metal', bevel=0)
        if i == 4:
            continue
        for k in range(3 if not revirado else (1 if i % 2 else 0)):
            x = -.32 + k * .32
            if (i + k) % 4 == 3:
                continue
            if (i + k) % 2:
                s.box((x, 0, z + .14), (.26, .32, .26), 'tecido', cor='papel', bevel=.008)
            else:
                s.cil((x, 0, z + .1), .07, .18, 'metal', cor=cores[(i * 3 + k) % 5], seg=10)
    if revirado:
        for k in range(5):
            s.box((-.3 + k * .17, -d / 2 - .35 - (k % 2) * .2, .1), (.24, .28, .2), 'tecido', cor='papel', bevel=.01)
        s.cil((.3, -.7, .07), .07, .18, 'metal', cor='mostarda', seg=10, eixo='x')
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, 1.0), 'prateleira', 2.0)


def G02(s, v):
    _prateleira_aco(s)


def G02_r(s, v):
    _prateleira_aco(s, True)


def G03(s, v):
    caixas = [(-.25, 0, 0, .5, .4, .4), (.27, .02, 0, .45, .42, .36), (-.2, .02, .4, .45, .36, .32),
              (.22, -.03, .36, .4, .36, .3), (0, .05, .72, .4, .32, .26), (.62, -.15, 0, .34, .3, .28)]
    for x, y, z, a, b, c in caixas:
        s.box((x, y, z + c / 2), (a, b, c), 'tecido', cor=(.68, .52, .34), bevel=.01)
        s.box((x, y - b / 2 - .002, z + c * .65), (a * .9, .004, .04), 'tecido', cor=(.82, .74, .55), bevel=0)
    s.cols.append(((.1, 0, .5), (1.1, .5, 1.0), None))
    s.vasculhar((0, -.35, .6), 'caixas', 2.0)


def G04(s, v):
    s.cil((0, 0, .44), .29, .88, 'esmalte', cor=v.get('cor', (.25, .45, .62)), seg=16)
    for z in (.03, .3, .58, .86):
        s.cil((0, 0, z), .3, .03, 'metal', cor='grafite', seg=16)
    s.cil((.15, .05, .89), .03, .02, 'metal', cor='preto', seg=8)
    s.cols.append(((0, 0, .45), (.6, .6, .9), None))
    s.vasculhar((0, -.35, .7), 'tambor', 1.5)


def G05(s, v):
    # palete com sacos de cimento
    s.box((0, 0, .07), (1.2, 1.0, .14), 'madeira', bevel=.006)
    for c in range(3):
        for r in range(3 - c // 2):
            x = -.3 + (r % 2) * .6 if c % 2 == 0 else 0
            y = -.25 + r * .25 if c % 2 == 0 else -.3 + (r % 2) * .6
            if c % 2 == 0 and r > 1:
                continue
            sx, sy = (.58, .4) if c % 2 == 0 else (.4, .58)
            s.box((x, y if c % 2 == 0 else y, .21 + c * .13), (sx, sy, .13), 'tecido', cor='papel', bevel=.03)
    s.cols.append(((0, 0, .3), (1.2, 1.0, .6), None))


def G06(s, v):
    for k in range(4):
        s.cil((0, 0, .1 + k * .2), .32, .2, 'escuro', seg=16)
        s.cil((0, 0, .1 + k * .2), .2, .205, 'metal', cor='grafite', seg=12)
    s.cil((.62, .1, .32), .32, .2, 'escuro', seg=16, eixo='y')
    s.cols.append(((.2, 0, .4), (1.1, .66, .8), None))


def G08(s, v):
    # carrinho de mão (cabo para +Y)
    s.box((0, -.15, .45), (.55, .7, .22), 'metal', cor=(.32, .45, .3), bevel=.04)
    s.box((0, -.15, .34), (.4, .5, .05), 'metal', cor=(.32, .45, .3), bevel=.02)
    for x in (-.2, .2):
        s.box((x, .35, .5), (.035, .9, .035), 'metal', bevel=.004)
        s.box((x, .2, .2), (.03, .03, .4), 'metal', bevel=0)
    s.cil((0, -.6, .2), .2, .08, 'escuro', seg=14, eixo='x')
    s.cols.append(((0, -.05, .35), (.6, 1.3, .7), None))


def A04(s, v):
    # pilha de lenha (encostada na parede em +Y)
    for c in range(4):
        for k in range(8 - c):
            x = -.6 + k * .17 + c * .085
            s.cil((x, 0, .08 + c * .15), .08 + ((k + c) % 3) * .008, .5, 'madeira', seg=6, eixo='y')
    s.box((0, 0, .01), (1.5, .55, .02), 'madeira', bevel=0)
    s.cols.append(((0, 0, .32), (1.5, .55, .64), None))


def D04(s, v):
    # lampião de querosene e velas (vai em cima de mesa)
    s.cil((0, 0, .02), .07, .04, 'metal', cor='vinho', seg=12)
    s.cil((0, 0, .12), .055, .16, 'vidro', seg=12, r2=.045)
    s.cil((0, 0, .22), .06, .04, 'metal', cor='vinho', seg=12)
    s.box((0, 0, .3), (.12, .01, .1), 'metal', bevel=0)
    for k in range(3):
        s.cil((.15 + k * .05, .05 - k * .04, .05), .012, .1 - k * .025, 'plastico', cor='creme', seg=6)
    s.box((.2, .0, .005), (.18, .12, .01), 'ceramica', bevel=0)


def D07(s, v):
    # tábuas pregadas por dentro numa janela de 1,2 m (parede em +Y)
    for k, (z, a) in enumerate(((1.15, .06), (1.45, -.05), (1.75, .1), (2.0, -.02))):
        antes = set(s.bm.faces)
        s.box((0, -.03, z), (1.5, .025, .16), 'madeira', bevel=.004)
        novas = list(set(s.bm.faces) - antes)
        s.girar(a, 'Y', centro=(0, -.03, z), faces=novas)


def D08(s, v):
    # acampamento de sobrevivente: saco de dormir, fogareiro, latas e mochila velha
    s.box((-.3, 0, .06), (.8, 2.0, .12), 'tecido', cor=(.3, .38, .28), bevel=.05)
    s.box((-.3, .78, .12), (.7, .4, .14), 'tecido', cor=(.36, .44, .32), bevel=.06)
    s.cil((.55, -.3, .05), .12, .1, 'metal', cor='grafite', seg=10)
    s.cil((.55, -.3, .14), .1, .1, 'metal', cor='preto', seg=10)
    for k in range(5):
        s.cil((.45 + (k % 3) * .12, .2 + (k // 3) * .14, .05), .035, .1, 'inox', seg=8)
    s.box((.6, .7, .18), (.3, .2, .36), 'tecido', cor=(.45, .36, .24), bevel=.05)
    s.cil((.25, -.75, .12), .045, .24, 'plastico', cor='azul_claro', seg=8)
    s.cols.append(((-.3, 0, .1), (.8, 2.0, .2), None))
    s.vasculhar((.55, .1, .2), 'acampamento', 2.0)


def D09(s, v):
    # entulho: caliça, tijolos e pedaços de reboco
    for k in range(16):
        x = ((k * 37) % 13 - 6) * .1
        y = ((k * 23) % 11 - 5) * .09
        h = .05 + (k % 4) * .04
        mat = 'tijolo' if k % 3 == 0 else 'concreto' if k % 3 == 1 else 'reboco'
        antes = set(s.bm.faces)
        s.box((x, y, h / 2), (.18 + (k % 3) * .08, .1 + (k % 2) * .1, h), mat, bevel=0)
        s.girar(k * .7, 'Z', centro=(x, y, 0), faces=list(set(s.bm.faces) - antes))
    s.box((0, 0, .06), (1.2, .9, .12), 'concreto', cor='cinza', bevel=.06)
    s.cols.append(((0, 0, .1), (1.2, .9, .2), None))


def _queimado(s):
    """Escurece tudo o que já foi feito (carvão) e entorta um pouco."""
    for f in list(s.bm.faces):
        s.tint[f] = (.16, .14, .13)


def D10(s, v):
    # cama de casal queimada: estrado tombado, molas e colchão carbonizado
    w, d = 1.4, 2.0
    s.box((0, 0, .12), (w + .06, d + .04, .1), 'madeira', bevel=.01)
    _pes(s, -w / 2, w / 2, -d / 2, d / 2, .1, .06)
    s.box((0, d / 2 + .03, .4), (w + .1, .05, .7), 'madeira', bevel=.012)
    s.box((.1, -.1, .2), (w - .2, d - .3, .06), 'escuro', bevel=.02)
    for k in range(6):
        s.cil((-.5 + k * .2, -.1, .25), .05, d - .4, 'metal', seg=6, eixo='y')
    _queimado(s)
    s.girar(.08, 'X', centro=(0, -d / 2, 0))
    s.cols.append(((0, 0, .25), (w + .1, d + .08, .5), None))


def D10_s(s, v):
    _sofa(s, 2.0, 'grafite', 3)
    bm = s.bm
    for f in list(bm.faces):
        c = f.calc_center_median()
        if c.z > .5 and abs(c.x) < .5:
            for vv in f.verts:
                vv.co.z -= .18
    _queimado(s)


def D10_a(s, v):
    # guarda-roupa queimado, sem portas
    w, d, h = 1.0, .58, 1.8
    s.box((0, .2, h / 2), (w, .04, h), 'madeira', bevel=.006)
    for x in (-w / 2 + .02, w / 2 - .02):
        s.box((x, 0, h / 2 - .1), (.04, d, h - .2), 'madeira', bevel=.006)
    s.box((0, 0, .05), (w, d, .1), 'madeira', bevel=.006)
    s.box((.2, -d / 2 - .3, .03), (.4, .7, .03), 'madeira', bevel=.006)
    _queimado(s)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))


# ---------------------------------------------------------------------------
# M2: comércio (L), escritório e saúde (O), depósito (G07, G09, A07), hotel (K11) e hall (D11)
# ---------------------------------------------------------------------------
_PROD = ['vinho', 'azul', 'verde', 'mostarda', 'creme', 'terracota', 'azul_claro', 'branco', 'rosa', 'grafite']


def _produtos(s, x0, x1, y, z, prof, k0=0, alto=.24, falha=0, frente=-1):
    """Fileira de produtos numa prateleira: caixas e latas coloridas, de x0 a x1."""
    x, k = x0, k0
    while x < x1 - .1:
        k += 1
        bw = .12 + (k * 7 % 3) * .04
        if falha and (k * 5) % falha == 0:
            x += bw + .03
            continue
        h = alto * (.6 + (k * 3 % 5) * .1)
        cor = _PROD[(k * 3) % len(_PROD)]
        if k % 3 == 0:
            s.cil((x + bw / 2, y, z + h / 2), bw / 2 - .005, h, 'plastico', cor=cor, seg=6)
        else:
            s.box((x + bw / 2, y, z + h / 2), (bw, prof, h), 'tecido', cor=cor, bevel=0)
        x += bw + .015


def _caidos(s, n, x0, y0, seed=1, esp=1.0):
    for k in range(n):
        x = x0 + ((seed * 7 + k * 13) % 11 - 5) * .12 * esp
        y = y0 + ((seed * 3 + k * 5) % 7 - 3) * .1 * esp
        antes = set(s.bm.faces)
        s.box((x, y, .05 + (k % 2) * .03), (.16, .1, .1 + (k % 2) * .06), 'tecido', cor=_PROD[(seed + k * 3) % len(_PROD)], bevel=0)
        s.girar(k * 1.1, 'Z', centro=(x, y, 0), faces=list(set(s.bm.faces) - antes))


def L01(s, v):
    # balcão de loja: base de madeira, vitrine de vidro em cima, produtos dentro
    w, d, h = 1.8, .6, 1.0
    s.box((0, .05, .4), (w, d - .1, .8), 'esmalte', cor='creme', bevel=.008)
    s.box((0, 0, .03), (w - .04, d - .14, .06), 'escuro', bevel=0)
    s.box((0, 0, .81), (w + .02, d, .03), 'madeira', bevel=.006)
    for x in (-w / 2 + .015, w / 2 - .015):
        s.box((x, 0, .9), (.03, d - .02, .16), 'metal', bevel=.003)
    s.box((0, 0, h - .01), (w, d - .02, .02), 'vidro', bevel=0)
    s.box((0, -d / 2 + .02, .9), (w - .04, .01, .16), 'vidro', bevel=0)
    _produtos(s, -w / 2 + .08, w / 2 - .08, -.05, .83, .16, k0=2, alto=.12)
    s.box((.55, .2, h + .1), (.32, .24, .2), 'plastico', cor='grafite', bevel=.01)          # caixa registradora
    s.box((.55, .12, h + .22), (.26, .04, .06), 'escuro', bevel=0)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, d / 2 + .05, .7), 'loja', 2.0)


def _gondola(s, revirado=False):
    w, d, h = 1.8, .9, 1.6
    s.box((0, 0, h / 2), (w, .06, h), 'esmalte', cor='branco', bevel=.004)
    for x in (-w / 2 + .02, w / 2 - .02):
        s.box((x, 0, h / 2), (.04, d, h), 'esmalte', cor='branco', bevel=.004)
    s.box((0, 0, .06), (w, d, .12), 'esmalte', cor='grafite', bevel=.004)
    for i in range(4):
        z = .12 + i * .38
        for sy in (-1, 1):
            s.box((0, sy * (d / 4 + .02), z), (w - .06, d / 2 - .06, .02), 'esmalte', cor='branco', bevel=0)
            _produtos(s, -w / 2 + .06, w / 2 - .06, sy * (d / 4 + .04), z + .01, .26, k0=i * 5 + (sy > 0) * 3,
                      falha=2 if revirado else 7)
    s.box((0, -d / 2 - .002, 1.55), (w * .6, .01, .1), 'plastico', cor='vinho', bevel=0)   # placa
    if revirado:
        _caidos(s, 8, 0, -d / 2 - .5, 3)
        _caidos(s, 6, .2, d / 2 + .45, 5)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, .9), 'gondola', 2.0)


def L02(s, v):
    _gondola(s)


def L02_r(s, v):
    _gondola(s, True)


def L03(s, v):
    # freezer horizontal com tampa de vidro
    w, d, h = 1.5, .7, .85
    s.box((0, 0, h / 2 + .03), (w, d, h - .06), 'esmalte', bevel=.03)
    s.box((0, 0, .03), (w - .1, d - .1, .06), 'escuro', bevel=0)
    s.box((0, 0, h + .01), (w - .06, d - .06, .02), 'metal', cor='cinza', bevel=.004)
    s.box((0, 0, h + .025), (w - .14, d - .14, .01), 'vidro', bevel=0)
    _produtos(s, -w / 2 + .1, w / 2 - .1, 0, h - .2, .4, k0=4, alto=.15, falha=3)
    s.box((0, -d / 2 - .002, .55), (.9, .01, .14), 'plastico', cor='azul', bevel=0)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, h), 'freezer', 1.5)


def L04(s, v):
    # geladeira de bebidas com porta de vidro
    w, d, h = .7, .7, 2.0
    s.box((0, .03, h / 2), (w, d - .06, h), 'esmalte', cor=(.75, .18, .16), bevel=.02)
    s.box((0, -d / 2 + .04, 1.0), (w - .1, .02, 1.6), 'escuro', bevel=0)
    for i in range(5):
        z = .22 + i * .33
        s.box((0, 0, z), (w - .1, d - .14, .02), 'metal', bevel=0)
        for k in range(5):
            if (i + k) % 6 == 5:
                continue
            s.cil((-.24 + k * .12, -.12, z + .12), .035, .22, 'plastico',
                  cor=['vinho', 'verde', 'mostarda', 'azul_claro', 'creme'][(i + k) % 5], seg=6)
    s.box((0, -d / 2 + .01, 1.0), (w - .06, .02, 1.66), 'vidro', bevel=0)
    s.box((0, -d / 2 + .01, 1.86), (w, .04, .22), 'plastico', cor='branco', bevel=.006)
    s.box((w / 2 - .06, -d / 2 - .02, 1.0), (.03, .03, .5), 'inox', bevel=.004)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, 1.0), 'bebidas', 1.5)


def L05(s, v):
    # caixa de supermercado: esteira, registradora e banco do operador
    w, d, h = 1.8, .8, .9
    s.box((0, .1, h / 2), (w, .6, h), 'esmalte', cor='cinza', bevel=.01)
    s.box((-.2, .1, h + .01), (1.3, .44, .02), 'escuro', bevel=0)
    s.box((.72, .1, h + .1), (.3, .3, .2), 'plastico', cor='grafite', bevel=.01)
    s.box((.72, .02, h + .3), (.26, .04, .18), 'escuro', bevel=0)
    s.box((-.9, .1, h + .35), (.04, .04, .7), 'metal', bevel=.004)
    s.box((-.9, .1, h + .75), (.08, .08, .16), 'plastico', cor='verde', bevel=.01)          # sinal do caixa
    s.cil((.6, -.3, .3), .03, .6, 'metal', seg=8)
    s.cil((.6, -.3, .62), .18, .05, 'plastico', cor='grafite', seg=12)
    s.cols.append(((0, .1, h / 2), (w, .6, h), None))


def L06(s, v):
    # mesa de plástico de bar com 4 cadeiras
    c = v.get('cor', 'branco')
    s.box((0, 0, .71), (.7, .7, .03), 'plastico', cor=c, bevel=.01)
    for x in (-.31, .31):
        for y in (-.31, .31):
            s.box((x, y, .35), (.05, .05, .7), 'plastico', cor=c, bevel=.006)
    for k, (x, y, a) in enumerate(((0, -.62, 0), (0, .62, math.pi), (-.62, 0, -math.pi / 2), (.62, 0, math.pi / 2))):
        antes = set(s.bm.faces)
        s.box((0, 0, .42), (.44, .42, .03), 'plastico', cor=c, bevel=.01)
        s.box((0, -.2, .7), (.44, .03, .5), 'plastico', cor=c, bevel=.01)
        for px in (-.19, .19):
            for py in (-.18, .18):
                s.box((px, py, .21), (.04, .04, .42), 'plastico', cor=c, bevel=.005)
        novas = list(set(s.bm.faces) - antes)
        s.girar(a, 'Z', faces=novas)
        vs = list({vv for f in novas for vv in f.verts})
        bmesh.ops.translate(s.bm, verts=vs, vec=Vector((x, y, 0)))
    s.cols.append(((0, 0, .37), (.72, .72, .74), None))


def L07(s, v):
    # banqueta alta de bar
    s.cil((0, 0, .74), .18, .06, 'tecido', cor=v.get('cor', 'vinho'), seg=12)
    s.cil((0, 0, .37), .025, .7, 'inox', seg=8)
    s.cil((0, 0, .25), .14, .02, 'inox', seg=10)
    s.cil((0, 0, .015), .2, .03, 'metal', cor='grafite', seg=12)


def _farmacia(s, revirado=False):
    w, d, h = 1.2, .4, 2.0
    s.box((0, d / 2 - .01, h / 2), (w, .02, h), 'esmalte', bevel=0)
    for x in (-w / 2 + .015, w / 2 - .015):
        s.box((x, 0, h / 2), (.03, d, h), 'esmalte', bevel=.004)
    s.box((0, 0, h - .02), (w, d, .04), 'esmalte', bevel=.004)
    s.box((0, 0, .05), (w, d, .1), 'plastico', cor='verde', bevel=.004)
    for i in range(5):
        z = .1 + i * .36
        s.box((0, 0, z), (w - .04, d - .02, .02), 'esmalte', bevel=0)
        _produtos(s, -w / 2 + .05, w / 2 - .05, -.02, z + .01, .18, k0=i * 4 + 1, alto=.16, falha=2 if revirado else 9)
    s.box((0, -d / 2 - .003, h + .08), (w, .02, .16), 'plastico', cor='verde', bevel=.004)
    if revirado:
        _caidos(s, 9, 0, -d / 2 - .4, 2, .8)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, 1.0), 'farmacia', 2.0)


def L08(s, v):
    _farmacia(s)


def L08_r(s, v):
    _farmacia(s, True)


def L09(s, v):
    # carrinho de supermercado (grade de arame resumida em barras)
    w, d = .55, .85
    s.box((0, 0, .5), (w, d, .02), 'inox', bevel=0)
    for z in (.62, .78, .94):
        for x in (-w / 2, w / 2):
            s.box((x, 0, z), (.015, d, .015), 'inox', bevel=0)
        s.box((0, d / 2, z), (w, .015, .015), 'inox', bevel=0)
        s.box((0, -d / 2, z), (w, .015, .015), 'inox', bevel=0)
    for k in range(5):
        x = -w / 2 + k * w / 4
        s.box((x, d / 2, .73), (.012, .012, .44), 'inox', bevel=0)
        s.box((x, -d / 2, .73), (.012, .012, .44), 'inox', bevel=0)
    for y in (-d / 2 + .1, -d / 4, 0, d / 4):
        for x in (-w / 2, w / 2):
            s.box((x, y, .73), (.012, .012, .44), 'inox', bevel=0)
    s.box((0, d / 2 + .12, 1.0), (w, .03, .03), 'plastico', cor='vinho', bevel=.006)
    for x in (-w / 2, w / 2):
        s.box((x, d / 2 + .06, .97), (.02, .14, .02), 'inox', bevel=0)
        s.box((x, 0, .25), (.025, d - .1, .025), 'inox', bevel=0)
        for y in (-d / 2 + .06, d / 2 - .06):
            s.box((x, y, .27), (.02, .02, .46), 'inox', bevel=0)
            s.cil((x, y, .05), .045, .03, 'plastico', cor='preto', seg=8, eixo='x')
    s.cols.append(((0, 0, .5), (w, d, 1.0), None))


def L10(s, v):
    # arara de roupas e manequim
    s.box((0, 0, 1.5), (1.4, .03, .03), 'inox', bevel=0)
    for x in (-.69, .69):
        s.box((x, 0, .75), (.03, .03, 1.5), 'inox', bevel=0)
        s.box((x, 0, .02), (.03, .5, .03), 'inox', bevel=0)
    cores = ['azul', 'vinho', 'cinza', 'mostarda', 'verde', 'branco', 'grafite', 'rosa', 'creme', 'azul_claro']
    for k in range(11):
        x = -.6 + k * .12
        s.box((x, 0, 1.18), (.04, .44, .6 + (k % 3) * .08), 'tecido', cor=cores[k % 10], bevel=.01)
    # manequim
    mx = .2
    s.cil((mx, -.6, .02), .18, .04, 'plastico', cor='grafite', seg=12)
    s.cil((mx, -.6, .5), .02, .9, 'inox', seg=6)
    s.box((mx, -.6, 1.2), (.38, .2, .55), 'plastico', cor='creme', bevel=.06)
    s.box((mx, -.6, 1.15), (.4, .22, .35), 'tecido', cor='vinho', bevel=.04)
    s.cil((mx, -.6, 1.52), .05, .1, 'plastico', cor='creme', seg=8)
    s.cil((mx, -.6, 1.66), .1, .2, 'plastico', cor='creme', seg=10)
    s.cols.append(((0, 0, .8), (1.4, .5, 1.6), None))
    s.vasculhar((0, -.35, 1.1), 'roupas', 2.0)


def L11(s, v):
    # mesa de sinuca
    w, d, h = 2.4, 1.3, .8
    s.box((0, 0, h - .1), (w, d, .14), 'madeira', bevel=.02)
    s.box((0, 0, h - .02), (w - .2, d - .2, .02), 'tecido', cor=(.15, .42, .24), bevel=0)
    for x in (-w / 2 + .05, w / 2 - .05):
        s.box((x, 0, h - .01), (.1, d, .06), 'madeira', bevel=.01)
    for y in (-d / 2 + .05, d / 2 - .05):
        s.box((0, y, h - .01), (w, .1, .06), 'madeira', bevel=.01)
    for x in (-w / 2 + .2, w / 2 - .2):
        for y in (-d / 2 + .2, d / 2 - .2):
            s.box((x, y, (h - .17) / 2), (.16, .16, h - .17), 'madeira', bevel=.01)
    for k in range(6):
        s.cil((-.5 + (k % 3) * .14, -.1 + (k // 3) * .14, h + .03), .03, .05, 'plastico', cor=_PROD[k], seg=6)
    s.box((.2, .25, h + .02), (1.4, .02, .02), 'madeira', cor='creme', bevel=0)              # taco
    s.cols.append(((0, 0, h / 2), (w, d, h), None))


def L12(s, v):
    # chapa e coifa de cozinha industrial
    w, d, h = 2.0, .8, .9
    s.box((0, 0, h / 2), (w, d, h), 'inox', bevel=.01)
    s.box((-.45, -.02, h + .02), (1.0, .66, .04), 'escuro', bevel=0)                         # chapa
    for k in range(2):
        s.cil((.45 + k * .3, 0, h + .03), .12, .04, 'metal', cor='preto', seg=10)            # bocas
    s.box((.6, -.05, h + .15), (.3, .3, .26), 'inox', bevel=.01)                             # panela
    for k in range(4):
        s.cil((-.7 + k * .45, -d / 2 - .01, .78), .025, .03, 'plastico', cor='preto', seg=6, eixo='y')
    s.box((0, .05, 2.2), (w + .1, d + .1, .1), 'inox', bevel=.01)                            # coifa
    s.box((0, .1, 2.02), (w, d - .1, .24), 'inox', bevel=.01)
    s.box((0, d / 2 - .1, 2.6), (.4, .3, .7), 'inox', bevel=.006)                            # duto
    s.cols.append(((0, 0, h / 2), (w, d, h), None))


def O01(s, v):
    # mesa de escritório com gaveteiro, monitor de tubo e papéis
    w, d, h = 1.4, .7, .75
    s.box((0, 0, h - .015), (w, d, .03), 'madeira', bevel=.006)
    s.box((-w / 2 + .02, 0, (h - .03) / 2), (.03, d - .04, h - .03), 'esmalte', cor='cinza', bevel=.004)
    s.box((0, d / 2 - .03, .45), (w - .06, .02, .5), 'esmalte', cor='cinza', bevel=0)
    gx = w / 2 - .22
    s.box((gx, 0, (h - .03) / 2), (.42, d - .04, h - .03), 'esmalte', cor='cinza', bevel=.004)
    for i in range(3):
        _gaveta(s, gx, .4, -d / 2 + .02, .06 + i * .22, .2, cor='cinza', mat='esmalte')
    s.box((-.2, .1, h + .18), (.4, .36, .34), 'plastico', cor='creme', bevel=.02)            # monitor
    s.box((-.2, -.081, h + .2), (.3, .01, .22), 'escuro', bevel=0)
    s.box((-.2, -.18, h + .015), (.44, .15, .02), 'plastico', cor='creme', bevel=.004)       # teclado
    for k in range(3):
        s.box((.35 + k * .02, -.05 + k * .03, h + .006 + k * .005), (.22, .3, .004), 'tecido', cor='papel', bevel=0)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((gx, -d / 2 - .05, .5), 'escritorio', 2.0)


def O02(s, v):
    # cadeira giratória
    for k in range(5):
        a = k * 2 * math.pi / 5
        antes = set(s.bm.faces)
        s.box((0, .16, .06), (.04, .32, .03), 'metal', cor='preto', bevel=0)
        s.cil((0, .31, .025), .025, .04, 'plastico', cor='preto', seg=6)
        s.girar(a, 'Z', faces=list(set(s.bm.faces) - antes))
    s.cil((0, 0, .27), .03, .4, 'inox', seg=8)
    s.box((0, 0, .48), (.48, .46, .07), 'tecido', cor=v.get('cor', 'grafite'), bevel=.025)
    s.box((0, .22, .82), (.44, .06, .5), 'tecido', cor=v.get('cor', 'grafite'), bevel=.025)
    s.box((0, .2, .58), (.04, .04, .2), 'metal', cor='preto', bevel=0)


def _arquivo(s, revirado=False):
    w, d, h = .47, .62, 1.32
    s.box((0, 0, h / 2), (w, d, h), 'esmalte', cor='cinza', bevel=.008)
    for i in range(4):
        ab = (.3 if i == 1 else .18 if i == 2 else 0) if revirado else 0
        z0 = .03 + i * .32
        _gaveta(s, 0, w - .04, -d / 2 + .005, z0, .3, cor='cinza', aberta=ab, mat='esmalte')
        s.box((0, -d / 2 - .02 - ab, z0 + .24), (.1, .01, .04), 'tecido', cor='papel', bevel=0)
    if revirado:
        for k in range(5):
            s.box((-.3 + k * .14, -d / 2 - .55 - (k % 2) * .15, .005), (.22, .3, .006), 'tecido', cor='papel', bevel=0)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, .9), 'arquivo', 2.0)


def O03(s, v):
    _arquivo(s)


def O03_r(s, v):
    _arquivo(s, True)


def O09(s, v):
    # maca de pronto-socorro
    w, d, h = .7, 1.9, .8
    s.box((0, 0, h - .1), (w, d, .06), 'inox', bevel=.006)
    s.box((0, -.15, h - .02), (w - .06, d - .4, .1), 'tecido', cor=(.3, .45, .5), bevel=.03)
    s.box((0, d / 2 - .3, h + .1), (w - .06, .5, .1), 'tecido', cor=(.3, .45, .5), bevel=.03)
    for x in (-w / 2 + .05, w / 2 - .05):
        s.box((x, 0, h - .02), (.03, d - .2, .03), 'inox', bevel=0)
        for y in (-d / 2 + .1, d / 2 - .1):
            s.box((x, y, (h - .13) / 2 + .08), (.04, .04, h - .21), 'inox', bevel=0)
            s.cil((x, y, .05), .05, .03, 'plastico', cor='preto', seg=8, eixo='x')
    s.box((0, 0, .2), (w - .1, d - .3, .03), 'metal', cor='cinza', bevel=0)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))


def O11(s, v):
    # armário de remédios de aço branco com portas de vidro
    w, d, h = 1.0, .4, 1.9
    s.box((0, 0, h / 2), (w, d, h), 'esmalte', bevel=.008)
    s.box((0, -d / 2 + .02, 1.25), (w - .08, .02, 1.1), 'escuro', bevel=0)
    for i in range(3):
        z = .76 + i * .36
        s.box((0, 0, z), (w - .06, d - .06, .015), 'vidro', bevel=0)
        _produtos(s, -w / 2 + .06, w / 2 - .06, -.04, z + .01, .14, k0=i * 3 + 7, alto=.14, falha=3)
    for i in range(2):
        s.box((-w / 4 + i * w / 2, -d / 2 - .005, 1.25), (w / 2 - .03, .012, 1.1), 'vidro', bevel=0)
        s.box((-w / 4 + i * w / 2, -d / 2 - .006, 1.25), (w / 2 - .02, .01, .03), 'esmalte', bevel=0)
    for i in range(2):
        _porta_armario(s, -w / 4 + i * w / 2, w / 2 - .02, -d / 2, .06, .58, mat='esmalte', dobradica=-1 if i == 0 else 1)
    s.box((0, -d / 2 - .01, 1.6), (.16, .01, .16), 'plastico', cor='vinho', bevel=0)           # cruz
    s.box((0, -d / 2 - .012, 1.6), (.05, .01, .12), 'plastico', cor='branco', bevel=0)
    s.box((0, -d / 2 - .012, 1.6), (.12, .01, .05), 'plastico', cor='branco', bevel=0)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, 1.2), 'medico', 2.5)


def G07(s, v):
    # armário de ferramentas com rodinhas
    w, d, h = .7, .45, 1.0
    s.box((0, 0, h / 2 + .06), (w, d, h - .12), 'esmalte', cor='vinho', bevel=.01)
    for i in range(6):
        _gaveta(s, 0, w - .06, -d / 2 + .005, .14 + i * .135, .125, cor='vinho', mat='esmalte')
    s.box((0, 0, h + .01), (w + .02, d + .02, .03), 'plastico', cor='preto', bevel=.004)
    for x in (-w / 2 + .06, w / 2 - .06):
        for y in (-d / 2 + .06, d / 2 - .06):
            s.cil((x, y, .04), .04, .03, 'plastico', cor='preto', seg=8, eixo='x')
    s.box((w / 2 + .03, 0, .85), (.02, .3, .02), 'inox', bevel=0)
    s.box((-.1, 0, h + .06), (.3, .08, .06), 'metal', cor='cinza', bevel=.004)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, .7), 'bancada', 2.0)


def G09(s, v):
    # compressor de ar
    s.cil((0, 0, .32), .22, .9, 'esmalte', cor=(.75, .2, .15), seg=12, eixo='x')
    for x in (-.32, .32):
        s.box((x, 0, .08), (.06, .4, .16), 'metal', cor='grafite', bevel=.004)
    s.box((.1, 0, .66), (.34, .26, .22), 'metal', cor='grafite', bevel=.01)
    s.cil((-.2, 0, .62), .08, .14, 'metal', cor='grafite', seg=8)
    s.cil((.3, -.12, .62), .05, .02, 'plastico', cor='branco', seg=8, eixo='y')
    s.cols.append(((0, 0, .38), (1.0, .45, .76), None))


def A07(s, v):
    # estante porta-palete de 2 vãos e 3 níveis, com paletes e caixas
    w, d, h = 2.8, 1.0, 3.0
    for x in (-w / 2 + .04, 0, w / 2 - .04):
        for y in (-d / 2 + .04, d / 2 - .04):
            s.box((x, y, h / 2), (.08, .07, h), 'esmalte', cor=(.2, .32, .55), bevel=.004)
        s.box((x, 0, 1.0), (.04, d - .1, .04), 'esmalte', cor=(.2, .32, .55), bevel=0)
    for z in (.15, 1.35, 2.55):
        for y in (-d / 2 + .04, d / 2 - .04):
            s.box((0, y, z), (w, .06, .12), 'esmalte', cor=(.88, .48, .14), bevel=.004)
        for c in (-w / 4, w / 4):
            k = int((z + c) * 10) % 5
            s.box((c, 0, z + .13), (1.2, .95, .14), 'madeira', bevel=.004)
            if k == 3:
                continue
            n = 2 if k % 2 else 3
            for i in range(n):
                s.box((c - .4 + i * (.8 / max(1, n - 1)), 0, z + .2 + .25), (.36, .8, .5), 'tecido', cor=(.68, .52, .34), bevel=.008)
            if k == 0:
                s.box((c, 0, z + .95), (1.0, .8, .4), 'tecido', cor=(.6, .62, .6), bevel=.02)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, 1.0), 'caixas', 2.5)


def K11(s, v):
    # frigobar
    w, d, h = .5, .5, .85
    s.box((0, 0, h / 2), (w, d, h), 'esmalte', bevel=.02)
    s.box((0, -d / 2 - .005, h / 2 + .02), (w - .02, .01, h - .08), 'esmalte', bevel=.004)
    s.box((w / 2 - .05, -d / 2 - .02, h / 2 + .1), (.02, .02, .2), 'inox', bevel=.003)
    s.cols.append(((0, 0, h / 2), (w, d, h), None))
    s.vasculhar((0, -d / 2 - .05, .5), 'geladeira', 1.2)


def D11(s, v):
    # caixas de correio de prédio (parede em +Y), sem colisão
    for r in range(2):
        for c in range(4):
            x, z = -.42 + c * .28, 1.2 + r * .3
            s.box((x, .1, z), (.26, .2, .28), 'esmalte', cor='grafite' if (r + c) % 2 else 'cinza', bevel=.004)
            s.box((x, -.002, z + .07), (.16, .01, .02), 'escuro', bevel=0)
            s.box((x, -.002, z - .05), (.06, .01, .03), 'tecido', cor='papel', bevel=0)
    s.box((-.2, -.1, 1.04), (.2, .1, .02), 'tecido', cor='papel', bevel=0)


# ---------------------------------------------------------------------------
NOMES = {
    'Q01': 'Cama de casal', 'Q02': 'Cama de solteiro', 'Q05': 'Guarda-roupa', 'Q06': 'Guarda-roupa grande',
    'Q07': 'Cômoda', 'Q08': 'Criado-mudo', 'S01': 'Sofá', 'S02': 'Poltrona', 'S03': 'Rack com TV',
    'S04': 'Mesa de centro', 'S05': 'Estante de livros', 'S06': 'Cristaleira', 'S07': 'Tapete',
    'S08': 'Luminária de pé', 'K01': 'Mesa de jantar', 'K02': 'Cadeira', 'K03': 'Fogão',
    'K04': 'Geladeira', 'K05': 'Pia da cozinha', 'K06': 'Armário de cozinha', 'W01': 'Vaso sanitário',
    'W02': 'Pia do banheiro', 'W03': 'Box com chuveiro', 'W04': 'Armário do banheiro',
    'W05': 'Tanque de lavar', 'D01': 'Quadro e relógio', 'D02': 'Cortina', 'D03': 'Roupas e lixo',
    'D05': 'Rádio de pilha', 'D06': 'Vaso de planta seca',
    'Q03': 'Beliche', 'Q10': 'Colchão no chão', 'Q11': 'Baú', 'S09': 'Lareira', 'S10': 'Rede de dormir',
    'K07': 'Fogão a lenha', 'K08': 'Filtro de barro', 'K09': 'Mesa de fórmica', 'K10': 'Mesa de 8 lugares',
    'W06': 'Máquina de lavar', 'G01': 'Bancada de ferramentas', 'G02': 'Prateleira de aço',
    'G03': 'Caixas de papelão', 'G04': 'Tambor de 200 litros', 'G05': 'Palete com sacos',
    'G06': 'Pilha de pneus', 'G08': 'Carrinho de mão', 'A04': 'Pilha de lenha', 'D04': 'Lampião e velas',
    'D07': 'Tábuas na janela', 'D08': 'Acampamento de sobrevivente', 'D09': 'Entulho',
    'D10': 'Cama queimada', 'D10_s': 'Sofá queimado', 'D10_a': 'Guarda-roupa queimado',
    'L01': 'Balcão da loja', 'L02': 'Gôndola', 'L03': 'Freezer', 'L04': 'Geladeira de bebidas',
    'L05': 'Caixa do mercado', 'L06': 'Mesa de bar', 'L07': 'Banqueta', 'L08': 'Estante da farmácia',
    'L09': 'Carrinho de compras', 'L10': 'Arara de roupas', 'L11': 'Mesa de sinuca', 'L12': 'Chapa e coifa',
    'O01': 'Mesa de escritório', 'O02': 'Cadeira giratória', 'O03': 'Arquivo de aço', 'O09': 'Maca',
    'O11': 'Armário de remédios', 'G07': 'Armário de ferramentas', 'G09': 'Compressor de ar',
    'A07': 'Estante porta-palete', 'K11': 'Frigobar', 'D11': 'Caixas de correio',
}

MOVEIS = {}
for _k, _f in list(globals().items()):
    if len(_k) in (3, 5) and _k[0] in 'QSKWDGALO' and _k[1:3].isdigit() and callable(_f):
        MOVEIS[_k] = _f


def gerar_moveis(dest, ids=None):
    """Gera e exporta os móveis em dest (assets/moveis). Devolve o catálogo."""
    os.makedirs(dest, exist_ok=True)
    cat = {}
    for ident in sorted(ids or MOVEIS):
        s = Movel(ident)
        MOVEIS[ident](s, {})
        s.finish()
        nome = 'MOV_' + ident
        me = bpy.data.meshes.get(nome)
        if me:
            bpy.data.meshes.remove(me)
        me = bpy.data.meshes.new(nome)
        s.bm.to_mesh(me)
        for mname in s.mats:
            me.materials.append(material(mname))
        # só a cor de vértice 'Col' vai para o .glb (vira COLOR_0)
        for ca in [c for c in me.color_attributes if c.name != 'Col']:
            me.color_attributes.remove(ca)
        if me.color_attributes.get('Col'):
            me.color_attributes.active_color = me.color_attributes['Col']
            me.color_attributes.render_color_index = me.color_attributes.active_color_index
        ob = bpy.data.objects.get(nome)
        if ob:
            bpy.data.objects.remove(ob, do_unlink=True)
        ob = bpy.data.objects.new(nome, me)
        bpy.context.scene.collection.objects.link(ob)
        tris = sum(len(p.vertices) - 2 for p in me.polygons)
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        path = os.path.join(dest, ident + '.glb')
        opts = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                    export_image_format='NONE', export_materials='EXPORT', export_extras=False,
                    export_texcoords=True, export_normals=True, export_animations=False)
        bpy.ops.export_scene.gltf(**opts, export_vertex_color='ACTIVE')
        # caixa envolvente (no espaço do Blender) para a vitrine e o teste de passagem
        xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zs = [v.co.z for v in me.vertices]
        base = ident.split('_')[0]
        cat[ident] = {
            'nome': NOMES.get(ident, NOMES.get(base, ident)) + (' (revirado)' if ident.endswith('_r') else ''),
            'arquivo': f'{ident}.glb', 'tris': tris, 'materiais': sorted(set(s.mats)),
            'caixa': [round(min(xs), 3), round(min(ys), 3), round(min(zs), 3), round(max(xs), 3), round(max(ys), 3), round(max(zs), 3)],
            # colisões: centro e tamanho no espaço do Blender (x, y, z para cima)
            'colisoes': [[round(c[0], 3), round(c[1], 3), round(c[2], 3), round(z[0], 3), round(z[1], 3), round(z[2], 3)] for c, z, _ in s.cols],
        }
        if s.busca:
            cat[ident]['vasculhar'] = s.busca
        if base in TINTA_PADRAO:
            cat[ident]['tinta'] = TINTA_PADRAO[base]
        s.bm.free()
    return cat


# ---------------------------------------------------------------------------
# Loot dos móveis: pouco loot, quase tudo vazio, arma nunca em móvel de casa.
# vazio = chance de não ter nada; cada item: peso do sorteio e quantidade [mín, máx].
# 'municao' em vez de 'item' põe cartuchos (raro).
TABELAS = {
    'quarto': {'vazio': .72, 'itens': [{'item': 'CAMISETA', 'peso': 4, 'n': [1, 1]}, {'item': 'MEIAS', 'peso': 3, 'n': [1, 2]},
               {'item': 'CASACO', 'peso': 2, 'n': [1, 1]}, {'item': 'LANTERNA', 'peso': 1, 'n': [1, 1]},
               {'item': 'PILHAS', 'peso': 2, 'n': [2, 4]}]},
    'criado': {'vazio': .65, 'itens': [{'item': 'ANALGÉSICO', 'peso': 3, 'n': [1, 1]}, {'item': 'PILHAS', 'peso': 3, 'n': [2, 2]},
               {'item': 'ISQUEIRO', 'peso': 2, 'n': [1, 1]}, {'item': 'VELA', 'peso': 2, 'n': [1, 2]}, {'item': 'LANTERNA', 'peso': 1, 'n': [1, 1]}]},
    'sala': {'vazio': .75, 'itens': [{'item': 'PILHAS', 'peso': 3, 'n': [2, 4]}, {'item': 'VELA', 'peso': 2, 'n': [1, 3]},
             {'item': 'FÓSFOROS', 'peso': 2, 'n': [1, 1]}, {'item': 'FITA ADESIVA', 'peso': 1, 'n': [1, 1]}]},
    'estante': {'vazio': .82, 'itens': [{'item': 'MAPA DA REGIÃO', 'peso': 1, 'n': [1, 1]}, {'item': 'LIVRO', 'peso': 3, 'n': [1, 1]}]},
    'fogao': {'vazio': .85, 'itens': [{'item': 'LATA DE SARDINHA', 'peso': 2, 'n': [1, 1]}, {'item': 'FÓSFOROS', 'peso': 2, 'n': [1, 1]}]},
    'geladeira': {'vazio': .62, 'itens': [{'item': 'ÁGUA MINERAL', 'peso': 4, 'n': [1, 2]}, {'item': 'REFRIGERANTE', 'peso': 2, 'n': [1, 1]},
                  {'item': 'LATA DE ATUM', 'peso': 1, 'n': [1, 1]}]},
    'pia': {'vazio': .72, 'itens': [{'item': 'ÁGUA SANITÁRIA', 'peso': 3, 'n': [1, 1]}, {'item': 'FACA DE COZINHA', 'peso': 1, 'n': [1, 1]},
            {'item': 'PANO DE PRATO', 'peso': 2, 'n': [1, 2]}]},
    'armario_cozinha': {'vazio': .6, 'itens': [{'item': 'LATA DE FEIJÃO', 'peso': 4, 'n': [1, 2]}, {'item': 'LATA DE MILHO', 'peso': 3, 'n': [1, 2]},
                        {'item': 'BISCOITO', 'peso': 3, 'n': [1, 1]}, {'item': 'ARROZ 1 KG', 'peso': 2, 'n': [1, 1]}, {'item': 'SAL', 'peso': 1, 'n': [1, 1]}]},
    'banheiro': {'vazio': .6, 'itens': [{'item': 'ANALGÉSICO', 'peso': 3, 'n': [1, 2]}, {'item': 'CURATIVO', 'peso': 4, 'n': [1, 3]},
                 {'item': 'ÁLCOOL 70%', 'peso': 2, 'n': [1, 1]}, {'item': 'ATADURA', 'peso': 2, 'n': [1, 1]}]},
    'caixa_acoplada': {'vazio': .94, 'itens': [{'municao': '762x54', 'peso': 1, 'n': [3, 6]}]},
    'radio': {'vazio': .5, 'itens': [{'item': 'PILHAS', 'peso': 1, 'n': [2, 2]}]},
    'bau': {'vazio': .7, 'itens': [{'item': 'CASACO', 'peso': 3, 'n': [1, 1]}, {'item': 'CORDA', 'peso': 2, 'n': [1, 1]},
            {'item': 'MARTELO', 'peso': 1, 'n': [1, 1]}, {'item': 'COBERTOR', 'peso': 2, 'n': [1, 1]}]},
    'filtro': {'vazio': .55, 'itens': [{'item': 'ÁGUA FILTRADA', 'peso': 1, 'n': [1, 1]}]},
    'bancada': {'vazio': .68, 'itens': [{'item': 'FITA ADESIVA', 'peso': 3, 'n': [1, 1]}, {'item': 'CHAVE DE FENDA', 'peso': 2, 'n': [1, 1]},
                {'item': 'MARTELO', 'peso': 2, 'n': [1, 1]}, {'item': 'PREGOS', 'peso': 3, 'n': [5, 15]}, {'item': 'ALICATE', 'peso': 1, 'n': [1, 1]}]},
    'prateleira': {'vazio': .7, 'itens': [{'item': 'CORDA', 'peso': 2, 'n': [1, 1]}, {'item': 'LATA DE TINTA', 'peso': 2, 'n': [1, 1]},
                   {'item': 'PREGOS', 'peso': 2, 'n': [5, 10]}, {'item': 'LATA DE FEIJÃO', 'peso': 1, 'n': [1, 1]}, {'item': 'LONA', 'peso': 1, 'n': [1, 1]}]},
    'caixas': {'vazio': .75, 'itens': [{'item': 'CAMISETA', 'peso': 2, 'n': [1, 1]}, {'item': 'VELA', 'peso': 2, 'n': [1, 3]},
               {'item': 'LIVRO', 'peso': 2, 'n': [1, 1]}, {'item': 'FITA ADESIVA', 'peso': 1, 'n': [1, 1]}]},
    'tambor': {'vazio': .9, 'itens': [{'item': 'GASOLINA 1 L', 'peso': 1, 'n': [1, 2]}]},
    'acampamento': {'vazio': .5, 'itens': [{'item': 'LATA DE SARDINHA', 'peso': 3, 'n': [1, 1]}, {'item': 'FÓSFOROS', 'peso': 2, 'n': [1, 1]},
                    {'item': 'ATADURA', 'peso': 1, 'n': [1, 1]}, {'item': 'ÁGUA MINERAL', 'peso': 2, 'n': [1, 1]}]},
    'loja': {'vazio': .7, 'itens': [{'item': 'ISQUEIRO', 'peso': 3, 'n': [1, 1]}, {'item': 'PILHAS', 'peso': 3, 'n': [2, 4]},
             {'item': 'CHOCOLATE', 'peso': 2, 'n': [1, 2]}, {'item': 'CANIVETE', 'peso': 1, 'n': [1, 1]}]},
    'gondola': {'vazio': .7, 'itens': [{'item': 'LATA DE FEIJÃO', 'peso': 3, 'n': [1, 2]}, {'item': 'BISCOITO', 'peso': 3, 'n': [1, 2]},
                {'item': 'ARROZ 1 KG', 'peso': 2, 'n': [1, 1]}, {'item': 'SABONETE', 'peso': 2, 'n': [1, 2]}, {'item': 'PAPEL HIGIÊNICO', 'peso': 1, 'n': [1, 1]}]},
    'freezer': {'vazio': .8, 'itens': [{'item': 'CARNE ESTRAGADA', 'peso': 3, 'n': [1, 1]}, {'item': 'GELO DERRETIDO', 'peso': 1, 'n': [1, 1]}]},
    'bebidas': {'vazio': .65, 'itens': [{'item': 'ÁGUA MINERAL', 'peso': 4, 'n': [1, 2]}, {'item': 'REFRIGERANTE', 'peso': 3, 'n': [1, 2]},
                {'item': 'ISOTÔNICO', 'peso': 1, 'n': [1, 1]}]},
    'farmacia': {'vazio': .7, 'itens': [{'item': 'ANALGÉSICO', 'peso': 3, 'n': [1, 2]}, {'item': 'CURATIVO', 'peso': 3, 'n': [1, 3]},
                 {'item': 'ATADURA', 'peso': 2, 'n': [1, 2]}, {'item': 'ANTIBIÓTICO', 'peso': 1, 'n': [1, 1]}, {'item': 'ÁLCOOL 70%', 'peso': 2, 'n': [1, 1]}]},
    'roupas': {'vazio': .6, 'itens': [{'item': 'CAMISETA', 'peso': 4, 'n': [1, 1]}, {'item': 'CALÇA', 'peso': 3, 'n': [1, 1]},
               {'item': 'CASACO', 'peso': 2, 'n': [1, 1]}, {'item': 'BONÉ', 'peso': 2, 'n': [1, 1]}]},
    'escritorio': {'vazio': .75, 'itens': [{'item': 'CANETA', 'peso': 3, 'n': [1, 2]}, {'item': 'CHAVE', 'peso': 1, 'n': [1, 1]},
                   {'item': 'MAPA DA REGIÃO', 'peso': 1, 'n': [1, 1]}, {'item': 'FITA ADESIVA', 'peso': 2, 'n': [1, 1]}]},
    'arquivo': {'vazio': .8, 'itens': [{'item': 'DOCUMENTO', 'peso': 4, 'n': [1, 1]}, {'item': 'CHAVE', 'peso': 1, 'n': [1, 1]}]},
    'medico': {'vazio': .6, 'itens': [{'item': 'ATADURA', 'peso': 3, 'n': [1, 2]}, {'item': 'SORO', 'peso': 2, 'n': [1, 1]},
               {'item': 'ANTIBIÓTICO', 'peso': 1, 'n': [1, 1]}, {'item': 'LUVAS', 'peso': 2, 'n': [1, 2]}, {'item': 'ANALGÉSICO', 'peso': 2, 'n': [1, 2]}]},
}


def salvar_catalogo(dest, cat):
    """assets/moveis/moveis.json: móveis, cores (hex sRGB) e tabelas de loot."""
    cores = {k: '#%02x%02x%02x' % tuple(int(round(max(0, min(1, c)) * 255)) for c in v) for k, v in COR.items() if k != 'tinta'}
    dados = {'versao': 1,
             'descricao': 'Móveis do plano de mobília (scripts/moveis/moveis.py). Coordenadas do Blender (z para cima), frente para −Y.',
             'cores': cores, 'tabelas': TABELAS, 'moveis': cat}
    with open(os.path.join(dest, 'moveis.json'), 'w', encoding='utf-8') as f:
        json.dump(dados, f, ensure_ascii=False, indent=1)
