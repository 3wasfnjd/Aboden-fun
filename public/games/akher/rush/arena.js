import {colors} from './game.js'
export const src=k=>window.ART?.[k]||new URL('../art/'+k+'.webp',import.meta.url).href
const sprites={}
for(const k of ['p','g'])for(let i=0;i<(k==='p'?8:9);i++){
 const a=sprites[k+i]=new Image();a.src=src(k+i)
}
const ink='#251049',gold='#ffdc32'
function sprite(c,k,x,y,size,flip=false,angle=0){
 let a=sprites[k]
 if(!a.naturalWidth)return
 c.save();c.translate(x,y);c.rotate(angle)
 if(flip)c.scale(-1,1)
 c.drawImage(a,-size/2,-size/2,size,size);c.restore()
}
function plaque(c,x,y,w,h,fill,outline=ink){
 c.beginPath()
 if(c.roundRect)c.roundRect(x-w/2,y-h/2,w,h,h*.32)
 else c.rect(x-w/2,y-h/2,w,h)
 c.fillStyle=fill;c.fill();c.strokeStyle=outline;c.lineWidth=3;c.stroke()
}
function label(c,s,x,y,size,w,color=ink){
 c.font='900 '+size+'px Kufi, sans-serif';c.fillStyle=color;c.textAlign='center';c.direction='rtl';c.fillText(s,x,y+size*.32,w)
}
function shadow(c,x,y,w){
 c.fillStyle='#42186746';c.beginPath();c.ellipse(x,y,w,w*.18,0,0,Math.PI*2);c.fill()
}
const pos=new Map(),prizes=[]
export function arena(canvas,g,dt){
 let w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const ratio=Math.min(devicePixelRatio,2100/w,2)
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
 }
 const c=canvas.getContext('2d')
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height)
 const portrait=canvas.closest(".show").clientWidth<=canvas.closest(".show").clientHeight,cols=portrait?1:g.goods.length
 const W=cols*780,H=(g.goods.length/cols)*460
 const scaleY=Math.min(canvas.height/H,canvas.width/W*1.06),scaleX=Math.min(canvas.width/W,scaleY*1.07)
 c.setTransform(scaleX,0,0,scaleY,(canvas.width-scaleX*W)/2,(canvas.height-scaleY*H)/2)
 const alpha=1-Math.exp(-dt*(g.phase==='prize'&&g.t<.65?3.1:13)),t=g.t,choose=g.phase==='choose',pull=g.phase==='pull',end=g.phase==='prize'
 for(const [s,it] of g.goods.entries()){
  const ox=(s%cols)*780,oy=Math.floor(s/cols)*460
  c.save();c.translate(ox,oy)
  const team=g.players.filter((p,i)=>p.side===s||(p.side===-1&&i%g.goods.length===s))
  const lead=team.filter(p=>p.taps).sort((a,b)=>b.power-a.power||a.lastTap-b.lastTap)[0]
  const rows=Math.ceil(team.length/2)
  const size=[194,192,152,105,79][rows],cell=(rows<=1?270:370)/Math.max(rows,1)
  const group=team.map((p,i)=>{
   const dir=i%2?-1:1,color=colors[p.av]
   const hop=end&&p.win?Math.sin(Math.min(1,t/1.1)*Math.PI)*.65:0
   const jump=p.jumped&&pull?Math.max(0,Math.sin(Math.min(1,t-p.jumpAt)*Math.PI)):hop
   const crash=p.stun>t&&pull?Math.sin(Math.PI*(p.stun-t)/.38):0
   const jerk=p.taps&&pull?Math.max(0,1-(t-p.lastTap)*6):0
   const x=390-dir*(223+jerk*21+crash*62)
   const y=203+((Math.floor(i/2)+.5)-rows/2)*cell
   let m=pos.get(p.id)||{x:x+ox-170*dir,y:y+oy}
   m.x+=alpha*(x+ox-m.x);m.y+=alpha*(y+oy-m.y)
   pos.set(p.id,m)
   return {p,dir,color,x:m.x-ox,y:m.y-oy-jump*74+crash*15+Math.sin(i+t*9)*3,jump,jerk,crash}
  })
  const leader=group.find(a=>a.p===lead),runner=team.filter(p=>p!==lead).sort((a,b)=>b.power-a.power)[0]
  const drag=leader?(end?.57:Math.min(.41,.1+.05*(lead.power-(runner?.power||0)))):0
  const targetX=390+drag*((leader?.x||390)-390),targetY=204+drag*((leader?.y||204)-204)
  const bag=prizes[s]||{x:390,y:204};bag.x+=(targetX-bag.x)*alpha;bag.y+=(targetY-bag.y)*alpha;prizes[s]=bag
  for(const a of group){
   const {p,dir,color,x,y}=a
   if(p.side<0||end&&!p.win)continue
   c.lineCap='round';c.beginPath();c.moveTo(x+dir*size*.36,y+size*.08);c.lineTo(bag.x,bag.y)
   c.lineWidth=p===lead?18:11;c.strokeStyle=ink;c.stroke()
   c.lineWidth=p===lead?12:6;c.strokeStyle=p===lead?gold:color;c.stroke()
  }
  for(const a of group){
   const {p,dir,color,x,y,jump,jerk,crash}=a
   const isLead=lead===p&&p.power>0
   shadow(c,x,y+size*.49+jump*74,size*.49)
   if(choose&&p.side<0)c.globalAlpha=.56
   sprite(c,'p'+p.av,x,y,size*(p.win?1.09:1),dir<0,dir*(-.16*jerk-.78*crash+.1*jump))
   c.globalAlpha=1
   let yy=y+size*.5+13
   let tag=choose?p.name:crash?'صدمة! −٣':end&&p.win?p.name+' +'+p.prize:p.name+'  '+p.power
   plaque(c,x,yy,204,39,p.win||isLead?gold:color)
   label(c,tag,x,yy,23,187)
   if(pull){
    plaque(c,x,yy+23,182,9,ink)
    c.fillStyle=isLead?gold:color;c.fillRect(x-91,yy+19,182*Math.min(1,p.power/30),8)
   }
  }
  const scale=choose?215:end?166+Math.sin(t*2.5)*36:162
  const shimmer=c.createRadialGradient(bag.x,bag.y,2,bag.x,bag.y,scale*.82)
  shimmer.addColorStop(0,'#fffdd9');shimmer.addColorStop(1,'#fffcca00')
  c.fillStyle=shimmer;c.fillRect(bag.x-scale,bag.y-scale,2*scale,2*scale)
  sprite(c,'g'+it.id,bag.x,bag.y+Math.sin(6*t)*6,scale,false,Math.sin(6*t)*.065)
  if(end&&lead){
   for(let i=0;i<15;i++){
    const u=t/1.25,angle=i*2.4,r=65+170*(1-(1-u)**2)
    c.save();c.translate(bag.x+Math.cos(angle)*r,bag.y+Math.sin(angle)*r+u*u*80)
    c.rotate(angle+t*4);c.globalAlpha=1-u;c.fillStyle=colors[i%8]
    c.fillRect(-6,-10,12,20);c.restore()
   }
  }
  if(g.cart&&pull&&t>g.cart-1){
   const u=(t-g.cart+.42)/.84
   sprite(c,'g8',-117+1014*u,282,183)
  }
  if(end){
   const win=team.find(p=>p.win)
   plaque(c,390,371,333,62,gold)
   label(c,win?win.name+'  +'+it.value:'فاتتكم!',390,371,31,320)
  }
  c.restore()
 }
}

