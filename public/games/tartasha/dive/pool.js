import * as T from '../three/three.module.min.js'
import {colors,green} from './game.js'

const tau=2*Math.PI,navy='#112954',orange='#ff951b',white='#fffef7'
const ball=new T.SphereGeometry(1,22,15),box=new T.BoxGeometry(),ring=new T.TorusGeometry(.235,.039,9,28)
const materials=new Map()
function mesh(parent,geo,color,x,y,z,w,h,d){
 if(!materials.has(color))materials.set(color,new T.MeshPhongMaterial({color,shininess:39,specular:0x323a44}))
 const m=new T.Mesh(geo,materials.get(color));parent.add(m)
 m.position.set(x,y,z);m.scale.set(w,h,d);m.userData.color=color
 return m
}
const oval=(root,c,...args)=>mesh(root,ball,c,...args)
function group(parent,x=0,y=0,z=0){const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
function model(parent,av){
 const color=colors[av],root=group(parent),torso=group(root),head=group(torso,0,.39,0),mask=group(head)
 oval(torso,navy,0,-.21,0,.52,.61,.445)
 oval(torso,color,0,-.37,0,.535,.395,.455)
 oval(torso,white,0,-.2,.202,.402,.45,.29)
 oval(head,navy,0,0,0,.597,.548,.546)
 oval(head,color,0,.155,-.012,.606,.447,.558)
 oval(head,white,0,-.098,.25,.533,.376,.34)
 const limbs=[]
 for(let side of [-1,1]){
  const flipper=group(torso,.419*side,-.015,0)
  oval(flipper,navy,.045*side,-.267,0,.137,.381,.19)
  const foot=group(torso,.199*side,-.639,0)
  oval(foot,orange,0,-.114,.09,.174,.106,.262)
  oval(head,white,.221*side,.005,.384,.27,.264,.211)
  oval(head,'#193052',.207*side,-.004,.563,.101,.129,.055)
  oval(head,white,.207*side-.036,.054,.618,.036,.043,.018)
  oval(head,'#ff977d',.344*side,-.188,.492,.067,.037,.02)
  const rim=mesh(mask,ring,color,side*.24,.025,.545,1,1,1)
  rim.rotation.y=side*.19
  const outer=mesh(mask,ring,navy,side*.24,.025,.522,1.1,1.1,1)
  outer.rotation.y=rim.rotation.y
  oval(mask,'#9ef5ff',side*.24-.072,.19,.59,.058,.018,.015).rotation.z=.45
  oval(mask,navy,.53*side,.02,.14,.093,.058,.272)
  limbs.push({flipper,foot,side})
 }
 oval(mask,color,0,.01,.575,.062,.027,.027)
 oval(head,'#ca5810',0,-.194,.594,.128,.063,.117)
 oval(head,'#ffb51d',0,-.145,.606,.146,.064,.129)
 const board=group(parent)
 mesh(board,box,'#0b53ae',0,-.082,0,1.87,.2,1.4)
 mesh(board,box,white,0,.041,0,1.93,.102,1.48)
 mesh(board,box,color,0,-.086,.724,1.825,.143,.065)
 for(const s of [-1,1]){
  mesh(board,box,'#0989c8',s*.57,-3,-.4,.128,5.78,.14)
  mesh(board,box,white,s*.57,-3,-.31,.045,5.78,.04)
 }
 for(let j=1;j<=7;j++)mesh(board,box,'#e1fbff',0,-j*.69,-.39,1.16,.074,.08)
 const halo=mesh(root,ring,'#73ff61',0,0,-.66,5.06,5.06,1.33)
 const spray=group(parent)
 const drops=Array.from({length:27},(_,i)=>oval(spray,['#ffffff','#a9f3ff','#4adfff'][i%3],0,0,0,.09,.14,.09))
 const ripple=mesh(spray,ring,white,0,.06,0,1,1,1);ripple.rotation.x=Math.PI/2
 return {root,torso,head,mask,limbs,board,halo,spray,drops,ripple,av}
}
function pose(m,p,base,x,scale,time,air,wave,replay){
 const {root,torso,head,limbs,mask,board,halo,spray,drops,ripple}=m
 const age=p.land?.age??-1,land=age>=0,tuck=p.omega/.92
 const drift=p.x*scale
 root.position.set(x+drift,p.y-(land?Math.min(3.3,age*7.6):0),0)
 root.visible=age<.47
 root.scale.setScalar(scale)
 root.rotation.z=-p.turn*tau
 torso.rotation.y=(replay?-.6:.52)+Math.sin(time*3+m.av)*.085
 torso.rotation.x=tuck*.25
 head.rotation.x=tuck*.27-.088
 head.rotation.z=air<0?.067*Math.sin(time*5+m.av):0
 const loose=land&&p.land.flop&&p.turn>=.25
 // Lost goggles bounce on their own ballistic arc.
 if(loose){
  const stage=root.parent
  if(mask.parent!==stage)stage.add(mask)
  mask.visible=age<1.17
  mask.scale.setScalar(scale)
  mask.position.set(x+drift+age*.93*scale,wave+.51+age*(5.52-6.2*age),.55)
  mask.rotation.set(.24,age*3.4,age*6)
 }else{
  if(mask.parent!==head)head.add(mask)
  mask.visible=true;mask.position.set(0,0,0);mask.scale.setScalar(1);mask.rotation.set(0,0,0)
 }
 for(const {flipper,foot,side} of limbs){
  flipper.rotation.z=side*(air<0?1.23+.32*Math.sin(time*6+m.av):.39+(1-tuck)*1.2)
  flipper.rotation.x=-.42*tuck
  foot.rotation.x=-1.28*tuck-.21
  foot.rotation.z=side*.26
 }
 halo.visible=!land&&air>0&&green(p)
 board.visible=!replay&&air<.55
 board.position.set(x,air<0?p.y-.84*scale:base-.84*scale,Math.min(0,-air*6))
 board.scale.set(scale*Math.min(1,Math.max(.01,1-air*2)),1,1)
 board.rotation.z=air<0?.043*Math.sin(air*11):0
 spray.visible=land&&age<1.68
 if(!spray.visible)return
 spray.position.set(x+drift,wave+.03,0)
 const factor=p.land.flop?1.86:p.land.perfect?.36:.89
 drops.forEach((d,i)=>{
  const theta=i*2.39996,vel=3.5+(i%9)*.46
  const dist=age*3.36*(.56+(i%6)*.11)*factor*scale
  const y=age*(vel*factor-age*9.3)
  d.visible=y>-.05;d.position.set(Math.cos(theta)*dist,y,Math.sin(theta)*dist+.16)
  const sz=(.062+(i%4)*.03)*scale*Math.max(.1,1-age*.6)
  d.scale.set(sz,sz*(1+Math.abs(vel*factor-18.6*age)*.22),sz)
  d.rotation.z=-Math.cos(theta)*.54
 })
 const r=1+age*5*factor
 ripple.scale.set(r,r,Math.max(.001,1.5-age))
}
function water(scene){
 const geometry=new T.PlaneGeometry(80,26,120,32)
 geometry.rotateX(-Math.PI/2);geometry.translate(0,0,9)
 const mat=new T.ShaderMaterial({uniforms:{clock:{value:0},chop:{value:1}},
 vertexShader:`varying vec3 p;uniform float clock,chop;
 void main(){p=position;
 p.y=chop*(.047*sin(p.x*2.7+clock*3.+p.z)+.035*sin(3.4*p.z+clock*2.8-p.x));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 p;uniform float clock;
 void main(){
 float w=sin(p.x*2.+p.z*5.+clock*1.4)+cos(p.x*4.-p.z*3.+clock*2.);
 float f=smoothstep(1.44,1.83,w)*.5;
 float s=smoothstep(-8.,9.,p.z);
 vec3 col=mix(vec3(.035,.88,.96),vec3(.01,.39,.86),s);
 float stripe=smoothstep(.87,1.,cos((p.x+p.y*1.4)*1.6))*s*.24;
 gl_FragColor=vec4(col+f+stripe+p.y*.82,1.);
 }`})
 const obj=new T.Mesh(geometry,mat);scene.add(obj);return obj
}
// Orthographic software fallback for browsers with WebGL disabled. It projects
// the same animated 3D rig, preserving the game angles and motion.
function software(canvas,camera,scene,sea,w,h){
 const ctx=canvas.getContext('2d'),v=new T.Vector3()
 camera.updateMatrixWorld();scene.updateMatrixWorld()
 const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const project=(m,x,y,z)=>{v.set(x,y,z).applyMatrix4(m);return [(1+v.x)*w/2,(1-v.y)*h/2,v.z]}
 ctx.clearRect(0,0,w,h)
 const objs=[]
 scene.traverseVisible(o=>{
  if(!o.isMesh||o===sea)return
  const m=new T.Matrix4().multiplyMatrices(vp,o.matrixWorld)
  const [x,y,z]=project(m,0,0,0)
  objs.push({o,m,x,y,z})
 })
 const surface=project(vp,0,sea.position.y,0)[1]
 for(const {o,m,x,y} of objs.sort((a,b)=>b.z-a.z)){
  const c=o.userData.color
  if(o.geometry===box){
   const t=project(m,.5,.5,.5),l=project(m,-.5,-.5,.5)
   ctx.fillStyle=c;ctx.fillRect(l[0],l[1],t[0]-l[0],t[1]-l[1]);continue
  }
  const axes=[[1,0,0],[0,1,0],[0,0,1]].map(a=>project(m,...a))
  let xx=0,yy=0,xy=0
  for(let [a,b] of axes){a-=x;b-=y;xx+=a*a;yy+=b*b;xy+=a*b}
  const delta=Math.hypot(xx-yy,2*xy),rx=Math.sqrt((xx+yy+delta)/2),ry=Math.sqrt(Math.max(.001,(xx+yy-delta)/2))
  const k=o.geometry===ring?.235:1
  if(rx<.02)continue
  ctx.beginPath();ctx.ellipse(x,y,rx*k,ry*k,Math.atan2(2*xy,xx-yy)/2,0,tau)
  if(o.geometry===ring){ctx.strokeStyle=c;ctx.lineWidth=Math.max(1,rx*.054);ctx.stroke()}
  else{const grad=ctx.createRadialGradient(x-.26*rx,y-.32*ry,0,x,y,rx)
   grad.addColorStop(0,c);grad.addColorStop(.62,c);grad.addColorStop(1,'#'+new T.Color(c).multiplyScalar(.52).getHexString());ctx.fillStyle=grad;ctx.fill()}
 }
 const aqua=ctx.createLinearGradient(0,surface,0,h);aqua.addColorStop(0,'#55faff');aqua.addColorStop(1,'#0383ed')
 ctx.fillStyle=aqua;ctx.fillRect(0,surface,w,h)
 ctx.strokeStyle='#d7ffff';ctx.lineWidth=2;ctx.beginPath()
 for(let x=0;x<w;x+=3)ctx.lineTo(x,surface+Math.sin(x*.04+sea.material.uniforms.clock.value*4)*2)
 ctx.stroke()
 const clock=sea.material.uniforms.clock.value
 for(let i=0;i<78;i++){
  const t=i*928.73,px=(Math.sin(t)*.5+.5)*w+Math.cos(clock*1.65+i)*8
  const py=surface+(h-surface)*((i*.619)%1)
  ctx.fillStyle='rgba(255,255,255,'+(.21+.18*Math.sin(clock*3+t))+')'
  ctx.beginPath();ctx.ellipse(px,py,3+(Math.cos(t-clock)+1)*w*.009,1+Math.abs(Math.cos(t)),0,0,tau);ctx.fill()
 }
}
export class Pool{
 constructor(){
  const canvas=this.canvas=document.createElement('canvas')
  canvas.id='pool'
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if(context){
   this.renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
   this.renderer.setClearColor(0,0)
  }
  this.camera=new T.OrthographicCamera(-10,10,9,-2,.1,90)
  this.scene=new T.Scene()
  const key=new T.DirectionalLight('#fff2d4',2.38);key.position.set(-5,9,6)
  const rim=new T.DirectionalLight('#82eaff',2.1);rim.position.set(6,4,-6)
  this.scene.add(new T.HemisphereLight('#fffaff','#99caff',1.98),key,rim)
  this.sea=water(this.scene)
  this.models=colors.map((_,i)=>model(this.scene,i))
 }
 draw(g){
  const {canvas,scene,camera,renderer,sea,models}=this
  const W=canvas.clientWidth,H=canvas.clientHeight
  if(W*H===0)return
  const d=Math.min(1.55,devicePixelRatio||1,1920/W),w=Math.round(W*d),h=Math.round(H*d)
  if(canvas.width!==w||canvas.height!==h){if(renderer)renderer.setSize(w,h,false);else{canvas.width=w;canvas.height=h}}
  const replay=g.phase==='replay',clip=g.clip,n=replay?1:g.players.length
  const height=replay?7:12.4,width=height*W/H
  const lane=width/(n===1?1:n),scale=Math.min(replay?1.4:1.22,lane*.394)
  camera.left=-width/2;camera.right=width/2;camera.top=height/2;camera.bottom=-height/2
  const focus=height*.32+(replay?Math.max(0,2.53-g.t)*1.3:0)
  camera.position.set(0,focus+4.1,28);camera.lookAt(0,focus,0);camera.updateProjectionMatrix()
  const wave=replay?0:g.wave
  sea.position.y=wave;sea.material.uniforms.clock.value=g.t;sea.material.uniforms.chop.value=g.round===4?2:1
  models.forEach(m=>{m.mask.visible=m.root.visible=m.board.visible=m.spray.visible=false})
  if(replay){
   const end=clip.trace.length-1,idx=Math.max(0,Math.round(end-(2.53-g.t)*24))
   const item=clip.trace[Math.min(idx,end)]
   const p={...item,y:item.y*scale,land:g.t<2.53?null:{...clip.mark,age:(g.t-2.53)*.63}}
   pose(models[clip.av],p,0,0,scale,g.t,1,0,true)
  }else{
   g.players.forEach((p,i)=>{
    const base=(i-(n-1)/2)*lane
    const fixed={...p,y:p.y+(scale-1)*.85}
    pose(models[p.av],fixed,g.board+(scale-1)*.85,base,scale,g.t,g.air,wave,false)
   })
  }
  if(renderer)renderer.render(scene,camera)
  else software(canvas,camera,scene,sea,w,h)
 }
}
