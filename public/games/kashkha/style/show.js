import {Vector3,Matrix4} from '../three/three.module.min.js'
import {closet,colors,rounds} from './closet.js'
const images={},gold='#ffd474',cream='#fff8ec',purple='#542249'
const hair=['#48222a','#311427','#2a192b','#b54b21','#37202a','#331829','#eaa86c','#3e2129']
const skin=['#ffbb94','#b65e3b','#e69563','#ffb895','#e79769','#c7724b','#ffbf9d','#ffba97']
export const src=k=>window.ART?.[k]||new URL('../art/'+k+'.webp',import.meta.url).href
export function asset(key){
 if(!images[key]){let a=images[key]=new Image();a.src=src(key)}
 return images[key]
}
for(const k of ['p','room','silk'])for(let i=0;i<({room:6,p:8,silk:9})[k];i++)asset(k+i)
const {sin,cos,PI}=Math
function paint(c,col,line,w=2){
 if(col){c.fillStyle=col;c.fill()}
 if(line){c.lineWidth=w;c.strokeStyle=line;c.stroke()}
}
function oval(c,x,y,w,h,col,line,lw,angle=0){
 c.beginPath();c.ellipse(x,y,w,h,angle,0,2*PI);paint(c,col,line,lw)
}
function path(c,points,col,line,w=2,close=true){
 c.beginPath();for(let p of points)c.lineTo(...p)
 if(close)c.closePath();paint(c,col,line,w)
}
function stroke(c,points,col,w){path(c,points,null,col,w,false)}
function glint(c,x,y,r,col=cream,n=4){
 const pts=[]
 for(let i=0;i<n*2;i++){let a=i*PI/n,d=i%2?r*.37:r;pts.push([x+sin(a)*d,y-cos(a)*d])}
 path(c,pts,col)
}
function shiny(c,col,x,w){
 let g=c.createLinearGradient(x-w,0,x+w,0)
 for(let [v,color] of [[0,'#592447'],[.17,col],[.32,cream],[.44,col],[.72,col],[1,'#692047']])g.addColorStop(v,color)
 return g
}
function gem(c,x,y,r,col){
 path(c,[[x-r,y],[x-r*.65,y-r*.56],[x+r*.65,y-r*.56],[x+r,y],[x,y+r]],col,gold,2)
 path(c,[[x-r,y],[x+r,y],[x,y+r]],'#63115355')
 glint(c,x-r*.4,y-r*.25,r*.55)
}
function bow(c,x,y,r,col){
 for(let k of [-1,1]){
  path(c,[[x,y],[x+k*r*.8,y+r*1.2],[x+k*r*.38,y+r],[x+k*r*.2,y+r*1.25]],col,gold,1)
  oval(c,x+k*r*.54,y,r*.6,r*.48,shiny(c,col,x+k*r*.54,r*.6),gold,1,-k*.44)
 }
 gem(c,x,y,r*.31,gold)
}
function headwear(c,it){
 const {style:s,color:f,variant:v}=it
 if([1,12,13,14,16].includes(s)){
  const h=[25,34,20][v]
  path(c,[[-36,4],[-42,-h],[-20,-8],[-15,-h],[0,-h-10],[15,-h],[20,-8],[42,-h],[36,4]],shiny(c,gold,0,42),'#ae6429')
  for(let i=-2;i<=2;i++)gem(c,i*15,-4-Math.abs(i),i?5:11,f)
  glint(c,0,-h-8,10)
 }else if([4,7,9,10].includes(s)){
  oval(c,0,1,57,10,f,gold)
  if(s===7)path(c,[[-33,0],[17,-58],[33,0]],shiny(c,f,0,36),gold)
  else oval(c,0,-10,40,21,shiny(c,f,0,40),gold)
  oval(c,0,0,34,6,gold);bow(c,21,-4,12,f)
  if(s===10)oval(c,0,-33,10,10,cream)
 }else if([6,8,11].includes(s)){
  for(let j of [-1,1]){
   if(s===11)oval(c,j*55,27,15,22,f,gold)
   else path(c,[[j*49,4],[j*43,-36],[j*12,-5]],shiny(c,f,j*35,22),cream,4)
  }
 }else if(s===0||s===2||s===15){
  for(let i=-2;i<=2;i++){oval(c,i*16,i*i*2,12,13,f,cream);glint(c,i*16,i*i*2,9,gold,6)}
 }else bow(c,s===17?31:0,0,22+v*6,f)
}
function specs(c,it){
 const {style:s,color:f,variant:v}=it
 stroke(c,[[-46,-4],[46,-4]],f,4)
 for(let i of [-1,1]){
  let x=i*17,fill=[3,6,11,17].includes(s)?'#411949ce':'#faebfc38'
  if(s===8)path(c,[[x,14],[x-17,-3],[x-12,-12],[x,-6],[x+12,-12],[x+17,-3]],fill,f,4)
  else if(s===7)glint(c,x,0,23,f,5)
  else if(s===16||s===0||s===12)path(c,[[x-16,-11-i*4],[x+16,-11+i*4],[x+13,9],[x-13,9]],fill,f,4)
  else oval(c,x,0,15+v,11+v*2,fill,f,4,i*-.2)
  glint(c,x+i*13,-10,7)
 }
}
function bag(c,it){
 const {variant:v,style:s,color:f}=it,w=17+v*3,h=16-v*2
 oval(c,0,-10,12,17,null,gold,4)
 if(s%3===1)oval(c,0,4,w,h+4,shiny(c,f,0,w),gold)
 else path(c,[[-w+4,-h],[w-4,-h],[w,h],[-w,h]],shiny(c,f,0,w),gold)
 path(c,[[-w+3,-h],[0,4],[w-3,-h]],f,gold)
 if(s%2)gem(c,0,3,7,gold);else bow(c,0,1,9,f)
}
function necklace(c,it){
 if(it.theme===3){oval(c,0,0,33,10,it.color,gold);stroke(c,[[14,0],[19,17],[15,38]],it.color,12)}
 else{
  for(let j=-4;j<=4;j++)oval(c,j*5.6,7-j*j*.8,3.8,3.8,it.variant===1?cream:gold,'#995522',.7)
  gem(c,0,12,it.id===126?17:9+it.variant,it.color)
  if(it.id===126)glint(c,10,5,14)
 }
}
function shoe(c,it){
 if(it?.theme===3)stroke(c,[[0,-21],[0,0]],it.color,16)
 oval(c,1,2,15,8,it?.color||cream,'#8d4668',1.5)
 stroke(c,[[-11,7],[12,7]],gold,3)
 if(it)it.id===127?stroke(c,[[-10,-5],[0,0],[9,-5]],cream,3):bow(c,-3,-4,6+it.variant,cream)
}
function braid(c,it,col,t,side){
 const v=it.variant
 for(let i=0;i<9;i++){
  let x=side*(7+sin(i*2)*3+sin(t*3-i*.28)*i*1.15),y=i*(7+v*1.7)
  oval(c,x,y,14-i*.8,13-i*.46,shiny(c,col,x,50),'#30112373',1)
  if(i%3===1)glint(c,x,y,5,it.color)
 }
 bow(c,side*8,8*(7+v*1.7),10,it.color)
}
// A pleated loft around the waist. Project the turning mesh onto the stage
// with an orthographic camera, then shade each fold by its surface normal.
function dress(c,it,t,yaw,walk){
 const s=it?.style??-1,f=it?.color||'#afa0cd',v=it?.variant||0
 const width=[69,54,77,46,52,42,78,61,68,54,48,56,84,76,85,46,69,57][s]||47
 const length=[110,120,104,71,67,80,74,97,115,92,96,80,112,118,105,120,100,115][s]||69
 const m=new Matrix4().makeRotationY(yaw),N=38
 const rows=[[-40,32],[-28,34],[0,23],[length*.36,28+(width-30)*.4],[length*.8,width*.89],[length,width]]
 const rings=rows.map(([y,r],j)=>Array.from({length:N},(_,i)=>{
  const a=i/N*PI*2,z=sin(a),q=Math.max(0,y/length),pleat=1+.059*q*cos(a*(8+v)+t)
  const p=new Vector3(r*cos(a)*pleat,y+q*(3*sin(a*7+t)+walk*3*cos(a+t*6)),r*z*.84*pleat).applyMatrix4(m)
  return [p.x+q*q*(sin(t*2.6-q)*3+walk*sin(t*6-q)*6),p.y+p.z*.135,p.z]
 }))
 let panels=[]
 for(let j=1;j<rings.length;j++)for(let i=0;i<N;i++){
  let k=(i+1)%N,a=rings[j-1][i],b=rings[j-1][k],d=rings[j][i],e=rings[j][k]
  if(a[0]<b[0])continue
  let normal=(d[2]-e[2])/Math.hypot(d[0]-e[0],d[2]-e[2])
  panels.push({pts:[a,b,e,d].map(p=>p.slice(0,2)),hi:normal,j})
 }
 c.save();c.beginPath()
 for(let {pts} of panels){c.moveTo(...pts[0]);for(let p of pts.slice(1))c.lineTo(...p);c.closePath()}
 c.fillStyle=f;c.fill();c.clip()
 const tex=it&&asset('silk'+it.fabric)
 if(tex?.naturalWidth){c.globalCompositeOperation='multiply';c.drawImage(tex,-104,-50,208,208);c.globalCompositeOperation='source-over'}
 for(let {pts,hi,j} of panels){
  path(c,pts,hi<0?'rgba(255,255,242,'+(-hi*.53)+')':'rgba(65,7,60,'+(hi*.54)+')')
  if(j===5||(v===2&&j===4))stroke(c,pts.slice(2),it?gold:cream,5)
 }
 c.restore()
 for(let i=0;i<6;i++)glint(c,cos(i*2.49)*(width*.54),14+i*length*.132,2.7+1.4*sin(5*t+i))
 stroke(c,[[-23,0],[0,3],[23,0]],gold,6);bow(c,v===1?18:0,1,11,it?f:cream)
}
function at(c,x,y,render){c.save();c.translate(x,y);render();c.restore()}
export function item(canvas,card){
 const c=canvas.getContext('2d'),it=closet[card.id]
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,220,180);c.translate(110,86);c.lineJoin=c.lineCap='round'
 if(card.kind==='mystery'){
  c.scale(3,3);bag(c,{variant:1,style:0,color:'#8b47be'})
  c.fillStyle='white';c.font='bold 26px serif';c.fillText('?',-6,10);return
 }
 c.scale(...Array(2).fill([.93,3.8,3.5,1.62,2.35,2.1,1.65][it.slot]))
 ;[()=>{c.translate(0,-36);dress(c,it,1,.06,0)},()=>shoe(c,it),()=>bag(c,it),()=>{c.translate(0,15);headwear(c,it)},()=>necklace(c,it),()=>specs(c,it),()=>{c.translate(-7,-40);braid(c,it,hair[it.theme],0,1)}][it.slot]()
}
function doll(c,p,t,walk,wind){
 const i=p.av,[dressIt,shoes,purse,hat,jewel,glasses,locks]=p.look.map(id=>closet[id])
 const phase=t*6+i*.4,stride=sin(phase)*walk,bob=-Math.abs(stride)*5+sin(t*2+i)*1.7,yaw=.15*sin(t*2+i)+.34*stride
 const rig=new Matrix4().makeRotationY(yaw)
 const joint=(x,y,z)=>{const v=new Vector3(x,y,z).applyMatrix4(rig);return [v.x,v.y+v.z*.1]}
 c.lineJoin=c.lineCap='round'
 oval(c,0,330,78,10,'#4a133b47')
 for(let side of [-1,1]){
  let step=side*stride,hip=joint(side*13,210+bob,0),knee=joint(side*16,271+bob,step*23+12),ankle=joint(side*15,320+Math.min(0,step*11),step*44)
  stroke(c,[hip,knee,ankle],skin[i],15)
  at(c,...ankle,()=>shoe(c,shoes))
 }
 c.translate(0,bob)
 stroke(c,[[0,117],[0,168]],skin[i],25)
 for(let side of [-1,1]){
  const start=joint(side*28,161,0),elbow=joint(side*46,194,-stride*23*side),hand=joint(side*54,223,-stride*39*side)
  stroke(c,[start,elbow,hand],skin[i],14)
  if(dressIt?.theme===3)stroke(c,[start,elbow,hand],dressIt.color,19)
  let size=13+(dressIt?.variant||0)*2
  oval(c,...start,size,16,shiny(c,dressIt?.color||cream,start[0],size),gold,1)
  oval(c,...hand,9,11,skin[i])
 }
 at(c,0,197,()=>dress(c,dressIt,t,yaw,walk))
 if(purse)at(c,...joint(60,243,-stride*39),()=>{c.rotate(.15*sin(phase-.8)*walk);bag(c,purse)})
 if(locks)for(let side of [-1,1]){
  if(locks.style%3===0&&side===-1)continue
  at(c,side*52,locks.variant===1?48:105,()=>{
   c.rotate(side*(-.18+sin(phase)*.07)+wind*.8)
   if(locks.variant===1){oval(c,0,0,25,24,shiny(c,hair[i],0,60));bow(c,side*12,6,14,locks.color)}
   else braid(c,locks,hair[i],t,side)
  })
 }
 at(c,yaw*11,91,()=>{
  c.rotate(.04*sin(t*2+i))
  let a=asset('p'+i)
  if(a.naturalWidth)c.drawImage(a,-71,-73,142,142)
  if(glasses)at(c,3,6,()=>specs(c,glasses))
  if(locks)bow(c,46,-31,14,locks.color)
  if(hat)at(c,0,-46,()=>headwear(c,hat))
 })
 if(jewel)at(c,0,157,()=>necklace(c,jewel))
}
const arab=n=>n.toLocaleString('ar-SA')
export function models(canvas,ps,t,focus=-1,wind=0,still=false){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height
 if(!still)c.clearRect(0,0,w,h)
 const slot=w/ps.length,scale=Math.min(slot/183,h/(focus<0?403:464))
 ps.forEach((p,i)=>{
  const active=focus===i,s=scale*(focus<0?1:active?1.14:.78)
  at(c,(i+.5)*slot,h*.99-385*s,()=>{
   c.scale(s,s)
   if(active||p.flash>0){
    const glow=c.createRadialGradient(0,165,8,0,165,182)
    glow.addColorStop(0,'#fffdd7');glow.addColorStop(1,'#fff8a100')
    oval(c,0,165,150,203,glow)
   }
   doll(c,p,t,focus<0?0:active?1:.23,wind)
   if(active||p.flash>0)for(let j=0;j<9;j++)glint(c,78*sin(j*3.6),309-(j*41+t*103)%272,5+cos(t*6+j)*4,gold)
   const label=still?p.name:p.name+(p.livePoints!==undefined?' · '+arab(p.livePoints):'')+(p.off?' • غائبة':'')
   c.font='900 21px Kufi, sans-serif';c.textAlign='center';c.direction='rtl'
   c.beginPath();if(c.roundRect)c.roundRect(-83,342,166,40,20);else c.rect(-83,342,166,40);paint(c,'#481535',colors[p.av],3)
   c.fillStyle='white';c.fillText(label,0,369,145)
  })
 })
}
export async function photo(f){
 await Promise.all(Object.values(images).map(i=>i.decode().catch(()=>{})))
 const canvas=document.createElement('canvas');canvas.width=1800;canvas.height=1100
 const c=canvas.getContext('2d')
 c.drawImage(asset('room'+f.theme),0,0,1800,1100)
 c.textAlign='center';c.font='900 54px Kufi';c.fillStyle=cream;c.shadowColor=purple;c.shadowBlur=18
 c.fillText('كشخة!  ✦  '+rounds[f.theme],900,115);c.shadowBlur=0
 const stage=document.createElement('canvas');stage.width=1740;stage.height=875
 models(stage,f.players.filter(p=>!p.waiting),1,-1,0,true)
 c.drawImage(stage,30,150)
 return canvas.toDataURL('image/png')
}
