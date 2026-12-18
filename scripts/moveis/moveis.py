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
TINTA_PADRAO = {'Q01': 'vinho', 'Q02': 'azul', 'S01': 'mostarda', 'S02': 'verde', 'S07': 'vinho', 'D02': 'creme'}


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
            s.box((x + bw / 2, -.02, z + .0125 + bh / 2), (bw, .22, bh), 'tecido', cor=cores[k % 8], bevel=.003)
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
NOMES = {
    'Q01': 'Cama de casal', 'Q02': 'Cama de solteiro', 'Q05': 'Guarda-roupa', 'Q06': 'Guarda-roupa grande',
    'Q07': 'Cômoda', 'Q08': 'Criado-mudo', 'S01': 'Sofá', 'S02': 'Poltrona', 'S03': 'Rack com TV',
    'S04': 'Mesa de centro', 'S05': 'Estante de livros', 'S06': 'Cristaleira', 'S07': 'Tapete',
    'S08': 'Luminária de pé', 'K01': 'Mesa de jantar', 'K02': 'Cadeira', 'K03': 'Fogão',
    'K04': 'Geladeira', 'K05': 'Pia da cozinha', 'K06': 'Armário de cozinha', 'W01': 'Vaso sanitário',
    'W02': 'Pia do banheiro', 'W03': 'Box com chuveiro', 'W04': 'Armário do banheiro',
    'W05': 'Tanque de lavar', 'D01': 'Quadro e relógio', 'D02': 'Cortina', 'D03': 'Roupas e lixo',
    'D05': 'Rádio de pilha', 'D06': 'Vaso de planta seca',
}

MOVEIS = {}
for _k, _f in list(globals().items()):
    if len(_k) in (3, 5) and _k[0] in 'QSKWD' and _k[1:3].isdigit() and callable(_f):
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
            'nome': NOMES.get(base, ident) + (' (revirado)' if ident.endswith('_r') else ''),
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
}


def salvar_catalogo(dest, cat):
    """assets/moveis/moveis.json: móveis, cores (hex sRGB) e tabelas de loot."""
    cores = {k: '#%02x%02x%02x' % tuple(int(round(max(0, min(1, c)) * 255)) for c in v) for k, v in COR.items() if k != 'tinta'}
    dados = {'versao': 1,
             'descricao': 'Móveis do plano de mobília (scripts/moveis/moveis.py). Coordenadas do Blender (z para cima), frente para −Y.',
             'cores': cores, 'tabelas': TABELAS, 'moveis': cat}
    with open(os.path.join(dest, 'moveis.json'), 'w', encoding='utf-8') as f:
        json.dump(dados, f, ensure_ascii=False, indent=1)
