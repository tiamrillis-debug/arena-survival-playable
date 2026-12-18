# Kit modular de construções — Arena Survival (Blender 5.x)
#
# Gera construções a partir de funções Python: paredes com aberturas, molduras,
# telhados, pisos, móveis simples, colisões COL_ e pontos LOOT_. Cada construção é
# gerada três vezes (LOD0 completo, LOD1 sem interior e sem detalhes pequenos,
# LOD2 casca) e exportada em .glb sem imagens: o jogo troca cada material M_<nome>
# pelo material compartilhado de assets/construcoes/texturas/.
#
# Convenções (as mesmas de docs/MAPA_BLENDER_EXPORTACAO.md):
# - Origem no centro da construção, no chão (z = 0). Frente para −Y no Blender.
# - Medidas em metros, grade de 0,05 m. Pé-direito 2,8 m. Portas 0,8–1,0 × 2,1 m.
# - COL_: caixas alinhadas aos eixos. Uma porta é um vão com verga (caixa fina de
#   até 1,3 m de altura) e parede dos dois lados; o jogo cria a folha da porta.
# - LOOT_: vazios com loot_tier (comum/incomum/raro) e loot_local.
#
# Uso dentro do Blender:  exec(open(r'...\kit.py', encoding='utf-8').read())

import bpy, bmesh, math, os, json, hashlib
from mathutils import Vector

BASE = os.environ.get('ARENA_CONSTRUCOES', r"C:\Users\Amarilis Aju\OneDrive\Desktop\ARENA SUVIVAL\blender\construcoes")
TEX = os.path.join(BASE, 'texturas')
OUT = os.path.join(BASE, 'exportados')

# Tamanho real de cada textura (m por repetição), da Poly Haven.
TILE = {'reboco': 2.0, 'reboco_gasto': 1.8, 'tijolo': 2.0, 'concreto': 2.71, 'madeira': 1.0,
        'madeira_pintada': .76, 'piso': 3.0, 'azulejo': 2.26, 'interno': 2.5, 'metal': 2.0,
        'telha': 2.5, 'calcada': 1.8, 'vidro': 1.0, 'escuro': 1.0}
EXTERIOR = {'reboco', 'reboco_gasto', 'tijolo', 'concreto', 'madeira', 'madeira_pintada', 'metal', 'calcada'}
INTERIOR = {'interno', 'piso', 'azulejo'}


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))) if b != a else 0.0
    return t * t * (3 - 2 * t)


class Construcao:
    """Estado de uma construção sendo gerada em um nível de detalhe (lod 0, 1 ou 2)."""

    def __init__(self, ident, lod=0, seed=0):
        self.id = ident
        self.lod = lod
        self.mats = []
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('UVMap')
        self.col = self.bm.loops.layers.color.new('Col')
        self.interior_faces = set()
        self.cols = []
        self.loot = []
        self.moveis = []      # móveis do kit de mobília (scripts/moveis): vazios MOV_ no LOD0
        self.comodos = []     # cômodos (nome, x0, y0, x1, y1, z) para o teste de passagem
        self.entradas = []    # pontos alcançáveis nos andares de cima (topo de escada)
        self.eave = 3.0
        self.floor = .4
        h = int(hashlib.md5(ident.encode()).hexdigest()[:6], 16)
        self.uv_off = ((h % 97) / 97.0, ((h // 97) % 89) / 89.0)

    # ---------- primitivas ----------
    def mi(self, name):
        if name not in self.mats:
            self.mats.append(name)
        return self.mats.index(name)

    def box(self, c, s, mat, lod_max=2, bevel=None, col=False, col_name=None, interior=False):
        """Caixa de centro c e tamanho s. mat: nome ou dict por face (+x −x +y −y +z −z, * = padrão)."""
        if self.lod > lod_max:
            return
        if col and self.lod == 0:
            self.cols.append((tuple(c), tuple(s), col_name))
        if s[0] <= 0 or s[1] <= 0 or s[2] <= 0:
            return
        bm = self.bm
        x0, y0, z0 = c[0] - s[0] / 2, c[1] - s[1] / 2, c[2] - s[2] / 2
        x1, y1, z1 = c[0] + s[0] / 2, c[1] + s[1] / 2, c[2] + s[2] / 2
        v = [bm.verts.new(p) for p in ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
                                        (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))]
        faces = {'-z': (v[0], v[3], v[2], v[1]), '+z': (v[4], v[5], v[6], v[7]),
                 '-y': (v[0], v[1], v[5], v[4]), '+y': (v[2], v[3], v[7], v[6]),
                 '-x': (v[3], v[0], v[4], v[7]), '+x': (v[1], v[2], v[6], v[5])}
        made = []
        for k, vs in faces.items():
            m = mat if isinstance(mat, str) else mat.get(k, mat.get('*'))
            if m is None:
                continue
            f = bm.faces.new(vs)
            f.material_index = self.mi(m)
            made.append(f)
            if interior:
                self.interior_faces.add(f)
        if bevel is None:
            bevel = .012
        if bevel and self.lod == 0 and min(s) > bevel * 4 and len(made) == 6:
            edges = list({e for f in made for e in f.edges})
            res = bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, profile=.5, affect='EDGES', clamp_overlap=True)
            if interior:
                for f in res.get('faces', []):
                    self.interior_faces.add(f)
        return made

    def poly_prism(self, pts, mat_top, mat_bottom, mat_side, thick, lod_max=2, interior=False):
        """Superfície (lista de faces, cada uma lista de pontos 3D) engrossada para baixo em z."""
        if self.lod > lod_max:
            return
        bm = self.bm
        cache = {}

        def vert(p, dz):
            key = (round(p[0], 4), round(p[1], 4), round(p[2] + dz, 4))
            if key not in cache:
                cache[key] = bm.verts.new(key)
            return cache[key]

        edge_count = {}
        for face in pts:
            n = len(face)
            for i in range(n):
                a, b = tuple(map(lambda q: round(q, 4), face[i])), tuple(map(lambda q: round(q, 4), face[(i + 1) % n]))
                k = tuple(sorted((a, b)))
                edge_count[k] = edge_count.get(k, 0) + 1
        for face in pts:
            top = [vert(p, 0) for p in face]
            f = bm.faces.new(top)
            f.normal_update()
            if f.normal.z < 0:
                f.normal_flip()
            f.material_index = self.mi(mat_top)
            bot = [vert(p, -thick) for p in face]
            g = bm.faces.new(bot)
            g.normal_update()
            if g.normal.z > 0:
                g.normal_flip()
            g.material_index = self.mi(mat_bottom)
            if interior:
                self.interior_faces.update((f, g))
        # bordas: arestas usadas por uma só face
        for face in pts:
            n = len(face)
            for i in range(n):
                a, b = face[i], face[(i + 1) % n]
                k = tuple(sorted((tuple(map(lambda q: round(q, 4), a)), tuple(map(lambda q: round(q, 4), b)))))
                if edge_count[k] != 1:
                    continue
                quad = [vert(a, 0), vert(b, 0), vert(b, -thick), vert(a, -thick)]
                try:
                    s = bm.faces.new(quad)
                except ValueError:
                    continue
                s.material_index = self.mi(mat_side)
        bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if f.is_valid])

    def quad(self, pts, mat, lod_max=2, two_sided=False):
        if self.lod > lod_max:
            return
        vs = [self.bm.verts.new(p) for p in pts]
        f = self.bm.faces.new(vs)
        f.material_index = self.mi(mat)
        if two_sided:
            vs2 = [self.bm.verts.new(p) for p in reversed(pts)]
            g = self.bm.faces.new(vs2)
            g.material_index = self.mi(mat)

    def mov(self, ident, x, y, giro=0, z=None, grupo=None, v=None, estado=None, cor=None):
        """Põe um móvel do kit de mobília (ex.: 'Q01') em (x, y), girado em graus (0 = frente para −Y).
        grupo: cômodo (arranjo); v: variante do arranjo (None = em todas); estado: 'a' só arrumado,
        'r' só revirado (None = nos dois; o móvel troca para a versão _r quando ela existe)."""
        if self.lod == 0:
            if z is None:
                z = self.floor if getattr(self, 'piso_mov', None) is None else self.piso_mov
            self.moveis.append({'movel': ident, 'p': (x, y, z), 'giro': giro,
                                'grupo': grupo, 'v': v, 'estado': estado, 'cor': cor})

    def comodo(self, nome, x0, y0, x1, y1, z=None):
        """Cômodo (só para o teste de passagem), no piso z (padrão: s.floor)."""
        if self.lod == 0:
            self.comodos.append((nome, x0, y0, x1, y1, self.floor if z is None else z))

    def no_piso(self, z):
        """Os próximos s.mov() sem z vão para o piso z (None volta ao térreo)."""
        self.piso_mov = z

    def entrada(self, x, y, z):
        """Ponto alcançável num andar de cima (topo da escada), para o teste de passagem."""
        if self.lod == 0:
            self.entradas.append((x, y, z))

    def loot_point(self, p, tier='comum', local='casa'):
        if self.lod == 0:
            self.loot.append((tuple(p), tier, local))

    # ---------- paredes ----------
    def wall(self, axis, fixed, a0, a1, z0, z1, t, openings=(), ext=None, mat_ext='reboco', mat_int='interno',
             interior=False, frames=True, shutters=False, grille=False, broken=()):
        """Parede ao longo de 'x' ou 'y'. fixed: coordenada da linha central no outro eixo.
        openings: dicts c (centro no eixo), w (largura), sill (peitoril, 0 = porta), top (altura da verga).
        ext: +1/−1, lado de fora (no eixo perpendicular); None = parede interna."""
        H = z1 - z0
        if ext is None:
            mats = {'*': mat_int}
        else:
            sx = '+' if ext > 0 else '-'
            perp = 'y' if axis == 'x' else 'x'
            other = '-' if ext > 0 else '+'
            mats = {'*': mat_ext, sx + perp: mat_ext, other + perp: mat_int}

        def seg(b0, b1, zz0, zz1, col=True):
            L = b1 - b0
            if L <= .001 or zz1 - zz0 <= .001:
                return
            c = (b0 + b1) / 2
            if axis == 'x':
                self.box((c, fixed, (zz0 + zz1) / 2), (L, t, zz1 - zz0), mats, interior=interior, col=col, bevel=0)
            else:
                self.box((fixed, c, (zz0 + zz1) / 2), (t, L, zz1 - zz0), mats, interior=interior, col=col, bevel=0)

        ops = sorted(openings, key=lambda o: o['c'])
        if self.lod == 2:
            if interior:
                return
            seg(a0, a1, z0, z1)
            for o in ops:
                if o.get('sill', 0) == 0:
                    zz0, zz1 = z0, z0 + o.get('top', 2.1)
                else:
                    zz0, zz1 = z0 + o['sill'], z0 + o.get('top', 2.15)
                self._face_quad(axis, fixed + (ext or 1) * (t / 2 + .01), o['c'] - o['w'] / 2, o['c'] + o['w'] / 2, zz0, zz1, 'escuro', ext or 1)
            return
        cur = a0
        for i, o in enumerate(ops):
            l, r = o['c'] - o['w'] / 2, o['c'] + o['w'] / 2
            sill = o.get('sill', 0)
            top = o.get('top', 2.1 if sill == 0 else 2.15)
            seg(cur, l, z0, z1)
            if sill > 0:
                seg(l, r, z0, z0 + sill)
            seg(l, r, z0 + top, z1)
            cur = r
            if frames and self.lod <= 1:
                self.opening_frame(axis, fixed, o['c'], o['w'], z0, sill, top, t, ext, shutters=shutters and sill > 0,
                                   grille=grille and sill > 0, broken=(i in broken), interior=interior)
        seg(cur, a1, z0, z1)

    def _face_quad(self, axis, at, b0, b1, z0, z1, mat, side):
        if axis == 'x':
            pts = [(b0, at, z0), (b1, at, z0), (b1, at, z1), (b0, at, z1)]
            if side > 0:
                pts = list(reversed(pts))
        else:
            pts = [(at, b1, z0), (at, b0, z0), (at, b0, z1), (at, b1, z1)]
            if side > 0:
                pts = list(reversed(pts))
        self.quad(pts, mat)

    def _along(self, axis, fixed, u, off, z, su, sp, sz, mat, lod_max=1, bevel=0, interior=False, col=False):
        """Caixa posicionada em coordenadas da parede: u ao longo, off na espessura."""
        if axis == 'x':
            self.box((u, fixed + off, z), (su, sp, sz), mat, lod_max=lod_max, bevel=bevel, interior=interior, col=col)
        else:
            self.box((fixed + off, u, z), (sp, su, sz), mat, lod_max=lod_max, bevel=bevel, interior=interior, col=col)

    def opening_frame(self, axis, fixed, c, w, z0, sill, top, t, ext, shutters=False, grille=False, broken=False, interior=False):
        fw, fd = .07, min(.12, t * .7)
        zb = z0 + sill
        zt = z0 + top
        mf = 'madeira_pintada'
        # batentes laterais e superior
        for s in (-1, 1):
            self._along(axis, fixed, c + s * (w / 2 - fw / 2), 0, (zb + zt) / 2, fw, fd, zt - zb, mf, interior=interior)
        self._along(axis, fixed, c, 0, zt - fw / 2, w, fd, fw, mf, interior=interior)
        if sill > 0:
            self._along(axis, fixed, c, 0, zb + fw / 2, w, fd, fw, mf, interior=interior)
            if ext is not None:
                # peitoril de concreto saliente por fora
                self._along(axis, fixed, c, ext * (t / 2 + .03), zb - .03, w + .16, .1, .06, 'concreto', interior=interior)
            # caixilho em cruz e vidro
            self._along(axis, fixed, c, 0, (zb + zt) / 2, .045, .05, zt - zb - 2 * fw, mf, lod_max=0, interior=interior)
            self._along(axis, fixed, c, 0, zb + (zt - zb) * .62, w - 2 * fw, .05, .045, mf, lod_max=0, interior=interior)
            if not broken:
                self._along(axis, fixed, c, 0, (zb + zt) / 2, w - 2 * fw, .012, zt - zb - 2 * fw, 'vidro', interior=interior)
            if shutters and ext is not None and self.lod == 0:
                # venezianas abertas, encostadas na parede de fora
                sw = w / 2
                for s in (-1, 1):
                    u = c + s * (w / 2 + sw / 2 + .04)
                    self._along(axis, fixed, u, ext * (t / 2 + .03), (zb + zt) / 2, sw, .035, zt - zb, 'madeira', lod_max=0, interior=interior)
                    for k in range(5):
                        zz = zb + (zt - zb) * (k + .5) / 5
                        self._along(axis, fixed, u, ext * (t / 2 + .055), zz, sw - .06, .02, .03, 'madeira', lod_max=0, interior=interior)
            if grille and ext is not None and self.lod == 0:
                n = max(3, int(w / .14))
                for k in range(1, n):
                    u = c - w / 2 + w * k / n
                    self._along(axis, fixed, u, ext * (t / 2 + .04), (zb + zt) / 2, .018, .018, zt - zb, 'metal', lod_max=0, interior=interior)
                for zz in (zb + .1, zt - .1, (zb + zt) / 2):
                    self._along(axis, fixed, c, ext * (t / 2 + .04), zz, w, .025, .025, 'metal', lod_max=0, interior=interior)
        elif ext is not None:
            # soleira da porta
            self._along(axis, fixed, c, 0, z0 + .01, w, t + .04, .02, 'concreto', lod_max=1, interior=interior)

    # ---------- telhado ----------
    def roof(self, kind, x0, x1, y0, y1, zbase, pitch=30, overhang=.5, thick=.16, ridge_axis=None,
             mat='telha', soffit='madeira', gutters=True):
        tan = math.tan(math.radians(pitch))
        w, d = x1 - x0, y1 - y0
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        if ridge_axis is None:
            ridge_axis = 'y' if d >= w else 'x'
        if ridge_axis == 'x':  # trabalha no sistema "ridge em y" trocando eixos
            sw = lambda p: (cx + (p[1] - cy), cy + (p[0] - cx), p[2])
            w, d = d, w
        else:
            sw = lambda p: p
        W, D = w / 2 + overhang, d / 2 + overhang
        ze = zbase - overhang * tan + thick
        zr = zbase + (w / 2) * tan + thick
        P = lambda x, y, z: sw((cx + x, cy + y, z))
        if kind == 'duas_aguas':
            A, B, C, Dd = P(-W, -D, ze), P(W, -D, ze), P(W, D, ze), P(-W, D, ze)
            R1, R2 = P(0, -D, zr), P(0, D, zr)
            faces = [[A, R1, R2, Dd], [R1, B, C, R2]]
            eaves = [(A, Dd), (B, C)]
        else:  # quatro águas
            r = max(0.0, d / 2 - w / 2)
            A, B, C, Dd = P(-W, -D, ze), P(W, -D, ze), P(W, D, ze), P(-W, D, ze)
            R1, R2 = P(0, -r, zr), P(0, r, zr)
            faces = [[A, B, R1], [B, C, R2, R1], [C, Dd, R2], [Dd, A, R1, R2]] if r > .01 else [[A, B, R1], [B, C, R1], [C, Dd, R1], [Dd, A, R1]]
            eaves = [(A, B), (B, C), (C, Dd), (Dd, A)]
        self.poly_prism(faces, mat, soffit, soffit, thick)
        self.eave = zbase
        # cumeeira
        if self.lod <= 1:
            a, b = (R1, R2)
            L = math.dist(a, b)
            if L > .05:
                mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zr + .04)
                size = (L + .1, .22, .1) if abs(a[0] - b[0]) > abs(a[1] - b[1]) else (.22, L + .1, .1)
                self.box(mid, size, 'telha', lod_max=1, bevel=0)
        # calhas
        if gutters and self.lod == 0:
            for a, b in eaves:
                if abs(a[2] - ze) > .01:
                    continue
                L = math.dist(a, b)
                mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ze - thick - .02)
                horiz = abs(a[0] - b[0]) > abs(a[1] - b[1])
                # empurra a calha para fora da beirada
                nx = 0 if horiz else (1 if mid[0] > cx else -1) * .06
                ny = (1 if mid[1] > cy else -1) * .06 if horiz else 0
                size = (L, .1, .1) if horiz else (.1, L, .1)
                self.box((mid[0] + nx, mid[1] + ny, mid[2]), size, 'metal', lod_max=0, bevel=0)
        return zr

    def gable_wall(self, axis, fixed, a0, a1, zbase, pitch, t, mat):
        """Oitão: triângulo de parede sob o telhado de duas águas (axis = eixo da parede)."""
        tan = math.tan(math.radians(pitch))
        h = (a1 - a0) / 2 * tan
        m = (a0 + a1) / 2
        if axis == 'x':
            tri = [(a0, fixed, zbase), (a1, fixed, zbase), (m, fixed, zbase + h)]
            self._prism_y(tri, fixed - t / 2, fixed + t / 2, mat)
        else:
            tri = [(fixed, a0, zbase), (fixed, a1, zbase), (fixed, m, zbase + h)]
            self._prism_x(tri, fixed - t / 2, fixed + t / 2, mat)

    def _prism_y(self, tri, y0, y1, mat):
        bm = self.bm
        A = [bm.verts.new((p[0], y0, p[2])) for p in tri]
        B = [bm.verts.new((p[0], y1, p[2])) for p in tri]
        fs = [bm.faces.new(A), bm.faces.new(list(reversed(B)))]
        for i in range(3):
            j = (i + 1) % 3
            fs.append(bm.faces.new((A[i], B[i], B[j], A[j])))
        for f in fs:
            f.material_index = self.mi(mat)
        bmesh.ops.recalc_face_normals(bm, faces=fs)

    def _prism_x(self, tri, x0, x1, mat):
        bm = self.bm
        A = [bm.verts.new((x0, p[1], p[2])) for p in tri]
        B = [bm.verts.new((x1, p[1], p[2])) for p in tri]
        fs = [bm.faces.new(A), bm.faces.new(list(reversed(B)))]
        for i in range(3):
            j = (i + 1) % 3
            fs.append(bm.faces.new((A[i], B[i], B[j], A[j])))
        for f in fs:
            f.material_index = self.mi(mat)
        bmesh.ops.recalc_face_normals(bm, faces=fs)

    # ---------- acabamento final: UV em metros e sujeira em cor de vértice ----------
    def finish(self, barrado=None):
        """barrado: (altura z, material) — faixa de baixo das paredes externas em outro material."""
        bm = self.bm
        bm.normal_update()
        if barrado and self.lod <= 1:
            zb, mat_b = barrado
            alvo = {self.mi(n) for n in ('reboco', 'reboco_gasto', 'tijolo') if n in self.mats}
            faces = [f for f in bm.faces if f.is_valid and f.material_index in alvo and f not in self.interior_faces
                     and abs(f.normal.z) < .5 and min(v.co.z for v in f.verts) < zb - .01 and max(v.co.z for v in f.verts) > .05]
            geom = list({e for f in faces for e in f.edges}) + faces + list({v for f in faces for v in f.verts})
            if faces:
                bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, zb), plane_no=(0, 0, 1))
                ib = self.mi(mat_b)
                for f in bm.faces:
                    if f.is_valid and f.material_index in alvo and f not in self.interior_faces and abs(f.normal.z) < .5 \
                            and max(v.co.z for v in f.verts) <= zb + .001 and f.calc_center_median().z > .05:
                        # só faces que apontam para fora (as externas das paredes de fora)
                        f.material_index = ib
            bm.normal_update()
        ou, ov = self.uv_off
        for f in bm.faces:
            if not f.is_valid:
                continue
            name = self.mats[f.material_index]
            tile = TILE.get(name, 2.0)
            n = f.normal
            if abs(n.z) > .85:
                u, v = Vector((1, 0, 0)), Vector((0, 1, 0))
            else:
                u = Vector((-n.y, n.x, 0))
                if u.length < 1e-6:
                    u = Vector((1, 0, 0))
                u.normalize()
                v = n.cross(u)
                if v.z < 0:
                    v = -v
                v.normalize()
            ext = name in EXTERIOR and f not in self.interior_faces
            for loop in f.loops:
                p = loop.vert.co
                loop[self.uv].uv = (p.dot(u) / tile + ou, p.dot(v) / tile + ov)
                z = p.z
                if ext:
                    g = .42 + .58 * smooth(0, 1.1, z)                  # respingo e sujeira do chão
                    g *= 1 - .28 * smooth(self.eave - .8, self.eave, z)  # sombra sob o beiral
                elif name in INTERIOR:
                    g = .8 + .2 * smooth(self.floor, self.floor + .35, z)
                else:
                    g = 1.0
                loop[self.col] = (g, g, g, 1.0)


# ---------- materiais do Blender (para revisão e renders) ----------
def material(name, tint=None):
    full = 'M_' + name
    m = bpy.data.materials.get(full)
    if m:
        return m
    m = bpy.data.materials.new(full)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    if name == 'vidro':
        bsdf.inputs['Base Color'].default_value = (.04, .06, .07, 1)
        bsdf.inputs['Roughness'].default_value = .05
        bsdf.inputs['Alpha'].default_value = .45
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
        return m
    if name == 'escuro':
        bsdf.inputs['Base Color'].default_value = (.03, .035, .04, 1)
        bsdf.inputs['Roughness'].default_value = .3
        return m
    def img(kind, colorspace):
        p = os.path.join(TEX, f'{name}_{kind}.jpg')
        if not os.path.exists(p):
            return None
        node = nt.nodes.new('ShaderNodeTexImage')
        node.image = bpy.data.images.load(p, check_existing=True)
        node.image.colorspace_settings.name = colorspace
        return node
    diff, arm, nor = img('diff', 'sRGB'), img('arm', 'Non-Color'), img('nor', 'Non-Color')
    mul = nt.nodes.new('ShaderNodeMix')
    mul.data_type = 'RGBA'
    mul.blend_type = 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1.0
    if diff:
        nt.links.new(diff.outputs['Color'], mul.inputs['A'])
    nt.links.new(vc.outputs['Color'], mul.inputs['B'])
    nt.links.new(mul.outputs['Result'], bsdf.inputs['Base Color'])
    if arm:
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(arm.outputs['Color'], sep.inputs[0])
        nt.links.new(sep.outputs[1], bsdf.inputs['Roughness'])
        nt.links.new(sep.outputs[2], bsdf.inputs['Metallic'])
    if nor:
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(nor.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def colecao(nome, parent=None):
    c = bpy.data.collections.get(nome)
    if c is None:
        c = bpy.data.collections.new(nome)
        (parent or bpy.context.scene.collection).children.link(c)
    return c


def limpar_colecao(c):
    for o in list(c.objects):
        bpy.data.objects.remove(o, do_unlink=True)


def gerar(ident, builder, variante=None, offset=(0, 0, 0)):
    """Gera os 3 LODs de uma construção em coleções próprias e devolve as estatísticas."""
    raiz = colecao('CONSTRUCOES')
    stats = {}
    for lod in (0, 1, 2):
        s = Construcao(ident, lod)
        builder(s, variante or {})
        s.finish(getattr(s, 'barrado', None))
        nome = f'{ident}' if lod == 0 else f'{ident}_lod{lod}'
        col = colecao(nome, raiz)
        limpar_colecao(col)
        me = bpy.data.meshes.get('BLD_' + nome)
        if me:
            bpy.data.meshes.remove(me)
        me = bpy.data.meshes.new('BLD_' + nome)
        s.bm.to_mesh(me)
        for mname in s.mats:
            me.materials.append(material(mname))
        if me.color_attributes.get('Col'):
            me.color_attributes.active_color = me.color_attributes['Col']
        try:
            for p in me.polygons:
                p.use_smooth = False
        except Exception:
            pass
        ob = bpy.data.objects.new('BLD_' + nome, me)
        ob.location = offset
        col.objects.link(ob)
        tris = sum(len(p.vertices) - 2 for p in me.polygons)
        if lod == 0:
            for i, (c, sz, cname) in enumerate(s.cols):
                cm = bpy.data.meshes.get('__cubo_col') or _cubo()
                co = bpy.data.objects.new(f'COL_{ident}_{i:03d}', cm)
                co.location = (c[0] + offset[0], c[1] + offset[1], c[2] + offset[2])
                co.scale = (sz[0], sz[1], sz[2])
                co.display_type = 'WIRE'
                co.hide_render = True
                col.objects.link(co)
            for i, (p, tier, local) in enumerate(s.loot):
                e = bpy.data.objects.new(f'LOOT_{ident}_{i:02d}', None)
                e.location = (p[0] + offset[0], p[1] + offset[1], p[2] + offset[2])
                e.empty_display_size = .25
                e['loot_tier'] = tier
                e['loot_local'] = local
                col.objects.link(e)
            for i, m in enumerate(s.moveis):
                e = bpy.data.objects.new(f'MOV_{ident}_{i:03d}', None)
                e.location = (m['p'][0] + offset[0], m['p'][1] + offset[1], m['p'][2] + offset[2])
                e.rotation_euler = (0, 0, math.radians(m['giro']))
                e.empty_display_type = 'ARROWS'
                e.empty_display_size = .3
                e['movel'] = m['movel']
                e['giro'] = m['giro']
                for k in ('grupo', 'v', 'estado', 'cor'):
                    if m[k] is not None:
                        e[k] = m[k]
                col.objects.link(e)
            stats.update(colisoes=len(s.cols), loot=len(s.loot), materiais=sorted(set(s.mats)),
                         moveis=len(s.moveis), comodos=list(s.comodos), entradas=list(getattr(s, 'entradas', [])), cols=list(s.cols), lista_moveis=list(s.moveis))
        stats[f'tris_lod{lod}'] = tris
        s.bm.free()
    return stats


def _cubo():
    me = bpy.data.meshes.new('__cubo_col')
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.to_mesh(me)
    bm.free()
    return me


def exportar(ident):
    os.makedirs(OUT, exist_ok=True)
    arquivos = {}
    for nome in (ident, ident + '_lod1', ident + '_lod2'):
        col = bpy.data.collections[nome]
        bpy.ops.object.select_all(action='DESELECT')
        # O modelo pode ter sido gerado deslocado (para a revisão lado a lado):
        # exporta sempre com a origem da construção em (0, 0, 0).
        base = next((o for o in col.objects if o.name.startswith('BLD_')), None)
        desloc = base.location.copy() if base else None
        for o in col.objects:
            o.hide_set(False)
            o.select_set(True)
            if desloc is not None:
                o.location -= desloc
        path = os.path.join(OUT, nome + '.glb')
        opts = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                    export_image_format='NONE', export_materials='EXPORT', export_extras=True,
                    export_texcoords=True, export_normals=True, export_animations=False)
        try:
            bpy.ops.export_scene.gltf(**opts, export_vertex_color='ACTIVE')
        except TypeError:
            bpy.ops.export_scene.gltf(**opts, export_colors=True)
        if desloc is not None:
            for o in col.objects:
                o.location += desloc
        arquivos[nome] = os.path.getsize(path)
    return arquivos
