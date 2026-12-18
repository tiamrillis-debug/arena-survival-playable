# Lê os blocos do mapa: chão, água, árvores, colisões. Salva em mapa_dados.npz.
import sys, glob, json, math, numpy as np
sys.path.insert(0, '/home/user/work')
from glbread import load, acc
D = '/home/user/arena-survival-playable/prototype/assets/map/chunks/'
ground, water, trees, cols = [], [], [], []
def quat_mat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
for f in sorted(glob.glob(D + '*.glb')):
    if 'lod' in f: continue
    j, b = load(f)
    for n in j['nodes']:
        nm = n.get('name', '')
        t = np.array(n.get('translation', [0, 0, 0])); R = quat_mat(n.get('rotation', [0, 0, 0, 1])); S = np.array(n.get('scale', [1, 1, 1]))
        if 'mesh' not in n: continue
        if nm.startswith(('GROUND', 'WATER')):
            for p in j['meshes'][n['mesh']]['primitives']:
                pos = acc(j, b, p['attributes']['POSITION']).astype(np.float64); idx = acc(j, b, p['indices'])
                w = (pos * S) @ R.T + t
                (ground if nm.startswith('GROUND') else water).append(w[idx.reshape(-1, 3)])
        elif nm.startswith('INST') and 'EXT_mesh_gpu_instancing' in n.get('extensions', {}):
            a = n['extensions']['EXT_mesh_gpu_instancing']['attributes']
            tr = acc(j, b, a['TRANSLATION']).astype(np.float64)
            kind = nm.split('_')[3] if len(nm.split('_')) > 3 else nm
            r = {'arbusto': 1.0, 'pedra': 1.2, 'cerca': .6, 'poste': .4}.get(kind, 1.3)
            w = (tr * S) @ R.T + t
            for p in w: trees.append((p[0], p[2], r))
        elif nm.startswith('COL_'):
            cols.append((t[0], t[2], abs(S[0]), abs(S[2]), math.atan2(R[0, 2], R[0, 0])))
G = np.concatenate(ground); Wt = np.concatenate(water) if water else np.zeros((0, 3, 3))
np.savez('/home/user/work/mapa_dados.npz', ground=G, water=Wt, trees=np.array(trees), cols=np.array(cols))
print(G.shape, Wt.shape, len(trees), len(cols))
