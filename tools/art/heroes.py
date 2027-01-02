import numpy as np, math
from kit import *
SKIN=lin('#ffd2b0'); CREAM=lin('#f8e6c8'); NAVY=lin('#1f3557'); GOLD=lin('#ffc247'); WHITE=np.ones(3)
HC=np.array([.6,0,33.5])      # head centre
HAT=np.array([-.75,0,37.5])
def head_r(d):
    x,y,z=d[...,0],d[...,1],d[...,2]
    r=1/np.sqrt((x/6.55)**2+(y/6.95)**2+(z/6.35)**2)
    r=r+.55*np.exp(-((z+.42)/.34)**2)*np.exp(-((np.abs(y)-.55)/.38)**2)*sm(-.1,.5,x)   # cheeks
    r=r-.35*np.exp(-((z+.02)/.22)**2)*sm(.3,.9,x)                                       # brow/eye plane
    r=r+.10*np.exp(-((z+.86)/.16)**2)*sm(.0,.5,x)                                       # chin
    a=np.arctan2(y,x); e=np.arcsin(np.clip(z,-1,1))
    return r+.72*np.exp(-(a/.085)**2-((e+.20)/.075)**2)                                 # button nose
def face(a,e,off=0.):
    a=np.asarray(a,float);e=np.asarray(e,float); d=np.stack([np.cos(e)*np.cos(a),np.cos(e)*np.sin(a),np.sin(e)],-1)
    return HC+d*(head_r(d)+off)[...,None]
def hat_r(d,extra=0.): return 1/np.sqrt((d[...,0]/8.0)**2+(d[...,1]/8.1)**2+(d[...,2]/7.7)**2)+extra
def on_hat(a,e,off=0.):
    d=np.stack([np.cos(e)*np.cos(a),np.cos(e)*np.sin(a),np.sin(e)],-1); return HAT+d*(hat_r(d)+off)[...,None]
def wool(s,path_fn,R,amp,bone,nu=104,nv=18,seed=1,scale=.95,ch=0,paint=CREAM):
    u=np.arange(nu)/nu*TAU; w=np.arange(nv)/nv*TAU; W,U=np.meshgrid(w,u,indexing='ij')
    c,rad,zz=path_fn(U); p=c+rad*(np.cos(W)*1)[...,None]*R+zz*np.sin(W)[...,None]*R
    c1=cells(p*scale,seed); bump=(0.62-c1)
    p=p+(rad*np.cos(W)[...,None]+zz*np.sin(W)[...,None])*(bump*amp)[...,None]
    P=np.concatenate([p,p[:1]],0)
    shade=np.clip(.70+.62*np.concatenate([bump,bump[:1]],0),.55,1.06)[...,None]
    s.grid(P,paint*shade,bone,cap=(False,False),flip=True,rough=.95,fuzz=.9,ch=ch)
def limb(a,b,c,n):
    t=np.linspace(0,1,n); k=.5
    return np.array([a*(1-x)**2+2*x*(1-x)*(2*b-.5*a-.5*c)+c*x*x for x in t]),t
BONES=[('root',None,(0,0,14)),('hips','root',(0,0,14)),('chest','hips',(0,0,18.5)),('head','chest',(0,0,27.3)),('eyes','head',tuple(HC+np.array([6,0,-.3]))),('pom','head',(-1.5,0,44.8))]
def skeleton(girl):
    b=list(BONES)
    for n,y in (('L',1),('R',-1)):
        b+=[('arm'+n,'chest',(.1,y*4.5,24.1)),('fore'+n,'arm'+n,(.2,y*7.3,20.3)),('hand'+n,'fore'+n,(.6,y*9.5,16.4)),
            ('leg'+n,'hips',(0,y*2.6,14.2)),('shin'+n,'leg'+n,(.25,y*2.75,8.8)),('foot'+n,'shin'+n,(0,y*2.8,3.6))]
        if girl: b+=[('braid%s%d'%(n,i+1),'head' if i==0 else 'braid%s%d'%(n,i),tuple(BR(y)[int(i*12)])) for i in range(3)]
    for i in range(5): b.append(('scarf%d'%(i+1),'chest' if i==0 else 'scarf%d'%i,(-4.6-i*3.7,-1.2,26.0-i*.35)))
    for i in range(3): b.append(('tail%d'%(i+1),'chest' if i==0 else 'tail%d'%i,(-4.4-i*3.5,1.6,25.2-i*.9)))
    return b
def BR(y): return curve([(-1.6,y*6.3,30.2),(-1.2,y*7.7,27.6),(.2,y*8.5,24.2),(.9,y*8.9,20.6),(.9,y*9.6,17.4)],40)

def eyes(s,girl):
    for y in (1,-1):
        A=y*.375; E=-.085
        def disc(rx,rz,cx,cz,off,col,dome=.10,n=8,m=30,**kw):
            r=np.linspace(0,1,n)[:,None]; u=np.arange(m)/m*TAU
            a=A+(cx+np.cos(u)*rx*r)/6.5; e=E+(cz+np.sin(u)*rz*r)/6.4
            P=face(a,e,off+dome*(1-r**2)); c=col(r*np.ones(m),np.sin(u)*r) if callable(col) else col
            s.grid(P,c,'eyes',cap=(False,False),flip=False,rough=.12,**kw)
        disc(1.46,1.66,0,0,.04,lambda r,z:lin('#fffaf4')*(1-.34*sm(.0,1,z))[...,None],.16)
        ir=lin('#5f4a1e') if girl else lin('#3a2115'); ir2=lin('#c9a24a') if girl else lin('#a8693a')
        cx=-y*.12
        disc(1.27,1.55,cx,.0,.20,lambda r,z:np.where((r>.90)[...,None],lin('#22130e'),ir*(1-sm(.5,-.9,z)[...,None])+ir2*sm(.5,-.9,z)[...,None]),.08,n=10)
        disc(.78,.98,cx,.10,.285,lin('#120a0c'),.03,n=4)
        disc(.46,.52,cx+.42,.66,.36,WHITE,.05,n=4,m=16,glow=.3); disc(.22,.24,cx-.44,-.66,.35,WHITE,.03,n=3,m=12,glow=.3)
        # lash line
        t=np.linspace(0,1,15); a0=np.linspace(2.95,.20,15) if y>0 else np.linspace(.19,2.94,15)
        out=t if y<0 else 1-t
        u=np.linspace(math.pi*.97,math.pi*.03,15)
        side=np.cos(u)*y   # +1 outer corner when y>0 is +y
        P=face(A+np.cos(u)*1.52/6.5,E+np.sin(u)*1.72/6.4,.17)
        outer=sm(-.9,1,np.cos(u)*y)
        s.tube(P,(.10+.20*np.sin(u))*(.75+.5*outer)*(1.15 if girl else .85),lin('#2a1713'),'eyes',nu=8,up=nrm(P-HC),rough=.4)
        if girl:
            for k,(an,ln) in enumerate(((.62,.9),(.30,1.05),(-.02,.85))):
                a=A+y*np.cos(an)*np.linspace(1.5,1.5+ln,6)/6.5; e=E+np.sin(an)*np.linspace(1.8,1.8+ln*.9,6)/6.4+np.linspace(0,.03,6)
                P=face(a,e,.16); s.tube(P,np.linspace(.17,.03,6),lin('#2a1713'),'eyes',nu=6,up=nrm(P-HC),rough=.4)
        t=np.linspace(-1,1,12); P=face(A+(t*1.35+y*.12)/6.5,E+(2.72-.42*t*t+(.10 if girl else .0)*1)/6.4,.10)
        s.tube(P,(.20 if girl else .27)*(1-.55*t*t)+.03,lin('#4a2a1c') if girl else lin('#231c22'),'head',nu=8,up=nrm(P-HC),flat=.6,rough=.8)
    t=np.linspace(-1,1,17); P=face(t*.155,-.475+.075*t*t,.05); s.tube(P,.105*(1-.35*np.abs(t)**3),lin('#7c332c'),'head',nu=8,up=nrm(P-HC),rough=.5)

def lock(s,pts,w,col,bone='head',flat=.5,seed=0,n=16,**kw):
    P=curve(pts,n); t=np.linspace(0,1,n); up=nrm(P-HC)
    r=w*np.clip(np.sin(np.clip(t*.86+.14,0,1)*math.pi)**.62,0,1)*(1-.25*t)+.03
    gro=lambda T,U:.07*w*np.cos(U*5+seed)
    c=col*(.82+.28*np.sin(np.linspace(0,1,12)*TAU*2.5+seed)[None,:,None]**2)*(1.0-.12*t[:,None,None])
    s.tube(P,r,c,bone,nu=12,flat=flat,up=up,shape=gro,rough=.42,**kw)

def hair(s,girl):
    col=lin('#5b3020') if girl else lin('#2a2530')
    # back shell hugging the skull below the hat
    a=np.linspace(1.05,TAU-1.05,44); e=np.linspace(.35,-.72 if girl else -.60,16); E,A=np.meshgrid(e,a,indexing='ij')
    edge=.07*np.abs(np.sin(A*8.5))*sm(.0,-.6,E); E2=E+edge*(1 if girl else 1.6)
    taper=sm(1.05,1.5,A)*sm(TAU-1.05,TAU-1.5,A)
    d=.15+.75*taper*(1-.8*sm(-.35,-.72,E))+.10*np.cos(A*26)
    P=face(A,E2,d); s.grid(P,col*(.86+.2*np.cos(A*26)[...,None]),'head',wrap_u=False,rough=.42)
    if girl:
        for y in (1,-1):   # curtain fringe swept from a centre parting
            for k,(a0,a1,e1,w) in enumerate(((.05,.30,.20,.95),(.16,.60,.06,1.15),(.34,.86,-.10,1.15),(.58,1.05,-.30,1.05),(.85,1.17,-.52,.9))):
                t=np.linspace(0,1,5); aa=y*(a0+(a1-a0)*t**1.5); ee=.62+(e1-.62)*t
                lock(s,face(aa,ee,.30+.35*np.sin(t*math.pi)),w,col,seed=k+y)
            P=BR(y); T=nrm(np.gradient(P,axis=0)); W=None; N=9
            for k in range(N):
                f=.02+.80*k/(N-1); i=f*39; c=P[int(i)]; tt=T[int(i)]; side=nrm(np.cross(tt,[1,0,0.15])); q=(1 if k%2 else -1)
                sz=1.42*(1-.36*f); bi=1+min(2,int(f*3)); fr=f*3-int(f*3)
                ax=nrm(tt*1.0-side*q*.62); w3=np.cross(ax,side); M=np.stack([nrm(np.cross(w3,ax)),nrm(w3),ax])
                bw={'braid%s%d'%('L' if y>0 else 'R',bi):1.}
                s.ball(c+side*q*sz*.42,(sz*.88,sz*.86,sz*1.42),lambda d:col*(.84+.22*np.cos(np.arctan2(d[...,1],d[...,0])*6)[...,None]),bw,nu=14,nv=10,frame=M,rough=.42)
            b='braid%s3'%('L' if y>0 else 'R'); e=P[33]; tt=T[35]
            s.ball(e,(1.0,1.0,.55),WHITE,b,nu=16,nv=8,ch=2,rough=.7)
            for k in range(7):
                an=k/7*TAU; o=np.array([math.cos(an),math.sin(an),0])*.5
                lockp=np.array([e+o*.6,e+tt*1.3+o*1.9,e+tt*2.6+o*2.0,e+tt*3.9+o*.9]); Pp=curve(lockp,10); s.tube(Pp,np.array([.3,.45,.55,.58,.55,.5,.42,.3,.17,.03]),col*(.9+.12*(k%2)),b,nu=8,rough=.42)
    else:
        for k,(a0,a1,e1,w) in enumerate(((-.02,-.42,.17,1.1),(.10,-.08,.10,1.05),(.25,.22,.12,1.15),(.42,.50,.09,1.15),(.62,.78,-.02,1.0),(-.28,-.66,.09,1.1),(-.52,-.90,-.06,1.0),(.86,1.06,-.22,.85),(-.86,-1.08,-.24,.85))):
            t=np.linspace(0,1,5); lock(s,face(a0+(a1-a0)*t**1.3,.62+(e1-.62)*t,.32+.45*np.sin(t*math.pi)),w,col,seed=k)
        for k in range(11):   # choppy nape
            a=1.35+k*(TAU-2.7)/10; t=np.linspace(0,1,5); lock(s,face(a+.12*math.sin(k*2.3)*t,-.20-.50*t,.55+.35*t**2),.92,col,seed=k,n=12)

def hat(s,girl):
    nu,nv=132,34; u=np.arange(nu)/nu*TAU; e=np.linspace(-.18,math.pi/2-.03,nv); E,U=np.meshgrid(e,u,indexing='ij')
    fade=np.cos(np.clip(E,0,2))**.5
    N=22; rib=np.abs(np.cos(U*N/2)); stitch=.5+.5*np.sin(E*64+4*np.abs(((U*N/TAU)%1)-.5))
    P=on_hat(U,E,(.50*rib**.7-.15)*fade+.12*stitch*rib*fade+.15*noise3(np.stack([U*2,E*3,E*0],-1),3))
    sh=(.66+.34*rib**.8)*(.90+.14*stitch)
    s.grid(P,WHITE*sh[...,None],'head',cap=(False,True),ch=1,rough=.92,fuzz=.45)
    def brim(U):
        a=U; el=-.17+.20*np.cos(a); d=np.stack([np.cos(el)*np.cos(a),np.cos(el)*np.sin(a),np.sin(el)],-1)
        c=HAT+np.array([.0,0,-.35])+d*(hat_r(d)-.15)[...,None]; rad=np.stack([np.cos(a),np.sin(a),0*a],-1); return c,rad,np.broadcast_to([0,0,1.],c.shape)*1.25
    wool(s,brim,1.42,.50,'head',seed=4,nu=170,nv=26,scale=1.35)
    pc=np.array([-1.7,0,46.2])
    def puff(d,p): return p*(1+.16*(.6-cells(d*2.6+9,8))+.05*noise3(d*9,2))[...,None]
    s.ball(pc,3.15,lambda d:GOLD*np.clip(.74+.5*(.62-cells(d*2.6+9,8)),.55,1.05)[...,None],'pom',nu=40,nv=28,shape=puff,rough=.95,fuzz=.8)

def goggles(s):
    n=64; u=np.arange(n)/n*TAU; c,sn=np.cos(u),np.sin(u)
    px=np.sign(c)*np.abs(c)**.62*4.75; pz=np.sign(sn)*np.abs(sn)**.72*2.05
    pz=pz+.95*np.exp(-(px/1.25)**2)*(sn<0); pz=pz+.018*px*px*(sn>0)*-1
    base_e=.50
    def put(k,off): return on_hat(px*k/8.3,base_e+pz*k/8.0,off)
    r=np.linspace(0,1,9)[:,None]
    P=np.stack([on_hat(px*q*.90/8.3,base_e+pz*q*.86/8.0,1.05+.75*(1-q**2)) for q in r[:,0]])
    z=pz[None]*r/2.05; x=px[None]*r/4.75; t=np.clip(.5+.42*z+.25*x,0,1)[...,None]
    col=lin('#0e6f86')*(1-t)+lin('#5ff0df')*t; streak=np.exp(-((x-.45*z+.28)/.10)**2)+.6*np.exp(-((x-.45*z+.02)/.05)**2); col=col*(1-.55*streak[...,None])+WHITE*.55*streak[...,None]
    s.grid(P,col,'head',cap=(False,False),flip=False,rough=.06,glow=.1)
    def ringtube(k,off,R,colr,fl=1.,**kw):
        C=put(k,off); N=nrm(C-HAT); T=nrm(np.roll(C,-1,0)-np.roll(C,1,0)); S=np.cross(T,N); w=np.arange(10)/10*TAU
        G=C[None]+ (S[None]*np.cos(w)[:,None,None]+N[None]*np.sin(w)[:,None,None]*fl)*R; G=np.concatenate([G,G[:1]],0); s.grid(G,colr,'head',cap=(False,False),flip=True,**kw)
    ringtube(1.0,.95,.52,lin('#fff6ea'),1.25,rough=.25); ringtube(1.05,.30,.62,lin('#2a3348'),1.2,rough=.7)
    a=np.linspace(.55,TAU-.55,60); w=np.linspace(-1,1,7); W,A=np.meshgrid(w,a,indexing='ij')
    el=.46-.05*np.cos(A)*0+ W*1.02/8.0; off=.78+.16*(1-W**4); col=np.where((np.abs(W)<.38)[...,None],1.,.0)
    P=on_hat(A,el,off); s.grid(P,lin('#2a3348')*(1-col*.0)+0*col,'head',wrap_u=False,rough=.7)
    sel=np.linspace(-.34,.34,3); W,A=np.meshgrid(sel,a,indexing='ij'); s.grid(on_hat(A,.46+W*1.02/8,1.0),WHITE,'head',wrap_u=False,ch=2,rough=.6)

def body(s,girl):
    # torso: quilted puffs
    nu,nv=84,50; u=np.arange(nu)/nu*TAU; t=np.linspace(0,1,nv); T,U=np.meshgrid(t,u,indexing='ij')
    z=14.3+T*12.4; rx=np.interp(t,[0,.12,.45,.75,.9,1],[5.5,5.75,5.35,4.75,3.9,2.9])[:,None]; ry=np.interp(t,[0,.12,.45,.75,.9,1],[6.0,6.25,5.75,5.35,4.5,3.1])[:,None]
    q=(T*4.25)%1; puff=np.abs(np.sin(q*math.pi))**.55; wr=.16*noise3(np.stack([np.cos(U)*5,np.sin(U)*5,T*9],-1),5)
    zip_=np.exp(-((((U+math.pi)%TAU)-math.pi)/.045)**2)
    k=1+(.115*puff-.05+wr*.35*(1-puff)*.5)-.06*zip_
    P=np.stack([np.cos(U)*rx*k+.15,np.sin(U)*ry*k,z],-1); sh=(.70+.30*puff)*(1-.18*zip_)
    h=sm(15.5,20,z); s.grid(P,WHITE*sh[...,None],{'hips':(1-h).ravel(),'chest':h.ravel()},ch=1,rough=.34,fuzz=.12)
    zz=np.linspace(15,25.6,26); tt=(zz-14.3)/12.4; X=np.interp(tt,t,rx[:,0])*(1+.115*np.abs(np.sin((tt*4.25)%1*math.pi))**.55-.05-.03)+.22
    Z=np.column_stack([X,0*zz,zz]); hh=np.repeat(sm(15.5,20,zz),8); s.tube(Z,.15,lin('#f2d27a'),{'hips':1-hh,'chest':hh},nu=8,up=(1,0,0),rough=.25,metal=.6); 
    s.ball((X[-3]+.35,0,24.0),(.22,.34,.62),lin('#f2d27a'),'chest',nu=10,nv=8,rough=.25,metal=.6)
    for y in (1,-1):
        P=[(5.0*math.cos(a)+.62,y*5.75*math.sin(a)+y*.25,zc) for a,zc in zip(np.linspace(.62,.86,8),np.linspace(19.0,16.6,8))]; s.tube(P,.17,WHITE*.45,{'hips':1.},nu=7,up=(1,0,0),ch=1,rough=.5)
    wool(s,lambda U:(np.stack([np.cos(U)*5.55+.1,np.sin(U)*6.1,0*U+14.1],-1),np.stack([np.cos(U),np.sin(U),0*U],-1),np.broadcast_to([0,0,1.],U.shape+(3,))),1.05,.45,'hips',seed=11,nu=92,nv=14,scale=1.15)
    if girl:
        nv=12; t=np.linspace(0,1,nv); u=np.arange(120)/120*TAU; T,U=np.meshgrid(t,u,indexing='ij'); pl=np.cos(U*15)
        R=5.2+2.7*T**.85+.42*pl*T; P=np.stack([np.cos(U)*R*.94,np.sin(U)*R,14.4-3.7*T+.10*pl*T],-1)
        P2=np.concatenate([P,P[::-1]*np.array([.955,.955,1])+np.array([0,0,.05])],0); sh=np.concatenate([.74+.24*(pl*.5+.5),0*T+.35],0)
        s.grid(P2,WHITE*sh[...,None],'hips',cap=(False,False),flip=True,ch=1,rough=.55,fuzz=.2)
        u2=np.arange(121)/120*TAU
        pl=np.cos(u2*15); R=7.95+.42*pl; L=np.column_stack([np.cos(u2)*R*.94,np.sin(u2)*R,10.95+.10*pl]); s.tube(L,.17,WHITE,'hips',nu=6,ch=2,rough=.6,caps=False)
    # scarf: two soft wraps
    for z0,R,r,ph in ((24.9,4.45,1.65,0.),(26.3,4.0,1.35,1.4)):
        nu,nv=88,20; u=np.arange(nu)/nu*TAU; w=np.arange(nv+1)/nv*TAU; W,U=np.meshgrid(w,u,indexing='ij')
        fold=1+.13*np.sin(W*3+U*2+ph)+.07*np.sin(U*5+ph*2); knit=.055*np.cos(W*17)
        rr=r*fold+knit; cz=z0+.45*np.sin(U+ph)-.55*np.cos(U)
        P=np.stack([np.cos(U)*(R+rr*np.cos(W)),np.sin(U)*(R*1.06+rr*np.cos(W)),cz+rr*np.sin(W)*.92],-1)
        s.grid(P,WHITE*(.82+.10*np.cos(W*17)+.10*np.sin(W*3+U*2+ph))[...,None],'chest',cap=(False,False),flip=True,ch=2,rough=.95,fuzz=.5)
    s.ball((-4.9,0,26.0),(1.9,2.3,1.9),lambda d:WHITE*(.84+.14*np.cos(d[...,2:3]*14)),'chest',nu=20,nv=14,ch=2,rough=.95,fuzz=.5)
    for name,cnt,step,y0,z0,dz in (('scarf',5,3.7,-1.2,26.0,-.35),('tail',3,3.5,1.6,25.2,-.9)):
        L=cnt*step; n=cnt*9; x=np.linspace(0,L,n); hw=np.interp(x/L,[0,.15,.6,1],[1.0,1.55,1.95,2.15]); th=.46
        m=26; u=np.arange(m)/m*TAU; cy=np.sign(np.cos(u))*np.abs(np.cos(u))**.55; cz=np.sign(np.sin(u))*np.abs(np.sin(u))**.7
        X=x[:,None]*np.ones(m); Y=hw[:,None]*cy; rib=.07*np.cos(Y*5.2)
        # the ribbon hangs on edge-to-edge tilt so it reads from above and from the side
        ti=.55; Zl=(th+rib)*cz; P=np.stack([-4.5-X,y0+Y*math.cos(ti)-Zl*math.sin(ti),z0+dz*X/step+Y*math.sin(ti)+Zl*math.cos(ti)],-1)
        band=((X/L>.70)&(X/L<.77))|((X/L>.82)&(X/L<.89)); c=WHITE*(.86+.14*np.cos(Y*5.2))[...,None]; 
        idx=np.clip(X/step,0,cnt-1e-3); W={}
        for i in range(cnt): W['%s%d'%(name,i+1)]=np.clip(1-np.abs(idx-i-.5),0,1).ravel()
        W[name+'1']=np.maximum(W[name+'1'],(idx<.5).ravel()*1.); W['%s%d'%(name,cnt)]=np.maximum(W['%s%d'%(name,cnt)],(idx>cnt-.5).ravel()*1.)
        c=np.where(band[...,None],CREAM*.96,c); ch=np.where(band,0,2).ravel(); s.grid(P,c,W,ch=ch,rough=.95,fuzz=.5,flip=True)
        for k in range(7):
            yy=(k/6-.5)*2*hw[-1]*.92; b=np.array([-4.5-L+.2,y0+yy*math.cos(ti),z0+dz*cnt+yy*math.sin(ti)]); s.tube([b,b+[-.9,0,-.08],b+[-1.8,0,-.25],b+[-2.5,.0,-.5]],[.30,.27,.30,.12],WHITE*.95,'%s%d'%(name,cnt),nu=6,ch=2,rough=.95,fuzz=.4)

def limbs(s,girl):
    for n,y in (('L',1),('R',-1)):
        sh,el,wr=np.array([.1,y*4.2,24.3]),np.array([.2,y*7.3,20.3]),np.array([.6,y*9.3,16.9])
        P,t=limb(sh,el,wr,40); R=np.interp(t,[0,.08,.3,.7,1],[1.9,2.45,2.5,2.25,2.0]); q=(t*4)%1; pf=np.abs(np.sin(q*math.pi))**.55
        h=np.repeat(sm(.36,.64,t),26); c=(.72+.28*pf)[:,None,None]*np.ones((40,26,1))*WHITE
        s.tube(P,R*(.90+.17*pf),c,{'arm'+n:1-h,'fore'+n:h},nu=26,up=(1,0,0),ch=1,rough=.34,fuzz=.12)
        ax=nrm(wr-el); a=nrm(np.cross(ax,[1,0,0])); b=np.cross(ax,a)
        wool(s,lambda U:(wr+ax*.15+(a*np.cos(U)[...,None]+b*np.sin(U)[...,None])*1.75,a*np.cos(U)[...,None]+b*np.sin(U)[...,None],np.broadcast_to(ax,U.shape+(3,))),.78,.34,'fore'+n,seed=21,nu=44,nv=12,scale=1.3)
        M=np.stack([b,a,ax]); hc=wr+ax*2.4
        s.ball(hc,(1.75,1.35,2.15),lambda d:WHITE*(.9+.1*np.cos(d[...,2:3]*16)),'hand'+n,nu=24,nv=18,frame=M,ch=2,rough=.9,fuzz=.5,shape=lambda d,p:p*(1+.10*np.sin(d[...,2:3]*2)))
        fx=np.array([1,0,0]); s.ball(hc+fx*1.55-ax*.35,(.72,.72,1.2),WHITE,'hand'+n,nu=14,nv=12,frame=np.stack([a,nrm(np.cross(ax*.8+fx*.6,a)),nrm(ax*.8+fx*.6)]),ch=2,rough=.9,fuzz=.5)
        hp,kn,an=np.array([0,y*2.6,14.9]),np.array([.25,y*2.75,8.8]),np.array([-.25,y*2.8,5.2])
        P,t=limb(hp,kn,an,26); h=np.repeat(sm(.34,.70,t),20); s.tube(P,np.interp(t,[0,.5,1],[2.25,1.80,1.25]),NAVY,{'leg'+n:1-h,'shin'+n:h},nu=20,up=(1,0,0),rough=.8,fuzz=.15)
        boot(s,y,n)
def boot(s,y,n):
    b='foot'+n; Y=y*2.8; IV=lin('#fff3df')
    # upper: cross-sections from heel/shaft down to sole
    nv,nu=26,34; t=np.linspace(0,1,nv); u=np.arange(nu)/nu*TAU; T,U=np.meshgrid(t,u,indexing='ij')
    z=7.3-5.5*T; f=sm(.40,.95,T); cx=-.20+1.0*f; rx=2.0+1.55*f**1.2-.18*np.sin(T*math.pi)*(1-f); ry=2.0-.12*f-.15*np.sin(T*math.pi)*(1-f)
    toe=1-.22*f*sm(.3,1,np.cos(U))*0; c=np.cos(U); sn=np.sin(U)
    top=np.where(c>0,-(c**2)*.55*f*(1-T),0)
    P=np.stack([cx+rx*c,Y+ry*np.sign(sn)*np.abs(sn)**(1-.18*f),z+top],-1)
    sh=1-.16*np.exp(-((T-.36)/.035)**2)*(c<.3); s.grid(P,IV*sh[...,None],b,rough=.30,flip=True)
    s.tube(np.array([(-.25+1.98*math.cos(a),Y+1.98*math.sin(a),7.2) for a in np.linspace(0,TAU,29)]),.46,WHITE,b,nu=9,ch=2,rough=.9,fuzz=.5,caps=False)
    for k in range(5):
        zz=6.3-k*.80; x0=(lambda T:(-.20+1.0*sm(.40,.95,T))+2.0+1.55*sm(.40,.95,T)**1.2-.18*math.sin(T*math.pi)*(1-sm(.40,.95,T)))((7.3-zz)/5.5)+.03; w=.72; 
        for d in (1,-1): s.tube([(x0-.25,Y-w*d,zz+.16),(x0+.10,Y,zz),(x0-.20,Y+w*d,zz-.22)],.13,lin('#e9795f') if False else WHITE,b,nu=6,up=(1,0,0),ch=2,rough=.8)
    # sole and heel
    for z0,z1,k,colr in ((1.95,1.25,1.05,lin('#6a3f2c')),):
        u=np.arange(34)/34*TAU; ring=lambda q,zv:np.stack([.80+3.55*q*np.cos(u),Y+1.90*q*np.sign(np.sin(u))*np.abs(np.sin(u))**.85,0*u+zv],-1)
        s.grid(np.stack([ring(.96,z0),ring(1.04,z0-.1),ring(1.04,z1+.12),ring(.97,z1)]),colr,b,rough=.45,flip=True)
    for x,w in ((-1.6,.9),(2.6,.9)): s.ball((x,Y,.85),(w,.42,.75),lin('#8ea5bd'),b,nu=12,nv=8,rough=.2,metal=.9)
    pr=[(-3.5,.62),(-3.2,.05),(-1.5,-.22),(1.5,-.22),(3.9,-.05),(4.9,.55),(5.05,1.05),(4.55,.75),(3.6,.52),(-3.3,.55)]
    n_=len(pr); V=[(x,Y+d*.22,z) for d in (1,-1) for x,z in pr]; F=[tuple(range(n_))[::-1],tuple(range(n_,2*n_))]+[(i,(i+1)%n_,(i+1)%n_+n_,i+n_) for i in range(n_)]
    s.add(V,F,lin('#dff3ff'),b,rough=.08,metal=1.)

def headmesh(s,girl):
    nu,nv=76,54; u=np.arange(nu)/nu*TAU; e=np.linspace(-math.pi/2+.03,math.pi/2-.03,nv); E,U=np.meshgrid(e,u,indexing='ij'); A=((U+math.pi)%TAU)-math.pi
    bl=np.exp(-((np.abs(A)-.62)/.20)**2-((E+.30)/.15)**2); ns=np.exp(-(A/.10)**2-((E+.20)/.09)**2)
    c=SKIN*(1-.62*bl[...,None])+lin('#ff6f68')*.62*bl[...,None]; c=c*(1-.28*ns[...,None])+lin('#ff8a74')*.28*ns[...,None]
    s.grid(face(U,E),c,'head',rough=.48,fuzz=.25)
    for y in ((1,-1) if not girl else ()):
        p=face(y*1.55,-.10,.35); s.ball(p,(1.05,.62,1.45),lambda d:SKIN*(1-.25*np.exp(-((d[...,0:1]-.2)**2+d[...,2:3]**2)/.25)*(d[...,1:2]*y>0))+0,'head',nu=18,nv=14,rough=.5,fuzz=.25,shape=lambda d,q:q*(1-.22*np.exp(-((d[...,0:1]-.1)**2+d[...,2:3]**2)/.2)*(d[...,1:2]*y>0)))
    s.tube([(0,0,24.5),(.2,0,28.8)],2.6,SKIN,'chest',nu=18,rough=.5)
def hero(girl):
    s=Sculpt(); headmesh(s,girl); eyes(s,girl); hair(s,girl); hat(s,girl); goggles(s); body(s,girl); limbs(s,girl); return s,skeleton(girl)
