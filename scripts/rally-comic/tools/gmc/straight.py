"""كفرات الموديل الأمامية ملفوفة: نشيلها ونحط بدالها نسخة من الخلفية المستقيمة.  straight.py in.glb out.glb out.npz tex.png"""
import sys,json,struct,io,numpy as np
from PIL import Image
b=open(sys.argv[1],'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
def acc(i): a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; T={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; return np.frombuffer(B,T,a['count']*c,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
p=j['meshes'][0]['primitives'][0]; P,N,U=[acc(p['attributes'][k]).astype(float) for k in('POSITION','NORMAL','TEXCOORD_0')]; I=acc(p['indices']).reshape(-1,3).astype(int)
v=j['bufferViews'][j['images'][0]['bufferView']]; pic=B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]; Image.open(io.BytesIO(pic)).convert('RGB').save(sys.argv[4])
S,MID,AX,R=5.2,.207,1.527,.473; f=lambda a:np.stack([-a[:,0],a[:,2],a[:,1]],1); g=lambda a:np.stack([-a[:,0],a[:,2],a[:,1]],1); V=f(P)*S; z0=V[:,2].min(); V-=[0,MID,z0]; M=f(N)
gone=np.zeros(len(I),bool); new=[]
def frame(q,cx,cy,a): x,y=q[...,0]-cx,q[...,1]-cy; return np.stack([x*np.cos(a)-y*np.sin(a),x*np.sin(a)+y*np.cos(a),q[...,2]-R],-1)
for s in (-1,1):
  k=(V[:,2]<.12)&(abs(V[:,1]-AX)<.45)&(V[:,0]*s>.6); q=V[k]; c=[(q[:,0].min()+q[:,0].max())/2,(q[:,1].min()+q[:,1].max())/2]; A=np.radians(np.arange(-25,25.1,.25)); w=[np.ptp(np.percentile(frame(q,*c,a)[:,0],[1,99])) for a in A]; a=A[np.argmin(w)]; e=frame(q,*c,a); cx=(np.percentile(e[:,0],1)+np.percentile(e[:,0],99))/2
  T=frame(V[I],*c,a); T[...,0]-=cx; d=np.hypot(T[...,1],T[...,2]); cut=(d<R*1.075).all(1)&(abs(T[...,0])<.215).all(1); gone|=cut
  k=(V[:,2]<.12)&(abs(V[:,1]+AX)<.45)&(V[:,0]*s>.6); h=(V[k][:,0].min()+V[k][:,0].max())/2; T=V[I]-[h,-AX,R]; d=np.hypot(T[...,1],T[...,2]); r=(d<R*1.05).all(1)&(abs(T[...,0])<.20).all(1); new.append(I[r]); print(s,'steer',round(float(np.degrees(a)),1),'front width',round(min(w),3),'removed',cut.sum(),'rear',r.sum(),'at x',round(h,3))
VV,MM,UU,II=[V],[M],[U],[I[~gone]]; at=len(V)
for t in new: u,inv=np.unique(t,return_inverse=True); VV.append(V[u]+[0,2*AX,0]); MM.append(M[u]); UU.append(U[u]); II.append(inv.reshape(-1,3)+at); at+=len(u)
V,M,U,I=[np.concatenate(q) for q in (VV,MM,UU,II)]; u,inv=np.unique(I,return_inverse=True); V,M,U,I=V[u],M[u],U[u],inv.reshape(-1,3); np.savez(sys.argv[3],V=V+[0,MID,0],N=M,U=U,I=I)
P=g(V+[0,MID,z0]); P=np.stack([P[:,0],P[:,1],P[:,2]],1)/S; Q=[P.astype('<f4'),g(M).astype('<f4'),U.astype('<f4'),I.astype('<u4').ravel()]; blob=b'';views=[]
for a in [q.tobytes() for q in Q]+[pic]: views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(a))); blob+=a+b'\0'*(-len(a)%4)
j['bufferViews']=views; j['accessors']=[dict(bufferView=i,componentType=5126 if i<3 else 5125,count=len(q),type=['VEC3','VEC3','VEC2','SCALAR'][i],**(dict(min=q.min(0).tolist(),max=q.max(0).tolist()) if i==0 else {})) for i,q in enumerate(Q)]; p['attributes']=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2); p['indices']=3; j['images'][0]['bufferView']=4; j['buffers']=[dict(byteLength=len(blob))]; h=json.dumps(j).encode(); h+=b' '*(-len(h)%4)
open(sys.argv[2],'wb').write(b'glTF'+struct.pack('<II',2,28+len(h)+len(blob))+struct.pack('<I',len(h))+b'JSON'+h+struct.pack('<I',len(blob))+b'BIN\0'+blob); print(len(I),'triangles')
