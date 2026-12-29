"""جمس سييرا الجديد: موديل مصور بمادة وحدة. كل مثلث ياخذ صنف واحد من لونه ومكانه، والجيران يصوتون حتى تروح الشوائب.
sierra.py raw.npz tex.png out.json   ثم   node tools/build.mjs sierra"""
import sys,json,numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
z=np.load(sys.argv[1]); V,N,U,I=z['V'].astype(float),z['N'].astype(float),z['U'],z['I']; T=np.asarray(Image.open(sys.argv[2])).astype(float)/255
MID_,AXLE,HALF,R,WIDE=.207,1.527,.979,.473,.25; V=V-[0,MID_,0]
names='PAINT SEAM LIGHT MID BLACK RED WHITE GLASS RUBBER RIM RIMD BADGE SHINE'.split(); PAINT,SEAM,LIGHT,MID,BLACK,RED,WHITE,GLASS,RUBBER,RIM,RIMD,BADGE,SHINE=range(13)
COL=np.array([(.5,0,0,.5),(.17,0,0,.5),(.62,.65,.70,1),(.12,.125,.15,1),(.020,.020,.028,1),(.75,.03,.02,.2),(.85,.85,.78,.2),(.03,.05,.06,0),(.022,.022,.030,1),(.55,.57,.62,1),(.05,.05,.065,1),(.60,.02,.02,1),(.16,.27,.38,1)])
c=V[I].mean(1); fn=np.cross(V[I[:,1]]-V[I[:,0]],V[I[:,2]]-V[I[:,0]]); L=np.linalg.norm(fn,axis=1); fn/=L[:,None]+1e-12
uv=U[I]; pts=np.concatenate([uv,uv.mean(1,keepdims=True)],1)*.85+uv.mean(1,keepdims=True)*.15; px=np.clip((pts%1*T.shape[1]).astype(int),0,T.shape[1]-1); q=T[px[...,1],px[...,0]].mean(1); r,g,b=q.T; lum=.3*r+.59*g+.11*b; hi,lo=q.max(1),q.min(1); sat=(hi-lo)/(hi+1e-3)
hub=lambda a,s:(np.hypot(a[...,1]-s*AXLE,a[...,2]-R)<R*1.05)&(abs(abs(a[...,0])-HALF)<WIDE); T3=V[I]; front=hub(T3,1).all(1); rear=hub(T3,-1).all(1); wheel=front|rear; x,y,h=abs(c[:,0]),c[:,1],c[:,2]
C=np.full(len(I),BLACK); tan=(r-b>.09)&(lum>.30)&(sat<.55); C[lum>.20]=MID; C[lum>.50]=LIGHT; C[tan]=PAINT; C[(r>.34)&(r>g*1.7)&(r>b*1.6)]=BADGE; lampR=(C==BADGE)&(y<-2.05)&(x>.72)&(h>.75); C[lampR]=RED
C[(y>1.55)&(x>.62)&(h>.80)&(h<1.32)&(b>.50)&(b>=r-.03)]=WHITE; C[(y>2.0)&(x>.5)&(h<.66)&(h>.45)&(lum>.6)&(sat<.2)]=WHITE
win=(x<1.04)&(h>1.24)&((y>-.30)|(h>1.56))&(y<1.15)&(y>-.86)&(b-r>.015)&(lum<.75)&(abs(fn[:,2])<.95); C[win]=GLASS
C[wheel]=RUBBER; d=np.hypot(y-np.sign(y)*AXLE,h-R); w=wheel&(d<R*.66)&(x>HALF-.05); C[w]=RIMD; C[w&(lum>.34)]=RIM; C[w&(d<.07)]=RIMD
# تصويت الجيران
_,inv=np.unique(np.round(V*4e3).astype(int),axis=0,return_inverse=True); inv=inv.ravel(); J=inv[I]; n=len(I); e=np.sort(np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]),1); t=np.tile(np.arange(n),3); key=e[:,0].astype(np.int64)*(inv.max()+1)+e[:,1]; o=np.argsort(key); k=key[o]; same=np.where(k[1:]==k[:-1])[0]; a,b_=t[o[same]],t[o[same+1]]; A=coo_matrix((np.ones(2*len(a)),(np.r_[a,b_],np.r_[b_,a])),(n,n)).tocsr()
for it in range(int(sys.argv[4]) if len(sys.argv)>4 else 6):
  M=np.stack([A@((C==k)*L) for k in range(13)],1); M[np.arange(n),C]+=L*1.1; C=M.argmax(1)
# فواصل الأبواب: دهان غامق بين دهان فاتح
from scipy.spatial import cKDTree
ref=np.median(lum[C==PAINT]); m=np.where((C==PAINT)|(C==MID)|(C==BLACK))[0]; near=lum.copy(); s=np.where(C==PAINT)[0]; C[s[(lum[s]<ref*.60)&~wheel[s]]]=SEAM
C[(C==WHITE)&(y<0)]=LIGHT; C[(C==LIGHT)&(y<-.75)&(h>1.42)&~wheel]=MID; C[(C==RED)&(y>0)]=BADGE; print({names[k]:int((C==k).sum()) for k in range(13)},'paint',ref.round(3))
def out(sel,shift=(0,0,0)):
  ix=I[sel]; k=np.repeat(C[sel],3); key=ix.ravel().astype(np.int64)*16+k; u,inv=np.unique(key,return_inverse=True); v=u//16; col=COL[u%16]; return {'V':np.round(np.concatenate([V[v]+shift,N[v],col,np.zeros((len(v),2))],1),4).ravel().tolist(),'I':inv.astype(int).tolist()}
items={'body':out(~wheel)}
# مقصورة بسيطة: أرضية وطبلون ومرتبة وأبواب من جوا
CAB,TOPD,SEAT=(.045,.040,.045,1),(.020,.020,.028,1),(.085,.065,.055,1); B0=items['body']
def box(x0,x1,y0,y1,z0,z1,col):
  for ax,sg in ((0,-1),(0,1),(1,-1),(1,1),(2,-1),(2,1)):
    lo,hi=[x0,y0,z0],[x1,y1,z1]; p,q=[i for i in range(3) if i!=ax]; nn=[0,0,0]; nn[ax]=sg; m=len(B0['V'])//12
    for a,b in ((0,0),(1,0),(1,1),(0,1)): v=[0,0,0]; v[ax]=(hi if sg>0 else lo)[ax]; v[p]=(lo,hi)[a][p]; v[q]=(lo,hi)[b][q]; B0['V']+=[*v,*nn,*col,0,0]
    B0['I']+=[m,m+1,m+2,m,m+2,m+3]
box(-.95,.95,-.45,1.10,.82,.86,CAB); box(-.95,.95,1.02,1.06,.86,1.57,CAB); box(-.93,.93,.78,1.04,1.18,1.49,TOPD); box(-.95,.95,-.45,-.42,.86,1.27,CAB)
for s_ in (-1,1): box(min(s_*.93,s_*.97),max(s_*.93,s_*.97),-.45,1.02,.86,1.30,CAB); box(min(s_*.14,s_*.86),max(s_*.14,s_*.86),-.30,.20,.86,1.06,SEAT); box(min(s_*.14,s_*.86),max(s_*.14,s_*.86),-.42,-.27,1.0,1.56,SEAT); box(min(s_*.36,s_*.62),max(s_*.36,s_*.62),-.41,-.31,1.58,1.77,SEAT)
box(-.13,.13,-.25,.78,.86,1.10,TOPD)
for s,nm in ((-1,'l'),(1,'r')):
  w=front&(np.sign(c[:,0])==s); items['wheel_f'+nm]=out(w); items['wheel_r'+nm]=out(w,(0,-2*AXLE,0))
B=V[I[~wheel]].reshape(-1,3); print('box',B.min(0).round(3),B.max(0).round(3)); 
for nm,k in (('red',RED),('white',WHITE),('glass',GLASS)): Q=c[C==k]; Q=Q[Q[:,0]>0]; print(nm,Q.min(0).round(2),Q.max(0).round(2),Q.mean(0).round(3))
for yy in np.arange(-2.7,2.5,.3): a=B[abs(B[:,1]-yy)<.05]; mid=a[abs(a[:,0])<.4]; print('y %.1f top %.2f side %.2f'%(yy,mid[:,2].max() if len(mid) else 0,abs(a[:,0]).max()),end=' | ')
print(); json.dump({'half':HALF,'axle':AXLE,'tyre':R,'absolute':True,'items':items},open(sys.argv[3],'w'))
