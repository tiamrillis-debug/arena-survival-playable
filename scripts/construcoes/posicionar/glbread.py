import json,struct,numpy as np,math
def load(f):
    b=open(f,'rb').read();l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l])
    off=20+l;bl=struct.unpack('<I',b[off:off+4])[0];binc=b[off+8:off+8+bl]
    return j,binc
def acc(j,binc,i):
    a=j['accessors'][i];bv=j['bufferViews'][a['bufferView']]
    n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
    dt={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8}[a['componentType']]
    o=bv.get('byteOffset',0)+a.get('byteOffset',0)
    arr=np.frombuffer(binc,dtype=dt,count=a['count']*n,offset=o)
    if bv.get('byteStride') and bv['byteStride']!=n*np.dtype(dt).itemsize:
        st=bv['byteStride']//np.dtype(dt).itemsize
        arr=np.frombuffer(binc,dtype=dt,count=a['count']*st,offset=o).reshape(-1,st)[:,:n]
    return arr.reshape(-1,n) if n>1 else arr
def yaw(q):
    x,y,z,w=q;return math.atan2(2*(w*y+x*z),1-2*(y*y+x*x))
