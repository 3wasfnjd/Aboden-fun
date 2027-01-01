'use strict';
// 2026 → 2027: القصة، الإضاءة، العد التنازلي، ولادة الرقم، الاحتفال، الموسيقى، وتأثيرات الأثر
let ny=null,LIT=1,zoom=1,camLock=null,fireworks=[],shards=[],floorNums=[],balloons=[],nyLastFw=0

// ---------------- القصة ----------------
const NY_R=[[520,8,.35],[830,10,.1],[1120,8,.6]]
function nyLayout(){
  const parts=[],st=[],r=rng(2026)
  let n=0
  for(const [R,count,off] of NY_R)for(let i=0;i<count;i++){
    const a=off+i*T/count+(r()-.5)*.25,x=C(a)*R*1.15,y=S(a)*R*.9
    const kind=[1,3,1,0,2,4,1,3][n%8]
    parts.push({x,y,size:.78+r()*.5,kind,zone:7,lit:0,target:0,key:'p'+n})
    const b=150+r()*40
    st.push({x:x-C(a)*b,y:y-S(a)*b,key:'ny'+n,part:n,seed:n*7})
    n++
  }
  return {parts,st}
}
function nyStart(replay){
  const L=nyLayout()
  ny={phase:replay?'count':'night',got:replay?26:0,parts:L.parts,cnt:age,birth:0,seen:0,lastSec:11,won2027:false,glowFill:replay?1:0}
  rocks=L.parts.slice()
  stars=replay?[]:L.st
  if(replay){for(const p of ny.parts){p.lit=p.target=1}hero.x=0;hero.y=330;theta=-PI/2;ny.cnt=age;nySecond(10)}
  else{hero.x=0;hero.y=330;theta=-PI/2+.3}
  cam.x=hero.x;cam.y=hero.y
  theme=themes[7];region=7;oldRegion=7;transition=-10
  toast(replay?'العد التنازلي… ١٠ ثواني!':'اجمع ٢٦ نجمة وأيقظ العالم ✨',4)
  music.play(replay?'count':'night')
}
function nyReward(arr){
  if(!ny||ny.phase!=='night')return
  for(const o of arr){
    if(o.part===undefined)continue
    o.ready=1e9;ny.got++
    const p=ny.parts[o.part];p.target=1
    ripples.push({x:p.x,y:p.y-20,t0:t})
    burst(p.x,p.y-30,'#ffe58a',16)
    tone(523*2**((ny.got%8)/12),523*2**((ny.got%8)/12),.5,.05,.05,'triangle')
  }
  if(ny.got>=26){ny.phase='count';ny.cnt=age;ny.lastSec=11;music.play('count');toast('آخر عشر ثواني في 2026!',3)}
  hud()
}
let ripples=[]
function nySecond(k){
  floorNums.push({k,x:hero.x+C(theta)*150,y:hero.y+S(theta)*150,t0:t})
  if(ac&&db.sfx)bell(72+(10-k),ac.currentTime,1.2,.045)
}
function nyTick(dt){
  for(const p of (ny?ny.parts:[]))p.lit=mix(p.lit,p.target,dt*2.2)
  if(!ny)return
  if(ny.phase==='night')ny.glowFill=mix(ny.glowFill,ny.got/26,dt*2)
  // حدود القرية
  if(ny.phase!=='fest'&&H(hero.x,hero.y)>1500){const a=A(-hero.y,-hero.x),da=A(S(a-theta),C(a-theta));theta+=clamp(da,-dt*3,dt*3);if(age>toastEnd)toast('القرية من هنا ↩',1.4)}
  if(ny.phase==='count'){
    const left=10-(age-ny.cnt),sec=Math.ceil(left)
    if(sec<ny.lastSec&&sec>=1){ny.lastSec=sec;nySecond(sec)}
    music.tempo=70+(10-Math.max(0,left))*3.5
    zoom=mix(zoom,.85,dt*.5)
    if(left<=0){ny.phase='birth';ny.birth=age;camLock={x:0,y:0};music.play('birth');db.nySeen=1;save();flash=.7}
  }else if(ny.phase==='birth'){
    const b=age-ny.birth
    zoom=mix(zoom,Math.min(.62,w/900),dt*2.2)
    // المتزلج يدور حول الرقم
    const a=age*.55,tx=C(a)*520,ty=S(a)*300+60;target={x:tx,y:ty,end:age+1}
    if(b>1.1&&!ny.shattered){ny.shattered=1;nyShatter();for(const p of ny.parts)p.target=1}
    if(b>1.6&&age-nyLastFw>.9&&b<9){nyLastFw=age;firework()}
    if(b>2&&!ny.t1){ny.t1=1;$('nyText').hidden=false;$('nyText').className='show'}
    if(b>9.2&&!ny.t2){ny.t2=1;$('nyText').className='';setTimeout(()=>$('nyText').hidden=true,900)}
    if(b>9.6){ny.phase='fest';camLock=null;target=null;music.play('fest');stars=[];map=new Map();nyFestVillage();populate();toast('تحدي: وصّل ٢٠٢٧ نقطة! 🎉',4);hud()}
  }else if(ny.phase==='fest'){
    zoom=mix(zoom,1,dt*1.5)
    if(!ny.won2027&&score>=2027){ny.won2027=1;for(let i=0;i<5;i++)setTimeout(firework,i*700);toast('وصلت ٢٠٢٧ نقطة! سنة سعيدة 🎆',4);fx('loop')}
    for(const o of balloons){o.y-=dt*o.v;o.x+=S(age*.7+o.s)*dt*8;if(o.y<cam.y-h)o.y+=h*2}
    if(Math.random()<dt*.08)firework(true)
  }
  if(shake)shake=Math.max(0,shake-dt*1.6)
  if(flash)flash=Math.max(0,flash-dt*1.2)
}
let shake=0,flash=0

// ---------------- الرقم المحفور ----------------
const NY_FONT='1000 330px "Arial Black", Arial, sans-serif'
function digitsLayout(){
  g.save();g.font=NY_FONT
  const ch=['2','0','2','6'],ws=ch.map(c=>g.measureText(c).width),gap=18,tot=ws.reduce((a,b)=>a+b,0)+gap*3
  let x=-tot/2;const out=ch.map((c,i)=>{const o={c,x:x+ws[i]/2,w:ws[i]};x+=ws[i]+gap;return o})
  g.restore();return out
}
let DIG=null
const digitCache={}
function digitImg(c,kind){
  const key=c+kind;if(digitCache[key])return digitCache[key]
  const K=1.6,W=300,Hh=420,cv2=document.createElement('canvas');cv2.width=W*K;cv2.height=Hh*K
  const x=cv2.getContext('2d');x.scale(K,K);x.translate(W/2,Hh/2);x.font=NY_FONT;x.textAlign='center';x.textBaseline='middle'
  if(kind==='cut'){x.fillStyle='#050b1e80';x.fillText(c,6,10);x.fillStyle='#142650';x.fillText(c,0,0);x.lineWidth=5;x.strokeStyle='#9cc4ff44';x.strokeText(c,-2,-3)}
  else{x.shadowColor='#ffcf5a';x.shadowBlur=36;x.fillStyle='#ffd870';x.fillText(c,0,0);x.shadowBlur=0;x.fillStyle='#ffe59a';x.fillText(c,0,0)}
  return digitCache[key]={cv:cv2,W,H:Hh}
}
function carving(){
  if(!DIG)DIG=digitsLayout()
  const born=ny&&(ny.phase==='birth'||ny.phase==='fest'),b=born?(ny.phase==='fest'?99:age-ny.birth):-1
  const CRACK=1.5
  DIG.forEach((D,i)=>{
    const last=i===3,seven=last&&b>CRACK,c=seven?'7':D.c
    g.save();g.translate(D.x,0);g.scale(1,.74)
    let alpha=1
    if(seven){const k=clamp((b-CRACK)/1.4),e=1-(1-k)**3;g.scale(.85+.15*e,.85+.15*e);alpha=e}
    const cut=digitImg(c,'cut'),gold=digitImg(c,'gold')
    g.globalAlpha=last&&b>CRACK-.4&&!seven?clamp((CRACK-b)/.4):alpha
    g.drawImage(cut.cv,-cut.W/2,-cut.H/2,cut.W,cut.H)
    const f=born?1:(ny?ny.glowFill:0)
    if(f>0){g.save();g.beginPath();g.rect(-cut.W/2,-cut.H/2+cut.H*(1-f)*.82+cut.H*.09,cut.W,cut.H);g.clip()
      g.globalAlpha*=born?1:.9;g.drawImage(gold.cv,-gold.W/2,-gold.H/2,gold.W,gold.H);g.restore()}
    g.globalAlpha=1
    if(last&&b>=0&&b<CRACK){
      g.strokeStyle='rgba(235,245,255,'+(.9*clamp((CRACK-b)/.3))+')';g.lineWidth=3;const r=rng(66)
      for(let k=0;k<9;k++){let x=(r()-.5)*60,y=(r()-.5)*60;g.beginPath();g.moveTo(x,y);const L=(1-(1-clamp(b/1.2))**2)*150
        for(let q=0;q<5;q++){x+=(r()-.5)*L*.6;y+=(r()-.5)*L*.6;g.lineTo(x,y)}g.stroke()}
    }
    g.restore()
  })
  for(const sh of shards){const v=t-sh.t0;if(v>3)continue;at(sh.x+sh.a*(1-Math.exp(-v*1.2)),sh.y+sh.b*(1-Math.exp(-v*1.2))+12*v*v);g.rotate(sh.r+v*sh.w);g.globalAlpha=clamp(1-v/3)**2*.9;poly(sh.k,-sh.s,0,0,-sh.s*1.6,sh.s,sh.s*.4);g.globalAlpha=1;pop()}
  shards=shards.filter(sh=>t-sh.t0<3)
}
function nyShatter(){
  const D=DIG[3]
  for(let i=0;i<30;i++){const a=rand()*T,s=60+rand()*160;shards.push({x:D.x+(rand()-.5)*160,y:(rand()-.5)*180,a:C(a)*s,b:S(a)*s,r:rand()*T,w:(rand()-.5)*1.5,s:7+rand()*12,k:rand()<.5?'#dbeeff':'#a9c8ff',t0:t})}
  if(ac&&db.sfx){bell(84,ac.currentTime,2.5,.05);bell(91,ac.currentTime+.12,2.5,.03)}
}

// ---------------- أشكال احتفالية ----------------
function garland(s){ // أنوار على الشجرة
  g.globalAlpha=LIT*.5;glow(0,-24*s,22*s,'#ffd98a55')
  for(let i=0;i<5;i++){const a=i/5,x=(a-.45)*22*s,y=-8-a*28*s+S(i*2)*3,k=['#ff7b8b','#ffd34d','#8ef2ff','#b9a0ff','#9dffb4'][i]
    g.globalAlpha=LIT*(.8+.2*S(t*1.2+i*1.7));oval(k,x,y,2.1)}
  g.globalAlpha=1
}
function gift(o){
  at(o.x,o.y+2*S(t*3+o.seed));oval('#00000030',2,12,14,4)
  const k=['#ff5a6e','#5ad1ff','#ffcf3f','#9b7bff'][o.seed%4]
  poly(k,-12,-14,12,-14,12,8,-12,8);poly('#00000022',0,-14,12,-14,12,8,0,8)
  poly('#fff6d6',-2.5,-14,2.5,-14,2.5,8,-2.5,8);poly('#fff6d6',-12,-5,12,-5,12,-1,-12,-1)
  oval('#fff6d6',-5,-17,5,3,-.5);oval('#fff6d6',5,-17,5,3,.5);glow(0,-4,24,'#fff2a855');pop()
}
function snowman(o){
  at(o.x,o.y,.9);oval('#0b163440',6,4,22,7)
  oval('#f4f8ff',0,-12,17,15);oval('#f4f8ff',0,-36,12,11);oval('#dbe6ff',4,-10,12,11)
  oval('#1b2238',-3,-38,1.6);oval('#1b2238',4,-38,1.6);poly('#ff8a3d',0,-35,9,-33,0,-32)
  line('#e24a4a',4,-9,-27,9,-27);line('#e24a4a',4,6,-27,10,-18)
  const wave=S(t*6+o.seed)*.6;line('#6b4a3a',2,10,-24,20+C(wave)*4,-34+S(wave)*6)
  poly(['#ff5a6e','#ffcf3f','#5ad1ff'][o.seed%3],-8,-46,8,-46,0,-66);oval('#fff6d6',0,-67,3)
  pop()
}
function balloon(o){
  const {x,y}=o;line('#ffffff88',1,x,y+22,x+S(t*2+o.s)*5,y+55)
  at(x,y);oval('#00000020',4,4,13,16);oval(o.k,0,0,13,16);oval('#ffffff66',-5,-6,3,5,-.4);poly(o.k,-3,15,3,15,0,19);pop()
}
function lantern(o){
  const {x,y}=o;glow(x,y,40,'#ffb45a66')
  at(x,y);poly('#ff9a3c',-9,-12,9,-12,12,8,-12,8);poly('#ffd27a',-6,-12,6,-12,8,8,-8,8);poly('#7a3b1c',-10,-14,10,-14,9,-12,-9,-12);pop()
}
function nyPopulateCell(o,r){
  if(!ny||ny.phase!=='fest')return
  o.lit=1
  const a=r()
  if(a<.16)nyGifts.push({...o,x:o.x+60,y:o.y+40,gift:1})
  else if(a<.26)nyFolk.push({...o,x:o.x-70,y:o.y+50})
  if(r()<.35)balloons.push({x:o.x+(r()-.5)*200,y:o.y+(r()-.5)*200,v:12+r()*18,s:r()*9,k:['#ff5a6e','#ffcf3f','#5ad1ff','#9b7bff','#7dff9b'][Math.floor(r()*5)],lantern:r()<.45,key:o.key})
}
let nyGifts=[],nyFolk=[]
function nyCull(keep){nyGifts=nyGifts.filter(keep);nyFolk=nyFolk.filter(keep);balloons=balloons.filter(o=>map.has(o.key)||o.key?.[0]==='p')}
function nyCollect(){
  if(!ny||ny.phase!=='fest')return
  for(const o of nyGifts)if(!o.got&&dist(o,hero)<26){o.got=1;score+=50*Math.max(1,combo);burst(o.x,o.y,'#ff5a6e',10);burst(o.x,o.y,'#ffcf3f',10);labels.push({x:o.x,y:o.y-30,str:'+'+50*Math.max(1,combo),t});for(let i=0;i<4;i++)tone(660*1.26**i,660*1.26**i,.2,.06,i*.05,'triangle');db.best=Math.max(db.best,score);save();hud()}
  nyGifts=nyGifts.filter(o=>!o.got)
}

// ---------------- الألعاب النارية ----------------
function firework(quiet){
  const x=(Math.random()-.5)*w*.8,y=-h*.15-Math.random()*h*.3,k=['#ffd34d','#ff5a6e','#6ef2ff','#a98bff','#7dff9b','#ffffff'][Math.floor(Math.random()*6)]
  fireworks.push({x,y,x0:x+(Math.random()-.5)*60,y0:h/2,t0:t,k,n:quiet?22:36,seed:Math.random()*1000})
  if(!quiet)setTimeout(()=>boom(quiet),700)
}
function boom(q){if(!ac||!db.sfx)return;const s=ac.currentTime,n=ac.createBufferSource(),len=ac.sampleRate*1.2,b=ac.createBuffer(1,len,ac.sampleRate),dd=b.getChannelData(0)
  for(let i=0;i<len;i++)dd[i]=(Math.random()*2-1)*Math.exp(-i/len*6)*(Math.random()<.02?3:1)
  n.buffer=b;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=q?600:900;const v=ac.createGain();v.gain.value=q?.04:.1;n.connect(f);f.connect(v);v.connect(ac.destination);n.start(s)}
function drawFireworks(){
  g.save();g.globalCompositeOperation='lighter'
  for(const f of fireworks){
    const v=t-f.t0,rise=.7
    if(v<rise){const u2=1-(1-v/rise)**2,X=mix(f.x0,f.x,u2),Y=mix(f.y0,f.y,u2);g.globalAlpha=.8;glow(X,Y,8,'#ffe2a0aa');continue}
    const e=v-rise,a=clamp(1-e/2.2)**2,sp=1-Math.exp(-e*1.6)
    for(let i=0;i<f.n;i++){const q=i/f.n*T+f.seed,R=(60+((i*37+f.seed)%30))*sp,X=f.x+C(q)*R,Y=f.y+S(q)*R+9*e*e
      g.globalAlpha=a;oval(f.k,X,Y,1.7)}
    g.globalAlpha=a*.25;glow(f.x,f.y,70*sp,f.k+'55')
  }
  g.restore();g.globalAlpha=1;fireworks=fireworks.filter(f=>t-f.t0<3)
}
// ---------------- أثر المتزلج ----------------
function trailStyle(){
  if(!ny)return 'plain'
  if(ny.phase==='count'||ny.phase==='birth')return 'gold'
  if(ny.phase==='fest')return combo>=3?'rainbow':'gold'
  return 'night'
}
function tracksFx(home){
  const style=home&&HOME_NIGHT?'night':trailStyle(),base=suits[db.skin][1]
  const night=style!=='plain'
  g.save()
  for(let pass=night?0:1;pass<2;pass++){
    let i0=1;if(!pass){while(i0<trail.length&&t-trail[i0].t>3)i0++}
    for(let i=Math.max(1,i0);i<trail.length;){
      const p=trail[i],r=clamp(1-(t-p.t)/15),end=Math.min(i+7,trail.length)
      let col=base
      if(style==='night')col='#9fd0ff'
      if(style==='gold')col=i%14<7?'#ffd24a':'#ffe9a0'
      if(style==='rainbow')col='hsl('+((p.t*90)%360)+',95%,65%)'
      g.globalAlpha=r**.82*(!home&&p.t<visited?.26:1)*(pass?.9:.16*clamp(1-(t-p.t)/3))
      g.strokeStyle=col;g.lineWidth=(.8+1.65*r)*(pass?1:4);g.beginPath()
      for(const dir of [-1,1]){let moving=false
        for(let m=i-1;m<end;m++){const q=trail[m];if(q.air){moving=false;continue}
          const X=q.x+dir*q.dx,Y=q.y+dir*q.dy;if(moving)g.lineTo(X,Y);else g.moveTo(X,Y);moving=true}}
      g.stroke();i=end
    }
  }
  // لمعات تظهر وتختفي بهدوء على الأثر
  for(let i=3;i<trail.length;i+=9){
    const p=trail[i],life=night?7:4,r=clamp(1-(t-p.t)/life);if(r<=0||p.air)continue
    const tw=Math.sin(PI*clamp((t-p.t)/life))*(.6+.4*S(t*1.6+i))
    const k=style==='rainbow'?'#ffffff':style==='gold'?'#fff1b0':style==='night'?'#e4f3ff':'#ffffff'
    const sz=(1.2+1.6*tw),X=p.x+p.dx*2.2*S(i),Y=p.y+p.dy*2.2*S(i)
    g.globalAlpha=tw*.85;line(k,.8,X-sz,Y,X+sz,Y);line(k,.8,X,Y-sz,X,Y+sz)
  }
  g.restore();g.globalAlpha=1
}
// النجوم تلحق المتزلج في العد التنازلي
function starChain(){
  if(!ny||(ny.phase!=='count'&&!(ny.phase==='birth'&&age-ny.birth<1.2)))return
  const n=ny.phase==='birth'?26*clamp(1-(age-ny.birth)/1.1):26
  for(let i=0;i<n;i++){
    const want=t-.07*(i+1);let p=null
    for(let j=trail.length-1;j>=0;j--)if(trail[j].t<=want){p=trail[j];break}
    if(!p)break
    let x=p.x,y=p.y-10
    if(ny.phase==='birth'){const k=clamp((age-ny.birth)/1.1);x=mix(x,DIG[3].x,k);y=mix(y,0,k)}
    const s=.55-i*.008;at(x,y+2*S(t*1.6+i*.4),s);glow(0,0,18,'#ffe58a99');g.rotate(t*.6+i);g.beginPath()
    for(let q=0;q<10;q++){const f=q*T/10,rr=q%2?5.6:11;g.lineTo(rr*C(f),rr*S(f))}
    g.closePath();g.fillStyle='#ffd34d';g.fill();pop()
  }
}
// شرارة 2026 في يد المتزلج
function spark(){
  if(!ny&&!HOME_NIGHT)return
  const x=hero.x-C(theta)*6,y=hero.y-hop-38,k=ny&&ny.phase==='fest'?'#ff9ad0':'#ffd36b'
  glow(x,y,34,k+'66');glow(x,y,12,'#ffffffcc');oval('#fffbe6',x,y,3.2)
  if(Math.random()<.18)particles.push({x,y,k:Math.random()<.5?k:'#ffffff',a:(Math.random()-.5)*30,b:-10-Math.random()*20,born:t})
}

// ---------------- إضاءة الليل ----------------
function nightLights(){
  if(!ny&&!HOME_NIGHT)return
  g.save();g.globalCompositeOperation='lighter'
  for(const p of (ny?ny.parts:[]))if(p.lit>.02&&Math.abs(p.x-cam.x)<w/zoom&&Math.abs(p.y-cam.y)<h/zoom)glow(p.x,p.y-20,130*p.size,'#ffb14a'+Math.round(p.lit*40).toString(16).padStart(2,'0'))
  glow(hero.x,hero.y-20,90,'#ffd98a22')
  for(const r of ripples){const v=t-r.t0;if(v>1.4)continue;g.globalAlpha=clamp(1.4-v);g.strokeStyle='#ffe58a';g.lineWidth=3;g.beginPath();g.ellipse(r.x,r.y,40+v*160,(40+v*160)*.6,0,0,T);g.stroke()}
  ripples=ripples.filter(r=>t-r.t0<1.4)
  g.restore();g.globalAlpha=1
}
const numCache={}
function numImg(k){
  if(numCache[k])return numCache[k]
  const K=1.5,W=320,Hh=220,c2=document.createElement('canvas');c2.width=W*K;c2.height=Hh*K
  const x=c2.getContext('2d');x.scale(K,K);x.translate(W/2,Hh/2);x.textAlign='center';x.textBaseline='middle';x.font='1000 150px "Arial Black", Arial'
  x.shadowColor='#ffcf4a';x.shadowBlur=30;x.fillStyle='#ffe07a';x.fillText(String(k),0,0);x.shadowBlur=0;x.lineWidth=3;x.strokeStyle='#fff6d2cc';x.strokeText(String(k),0,0)
  return numCache[k]={cv:c2,W,H:Hh}
}
function floorNumbers(){
  for(const f of floorNums){const v=t-f.t0;if(v>2)continue
    const im=numImg(f.k);g.save();g.translate(f.x,f.y);g.scale(1,.7);const k=1+v*.05;g.scale(k,k)
    g.globalAlpha=Math.sin(PI*clamp(v/2))**1.5;g.drawImage(im.cv,-im.W/2,-im.H/2,im.W,im.H);g.restore()}
  floorNums=floorNums.filter(f=>t-f.t0<2)
}
// سهم لأقرب نجمة باقية
function starPointer(){
  if(!ny||ny.phase!=='night')return
  let best=null,bd=1e9
  for(const o of stars)if(o.part!==undefined&&!(o.ready>age)){const dd=dist(o,hero);if(dd<bd){bd=dd;best=o}}
  if(!best||(Math.abs(best.x-cam.x)<w/2/zoom-20&&Math.abs(best.y-cam.y)<h/2/zoom-20))return
  const a=A(best.y-cam.y,best.x-cam.x),R=Math.min(w,h)*.42,x=C(a)*R,y=S(a)*R*.95
  at(x,y);g.rotate(a);glow(0,0,26,'#ffe58a55');poly('#ffd34d',14,0,-8,-9,-3,0,-8,9);pop()
}

// ---------------- الموسيقى ----------------
// لحن «Auld Lang Syne» الشعبي (من القرن الثامن عشر) بعزف بيانو
const MEL=[[67,1],[72,1.5],[72,.5],[72,1],[76,1],[74,1.5],[72,.5],[74,1],[76,.5],[74,.5],[72,1.5],[72,.5],[76,1],[79,1],[81,3],[81,1],[79,1.5],[76,.5],[76,1],[72,1],[74,1.5],[72,.5],[74,1],[76,.5],[74,.5],[72,1.5],[69,.5],[69,1],[67,1],[72,3]]
const CHORDS=[[48,55,64],[43,55,62],[48,55,64],[41,57,65],[48,55,64],[43,55,62],[45,57,64],[48,55,64]]
let reverb=null
const music={style:'',tempo:66,next:0,i:0,beat:0,timer:0,bus:null,
  play(s){this.style=s;this.tempo={night:60,count:70,birth:62,fest:100,home:56}[s]||62;this.i=0;this.beat=0;if(ac)this.next=ac.currentTime+.08;if(!this.timer)this.timer=setInterval(()=>this.pump(),90)},
  stop(){this.style=''},
  out(){if(!this.bus&&ac){this.bus=ac.createGain();this.bus.gain.value=.9;const dry=ac.createGain();dry.gain.value=.8;this.bus.connect(dry);dry.connect(ac.destination)
    reverb=ac.createConvolver();const len=ac.sampleRate*2.6,b=ac.createBuffer(2,len,ac.sampleRate);for(let c=0;c<2;c++){const x=b.getChannelData(c);for(let i=0;i<len;i++)x[i]=(Math.random()*2-1)*Math.pow(1-i/len,3)}
    reverb.buffer=b;const wet=ac.createGain();wet.gain.value=.35;this.bus.connect(reverb);reverb.connect(wet);wet.connect(ac.destination)}return this.bus},
  pump(){
    if(!ac||!this.style||!db.music||ac.state!=='running'||document.hidden){if(ac)this.next=Math.max(this.next,ac.currentTime+.05);return}
    while(this.next<ac.currentTime+.35){
      const spb=60/this.tempo,[m,len]=MEL[this.i%MEL.length],bar=Math.floor(this.beat/4)%8,s=this.next
      const up=(Math.floor(this.i/MEL.length)%2)*12
      if(this.style==='fest'){
        bell(m+up,s,len*spb*1.4,.05)
        for(let k=0;k<len*2;k++){shaker(s+k*spb/2,.012);if(k%4===0)kick(s+k*spb/2,.05)}
        if(Math.floor(this.beat)%4===0)for(const [j,n] of CHORDS[bar].entries())piano(n+12,s+j*spb*.25,spb*3,.022)
      }else if(this.style==='count'){
        piano(m+12,s,len*spb*1.5,.05)
        if(Math.floor(this.beat)%2===0)for(const n of CHORDS[bar])piano(n,s,spb*2.5,.022)
      }else if(this.style==='birth'){
        if(this.i===0){for(const n of [48,55,60,64,67,72,76,79,84])piano(n,s+.02*(n%7),5,.05)}
        bell(m+24,s,len*spb,.05)
      }else{
        piano(m+up*(this.style==='home'?0:1),s,len*spb*1.6,.055)
        if(Math.floor(this.beat)%4===0)for(const [j,n] of CHORDS[bar].entries())piano(n,s+j*spb*.33,spb*3.5,.03)
      }
      this.next+=len*spb;this.beat+=len;this.i++
    }
  }}
function env(s,dur,vol){const v=ac.createGain();v.gain.setValueAtTime(.0001,s);v.gain.exponentialRampToValueAtTime(vol,s+.008);v.gain.exponentialRampToValueAtTime(.0001,s+dur);v.connect(music.out());return v}
const fq=m=>440*2**((m-69)/12)
function piano(m,s,dur,vol){dur=Math.max(.35,dur);const v=env(s,dur,vol);for(const [h2,k] of [[1,1],[2,.42],[3,.18],[4,.08]]){const o=ac.createOscillator();o.type='sine';o.frequency.value=fq(m)*h2*(1+(h2>1?.0015:0));const gg=ac.createGain();gg.gain.value=k;o.connect(gg);gg.connect(v);o.start(s);o.stop(s+dur+.05)}}
function bell(m,s,dur,vol){const v=env(s,Math.max(.4,dur),vol);for(const [h2,k] of [[1,1],[2.76,.3],[5.4,.12]]){const o=ac.createOscillator();o.type='sine';o.frequency.value=fq(m)*h2;const gg=ac.createGain();gg.gain.value=k;o.connect(gg);gg.connect(v);o.start(s);o.stop(s+dur+.5)}}
let noiseBuf=null
function noise(s,dur,vol,freq,type='highpass'){if(!noiseBuf){noiseBuf=ac.createBuffer(1,ac.sampleRate*.5,ac.sampleRate);const x=noiseBuf.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1}
  const n=ac.createBufferSource();n.buffer=noiseBuf;const f=ac.createBiquadFilter();f.type=type;f.frequency.value=freq;const v=env(s,dur,vol);n.connect(f);f.connect(v);n.start(s);n.stop(s+dur+.02)}
const shaker=(s,v)=>noise(s,.07,v,7000)
function kick(s,vol){const o=ac.createOscillator(),v=env(s,.25,vol);o.frequency.setValueAtTime(140,s);o.frequency.exponentialRampToValueAtTime(45,s+.2);o.connect(v);o.start(s);o.stop(s+.3)}

// ---------------- الشاشة الرئيسية الليلية ----------------
const HOME_NIGHT=true

function litPoly(col,...a){const ga=g.globalAlpha;poly('#2b3457',...a);if(LIT>0){g.globalAlpha=ga*LIT;poly(col,...a);g.globalAlpha=ga}}
const arN=n=>String(n).replace(/\d/g,x=>'٠١٢٣٤٥٦٧٨٩'[x])
function nyHud(){
  $('hearts').textContent=ny.phase==='fest'?'🎉 2027':'✨ 2026'
  $('zone').textContent=ny.phase==='night'?'نجوم الوداع  '+arN(ny.got)+' / ٢٦':ny.phase==='fest'?'تحدي ٢٠٢٧  ·  '+arN(Math.min(score,2027))+' / ٢٠٢٧':'العد التنازلي'
  $('bar').style.width=(ny.phase==='night'?ny.got/26:ny.phase==='fest'?clamp(score/2027):1)*100+'%'
}
// أول الاحتفال: هدايا وشخصيات ونجوم ومناطيد في القرية نفسها
function nyFestVillage(){
  const r=rng(2027)
  ny.parts.forEach((p,i)=>{
    if(i%2===0)nyGifts.push({x:p.x+70,y:p.y+55,seed:i,key:p.key})
    if(i%3===1)nyFolk.push({x:p.x-75,y:p.y+45,seed:i,key:p.key})
    for(let k=0;k<2;k++)balloons.push({x:p.x+(r()-.5)*240,y:p.y+(r()-.5)*200,v:10+r()*16,s:r()*9,k:['#ff5a6e','#ffcf3f','#5ad1ff','#9b7bff','#7dff9b'][Math.floor(r()*5)],lantern:r()<.5,key:p.key})
    stars.push({x:p.x-C(i)*170,y:p.y-S(i)*130,key:'p*'+i,seed:i})
  })
}
resize();reset(true);requestAnimationFrame(frame)
