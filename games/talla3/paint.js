import {flowers,capacities,candy,weights,rocks,edges,switches,follow,visibleDirection} from './chapters.js';
import {W,H,ar,clamp,mix,dist,ease,door} from './world.js';
const PI=Math.PI,TAU=PI*2,{sin,cos,abs}=Math;
const colors=['#fff183','#ffae1b','#ff679d','#8cfdff','#fcf7ff','#86efae'];
const pads=[['#ff8383','#f02750','#b00f58'],['#fff989','#ffb50e','#ee6708'],['#74eeff','#287aff','#3921bd']];
const random=(a,b)=>a+Math.random()*(b-a);
export const stage=document.querySelector('.island'),canvas=document.querySelector('#board');
const ctx=canvas.getContext('2d',{alpha:true}),room=document.querySelector('#room'),chat=document.querySelector('#chat');
const images={};
const img=(name,x,y,w,h,flip=false)=>{
  const pic=images[name];if(!pic?.naturalWidth)return;
  if(!h)h=pic.height/pic.width*w;
  if(flip){ctx.save();ctx.translate(x,y);ctx.scale(-1,1);ctx.drawImage(pic,-w/2,-h/2,w,h);ctx.restore()}
  else ctx.drawImage(pic,x-w/2,y-h/2,w,h)
};
const path=(points,fill,stroke,sw=3)=>{
  ctx.beginPath();
  for(const [x,y] of points)ctx.lineTo(x,y);
  ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=sw;ctx.stroke()}
};
function oval(x,y,rx,ry,c,lw=0){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);
  if(!lw){ctx.fillStyle=c;ctx.fill()}else{ctx.lineWidth=lw;ctx.strokeStyle=c;ctx.stroke()}
}
function glow(x,y,r,c){
  let light=ctx.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,c);light.addColorStop(1,'transparent');
  ctx.fillStyle=light;ctx.fillRect(x-r,y-r,2*r,2*r)
}
function shadow(x,y,w,h,a=.4){
  if(w<=1||h<=1)return;
  ctx.save();ctx.translate(x,y);ctx.scale(w,h);
  const g=ctx.createRadialGradient(-.041,-.021,.17,0,0,1);
  g.addColorStop(0,'rgba(52,13,57,'+a+')');g.addColorStop(.6,'rgba(60,11,51,'+a*.53+')');g.addColorStop(1,'rgba(77,19,41,0)');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
function sparkle(x,y,r,c='#fffed1',angle=0){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(r,r);ctx.fillStyle=c;
  ctx.beginPath();ctx.moveTo(0,-1.23);ctx.quadraticCurveTo(.12,-.12,1,0);ctx.quadraticCurveTo(.12,.12,0,1.23);ctx.quadraticCurveTo(-.12,.12,-1,0);ctx.quadraticCurveTo(-.12,-.12,0,-1.23);ctx.fill();ctx.restore()
}
function text(x,y,msg,size,color,stroke='#432072',sw=5){
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 '+size+'px Cairo, Arial, sans-serif';ctx.lineJoin='round';
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=sw;ctx.strokeText(msg,x,y)}
  ctx.fillStyle=color;ctx.fillText(msg,x,y);
}
export function fit(){
  const rect=stage.parentElement.getBoundingClientRect();
  const w=Math.min(rect.width,rect.height*W/H);
  if(w>0){stage.style.width=w+'px';stage.style.height=w*H/W+'px';
    const factor=clamp(w*Math.max(1.15,window.devicePixelRatio||1)/W,.43,1);
    const rw=Math.round(W*factor),rh=Math.round(H*factor);
    if(canvas.width!==rw||canvas.height!==rh){canvas.width=rw;canvas.height=rh}}
}
export async function loadArt(){
  let files=['room','peach','blue','pillow','key','silver','duck','box','pad','alarm','donut','fan','cactus','switch','star','bulb'];
  files.push('garden','candy','cosmos','can','bud','bloom','mush','plus','minus','mint','berry','pop','ice','robot','cell','flat','rocket','planet','cup');
  for(let i=0;i<8;i++){files.push('go'+i,'out'+i);if(i<7)files.push('face'+i)}
  await Promise.all(files.map(key=>new Promise((resolve,reject)=>{
    const im=images[key]=new Image();
    im.onload=resolve;im.onerror=()=>reject(new Error(key));im.src='art/'+key+'.webp'
  })));
}
function doorPath(){
  const left=894,right=1069,mid=(left+right)/2,baseline=667;
  ctx.beginPath();ctx.moveTo(left,baseline-44);ctx.lineTo(right,baseline+44);
  for(let i=0;i<=36;i++){
    const a=i*PI/36;let x=mid+87.5*cos(a);
    ctx.lineTo(x,462+.5*(x-mid)-110*sin(a))
  }
  ctx.closePath();
}
function drawGate(g){
  let p=ease(g.doors);
  if(p>0){
    ctx.save();
    path([[893,618],[1070,707],[830,910],[460,736]],'rgba(255,244,122,'+p*.18+')');
    glow(912,670,222,'rgba(255,238,148,'+p*.6+')');
    doorPath();
    const grad=ctx.createLinearGradient(0,325,0,708);
    grad.addColorStop(0,'#fff2aa');grad.addColorStop(.59,'#fffdec');grad.addColorStop(1,'#ffcf44');
    ctx.fillStyle=grad;ctx.shadowColor='#ffc838';ctx.shadowBlur=32*p;ctx.fill();ctx.shadowBlur=0;ctx.clip();
    if(p<1){ctx.transform(1-p,-.5*p,0,1,894*p,447*p);doorPath();ctx.clip();ctx.drawImage(images[g.meta[3]],0,0,W,H)}
    ctx.restore();
    for(let i=0;i<18;i++){
      const t=(g.t*.79+i*.371)%1;
      sparkle(970+98*sin(i*3.52),670-t*306,15*sin(t*PI)*p,i%2?'#ffdf62':'#fff');
    }
  }else if(g.t-g.wrongAt<.4){
    const d=(g.t-g.wrongAt)*2.5;
    ctx.save();ctx.translate(sin(d*21)*(1-d)*16,0);doorPath();ctx.clip();ctx.drawImage(images[g.meta[3]],0,0,W,H);ctx.restore();
  }
  if(g.selected==='key'||g.selected==='fake'||g.selected==='hudkey'&&g.n!==30||g.n===4&&g.items.bubble?.hide||g.n===1&&!g.items.key.hide){
    if(!g.won){
      oval(...door,51+6*sin(g.t*4),60+6*sin(g.t*4),'#fff9b5',4);
      sparkle(1003,443,10+8*cos(g.t*3));sparkle(927,553,10+8*sin(g.t*3));
    }
  }
}
function drawPad(o,g,w,h){
  const n=o.tint||0,[a,b,c]=pads[n], index=o.id==='plate1'?1:0;
  const on=g.n===6?g.hilite===n:g.pressed[index];
  const surf=ctx.createLinearGradient(-.35*w,-.3*h,0,h*.2);surf.addColorStop(0,a);surf.addColorStop(.55,b);surf.addColorStop(1,b);
  if(on){ctx.shadowBlur=52;ctx.shadowColor=b}
  img('pad',0,0,w,h);
  ctx.shadowBlur=0;
  oval(0,-h*.112,w*.405,h*.34,c);
  oval(0,-h*(on?.105:.195),w*.399,h*.31,on?'#fffbd8':surf);
  oval(0,-h*(on?.103:.191),w*.336,h*.245,on?b:'#fff6e9',4);
  if(g.n===6){
    const col=on?c:'#fff',z=w*.118;
    ctx.translate(0,-h*(on?.1:.195));ctx.scale(1,.76);
    if(n===0)oval(0,0,z*.84,z*.84,col);
    if(n===1)path([[-z,z*.72],[0,-z],[z,z*.72]],col);
    if(n===2){ctx.fillStyle=col;ctx.fillRect(-z*.71,-z*.74,z*1.42,z*1.42)}
  }
}
function pulse(o,g){const age=g.t-(o.bop??-3);return age>.37?0:sin(age/.37*PI)}
function poseItem(o,g){
  let {x,y}=o;
  let boost=pulse(o,g);
  let slip=o.slip,t=slip?clamp((g.t-slip.start)/slip.d,0,1):1;
  if(t<1){
    x=mix(slip.x,x,ease(t));y=mix(slip.y,y,ease(t))-sin(t*PI)*(o.id==='bubble'?13:o.arc?o.arc*92:42);
  }
  if(o.id==='bubble')y+=10*sin(2.6*g.t);
  if(['key','fake'].includes(o.id))y+=7*sin(g.t*3);
  if(g.n===8)y-=boost*25;
  return {x,y,boost};
}
const labels=['duck','box','alarm','donut','cactus','fan','key','pad','pillow','fake'];
function objectShadow(g,o){
  if(o.kind||o.id==='switch'||g.n===24&&o.id==='planet'||g.n<10&&!labels.includes(o.asset))return;
  let {x,y}=poseItem(o,g),h=.42;
  if(o.id==='pillow')h=.32;
  if(o.id==='key'||o.id==='fake')h=.5;
  if(o.asset==='pad')h=.19;
  shadow(x-2,y+o.h*h,o.w*.61,o.w*(o.id==='pillow'?.249:.179),g.night?.6:.41)
}
function drawOne(g,o,held=false,forceX=0,forceY=0,outline=false){
  let {x,y,boost}=poseItem(o,g),w=o.w,h=o.h;
  if(held){x=forceX;y=forceY}
  let active=held||o.id===g.selected||outline;
  ctx.save();ctx.translate(x,y);ctx.lineJoin='round';
  if(active){ctx.shadowColor='#ffeb63';ctx.shadowBlur=20;ctx.shadowOffsetY=0;ctx.scale(1.07,1.07)}
  if(!held)ctx.scale(1+.07*boost,1-.05*boost);
  if(g.night&&!['star','switch'].includes(o.asset))ctx.globalAlpha=g.n>=10?.91:.71;
  if(o.id==='alarm'&&g.t<g.ringUntil)ctx.rotate(.23*sin(g.t*42));
  if(o.kind)paintPiece(g,o);
  else if(o.id==='can'){if(g.s.pouring)ctx.rotate(.8);img('can',0,0,w,h)}
  else if(o.asset==='pad')drawPad(o,g,w,h);
  else if(o.asset==='star'){
    glow(0,0,w*.93,'#fff760b8');ctx.rotate(.14*sin(g.t*3+o.x));
    img('star',0,0,w,h);sparkle(w*.38,-.38*h,9+8*sin(g.t*4));
  }
  else if(o.id==='switch'){
    if(!g.night)ctx.rotate(.025*sin(g.t*3));else {glow(0,0,105,'#fff595b3');ctx.scale(1,-1)}
    img('switch',0,0,w,h)
  }
  else if(o.id==='bubble'){
    const gradient=ctx.createRadialGradient(-.1*w,-.13*h,3,0,0,w/2);
    gradient.addColorStop(0,'#fffefa6e');gradient.addColorStop(.7,'#94eaff8a');gradient.addColorStop(.95,'#d2fbffe6');gradient.addColorStop(1,'#62ceff9a');
    oval(0,0,w/2,w/2,gradient);oval(0,0,w/2,w/2,'#fff7ff',5);
    img('key',0,0,w*.645);
    ctx.lineCap='round';ctx.lineWidth=11;ctx.strokeStyle='white';ctx.beginPath();ctx.arc(0,0,w*.412,3.56,4.20);ctx.stroke();
    oval(-76,2,8,9,'white');sparkle(62,-65,20);
  }
  else if(o.id==='key'||o.id==='fake'){
    if(!o.silver){glow(0,0,112,'#fff398c2')}
    ctx.shadowColor='#833b14';ctx.shadowBlur=2;ctx.shadowOffsetY=3;
    img(o.silver?'silver':'key',0,0,w,h);ctx.shadowOffsetY=0;ctx.shadowBlur=0;
    sparkle(-w*.28,-h*.24,14+10*cos(g.t*3));sparkle(w*.32,-h*.53,13+10*sin(g.t*4));
  }
  else if(o.asset==='duck'&&g.n===8){
    let left=(g.bits>>o.index)&1;
    ctx.scale(1-.7*boost,1);img('duck',0,0,w,h,!!left);
    if(!left){
      oval(0,-h*.648,20,20,'#00b784');oval(0,-h*.648,20,20,'white',3);
      ctx.strokeStyle='#fff';ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-9,-h*.648);ctx.lineTo(-1,-h*.648+7);ctx.lineTo(10,-h*.648-7);ctx.stroke();
    }
  }
  else{
    if(o.id==='fan'&&g.flying){ctx.rotate(sin(g.t*40)*.03)}
    if(o.id==='pillow'&&g.n===1&&!g.pillowMoved){const v=sin(g.t*2);ctx.rotate(.02*v)}
    img(o.asset,0,0,w,h,o.id==='fan'&&g.flying&&!g.toRight);
  }
  ctx.restore();
  if(g.n===1&&o.id==='pillow'&&!g.pillowMoved&&!held){
    sparkle(x+103,y-62,13+10*sin(3*g.t));sparkle(x+129,y-83,7+5*sin(g.t*3.5));sparkle(x-104,y+43,11+8*cos(3*g.t))
  }
}
function character(g){
  const h=g.hero;
  let x=h.x,y=h.y,t=(g.t-g.hopAt)/.49;
  if(g.asleep)y+=18;
  let size=g.heroScale,walking=h.moving,leaving=g.arrival!==0;
  let fade=leaving?clamp((g.t-g.arrival)/.35,0,1):0;
  let hop=!walking&&t>=0&&t<1&&!g.asleep?sin(t*PI)*31:0;
  const breathe=sin(g.t*(g.asleep?2.13:3.04));
  const idle=walking?0:breathe*(g.asleep?.026:.014);
  let hh=313*size*(1+idle),ww=239*size*(1-idle*.73),face=g.t<g.actionUntil?g.pose:0;
  if(!face&&g.t%4.7>3.65)face=6;
  if(!g.asleep&&g.t%3.96>3.81)face=1;
  let src=g.asleep?'face4':'face'+face;
  if(walking){
    src=(walking.out?'out':'go')+Math.floor(g.t*14)%8;
    hop+=abs(sin(g.t*11))*7;
  }
  let tilt=walking?.024*sin(g.t*10):.018*sin(2.41*g.t);
  ctx.save();ctx.globalAlpha=1-fade;
  if(!leaving)shadow(x,y-(g.asleep?19:1),104*size,31*size,.5-hop*.004);
  ctx.translate(x+fade*23,y-hop-fade*72);ctx.scale(1-.32*fade,1-.32*fade);ctx.rotate(tilt);
  if(g.night){ctx.globalAlpha*=.83}
  img(src,0,-hh*.417,ww,hh,walking&&h.direction<0);
  if(g.ear>g.t)img('key',-95,-146,137);
  ctx.restore();
  if(g.asleep&&!g.chat){
    for(let i=0;i<3;i++){
      const p=(g.t*.48+i/3)%1;
      ctx.save();ctx.globalAlpha=sin(p*PI);ctx.translate(x+53+p*76,y-182-p*133);ctx.rotate(.3*sin(g.t*1.8+i));
      text(0,0,'Z',41+p*20,'#fffaf4','#5c3881',8);ctx.restore()
    }
  }else if(!walking&&!g.chat&&!g.won&&!g.selected&&!g.touched&&g.n===1){
    let sx=x-45*size,sy=y-305*size+6*sin(g.t*2.6);
    ctx.save();ctx.translate(sx,sy);ctx.rotate(-.11);
    ctx.shadowColor='#61296660';ctx.shadowBlur=6;ctx.shadowOffsetY=5;
    oval(0,0,48,43,'#fffef8');
    path([[6,23],[29,56],[28,14]],'#fffef8');ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    text(0,-3,'؟',65,'#65379e',null);ctx.restore()
  }
  if(g.chat&&!g.arrival){
    chat.hidden=false;
    if(chat.textContent!==g.chat)chat.textContent=g.chat;
    const r=stage.clientWidth;
    const edge=Math.min(.48,(chat.offsetWidth+6)/2/Math.max(1,r));
    chat.style.left=clamp(x/W,edge,1-edge)*100+'%';
    chat.style.top=clamp((y-hh*.924-hop)/H,.249,.72)*100+'%';
  }else chat.hidden=true
}
function sequenceLights(g){
  const idx=g.demoStart===undefined?g.order.length:g.demoIndex+1;
  const demo=g.demoStart!==undefined;
  ctx.save();ctx.translate(630,80);ctx.fillStyle='#321963f3';ctx.beginPath();ctx.roundRect(-136,-39,272,78,39);ctx.fill();ctx.lineWidth=4;ctx.strokeStyle='#e9d7ff';ctx.stroke();
  for(let i=0;i<4;i++){
    oval(-83+55*i,0,16,16,i<idx?(demo?'#ffcd30':'#47e0bd'):'#7665a2');
    if(i===idx-1)sparkle(-83+55*i,0,11)
  }
  ctx.restore();
  if(!demo){let r=47+4*sin(g.t*3);oval(555,209,r,r+17,'#ffffc7',4)}
}
function hand(g){
  const f=(g.t-5.25)%5;
  if(f<0||f>1.83||g.pillowMoved||g.selected)return;
  ctx.save();ctx.translate(722-ease(clamp((f-.35)/1.18,0,1))*146,798+43*f);
  ctx.globalAlpha=clamp(Math.min(f*5,5*(1.83-f)),0,.97);
  ctx.rotate(-.39);ctx.lineWidth=5;ctx.strokeStyle='#522675';ctx.fillStyle='#fffcf5';
  ctx.beginPath();ctx.moveTo(-10,38);ctx.lineTo(-10,2);ctx.bezierCurveTo(-10,-11,10,-11,10,2);ctx.lineTo(10,32);
  ctx.quadraticCurveTo(26,21,29,36);ctx.quadraticCurveTo(44,29,46,46);ctx.quadraticCurveTo(63,40,62,61);
  ctx.lineTo(59,78);ctx.quadraticCurveTo(53,111,17,101);ctx.quadraticCurveTo(-3,96,-31,60);ctx.bezierCurveTo(-43,43,-28,38,-11,55);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
}
let bits=[];
export function resetView(g){
  bits=[];chat.hidden=true;
  room.src='art/'+g.meta[3]+'.webp';stage.parentElement.classList.toggle('night',g.night);
  stage.animate?.([{opacity:.5,transform:'scale(.945) translateY(8px)'},{opacity:1,transform:'none'}],{duration:245,easing:'ease-out'});
}
export function particles(e){
  for(let i=0;i<e.count;i++){
    const a=random(0,TAU),v=random(49,235);
    bits.push({x:e.x,y:e.y,vx:cos(a)*v,vy:sin(a)*v-105,age:0,life:random(.5,1),r:random(4,15),color:colors[i%colors.length]});
  }
}
function paintBits(dt){
  for(const b of bits){
    b.age+=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.vy+=390*dt;
    const f=clamp(b.age/b.life,0,1);sparkle(b.x,b.y,b.r*(1-f),b.color,f*2.5)
  }
  bits=bits.filter(b=>b.age<b.life)
}
function wallLights(g){
  for(let i=0;i<10;i++)for(let j=0;j<2;j++){
    const r=9+2*cos(i+g.t*3.2);
    const u=(j?-3.86:-3.94)+(i+.52)*.785;
    const px=630+70.71*(j?3.775+u:u-3.775);
    const py=737+35.355*(j?u-3.775:-3.775-u)-86.6*(4.325-.347*sin(PI*(i+.52)/10));
    if(!g.night&&i%3===0)glow(px,py,r*2,'#fff9a339');
  }
  if(!g.night)for(let i=1;i<14;i++){
    const ph=(g.t*.095+i*.719)%1;
    oval(169+423*(i*.413%1)+11*sin(5*ph+i),611-256*ph+11*sin(i),2,2,'rgba(255,251,203,'+(.48*sin(PI*ph))+')')
  }
}
export function draw(g,drag,focus,dt){
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);ctx.clearRect(0,0,W,H);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
  stage.parentElement.classList.toggle('night',g.night);
  wallLights(g);drawGate(g);
  if(g.n>=10)decor(g);
  if(g.n===6&&!g.won)sequenceLights(g);
  if(g.n===5&&g.night)glow(488,609,177,'#fce77767');
  const held=drag?.moved?drag.id:null;
  const shown=Object.values(g.items).filter(o=>!o.hide&&o.id!==held);
  const low=shown.filter(o=>['pillow','pad','switch'].includes(o.asset));
  const other=shown.filter(o=>!low.includes(o)).sort((a,b)=>a.y-b.y);
  for(const o of low){objectShadow(g,o);drawOne(g,o,false,0,0,focus===o.id)}
  for(const o of other){objectShadow(g,o);drawOne(g,o,false,0,0,focus===o.id)}
  if(g.flying){
    const dir=g.toRight?1:-1,f=g.items.fan;
    for(let i=0;i<6;i++){
      const p=(g.t*1.7+i*.173)%1;
      ctx.beginPath();ctx.moveTo(f.x+(70+p*273)*dir,f.y-82+i*17);
      ctx.lineTo(f.x+(110+p*273)*dir,f.y-82+i*17);ctx.strokeStyle='rgba(244,255,251,'+sin(p*PI)+')';ctx.lineWidth=6;ctx.lineCap='round';ctx.stroke()
    }
  }
  if(g.n>=10)overlay(g);
  character(g);
  if(g.n===1&&!g.won&&!drag&&!g.chat)hand(g);
  if(held&&g.items[held]){
    let o=g.items[held];shadow(drag.x,drag.y+o.h*.5,o.w*.56,o.w*.16,.25);
    drawOne(g,o,true,drag.x,drag.y-24);
  }
  if(g.flyKey){
    let a=g.flyKey,t=clamp((g.t-a.start)/.36,0,1);
    ctx.save();ctx.translate(mix(a.x,door[0],t),mix(a.y,door[1],t));ctx.rotate(t*PI*.81);img('key',0,0,169-80*t);ctx.restore()
  }
  if(focus&&['door','hero','clock','window'].includes(focus)){
    const [x,y]=focus==='door'?door:focus==='hero'?[g.hero.x,g.hero.y-148]:focus==='clock'?[555,209]:[353,419];
    oval(x,y,86,88,'#fff17a',6)
  }
  paintBits(dt)
}
export function hit(g,x,y,ignore=''){
  const h=g.hero;
  const overHero=Math.hypot((x-h.x)/(112*g.heroScale),(y-h.y+128*g.heroScale)/(154*g.heroScale))<=1;
  const active=Object.values(g.items).filter(o=>!o.hide&&o.id!==ignore)
    .map(o=>({o,d:o.kind&&o.kind!=='point'?Math.max(abs(x-o.x)/(o.w*.54),abs(y-o.y)/(o.h*.56)):Math.hypot((x-o.x)/Math.max(67,o.w*.58),(y-o.y)/Math.max(67,o.h*.63))}))
    .filter(a=>a.d<=1.05).sort((a,b)=>a.d-b.d);
  if(active.length)return active[0].o.id;
  if(overHero)return 'hero';
  if(x>842&&x<1154&&y>287&&y<695)return 'door';
  if(dist(x,y,555,209)<88)return 'clock';
  if(x<214&&x>48&&y>333&&y<495)return 'picture';
  if(x>183&&x<487&&y>234&&y<565)return 'window';
  if(x<275&&x>62&&y>554&&y<765)return 'plant';
  if(x>521&&x<738&&y>340&&y<557)return 'chest';
  if(x>616&&x<865&&y>179&&y<369)return 'shelf';
  if(y>525&&y<1050&&x>87&&x<1181)return 'floor';
  return ''
}

// Painted pieces sit on top of the same 3D room, so a move never needs to reload a texture.
const gold=['#fff59c','#ffbc32','#bb560d'],violet=['#ae8bfe','#7545d5','#3a1a83'],
  mint=['#c4ffce','#5fd99c','#197f72'],plum=['#5b489e','#2c2365','#1d164c'],
  pink=['#ffdbf1','#ff82ae','#c73976'],cream=['#fffef9','#eadbff','#9272c1'],ocean=['#b4f5ff','#6896ee','#4545af'];
function box(x,y,w,h,r,fill,stroke=null,lw=3){
  ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,r);
  ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}
}
function gem(x,y,w,h,palette=cream,r=28,depth=10){
  let [a,b,c]=palette;
  const grd=ctx.createLinearGradient(0,y-h*.49,0,y+h*.45);
  grd.addColorStop(0,a);grd.addColorStop(1,b);
  box(x,y+depth,w,h,r,c,'#3214589c',4);
  box(x,y,w,h,r,grd,'#fff6ffb5',4);
}
function line(x,y,a,b,c,lw){
  ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);
  ctx.strokeStyle=c;ctx.lineWidth=lw;ctx.stroke()
}
function badge(x,y,msg,w=93,palette=plum,sz=50){
  gem(x,y,w,sz*1.54,palette,sz*.76,6);
  ctx.save();ctx.direction='ltr';
  text(x,y-4,msg,sz,palette===plum?'#fff':'#4b1852',null);
  ctx.restore();
}
function fitIcon(a,x,y,w,h=w,flip=false){
  let f=Math.min(w/images[a].width,h/images[a].height);
  img(a,x,y,images[a].width*f,images[a].height*f,flip)
}
function check(x,y,r=23){
  oval(x,y,r,r,'#0cac87');oval(x,y,r,r,'white',4);
  line(x-r*.47,y,x-r*.09,y+r*.4,'#fff',r*.26);line(x-r*.09,y+r*.4,x+r*.56,y-r*.39,'#fff',r*.26);
}
function arrow(x,y,d,c='#fff'){
  ctx.save();ctx.translate(x,y);ctx.rotate(d*PI/2);
  line(-16,9,0,-9,c,11);line(16,9,0,-9,c,11);ctx.restore()
}
function dial(x,y,d,size){
  const a=d*PI/2-PI/2;
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);
  oval(0,7,98,98,'#27165e');oval(0,0,98,98,d===0?'#42eebb':'#ffbd4b');oval(0,0,97,97,'#fff4c9',5);
  oval(0,0,84,84,'#382873');
  for(let j=0;j<12;j++){
    let angle=j*PI/6,r=j%3?4:8;
    oval(68*cos(angle),68*sin(angle),r,r,j===9?'#62ffcf':'#eadbff');
  }
  line(0,0,52*cos(a),52*sin(a),'white',13);oval(0,0,14,14,'#ffc63d');ctx.restore();
}
function decor(g){
  const {s,n,t,items:I}=g;
  ctx.save();
  if(s.grid){
    const {cx,cy,z,size,rows}=s.grid;
    shadow(cx,cy+rows*z*.5,size*z*.66,56,.42);
    gem(cx,cy,size*z+26,rows*z+26,n===13||n===14?['#b3f899','#309385','#20495c']:n===20?['#eba083','#a64f50','#7e2444']:plum,42,17);
  }
  if((n===12||n===13||n===15||n===22||n===23||n===25||n===26)&&!g.won){
    oval(554,208,49+3*sin(t*3),62+3*sin(t*3),'#fffbab',5);
    if(n!==12&&(s.history.length||s.trail.length>1)){
      oval(551,205,45,55,'#482786db');
      ctx.beginPath();ctx.arc(552,208,26,-2.58,PI*.96);ctx.strokeStyle='white';ctx.lineWidth=9;ctx.stroke();
      path([[516,201],[550,195],[527,170]],'white');
    }
  }
  switch(n){
    case 11:if(!g.won)badge(973,487,'٢',100,gold,56);break;
    case 14:
      gem(292,327,252,252,plum,42,10);
      flowers.forEach((v,i)=>{
        const x=292+(i%3-1)*77,y=327+(Math.floor(i/3)-1)*77;
        box(x,y,70,70,17,v?'#ffea89':'#8099bb');
        if(v)fitIcon('bloom',x,y,66);else oval(x,y,10,10,'#4b4883')
      });break;
    case 17:
      glow(321,375,192,'#fff593ba');
      for(let i=0;i<3;i++)sparkle(302+77*sin(i*2.1),363+74*cos(i*2.1),12+8*cos(t*3+i));
      break;
    case 19:
      gem(630,304,486,177,plum,67,10);
      (s.recipe[Math.min(2,s.round)]).forEach((a,i)=>{oval(482+148*i,304,65,65,'#fce5ff');fitIcon(candy[a],482+148*i,304,109)});
      for(let i=0;i<3;i++)oval(586+44*i,430,13,13,i<s.round?'#49ffc4':'#fdf4ff');
      break;
    case 20:case 28:{
      const L=n===28,a=L?I.c6:I.c0,b=L?I.c5:I.c8;
      s.flow=follow(n,s.v);
      if(L){
        line(a.x-154,a.y,a.x-69,a.y,'#ff3f87',23);line(a.x-154,a.y,a.x-69,a.y,'#fff7c9',8);
        gem(a.x-150,a.y,85,78,pink,24,7);arrow(a.x-150,a.y,1,'#8d2562');
        glow(b.x+164,b.y,116,s.flow.done?'#fff47e':'#9b7ef9aa');
        fitIcon('star',b.x+164,b.y,114);
      }else{
        line(a.x,a.y-142,a.x,a.y-60,'#773126',42);line(a.x-8,a.y-142,a.x-8,a.y-60,'#df9551',9);
        gem(a.x,a.y-147,106,94,gold);arrow(a.x,a.y-148,2,'#953826');
        fitIcon('cup',b.x+171,b.y,128);
      }
      break;
    }
    case 21:{
      let total=s.v.reduce((t,i)=>t+weights[i],0);
      badge(627,329,'المجموع '+ar(total),333,total===14?mint:plum,52);
      break;
    }
    case 24:
      glow(378,364,185,'#b1fcffce');
      for(let i=0;i<4;i++)sparkle(378+95*sin(i*1.57+t),364+79*cos(i*1.57+t),14);
      break;
    case 26:
      gem(647,679,558,580,plum,105,17);
      for(const [k,[a,b]] of edges.entries()){
        let A=I['c'+a],B=I['c'+b],on=s.used.includes(k);
        if(!on)ctx.setLineDash([14,19]);
        line(A.x,A.y,B.x,B.y,on?'#5bfff0':'#ae9de1',on?16:8);
        if(on)line(A.x,A.y,B.x,B.y,'#fffdd4',6);
        ctx.setLineDash([]);
      }
      break;
    case 30:
      if(s.launch!=null){
        let y=poseItem(I.rocket,g).y+101;
        glow(851,y+60,155,'#ffb71cde');
        path([[809,y],[849,y+88+54*abs(sin(t*22))],[891,y]],'#ff8b27');
        path([[823,y],[849,y+72+41*abs(sin(t*22))],[879,y]],'#fffd98');
      }else if(s.step===3)glow(848,573,183,'#fff698d6');
      break;
  }
  ctx.restore();
}
function paintPiece(g,o){
  const {n,s,t}=g,{kind,i,asset,w,h}=o,v=s.v,a=v[i],sel=s.from===i;
  if(kind!=='tile'&&kind!=='point'&&kind!=='code')shadow(0,h*.46,w*.62,34,.39);
  switch(kind){
    case 'tile':{
      const wet=s.trail.includes(i),on=n===13?wet:n===14?!!a:n===18?(sel||i===s.other||s.pairs.includes(i)):false;
      let paint=n===13?(wet?gold:mint):n===14?(on?gold:mint):n===18?(on?cream:pink):n===20?['#ffe8bc','#e69567','#984150']:n===25?(i===15?gold:rocks.includes(i)?plum:ocean):plum;
      gem(0,0,w-2,h-3,paint,24,6);
      if(n===13||n===14){
        if(n===13||on)fitIcon(on?'bloom':'bud',0,0,123,124);
        else{oval(0,14,47,26,'#539f7c');oval(0,12,41,21,'#8c664e');oval(-13,6,9,6,'#cf9e6c')}
        if(n===13&&s.trail.at(-1)===i)box(0,0,w-8,h-9,21,'transparent','#fff',8);
        if(n===13&&i===4)text(0,1,'♥',83,'#f64274','#fff',10);
      }else if(n===18){
        if(on){fitIcon(candy[a],0,0,106);if(s.pairs.includes(i))check(38,36,19)}
        else{box(0,0,101,101,26,'transparent','#ffe8f9',4);text(0,-5,'؟',79,'#fffaf8','#ca427b',7)}
      }else if(n===20||n===28){
        if(n===20){
          const pts=a.map(j=>[[0,-76],[76,0],[0,76],[-76,0]][j]);
          ctx.save();
          if(o.turn!=null)ctx.rotate(-PI*.5*(1-ease(clamp((t-o.turn)/.18,0,1))));
          ctx.lineJoin='round';ctx.lineCap='butt';
          for(let [lw,c] of [[68,'#85375b'],[54,'#fff1df'],[39,'#c87763']]){
            ctx.beginPath();ctx.moveTo(...pts[0]);ctx.lineTo(0,0);ctx.lineTo(...pts[1]);
            ctx.lineWidth=lw;ctx.strokeStyle=c;ctx.stroke();
          }
          ctx.restore();
        }else if(a<2){
          let k=a?1:-1;
          ctx.save();ctx.rotate(k*PI/4);
          gem(0,0,151,38,ocean,16,6);line(-58,-4,56,-4,'white',6);
          ctx.restore();
        }else if(a===3)fitIcon('planet',0,0,102);
        else{oval(0,0,11,11,'#887bd2');oval(0,0,31,31,'#887bd2',4)}
      }else if(n===25){
        if(rocks.includes(i))fitIcon('planet',0,0,109);
        else if(i===15)fitIcon('rocket',0,0,111);
        else if(visibleDirection(v[0],i)>=0)arrow(0,0,visibleDirection(v[0],i),'#fff');
        else oval(0,0,8,8,'#6085d9');
      }
      break;
    }
    case 'jug':{
      const height=108+capacities[i]*18,y=111-height/2;
      if(sel)glow(0,5,198,'#fff7a0da');
      gem(0,y,170,height,sel?gold:cream,34,11);
      box(0,y,136,height-29,23,'#a5d4ec');
      const water=(height-31)*a/capacities[i];
      if(water>0){
        box(0,96-water/2,134,water,17,'#178de0');
        oval(0,96-water,65,10,'#6aeaf8');
      }
      for(let j=1;j<capacities[i];j++)line(-64,96-j*(height-31)/capacities[i],-47,96-j*(height-31)/capacities[i],'#fff',4);
      badge(0,62,ar(a),99,plum,49);
      badge(0,79-height,ar(capacities[i]),81,sel?gold:cream,38);break;
    }
    case 'grow':
      if(!a){oval(0,64,71,35,'#7e4d3c');oval(0,61,69,33,'#d08859',10);oval(0,48,22,15,'#ffda93')}
      else fitIcon(a===1?'bud':'bloom',0,a===1?23:-13,156,a===1?146:222);
      arrow(0,133,1,'#533081');break;
    case 'candy':fitIcon(asset,0,0,163,187);break;
    case 'weight':{
      const on=v.includes(i);gem(0,10,147,186,on?gold:cream,38,9);fitIcon(asset,0,-10,127,114);
      badge(0,83,ar(weights[i]),80,on?mint:plum,47);if(on)check(50,-59);break;
    }
    case 'leap':
      gem(0,36,113,106,a===1?gold:a===-1?pink:plum,30);
      if(a){fitIcon(a===1?'duck':'berry',0,4,108);arrow(0,72,a===1?1:3,'#552060')}
      else oval(0,36,22,22,'#c9b9ef',6);
      break;
    case 'tower':{
      if(sel)glow(0,0,186,'#fff393e8');
      gem(0,89,224,65,i===2?gold:sel?mint:violet,32);
      gem(0,-15,34,209,sel?mint:gold,16,5);
      let k=0;
      for(let j=2;j>=0;j--)if(v[j]===i){
        const y=55-58*k++-(sel&&v.indexOf(i)===j?51:0);
        img('donut',0,y,104+53*j,67+10*j);
      }
      if(i===2)sparkle(0,-139,23+5*sin(t*3));
      break;
    }
    case 'point':{
      const active=s.trail.at(-1)===i;
      if(active)glow(0,0,136,'#ffef60ed');
      if(active)oval(0,0,69+5*cos(t*5),69+5*cos(t*5),'#fff689',7);
      fitIcon('star',0,0,active?121:91);break;
    }
    case 'dial':dial(0,0,a,1);break;
    case 'code':{
      const k=switches.indexOf(i),ok=s.step>k;
      if(ok)glow(0,0,131,'#51ffd1f3');
      fitIcon(asset,0,0,166,168);
      if(g.night){ctx.globalAlpha=1;badge(0,72,ar(k+1),91,gold,50)}
      else if(ok)check(2,72,30);
      break;
    }
  }
}
function overlay(g){
  const {n,s,t,items:I}=g,v=s.v;
  ctx.save();
  switch(n){
    case 10:
      if(s.pouring)for(let j=0;j<8;j++){
        let p=(t*2+j*.13)%1;
        oval(715+62*p,621+114*p*p,11,14,'#7bebff');
      }
      if(s.wet)oval(805,773,32,8,'#67e1ffb8');break;
    case 11:
      if(!g.won)badge(576,795,ar(v[0]),99,plum,54);
      break;
    case 12:
      if(s.show){glow(I.c0.x,615,112,'#ffff89ee');fitIcon('star',I.c0.x,611+sin(t*5)*9,104)}
      break;
    case 17:
      if(!g.flying)check(906,589,28);break;
    case 20:case 28:{
      const laser=n===28;
      for(const {i,entry,out} of s.flow.run){
        const o=I['c'+i],points=[[0,-82],[82,0],[0,82],[-82,0]];
        if(out==null||!laser&&o.turn!=null&&t-o.turn<.16)break;
        for(const j of [entry,out]){
          const [x,y]=points[j],r=s.flow.done&&i===(laser?5:8)&&j===1?1.64:1;
          line(o.x,o.y,o.x+x*r,o.y+y*r,laser?'#ff3080':'#84371d',laser?23:38);
          line(o.x,o.y,o.x+x*r,o.y+y*r,laser?'#fff9bb':'#aa562d',laser?8:20);
        }
        if(laser)glow(o.x,o.y,46,'#ff7c88c4');
        else oval(o.x-4,o.y-6,7,5,'#ffc87b');
      }
      break;
    }
    case 24:
      if(s.power)check(896,626,35);
      else if(s.charged)sparkle(657,744,22+8*sin(t*5));
      break;
    case 25:{
      const A=I['c'+(s.slide?.from||0)],B=I['c'+v[0]],k=s.slide?ease(clamp((t-s.slide.start)/.29,0,1)):1;
      fitIcon('robot',mix(A.x,B.x,k),mix(A.y,B.y,k),120);break;
    }
    case 27:
      if(!g.won){
        if(s.awake>t)badge(886,534,'!',89,pink);
        else{
          for(let i=0;i<2;i++){
            let p=(t*.6+i*.5)%1;ctx.globalAlpha=sin(p*PI);
            text(824+84*p,590-107*p,'Z',54,'#fff','#3e2380',8);
          }
        }
      }
      break;
    case 30:
      if(s.step===3&&!g.stolen){
        oval(856,544,49+4*sin(t*4),53+4*sin(t*4),'#ffec82',6);
        sparkle(889,509,17+8*cos(t*3));
      }
      break;
  }
  ctx.restore()
}
