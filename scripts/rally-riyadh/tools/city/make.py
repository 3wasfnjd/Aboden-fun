import cv2, numpy as np, json, struct, sys
z=np.load('/tmp/city/lab.npz'); lab,ok=z['lab'],z['ok']; K=['bld','line','land','resi','road','prim','sec','trunk','park','grass','lot','school','comm','ret','con','pool','pool2','ped','case','pcase','tcase']; ix={k:i for i,k in enumerate(K)}
S,H,W,V0=2,4096,1024,-448; HH,WW=lab.shape
# النصوص والحدود: أقرب لون معروف
def fill(l,bad):
    d,near=cv2.distanceTransformWithLabels(bad.astype(np.uint8),cv2.DIST_L2,3,labelType=cv2.DIST_LABEL_PIXEL); t=np.zeros(near.max()+1,l.dtype); t[near[~bad]]=l[~bad]; return t[near]
# الزاوية الناقصة: من نفس الأعمدة شمالًا
hole=cv2.morphologyEx((~ok).astype(np.uint8),cv2.MORPH_OPEN,np.ones((9,9)))>0; ys,xs=np.nonzero(hole)
if len(ys): sh=int(ys.max()-ys.min()+40); sh+=sh%2; print('hole',ys.min()/2,ys.max()/2,xs.min()/2+V0,xs.max()/2+V0); m=np.minimum(ys+sh,HH-1); lab[ys,xs]=lab[m,xs]
g=np.full(lab.shape,255,np.uint8)
for a,k in ((0,'land resi school con'),(1,'road prim sec trunk'),(2,'bld'),(3,'park grass'),(4,'lot comm ret ped pool pool2')):
    for q in k.split(): g[lab==ix[q]]=a
line=lab==ix['line']; g=fill(g,g==255)
# غالبية صغيرة تشيل بقايا الكتابة
def vote(g,r,n=5):
    s=np.stack([cv2.boxFilter((g==i).astype(np.float32),-1,(r,r)) for i in range(n)]); return s.argmax(0).astype(np.uint8)
road0=cv2.morphologyEx((g==1).astype(np.uint8),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))
g1=vote(g,7); g1[(vote(g,5)==1)]=1; g=g1
rd=cv2.morphologyEx((g==1).astype(np.uint8),cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))); n,cc,st,_=cv2.connectedComponentsWithStats(rd); 
for i in range(1,n):
    if st[i,4]<5000: rd[cc==i]=0
bl=((g==2)&(rd==0)).astype(np.uint8); vv=(np.arange(WW)+.5)/S+V0
# محور الطريق المرسوم
tr=lab==ix['trunk']; Y=[];X=[]
for r in range(0,HH,40):
    x=np.nonzero(tr[r:r+40].any(0))[0]; x=x[(x>800)&(x<1000)]
    if len(x)>40: Y.append((r+20)/S); X.append((x.min()+x.max())/2/S+V0)
Y,X=np.array(Y),np.array(X); t=np.arange(0,H,32.); xs_=np.interp(t,Y,X); k=np.exp(-np.arange(-12,13)**2/40); k/=k.sum(); ax=np.convolve(np.pad(xs_,12,mode='wrap'),k,'valid')*0; print('axis',ax.round(1)[::8],'min/max',ax.min(),ax.max())
# المباني: كل قطعة لحالها
sep=cv2.dilate(line.astype(np.uint8),np.ones((2,2))); body=cv2.erode(bl&(1-sep),np.ones((2,2))); n,cc,st,cen=cv2.connectedComponentsWithStats(body,connectivity=4); lat0,lon0=24.7015,46.6790; A=np.radians(24.732); kx=111412.84*np.cos(np.radians(lat0)); ky=110772.
def loc(la,lo): e,nn=(lo-lon0)*kx+173.73,(la-lat0)*ky; return e*np.cos(A)+nn*np.sin(A), -e*np.sin(A)+nn*np.cos(A)+2210
T={'kingdom':loc(24.71137,46.67442),'faisal':loc(24.69028,46.68513)}; print(T)
rng=np.random.default_rng(4); B=[]; area=0
for i in range(1,n):
    a=st[i,4]/S/S
    if a<34: continue
    x0,y0,w,h=st[i,:4]; m=np.pad((cc[y0:y0+h,x0:x0+w]==i).astype(np.uint8),3); m=cv2.dilate(m,np.ones((3,3))); c,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); c=max(c,key=cv2.contourArea); (cx,cy),(rw,rh),an=cv2.minAreaRect(c); ra=cv2.contourArea(c)/max(rw*rh,1)
    if ra>.80 or a<160: q=cv2.boxPoints(((cx,cy),(rw,rh),an))
    else: q=cv2.approxPolyDP(c,3.0,True)[:,0].astype(float)
    if cv2.contourArea(q.astype(np.float32))<120 or len(q)<3: continue
    q=(q+[x0-3,y0-3])/S+[V0,0]; 
    if cv2.contourArea(q.astype(np.float32),True)<0: q=q[::-1]
    c0=q.mean(0); v,y=c0; mid=np.interp(y,t,ax)
    if q[:,0].max()-mid>-40 and q[:,0].min()-mid<40: 
        # يدخل على خدمة الطريق؟ يقص
        e=1 if v>mid else -1; q[:,0]=np.where((q[:,0]-mid)*e<41,mid+e*41,q[:,0]); 
        if abs(cv2.contourArea(q.astype(np.float32)))<30 or abs(v-mid)<30: continue
    d=v-mid; r=rng.random(); a=abs(cv2.contourArea(q.astype(np.float32))); front=40<d<310; west=-110<d<-38; east=338<d<430
    if front: fl=2+rng.integers(1,5) if a<260 else (5+int(9*r) if a<700 else (4 if a>6000 else (int(9+16*r) if rng.random()<.55 else int(4+5*r))))
    elif west or east: fl=2+rng.integers(1,4) if a<300 else (4+int(7*r) if a<1100 else (4 if a>5000 else int(5+12*r)))
    else: fl=rng.choice([2,2,3,3,4]) if a<1500 else 3
    st_=1 if fl>8 else (2 if (front or west or east) else 0); hh=fl*(3.75 if st_ else 3.3)+1
    for (bx,by),nh,ns in (((286,1592),118,1),((254,1541),118,1)):
        if np.hypot(v-bx,y-by)<22: hh,st_=nh,ns
    for nm,(bx,by) in T.items():
        if np.hypot(v-bx,y-by)<34 and a<4200: hh=-1
    if hh<0: print('tower base removed',nm,v.round(),y.round(),round(a)); continue
    B.append((q,hh,st_,int(rng.integers(0,255)))); area+=a
print('buildings',len(B),'corners',sum(len(b[0]) for b in B),'>30m',sum(b[1]>30 for b in B),'>60m',sum(b[1]>60 for b in B),'area',round(area))
# خرائط ١ م: بُعد عن الشارع، عن الحديقة، عن المباني، والمواقف
def sdf(m,r): m=m.astype(np.uint8); d=cv2.distanceTransform(m,cv2.DIST_L2,5)-cv2.distanceTransform(1-m,cv2.DIST_L2,5); d=cv2.resize(d/S,(W,H),interpolation=cv2.INTER_AREA); return np.clip(127.5+d/r*127.5,0,255).round().astype(np.uint8)
bm=np.zeros((HH,WW),np.uint8)
for q,*_ in B: cv2.fillPoly(bm,[np.round((q-[V0,0])*S).astype(np.int32)],1)
lot=((g==4)&(bm==0)); pk=(g==3)&(bm==0); C=np.dstack([sdf(rd,8),sdf(pk,8),sdf(bm,8),sdf(lot,8)])
cv2.imwrite('/tmp/city/cls.png',C); np.savez('/tmp/city/out.npz',C=C,ax=ax)
vis=np.full((H,W,3),(150,180,205),np.uint8); vis[C[...,0]>127]=(70,70,70); vis[C[...,1]>127]=(60,140,60); vis[C[...,3]>127]=(150,150,150)
for q,h,s,_ in B: cv2.fillPoly(vis,[np.round(q-[V0,0]).astype(np.int32)],tuple(int(x) for x in (np.array([60,60,90])+min(h,120)*np.array([.4,1.2,1.3]))))
vis=cv2.flip(vis,0); o=np.hstack([vis[i*1365:i*1365+1365] for i in range(3)]); cv2.imwrite('/tmp/city/vis.png',cv2.resize(o,None,fx=.62,fy=.62,interpolation=cv2.INTER_AREA))
import pickle; pickle.dump(dict(B=B,T=T,ax=ax),open('/tmp/city/b.pkl','wb'))
# صفوف الشوارع العرضية
pr=(lab==ix['prim'])|(lab==ix['sec']); r=pr[:,int((120-V0)*S):int((300-V0)*S)].mean(1); w=np.nonzero(r>.6)[0]/S; print('cross rows',[(round(a.min(),1),round(a.max(),1)) for a in np.split(w,np.nonzero(np.diff(w)>8)[0]+1)])
q=(lab==ix['prim']).mean(0); c=np.nonzero(q>.6)[0]/S+V0; print('prim columns',[(a.min(),a.max()) for a in np.split(c,np.nonzero(np.diff(c)>8)[0]+1)])
rr=(rd[:,int((120-V0)*S):int((300-V0)*S)].mean(1)>.93); w=np.nonzero(rr)[0]/S; print('full road rows',[(round(a.min(),1),round(a.max(),1)) for a in np.split(w,np.nonzero(np.diff(w)>8)[0]+1) if len(a)>10])
