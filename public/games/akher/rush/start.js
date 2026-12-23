import {Game,names,colors,rounds,tips,items} from './game.js?v=1'
import {arena,src} from './arena.js?v=1'
import QR from './qr.js?v=1'
import {Screen,Handset,connectPad,token,parse,read,keep} from './network.js?v=1'
const loc=new URLSearchParams(location.search).has('local')?'&local=1':''
const $=s=>document.querySelector(s),root=$('#game'),offline=!!window.OFFLINE
const num=n=>Math.floor(n).toLocaleString('ar-SA',{useGrouping:false})
const esc=s=>String(s).replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';')
const img=(k,cls='',alt='')=>`<img draggable="false" src="${src(k)}" class="${cls}" alt="${alt}">`
const face=i=>`<span class="face" style="background:${colors[i]}">${img('p'+i,'',names[i])}</span>`
const button=(id,s,cls='btn',title='')=>`<button type="button" data-act="${id}" class="${cls}" title="${title||s}">${s}</button>`
const bots=()=>`<div class="bots">البوتات<div dir="ltr">${button('less','−','tool','حذف بوت')}<b id="nb"></b>${button('more','+','tool','إضافة بوت')}</div></div>`
function count(players){
 let n=players.filter(p=>p.bot).length
 $('#nb').textContent=num(n);$('[data-act=less]').disabled=!n;$('[data-act=more]').disabled=n===7||players.length===8
}
let g,wire,me,room,mode='',voices={},ctx,master,muted=read('muted'),lastSound={},lock
const buzz=t=>{try{navigator.vibrate?.(t)}catch{}}
function sound(n){
 if(!ctx||!voices[n]||ctx.currentTime-(lastSound[n]??-5)<.12)return
 lastSound[n]=ctx.currentTime
 const s=ctx.createBufferSource(),v=ctx.createGain()
 s.buffer=voices[n];s.loop=n==='rush';v.gain.value=s.loop ? .35:['tap','select'].includes(n)?.35:.79
 s.connect(v);v.connect(master);s.start()
}
function unlock(){
 if(!g||muted)return
 try{
 if(ctx){ctx.resume().catch(()=>{});return}
 ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.connect(ctx.destination)
 for(const n of 'rush arrival ready choose pull prize tap click select alert bump jump safe cash lose sale result final'.split(' ')){
  fetch(window.AUDIO?.[n]||new URL('../audio/'+n+'.wav',import.meta.url).href).then(r=>r.arrayBuffer()).then(a=>ctx.decodeAudioData(a)).then(b=>{voices[n]=b;if(n==='rush')sound(n)}).catch(()=>{})
 }
 }catch{}
}
async function wake(){try{if(!lock||lock.released)lock=await navigator.wakeLock?.request('screen')}catch{}}
const controls=f=>f.phase==='choose'?(f.sale?'<div class="note">الكل على الذهبية!</div>':'<div class="keys pick" dir="ltr">'+button('left','← يسار','left')+button('right','يمين →','right')+'</div>'):f.phase==='pull'?'<div class="keys tug">'+button('pull','شدّي!','pullBtn')+(f.cart?button('jump','اقفزي','jumpBtn'):'')+'</div>':''
function send(act){if(wire)wire.send(act);else g?.control(['left','right','pull','jump'].includes(act)?'local':'tv',act)}
function txt(el,t){if(el&&el.textContent!==t)el.textContent=t}
for(const ev of ['gesturestart','contextmenu','touchmove'])document.addEventListener(ev,e=>{if(!e.target.closest('input,dialog,.join,.lobby'))e.preventDefault()},{passive:false})
document.addEventListener('pointerdown',e=>{
 if(!e.target.closest('[data-act=sound]'))unlock()
 wake()
 const a=e.target.closest('.keys button')?.dataset.act
 if(a){e.preventDefault();send(a);buzz(15)}
})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()})
window.addEventListener('keydown',e=>{
 if(e.repeat||$('dialog[open]')||!g)return
 unlock()
 if(e.code==='Enter'&&e.target===document.body)send('start')
 let act={Space:'pull',ArrowUp:'jump',ArrowLeft:'left',ArrowRight:'right'}[e.code]
 if(act&&$('.keys')){e.preventDefault();send(act)}
})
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
 if(a==='home')dialog('<h2>نرجع للبداية؟</h2><p>بتنتهي المباراة للجميع وتبدأ النقاط من الصفر.</p>','نرجع',()=>send('home'))
 if(a==='back')send('home')
 if(['pull','jump','left','right'].includes(a)&&!e.detail)send(a)
 if(a==='help')dialog(face(0)+'<h2>مين يخطف آخر حبّة؟</h2><p>شوفي القطعتين على التلفزيون واختاري يمين أو يسار. تقدرين تغيّرين رأيك قبل ما يبدأ الشدّ.</p><p>اضغطي «شدّي» بسرعة. أعلى قوّة تخطف القطعة ونقاطها. لو كنتِ لحالك في الجهة تكفي ضغطة وحدة.</p><p>عند تنبيه العربة اضغطي «اقفزي» فورًا. عندك قفزة وحدة والصدمة تنقص ٣ من قوّتك. آخر عرض يجمع الكل على الذهبية!</p><p>٦ جولات. بالكيبورد اختاري بالسهمين، المسافة للشدّ والسهم فوق للقفز.</p>')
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
 const lineup=g.humans.length?g.players:[{av:g.players.some(p=>!p.av)?g.free(g.players):0,name:'أنتِ'},...g.players]
 root.innerHTML=`<section class="lobby">
 <div class="poster">${img('poster','','آخر حبّة!')}<nav>${speaker()}${document.fullscreenEnabled?button('full','⛶','tool','ملء الشاشة'):''}${button('help','كيف نلعب؟','chip')}</nav></div>
 <div class="counter"><div class="ticket"><h1>${offline?'جاهزة للهجوم؟':'ادخلي السباق'}</h1>
 ${offline?'<div class="solo">'+img('g0')+'<p>اختاري جهة وشدّي بسرعة!</p></div>':plate(false)+'<a class="plain" href="?join=">دخول برمز الغرفة</a>'}
 <hr><div class="bots">المتسوّقات <small dir="ltr">${num(lineup.length)} / ٨</small></div>
 <div class="people ${lineup.length>4?'many':''}">${lineup.map(p=>`<div><div>${face(p.av)}${p.bot?'<i>بوت</i>':p.off?'<i>غائبة</i>':''}</div><bdi>${esc(p.name)}</bdi></div>`).join('')}</div>
 ${bots()}${button('start',(g.humans.length?'ابدئي السباق':'العبـي الآن')+'　←')}</div></div></section>`
 count(g.players)
}
function scene(){
 const local=g.player('local'),r=g.round,order=g.order
 let html=''
 if(g.phase==='ready'){
  html=`<div class="card">${img('g'+[0,8,6,4,8,7][r],'big')}<em>الجولة ${num(r+1)} من ٦</em><h1>${rounds[r]}</h1><p>${tips[r]}</p><strong class="time"></strong></div>`
 }else if(g.live){
  html=`<div class="top"><small>جولة ${num(r+1)} من ٦　 ·　 عرض ${num(g.index+1)} من ٧</small><h2 id="cue"></h2><div class="clock"></div></div>
  <div class="goods">${g.goods.map((it,i)=>`<div>${g.sale?'خصم ٩٩٪':i?'يمين':'يسار'}　${items[it.id]} <b>${it.id===6&&g.phase!=='prize'?'؟':'+'+num(it.value)}</b></div>`).join('')}</div>
  <canvas id="arena"></canvas><div class="standings">${g.players.map(p=>`<div style="--c:${colors[p.av]}">${face(p.av)}<bdi>${esc(p.name)}</bdi><b>${num(p.score)}</b></div>`).join('')}</div>
  <div class="bottom">${local?controls(g):''}<div id="call"></div></div>`
 }else if(g.phase==='result'){
  html=`<div class="card result"><em>نتيجة الجولة ${num(r+1)}</em><h1>${esc(order[0].name)} في الصدارة!</h1>
  <div class="table">${order.map(q=>`<div>${face(q.av)}<bdi>${esc(q.name)}</bdi><b>+${num(q.gain)}</b><small>المجموع ${num(q.score)}</small></div>`).join('')}</div><strong class="time"></strong></div>`
 }else{
  html=`<div class="card finals"><em>بطلة المول</em><h1>${esc(order[0].name)}</h1><div class="podium">
   ${[1,0,2].filter(i=>order[i]).map(i=>`<div class="pos${i}">${face(order[i].av)}<bdi>${esc(order[i].name)}</bdi><b>${num(order[i].score)}</b><strong>${num(i+1)}</strong></div>`).join('')}</div>
   <p>خطفَت ${num(order[0].wins)} قطعة!</p>
   ${button('start','سباق جديد')+button('back','العودة للبداية','plain')}</div>`
 }
 root.innerHTML=`<section class="show ${g.phase} ${g.sale&&g.live?'gold':''}" style="--color:${colors[local?.av||0]};background-image:url('${src('mall')}')">
 ${plate(true)}<nav>${button('home','⌂','tool','الرئيسية')}${speaker()}</nav>${html}</section>`
}
function effect(k,p){
 if(k==='choose'&&g.sale)k='sale'
 if(k==='bump')$('#arena')?.animate?.([{translate:'-1% 0'},{translate:'1% 0'},{translate:'0 0'}],{duration:160,iterations:2})
 if((k==='prize'&&g.sale)||k==='final'||k==='sale')confetti()
 if(!p?.bot||k==='bump')sound(k)
}
function confetti(){
 const a=document.createElement('div');a.className='confetti'
 a.innerHTML=Array.from({length:42},(_,i)=>`<i style="left:${Math.random()*99}%;animation-delay:${Math.random()*1.5}s;color:${colors[i%8]}">✦</i>`).join('')
 document.body.append(a);setTimeout(()=>a.remove(),4500)
}
let stamp='',lastPaint=0
function draw(){
 const key=g.phase+g.round+g.index+g.players.map(q=>q.id+q.av+(g.phase==='lobby'?q.off:'')).join('/')
 if(key!==stamp){
  stamp=key
  if(g.phase==='lobby')lobby();else scene()
  qr()
 }
 if(g.phase==='lobby')return
 txt($('.time'),num(g.left))
 if(!g.live)return
 const local=g.player('local'),now=performance.now(),pull=g.phase==='pull',alert=pull&&g.warned&&!g.crashed
 let msg=g.phase==='choose'?(g.sale?'هجووووم!':'اختاري جهة!'):pull?alert?'عربة! اقفزي الآن!':'شدّي بسرعة!':'مين خطفها؟'
 txt($('#cue'),msg)
 $('.top').classList.toggle('danger',alert)
 $('.clock').style.transform='scaleX('+Math.max(0,1-g.t/g.duration)+')'
 if(local)highlight(local,alert)
 const wins=g.players.filter(p=>p.win)
 const commentary=g.phase==='prize'?(wins.length?wins.map(p=>p.name+' خطفت '+items[g.goods[p.side].id]).join('　✦　'):'راحت عليكم!'):local?'':g.phase==='choose'?'اختاري من الجوال':alert?'اقفزي!':g.crashed?'كمّلي الشد!':'اضغطي شدّي أكثر من مرّة'
 txt($('#call'),commentary)
 if(now-lastPaint<16)return
 arena($('#arena'),g,Math.min(.1,(now-lastPaint)/1000));lastPaint=now
}
function highlight(p,warn){
 $('.left')?.classList.toggle('selected',p.side===0)
 $('.right')?.classList.toggle('selected',p.side===1)
 const j=$('.jumpBtn')
 if(j){j.disabled=p.jumped;j.classList.toggle('warning',warn&&!p.jumped);txt(j,p.jumped?'قفزتِ':warn?'اقفزي الآن!':'اقفزي')}
}
function tv(){
 g=new Game(effect);window.__game=g;draw()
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
 const key=phase+f.phase+f.serial+p.av+f.round
 if(mode!==key){
  mode=key
  const content={
   lobby:'<div class="box"><h1>جاهزة للزحمة؟</h1><p>اختاري جهة، ثم اضغطي شدّي بسرعة!</p>'+bots()+'</div>'+button('start','ابدئي السباق'),
   ready:'<div class="box"><h1>'+rounds[f.round]+'</h1><p>'+tips[f.round]+'</p><strong class="time"></strong></div>',
   wait:'<div class="box"><h2>حجزنا لك مكان</h2><p>'+(f.round===5?'تدخلين مع بداية المباراة الجاية':'تدخلين مع بداية الجولة الجاية')+'</p></div>'+(f.phase==='final'?button('start','مباراة جديدة'):''),
   prize:'<div class="box"><h1 id="state"></h1><h2>+'+num(p.prize)+'</h2></div>',
   result:'<div class="box"><h1 id="rank"></h1><p id="state"></p><strong class="time"></strong></div>',
   final:'<div class="box"><h1 id="rank"></h1><p id="state"></p></div>'+button('start','سباق جديد')
  }[phase]||'<div class="rank"><b id="rank"></b><span id="state"></span></div>'+controls(f)
  root.innerHTML=`<section class="pad" style="--color:${colors[p.av]}"><header>${face(p.av)}<div><strong>${esc(p.name)}</strong><small><span id="status">متصل</span> · <bdi>${code}</bdi></small></div>
   ${phase==='lobby'?button('exit','×','tool','خروج'):button('home','⌂','tool','الرئيسية')}</header>
   ${content}<footer>${phase==='pull'?'اضغطي بسرعة أكثر من مرّة':'تابعي التلفزيون'}</footer></section>`
  if(['pull','final'].includes(phase))buzz([50,20,50])
 }
 if(phase==='lobby')count(f.players)
 highlight(p,f.alert)
 txt($('#rank'),'المركز '+num(p.rank));txt($('.time'),num(f.time))
 txt($('#state'),phase==='pull'?'قوّتك '+num(p.power)+(p.boost?'　دفعة +'+num(p.boost):''):phase==='result'?'كسبتِ '+num(p.gain)+' نقطة':phase==='final'?'مجموعك '+num(p.score)+' نقطة':p.state)
 if(f.alert&&!warned)buzz([60,40,60])
 warned=!!f.alert
 if(lastEvent!==-1&&p.events!==lastEvent)buzz(['bump','cash'].includes(p.event)?[100,40,80]:35)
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
   <label for="nick">وش اسمك؟</label><input id="nick" dir="auto" required maxlength="14" autocomplete="off" placeholder="اسمك" value="${esc(read('name')||'')}">
   <label>اختاري شخصيتك</label><div class="avatars">${names.map((n,i)=>`<button type="button" data-av="${i}" ${taken.includes(i)?'disabled':''}>${face(i)}${n}</button>`).join('')}</div>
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
try{if(pad||sessionStorage.getItem('habbaSplash'))$('#intro')?.remove();else sessionStorage.setItem('habbaSplash','1')}catch{}
if(pad)phone(query.get('join'));else tv()



