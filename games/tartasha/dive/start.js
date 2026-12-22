import {Pool} from './pool.js?v=1'
import {green,Game,names,colors,rounds,tips} from './game.js?v=1'
import QR from './qr.js?v=1'
import {Screen,Handset,connectPad,token,parse,read,keep} from './network.js?v=1'
const $=s=>document.querySelector(s),root=$('#game'),offline=!!window.OFFLINE
const num=n=>Math.floor(n).toLocaleString('ar-SA',{useGrouping:false})
const esc=s=>String(s).replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';')
const src=k=>window.ART?.[k]||new URL('../art/'+k+'.webp',import.meta.url).href
const loc=new URLSearchParams(location.search).has('local')?'&local=1':''
const img=(k,cls='',alt='')=>`<img draggable="false" src="${src(k)}" class="${cls}" alt="${alt}">`
const face=i=>`<span class="face" style="background:${colors[i]}">${img('p'+i,'',names[i])}</span>`
const button=(id,s,cls='btn',title='')=>`<button type="button" data-act="${id}" class="${cls}" title="${title||s}">${s}</button>`
const bots=()=>`<div class="bots">البوتات<div dir="ltr">${button('less','−','tool','حذف بوت')}<b id="nb"></b>${button('more','+','tool','إضافة بوت')}</div></div>`
const controls=()=>'<div class="arrows"><button data-dir="1"><b>↻</b><span>تشقلب!</span></button></div>'
function count(players){
 let n=players.filter(p=>p.bot).length
 $('#nb').textContent=num(n);$('[data-act=less]').disabled=!n;$('[data-act=more]').disabled=n===7||players.length===8
}
let g,wire,me,room,mode='',voices={},ctx,master,muted=read('muted'),lastSound={},lock
const taps=new Map()
const buzz=t=>{try{navigator.vibrate?.(t)}catch{}}
function sound(n){
 if(!ctx||!voices[n]||ctx.currentTime-(lastSound[n]??-5)<.12)return
 lastSound[n]=ctx.currentTime
 const s=ctx.createBufferSource(),v=ctx.createGain()
 s.buffer=voices[n];s.loop=n==='lagoon';v.gain.value=s.loop ? .35:['launch','flip'].includes(n)?.35:.79
 s.connect(v);v.connect(master);s.start()
}
function unlock(){
 if(!g||muted)return
 try{
 if(ctx){ctx.resume().catch(()=>{});return}
 ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.connect(ctx.destination)
 for(const n of 'lagoon arrival ready race tick perfect replay result final click launch flip slap splash'.split(' ')){
  fetch(window.AUDIO?.[n]||new URL('../audio/'+n+'.wav',import.meta.url).href).then(r=>r.arrayBuffer()).then(a=>ctx.decodeAudioData(a)).then(b=>{voices[n]=b;if(n==='lagoon')sound(n)}).catch(()=>{})
 }
 }catch{}
}
async function wake(){try{if(!lock||lock.released)lock=await navigator.wakeLock?.request('screen')}catch{}}
function send(act){if(wire)wire.send(act);else g?.control(typeof act==='number'?'local':'tv',act)}
function steer(){
 const d=[...taps.values()].at(-1)||0
 send(d);root.querySelectorAll('[data-dir]').forEach(b=>b.classList.toggle('held',+b.dataset.dir===d))
}
function release(){if(taps.size){taps.clear();steer()}}
for(const ev of ['gesturestart','contextmenu','touchmove'])document.addEventListener(ev,e=>{if(!e.target.closest('input,dialog,.join,.lobby'))e.preventDefault()},{passive:false})
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('[data-act=sound]'))unlock();wake()
 const b=e.target.closest('[data-dir]')
 if(b){e.preventDefault();b.setPointerCapture?.(e.pointerId);taps.set(e.pointerId,+b.dataset.dir);steer();buzz(12)}
})
for(const ev of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(ev,e=>{if(taps.delete(e.pointerId))steer()})
window.addEventListener('blur',release)
document.addEventListener('visibilitychange',()=>{release();if(!document.hidden)wake()})
window.addEventListener('keydown',e=>{
 if(e.repeat||$('dialog[open]')||!g)return
 unlock()
 if(e.code==='Enter'&&e.target===document.body)send('start')
 let d={Space:1,ArrowUp:1}[e.code]
 if(d&&$('.arrows')&&!$('dialog[open]')){e.preventDefault();taps.set(e.code,d);steer()}
})
window.addEventListener('keyup',e=>{if(taps.delete(e.code))steer()})
function dialog(body,ok='فهمت!',callback){
 const el=document.createElement('dialog')
 el.innerHTML=body+button('yes',ok)+(callback?button('no','إلغاء','plain'):'')
 document.body.append(el);el.showModal()
 el.onclick=e=>{let a=e.target.closest('button')?.dataset.act;if(a){el.close();if(a==='yes')callback?.()}}
 el.onclose=()=>el.remove()
}
const speaker=()=>button('sound',muted||!ctx?'♫̸':'♫','tool',muted||!ctx?'تشغيل الصوت':'كتم الصوت')
root.addEventListener('click',async e=>{
 const b=e.target.closest('[data-act]'),a=b?.dataset.act
 if(!a)return
 sound('click')
 if(['start','less','more'].includes(a)){send(a);buzz(20)}
 if(a==='home')dialog('<h2>نرجع للمجلس؟</h2><p>بتنتهي المباراة للجميع وتبدأ النقاط من الصفر.</p>','نرجع',()=>send('home'))
 if(a==='back')send('home')
 if(a==='help')dialog(face(0)+'<h2>كيف تلعب؟</h2><p>بطريقك يقفز تلقائيًا. اضغط باستمرار عشان يتشقلب، وارفع إصبعك عند الأخضر عشان يدخل برأسه.</p><p>الدخول المثالي ١٠٠ نقطة، والمستقيم ٥٠. كل لفة كاملة تضيف ١٠ نقاط إذا نجحت الغطسة. على البطن أو الظهر؟ صفر!</p><p>العب بلمس الزر أو بالمسطرة. ست جولات، والنهائي بدبل النقاط.</p>')
 if(a==='sound'){muted=ctx?!muted:false;keep('muted',muted);unlock();if(master)master.gain.value=muted?0:1;b.outerHTML=speaker()}
 if(a==='full')try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}
 if(a==='exit')dialog('<h2>تطلع من الغرفة؟</h2>','خروج',()=>{wire?.leave();keep('key.'+code,null);setTimeout(()=>{wire?.close();location.replace('?join='+loc)},250)})
})
let code='',online=false
const plate=mini=>offline?'':`<div class="plate ${mini?'mini':''}" dir="ltr"><canvas id="qr" aria-label="رمز دخول الجوال"></canvas><div><span>رمز الغرفة</span><a id="code" target="_blank" rel="noopener" dir="ltr">····</a><small id="net"></small></div></div>`
function qr(){
 let canvas=$('#qr')
 if(!canvas)return
 $('#net').textContent=online?'':code?'نعيد الاتصال…':'نفتح الغرفة…'
 if(!code||canvas.dataset.done===code)return
 let link=location.origin+location.pathname+'?join='+code+loc
 $('#code').textContent=code;$('#code').href=link
 let q=new QR(-1,0);q.addData(link);q.make()
 const n=q.getModuleCount(),k=8
 canvas.width=canvas.height=(n+8)*k
 const c=canvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#091e56'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.modules[i][j])c.fillRect(j*k+4*k,i*k+4*k,k,k)
 canvas.dataset.done=code
}
function lobby(){
 const lineup=g.humans.length?g.players:[{av:g.players.some(p=>!p.av)?g.free(g.players):0,name:'أنت'},...g.players]
 root.innerHTML=`<section class="lobby">
 <div class="poster">${img('poster','','طرطشة!')}<div class="slogan">اضغط للشقلبة، وارفع عند الأخضر!</div><nav>${speaker()}${document.fullscreenEnabled?button('full','⛶','tool','ملء الشاشة'):''}${button('help','طريقة اللعب ؟','chip')}</nav></div>
 <div class="counter"><div class="ticket"><h1>${offline?'بطولة الغطس':'انضم للبطولة'}</h1>
 ${offline?'<div class="solo">'+face(0)+'اضغط للشقلبة<br>وارفع عند الأخضر</div>':plate(false)+'<a class="plain" href="?join=">دخول برمز الغرفة</a>'}
 <hr><div class="bots">الغطّاسون <small dir="ltr">${num(lineup.length)} من ٨</small></div>
 <div class="people ${lineup.length>4?'many':''}">${lineup.map(p=>`<div><div>${face(p.av)}${p.bot?'<i>بوت</i>':p.off?'<i>غائب</i>':''}</div><bdi>${esc(p.name)}</bdi></div>`).join('')}</div>
 ${bots()}${button('start',(g.humans.length?'ابدأ المباراة':offline?'ابدأ البطولة':'العب الآن')+'　←')}</div></div></section>`
 count(g.players)
}
let pool
function scene(){
 const r=g.round,solo=g.player('local'),order=g.order
 let content=''
 if(g.phase==='ready'){
  if(!pool)pool=new Pool()
  content=`<div class="card pop"><em>الجولة ${num(r+1)} من ٦</em><h1>${rounds[r]}</h1>
  <p>${tips[r]}</p><strong class="time"></strong><small>٥ غطسات</small></div>`
 }else if(g.live){
  content=`<div class="badge"><div>جولة ${num(r+1)} من ٦</div><b id="jump"></b></div>
  <div id="announce"></div><div id="lanes" dir="ltr" style="--n:${g.players.length}">${g.players.map(p=>`<div class="lane" style="--color:${colors[p.av]}">
  <div class="mark"></div><div class="meter"><i></i><b></b></div>
  <div class="tag" dir="rtl"><span>${face(p.av)}<bdi>${esc(p.name)}</bdi></span><strong></strong></div></div>`).join('')}</div>
  ${solo?controls():''}`
 }else if(g.phase==='replay'){
  const {name,mark}=g.clip
  const expressions=mark.flop?[2,7,3]:[0,1,6]
  content=`<div class="badge replay"><b>● إعادة بطيئة</b><div>${esc(name)}</div></div><div class="judges">${expressions.map((av,i)=>`<div>${face(av)}<b>${num(mark.flop?0:mark.perfect?10:5)}</b></div>`).join('')}</div><div class="clipText">${mark.title}</div>`
 }else if(g.phase==='result'){
  const sorted=g.players.slice().sort((a,b)=>b.gain-a.gain||a.spills-b.spills)
  content=`<div class="card pop result"><em>نتائج الجولة ${num(r+1)}</em>
   <h2>${sorted[0].gain?esc(sorted[0].name)+' كسب الجولة!':'المسبح فضي من الطرطشة!'}</h2>
   <div class="ranking ${sorted.length>4?'pair':''}">
   ${sorted.map((p,i)=>`<div>${num(i+1)} ${face(p.av)}<bdi>${esc(p.name)}</bdi><b dir="ltr">+${num(p.gain)}</b></div>`).join('')}</div>
   <p>${r===5?'التتويج':'الجولة الجاية'} بعد <strong class="time"></strong></p></div>`
 }else if(g.phase==='final'){
  content=`<div class="podium pop"><h1>بطل الغطس .. ${esc(order[0].name)}!</h1>
  <div class="winners" dir="ltr">${[1,0,2].filter(i=>order[i]).map(i=>`<div class="win place${i}">${face(order[i].av)}<div dir="rtl"><b>${num(i+1)}</b><bdi>${esc(order[i].name)}</bdi>${num(order[i].score)} نقطة</div></div>`).join('')}</div>
  ${g.award?`<em>جائزة أكبر طرطشة　${esc(g.award.name)}</em>`:''}
  <div class="again">${button('start','مرّة ثانية')+button('back','المجلس','chip')}</div></div>`
 }
 root.innerHTML=`<section class="stage ${g.live||g.phase==='replay'?'active':''} ${solo?'local':''} ${g.phase}" style="--road:url('${src('arena'+r)}')">
 ${plate(true)}<nav>${button('home','⌂','tool','الرئيسية')}${speaker()}</nav>
 ${content}<div id="queued"></div></section>`
 if(g.live||g.phase==='replay'){
  if(!pool)pool=new Pool()
  $('.stage').prepend(pool.canvas)
  if(g.live)document.querySelectorAll('.lane').forEach((el,i)=>g.players[i].ui={
   el,marker:el.querySelector('.meter b'),zone:el.querySelector('.meter i'),mark:el.querySelector('.mark'),score:el.querySelector('strong')})
 }
}
function txt(el,t){if(el&&el.textContent!==t)el.textContent=t}
function draw(){
 const key=g.phase+g.round+g.players.map(p=>p.id+'-'+p.av+(g.phase==='lobby'?p.off:'')).join()
 if(key!==mode){release();mode=key;g.phase==='lobby'?lobby():scene();qr()}
 if(g.phase==='lobby')return
 txt($('.time'),num(g.left))
 let q=g.queue.map(p=>p.name).join('، ')
 txt($('#queued'),q?q+(g.round===5?' · المباراة الجاية':' · الجولة الجاية'):'')
 if(g.phase==='replay'){
  pool.draw(g);$('.judges').classList.toggle('show',g.t>2.53);$('.clipText').classList.toggle('show',g.t>2.53)
  return
 }
 if(!g.live)return
 pool.draw(g)
 pool.canvas.style.transform=g.shake>0?'translateY('+Math.sin(g.t*95)*4+'px)':''
 txt($('#jump'),'غطسة '+num(g.jump+1)+' من ٥')
 txt($('#announce'),g.called?g.msg:g.air<0?'استعدّوا!':g.gust?(g.gust>0?'هوا سريع!':'هوا عكسي!'):g.round===4?'راقب الموج':g.round===5?'نقاط مضاعفة ×٢':g.air<.85?'تشقلب!':'')
 for(const p of g.players){
  const a=p.ui,good=green(p)
  a.el.classList.toggle('good',good&&!p.land)
  a.el.classList.toggle('bad',!!p.land?.flop)
  a.marker.style.left=((p.turn+p.omega*.037)%1*100)+'%'
  a.zone.style.width=p.help?'14.4%':'10.4%'
  txt(a.score,num(p.score))
  txt(a.mark,p.land?(p.land.flop?p.land.title:'+'+num(p.land.points)):p.off?'تلقائي':g.air<0?(p.help?'فرصة أكبر':''):good?'ممتاز!':p.turn>=1?num(p.turn)+' ↻':'')
 }
}
function effect(k,p){
 if(k==='slap'&&p?.land?.flop&&p.turn<.25)k='splash'
 sound(k)
 if(p?.id==='local')buzz(k==='slap'?[100,40,80]:30)
 if(k==='final'){
  for(let j=0;j<72;j++){
   let s=document.createElement('i');s.className='spark'
   s.style.cssText=`left:${Math.random()*100}%;background:${colors[j%8]}`
   document.body.append(s)
   s.animate?.([{transform:'translateY(-4vh)'},{transform:`translate(${Math.random()*22-11}vw,105vh) rotate(570deg)`,opacity:.4}],{duration:2700+Math.random()*1800})
   setTimeout(()=>s.remove(),4700)
  }
 }
}

function tv(){
 g=new Game(effect);window.__dive=g;draw()
 if(!offline)new Screen(g,(k,c)=>{if(c)code=c;online=k!=='down';qr()})
 let last=performance.now(),acc=0
 function loop(now){
  acc+=Math.min(.15,(now-last)/1000);last=now
  while(acc>=1/60){g.tick(1/60);acc-=1/60}
  draw();requestAnimationFrame(loop)
 }
 requestAnimationFrame(loop)
}
let lastEvent=-1
function status(state){
 if(state==='gone'){keep('key.'+code,null);entry('انتهت الغرفة، أدخل الرمز من جديد')}
 txt($('#status'),state==='up'?'متصل':'نعيد الاتصال…')
}
function entry(error=''){
 root.innerHTML=`<section class="join"><form class="paper"><h1>ادخل الغرفة</h1><label for="letters">اكتب رمز التلفزيون</label>
 <input autocomplete="off" id="letters" autocapitalize="characters" required minlength="4" maxlength="4" dir="ltr" value="${code}" placeholder="ABCD">
 <small>${error}</small><button class="btn">دخول</button><a class="plain" href="./">الشاشة الرئيسية</a></form></section>`
 const input=$('#letters');input.oninput=()=>input.value=input.value.toUpperCase().replace(/[^A-Z]/g,'')
 $('form').onsubmit=e=>{e.preventDefault();if(input.value.length===4)location.href='?join='+input.value+loc}
}
function connect(client,key){
 me=key;room={key,code};root.innerHTML='<div class="busy">نجهّز يد التحكم…</div>'
 wire=new Handset(client,padFrame,status)
}
function padFrame(f){
 const p=f.players?.find(p=>p.id===me)
 if(!p)return
 const phase=p.waiting?'wait':f.phase
 const key=phase+f.phase+f.round+p.av
 if(mode!==key){
  release();mode=key
  const content={
   lobby:'<div class="box"><h1>جاهز للغطس؟</h1><p>اضغط للشقلبة وارفع عند الأخضر</p>'+bots()+'</div>'+button('start','ابدأ المباراة'),
   ready:'<div class="box"><h1>'+rounds[f.round]+'</h1><p>جهّز إبهامك وطالع التلفزيون</p><strong class="time"></strong></div>',
   wait:'<div class="box"><h2>حجزنا لك مكان</h2><p>'+(f.round===5?'تدخل مع بداية المباراة الجاية':'تدخل مع بداية الجولة الجاية')+'</p></div>'+(f.phase==='final'?button('start','مباراة جديدة'):''),
   race:'<div class="rank"><b id="rank"></b><span id="state"></span></div>'+controls(),
   replay:'<div class="box"><h2>إعادة بطيئة</h2><p>طالع التلفزيون!</p></div>',
   result:'<div class="box"><h1 id="rank"></h1><p id="state"></p><strong class="time"></strong></div>',
   final:'<div class="box"><h1 id="rank"></h1><p id="state"></p></div>'+button('start','العب مرّة ثانية')
  }[phase]
  root.innerHTML=`<section class="pad" style="--color:${colors[p.av]}"><header>${face(p.av)}<div><strong>${esc(p.name)}</strong><small><span id="status">متصل</span> · <bdi>${code}</bdi></small></div>
   ${phase==='lobby'?button('exit','×','tool','خروج'):button('home','⌂','tool','الرئيسية')}</header>
   ${content}<footer>${phase==='race'?'اضغط باستمرار وارفع عند الأخضر':'خلك متابع التلفزيون'}</footer></section>`
  if(phase==='race'||phase==='final')buzz([70,40,100])
 }
 if(phase==='lobby')count(f.players)
 txt($('#rank'),'المركز '+num(p.rank));txt($('.time'),num(f.time))
 txt($('#state'),phase==='race'?p.state:phase==='result'?'كسبت '+num(p.gain)+' نقطة':'مجموعك '+num(p.score)+' نقطة')
 if(lastEvent!==-1&&p.events!==lastEvent)buzz(p.event==='slap'?[100,40,80]:p.event==='perfect'?[60,40,65]:p.event==='flip'?15:42)
 lastEvent=p.events
}
async function phone(value){
 document.body.classList.add('phone')
 document.body.insertAdjacentHTML('beforeend','<div id="rotate">↻　خلّ الجوال بالطول</div>')
 code=value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,4)
 if(code.length!==4)return entry()
 root.innerHTML='<div class="busy">نتصل بالغرفة…</div>'
 const key=read('key.'+code)||token();keep('key.'+code,key)
 let client
 try{client=await connectPad(code,key)}catch{return entry('تأكد من رمز التلفزيون')}
 let seen=false,joining=false
 const timer=setTimeout(()=>{if(!seen){client.close?.();entry('تأكد من رمز التلفزيون')}},12000)
 client.on('data',m=>{
  if(!m||wire)return
  if(m.t==='err'){joining=false;const b=$('.btn');if(b)b.disabled=false;txt($('small'),({full:'الغرفة مكتملة',taken:'الشخصية مأخوذة، اختر غيرها',name:'اكتب اسمك بحروف أو أرقام'})[m.e]||'تعذّر الاتصال. حاول ثانية');return}
  if(m.t==='joined'){joining=false;clearTimeout(timer);connect(client,key);return}
  if(m.t!=='frame'||!m.f)return
  const f=m.f
  if((f.players||[]).some(p=>p.id===key)){seen=true;clearTimeout(timer);connect(client,key);padFrame(f);return}
  const taken=(f.players||[]).filter(p=>!p.bot).map(p=>p.av)
  if(seen){document.querySelectorAll('[data-av]').forEach(b=>b.disabled=taken.includes(+b.dataset.av));return}
  seen=true;clearTimeout(timer)
  if(taken.length===8)return entry('الغرفة مكتملة')
  root.innerHTML=`<section class="join"><form class="paper"><em>غرفة <bdi>${code}</bdi></em>
   <label for="nick">وش اسمك؟</label><input id="nick" dir="auto" required maxlength="14" autocomplete="off" placeholder="اسم اللاعب" value="${esc(read('name')||'')}">
   <label>اختر شخصيتك</label><div class="avatars">${names.map((n,i)=>`<button type="button" data-av="${i}" ${taken.includes(i)?'disabled':''}>${face(i)}${n}</button>`).join('')}</div>
   <small>${!f.phase||f.phase==='lobby'?'':f.round===5?'بتلعب من المباراة الجاية':'بتلعب من الجولة الجاية'}</small>
   <button class="btn">يلا ندخل ←</button><a class="plain" href="?join=">تغيير رمز الغرفة</a></form></section>`
  let av=names.findIndex((_,i)=>!taken.includes(i))
  function select(i){av=i;document.querySelectorAll('[data-av]').forEach(b=>b.classList.toggle('chosen',+b.dataset.av===av))}
  document.querySelectorAll('[data-av]').forEach(b=>b.onclick=()=>select(+b.dataset.av));select(av)
  $('form').onsubmit=e=>{
   e.preventDefault();const name=$('#nick').value.trim()
   if(!name||joining)return
   joining=true;$('.btn').disabled=true;keep('name',name)
   client.send({t:'join',name,av})
   setTimeout(()=>{if(joining&&!wire){joining=false;$('.btn').disabled=false;txt($('small'),'تعذّر الاتصال. حاول ثانية')}},6000)
  }
 })
}
const query=new URLSearchParams(location.search)
const pad=!offline&&query.has('join')
try{if(pad||sessionStorage.getItem('diveSplash'))$('#intro')?.remove();else sessionStorage.setItem('diveSplash','1')}catch{}
if(pad)phone(query.get('join'));else tv()
