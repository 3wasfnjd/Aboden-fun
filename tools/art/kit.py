"""Sculpting helpers: every form is a shaped surface grid with its own paint,
surface feel and bone weights. X = forward, Y = the character's left, Z = up."""
import numpy as np, math
TAU=2*math.pi
def lin(h):
    h=h.lstrip('#'); c=np.array([int(h[i:i+2],16)/255 for i in (0,2,4)]); return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def nrm(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def noise3(p,seed=0):
    p=np.asarray(p,float); i=np.floor(p).astype(np.int64); f=p-i; f=f*f*(3-2*f); o=0
    for dx in (0,1):
        for dy in (0,1):
            for dz in (0,1):
                h=((i[...,0]+dx)*374761393+(i[...,1]+dy)*668265263+(i[...,2]+dz)*2147483647+seed*1274126177)&0xffffffff
                h=((h^(h>>13))*1274126177)&0xffffffff; r=((h^(h>>16))&0xffff)/65535.
                o=o+r*(f[...,0] if dx else 1-f[...,0])*(f[...,1] if dy else 1-f[...,1])*(f[...,2] if dz else 1-f[...,2])
    return o
def cells(p,seed=0):
    """distance to nearest random point (curly wool, pebbles)"""
    i=np.floor(p).astype(np.int64); best=np.full(p.shape[:-1],9.)
    for dx in (-1,0,1):
        for dy in (-1,0,1):
            for dz in (-1,0,1):
                c=i+np.array([dx,dy,dz]); h=(c[...,0]*73856093^c[...,1]*19349663^c[...,2]*83492791^seed*7919)&0xffffffff
                r=[]
                for k in range(3): h=(h*1103515245+12345+k)&0x7fffffff; r.append((h>>8&0xffff)/65535.)
                best=np.minimum(best,np.linalg.norm(c+np.stack(r,-1)-p,axis=-1))
    return best
class Sculpt:
    def __init__(s): s.v=[];s.f=[];s.col=[];s.uv=[];s.uv2=[];s.w=[];s.n=0;s.bones={}
    def add(s,v,f,paint,bone,ch=0,rough=.6,fuzz=0.,metal=0.,glow=0.):
        v=np.asarray(v,float).reshape(-1,3); k=len(v)
        s.v.append(v); s.f+= [tuple(i+s.n for i in q) for q in f]
        c=np.asarray(paint,float); c=np.broadcast_to(c,(k,3)).copy(); s.col.append(c)
        ch=np.broadcast_to(ch,k); s.uv.append(np.column_stack([(ch==1)*1.,(ch==2)*1.]))       # coat / scarf tint
        feel=2. if np.max(glow)>.2 else (-float(metal) if metal>0 else fuzz)                    # 0..1 wool, below 0 metal, 2 = always bright
        s.uv2.append(np.column_stack([np.broadcast_to(rough,k),np.broadcast_to(feel,k)]))
        if isinstance(bone,str): bone={bone:np.ones(k)}
        s.w.append((s.n,k,{b:np.broadcast_to(np.asarray(w,float),k).copy() for b,w in bone.items()})); s.n+=k
    def grid(s,P,paint,bone,wrap_u=True,cap=(True,True),flip=False,**kw):
        """P: (nv,nu,3) rows from start to end"""
        nv,nu=P.shape[:2]; f=[]
        for j in range(nv-1):
            for i in range(nu if wrap_u else nu-1):
                a=j*nu+i;b=j*nu+(i+1)%nu;c=(j+1)*nu+(i+1)%nu;d=(j+1)*nu+i
                f.append((a,d,c,b) if flip else (a,b,c,d))
        v=P.reshape(-1,3); pa=np.asarray(paint,float); pa=np.broadcast_to(pa.reshape(-1,3) if pa.size>3 else pa,(len(v),3))
        if wrap_u:
            for e,on in ((0,cap[0]),(nv-1,cap[1])):
                if on:
                    r=list(range(e*nu,e*nu+nu)); f.append(tuple(r[::-1]) if (e==0)!=flip else tuple(r))
        s.add(v,f,pa,bone,**kw)
    def ball(s,c,r,paint,bone,nu=20,nv=14,shape=None,frame=None,**kw):
        u=np.arange(nu)/nu*TAU; t=np.linspace(.02,math.pi-.02,nv); T,U=np.meshgrid(t,u,indexing='ij')
        d=np.stack([np.sin(T)*np.cos(U),np.sin(T)*np.sin(U),-np.cos(T)],-1); r=np.broadcast_to(np.asarray(r,float),3)
        p=d*r
        if shape is not None: p=shape(d,p)
        if frame is not None: p=p@np.asarray(frame,float)
        s.grid(p+np.asarray(c,float),paint(d) if callable(paint) else paint,bone,**kw)
    def tube(s,path,rad,paint,bone,nu=10,flat=1.,up=(0,0,1),shape=None,caps=True,**kw):
        """Sweep along a path; rad per point, flat squashes along the 'up' side."""
        path=np.asarray(path,float); n=len(path); rad=np.broadcast_to(np.asarray(rad,float),n)
        t=nrm(np.gradient(path,axis=0)); up=np.broadcast_to(np.asarray(up,float),(n,3)); side=nrm(np.cross(up,t)); nn=np.cross(t,side)
        u=np.arange(nu)/nu*TAU; off=side[:,None]*np.cos(u)[None,:,None]+nn[:,None]*(np.sin(u)*flat)[None,:,None]
        k=rad[:,None]*np.ones(nu)
        if shape is not None: k=k+shape(np.linspace(0,1,n)[:,None]*np.ones(nu),np.broadcast_to(u,(n,nu)))
        s.grid(path[:,None]+off*k[...,None],paint,bone,cap=(caps,caps),**kw)
def curve(pts,n):
    """Catmull-Rom through points"""
    p=np.asarray(pts,float); p=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); m=len(p)-3; o=[]
    for x in np.linspace(0,m,n):
        i=min(int(x),m-1);t=x-i;a,b,c,d=p[i:i+4]
        o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return np.array(o)
