import numpy as np, math
from kit import *
"""Companions. X forward, wings spread along Y, body centre at the origin."""
def feather(s,root,tip,w,cols,bone,th=.16,curve_=.0,lift=0.,point=.5,nu=8,n=12,bars=0,barcol=None):
    root,tip=np.asarray(root,float),np.asarray(tip,float); t=np.linspace(0,1,n); d=tip-root; side=nrm(np.cross([0,0,1.],d)); L=np.linalg.norm(d)
    path=root+d*t[:,None]+side*(curve_*L*np.sin(t*math.pi/2)**2)[:,None]+np.array([0,0,1.])*(lift*np.sin(t*math.pi))[:,None]
    r=w*np.clip(t/.12,.35,1)**.6*np.clip((1-t)/point,0,1)**.55+.04
    c0,c1=cols; c=c0*(1-t[:,None])+c1*t[:,None]; c=np.repeat(c[:,None],nu,1)
    if bars: b=(np.sin(t*math.pi*2*bars)>.35)[:,None,None]*.75; c=c*(1-b)+barcol*b
    u=np.arange(nu)/nu*TAU; c=c*(1-.22*np.exp(-(np.cos(u)/.22)**2)*(np.sin(u)>0))[None,:,None]
    s.tube(path,r,c,bone,nu=nu,flat=th/max(w,.01),rough=.72,fuzz=.25)
def eye(s,c,r,out,iris,bone,brow=None):
    out=nrm(np.asarray(out,float)); a=nrm(np.cross([0,0,1.],out)); b=np.cross(out,a); M=np.stack([a,b,out])
    for k,off,col,g in ((1.16,-.02,lin('#1a1416'),0),(1.0,.16,iris,0),(.62,.43,lin('#0b0709'),0)):
        s.ball(np.asarray(c)+out*off*r,(r*k,r*k,r*.50*min(k,1)),(lambda d,col=col:col*(1-.35*sm(.0,.9,d[...,1:2]))) if k==1.0 else col,bone,nu=20,nv=12,frame=M,rough=.06)
    s.ball(np.asarray(c)+out*r*.70+a*r*.26+b*r*.34,(r*.26,r*.26,r*.14),np.ones(3),bone,nu=10,nv=6,frame=M,rough=.1,glow=.3)
def bones(hx,hz,w1,w2,tailx):
    b=[('root',None,(0,0,0)),('body','root',(0,0,0)),('head','body',(hx,0,hz)),('fan','body',(tailx,0,.2))]
    for n,y in (('L',1),('R',-1)): b+=[('wing'+n,'body',(1.,y*w1,1.2)),('tip'+n,'wing'+n,(.8,y*w2,1.4))]
    return b
def owl():
    s=Sculpt(); W=lin('#ffffff'); G=lin('#9fb6cf'); D=lin('#5d7594'); BL=lin('#dfeeff')
    def spots(p,amt): c=cells(p*.72,5); return np.clip((.30-c)*9,0,1)*amt
    def bp(d): p=d*np.array([8.6,5.9,5.9]); k=spots(p,1.)*sm(-.15,.5,d[...,2])[...,None] if False else (spots(p,1.)*sm(-.25,.35,d[...,2])); return W*(1-k[...,None]*.75)+D*k[...,None]*.75
    s.ball((-.6,0,0),(8.4,5.8,5.9),bp,'body',nu=56,nv=38,rough=.85,fuzz=.7,shape=lambda d,p:p*(1+.035*(.6-cells(d*5,3)))[...,None]*np.stack([1+0*d[...,0],1-.28*sm(.0,-1,d[...,0]),1-.30*sm(.0,-1,d[...,0])],-1))
    hc=np.array([6.6,0,4.3])
    def hp(d): k=spots(d*6+3,1.)*sm(.35,-.2,d[...,0]); return W*(1-k[...,None]*.6)+G*k[...,None]*.6
    s.ball(hc,(6.0,7.0,6.1),hp,'head',nu=52,nv=36,rough=.85,fuzz=.7,shape=lambda d,p:p*(1-.10*sm(.55,1,d[...,0]))[...,None])
    for y in (1,-1):   # heart-shaped facial disc
        o=nrm(np.array([.90,y*.40,.02])); c=hc+o*np.array([5.35,6.0,5.6]); a=nrm(np.cross([0,0,1.],o)); b=np.cross(o,a); M=np.stack([a,b,o])
        s.ball(c-o*.35,(2.95,3.3,.95),lambda d:BL*(1-.20*(.5+.5*np.cos(np.arctan2(d[...,1],d[...,0])*18))*np.hypot(d[...,0],d[...,1]))[...,None] if True else BL,'head',nu=40,nv=14,frame=M,rough=.9,fuzz=.5)
        eye(s,c+o*.42,1.62,nrm(np.array([.93,y*.30,.05])),lin('#ffb52a'),'head')
        P=curve([c+o*.75+np.array([0,-y*1.9,2.35]),c+o*1.05+np.array([0,-y*.1,2.75]),c+o*.5+np.array([0,y*2.1,2.0])],10); s.tube(P,[.1,.30,.42,.5,.52,.5,.44,.34,.2,.05],W,'head',nu=8,rough=.9,fuzz=.5)
        for k in range(3): feather(s,hc+np.array([-.6-k*.5,y*(3.1+k*.5),4.6]),hc+np.array([-2.4-k*.6,y*(4.6+k*.7),7.6-k*.9]),.75,(W,G),'head',th=.35)
    P=curve([hc+[5.3,0,.1],hc+[6.5,0,-.6],hc+[6.5,0,-2.2]],10); s.tube(P,np.linspace(.85,.05,10),lin('#3b3440'),'head',nu=12,rough=.25)
    wings(s,owl=True,A=(W,BL),B=(W,lin('#c3d6ea')),C=(W,G),span=(10.5,23.5),chord=12.5,bar=D)
    for i in range(-3,4): a=i*.17; feather(s,(-6.8,i*.55,.0-.08*abs(i)),(-15.6+.25*i*i,i*1.9,-.4),1.55,(W,BL),'fan',bars=3,barcol=D,point=.35)
    for y in (1,-1): feet(s,y,(-1.0,y*2.2,-5.2),W,lin('#4a4450'),1.)
    return s,bones(5.2,3.2,4.2,13.5,-6.5)
def wings(s,owl,A,B,C,span,chord,bar):
    for n,y in (('L',1),('R',-1)):
        # arm: a smooth sleeve of small feathers
        sh,wr,en=np.array([2.2,y*3.6,1.6]),np.array([4.6 if not owl else 3.6,y*span[0]*1.05,3.0]),np.array([.4 if not owl else 1.2,y*span[1]*.80,4.2])
        P=curve([sh,wr,en],22); t=np.linspace(0,1,22); h=np.repeat(sm(.40,.62,t),14)
        s.tube(P,np.interp(t,[0,.15,.5,1],[2.2,2.1,1.5,.5]),C[1]*.3+C[0]*.7 if owl else C[0],{'wing'+n:1-h,'tip'+n:h},nu=14,flat=.55,rough=.85,fuzz=.5)
        N=17
        for layer,(ln,col,zoff,wd,cnt) in enumerate(((1.0,A,-.15,1.55,N),(.66,B,.35,1.45,15),(.38,C,.80,1.3,13))):
            for i in range(cnt):
                f=i/(cnt-1); p=curve([sh,wr,en],60)[int(f*59)]
                outer=sm(.42,1,f); ang=(math.pi*.5+.10)*1.0
                back=np.array([-1,0,0])*(1-outer)+nrm(np.array([-.55+.60*outer*(1 if not owl else .55),y*1.0,0]))*outer
                L=chord*ln*((.66+.16*math.sin(f*3)) if f<.42 else np.interp(f,[.42,.75,.92,1],[.78,1.12,1.18,1.02] if not owl else [.80,1.0,.98,.80]))
                tip=p+nrm(back)*L+np.array([0,0,-.5]); b='tip'+n if f>.52 else 'wing'+n
                feather(s,p+np.array([0,0,zoff]),tip+np.array([0,0,zoff]),wd*(1 if f<.5 else .92),col,b,curve_=y*(.05 if not owl else -.03),point=.45 if owl else .62,bars=(3 if owl else 5) if layer==0 else (2 if layer==1 and not owl else 0),barcol=bar,n=12,nu=6)
def feet(s,y,c,fl,tal,k):
    c=np.asarray(c,float); s.ball(c,(1.5*k,1.1*k,1.5*k),fl,'body',nu=14,nv=10,rough=.9,fuzz=.5)
    for a in (-.5,0,.5,math.pi): d=np.array([math.cos(a),math.sin(a),0]); P=curve([c+[0,0,-1.0*k],c+d*1.1*k+[0,0,-1.5*k],c+d*1.9*k+[0,0,-2.3*k]],7); s.tube(P,np.array([.36,.36,.34,.3,.24,.16,.03])*k,tal,'body',nu=7,rough=.35)
def falcon():
    s=Sculpt(); BK=lin('#59402f'); BK2=lin('#8a6444'); CR=lin('#ffeccd'); DK=lin('#2b1d19'); Y=lin('#ffc02e'); BUFF=lin('#d9a566')
    def bp(d):
        top=sm(-.05,.42,d[...,2])[...,None]; p=d*np.array([10,5,5]); streak=np.clip((.33-cells(p*np.array([.55,1.05,1.05]),9))*9,0,1)[...,None]*sm(.95,.2,d[...,0])[...,None]
        c_=cells(p*.85,4); sc=np.clip((c_-.52)*7,0,1)[...,None]; return (CR*(1-streak*.8)+BK*streak*.8)*(1-top)+((BK*.45+BK2*.55)*(1-sc)+BUFF*.75*sc)*top
    s.ball((-.8,0,0),(9.6,4.9,4.9),bp,'body',nu=60,nv=40,rough=.75,fuzz=.45,shape=lambda d,p:p*np.stack([1+0*d[...,0],1-.36*sm(.1,-1,d[...,0]),1-.34*sm(.1,-1,d[...,0])],-1)*(1+.02*(.6-cells(d*6,3)))[...,None])
    hc=np.array([8.2,0,3.3])
    def hp(d):
        a=np.abs(d[...,1]); x,z=d[...,0],d[...,2]
        cap=sm(.16,.34,z+.10*x); mous=np.exp(-((x-.50)/.15)**2)*sm(.25,.45,a)*sm(.32,-.05,z)*sm(-.75,-.45,z); back=sm(-.25,-.55,x)*sm(-.5,-.1,z); k=np.clip(cap+mous+back,0,1)[...,None]
        sl=np.clip((.30-cells(d*5,7))*8,0,1)[...,None]*cap[...,None]; return CR*(1-k)+(BK*(1-sl*.5)+BUFF*sl*.5)*k*np.where((mous>.4)[...,None],.55,1)
    s.ball(hc,(5.1,5.3,4.9),hp,'head',nu=60,nv=44,rough=.75,fuzz=.45,shape=lambda d,p:p*(1+.10*sm(.5,1,d[...,0])*sm(.4,-.1,np.abs(d[...,2])))[...,None])
    for y in (1,-1):
        o=nrm(np.array([.74,y*.66,.20])); c=hc+o*np.array([5.0,5.2,4.9]); s.ball(c-o*.55,(1.42,1.42,1.60),Y,'head',nu=22,nv=14,rough=.4); eye(s,c-o*.0,1.22,nrm(np.array([.80,y*.58,.14])),lin('#8a4a17'),'head')
        P=curve([c+o*.75+np.array([1.15,-y*1.0,.70]),c+o*.80+np.array([.1,0,1.22]),c+o*.15+np.array([-1.7,y*.5,1.15])],9); s.tube(P,[.10,.22,.28,.32,.32,.30,.24,.16,.04],BK*.8,'head',nu=8,rough=.7)
    s.ball(hc+[4.9,0,-.25],(1.25,1.25,1.05),Y,'head',nu=18,nv=12,rough=.3)
    P=curve([hc+[5.3,0,.05],hc+[6.8,0,-.25],hc+[7.35,0,-1.25],hc+[6.95,0,-2.35]],14); s.tube(P,np.interp(np.linspace(0,1,14),[0,.35,.7,1],[.98,.86,.52,.04]),np.linspace(0,1,14)[:,None,None]*np.ones((14,14,1))*lin('#1c1820')+np.linspace(1,0,14)[:,None,None]*np.ones((14,14,1))*lin('#7d8a9c'),'head',nu=14,rough=.18)
    s.tube([hc+[5.2,0,-1.0],hc+[6.1,0,-1.25],hc+[6.6,0,-1.5]],[.6,.45,.1],lin('#5a6474'),'head',nu=10,rough=.25)
    wings(s,owl=False,A=(BK2,DK),B=(BK2,BK),C=(BK*.9,BK2),span=(9.5,25.),chord=12.8,bar=lin('#c99a66'))
    for i in range(-3,4): feather(s,(-7.2,i*.45,-.05*abs(i)),(-19.0+.35*i*i,i*1.25,-.3),1.35,(BK2,BK),'fan',bars=5,barcol=CR*.85,point=.25)
    for y in (1,-1): feet(s,y,(-.6,y*1.9,-4.3),CR,Y,.95)
    return s,bones(6.2,2.2,3.6,12.5,-7.0)
