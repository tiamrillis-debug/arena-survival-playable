# Coleta construções antigas, caixas de colisão e estradas dos blocos LOD0.
import sys,glob,re,json,math;sys.path.insert(0,'/home/user/work')
from glbread import *
import numpy as np
blds=[];roads=[];cols=[]
for f in sorted(glob.glob('chunks/*.glb')):
    if 'lod' in f: continue
    j,binc=load(f)
    children=set(c for n in j['nodes'] for c in n.get('children',[]))
    for i,n in enumerate(j['nodes']):
        nm=n.get('name','')
        if i in children: continue
        t=n.get('translation',[0,0,0]);ya=yaw(n.get('rotation',[0,0,0,1]))
        if nm.startswith('BLD_') and 'mesh' in n:
            mn=np.array([1e9]*3);mx=-mn
            for p in j['meshes'][n['mesh']]['primitives']:
                a=j['accessors'][p['attributes']['POSITION']];mn=np.minimum(mn,a['min']);mx=np.maximum(mx,a['max'])
            blds.append(dict(nome=nm,x=t[0],y=t[1],z=t[2],yaw=ya,min=mn.tolist(),max=mx.tolist(),tipo=re.match(r'BLD_-?\d+_-?\d+_([a-z]+(?:_\d)?)',nm).group(1)))
        if nm.startswith('ROAD_') and 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                pos=acc(j,binc,p['attributes']['POSITION']);idx=acc(j,binc,p['indices'])
                tri=pos[idx.reshape(-1,3)]
                roads.append(tri[:,:,[0,2]]+np.array([t[0],t[2]]))
roads=np.concatenate(roads)
json.dump(blds,open('/home/user/work/blds.json','w'))
np.save('/home/user/work/roads.npy',roads)
print(len(blds),roads.shape)
