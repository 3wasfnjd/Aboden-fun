"""يبدّل أصوات الصدمات في crash.pack بتسجيلات سيارات حقيقية (CC0). python3 crash.py old.pack sources/ new.pack"""
import sys,json,struct,subprocess,numpy as np
SR=48000; old,src,new=sys.argv[1:4]; rnd=np.random.default_rng(4)
def pcm(cmd,data=None): return np.frombuffer(subprocess.run(['ffmpeg','-v','error',*cmd,'-ac','1','-ar',str(SR),'-f','f32le','-'],input=data,stdout=subprocess.PIPE,check=True).stdout,np.float32).copy()
d=open(old,'rb').read(); n=struct.unpack('<I',d[4:8])[0]; h=json.loads(d[8:8+n]); e=h['arrays']['ogg']; x=pcm(['-i','pipe:0'],d[8+n+e['offset']:8+n+e['offset']+e['bytes']]); mark=h['meta']['mark']; off=int(np.argmax(np.abs(x[:3*mark])))-mark; x=x[off:] if off>=0 else np.r_[np.zeros(-off,np.float32),x]
clips={k:[x[a:a+l].copy() for a,l in v] for k,v in h['meta']['at'].items()}
def cut(i,a,l,f='highpass=f=32',step=1.0):
    y=pcm(['-ss',str(a),'-t',str(l*step),'-i',f'{src}/{i}.mp3','-af',f])
    if step!=1: y=np.interp(np.arange(0,len(y)-1,step),np.arange(len(y)),y).astype(np.float32)
    p=np.abs(y[:int(.25*SR)]); o=max(0,int(np.argmax(p>.25*p.max()))-90); y=y[o:]; k=min(len(y),int(.35*len(y))); y[-k:]*=np.cos(np.linspace(0,np.pi/2,k))**2; y[:40]*=np.linspace(0,1,40); return y/np.abs(y).max()
def mix(*L):
    m=max(int(t*SR)+len(y) for y,g,t in L); o=np.zeros(m,np.float32)
    for y,g,t in L: a=int(t*SR); o[a:a+len(y)]+=g*y
    return o
EXT,INT,REAL,HOOD,SHEET,PLAS,CRUN,GLASS=('346299','346300','449062','329516','321482','385940','675475','237375')
lp='highpass=f=32,lowpass=f=9000'
crunch=lambda a,l,s=1: cut(CRUN,a,l,'highpass=f=70,afftdn=nr=12:nf=-34,lowpass=f=8500',s)
V={'crumple_hard':[cut(EXT,3.62,2.1),mix((cut(INT,3.6,2.0),1,0),(cut(EXT,3.62,1.2,step=1.06),.45,.004)),mix((cut(REAL,.78,1.5),1,0),(crunch(.12,.9),.4,.03)),cut(EXT,3.62,2.1,step=.93),mix((cut(EXT,3.62,1.6,step=1.09),1,0),(crunch(3.85,1.0),.45,.09))],
'crumple_mid':[mix((cut(HOOD,.12,1.05),1,0),(crunch(1.36,.8),.6,.01)),mix((cut(INT,3.6,1.1,step=1.12),1,0),(cut(PLAS,.14,.5),.35,0)),mix((cut(REAL,1.03,.9),1,0),(crunch(1.75,.7),.5,.02)),mix((cut(EXT,3.62,.95,step=1.16),1,0),(cut(HOOD,.12,.8,step=.92),.5,.012)),mix((crunch(3.85,1.1),1,0),(cut(HOOD,.12,.9,step=1.1),.7,0))],
'crumple_soft':[mix((cut(PLAS,.14,.7),1,0),(cut(HOOD,.12,.6),.6,.004)),mix((cut(HOOD,.12,.8,step=1.12),1,0),(cut(PLAS,.14,.5,step=.9),.5,.01)),mix((cut(SHEET,.17,.6,lp),.5,0),(cut(PLAS,.14,.6,step=.86),1,0)),mix((cut(REAL,1.03,.6,step=1.1),1,0),(cut(PLAS,.14,.5),.4,.006)),mix((crunch(.42,.55),.8,0),(cut(HOOD,.12,.6,step=.88),1,0))],
# سيارة بسيارة: بلاستيك وصاج
'hit_car_soft':[mix((cut(PLAS,.14,.8,step=s),1,0),(cut(HOOD,.12,.45,step=1.2-s*.1),.5,0)) for s in(1,.9,1.1,.95,1.05)],
'hit_car_mid':[mix((cut(HOOD,.12,.8,step=s),1,0),(cut(PLAS,.14,.6,step=2-s),.7,.002),(cut(EXT,3.62,.4,step=1.1),.4,0)) for s in(1,.92,1.08,.96,1.04)],
'hit_car_hard':[mix((cut(EXT,3.62,.8,step=s),1,0),(cut(INT,3.6,.7,step=2-s),.7,0)) for s in(1,.92,1.08,.96,1.04)]}
# الجدار الخرساني: ضربة مكتومة من نفس الحادث فوق الصوت السابق
for k,ln in(('hit_stone_hard',.55),('hit_stone_mid',.4)): V[k]=[mix((o/np.abs(o).max(),.45,0),(cut([EXT,INT,REAL][i%3],[3.62,3.6,.78][i%3],ln,'highpass=f=30,lowpass=f=3800',.9+.05*i),1,0)) for i,o in enumerate(clips[k])]
# تبدأ من ضربتها: يُقص ما قبلها، وأي ضربة ثانية داخل التسجيل تنزل حتى ما تنسمع الصدمة متأخرة أو مرتين
def snap(y,hold=.014,fall=.13,floor=.14):
    n=96; e=np.array([np.abs(y[i:i+n]).max() for i in range(0,len(y)-n,n)]); w=e[:int(.15*SR/n)] if len(e)>75 else e; k=int(np.argmax(w>=.72*w.max())); y=y[max(0,k*n-30):].copy(); y[:24]*=np.linspace(0,1,24)
    m=int(.004*SR); q=np.abs(y); env=np.array([q[max(0,i-m):i+m].max() for i in range(0,len(y),48)]); t=np.arange(len(env))/1000; top=env[:25].max(); lim=top*np.where(t<hold,1,(.5*np.exp(-(t-hold)/fall)+floor)); g=np.minimum(1,lim/np.maximum(env,1e-6)); g=np.convolve(np.pad(g,6,'edge'),np.ones(13)/13,'valid'); return (y*np.interp(np.arange(len(y)),np.arange(len(g))*48,g)).astype(np.float32)
V={k:[snap(y) for y in L] for k,L in V.items()}
# بقايا الحادث بعد الضربة: حطام وصاج يستقر، بدون ضربة فيه
def tail(i,a,l,step=1.0):
    y=pcm(['-ss',str(a),'-t',str(l*step),'-i',f'{src}/{i}.mp3','-af','highpass=f=60']); y=np.interp(np.arange(0,len(y)-1,step),np.arange(len(y)),y).astype(np.float32); m=int(.004*SR); q=np.abs(y); env=np.array([q[max(0,i-m):i+m].max() for i in range(0,len(y),48)]); t=np.arange(len(env))/1000; lim=np.median(env)*2.2*np.exp(-t/(.45*l)); g=np.minimum(1,lim/np.maximum(env,1e-6)); g=np.convolve(np.pad(g,6,'edge'),np.ones(13)/13,'valid'); y=y*np.interp(np.arange(len(y)),np.arange(len(g))*48,g); f=int(.05*SR); y[:f]*=np.linspace(0,1,f)**2; k=len(y)//3; y[-k:]*=np.cos(np.linspace(0,np.pi/2,k))**2; return y.astype(np.float32)
V['crumple_tail']=[tail(EXT,3.86,1.7),tail(INT,3.86,1.5),tail(EXT,3.95,1.6,.92),tail(INT,3.95,1.4,1.08)]
loud=lambda y: np.sqrt(max(np.convolve(y.astype(np.float64)**2,np.ones(4800)/4800,'valid').max(),1e-12)) if len(y)>4800 else np.sqrt((y**2).mean())
REF={'hit_car_soft':'hit_stone_soft','hit_car_mid':'hit_stone_mid','hit_car_hard':'hit_stone_hard','crumple_tail':'crumple_soft'}
for k,L in V.items():
    r=np.mean([loud(o) for o in clips[REF.get(k,k)]]); out=[]
    for y in L:
        y=y*(r/loud(y))*1.12; p=np.abs(y).max()
        if p>.97: y=np.tanh(y/.97*1.0)*.97
        out.append(y.astype(np.float32))
    clips[k]=out; print(k,'%.3f'%r,[round(len(y)/SR,2) for y in out])
parts=[np.zeros(9600,np.float32)]; c=x[mark-60:mark+61]; parts[0][mark-60:mark+61]=c; at={}; pos=9600
for k in sorted(clips):
    at[k]=[]
    for y in clips[k]: at[k].append([pos,len(y)]); parts+=[y,np.zeros(2400,np.float32)]; pos+=len(y)+2400
z=np.concatenate(parts); ogg=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libopus','-b:a','88k','-f','ogg','-map_metadata','-1','-fflags','+bitexact','-'],input=z.tobytes(),stdout=subprocess.PIPE,check=True).stdout
m=json.dumps({'meta':{'mark':mark,'at':at},'arrays':{'ogg':{'dtype':'u8','shape':[len(ogg)],'offset':0,'rawBytes':len(ogg),'codec':'raw','bytes':len(ogg)}}},separators=(',',':')).encode(); m+=b' '*(-(8+len(m))%16)
open(new,'wb').write(b'VPK1'+struct.pack('<I',len(m))+m+ogg); print(len(ogg),'was',e['bytes'])
