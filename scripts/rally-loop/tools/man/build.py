"""سائق كامل من موديل بهيكل عظمي (Mixamo) ووضعية قيادة: python3 build.py <driver.glb> <assets/man/رقم> [معاينة.png]
يحط الكتف والرسغ على هيكل اللعبة (src/render/body.ts)، يلف الأصابع على الدركسون، ويكتب لكل نقطة أي عظمين يحركونها"""
import sys,os,gzip,json,struct; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__))]
from rig import *; from scipy import ndimage as nd; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
SRC,OUT=sys.argv[1:3]; PRE=sys.argv[3] if len(sys.argv)>3 else None; os.makedirs(OUT,exist_ok=True); rng=np.random.default_rng(4)
unit=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12); step=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
BODY=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'body.json'))); CX=BODY['centre']
r=Rig(SRC); T=r.trs('Drive'); G=r.world(T); C2=np.array([[-1,0,0],[0,0,1],[0,1,0]],float); OFF=np.array([CX,-.293,.045]); A=np.eye(4); A[:3,:3]=C2; A[:3,3]=OFF; G=A@G      # الآن كل العظام في فضاء السيارة
kids={i:n.get('children',[]) for i,n in enumerate(r.nodes)}
def sub(i): o=[i]; [o.extend(sub(k)) for k in kids[i]]; return o
def move(i,R,p,q):                                    # يلف العظمة وكل اللي تحتها: النقطة p تروح q
    for k in sub(i): G[k][:3,:3]=R@G[k][:3,:3]; G[k][:3,3]=R@(G[k][:3,3]-p)+q
at=lambda n:G[r.id[n]][:3,3].copy(); cross=np.cross; fr=lambda x,h:(lambda y:np.stack([cross(y,z:=unit(h-y*(h@y))),y,z],1))(unit(x))
deg=np.pi/180; row=BODY['rim'][len(BODY['rim'])//2]; RH=np.array(row[:9]).reshape(3,3); W0=np.array(row[9:12]); mir=lambda p:np.array([2*CX-p[0],p[1],p[2]]); info={}
def axis(a,t): a=unit(a); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
for side in ('Right','Left'):
    L=side=='Left'; S,E,W=at(side+'Arm'),at(side+'ForeArm'),at(side+'Hand'); U,Fo=np.linalg.norm(E-S),np.linalg.norm(W-E); w=mir(W0) if L else W0
    if not L: grow=max(1,np.linalg.norm(w-S)*1.09/(U+Fo)); info.update(shoulder=S,upper=U*grow,fore=Fo*grow)
    S=mir(info['shoulder']) if L else S; U1,F1=info['upper'],info['fore']; d=w-S; l=np.linalg.norm(d); u=d/l; x=(U1*U1-F1*F1+l*l)/(2*l); h=np.sqrt(max(0,U1*U1-x*x)); dn=unit(np.array([0,0,-1.])+u*u[2]); out=cross(dn,u); out=out if (out[0]>0)!=L else -out; p=row[12]*deg; e=S+u*x+(dn*np.cos(p)+out*np.sin(p))*h
    old=cross(W-E,E-S); new=cross(w-e,e-S); s0=at(side+'Arm'); R1=fr(e-S,new)@fr(E-s0,old).T; R2=fr(w-e,new)@fr(W-E,old).T
    fing=lambda n:at(side+'Hand'+n)
    hy=unit(fing('Middle1')-W); hx=unit(fing('Pinky1')-fing('Index1')); hz=cross(hx,hy)*(-1 if L else 1); hz=unit(hz); hx=cross(hy,hz); H0=np.stack([hx,hy,hz],1); M=np.diag([-1.,1,1]); H1=M@RH@M if L else RH
    hand=r.id[side+'Hand']; fore=r.id[side+'ForeArm']; Gh={k:G[k].copy() for k in sub(hand)}
    # طول العظمة يزيد شوي عشان توصل الدركسون: نمدها على طولها
    def stretch(R,k,d0): d0=unit(d0); return R@(np.eye(3)+(k-1)*np.outer(d0,d0))
    a=r.id[side+'Arm']; G[a][:3,:3]=stretch(R1,U1/U,E-s0)@G[a][:3,:3]; G[a][:3,3]=S; G[fore][:3,:3]=stretch(R2,F1/Fo,W-E)@G[fore][:3,:3]; G[fore][:3,3]=e
    RR=H1@H0.T
    for k in sub(hand): G[k][:3,:3]=RR@Gh[k][:3,:3]; G[k][:3,3]=RR@(Gh[k][:3,3]-W)+w
    # الأصابع حول الدركسون. محور الثني = عرض الكف
    ax=H1[:,0]*(1 if not L else 1); pal=-H1[:,2]
    sg=1 if (cross(ax,H1[:,1])@pal)>0 else -1; ax=ax*sg
    for n,ang in (('Index',(50,78,48)),('Middle',(56,78,46)),('Ring',(60,76,46)),('Pinky',(60,72,44))):
        b=[r.id[f'{side}Hand{n}{k}'] for k in (1,2,3)]; q=[G[k][:3,3].copy() for k in b]; tip=q[2]+(q[2]-q[1])
        dirs=[q[1]-q[0],q[2]-q[1]]
        for k,j in enumerate(b):                      # كم هو مثني الآن، ونوصله للزاوية المطلوبة
            seg=(G[b[k+1]][:3,3] if k<2 else G[j][:3,3]+G[j][:3,1]*.03)-G[j][:3,3]; prev=H1[:,1] if k==0 else G[b[k-1]][:3,1]; prev,seg=unit(prev-ax*(prev@ax)),unit(seg-ax*(seg@ax)); now=np.arctan2(cross(prev,seg)@ax,prev@seg); pv=G[j][:3,3].copy(); move(j,axis(ax,ang[k]*deg-now),pv,pv)
    th=[r.id[f'{side}HandThumb{k}'] for k in (1,2,3)]
    goal=w+H1@np.array([-.020,.088,-.040])            # الإبهام يمتد فوق الطوق من الجهة الثانية
    pv=G[th[0]][:3,3].copy(); tipd=unit(G[th[2]][:3,3]-pv); g=unit(goal-pv); v=cross(tipd,g); s=np.linalg.norm(v); move(th[0],axis(v,np.arctan2(s,tipd@g)*.9) if s>1e-6 else np.eye(3),pv,pv)
    info['e'+side]=e; info['w'+side]=w
legs={}
for side,k in (('Right','right'),('Left','left')):
    g=BODY['legs'][k]; S,E,W=at(side+'UpLeg'),at(side+'Leg'),at(side+'Foot'); U,Fo=np.linalg.norm(E-S),np.linalg.norm(W-E); ank=np.array(g['ankle'])+[0,.05,-.005]; d=ank-S; l=np.linalg.norm(d); f=max(1,l*1.004/(U+Fo)); U1,F1=U*f,Fo*f; u=d/l; x=(U1*U1-F1*F1+l*l)/(2*l); h=np.sqrt(max(0,U1*U1-x*x)); pole=np.array([-.1 if side=='Left' else .1,0,1]); e=S+u*x+unit(pole-u*(pole@u))*h
    old,new=cross(W-E,E-S),cross(ank-e,e-S); R1=fr(e-S,new)@fr(E-S,old).T; R2=fr(ank-e,new)@fr(W-E,old).T; a,b,c=r.id[side+'UpLeg'],r.id[side+'Leg'],r.id[side+'Foot']; Gc={k:G[k].copy() for k in sub(c)}; st=lambda R,k,d0:R@(np.eye(3)+(k-1)*np.outer(unit(d0),unit(d0)))
    G[a][:3,:3]=st(R1,U1/U,E-S)@G[a][:3,:3]; G[b][:3,:3]=st(R2,F1/Fo,W-E)@G[b][:3,:3]; G[b][:3,3]=e
    for q in sub(c): G[q][:3,3]=Gc[q][:3,3]-W+ank
    legs[k]=dict(hip=S,knee=e,ankle=ank,heel=ank+[0,.035,-.09]); print(side,'leg',U1/U,e.round(3))
P,N=r.skin(G); I=r.I; UV=r.U%1.0 if r.U.max()>1.001 else r.U; print('grow',info['upper'],info['fore'],'lo',P.min(0).round(3),'hi',P.max(0).round(3))
# ---- أي عظمين يحركون كل نقطة
nj=len(r.jn); val=np.zeros((len(P),6)); s=np.zeros(len(P)); w=np.zeros((len(P),nj)); np.add.at(w,(np.repeat(np.arange(len(P)),4),r.J.reshape(-1)),r.W.reshape(-1)); J={n:i for i,n in enumerate(r.jn)}; g=lambda *n:sum(w[:,J[k]] for k in n if k in J)
along=lambda a,b:np.clip(((P-a)@(b-a))/((b-a)@(b-a)),0,1); sp=.33*g('Spine')+.66*g('Spine1')+1.*g('Spine2'); chain=np.zeros(len(P),int); best=np.full(len(P),-1.)
for c,side in ((1,'Right'),(2,'Left')):
    S,E,W=(info['shoulder'] if c==1 else mir(info['shoulder'])),info['e'+side],info['w'+side]; hn=[n for n in r.jn if n.startswith(side+'Hand')]; ga,gf,gh,gs=g(side+'Arm'),g(side+'ForeArm'),g(*hn),g(side+'Shoulder'); mass=ga+gf+gh+gs; v=sp+2*gs+(3+along(S,E))*ga+(5+along(E,W))*gf+7*gh; m=mass>np.maximum(best,1e-4); chain[m]=c; s[m]=v[m]; best=np.maximum(best,mass)
m=g('Head','Neck'); k=m>np.maximum(best,1e-4); chain[k]=5; s[k]=(sp+1.5*g('Neck')+2*g('Head'))[k]+(1.*g('LeftShoulder','RightShoulder'))[k]; best=np.maximum(best,m)
lr=g('RightUpLeg','RightLeg','RightFoot','RightToeBase'),g('LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase')
for c,side,a,b in ((3,'Right',*lr),(4,'Left',*lr[::-1])):
    k=(a>=b)&(a>np.maximum(best,1e-4)); only=np.clip((a-b)/(a+b+1e-9),0,1)**.5; v=g(side+'UpLeg')+2*g(side+'Leg')+3*g(side+'Foot',side+'ToeBase'); chain[k]=c; s[k]=(v/(a+1e-9)*(a+b)*only)[k]
k=(chain==0)&(sp>0); chain[k]=np.where(P[k,0]>CX,1,2); s[k]=sp[k]; s=np.clip(s,0,6.999); code=np.where(chain>0,chain*8192+np.minimum(np.round(s*1024),8191),0).astype(np.uint16)
# الركب ما تطلع في الدركسون
lap=(chain!=1)&(chain!=2)&(chain!=5)|((chain<3)&(P[:,2]<.75)&(P[:,1]>-.16)&(s<.7)); P[:,2]-=np.where(lap,np.maximum(0,P[:,2]-.60)*.62*step(-.22,-.10,P[:,1]),0)
# ---- قماش الراس المدلّى يهتز
key=np.unique(np.round(r.P*1e5).astype(int),axis=0,return_inverse=True)[1].reshape(-1); nk=key.max()+1; Ik=key[I]; comp=cc(coo_matrix((np.ones(len(I)*2),(np.r_[Ik[:,0],Ik[:,1]],np.r_[Ik[:,1],Ik[:,2]])),(nk,nk)),False)[1][key]; sway=np.zeros(len(P))
for q in np.unique(comp):
    m=comp==q
    if g('Head')[m].mean()>.3 and r.P[m][:,1].min()<1.2: sway[m]=step(1.09,.93,P[m,2]); print('cloth',m.sum())
isHead=(g('Head','Neck')>.5)|(np.isin(comp,[q for q in np.unique(comp) if g('Head')[comp==q].mean()>.3]))
# ---- ظل: كم من السماء يشوف كل مكان وهو جالس
import trimesh; mesh=trimesh.Trimesh(P,I,process=False); from trimesh.ray.ray_pyembree import RayMeshIntersector; ray=RayMeshIntersector(mesh); ao=np.zeros(len(P)); cnt=np.zeros(len(P))
for dd in unit(rng.normal(size=(96,3))): i=np.where(N@dd>.05)[0]; hit=ray.intersects_any(P[i]+N[i]*.004,np.tile(dd,(len(i),1))); c=N[i]@dd; far=np.zeros(len(i),bool); ao[i]+=np.where(hit,.12,1)*c; cnt[i]+=c
ao=ao/np.maximum(cnt,1e-6); num=np.zeros(nk); den=np.zeros(nk); np.add.at(num,key,ao); np.add.at(den,key,1); ao=(num/den)[key]
S_=1024; AO=np.zeros((S_,S_)); on=np.zeros((S_,S_),bool)
for t in I:
    q=UV[t]*S_-.5; x0,y0=np.maximum(np.floor(q.min(0)).astype(int),0); x1,y1=np.minimum(np.ceil(q.max(0)).astype(int)+1,S_); D=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(q[1,1]-q[0,1])
    if abs(D)<1e-9 or x0>=x1 or y0>=y1: continue
    gx,gy=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1)); b=((gx-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(gy-q[0,1]))/D; c=((q[1,0]-q[0,0])*(gy-q[0,1])-(gx-q[0,0])*(q[1,1]-q[0,1]))/D; o=(b>-.3)&(c>-.3)&(b+c<1.3); v=(1-b-c)*ao[t[0]]+b*ao[t[1]]+c*ao[t[2]]; sl=np.s_[y0:y1,x0:x1]; AO[sl][o]=v[o]; on[sl][o]=True
q=nd.distance_transform_edt(~on,return_distances=False,return_indices=True); AO=nd.gaussian_filter(np.clip(AO[q[0],q[1]],0,1),1.2)
base=np.asarray(r.img(1).convert('RGB').resize((2048,2048),Image.LANCZOS)).astype(np.float32); big=np.asarray(Image.fromarray((AO*255).astype(np.uint8)).resize((2048,2048),Image.BICUBIC))/255.; base=np.clip(base*(.66+.34*np.clip(big*1.2,0,1))[...,None],0,255).astype(np.uint8)
nm=np.asarray(r.img(0).convert('RGB').resize((S_,S_),Image.LANCZOS)).copy(); nm[...,2]=np.clip(235*(.22+.78*AO**.8),0,238); mr=np.asarray(r.img(2).convert('RGB').resize((512,512),Image.LANCZOS)); orm=np.zeros((512,512,3),np.uint8); orm[...,1]=np.clip(mr[...,1],110,245); print('rough',mr[...,1].mean(),'metal',mr[...,2].mean())
sv=lambda a,n,q:Image.fromarray(a).save(f'{OUT}/shemagh_{n}.avif',quality=q,subsampling='4:4:4',speed=4); sv(base,'base',80); sv(nm,'nrm',78); sv(orm,'orm',60)
# ---- الملف: الجسم أول ثم الراس، عشان الكاميرا الداخلية تشوف اليدين بس
kind=np.where(isHead[I].sum(1)>=2,2,np.where((((chain==1)|(chain==2)|(chain==0))&(s<2.6)|(chain>2))[I].any(1),1,0)); I=np.concatenate([I[kind==k] for k in range(3)]); nk_=[int((kind==k).sum()) for k in range(3)]; e1,e2=P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]; print('flip',(cross(e1,e2)*N[I[:,0]]).sum(1).mean()>0)
d1,d2=UV[I[:,1]]-UV[I[:,0]],UV[I[:,2]]-UV[I[:,0]]; sg=np.sign(d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1])[:,None]; tu=(e1*d2[:,1:]-e2*d1[:,1:])*sg; tv=(e2*d1[:,:1]-e1*d2[:,:1])*sg; Ta,Bi=np.zeros_like(P),np.zeros_like(P)
for k in range(3): np.add.at(Ta,I[:,k],tu); np.add.at(Bi,I[:,k],tv)
Ta-=N*(Ta*N).sum(1,keepdims=True); bad=np.linalg.norm(Ta,axis=1)<1e-9; Ta[bad]=cross(N[bad],[.1,.3,1]); Ta=unit(Ta); hd=np.where((cross(N,Ta)*-Bi).sum(1)>=0,127,-127).astype(np.int8)
def oct_(n): n=n/np.abs(n).sum(1,keepdims=True); f=n[:,:2].copy(); b=n[:,2]<0; q=np.where(n[:,:2]>=0,1,-1); f[b]=(1-np.abs(n[b][:,[1,0]]))*q[b]; return f
n=len(P); lo,hi=P.min(0),P.max(0); pos=np.zeros((n,4),np.uint16); pos[:,:3]=np.round((P-lo)/(hi-lo)*65535); pos[:,3]=code; u8=lambda x:np.ascontiguousarray(x).view(np.uint8).reshape(n,-1); vb=np.zeros((n,20),np.uint8); vb[:,:8]=u8(pos); vb[:,8:12]=u8(np.round(oct_(N)*32767).astype(np.int16)); vb[:,12:14]=u8(np.round(oct_(Ta)*127).astype(np.int8)); vb[:,14:15]=u8(hd); vb[:,15:16]=u8(np.round(sway*127).astype(np.int8)); vb[:,16:]=u8(np.round(np.clip(UV,0,1)*65535).astype(np.uint16))
R_=lambda x:[round(float(v),6) for v in x]; neck=at('Head'); body=dict(BODY,shoulder=R_(info['shoulder']),upper=round(float(info['upper']),5),fore=round(float(info['fore']),5),pelvis=R_([CX,at('Hips')[1],at('Hips')[2]]),neck=R_([CX,neck[1],neck[2]-.02]),legs={k:{a:R_(b) for a,b in v.items()} for k,v in legs.items()}); ax=[[1,0,0],[0,1,0],[0,0,1]]
nodes=[dict(name=nm_,parent=None,lo=R_(lo),size=R_(hi-lo),pivot=[0,0,0],axes=ax,draws=[dict(kind='opaque',first=f*3,count=c*3,hero=0,lod=0,name=nm_+'_opaque')]) for nm_,f,c in (('arms',0,nk_[0]),('chest',nk_[0],nk_[1]),('face',nk_[0]+nk_[1],nk_[2]))]; meta=dict(set='shemagh',atlas=2048,plain=True,whole=True,nodes=nodes,body=body); H_,bl,off={},[],0
for k,x,ty in (('vb',vb,'u8'),('ib',I.reshape(-1).astype(np.uint32),'u32')): z=gzip.compress(x.tobytes(),9); H_[k]=dict(dtype=ty,shape=list(x.shape),codec='gz',offset=off,bytes=len(z),rawBytes=x.nbytes); z+=b'\0'*(-len(z)%8); bl.append(z); off+=len(z)
h=json.dumps(dict(meta=meta,arrays=H_)).encode(); h+=b' '*(-(8+len(h))%8); open(f'{OUT}/shemagh.pack','wb').write(b'VPK1'+struct.pack('<I',len(h))+h+b''.join(bl)); print(OUT,n,'tris',len(I),{f:os.path.getsize(f'{OUT}/{f}')//1024 for f in os.listdir(OUT)})
if PRE:
    from view import raster,rot; import cv2; t=np.linspace(0,2*np.pi,97)[:-1]; ph=np.linspace(0,2*np.pi,13)[:-1]; c=np.array(BODY['wheel']['at']); a=np.array(BODY['wheel']['axis']); X=np.array([1.,0,0]); Yv=cross(a,X); ring=np.array([[c+(X*np.cos(i)+Yv*np.sin(i))*(.163+.0145*np.cos(j))+a*.0145*np.sin(j) for j in ph] for i in t]).reshape(-1,3); nr=np.array([[(X*np.cos(i)+Yv*np.sin(i))*np.cos(j)+a*np.sin(j) for j in ph] for i in t]).reshape(-1,3); q=lambda i,j:(i%96)*12+j%12; RI=np.array([[q(i,j),q(i+1,j),q(i+1,j+1)] for i in range(96) for j in range(12)]+[[q(i,j),q(i+1,j+1),q(i,j+1)] for i in range(96) for j in range(12)]); f=cross(ring[RI[0,1]]-ring[RI[0,0]],ring[RI[0,2]]-ring[RI[0,0]])@nr[RI[0,0]]; RI=RI if f>0 else RI[:,::-1]
    tex=np.zeros((1024,1100,3),np.uint8); tex[:,:1024]=cv2.resize(base[:,:,::-1],(1024,1024)); tex[:,1024:]=40; PP=np.concatenate([P,ring]); NN=np.concatenate([N,nr]); UU=np.concatenate([np.stack([UV[:,0]*1024/1100,UV[:,1]],1),np.full((len(ring),2),[1060/1100,.5])]); II=np.concatenate([I,RI+len(P)]); y=lambda p:np.stack([-p[:,0],p[:,2],p[:,1]],1); rr=lambda a,b,s,c:raster(y(PP),y(NN),UU,II,rot(a,b),W=560,H=620,s=s,c=y(np.array([c],float))[0],tex=tex)
    cv2.imwrite(PRE,np.vstack([np.hstack([rr(-25,5,520,[CX,-.1,.80]),rr(-90,0,520,[CX,-.1,.80]),rr(180-30,35,620,[CX,.0,.85])]),np.hstack([rr(-10,10,1500,[-.19,.12,.86]),rr(-100+200,10,1500,[-.19,.12,.86]),rr(160,40,1500,[-.19,.12,.86])])]))
