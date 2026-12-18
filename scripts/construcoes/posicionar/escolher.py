import json,math,numpy as np,sys
blds=json.load(open('/home/user/work/blds.json'));roads=np.load('/home/user/work/roads.npy')
cent=roads.mean(axis=1)
FOOT={'R01':(-4.6,4.6,-5.6,5.6),'R02':(-5.6,5.6,-6.6,9.2)}
def obb(b,pad=0):
    return (b['x'],b['z'],b['yaw'],b['min'][0]-pad,b['max'][0]+pad,b['min'][2]-pad,b['max'][2]+pad)
def corners(o):
    x,z,y,a0,a1,b0,b1=o;c,s=math.cos(y),math.sin(y)
    return [(x+lx*c+lz*s, z-lx*s+lz*c) for lx,lz in ((a0,b0),(a1,b0),(a1,b1),(a0,b1))]
def sat(A,B):
    for P in (A,B):
        for i in range(4):
            p,q=P[i],P[(i+1)%4];nx,nz=-(q[1]-p[1]),q[0]-p[0]
            pa=[nx*u+nz*v for u,v in A];pb=[nx*u+nz*v for u,v in B]
            if max(pa)<min(pb) or max(pb)<min(pa): return False
    return True
def pts_in_roads(P):
    # P: (n,2). retorna quantos pontos caem em triângulo de estrada
    a,b,c=roads[:,0],roads[:,1],roads[:,2]
    hit=0
    near=np.where(np.min(np.linalg.norm(cent[None]-P.mean(0)[None,None],axis=2),axis=0)<40)[0] if False else None
    d=np.linalg.norm(cent-P.mean(0),axis=1);sel=d<30
    a,b,c=a[sel],b[sel],c[sel]
    if not len(a): return 0
    for p in P:
        v0=c-a;v1=b-a;v2=p-a
        d00=(v0*v0).sum(1);d01=(v0*v1).sum(1);d11=(v1*v1).sum(1);d20=(v2*v0).sum(1);d21=(v2*v1).sum(1)
        den=d00*d11-d01*d01+1e-12;u=(d11*d20-d01*d21)/den;v=(d00*d21-d01*d20)/den
        if np.any((u>=0)&(v>=0)&(u+v<=1)): hit+=1
    return hit
res=[]
for b in blds:
    if not b['tipo'].startswith('casa'): continue
    others=[corners(obb(o,.3)) for o in blds if o is not b and math.hypot(o['x']-b['x'],o['z']-b['z'])<40]
    best=None
    for model in ('R02','R01'):
        a0,a1,b0,b1=FOOT[model]
        for g in (0,90,180,270):
            y=b['yaw']+math.radians(g)
            o=(b['x'],b['z'],y,a0,a1,b0,b1);C=corners(o)
            if any(sat(C,O) for O in others): continue
            c,s=math.cos(y),math.sin(y)
            grid=np.array([(b['x']+lx*c+lz*s,b['z']-lx*s+lz*c) for lx in np.linspace(a0,a1,7) for lz in np.linspace(b0,b1,9)])
            if pts_in_roads(grid): continue
            fx,fz=b['x']+(b1+4)*s,b['z']+(b1+4)*c
            dfront=np.min(np.linalg.norm(cent-np.array([fx,fz]),axis=1))
            dback=np.min(np.linalg.norm(cent-np.array([b['x']-(b1+4)*s,b['z']-(b1+4)*c]),axis=1))
            score=dfront-0.3*dback
            if best is None or score<best[0]: best=(score,model,g,round(dfront,1))
        if best and best[1]==model: break
    res.append((b['nome'],b['tipo'],round(b['x']),round(b['z']),best))
ok=[r for r in res if r[4]]
print(len(res),'casas;',len(ok),'cabem; R02:',sum(1 for r in ok if r[4][1]=='R02'))
for r in res: print(r)
json.dump(res,open('/home/user/work/escolha.json','w'))
