"""Original sound effects, synthesised (44.1 kHz mono). Energy is kept above
~150 Hz because headset speakers do not reproduce deep bass."""
import numpy as np, wave, os
R=44100; rng=np.random.default_rng(27); out=os.path.join(os.path.dirname(__file__),"../assets/audio/")
def T(d): return np.arange(int(R*d))/R
def env(t,a,d): return np.minimum(1,t/a)*np.exp(-t/d)
def bell(f,d,bright=1.0,dec=.35):
    t=T(d); s=0
    for k,g in [(1,1),(2.0,.45),(2.76,.32*bright),(4.07,.22*bright),(5.4,.13*bright)]: s=s+g*np.sin(2*np.pi*f*k*t)*np.exp(-t*k**.7/dec)
    return s*np.minimum(1,t/.002)
def noise(d): return rng.normal(size=int(R*d))
def filt(x,lo,hi):
    F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/R); m=1/(1+(f/hi)**4)*(1-1/(1+(f/max(lo,1))**4)); return np.fft.irfft(F*m,len(x))
def mix(d,*parts):
    o=np.zeros(int(R*d))
    for at,x in parts:
        i=int(at*R); n=min(len(x),len(o)-i); o[i:i+n]+=x[:n]
    return o
def sweep(f0,f1,d,c=1.): t=T(d); f=f0*(f1/f0)**((t/d)**c); return np.sin(2*np.pi*np.cumsum(f)/R)
def room(x,wet=.25,d=.9):
    n=int(R*d); ir=filt(noise(d),300,6000)*np.exp(-np.arange(n)/R*6/d); ir/=np.sqrt((ir**2).sum()); m=len(x)+n
    return np.pad(x,(0,n))+wet*np.fft.irfft(np.fft.rfft(x,m)*np.fft.rfft(ir,m),m)
def save(name,x,peak=.8):
    x=x-np.mean(x); x=np.tanh(x/np.max(np.abs(x))*1.15); x=x/np.max(np.abs(x))*peak; n=min(len(x),400); x[-n:]*=np.linspace(1,0,n)
    w=wave.open(out+name+".wav","wb"); w.setparams((1,2,R,0,"NONE","")); w.writeframes((x*32767).astype("<i2").tobytes()); w.close()
save("star",room(mix(.7,(0,bell(1318,.6)),(.055,.7*bell(1976,.6))),.2))
save("loop",room(mix(1.5,*[(i*.06,bell(f,1.1,.6,.5)) for i,f in enumerate([523,659,784,988,1318,1568])]),.4))
save("bloom",room(mix(1.1,*[(i*.045,.8*bell(f,.8,.4,.4)) for i,f in enumerate([784,1175,1568])],(0,.25*filt(noise(.5),1500,7000)*env(T(.5),.15,.12))),.35))
save("lantern",room(mix(1.1,(0,.5*filt(noise(.3),500,5000)*env(T(.3),.02,.07)),(.06,bell(587,.9,.5,.6)),(.14,.8*bell(880,.9,.5,.6))),.35))
save("gate",room(mix(.6,(0,bell(988,.5,.8,.22)),(.07,bell(1480,.5,.8,.25))),.2))
save("jump",.7*sweep(260,920,.24,.7)*env(T(.24),.01,.12)+.5*filt(noise(.24),900,6000)*env(T(.24),.02,.06))
save("land",filt(noise(.28),300,5200)*env(T(.28),.003,.05)+.8*sweep(330,160,.28)*env(T(.28),.003,.05),.6)
def crunch(d,n,dec): return mix(d,*[(rng.uniform(0,d*.5)**1.3,rng.uniform(.3,1)*filt(noise(.06),700,9000)*env(T(.06),.001,.012)) for _ in range(n)])
save("hit",mix(.6,(0,1.2*sweep(420,150,.35)*env(T(.35),.003,.12)),(0,crunch(.5,18,.1))),.85)
save("crack",crunch(.6,26,.1)+mix(.6,(0,.5*sweep(700,180,.3)*env(T(.3),.002,.05))),.7)
save("shatter",room(mix(1.2,(0,1.2*crunch(.5,30,.1)),*[(rng.uniform(0,.35),.45*bell(rng.uniform(1700,4800),.5,1,.12)) for _ in range(22)]),.3),.9)
save("smash",filt(noise(.5),250,3800)*env(T(.5),.003,.09)+crunch(.5,14,.1)*.5,.7)
t=T(.9);save("dark",room(filt(noise(.9),200,1600)*env(t,.05,.25)*.6+sweep(520,170,.9)*env(t,.02,.3)*(1+.5*np.sin(2*np.pi*23*t)),.5),.8)
save("fox",mix(.5,(0,sweep(620,1150,.11)*env(T(.11),.008,.06)),(.16,sweep(700,1320,.13)*env(T(.13),.008,.07))),.6)
save("gift",room(mix(1.5,*[(i*.075,bell(f,1.,.7,.45)) for i,f in enumerate([659,784,988,1318,1976])]),.4))
save("count",room(mix(.9,(0,1.1*bell(523,.8,.5,.35)),(0,.5*sweep(330,190,.25)*env(T(.25),.002,.09))),.3),.85)
save("tick",bell(1760,.16,.6,.05),.5)
save("ui",mix(.16,(0,bell(1046,.16,.4,.05)),(.03,.5*bell(1568,.13,.4,.05))),.5)
save("world",room(mix(1.9,*[(i*.11,.8*bell(f,1.5,.3,.8)) for i,f in enumerate([392,523,659,784])],(0,.35*filt(noise(1.4),900,7000)*env(T(1.4),.6,.3))),.5))
save("win",room(mix(2.6,*[(a,bell(f,1.5,.6,.6)) for a,f in [(0,523),(.13,659),(.26,784),(.42,1046),(.42,1318),(.78,784),(.95,1046),(.95,1318),(.95,1568)]]),.45),.9)
save("lose",room(mix(1.5,(0,bell(659,.9,.3,.4)),(.2,bell(523,.9,.3,.4)),(.42,bell(415,1.,.3,.6))),.4),.7)
for i in range(3):
    d=1.7; t=T(d); x=1.3*filt(noise(d),150,[1500,2300,1100][i])*env(t,.002,.16)+sweep(300,90,d,.35)*env(t,.002,.13)+.35*filt(noise(d),1200,7000)*env(t,.01,.05)
    x+=.25*mix(d,*[(rng.uniform(.18,1.1),filt(noise(.02),2500,12000)*env(T(.02),.0005,.004)*rng.uniform(.3,1)) for _ in range(46)]); save(f"boom{i}",room(x,.5,1.3),.92)
save("rocket",filt(noise(.62),900,5200)*env(T(.62),.25,.3)*.5+.35*sweep(700,2100,.62)*env(T(.62),.2,.3),.35)
save("place",room(mix(1.2,(0,filt(noise(.5),300,3000)*env(T(.5),.02,.1)),(.05,bell(392,1.,.3,.6)),(.18,bell(784,.9,.4,.6))),.4),.8)
