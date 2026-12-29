"""جمس سييرا (Renafox) إلى مثلثات بلون واحد لكل مثلث: القص على حدود الدهان والكروم والأنوار، والكفرات تصير مدورة.
convert.py model.glb out.bin   ثم   node tools/build.mjs gmc"""
import sys,json,struct,io,collections,numpy as np
from PIL import Image
from scipy import ndimage as nd
b=open(sys.argv[1],'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
def acc(i):
  a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; T={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; w=c*np.dtype(T).itemsize; s=v.get('byteStride') or w; o=v.get('byteOffset',0)+a.get('byteOffset',0)
  return np.array([np.frombuffer(B,T,c,o+k*s) for k in range(a['count'])])
def img(i): v=j['bufferViews'][j['images'][i]['bufferView']]; o=v.get('byteOffset',0); return np.asarray(Image.open(io.BytesIO(B[o:o+v['byteLength']])).convert('RGBA')).astype(float)/255
base,orm,emi,gl=img(1)[...,:3],img(2),img(3),img(5)
# ---------------------------------------------------------------- أصناف الألوان
PAINT,SEAM,SHADE,LIGHT,MID,BLACK,RED,WHITE,GLASS,RUBBER,RIM,RIMD,CABIN=range(13)
COL={PAINT:(.5,0,0,.5),SEAM:(.17,0,0,.5),SHADE:(.36,0,0,.5),LIGHT:(.72,.75,.80,1),MID:(.26,.28,.33,1),BLACK:(.018,.018,.026,1),RED:(.75,.03,.02,.2),WHITE:(.85,.85,.78,.2),GLASS:(.03,.05,.06,0),RUBBER:(.022,.022,.030,1),RIM:(.62,.65,.70,1),RIMD:(.13,.135,.17,1),CABIN:(.13,.095,.065,1)}
r,g,bl=[nd.gaussian_filter(base[...,k],.7) for k in range(3)]; lum=.3*r+.59*g+.11*bl; metal=orm[...,2]
tan=(r>bl*1.22)&(lum>.13); C=np.full(lum.shape,BLACK)
C[tan]=PAINT; C[~tan&(lum>.13)]=MID; C[(metal>.5)&(lum>.36)]=LIGHT; C[(metal>.5)&(lum<=.36)]=MID; C[(metal>.5)&(lum<.25)]=BLACK
tm=tan.astype(float); soft=nd.gaussian_filter(lum*tm,9)/np.maximum(nd.gaussian_filter(tm,9),.05); C[(C==PAINT)&(soft<.36)]=SHADE
def mode(C,k=5): V=np.unique(C); return V[np.argmax([nd.uniform_filter((C==v).astype(float),k) for v in V],0)]
C=mode(C,5)
# كتابة الباب
for y0,y1,x0,x1 in ((225,385,300,392),(415,535,108,195)): q=C[y0:y1,x0:x1]; q[:]=PAINT
# فواصل الأبواب والكبوت: أغمق من اللي حولها، والبقع الصغيرة تنشال
line=tan&(lum<nd.gaussian_filter(lum,7)*.80)&(lum>.10)&((C==PAINT)|(C==SHADE)); lab,m=nd.label(line,np.ones((3,3))); size=nd.sum(line,lab,range(m+1)); box=nd.find_objects(lab); keep=np.zeros(m+1,bool)
for k in range(m): s=box[k]; keep[k+1]=size[k+1]>45 and max(s[0].stop-s[0].start,s[1].stop-s[1].start)>38
C[keep[lab]]=SEAM
C[(emi[...,0]>.25)&(emi[...,1]<.25)]=RED; w=emi[...,1]>.25; C[nd.binary_dilation(w,iterations=3)]=WHITE
red=(base[...,0]>base[...,1]*2.6)&(base[...,0]>.2); lab,m=nd.label(nd.binary_opening(red,iterations=2)); size=nd.sum(red,lab,range(m+1)); 
near=nd.binary_dilation((emi[...,0]>.25)&(emi[...,1]<.25),iterations=22); C[nd.binary_dilation(nd.binary_opening(red,iterations=2))&near]=RED
rr=[(867,91),(867,295)]; yy,xx=np.mgrid[0:1024,0:1024]
ty=np.zeros(C.shape,bool); yy,xx=np.mgrid[0:1024,0:1024]; ty[762:,:400]=True; ty&=~(tan|(C==RED)|(metal>.5)); 
for cy,cx in rr: ty|=np.hypot(yy-cy,xx-cx)<100
C[ty]=RUBBER
for cy,cx in rr:
  d=np.hypot(yy-cy,xx-cx); a=np.arctan2(yy-cy,xx-cx); C[d<37]=RIM; C[(d<33)&(d>11)&(np.cos(a*8)>.35)]=RIMD; C[(d<37)&(d>34)]=LIGHT; C[d<4]=RIMD
C[752:932,449:496]=np.where(C[752:932,449:496]==LIGHT,LIGHT,BLACK)
from PIL import ImageDraw
def uvs(k): p=j['meshes'][k]['primitives'][0]; return acc(p['attributes']['TEXCOORD_0'])[acc(p['indices']).reshape(-1,3)]
cov=Image.new('L',(1024,1024)); dr=ImageDraw.Draw(cov)
for t in uvs(0): t=t-np.floor(t.mean(0)); dr.polygon([tuple(q*1024) for q in t],fill=1)
cov=np.asarray(cov)>0; core=nd.binary_erosion(cov,iterations=5); lab,m=nd.label(cov); has=np.isin(lab,np.unique(lab[core])); ids=nd.distance_transform_edt(~core,return_distances=False,return_indices=True); band=(~core)&(has|~cov)&(C!=RED)&(C!=WHITE); F_=C[ids[0],ids[1]]; near_=np.hypot(ids[0]-np.arange(1024)[:,None],ids[1]-np.arange(1024)[None])<9; C[band&near_]=F_[band&near_]
Image.fromarray(np.array([[int(255*min(1,c*1.0)**.45) for c in (COL[k][:3] if COL[k][3]!=.5 else (COL[k][0]*1.4,COL[k][0]*1.2,COL[k][0]*.8))] for k in range(13)],np.uint8)[C]).save('/tmp/gmc_class.png')
SAMP=lambda u,v:C[np.clip((v%1*1024).astype(int),0,1023),np.clip((u%1*1024).astype(int),0,1023)]
rd=nd.binary_closing(np.pad(C==RED,40),iterations=14)[40:-40,40:-40]; C[rd&(C!=RED)]=RED
# ---------------------------------------------------------------- المجسم: قدامه +ص، متر
def mesh(k): p=j['meshes'][k]['primitives'][0]['attributes']; return acc(p['POSITION']),acc(p['NORMAL']),acc(p['TEXCOORD_0']),acc(j['meshes'][k]['primitives'][0]['indices']).reshape(-1,3)
P,N,U,I=mesh(0); u,inv=np.unique(np.round(P,3),axis=0,return_inverse=True); inv=inv.ravel(); par=list(range(len(u)))
def f(x):
  while par[x]!=x: par[x]=par[par[x]]; x=par[x]
  return x
for t in inv[I]: a=f(t[0]); par[f(t[1])]=a; par[f(t[2])]=a
comp=np.array([f(inv[t[0]]) for t in I]); K=.0254
parts={c:np.where(comp==c)[0] for c in set(comp)}; lo=lambda T:P[I[T].ravel()].min(0); hi=lambda T:P[I[T].ravel()].max(0)
W=[T for T in parts.values() if len(T)==284]; steer=[T for T in parts.values() if len(T)==80][0]; cen=[(lo(T)+hi(T))/2 for T in W]
rear=[k for k in range(4) if cen[k][1]>0]; fy=np.mean([cen[k][1] for k in range(4) if cen[k][1]<0]); ry=cen[rear[0]][1]; YC=(fy+ry)/2; Z0=lo(W[rear[0]])[2]
turn=lambda p:np.stack([-p[:,0]*K,-(p[:,1]-YC)*K,(p[:,2]-Z0)*K],1); flip=lambda n:n*[-1,-1,1]
R=(hi(W[rear[0]])[2]-Z0)/2*K; H=np.mean([abs(cen[k][0]) for k in rear])*K; A=(ry-fy)/2*K; print('half %.3f axle %.3f tyre %.3f width %.3f'%(H,A,R,(hi(W[rear[0]])[0]-lo(W[rear[0]])[0])*K)); q=turn(P[I[steer].ravel()]); print('steering',q.min(0).round(3),q.max(0).round(3))
def cut(p,n,uv,tri,wheel=False,limit=.10,fixed=None,chrome=()):
  p=[tuple(x) for x in p]; n=[tuple(x) for x in n]; uv=[tuple(x) for x in uv]; T=[tuple(t) for t in tri]
  for it in range(14):
    mid={}; 
    def edge(a,c):
      k=(min(a,c),max(a,c))
      if k in mid: return mid[k]
      a,c=k; L=np.linalg.norm(np.subtract(p[a],p[c])); d=np.subtract(uv[c],uv[a]); px=np.hypot(*d)*1024; m=None; t=None
      if fixed is None and px>3 and L>.004:
        s=np.linspace(1.3/px,1-1.3/px,max(3,int(px*1.5))); q=SAMP(uv[a][0]+d[0]*s,uv[a][1]+d[1]*s); x=np.where(q[1:]!=q[:-1])[0]
        if len(x): e=(s[x]+s[x+1])/2; t=e[np.argmin(abs(e-.5))]
      if t is None and L>(limit if not wheel else .055): t=.5
      if t is not None:
        lerp=lambda q:tuple(np.array(q[a])*(1-t)+np.array(q[c])*t); x=lerp(p); nn=np.array(lerp(n)); nn/=np.linalg.norm(nn) or 1
        if wheel: ra,rc=np.hypot(*p[a][1:]),np.hypot(*p[c][1:]); r=ra*(1-t)+rc*t; h=np.hypot(*x[1:]); 
        if wheel and h>.02 and min(ra,rc)>.05 and abs(ra-rc)<.03: x=(x[0],x[1]*r/h,x[2]*r/h)
        p.append(x); n.append(tuple(nn)); uv.append(lerp(uv)); m=len(p)-1
      mid[k]=m; return m
    out=[]; 
    for a,b_,c in T:
      x,y,z=edge(a,b_),edge(b_,c),edge(c,a); k=(x is not None)+(y is not None)+(z is not None)
      if k==0: out.append((a,b_,c)); continue
      if k==3: out+=[(a,x,z),(x,b_,y),(z,y,c),(x,y,z)]; continue
      while x is None or (k==2 and y is None): a,b_,c,x,y,z=b_,c,a,y,z,x
      if k==1: out+=[(a,x,c),(x,b_,c)]
      else: out+=[(x,b_,y),(a,x,y),(a,y,c)]
    if len(out)==len(T): break
    T=out
  V=[];ix=[];seen={}
  UV=np.array(uv); 
  for t in T:
    if fixed is not None: k=fixed
    else:
      q=UV[list(t)]; w=np.array([[1,1,1],[4,1,1],[1,4,1],[1,1,4],[2,2,1],[1,2,2],[2,1,2]],float); w/=w.sum(1,keepdims=True); s=w@q; k=collections.Counter(SAMP(s[:,0],s[:,1]).tolist()).most_common(1)[0][0]
    x,y,z=np.mean([p[i] for i in t],0); bed=abs(x)<.93 and -2.80<y<-.50 and z<.86
    if not wheel and fixed is None:
      if k==WHITE and y<0: k=LIGHT
      if k in (PAINT,SEAM,SHADE): k=SHADE if bed else SEAM if k==SEAM and z<1.60 else PAINT
      if k in (PAINT,SEAM,SHADE) and (z<.62 and y<-2.76 or z<.625 and y>2.17 and abs(x)<1.05): k=LIGHT
    for i in t:
      if (i,k) not in seen: seen[i,k]=len(V); V.append((*p[i],*n[i],*COL[k],0,0))
      ix.append(seen[i,k])
  return V,ix
items={}; skip=set(np.concatenate(W+[steer]).tolist()); body=np.array([k for k in range(len(I)) if k not in skip])
def sub(T): v,ix=np.unique(I[T],return_inverse=True); return v,ix.reshape(-1,3)
v,ix=sub(body); V,X=cut(turn(P[v]),flip(N[v]),U[v],ix)
g0,gn,gu,gi=mesh(1); al=gl[...,3]; c=gu[gi].mean(1); pane=al[(c[:,1]%1*1024).astype(int)%1024,(c[:,0]%1*1024).astype(int)%1024]<.8; print('glass',pane.sum(),len(pane)); G,Y=cut(turn(g0),flip(gn),gu,gi[pane],fixed=GLASS,limit=.25); m=len(V); items['body']=(V+G,X+[k+m for k in Y])
for k in rear:
  v,ix=sub(W[k]); q=turn(P[v]); side=np.sign(q[:,0].mean()); q-=[side*H,-A,R]; V,X=cut(q,flip(N[v]),U[v],ix,wheel=True)
  for w in 'fr': items[f'wheel_{w}'+('r' if side>0 else 'l')]=(V,X)
q=np.array(items['body'][0]); s=q[q[:,9]==.5]
for name,a in (('body',q),('paint',s),('lamp white',q[(q[:,9]==.2)&(q[:,6]>.8)]),('lamp red',q[(q[:,9]==.2)&(q[:,6]<.8)]),('glass',q[q[:,9]==0])): print(name,a[:,:3].min(0).round(3),a[:,:3].max(0).round(3))
for y in np.arange(-2.9,2.5,.3): a=q[abs(q[:,1]-y)<.12]; print('y %.1f top %.2f side %.2f'%(y,a[:,2].max(),abs(a[:,0]).max()),end=' | ')
print(); json.dump({'half':float(H),'axle':float(A),'tyre':float(R),'items':{k:{'V':np.round(np.array(v).ravel(),4).tolist(),'I':[int(e) for e in x]} for k,(v,x) in items.items()}},open(sys.argv[2],'w')); print({k:len(x)//3 for k,(v,x) in items.items()})
