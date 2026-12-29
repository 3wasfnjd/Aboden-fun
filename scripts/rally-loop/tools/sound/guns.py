"""طلقات حقيقية: The Free Firearm Sound Library وتسجيلات Freesound (كلها CC0). python3 guns.py pistols/ impacts/ crash-sources/ out.pack"""
import sys,json,struct,subprocess,gzip,numpy as np
SR=32000; pis,imp,cr,out=sys.argv[1:5]
def pcm(f,af='anull',a=0,l=9): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-t',str(l),'-i',f,'-ac','1','-af',af,'-ar',str(SR),'-f','f32le','-'],stdout=subprocess.PIPE,check=True).stdout,np.float32).copy()
def cut(y,l,part=.4):
    e=np.abs(y); k=int(np.argmax(e>=part*e.max())); y=y[max(0,k-16):][:int(l*SR)].copy(); y[:12]*=np.linspace(0,1,12); n=min(len(y),int(.3*len(y))); y[-n:]*=np.cos(np.linspace(0,np.pi/2,n))**2; return y/np.abs(y).max()
def lay(*L):
    o=np.zeros(max(len(y) for y,_ in L),np.float32)
    for y,g in L: o[:len(y)]+=g*y
    return o
def press(y,up=.55):   # يرفع دويّ الطلقة وصداها بعد الفرقعة، مثل ما تسمعه الأذن
    n=int(.012*SR); e=np.sqrt(np.convolve(y*y,np.ones(n)/n,'same')); g=(e.max()/np.maximum(e,e.max()*.012))**up; y=y*g; return y/np.abs(y).max()
def shot(near,mid,s=1.0):
    a=cut(pcm(f'{pis}/{near}.flac','highpass=f=45'),1.15); b=cut(pcm(f'{pis}/{mid}.flac','highpass=f=40,bass=g=5:f=140'),1.15); y=press(lay((a,.8),(b,.9))); y=np.interp(np.arange(0,len(y)-1,s),np.arange(len(y)),y); y=np.tanh(1.7*y); return (y/np.abs(y).max()).astype(np.float32)
K={'shot':[shot('walther-ppq-near-shot1','walther-ppq-mid-shot1'),shot('walther-ppq-near-shot2','walther-ppq-mid-shot2'),shot('walther-ppq-near-shot3','walther-ppq-mid-shot1',.97),shot('1911-45-near-shot1','1911-45-mid-shot2'),shot('1911-45-near-shot2','1911-45-mid-shot3',1.03)]}
K['rifle']=[shot(f'../automatic/ak-47-near-shot{a}',f'../automatic/ak-47-mid-shot{b}',q)[:int(.85*SR)]*np.r_[np.ones(int(.55*SR)),np.cos(np.linspace(0,np.pi/2,int(.85*SR)-int(.55*SR)))**2][:int(.85*SR)].astype(np.float32) for a,b,q in((1,1,1),(2,2,1),(3,1,.98),(4,2,1.02))]
sheet=cut(pcm(f'{cr}/321482.mp3','highpass=f=90,lowpass=f=7000'),.35)
K['body']=[lay((cut(pcm(f'{imp}/metal_{i}.ogg'),.5),1),(sheet,.45)) for i in range(1,7)]
K['glass']=[cut(pcm(f'{imp}/glass_{i}.ogg'),.57) for i in range(1,5)]
K['miss']=[cut(pcm(f'{imp}/ricochet_{i}.ogg'),.88,.3) for i in range(1,5)]+[cut(pcm(f'{imp}/whiz_{i}.ogg'),.25,.15) for i in range(1,5)]
hood=cut(pcm(f'{cr}/329516.mp3','lowpass=f=900',.12,.6),.35); r=np.random.default_rng(3).standard_normal(int(.8*SR)); h=np.convolve(r,np.ones(5)/5,'same')-np.convolve(r,np.ones(31)/31,'same'); t=np.arange(len(h))/SR; h=h/np.abs(h).max()*np.exp(-t*5)*np.minimum(1,t/.004)
K['tyre']=[lay((hood,1),(h.astype(np.float32),.38))]
at={}; P=[]; n=0
for k,L in K.items():
    at[k]=[]
    for y in L: y=y/np.abs(y).max()*.94; at[k].append([n,len(y)]); P.append(y); n+=len(y)
raw=(np.concatenate(P)*32767).astype('<i2').tobytes(); z=gzip.compress(raw,9,mtime=0); m=json.dumps({'meta':{'rate':SR,'at':at},'arrays':{'pcm':{'dtype':'i16','shape':[n],'offset':0,'rawBytes':len(raw),'codec':'gz','bytes':len(z)}}},separators=(',',':')).encode(); m+=b' '*(-(8+len(m))%16); open(out,'wb').write(b'VPK1'+struct.pack('<I',len(m))+m+z); print(len(z),{k:len(v) for k,v in at.items()})
for k,L in K.items():
    for y in L[:5]: e=np.array([np.sqrt((y[i:i+160]**2).mean()) for i in range(0,len(y)-160,160)]); print(k,'loudest at',int(np.argmax(e)*5),'ms, falls 20 dB by',int((np.nonzero(e>e.max()*.1)[0][-1])*5),'ms')
