
'use strict';
const $=id=>document.getElementById(id),cv=$('ice'),g=cv.getContext('2d',{alpha:false}),PI=Math.PI,T=PI*2,S=Math.sin,C=Math.cos,H=Math.hypot,A=Math.atan2,clamp=(x,l=0,r=1)=>Math.max(l,Math.min(x,r)),mix=(x,y,f)=>x+(y-x)*f
const icons={gear:'<circle cx="12" cy="12" r="4"/><path d="M10 2h4l1 3 2 1 3-.5 2 3.5-2 2v2l2 2-2 3.5-3-.5-2 1-1 3h-4l-1-3-2-1-3 .5L2 15l2-2v-2L2 9l2-3.5L7 6l2-1Z"/>',play:'<path d="M6 2v20l16-10z"/>',cup:'<path d="M6 3h12v5q0 7-6 7T6 8ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 1h10"/>',pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',jump:'<path d="m5 11 7-7 7 7M5 19l7-7 7 7"/>'}
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML='<svg viewBox="0 0 24 24">'+icons[e.dataset.icon]+'</svg>')
// الموسيقى الأصلية في tunes.js

let db={best:0,stars:0,skin:0,seen:1,music:true,sfx:true,place:0}
try{Object.assign(db,JSON.parse(localStorage.getItem('madar-world')))}catch{}
const save=()=>{try{localStorage.setItem('madar-world',JSON.stringify(db))}catch{}}
const themes=[
['بحيرة الورد','#ffece1','#eebcc3','#0d625c','#49a697','#acede2','#ffac74'],
['غابة السرو','#dafff1','#8ed7cb','#155650','#297b65','#f0bc69','#d9f8b3'],
['قرية الفوانيس','#fff2d5','#f5c299','#923f42','#de644a','#a5e3e3','#f6b251'],
['نهر الفيروز','#e0f6f8','#81c6de','#215174','#397da2','#ffb281','#d3ffe0'],
['وادي البلّور','#d9d5fa','#a996dc','#433885','#7260b8','#72f8f1','#ed98ce'],
['جزر الغيم','#ffdfd7','#f3a2a9','#794166','#cf6280','#fff498','#89ddf9'],
['مدار النجوم','#4b628b','#192649','#152644','#36456e','#36d9bd','#b6a3ff'],
['ليلة الوداع','#34548f','#0c1636','#1a2a52','#2d4479','#8fd4ff','#ffd36b']]
const suits=[['المرجان','#f54e2a','#ffbf49',0],['النعناع','#008376','#52ffcd',12],['التوت','#8935bb','#ed87ed',35],['العسل','#f29318','#fff157',70],['الشفق','#275cec','#00ecff',120],['الليل','#192638','#f36c86',190]]
const traits=['ارسم حلقات حول النجوم','اتبع الثعلب ليترك نجومًا','نقاط مضاعفة في القرية','تيار سريع • استعد للمنعطفات','البلّور يجذب النجوم إليك','قفزات أطول فوق الجليد','نجوم تدور في مدارات']
let w,h,u,d,mode='home',free=false,ac,channels=[],buffers=[],view='',t=0,age=0,hero,cam,theta=0,trail=[],stars=[],rocks=[],holes=[],animals=[],paint=[],particles=[],labels=[],map,stage,region,oldRegion,transition,score,hp,laps,charge,combo,comboEnd,invincible,nextHole,lastScore,toastEnd=0,theme=themes[0],press,target,wish,keys={},lastJump,turn=0,hop=0,visited=0,marker=0,runStars=0
function wake(){
try{
if(!ac){
ac=new (window.AudioContext||window.webkitAudioContext)()
tunes.forEach((v,i)=>{
let gain=ac.createGain();gain.gain.value=0;gain.connect(ac.destination);channels[i]=gain
let bytes=Uint8Array.from(atob(v),x=>x.charCodeAt(0))
ac.decodeAudioData(bytes.buffer,b=>{let n=ac.createBufferSource();n.buffer=b;n.loop=true;n.connect(gain);n.start();buffers[i]=n;if($('audioState')&&buffers.filter(Boolean).length===3)$('audioState').textContent='الصوت جاهز';sound()},()=>{if($('audioState'))$('audioState').textContent='تعذّر تشغيل الصوت'}) 
})}
if(ac.state!=='running')ac.resume().catch(()=>{})
}catch{}}
function sound(){
if(!ac)return
const nyOn=!!ny||HOME_NIGHT&&(mode==='home'||mode==='menu'&&view==='home'),on=(mode=='run'||mode=='home'||(mode==='menu'&&$('audioState')))&&!nyOn,loud=mode=='run'?.52:.29
channels.forEach((v,i)=>v.gain.setTargetAtTime(i===2?(db.sfx&&mode==='run'&&hop<2?.11+turn*.14:0):(db.music&&on&&i===(region>=3?1:0)?loud:0),ac.currentTime,on&&i!==2?.45:.06))}
function tone(f,end,dur,vol=.09,delay=0,type='sine'){
if(!ac||!db.sfx)return
let n=ac.createOscillator(),v=ac.createGain(),s=ac.currentTime+delay
n.type=type;n.frequency.setValueAtTime(f,s);n.frequency.exponentialRampToValueAtTime(end,s+dur)
v.gain.setValueAtTime(.0001,s);v.gain.exponentialRampToValueAtTime(vol,s+.009);v.gain.exponentialRampToValueAtTime(.0001,s+dur)
n.connect(v);v.connect(ac.destination);n.start(s);n.stop(s+dur+.02)}
function fx(k){
if(k=='star'){let n=740+Math.min(combo,9)*42;tone(n,n*1.01,.27,.095);tone(n*2,n*2,.13,.03)}
if(k=='loop'){for(let i=0;i<6;i++)tone(410*1.24**i,430*1.24**i,.6,.07,i*.054)}
if(k=='hit'){tone(158,41,.41,.3,0,'triangle');tone(260,49,.17,.1,.05,'sawtooth')}
if(k=='jump')tone(240,880,.26,.086)
if(k=='ui')tone(640,435,.1,.06)
if(k=='zone'){tone(128,255,1.6,.11);tone(522,520,1.3,.06,.2);tone(786,785,1.1,.07,.4)}
}
const touchReset=()=>{press=wish=target=null;keys={}}
function toast(msg,time=2.7){$('note').textContent=msg;$('note').style.opacity=1;toastEnd=age+time}
function hud(){
$('score').textContent=score
$('hearts').textContent=free?'∞  حر':'♥'.repeat(hp)+'♡'.repeat(3-hp)
$('zone').textContent=theme[0]+'  ·  '+(stage+1)
$('bar').style.width=clamp(charge/18)*100+'%'
$('chain').hidden=combo<2
$('chain').textContent='×'+combo+'  متتالية'
if(ny)nyHud()
}
function reset(home=false,relax=false,story=0){
ny=null;zoom=1;camLock=null;fireworks=[];shards=[];floorNums=[];balloons=[];nyGifts=[];nyFolk=[];ripples=[];shake=flash=0;$('nyText').hidden=true
mode=home?'home':'run';free=relax;stage=0;region=oldRegion=relax?db.place:0;theme=themes[home&&HOME_NIGHT?7:region];transition=-10
t=age=score=charge=combo=comboEnd=invincible=turn=hop=visited=laps=runStars=marker=0;nextHole=7;lastJump=-4;lastScore=db.best;hp=3
hero={x:0,y:0};cam={x:0,y:0};theta=-.94
trail=[];stars=[];rocks=[];holes=[];animals=[];paint=[];particles=[];labels=[];map=new Map();touchReset()
$('overlay').hidden=true;$('home').hidden=!home;$('hud').hidden=home;$('best').textContent=db.best;view=''
$('replayBtn').hidden=!db.nySeen
if(home)music.play('home');else if(!story)music.stop()
if(!home&&story){$('jump').disabled=false;nyStart(story===2);hud()}
else if(!home){
db.seen|=1<<region;save();$('jump').disabled=false
for(let [x,y,kind] of [[-129,-94,0],[134,62,1],[-87,184,2],[5,-209,4]]){
rocks.push({x,y,kind,size:.81,key:'seed'+kind,zone:region})}
for(let i=1;i<=4;i++)stars.push({x:39*i,y:-53*i,key:'s'+i})
toast(free?traits[region]:'اسحب للتوجيه • اقطع أثرك وارسم حلقة',4);populate();hud()}
sound()}
function modal(which){
if(mode==='run'||mode==='home'){view=mode;mode='menu';touchReset();sound()}
$('overlay').hidden=false
let b=(act,label,css='')=>'<button class="'+css+'" data-act="'+act+'">'+label+'</button>',row=(...content)=>'<div class="row">'+content.join('')+'</div>'
let title='',body=''
if(which==='pause'||which==='end'){
let end=which==='end'
title=end?(score>lastScore?'رقم قياسي جديد!':'انتهت الرحلة'):'استراحة'
body='<div id=points>'+score+' نقطة</div><p>أفضل نتيجة '+db.best+' &nbsp; • &nbsp; '+laps+' حلقات &nbsp; • &nbsp; '+Math.floor(age)+' ث</p>'
body+=b(end?'go':'back',end?'محاولة جديدة':'متابعة','main')+(db.nySeen&&!end?b('replay','🎆 أعد احتفال ٢٠٢٧'):'')+row(b('settings','الإعدادات'),b('help','طريقة اللعب'))+b('home','الشاشة الرئيسية','ink')
}else if(which==='settings'){
title='إعدادات الصوت'
body='<p id="audioState">'+(buffers.filter(Boolean).length===3?'الصوت جاهز':'جارٍ تحميل الصوت…')+'</p>'+b('music','الموسيقى  '+(db.music?'✓ مفعّلة':'متوقفة'))+b('sfx','المؤثرات  '+(db.sfx?'✓ مفعّلة':'متوقفة'))+b('help','طريقة اللعب')+b('return','رجوع','ink')
}else if(which==='help'){
title='طريقة اللعب'
body='<p>اسحب في أي مكان أو المس وجهتك. تواصل الشخصية الانزلاق بعد رفع إصبعك.</p><p>النجمة بـ١٠ نقاط، وفي القرية بـ٢٠. اجمع النجوم بسرعة لمضاعفة النقاط حتى ×٥. أحِط النجوم واقطع أثرك لتحصل على ثلاثة أضعاف النقاط. حلقة فيها ٣ نجوم تعيد قلبًا.</p><p>اقفز فوق الشقوق الحمراء. امتلاء الشريط ينقلك لعالم آخر، والنجوم تسرّع رحلتك. على الكمبيوتر استخدم الأسهم والمسافة للقفز و Esc للتوقف.</p><p>في التزلّج الحر تستكشف بلا خسارة أو تسجيل أرقام.</p><p>في رحلة 2026 ← 2027 تحمل آخر شرارة من 2026: اجمع ٢٦ نجمة لتضيء القرية، عش آخر عشر ثواني، واحتفل بولادة 2027. بعدها تكمل بلا نهاية وتحاول توصل ٢٠٢٧ نقطة.</p>'+b('return','رجوع','ink')
}else if(which==='style'){
title='لون المتزلّج والأثر'
body='<p>جمعت '+db.stars+' نجمة في رحلات التحدّي</p>'
for(let j=0;j<6;j+=3)body+=row(...suits.slice(j,j+3).map(([name,col,c,n],i)=>'<button class="pick '+(db.skin===j+i?'picked':'')+'" data-act="s'+(j+i)+'" '+(db.stars<n?'disabled':'')+'><i style="background:'+col+'"></i>'+(db.stars<n?n+' ★':name)+'</button>'))
body+=b('back','تم','ink')
}else if(which==='map'){
title='اختر عالم التزلّج الحر'
body='<p>اختر نقطة البداية. تظهر علامة ✓ على العوالم التي زرتها.</p>'
themes.slice(0,7).forEach(([name,a,b1,q],i)=>body+='<button data-act="m'+i+'" style="background:'+q+';color:white;height:39px">'+name+((db.seen&(1<<i))?' ✓':'')+'</button>')
body+=b('back','رجوع')
}
$('panel').innerHTML='<h2>'+title+'</h2>'+body;$('panel').scrollTop=0;sound()
}
function act(s){
wake();if(s!=='jump')fx('ui')
if(s==='go'||s==='free'){reset(false,s==='free');return}
if(s==='ny'||s==='replay'){reset(false,false,s==='ny'?1:2);return}
if(s==='home'){reset(true);return}
if(s==='jump'){jump();return}
if(s==='back'||s==='return'){
if(s==='return'&&view==='run')return modal(hp?'pause':'end')
mode=view;$('overlay').hidden=true;sound();return}
if(s==='music'||s==='sfx'){db[s]=!db[s];save();sound();return modal('settings')}
if(/^s\d$/.test(s)){db.skin=+s[1];save();return modal('style')}
if(/^m\d$/.test(s)){db.place=+s[1];save();reset(false,true);return}
modal(s)
}
document.addEventListener('click',e=>{let b=e.target.closest('[data-act]');if(b&&!b.disabled)act(b.dataset.act)})
function jump(){if(mode!=='run'||age-lastJump<1.22)return
lastJump=age;fx('jump');burst(hero.x,hero.y,'#ffffff',9);$('jump').disabled=true}
function pos(e){return {x:e.clientX/u-w/2,y:e.clientY/u-h/2,id:e.pointerId}}
cv.onpointerdown=e=>{if(mode!=='run'||press||ny&&ny.phase==='birth')return;wake();cv.setPointerCapture(e.pointerId);press=pos(e);target={x:press.x/zoom+cam.x,y:press.y/zoom+cam.y,end:age+3.4}}
cv.onpointermove=e=>{if(!press||press.id!==e.pointerId)return
let p=pos(e),dx=p.x-press.x,dy=p.y-press.y,r=H(dx,dy)
if(r>6){wish=A(dy,dx);target=null}
if(r>33){press.x=p.x-dx*33/r;press.y=p.y-dy*33/r}}
cv.onpointerup=cv.onpointercancel=e=>{if(press&&e.pointerId===press.id)press=wish=null}
window.onkeydown=e=>{if(e.code==='Escape'&&!e.repeat){if(mode==='run')act('pause');else if(mode==='menu')act(hp?'back':'home')}
if(mode!=='run')return
if(e.code==='Space'){e.preventDefault();if(!e.repeat)act('jump')}
if(e.key.startsWith('Arrow')){e.preventDefault();keys[e.key]=1;target=null}}
window.onkeyup=e=>delete keys[e.key]
document.onvisibilitychange=()=>{if(document.hidden){if(mode==='run')modal('pause');ac?.suspend()}else ac?.resume().catch(()=>{})}

function rng(seed){return ()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}}
const rand=Math.random,dist=(p,q)=>H(p.x-q.x,p.y-q.y)
function populate(){
if(ny&&ny.phase!=='fest')return
let gx=Math.floor(hero.x/230),gy=Math.floor(hero.y/215),cols=Math.ceil(w/460)+2,rows=Math.ceil(h/430)+2
for(let y=gy-rows;y<=gy+rows;y++)for(let x=gx-cols;x<=gx+cols;x++){
let key=x+','+y
if(map.has(key))continue
let seed=(Math.imul(x,73856093)^Math.imul(y,19349663)^96437861),r=rng(seed)
let o={x:(x+.21+r()*.58)*230,y:(y+.27+r()*.46)*215,key,seed,zone:region}
map.set(key,o)
if(H(o.x,o.y)<(ny?1450:245))continue
if(ny)nyPopulateCell(o,r)
let a=r()
if(a<[.32,.52,.43,.25,.41,.35,.35][region]){
o.size=.65+r()*.6;o.kind=Math.floor(r()*5);rocks.push(o)
}else if(!free&&!ny&&a>.91-Math.min(.13,stage*.024)){
holes.push({...o,born:age-2,end:age+30})
}else{
let n=r()<.49?3:1,f=r()*T
for(let i=0;i<n;i++)stars.push({...o,x:o.x+42*C(f+T*i/n),y:o.y+33*S(f+T*i/n),ready:0})
if(r()<.19)animals.push({...o,flip:r()<.5?-1:1})
}}
for(let [id,o] of map)if(Math.abs(o.x-hero.x)>w/2+910||Math.abs(o.y-hero.y)>h/2+850)map.delete(id)
let keep=o=>map.has(o.key)||o.key?.startsWith('s')&&dist(hero,o)<500||o.key?.[0]==='p'
stars=stars.filter(keep);rocks=rocks.filter(keep);animals=animals.filter(keep);if(ny)nyCull(keep)
holes=holes.filter(o=>o.end>age&&(o.key?keep(o):dist(hero,o)<910))
paint=paint.filter(p=>dist(p,hero)<1650).slice(-14)
}
function burst(x,y,k,n){for(let j=0;j<n;j++){let z=rand()*T,s=rand()*78+15;particles.push({x,y,k,a:C(z)*s,b:S(z)*s-33,born:t})}}
function reach(o){
let inside=false
for(let j=0,k=marker.length-1;j<marker.length;k=j++){
let p=marker[j],q=marker[k]
if((p.y>o.y)!=(q.y>o.y)&&o.x<(q.x-p.x)*(o.y-p.y)/(q.y-p.y)+p.x)inside=!inside}
return inside}
function reward(arr,ring){
let n=arr.length
if(n){
combo=clamp(combo+1,1,5);comboEnd=age+3
let pts=n*combo*(ring?30:10)*(region===2?2:1)
score+=pts;charge+=n*(ring?2:1);runStars+=n
if(!free){db.best=Math.max(db.best,score);db.stars+=n;save()}
for(let o of arr){o.ready=age+11;burst(o.x,o.y,'#ffb32a',11)}
labels.push({x:hero.x,y:hero.y-43,str:'+'+pts,t})
}
if(ring){
laps++;charge+=.6;fx('loop')
if(n>=3&&hp<3&&!free){hp++;toast('حلقة رائعة • استعدت قلبًا ♥',2)}
else if(n)toast('حلقة ×٣   •   '+n+' ★',1.6)
}else fx('star')
nyReward(arr)
hud()
}
function mark(){
let {x,y}=hero,p=trail[trail.length-1]
if(p&&t-p.t<.04&&dist(p,hero)<5)return
let l=2.8+1.05*S(t*13)
trail.push({x,y,t,dx:-l*S(theta),dy:l*C(theta)*.75,air:hop>4})
while(trail[0]?.t<t-15)trail.shift()
if(mode!=='run'||hop>4)return
for(let i=trail.length-2;i>=0;i--){
let p=trail[i];if(p.t<visited)break
if(t-p.t<.69||p.air||(p.x-x)**2+(p.y-y)**2>99)continue
marker=trail.slice(i)
let area=0,mx=0,my=0
for(let j=0,k=marker.length-1;j<marker.length;k=j++){let s=marker[j],r=marker[k];area+=s.x*r.y-r.x*s.y;mx+=s.x;my+=s.y}
if(Math.abs(area)<3300)continue
let a=stars.filter(o=>!(o.ready>age)&&reach(o))
let path=new Path2D();for(let q of marker)path.lineTo(q.x,q.y);path.closePath()
let petals=[]
for(let j=0;j<marker.length;j+=Math.max(2,Math.floor(marker.length/15))){
let v=marker[j],o={x:mix(v.x,mx/marker.length,.31),y:mix(v.y,my/marker.length,.31)}
if(reach(o))petals.push(o)}
paint.push({x,y,path,petals,born:t,color:theme[5]});visited=t;reward(a,true);break
}}
function advance(){
stage++;charge=Math.max(0,charge-18);oldRegion=region;region=(region+1)%7;theme=themes[region];transition=age
db.seen|=1<<region;save();fx('zone');sound();hud()
for(let o of rocks)o.zone=region
for(let o of animals)o.zone=region
toast(traits[region],3.4)
}
function tick(dt){
t+=dt;age+=dt
let oldHop=hop;hop=(region===5?74:49)*Math.sin(PI*clamp((age-lastJump)/(region===5?1.04:.69)))
if(oldHop>1&&hop<=1){burst(hero.x,hero.y,'#ffffff',11);tone(130,76,.14,.09)}
if(age-lastJump>=1.22&&$('jump').disabled)$('jump').disabled=false
let dx=(keys.ArrowRight||0)-(keys.ArrowLeft||0),dy=(keys.ArrowDown||0)-(keys.ArrowUp||0)
let aim=dx||dy?A(dy,dx):wish??theta
if(target){if(dist(target,hero)<15||age>target.end)target=null;else aim=A(target.y-hero.y,target.x-hero.x)}
let da=A(S(aim-theta),C(aim-theta))
turn=mix(turn,clamp(Math.abs(da)),dt*9);theta+=clamp(da,-dt*7.6,dt*7.6)
let speed=(free?152:158+Math.min(stage,10)*7)*(1-.19*turn)*(region===3?1.18:1)
hero.x+=C(theta)*speed*dt;hero.y+=S(theta)*speed*dt
for(let o of rocks){
let X=hero.x-o.x,Y=(hero.y-o.y)*1.61,r=H(X,Y),b=54*o.size+4
if(r<b&&r>.01){hero.x=o.x+b*X/r;hero.y=o.y+b*Y/r/1.61
let ang=A(Y*1.61,X),f=theta-ang
if(C(f)<0){theta=ang+Math.sign(S(f)||1)*1.48;target=null}}
}
for(let o of animals)if(dist(o,hero)<90&&!o.go){o.go=age;o.flip=hero.x>o.x?-1:1}
for(let o of animals)if(region===1&&o.go&&age-o.go<1.8&&age-o.go>(o.sent||0)+.42){
o.sent=age-o.go;stars.push({x:o.x+o.flip*o.sent*110,y:o.y+o.sent*30,key:o.key})}
for(let o of stars){
if(o.ready>age)continue
let r=dist(o,hero)
if(region===4&&r<68){o.x=mix(o.x,hero.x,dt*6);o.y=mix(o.y,hero.y,dt*6)}
if(region===6){o.x+=dt*19*C(age+(o.seed||0)%9);o.y+=dt*15*S(age+(o.seed||0)%9)}
if(r<18)reward([o],false)}
mark()
if(age>comboEnd&&combo){combo=0;hud()}
if(!free&&!ny&&age>nextHole){
let f=theta+rand()*.29-.145,r=speed*1.44
let o={x:hero.x+r*C(f),y:hero.y+r*S(f),born:age,end:age+9}
if(!rocks.some(v=>dist(v,o)<92)&&!holes.some(v=>dist(v,o)<100)){holes.push(o);if(nextHole===7)toast('اقفز فوق الشقوق الحمراء',3)}
nextHole=age+Math.max(2.8,6-stage*.37)}
for(let o of holes)if(hop<8&&age>invincible&&age>o.born+.86&&o.end>age&&H(hero.x-o.x,(hero.y-o.y)*1.32)<24){
hp--;invincible=age+2.75;o.end=age;combo=0;fx('hit');burst(hero.x,hero.y,'#fc5735',20);hud()
if(hp===0){save();modal('end');return}
toast('أحط ٣ نجوم لاستعادة قلب',2.3)}
if(!ny){charge+=dt*.34
if(charge>=18)advance()}
if(camLock){cam.x=mix(cam.x,camLock.x,dt*2.5);cam.y=mix(cam.y,camLock.y,dt*2.5)}else{
cam.x=mix(cam.x,hero.x+C(theta)*Math.min(36,w*.074),dt*6)
cam.y=mix(cam.y,hero.y+S(theta)*25-10,dt*6)}
nyTick(dt);nyCollect()
if(Math.floor(age*5)!==Math.floor((age-dt)*5)){populate();sound();if(!ny)$('bar').style.width=clamp(charge/18)*100+'%';if(age>toastEnd)$('note').style.opacity=0}
}

function oval(k,x,y,r,s=r,z=0){g.fillStyle=k;g.beginPath();g.ellipse(x,y,r,s,z,0,T);g.fill()}
function poly(k,...a){g.fillStyle=k;g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.closePath();g.fill()}
function line(k,r,...a){g.strokeStyle=k;g.lineWidth=r;g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1]);g.stroke()}
function at(x,y,s=1){g.save();g.translate(x,y);g.scale(s,s)}
const pop=()=>g.restore()
const glowCache=new Map()
function glowSprite(col){let c=glowCache.get(col);if(c)return c
c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),a=x.createRadialGradient(32,32,0,32,32,32)
a.addColorStop(0,col);a.addColorStop(1,col.slice(0,7)+'00');x.fillStyle=a;x.fillRect(0,0,64,64);glowCache.set(col,c);return c}
function glow(x,y,r,col){if(r<=0)return;g.drawImage(glowSprite(col),x-r,y-r,r*2,r*2)}
function pine(x,y,s,z){
at(x,y,s)
let q=themes[z]
poly('#183b5040',-7,-1,49,13,57,12,3,-7)
line('#683d39',4,0,0,0,-13)
for(let i=0;i<3;i++){
let b=-6-i*11,r=15-i*2.4
poly(q[4],-r,b-2,0,b-32,r,b,0,b+4)
poly(q[3],0,b-32,r,b,0,b+4)
poly('#fff9ed',-r*.83,b-6,0,b-31,r*.83,b-5,0,b)
poly(z>=6?'#97a4d6':'#b6d7db',0,b-31,r*.83,b-5,0,b)
}
if(z>=7&&LIT>.02)garland(1)
pop()}
function house(x,y,s,z){
at(x,y,s)
poly('#52355644',-26,0,48,20,78,6,17,-15)
poly('#95403a',-25,-26,8,-15,8,8,-25,-2)
poly('#dc6441',8,-16,18,-35,30,-22,30,-2,8,8)
for(let i=0;i<5;i++)line('#70313877',1,-25,-20+i*4,8,-10+i*4)
poly('#ea482a',-31,-23,-18,-48,20,-36,6,-10)
poly('#fffbef',-31,-27,-18,-51,20,-39,6,-15)
poly('#b53430',6,-15,20,-39,35,-20,34,-15,20,-31,6,-9)
litPoly('#ffd66a',-18,-17,-6,-13,-6,-4,-18,-8)
line('#763c37',1.8,-12,-16,-12,-6)
poly('#573339',15,5,24,1,24,-14,15,-10)
oval('#fff9ab',18,-4,1)
line('#7c3d36',6,-10,-44,-10,-56)
line('#fff6dc',3,-13,-57,-7,-57)
if(LIT>.3)for(let i=0;i<6;i++){let f=(t*1.3+i)%6;oval('rgba(255,255,255,'+(.8-f*.13)+')',-10-f*f*.62,-61-f*6,2+f*.96)}
if(LIT>.02)glow(-12,-10,10+10*LIT,'#ffaf3766');pop()}
function beacon(x,y,s){
at(x,y,s)
poly('#12364e33',-20,-3,66,27,91,13,14,-10)
for(let i=0;i<5;i++){
let b=-i*14,r=19-i*1.6
poly(i%2?'#f65337':'#fff4d6',-r,b-4,-r+1.6,b-18,0,b-12,r-1.6,b-18,r,b-4,0,b+2)
poly('#171e443c',0,b-12,r-1.6,b-18,r,b-4,0,b+2)}
poly('#2a4446',-6,-1,-6,-16,2,-13,2,2)
oval('#133441',0,-74,18,7)
litPoly('#ffb343',-11,-76,-11,-92,11,-92,11,-76,0,-72)
if(LIT>.3)oval('#ffe79c',0,-83,6,7)
for(let i=-1;i<=1;i++)line('#143f48',2,i*10,-75,i*10,-94)
oval('#8f3036',0,-93,16,5);poly('#f75638',-16,-93,0,-110,16,-93,0,-89);poly('#be3732',0,-110,16,-93,0,-89)
line('#143f48',2,0,-111,0,-119)
poly('#ff633d',0,-119,14,-118+2*S(t*4),0,-111)
if(LIT>.02)glow(0,-82,31*LIT,'#ffdd5677');pop()}
function crystal(x,y,s,z){
at(x,y,s);let q=themes[z]
poly('#2c366433',-12,0,45,14,60,10,8,-3)
poly(q[5],-11,-3,-14,-31,-2,-55,12,-34,11,-3,0,3)
poly('#fff9f0',-14,-31,-2,-55,-3,-24)
poly(q[4],-3,-24,12,-34,11,-3,0,3)
poly('#ffffff77',-3,-24,-2,-55,12,-34)
glow(0,-29,24,'#ffffff5f');pop()}
function mill(x,y,s,z){
house(x,y,s,z);at(x+9,y-33,s);g.rotate(t*.5)
for(let j=0;j<4;j++){g.rotate(PI/2);line('#533332',2,0,0,0,-34);poly('#ffbe51',1,-7,8,-33,1,-34)}
oval('#9c3328',0,0,4);pop()}
function isle(o){
let {x,y,size:s,zone:z,kind:k}=o,q=themes[z];LIT=o.lit??1;at(x,y,s)
oval('#21465d28',10,10,58,32)
if(z===5||z===6){
poly(q[3],-53,0,-27,42,4,68,38,34,54,0);poly(q[4],-53,0,-27,42,4,68,-6,7)
}else oval('#fffaf4aa',0,0,63,38)
oval(q[3],0,2,55,32);oval(q[4],0,-4,55,32);oval(z===4?'#d5cbf9':z===6?'#859ccb':z>=7?'#c3d0ec':'#fff5e7',0,-9,54,31)
let tree=z===4||z===6?crystal:pine
tree(27,-17,.83,z);tree(-27,-14,.66,z)
if(z===5)k=1; if(z===2)k=k%2?1:2
if(z===4||z===6)k=4
if(z===3)k=k%2?0:3
if(z===1)k=4
if(k===0)beacon(-5,-3,.74)
if(k===1)house(-5,0,.95,z)
if(k===2)mill(-4,-1,.86,z)
if(k===3||k===4){tree(-10,1,1.26,z);tree(13,7,.8,z)}
tree(-33,4,.45,z)
for(let i=0;i<4;i++){oval('#81abb8',19+i*5,11-i*2,4,3);oval('#f7fcfb',19+i*5,9-i*2,4,2)}
pop();LIT=1}
function fox(o){
let s=o.go?age-o.go:0
if(s>2.2)return
at(o.x+o.flip*s*110,o.y+s*30,.72);g.scale(o.flip,1)
oval('#19334933',0,1,16,4)
g.translate(0,-Math.abs(S(s*12))*9)
poly('#dc532d',-5,-10,-26,-21,-23,-10,-15,-5,-4,-6);poly('#fff9e9',-26,-21,-18,-17,-23,-10)
line('#413038',3,-8,-7,-9,-1);line('#413038',3,7,-7,7,-1)
oval('#f26b37',0,-9,12,6);poly('#ed592f',4,-10,4,-25,11,-19,16,-24,18,-15,24,-13,13,-7)
poly('#fff2d5',11,-11,23,-13,13,-7);oval('#47252c',15,-15,1.4);oval('#422730',23,-13,1.7);pop()}
function gem(x,y,j){
at(x,y+1.6*S(t*3+j));oval('#b574482f',4,7,9,3,.32);glow(0,0,19,'#fffcb9ce')
g.rotate(.16*S(t*2+j));g.beginPath()
for(let i=0;i<10;i++){let f=i*T/10-PI/2,r=i%2?5.6:11;g.lineTo(r*C(f),r*S(f))}
g.closePath();g.lineWidth=2.3;g.strokeStyle='#de7419';g.stroke();g.fillStyle='#ffca2e';g.fill()
poly('#fff296',0,-11,0,0,-5,-2);poly('#ffa21c',0,0,6,9,0,6,-6,9)
oval('#fffbe9',-2,-3,1.7);pop()}
function crack(o){
let {x,y,born,end}=o;at(x,y);g.scale(1,.73);g.globalAlpha=clamp((end-age)*3)
if(age-born<1.05){
g.strokeStyle='#ed392a';g.lineWidth=2;g.setLineDash([5,3]);g.beginPath();g.arc(0,0,25+3*S(t*15),0,T);g.stroke()
oval('#f8584333',0,0,22);g.fillStyle='#cb2323';g.font='bold 24px Arial';g.textAlign='center';g.fillText('!',0,8)
}else{
for(let j=0;j<6;j++){g.rotate(T/6);line('#bc3440',1.5,12,0,23,4,27,-1,35,3)}
oval('#fff5ef',0,0,24)
poly('#ff5a4d',-19,-9,-4,-22,13,-16,23,1,9,20,-10,21,-22,6)
poly('#3a2037',-16,-5,-4,-16,11,-12,17,2,6,16,-9,15,-17,5)
poly('#963248',-16,-5,-4,-16,11,-12,16,0,8,-6,-6,-8)
oval('#ff7865',1,8,6,1.3)
}pop()}
function skater(){
let {x,y}=hero,L=C(theta),M=S(theta),b=S(t*13),k=2.8+b,[name,coat,scarf]=suits[db.skin]
at(x,y)
line('#8c405740',6,0,0,26,11);oval('#8c405740',32,13,7,5,.35);line('#8c405740',3,7,10,19,7,24,2)
g.translate(0,-hop)
if(invincible>age){oval('#5af0e866',0,-15,23,28);g.beginPath();g.arc(0,-14,26,-PI/2,-PI/2+T*(invincible-age)/2.75);g.lineWidth=2;g.strokeStyle='#0e847b';g.stroke()}
for(let j of [-1,1]){
let X=-M*j*k,Y=L*j*k*.72-(hop?5:0)
line('#233843',2.4,X-L*4,Y-M*3+1,X+L*4,Y+M*3+1)
line('#104b49',4,X,Y-2,X+j*3+L*3,-7,0,-12)
line('#fffdeb',2,X-1,Y-2,X+1,Y-2)}
g.translate(L*3,M*2-1)
for(let j of [-1,1]){
let X=j*(11*Math.abs(M)+4)+b*3*L,Y=-16+j*L*7+b*3*M-(hop?7:0)
line(coat,3.7,0,-16,X*.56,Y+3,X,Y);oval('#153c3c',X,Y,2.1)}
line(coat,10,-L*2,-11,0,-18)
line(scarf,3,0,-19,-L*11,-18-M*5,-L*19+2*b,-22-M*7+b*3)
g.translate(L*2,-25+M*2+Math.abs(b));oval('#edac7c',L*2,3+M*2,6.4,6)
oval('#282029',0,-1,7.7,7.5);oval('#443037',-2,-4,4,2.5,-.45);oval('#24232b',-5*L,-7-M*3,4.3)
pop()}

let snow=[],grain,tex,qual=1,ema=1/60,qualAt=0
function resize(){
d=Math.min(devicePixelRatio,2,Math.sqrt(3400000/(innerWidth*innerHeight)))*qual
u=innerHeight/770;w=innerWidth/u;h=770
cv.width=Math.round(innerWidth*d);cv.height=Math.round(innerHeight*d)
let r=rng(945)
snow=Array.from({length:130},()=>[r()*w,r()*h,r()*1.45+.4])
let tile=document.createElement('canvas');tile.width=tile.height=400
let ctx=tile.getContext('2d'),im=ctx.createImageData(400,400)
for(let i=0;i<im.data.length;i+=4){let c=r()<.5?255:0;im.data.set([c,c,c,r()*12],i)}
ctx.putImageData(im,0,0);grain=g.createPattern(tile,'repeat')
ctx.clearRect(0,0,400,400);ctx.strokeStyle='#ffffff5a';ctx.lineWidth=.65
for(let j=0;j<430;j++){let x=r()*400,y=r()*400;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+r()*15,y-3);ctx.stroke()}
for(let j=0;j<15;j++){ctx.beginPath();ctx.ellipse(r()*400,r()*400,30+r()*130,10+r()*46,-.6,0,2.3);ctx.stroke()}
tex=g.createPattern(tile,'repeat');if(mode==='run')populate()
}
function lake(q,alpha){
let a=g.createLinearGradient(-w/2,-h/2,w/2,h/2)
a.addColorStop(0,q[2]);a.addColorStop(.47,q[1]);a.addColorStop(1,q[2])
g.globalAlpha=alpha;g.fillStyle=a;g.fillRect(-w/2-3,-h/2-3,w+6,h+6);g.globalAlpha=1
}
function tracks(){
let home=mode==='home'||mode==='menu'&&view==='home'
for(let i=1;i<trail.length;){
let p=trail[i],r=clamp(1-(t-p.t)/15)
let end=Math.min(i+7,trail.length)
g.globalAlpha=r**.82*(!home&&p.t<visited?.26:1)
g.strokeStyle=suits[db.skin][1];g.lineWidth=.8+1.65*r;g.beginPath()
for(let dir of [-1,1]){
let moving=false
for(let m=i-1;m<end;m++){let q=trail[m]
if(q.air){moving=false;continue}
let X=q.x+dir*q.dx,Y=q.y+dir*q.dy
if(moving)g.lineTo(X,Y);else g.moveTo(X,Y)
moving=true}}
g.stroke();i=end}
g.globalAlpha=1
}
function bloom(o){
let age=t-o.born
g.save();g.globalAlpha=.41+.31*clamp(1-age)
g.fillStyle=o.color;g.fill(o.path,'evenodd');g.globalAlpha=.8;g.strokeStyle='#fffcea';g.lineWidth=1.6;g.stroke(o.path);pop()
for(let a of o.petals){
at(a.x,a.y,clamp(age*3));oval('#3f7d7460',2,1,5,1.6)
line('#23886f',1.2,0,0,0,-6);oval('#5eba91',-2,-2,3,1.4,.44)
oval('#fff8e4',0,-7,3.4);oval('#ffaf26',0,-7,1.6);pop()}
}
function orbit(){
let f=.4-t*.88,r=.86+.11*C(.19*t)
hero.x=Math.min(w*.344,253)*C(f)*r;hero.y=34+121*S(f)*r-.18*hero.x
theta=A(-121*C(f)-.18*Math.min(w*.344,253)*S(f),Math.min(w*.344,253)*S(f))
mark()}
function intro(){
for(let side of [-1,1]){
let q=rng(134+side)
for(let j=0;j<6;j++){
let x=(q()-.5)*w;let y=side*(315+q()*70)
if(Math.abs(x)<150)continue
isle({x,y,size:.75+q()*.84,zone:HOME_NIGHT?7:0,kind:4})}
}
let X=w/2
for(let a of [[-X+23,-95,1.12,0],[X-12,-246,1.22,1],[-X+38,273,1.42,2],[X-15,213,1.38,4],[-X+2,-305,1.09,4],[X-22,357,1.42,1]]){
isle({x:a[0],y:a[1],size:a[2],kind:a[3],zone:HOME_NIGHT?7:0})}
if(w>730){
let Z=HOME_NIGHT?7:0;isle({x:-w*.29,y:-183,size:1.3,kind:4,zone:Z});isle({x:w*.32,y:184,size:1.55,kind:0,zone:Z})
isle({x:-w*.34,y:126,size:1.37,kind:1,zone:Z});isle({x:w*.30,y:-85,size:1.25,kind:2,zone:Z})}
for(let i=0;i<3;i++)gem((i-1)*49,30-Math.abs(i-1)*15,i)
fox({x:-X+60,y:171,flip:1})
}
function draw(){
g.setTransform(u*d,0,0,u*d,cv.width/2,cv.height/2);g.lineCap=g.lineJoin='round'
let home=mode==='home'||mode==='menu'&&view==='home',blend=clamp((age-transition)/2.4)
if(blend<1)lake(themes[oldRegion],1)
lake(theme,blend)
g.save();g.scale(zoom,zoom)
at(-cam.x,-cam.y)
const W2=w/2/zoom,H2=h/2/zoom
g.fillStyle=tex;g.fillRect(cam.x-W2-1,cam.y-H2-1,W2*2+2,H2*2+2)
let visible=o=>Math.abs(o.x-cam.x)<W2+95&&Math.abs(o.y-cam.y)<H2+160
if(home)intro()
else{
if(ny)carving()
if(region===6||region===5){
for(let i=0;i<10;i++)glow((i*543-cam.x*.33%w)%w-w/2+cam.x,cam.y+Math.sin(i+t*.2)*310,125,region===6?'#56e8dc39':'#fffad985')}
for(let o of paint)bloom(o)
for(let o of holes)if(visible(o))crack(o)
if(ny)floorNumbers()
for(let o of stars)if(visible(o)&&!(o.ready>age))gem(o.x,o.y,o.x)
for(let o of animals)if(visible(o))fox(o)
if(ny)for(let o of nyGifts)if(visible(o))gift(o)
}
tracksFx(home)
starChain()
if(!home){
for(let o of rocks)if(Math.abs(o.x-cam.x)<W2+105&&Math.abs(o.y-cam.y)<H2+192){
g.globalAlpha=dist(o,hero)<100&&hero.y<o.y?.59:1;isle(o)}
g.globalAlpha=1
if(ny)for(let o of nyFolk)if(visible(o))snowman(o)}
skater();spark()
nightLights()
particles=particles.filter(o=>t-o.born<.6)
for(let p of particles){let v=t-p.born;oval(p.k,p.x+v*p.a,p.y+v*p.b+v*v*78,3*(1-v/.61))}
if(ny)for(let o of balloons)if(Math.abs(o.x-cam.x)<W2+60&&Math.abs(o.y-cam.y)<H2+80)(o.lantern?lantern:balloon)(o)
labels=labels.filter(o=>t-o.t<1)
for(let o of labels){
g.save();g.direction='ltr';g.textAlign='center';g.font='bold 20px Arial';g.fillStyle='#133e3b';g.strokeStyle='#fff7d9';g.lineWidth=4;g.globalAlpha=clamp((1-t+o.t)*3)
g.strokeText(o.str,o.x,o.y-(t-o.t)*37);g.fillText(o.str,o.x,o.y-(t-o.t)*37);pop()}
pop();g.restore()
for(let [x,y,r] of snow){
let X=((x+t*r*6-cam.x*1.15)%w+w)%w-w/2,Y=((y+t*14*r-cam.y*1.15)%h+h)%h-h/2
oval(region===2?'#fffacd':'#ffffffc7',X,Y,r)}
starPointer()
drawFireworks()
g.fillStyle=grain;g.fillRect(-w/2,-h/2,w,h)
if(flash){g.fillStyle='rgba(255,244,214,'+(flash*flash*.35)+')';g.fillRect(-w/2,-h/2,w,h)}
if(press&&wish!=null){oval('#184f4738',press.x,press.y,29);oval('#144d47ad',press.x+22*C(wish),press.y+22*S(wish),11)}
if(age<invincible-2.45){g.fillStyle='#fe59453b';g.fillRect(-w/2,-h/2,w,h)}
}
let last=0
function frame(now){
let dt=clamp((now-last)/1000,0,.09);last=now
// جودة تتكيّف: إذا ثقل الجوال نخفّف دقة الرسم شوي عشان تبقى الحركة ناعمة
ema=mix(ema,dt,.05)
if(now-qualAt>1500){if(ema>.021&&qual>.6){qual=Math.max(.6,qual-.15);qualAt=now;resize()}else if(ema<.0135&&qual<1){qual=Math.min(1,qual+.1);qualAt=now;resize()}}
if(mode==='home'){
if(!trail.length)for(let i=-516;i<0;i++){t=i/40;orbit()}
t+=dt;orbit();draw()
}else if(mode==='run'){
while(dt>0&&mode==='run'){let q=Math.min(dt,.014);tick(q);dt-=q}draw()
}
requestAnimationFrame(frame)
}
window.onresize=()=>{resize();draw()}
