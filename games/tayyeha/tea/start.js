import {Game,names,colors,rounds,tips} from './game.js?v=1'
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
const controls=()=>'<div class="arrows" dir="ltr"><button data-dir="-1"><b>←</b>يسار</button><button data-dir="1"><b>→</b>يمين</button></div>'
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
 s.buffer=voices[n];s.loop=n==='souk';v.gain.value=s.loop?.36:['refill','streak'].includes(n)?.35:.79
 s.connect(v);v.connect(master);s.start()
}
function unlock(){
 if(!g||muted)return
 try{
 if(ctx){ctx.resume().catch(()=>{});return}
 ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.connect(ctx.destination)
 for(const n of 'souk arrival ready race tick save g streak warning refill double result final drop w b c click'.split(' ')){
  fetch(window.AUDIO?.[n]||new URL('../audio/'+n+'.wav',import.meta.url).href).then(r=>r.arrayBuffer()).then(a=>ctx.decodeAudioData(a)).then(b=>{voices[n]=b;if(n==='souk')sound(n)}).catch(()=>{})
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
 let d={ArrowLeft:-1,ArrowRight:1,KeyA:-1,KeyD:1}[e.code]
 if(d&&$('.arrows')){e.preventDefault();taps.set(e.code,d);steer()}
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
 if(a==='help')dialog(img('pot','guide')+'<h2>كيف تلعب؟</h2><p>'+(offline?'العب بالأسهم أو باللمس.':'امسح الرمز بالجوال واختر شخصيتك، أو العب هنا بالأسهم.')+'</p><p>إذا راح الكوب يمين اضغط يسار، وارفع إصبعك لما يرجع فوق العلامة الخضراء.</p><p>ثبّته بالنص وقت هديّة البرّاد عشان تكسب ٢٤ نقطة. آخر عشر ثواني بدبل النقاط!</p>')
 if(a==='sound'){muted=ctx?!muted:false;keep('muted',muted);unlock();if(master)master.gain.value=muted?0:1;b.outerHTML=speaker()}
 if(a==='full')try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}
 if(a==='exit')dialog('<h2>تطلع من الغرفة؟</h2>','خروج',()=>{wire?.leave();keep('key.'+code,null);setTimeout(()=>{wire?.close();location.replace('?join='+loc)},250)})
})
let code='',online=false
const plate=mini=>offline?'':`<div class="plate ${mini?'mini':''}" dir="ltr"><canvas id="qr" aria-label="رمز دخول الجوال"></canvas><div>رمز الغرفة<a id="code" target="_blank" rel="noopener" dir="ltr">····</a><small id="net"></small></div></div>`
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
 const c=canvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#042f2d'
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.modules[i][j])c.fillRect(j*k+4*k,i*k+4*k,k,k)
 canvas.dataset.done=code
}
function lobby(){
 const lineup=g.humans.length?g.players:[{av:g.players.some(p=>!p.av)?g.free(g.players):0,name:'أنت'},...g.players]
 root.innerHTML=`<section class="lobby">
 <div class="poster">${img('poster','','لا تطيّحها!')}<nav>${speaker()}${document.fullscreenEnabled?button('full','⛶','tool','ملء الشاشة'):''}${button('help','طريقة اللعب ؟','chip')}</nav></div>
 <div class="counter"><div class="paper ticket"><h1>${offline?'سباق الشاي':'امسح بجوالك'}</h1>
 ${offline?'<div class="solo">'+img('glass')+'وازن كوبك<br>بزرّين بس!</div>':plate(false)+'<a class="plain" href="?join=">عندك رمز؟ ادخل غرفة</a>'}
 <hr><div class="bots">اللاعبون <small dir="ltr">${num(lineup.length)} من ٨</small></div>
 <div class="people ${lineup.length>4?'many':''}">${lineup.map(p=>`<div><div>${face(p.av)}${p.bot?'<i>بوت</i>':p.off?'<i>غائب</i>':''}</div><bdi>${esc(p.name)}</bdi></div>`).join('')}</div>
 ${bots()}${button('start',(g.humans.length?'ابدأ المباراة':offline?'ابدأ السباق':'العب هنا')+'　←')}</div></div></section>`
 count(g.players)
}
function scene(){
 const r=g.round,solo=g.player('local')
 let content=''
 if(g.phase==='ready')content=`<div class="card paper">${img('pot','pot')}<em>الجولة ${num(r+1)} من ٦</em><h1>${rounds[r]}</h1><p>${tips[r]}</p><strong class="time"></strong></div>`
 if(g.live){
  const n=g.players.length,cols=n>4?Math.ceil(n/2):n
  content=`<div class="clock"><b class="time"></b><progress max="50"></progress></div><em id="warn"></em>
   <div id="track" style="--cols:${cols};--rows:${Math.ceil(n/cols)};--small:${Math.min(2,n)};--lines:${Math.ceil(n/2)}">
   ${g.players.map(p=>`<div class="cell"><div class="runner" style="--color:${colors[p.av]}">
    <div class="body">${img('p'+p.av)}<div class="tray">${img('tray')}<div class="cup">${img('glass')}</div></div></div>
    <div class="label"><b></b><bdi>${esc(p.name)}</bdi><strong></strong></div><span class="note"></span></div></div>`).join('')}</div>
   <div id="shout"></div>${solo?controls():''}`
 }else if(g.phase==='result'){
  const sorted=g.players.slice().sort((a,b)=>b.gain-a.gain||a.spills-b.spills)
  content=`<div class="paper card result"><em>نتائج الجولة ${num(r+1)}</em><h2>${esc(sorted[0].name)} كسب الجولة!</h2><div class="ranking ${sorted.length>4?'pair':''}">
   ${sorted.map((p,i)=>`<div>${num(i+1)} ${face(p.av)}<bdi>${esc(p.name)}</bdi><b dir="ltr">+${num(p.gain)}</b></div>`).join('')}</div>
   <p>${r===5?'التتويج':'الجولة الجاية'} بعد <strong class="time"></strong></p></div>`
 }else if(g.phase==='final'){
  const order=g.order
  content=`<div class="podium"><h1>${img('trophy')}${esc(order[0].name)} بطل الشاي!</h1><div class="winners" dir="ltr">
  ${[1,0,2].filter(i=>order[i]).map(i=>`<div class="win place${i}">${img('p'+order[i].av)}<div dir="rtl"><b>${num(i+1)}</b><bdi>${esc(order[i].name)}</bdi>${num(order[i].score)} نقطة</div></div>`).join('')}</div>
  <div class="again">${button('start','مرّة ثانية')+button('back','المجلس','chip')}</div></div>`
 }
 root.innerHTML=`<section class="stage ${g.live?'running':''} ${solo?'local':''}" style="--road:url('${src('road'+r%3)}')">
 ${plate(true)}<nav>${button('home','⌂','tool','الرئيسية')}${speaker()}${g.live?'<span class="chip">جولة '+num(r+1)+' / ٦</span>':''}</nav>
 ${content}<div id="queued"></div></section>`
 if(g.live)document.querySelectorAll('.runner').forEach((el,i)=>{
  g.players[i].ui={el,body:el.querySelector('.body'),tray:el.querySelector('.tray'),cup:el.querySelector('.cup'),rank:el.querySelector('b'),score:el.querySelector('strong'),note:el.querySelector('.note')}
 })
}
function txt(el,t){if(el&&el.textContent!==t)el.textContent=t}
function draw(){
 const key=g.phase+g.round+g.players.map(p=>p.id+'-'+p.av+(g.phase==='lobby'?p.off:'')).join()
 if(key!==mode){release();mode=key;g.phase==='lobby'?lobby():scene();qr()}
 if(g.phase==='lobby')return
 txt($('.time'),num(g.left))
 let q=g.queue.map(p=>p.name).join('، ')
 txt($('#queued'),q?q+(g.round===5?' · المباراة الجاية':' · الجولة الجاية'):'')
 if(!g.live)return
 const t=g.t,h=g.h,order=g.order
 $('progress').value=50-t
 $('.clock').classList.toggle('double',t>=40)
 const arrow=h?.side===1?' →':' ←'
 txt($('#warn'),h?({w:'هبّة هوا'+arrow,b:'مطبّ'+arrow,c:'زحمة! انتبه للخبطة',g:'هديّة البرّاد! ثبّت الكوب بالنص'})[h.kind]:t<3?'اضغط عكس ميل الكوب':t>=40?'دبل النقاط ×٢':'')
 txt($('#shout'),g.msgTime>0?g.msg:'')
 $('#track').style.transform=g.shake>0?'translate('+Math.sin(t*110)*5+'px,'+Math.cos(t*95)*6+'px)':''
 for(const [i,p] of g.players.entries()){
  const a=p.ui,beat=Math.sin(t*10.65+i*1.6),jump=Math.sin(Math.max(p.jump,0)*Math.PI/.48)
  const hit=h?.kind==='c'&&(i===h.pair||i===h.pair+1)?(i===h.pair?1:-1)*Math.max(0,1-Math.abs(h.age-1.65)*1.95)*21:0
  a.body.style.transform=`translate(${hit+beat*2}%,${-4*Math.abs(beat)-jump*12}%) rotate(${beat*1.55}deg)`
  a.tray.style.transform=`rotate(${p.roll*1.94}deg)`
  const f=p.fall>0?1.7-p.fall:0
  a.cup.style.transform=`translate(${p.x*(191+140*f)}%,${f*f*740-jump*14}%) rotate(${p.v*3+f*p.x*390}deg)`
  a.cup.style.opacity=Math.max(0,1-f*1.82)
  a.cup.classList.toggle('danger',Math.abs(p.x)>.73)
  txt(a.rank,num(order.indexOf(p)+1));txt(a.score,num(p.score))
  txt(a.note,p.fall>0?'نصبّ لك!':p.flash>0?p.event==='gift'?'هديّة!':'ثابت!':p.off?'تلقائي':p.help?'دفعة +٢٥٪':'')
 }
}
function effect(k,p){
 sound(k)
 if(['streak','drop','gift','save','final'].includes(k)){
  if(p?.id==='local')buzz(k==='drop'?[100,50,80]:30)
  const el=p?.ui?.el||root
  for(let j=0;j<(p?10:52);j++){
   let s=document.createElement('i');s.className='spark'
   s.style.cssText=`left:${p?50:Math.random()*100}%;top:${p?18:-2}%;background:${k==='drop'?'#b74810':colors[j%8]}`
   el.append(s)
   const x=(Math.random()-.5)*24
   s.animate?.([{transform:'translate(0,0)'},{transform:`translate(${x*.52}vmin,${p?-8:42}vmin) rotate(90deg)`},{transform:`translate(${x}vmin,${p?19:104}vmin) rotate(280deg)`,opacity:0}],{duration:p?740:2500+Math.random()*1100})
   setTimeout(()=>s.remove(),p?800:3800)
  }
 }
}
function tv(){
 g=new Game(effect);window.__tea=g;draw()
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
   lobby:'<div class="box"><h1>جاهز للسباق؟</h1><p>طالع التلفزيون ووازن الكوب</p>'+bots()+'</div>'+button('start','ابدأ المباراة'),
   ready:'<div class="box"><h1>'+rounds[f.round]+'</h1><p>جهّز إبهامك وطالع التلفزيون</p><strong class="time"></strong></div>',
   wait:'<div class="box"><h2>حجزنا لك مكان</h2><p>'+(f.round===5?'تدخل مع بداية المباراة الجاية':'تدخل مع بداية الجولة الجاية')+'</p></div>'+(f.phase==='final'?button('start','مباراة جديدة'):''),
   race:'<div class="rank"><b id="rank"></b><span id="state"></span></div>'+controls(),
   result:'<div class="box"><h1 id="rank"></h1><p id="state"></p><strong class="time"></strong></div>',
   final:'<div class="box"><h1 id="rank"></h1><p id="state"></p></div>'+button('start','العب مرّة ثانية')
  }[phase]
  root.innerHTML=`<section class="pad" style="--color:${colors[p.av]}"><header>${face(p.av)}<div><strong>${esc(p.name)}</strong><small><span id="status">متصل</span> · <bdi>${code}</bdi></small></div>
   ${phase==='lobby'?button('exit','×','tool','خروج'):button('home','⌂','tool','الرئيسية')}</header>
   ${content}<footer>${phase==='race'?'اضغط عكس ميل الكوب':'خلك متابع التلفزيون'}</footer></section>`
  if(phase==='race'||phase==='final')buzz([70,40,100])
 }
 if(phase==='lobby')count(f.players)
 txt($('#rank'),'المركز '+num(p.rank));txt($('.time'),num(f.time))
 txt($('#state'),phase==='race'?p.state:phase==='result'?'كسبت '+num(p.gain)+' نقطة':'مجموعك '+num(p.score)+' نقطة')
 if(lastEvent!==-1&&p.events!==lastEvent)buzz(p.event==='drop'?[100,40,80]:35)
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
try{if(pad||sessionStorage.getItem('teaSplash'))$('#intro')?.remove();else sessionStorage.setItem('teaSplash','1')}catch{}
if(pad)phone(query.get('join'));else tv()
