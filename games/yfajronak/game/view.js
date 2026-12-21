import {colors,art,hues,clamp,worlds} from './match.js'
const W=1440,H=810
const assets={}
export const url=n=>new URL('../art/'+n+'.webp',import.meta.url).href
export const img=n=>assets[n]||(assets[n]=Object.assign(new Image(),{src:url(n)}))
export function preload(){
  for(const n of [...art,'star','fan','cactus','storm','fish','cup','rock','balloon',...worlds.map((_,i)=>'bg'+i)])img(n)
}
const range=(a,b)=>a+Math.random()*(b-a)
function sprite(c,key,x,y,w,h=w,angle=0){
  const s=typeof key==='string'?img(key):key
  if(!s||s.complete===false||s.naturalWidth===0)return
  if(angle){c.save();c.translate(x,y);c.rotate(angle);c.drawImage(s,-w/2,-h/2,w,h);c.restore()}
  else c.drawImage(s,x-w/2,y-h/2,w,h)
}
function tint(){
  const pic=img('balloon')
  if(!pic.naturalWidth)return []
  return hues.map(h=>{
    const b=document.createElement('canvas');b.width=b.height=200
    const c=b.getContext('2d');c.drawImage(pic,0,0,200,200)
    // Precompute the palette once, including browsers without canvas filters.
    const data=c.getImageData(0,0,200,200),v=data.data
    const f=n=>1-clamp(Math.min((n+h/60)%6,4-(n+h/60)%6),0,1)
    const rgb=[f(5),f(3),f(1)]
    for(let i=0;i<v.length;i+=4){
      const lo=Math.min(v[i+1],v[i+2]),hi=v[i],k=hi-lo
      if(k>0)for(let j=0;j<3;j++)v[i+j]=lo+rgb[j]*k
    }
    c.putImageData(data,0,0)
    return b
  })
}
function pill(c,x,y,w,h,r,color,stroke,line=2){
  c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r)
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()
  c.fillStyle=color;c.fill()
  if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}
}
function text(c,label,x,y,size,color='#fff',width=450,border=0){
  c.font='700 '+size+'px Ar, Arial, sans-serif';c.textAlign='center';c.textBaseline='middle'
  c.direction='rtl';c.lineJoin='round'
  if(border){c.strokeStyle='#211050';c.lineWidth=border;c.strokeText(label,x,y,width)}
  c.fillStyle=color;c.fillText(label,x,y,width)
}
export class View{
  constructor(canvas,g){
    this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});this.g=g
    this.history=[];this.clip=null;this.nextShot=0;this.balls=[];this.parts=[];this.shake=0;this.age=0;this.labels=[];this.flash=0
    canvas.width=W;canvas.height=H
    this.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
    preload()
  }
  event(kind,p,amount){
    if(kind==='phase'){this.parts=[];this.labels=[];this.shake=0;return}
    if(kind==='pop'&&(!this.clip?.pulled||amount)){
      this.clip={pulled:!!amount,time:this.age,frames:this.history.slice(),caption:amount?amount.name+' ورّط '+p.name+'!':'راحت على '+p.name+'!'}
    }
    if(!p||!p.x)return
    const label={pop:'−10',close:'يا ساتر! +'+amount,star:'+'+amount,fan:'هوووب!',return:'رجع!',pull:'شدّ!'}[kind]
    if(label)this.labels.push({x:p.x,y:p.y-36,t:.95,label})
    if(kind==='pop'){this.shake=.23;this.flash=.12}
    if(['pop','star','pull','return'].includes(kind)){
      for(let i=0;i<(kind==='pop'?32:12);i++)this.parts.push({
        x:p.x,y:p.y,vx:range(-265,265),vy:range(-330,100),life:range(.25,.82),
        shade:kind==='star'?'#ffdb42':i%3?colors[p.av]:'#fff',size:range(4,13)})
    }
  }
  link(a,b){
    const c=this.c,x1=a.x,y1=a.y+80,x2=b.x,y2=b.y+80
    const tug=a.pull>0||b.pull>0
    const slack=tug?-8:Math.max(8,48-Math.abs(y2-y1)*.23)+Math.sin(this.age*7)*5
    c.lineCap='round'
    c.beginPath();c.moveTo(x1,y1);c.quadraticCurveTo((x1+x2)/2,(y1+y2)/2+slack,x2,y2)
    c.lineWidth=tug?13:9;c.strokeStyle='#59265b';c.stroke()
    c.lineWidth=tug?9:5.6;c.strokeStyle=tug?'#fff791':'#ffc236';c.stroke()
    c.lineWidth=2;c.strokeStyle='#fff5ab';c.setLineDash([3,7]);c.stroke();c.setLineDash([])
  }
  hero(p){
    const c=this.c,t=this.age
    const x=p.x,y=p.y,a=colors[p.av]
    const sz=this.g.line.length>6?101:115
    const lean=clamp(-p.vx/920+Math.sin(t*4+p.av)*.07,-.32,.32)
    if(p.dead>0){
      c.globalAlpha=.69
      sprite(c,art[p.av],x,y+115+Math.min(400,(3-p.dead)**2*290),sz,sz,(3-p.dead)*5)
      c.globalAlpha=1
      pill(c,x-49,y-28,98,56,24,'#241552dc',a,3);text(c,'يعود '+Math.ceil(p.dead),x,y+2,23)
      return
    }
    c.save();c.translate(x,y);c.rotate(lean)
    if(p.shield>0){
      c.beginPath();c.arc(0,0,61+3*Math.sin(t*12),0,Math.PI*2);c.fillStyle='#a4ffff55';c.fill()
      c.strokeStyle='#ebfffc';c.lineWidth=4;c.stroke()
    }
    if(!this.g.pack){
    c.beginPath();c.moveTo(0,31);c.lineTo(0,66);c.strokeStyle='#522669';c.lineWidth=4;c.stroke()
    c.strokeStyle='#ffdc7e';c.lineWidth=2;c.stroke()
    const v=(p.held?7:0)+Math.sin(t*5+p.av)*2
    sprite(c,this.balls[p.av]||'balloon',0,0,sz+v,sz+v*.7)
    }
    sprite(c,art[p.av],0,56+sz*.41,sz*.94,sz*.94,-lean*.25)
    c.restore()
    if(p.rank===1&&this.g.line.length>1)sprite(c,'cup',x+38,y-30,38)
    const nameY=y+sz*.89+64
    const w=Math.min(this.g.line.length>6?113:148,Math.max(85,p.name.length*15+32))
    pill(c,x-w/2,nameY-19,w,38,18,'#1a0a50ef',a,3)
    text(c,p.name,x,nameY+1,22,'white',w-14)
  }
  capture(){
    const g=this.g
    if(this.age<this.nextShot)return
    this.nextShot=this.age+.033
    const shot={line:g.line.map(p=>({...p})),objects:g.objects.map(({x,y,type,r,t,used})=>({x,y,type,r,t,used})),
      fx:g.fx,world:g.world,pack:g.pack?{...g.pack}:null}
    this.history.push(shot)
    if(this.history.length>43)this.history.shift()
    if(this.clip&&this.age-this.clip.time<.65)this.clip.frames.push(shot)
  }
  playback(dt,t){
    const frames=this.clip?.frames
    if(!frames?.length)return
    const main=this.g
    this.g=frames[clamp(Math.floor((8-t)/3*frames.length),0,frames.length-1)]
    this.draw(dt)
    this.g=main
  }
  draw(dt){
    const c=this.c,g=this.g
    if(!this.balls.length)this.balls=tint()
    this.age+=dt
    if(g.live)this.capture()
    this.shake-=dt;this.flash-=dt
    c.save()
    if(!this.reduce&&this.shake>0)c.translate(range(-9,9),range(-8,8))
    c.fillStyle='#69c4ff';c.fillRect(-12,-12,W+24,H+24)
    const bg=img('bg'+g.world)
    if(bg.naturalWidth)c.drawImage(bg,-78+Math.cos(this.age*.24)*56,-40,1596,884)
    if(g.fx==='gust'){
      c.strokeStyle='#ffffff99';c.lineWidth=3
      for(let j=0;j<18;j++){
        const x=90+j*83,y=(this.age*360+j*175)%900
        c.beginPath();c.moveTo(x,y);c.lineTo(x+9,y+52);c.stroke()
      }
    }
    if(g.pack){
      const b=g.pack
      for(const p of g.line){
        c.beginPath();c.moveTo(b.x,b.y+84);c.lineTo(p.x,p.y+61)
        c.lineWidth=6;c.strokeStyle='#492455';c.stroke()
        c.lineWidth=3;c.strokeStyle='#ffda73';c.stroke()
      }
      if(b.shield>0){c.shadowBlur=35;c.shadowColor='white'}
      sprite(c,'balloon',b.x,b.y,211+Math.sin(this.age*6)*5)
      c.shadowBlur=0
    }
    if(!g.pack)for(let i=1;i<g.line.length;i++){
      const a=g.line[i-1],b=g.line[i]
      if(!a.dead&&!b.dead&&g.fx!=='cut')this.link(a,b)
    }
    for(const o of g.objects){
      if(o.used)continue
      const s=o.r*2.3+Math.sin(o.t*5)*4
      if(o.type==='star'){
        c.shadowBlur=15;c.shadowColor='#ffbd15'
        sprite(c,o.type,o.x,o.y,s,s,Math.sin(o.t*4)*.3)
        c.shadowBlur=0
      }else{
        sprite(c,o.type,o.x,o.y,s,s,o.type==='rock'?-.5:Math.sin(o.t*4)*.14)
      }
    }
    for(const p of g.line)this.hero(p)
    for(const b of this.parts){
      b.life-=dt;b.x+=dt*b.vx;b.y+=dt*b.vy;b.vy+=650*dt
      c.save();c.globalAlpha=clamp(b.life*3,0,1);c.fillStyle=b.shade;c.translate(b.x,b.y);c.rotate(b.life*13)
      c.fillRect(0,0,b.size,b.size*.56);c.restore()
    }
    this.parts=this.parts.filter(b=>b.life>0)
    for(const l of this.labels){
      l.t-=dt;l.y-=dt*83;c.globalAlpha=clamp(l.t*3,0,1)
      text(c,l.label,l.x,l.y,33,'#ffe562',155,7);c.globalAlpha=1
    }
    this.labels=this.labels.filter(l=>l.t>0)
    if(this.flash>0&&!this.reduce){c.globalAlpha=this.flash;c.fillStyle='#fff';c.fillRect(0,0,W,H)}
    c.restore()
  }
}
