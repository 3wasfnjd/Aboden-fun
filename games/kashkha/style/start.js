import {Game} from './game.js?v=1'
import {names,colors,rounds,short,types,closet,seconds,tones,matches,score} from './closet.js?v=1'
import {models,item,photo,src} from './show.js?v=1'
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
 s.buffer=voices[n];s.loop=n==='catwalk';v.gain.value=s.loop ? .35:['move','take'].includes(n)?.35:.79
 s.connect(v);v.connect(master);s.start()
}
function unlock(){
 if(!g||muted)return
 try{
 if(ctx){ctx.resume().catch(()=>{});return}
 ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.connect(ctx.destination)
 for(const n of 'catwalk arrival ready dress tick click move take swap miss heart rare reveal wind trade invite runway result final camera'.split(' ')){
  fetch(window.AUDIO?.[n]||new URL('../audio/'+n+'.wav',import.meta.url).href).then(r=>r.arrayBuffer()).then(a=>ctx.decodeAudioData(a)).then(b=>{voices[n]=b;if(n==='catwalk')sound(n)}).catch(()=>{})
 }
 }catch{}
}
async function wake(){try{if(!lock||lock.released)lock=await navigator.wakeLock?.request('screen')}catch{}}
const controls=()=>'<div class="keys">'+button('take','أبيها!','take')+button('swap','بدّلي! <b id="swaps"></b>','swap','تبديل آخر قطعة')+'</div>'
const vote=(ps,p)=>'<div class="votes">'+ps.filter(q=>!q.waiting&&q!==p).map(q=>`<button data-act="vote:${q.av}">${face(q.av)}<bdi>${esc(q.name)}</bdi></button>`).join('')+'</div>'
function send(act){if(wire)wire.send(act);else g?.control(['take','swap'].includes(act)||act.startsWith('vote:')?'local':'tv',act)}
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
 if($('.keys')&&['Space','ArrowLeft','Backspace','ArrowRight'].includes(e.code)){
  e.preventDefault();send(['Space','ArrowRight'].includes(e.code)?'take':'swap')
 }
})
let frame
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
 if((a==='take'||a==='swap')&&!e.detail)send(a)
 if(a.startsWith('vote:'))send(a)
 if(a==='photo'){
  const f=wire?frame:g.frame()
  if(f.phase!=='final')return
  const png=await photo(f)
  dialog('<img class="souvenir" src="'+png+'" alt="الصورة الجماعية"><a class="plain" download="Kashkha.png" href="'+png+'">حفظ الصورة ↓</a>','رجوع')
 }
 if(a==='help')dialog(face(0)+'<h2>كيف تلعبين؟</h2><p>شوفي الدعوة على التلفزيون. إذا مرّت قطعة تناسب المناسبة اضغطي «أبيها!» قبل تختفي. القطعة الجديدة تحلّ مكان القديمة من نفس النوع.</p><p>«بدّلي» تغيّر آخر قطعة عشوائيًا. عندك ٣ تبديلات، وتزيد للي متأخرة. الألماسة للأسرع، وشنطة المفاجأة على حظّك!</p><p>لك ٤٠ للمناسبة، ٢٥ لتناسق الألوان مع الفستان، ٢٠ لاكتمال القطع و١٥ للإكسسوارات. صوّتي لغيرك في العرض لجائزة الجمهور.</p><p>٦ دعوات في ٨ دقايق تقريبًا. للعب الفردي استخدمي الأزرار أو المسافة وسهم اليسار.</p>')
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
 <div class="poster">${img('poster','','كشخة!')}<nav>${speaker()}${document.fullscreenEnabled?button('full','⛶','tool','ملء الشاشة'):''}${button('help','طريقة اللعب ؟','chip')}</nav></div>
 <div class="counter"><div class="ticket"><h1>${offline?'جاهزة للعرض؟':'انضمّي للعرض'}</h1>
 ${offline?'<div class="solo">'+face(0)+'<p>اختاري قطعك قبل يخلص الوقت<br>وفوزي بلقب ملكة الأناقة</p></div>':plate(false)+'<a class="plain" href="?join=">دخول برمز الغرفة</a>'}
 <hr><div class="bots">المشاركات <small>${num(lineup.length)} من ٨</small></div>
 <div class="people ${lineup.length>4?'many':''}">${lineup.map(p=>`<div><div>${face(p.av)}${p.bot?'<i>بوت</i>':p.off?'<i>غائبة</i>':''}</div><bdi>${esc(p.name)}</bdi></div>`).join('')}</div>
 ${bots()}${button('start',(g.humans.length?'ابدئي المباراة':'العبـي الآن')+'　←')}</div></div></section>`
 count(g.players)
}
function scene(){
 const p=g.player('local'),order=g.order,r=g.round
 let html=''
 if(g.phase==='ready'){
  html=`<div class="card"><em>دعوة رقم ${num(r+1)} من ٦</em><h1>${rounds[r]}</h1>
  <p>خذي القطع المكتوب عليها «${short[r]}»<br>ونسّقي ألوانها مع الفستان</p><strong class="time"></strong></div>`
 }else if(g.live){
  const runway=g.phase==='runway'
  html=`<div class="banner"><small>الجولة ${num(r+1)} من ٦</small><strong>${runway?'عرض الأزياء':rounds[g.theme]}</strong><span class="time"></span></div>
  <canvas class="stage"></canvas><div id="message"></div>
  ${runway?'<div class="caption" id="focus"></div>':'<div class="rail"></div>'}
  ${p?runway?vote(g.players,p):controls():'<div class="hint">'+(runway?'صوّتي من الجوال لإطلالتك المفضّلة':'أبيها! لاختيار القطعة　 ✦　 بدّلي! لتغيير آخر قطعة')+'</div>'}`
 }else if(g.phase==='result'){
  html=`<div class="card result"><em>حصيلة الجولة ${num(r+1)}</em><h1>${rounds[g.theme]}</h1><div class="table">
  ${order.slice().sort((a,b)=>b.gain-a.gain).map(q=>`<div>${face(q.av)}<bdi>${esc(q.name)}</bdi><b>+${num(q.gain)}</b><small>المجموع ${num(q.score)}</small></div>`).join('')}</div><strong class="time"></strong></div>`
 }else{
  html=`<div class="card finals"><em>ملكة الأناقة</em><h1>${esc(order[0].name)}</h1><div class="podium">
   ${[1,0,2].filter(i=>order[i]).map(i=>`<div class="pos${i}">${face(order[i].av)}<bdi>${esc(order[i].name)}</bdi><b>${num(order[i].score)}</b><strong>${num(i+1)}</strong></div>`).join('')}</div>
   <p>${g.popular.votes?'محبوبة الجمهور · '+esc(g.popular.name)+'　✦　':''}ملكة التخبيص · ${esc(g.award.name)}</p>
   ${button('photo','الصورة الجماعية ↓','chip')+button('start','عرض جديد')+button('back','العودة للبداية','plain')}</div>`
 }
 root.innerHTML=`<section class="show ${g.phase} ${p?'soloGame':''}" style="--color:${colors[p?.av||0]};background-image:url('${src('room'+g.theme)}')">
 ${plate(true)}<nav>${button('home','⌂','tool','الرئيسية')}${speaker()}</nav>${html}</section>`
}
function conveyor(){
 $('.rail').innerHTML=[1,0,-1].map(d=>{
  let card=g.cards[g.index+d]
  if(!card)return '<div class="empty"></div>'
  let it=closet[card.id],hide=card.kind==='mystery',fits=matches(it,g.theme)
  let label=hide?'شنطة المفاجأة':card.kind==='rare'?'للأسرع فقط':short[it.theme]+' · '+types[it.slot]
  return `<div class="tile ${!d?'current':''} ${!hide&&fits?'fits':''}"><canvas width="220" height="180" data-d="${d}"></canvas><div><small>${label}</small><b>${hide?'وش فيها؟':esc(it.name)}</b><span>${hide?'على حظّك':card.kind==='rare'?'كل المناسبات':tones[it.hue]}</span></div>${!d?'<i></i>':''}</div>`
 }).join('')
 for(const c of document.querySelectorAll('.tile canvas'))item(c,g.cards[g.index+Number(c.dataset.d)])
}
let motion=0,slow=0,stamp='',index=-1,focus=-1,lastPaint=0
function effect(kind,p){
 if(kind==='rare')slow=1.25
 if(['trade','wind','invite'].includes(kind))$('.stage')?.animate?.([{translate:'-1.3% 0'},{translate:'1.3% 0'},{translate:'0 0'}],{duration:230,iterations:2})
 if(kind==='final'||kind==='rare')confetti()
 if(!p?.bot)sound(kind)
}
function confetti(){
 const a=document.createElement('div');a.className='confetti'
 a.innerHTML=Array.from({length:42},(_,i)=>`<i style="left:${Math.random()*99}%;animation-delay:${Math.random()*1.5}s;color:${colors[i%8]}">✦</i>`).join('')
 document.body.append(a);setTimeout(()=>a.remove(),4500)
}
function draw(){
 const key=g.phase+g.round+g.theme+g.all.map(q=>q.id+q.av+(g.phase==='lobby'?q.off:'')).join('/')+(g.player('local')?.choice||'')
 if(key!==stamp){
  stamp=key;index=focus=-1
  if(g.phase==='lobby')lobby();else scene()
  qr()
 }
 if(g.phase==='lobby')return
 txt($('.time'),num(g.left))
 if(!g.live)return
 const d=g.phase==='dress',p=g.player('local'),now=performance.now()
 if(d){
  if(g.index!==index){conveyor();index=g.index}
  txt($('#swaps'),num(p?.swaps||0))
  $('.current i').style.transform='scaleX('+Math.max(0,1-(g.t/seconds-index))+')'
  if(g.card.taken)txt($('.current b'),'أخذتها '+g.card.taken)
  txt($('#message'),g.until>g.t?g.msg:p?.flash>0?p.state:'')
 }else{
  if(focus!==g.focus){
   focus=g.focus;sound('camera')
   $('.show').animate?.([{filter:'brightness(2.3)'},{filter:'none'}],{duration:290})
   txt($('#focus'),g.players[focus].name+'  ✦  '+num(focus+1)+' / '+num(g.players.length))
  }
  if(p?.choice&&$('.votes button'))$('.votes').innerHTML='<span>تم التصويت ♥</span>'
 }
 if(now-lastPaint<31)return
 lastPaint=now
 const c=$('.stage'),res=Math.min(2,devicePixelRatio,2050/c.clientWidth)
 let w=Math.round(c.clientWidth*res),h=Math.round(c.clientHeight*res)
 if(w!==c.width||h!==c.height){c.width=w;c.height=h}
 if(w&&h)models(c,d?g.players.map(q=>({...q,livePoints:score(q.look,g.theme).total})):g.players,motion,focus,d&&g.wind>g.t?1:0)
}
function tv(){
 g=new Game(effect);window.__game=g;draw()
 if(!offline)new Screen(g,(k,c)=>{if(c)code=c;online=k!=='down';qr()})
 let last=performance.now(),acc=0
 function loop(now){
  acc+=Math.min(.15,(now-last)/1000);last=now
  while(acc>=1/60){motion+=(slow>0?.2:1)/60;slow-=1/60;g.tick(1/60);acc-=1/60}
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
 frame=f
 const p=f.players?.find(p=>p.id===me)
 if(!p)return
 const phase=p.waiting?'wait':f.phase
 const key=phase+f.phase+f.round+p.av+p.choice+f.players.map(q=>q.id).join()
 if(mode!==key){
  mode=key
  const content={
   lobby:'<div class="box"><h1>جاهزة للعرض؟</h1><p>خذي القطع المناسبة ونسّقي الألوان</p>'+bots()+'</div>'+button('start','ابدئي المباراة'),
   ready:'<div class="box"><h1>'+rounds[f.round]+'</h1><p>تابعي القطع على التلفزيون</p><strong class="time"></strong></div>',
   wait:'<div class="box"><h2>حجزنا لك مكان</h2><p>'+(f.round===5?'تدخلين مع بداية المباراة الجاية':'تدخلين مع بداية الجولة الجاية')+'</p></div>'+(f.phase==='final'?button('start','مباراة جديدة'):''),
   dress:'<div class="rank"><b id="rank"></b><span id="state"></span></div>'+controls(),
   runway:'<div class="box"><h2>'+(p.choice?'صوّتِ ♥':f.players.filter(q=>!q.waiting).length>1?'صوّتي لأحلى إطلالة':'استمتعي بالعرض')+'</h2>'+(p.choice?'':vote(f.players,p))+'<strong class="time"></strong></div>',
   result:'<div class="box"><h1 id="rank"></h1><p id="state"></p><strong class="time"></strong></div>',
   final:'<div class="box"><h1 id="rank"></h1><p id="state"></p>'+button('photo','الصورة الجماعية ↓','chip')+'</div>'+button('start','عرض جديد')
  }[phase]
  root.innerHTML=`<section class="pad" style="--color:${colors[p.av]}"><header>${face(p.av)}<div><strong>${esc(p.name)}</strong><small><span id="status">متصل</span> · <bdi>${code}</bdi></small></div>
   ${phase==='lobby'?button('exit','×','tool','خروج'):button('home','⌂','tool','الرئيسية')}</header>
   ${content}<footer>${phase==='dress'?'بدّلي تغيّر آخر قطعة اخترتيها':'تابعي العرض على التلفزيون'}</footer></section>`
  if(['dress','runway','final'].includes(phase))buzz([70,40,100])
 }
 if(phase==='lobby')count(f.players)
 txt($('#rank'),'المركز '+num(p.rank));txt($('.time'),num(f.time));txt($('#swaps'),num(p.swaps||0))
 txt($('#state'),phase==='dress'?p.state:phase==='result'?'كسبتِ '+num(p.gain)+' نقطة':'مجموعك '+num(p.score)+' نقطة')
 if(lastEvent!==-1&&p.events!==lastEvent)buzz(['wind','miss','trade'].includes(p.event)?[100,40,80]:42)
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
try{if(pad||sessionStorage.getItem('kashkhaSplash'))$('#intro')?.remove();else sessionStorage.setItem('kashkhaSplash','1')}catch{}
if(pad)phone(query.get('join'));else tv()

