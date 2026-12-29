import json,struct,io,sys,numpy as np
from PIL import Image
CT={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}; K={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def quat(q): x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
class Rig:
    def __init__(s,f):
        d=open(f,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; j=s.j=json.loads(d[20:20+n]); b=s.b=d[28+n:]
        def acc(i):
            a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t=CT[a['componentType']]; k=K[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',0); w=np.dtype(t).itemsize*k
            if st and st!=w: return np.stack([np.frombuffer(b,t,k,o+q*st) for q in range(a['count'])])
            r=np.frombuffer(b,t,a['count']*k,o).reshape(-1,k); return r
        s.acc=acc; p=j['meshes'][0]['primitives'][0]; A=p['attributes']; s.P=acc(A['POSITION']).astype(float); s.N=acc(A['NORMAL']).astype(float); s.U=acc(A['TEXCOORD_0']).astype(float); s.J=acc(A['JOINTS_0']).astype(int); w=acc(A['WEIGHTS_0']).astype(float); s.W=w/w.sum(1,keepdims=True); s.I=acc(p['indices']).reshape(-1,3).astype(np.int64)
        s.nodes=j['nodes']; sk=j['skins'][0]; s.joints=sk['joints']; s.ibm=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float); s.name=[n.get('name','').replace('mixamorig:','') for n in s.nodes]; s.id={n:i for i,n in enumerate(s.name)}; s.parent={c:i for i,n in enumerate(s.nodes) for c in n.get('children',[])}
        s.jn=[s.name[k] for k in s.joints]
    def trs(s,anim=None):
        T=[[np.array(n.get('translation',[0,0,0]),float),np.array(n.get('rotation',[0,0,0,1]),float),np.array(n.get('scale',[1,1,1]),float)] for n in s.nodes]
        if anim is not None:
            for a in s.j['animations']:
                if a['name']!=anim: continue
                for c in a['channels']: v=s.acc(a['samplers'][c['sampler']]['output'])[0].astype(float); T[c['target']['node']][{'translation':0,'rotation':1,'scale':2}[c['target']['path']]]=v
        return T
    def world(s,T):
        M={}
        def g(i):
            if i in M: return M[i]
            t,q,k=T[i]; m=np.eye(4); m[:3,:3]=quat(q)*k; m[:3,3]=t; M[i]=g(s.parent[i])@m if i in s.parent else m; return M[i]
        return np.stack([g(i) for i in range(len(s.nodes))])
    def skin(s,G):
        B=np.stack([G[k] for k in s.joints])@s.ibm; M=np.einsum('vk,vkab->vab',s.W,B[s.J]); P=np.einsum('vab,vb->va',M[:,:3,:3],s.P)+M[:,:3,3]; N=np.einsum('vab,vb->va',M[:,:3,:3],s.N); return P,N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
    def img(s,k): v=s.j['bufferViews'][s.j['images'][k]['bufferView']]; o=v.get('byteOffset',0); return Image.open(io.BytesIO(s.b[o:o+v['byteLength']]))
UP='/mnt/user-data/uploads/'; F=[UP+'9fc068db-driver-brown-turban.glb',UP+'d40ac64d-driver-navy-igal.glb',UP+'f0743db7-driver-white-turban.glb']
