import pickle,numpy as np,base64,gzip,cv2,os
D=pickle.load(open('/tmp/city/b.pkl','rb')); C=np.load('/tmp/city/out.npz')['C']; o=[]
# كتلة فاضية ملاصقة لساحة التفحيط تبقى فاضية
n=0
from shapely.geometry import Polygon,box,LineString
from shapely.ops import unary_union
M=2.5; roads=[box(345.1-14.7-M,-9,345.1+14.7+M,11600),box(-13.6-36.1-M,-9,-13.6+36.1+M,9000),box(-13.6-29,8990,-13.6+29,11010),box(-13.6-36.1-M,11000,-13.6+36.1+M,11600)]+[box(-1100,y-w-M,900,y+w+M) for y,w in((0,14),(11520,14),(596.7,7.6),(1437.7,12.2),(2269,8),(3503,17.2),(4516,6),(5422,30),(6354,7.5),(7465,28),(9467.5,21))]+[LineString([(150,3872),(150,3920)]).buffer(52)]
import json; RP=json.load(open('/tmp/city/ramps.json')); roads+=[LineString(p).buffer(9) for p in RP.values()]+[box(-1100,9467.5-24,1100,9467.5+24)]
roads=unary_union(roads); cutn=0
def clean(x,y):
    global cutn
    p=Polygon(np.c_[x,y]).buffer(0)
    if not p.intersects(roads): return x,y
    cutn+=1; p=p.difference(roads); p=max(p.geoms,key=lambda g:g.area) if p.geom_type=='MultiPolygon' else p
    if p.is_empty or p.area<70 or p.buffer(-2.2).is_empty: return None
    p=p.simplify(.8); c=np.array(p.exterior.coords)[:-1]; a=np.sum(c[:,0]*np.roll(c[:,1],-1)-c[:,1]*np.roll(c[:,0],-1))
    q=np.array(list(zip(x,y))); a0=np.sum(q[:,0]*np.roll(q[:,1],-1)-q[:,1]*np.roll(q[:,0],-1))
    if a*a0<0: c=c[::-1]
    return c[:,0],c[:,1]
for q,h,s,r in D['B']:
    x=q[:,0]-13.6; y=q[:,1]
    if y.max()>11519.5 or y.min()<.5 : y=np.clip(y,.5,11519.5)
    z=clean(x,y)
    if z is None: continue
    x,y=z
    if any(np.hypot(x.mean()-a,y.mean()-b)<r for a,b,r in((-417.6,9978,34),(93,6763,27),(-107,10250,40))): continue
    o+= [len(x),s,r,int(round(h*10))]; 
    for a,b in zip(x,y): o+=[int(round((a+1000)*20)),int(round(b*5))]
    n+=1
a=np.array(o); assert a.min()>=0 and a.max()<65536,(a.min(),a.max()); R='/home/claude/riyadh/'
open(R+'src/world/city_data.ts','w').write("/** مباني الرياض من الفيصلية إلى كافد، من خريطة OpenStreetMap (© مساهمو OpenStreetMap، رخصة ODbL). الارتفاعات من عندنا. */\nexport const BUILDINGS = '"+base64.b64encode(gzip.compress(a.astype('<u2').tobytes(),9)).decode()+"', COUNT = "+str(len(a))+";\n")
os.makedirs(R+'public/assets/city',exist_ok=True); C=cv2.resize(C,(512,3840),interpolation=cv2.INTER_AREA)
# أسفلت المخارج في خريطة الأرض. أجزاء الجسرين المرفوعة لا تُرسم على الأرض
def lay(P,w=4.4):
    P=np.array(P,float)
    for _ in range(3): P=np.concatenate([P[:1],np.stack([P[:-1]*.75+P[1:]*.25,P[:-1]*.25+P[1:]*.75],1).reshape(-1,2),P[-1:]])
    x0,x1,y0,y1=P[:,0].min()-14,P[:,0].max()+14,P[:,1].min()-14,P[:,1].max()+14; i0,i1=max(0,int((x0+973.6)/3)),min(512,int((x1+973.6)/3)+1); j0,j1=int(y0/3),int(y1/3)+1
    X,Y=np.meshgrid(-973.6+(np.arange(i0,i1)+.5)*3,(np.arange(j0,j1)+.5)*3); D=np.full(X.shape,1e9)
    for a,b in zip(P[:-1],P[1:]): t=b-a; u=np.clip(((X-a[0])*t[0]+(Y-a[1])*t[1])/max(t@t,1e-9),0,1); D=np.minimum(D,np.hypot(X-a[0]-t[0]*u,Y-a[1]-t[1]*u))
    C[j0:j1,i0:i1,0]=np.maximum(C[j0:j1,i0:i1,0],np.clip(127.5+(w-D)/8*127.5,0,255).astype(np.uint8))
for k,P in RP.items():
    for q in ([P[:3],P[-3:]] if k=='R5' else [P[:4],P[-3:]] if k=='R6' else [P]): lay(q)
a=C[2965:3360,100:545,0]; q=cv2.morphologyEx(a,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5))); f=(q>122)&(a<150)&(q.astype(int)-a>6); a[f]=np.maximum(q[f],178)
b=C[2985:3365,95:470,1]; b[:]=cv2.morphologyEx(b,cv2.MORPH_CLOSE,np.ones((11,11),np.uint8))
z=gzip.compress(C.tobytes(),9); open(R+'public/assets/city/ground.bin','wb').write(z); print('cut',cutn,n,len(a),os.path.getsize(R+'src/world/city_data.ts'),len(z),{k:(round(v[0]-13.6,1),round(v[1],1)) for k,v in D['T'].items()})
