# Escritor mínimo de .glb: malhas (POSITION, NORMAL, TEXCOORD_0, COLOR_0, índices) por material e nós.
import json, struct, numpy as np
class GLB:
    def __init__(self):
        self.bin = bytearray(); self.j = {'asset': {'version': '2.0', 'generator': 'arena p2'}, 'scene': 0, 'scenes': [{'nodes': []}],
                                          'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': []}
        self.mat = {}; self.cubo = None
    def _view(self, arr, target=None):
        while len(self.bin) % 4: self.bin.append(0)
        off = len(self.bin); self.bin += arr.tobytes()
        v = {'buffer': 0, 'byteOffset': off, 'byteLength': arr.nbytes}
        if target: v['target'] = target
        self.j['bufferViews'].append(v); return len(self.j['bufferViews']) - 1
    def _acc(self, arr, kind, ctype, target=None, minmax=False):
        a = {'bufferView': self._view(arr, target), 'componentType': ctype, 'count': len(arr), 'type': kind}
        if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        self.j['accessors'].append(a); return len(self.j['accessors']) - 1
    def material(self, name):
        if name not in self.mat:
            base = name.split('__')[0]
            cor = {'asfalto': [.2, .21, .22], 'terra': [.45, .36, .25], 'calcada': [.7, .68, .64], 'concreto': [.62, .61, .58], 'faixa': [.9, .9, .87],
                   'faixa_amarela': [.85, .68, .15], 'madeira': [.4, .28, .18], 'metal': [.5, .52, .54], 'escuro': [.12, .12, .13], 'brita': [.42, .4, .37],
                   'reboco': [.8, .76, .68], 'tijolo': [.6, .32, .24]}.get(base, [.6, .6, .6])
            # cor única por nome (o otimizador não junta materiais diferentes)
            cor = [round(c + (hash(name) % 97) / 97000, 5) for c in cor]
            self.j['materials'].append({'name': 'M_' + name, 'pbrMetallicRoughness': {'baseColorFactor': cor + [1], 'metallicFactor': 0, 'roughnessFactor': .9}})
            self.mat[name] = len(self.j['materials']) - 1
        return self.mat[name]
    def mesh(self, name, prims):
        """prims: lista de (material, pos Nx3, nor Nx3, uv Nx2, cor Nx3, idx Mx3)"""
        ps = []
        for mat, P, Nn, UV, Cc, I in prims:
            if not len(I): continue
            P = np.asarray(P, np.float32); Nn = np.asarray(Nn, np.float32); UV = np.asarray(UV, np.float32); Cc = np.asarray(Cc, np.float32)
            I = np.asarray(I, np.uint32).ravel()
            ps.append({'attributes': {'POSITION': self._acc(P, 'VEC3', 5126, 34962, True), 'NORMAL': self._acc(Nn, 'VEC3', 5126, 34962),
                                      'TEXCOORD_0': self._acc(UV, 'VEC2', 5126, 34962), 'COLOR_0': self._acc(Cc, 'VEC3', 5126, 34962)},
                       'indices': self._acc(I, 'SCALAR', 5125, 34963), 'material': self.material(mat)})
        if not ps: return None
        self.j['meshes'].append({'name': name, 'primitives': ps}); m = len(self.j['meshes']) - 1
        self.j['nodes'].append({'name': name, 'mesh': m}); self.j['scenes'][0]['nodes'].append(len(self.j['nodes']) - 1)
        return m
    def colisor(self, name, center, size, yaw):
        if self.cubo is None:
            P = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)], np.float32)
            I = np.array([0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3], np.uint32)
            self.j['meshes'].append({'name': '__cubo', 'primitives': [{'attributes': {'POSITION': self._acc(P, 'VEC3', 5126, 34962, True)}, 'indices': self._acc(I, 'SCALAR', 5125, 34963)}]})
            self.cubo = len(self.j['meshes']) - 1
        import math
        q = [0, math.sin(yaw / 2), 0, math.cos(yaw / 2)]
        self.j['nodes'].append({'name': name, 'mesh': self.cubo, 'translation': [float(v) for v in center], 'rotation': q, 'scale': [float(v) for v in size]})
        self.j['scenes'][0]['nodes'].append(len(self.j['nodes']) - 1)
    def salva(self, path):
        while len(self.bin) % 4: self.bin.append(0)
        self.j['buffers'] = [{'byteLength': len(self.bin)}]
        js = json.dumps(self.j, separators=(',', ':')).encode()
        while len(js) % 4: js += b' '
        out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(self.bin)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(self.bin), 0x004E4942) + bytes(self.bin)
        open(path, 'wb').write(out); return len(out)
