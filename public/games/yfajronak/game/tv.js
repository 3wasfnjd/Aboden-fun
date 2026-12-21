import QRCode from './qr.js'
import {Match,worlds,colors,art} from './match.js'
import {Screen} from './network.js'
import {View,url} from './view.js'
import {Sound} from './sound.js'
import {$,root,tool,bind,show,icon,pic,avatar,put,safe,modal,help,home,holdButtons,steppers,setBots,loc} from './ui.js'
function qr(link){
  const q=new QRCode(-1,0);q.addData(link);q.make()
  const side=q.getModuleCount()+8
  for(const canvas of document.querySelectorAll('.qr')){
    const ctx=canvas.getContext('2d')
    canvas.width=canvas.height=side*7
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#160d36'
    q.modules.forEach((row,y)=>row.forEach((v,x)=>{if(v)ctx.fillRect((x+4)*7,(y+4)*7,7,7)}))
  }
}
function card(p){
  return `<div class="nameRow" style="--p:${colors[p.av]}">${avatar(p.av)}<bdi>${safe(p.name)}</bdi>${p.bot?icon('bot'):p.off?'…':icon('check')}</div>`
}
export function tv(){
  root.innerHTML=`
  <div id="tv">
    <div id="lobby">
      <div class="poster">
        <h1 class="sr">لا يفجرونك</h1>
        <div class="tools">${tool('audio','sound','الصوت')}${tool('full','full','ملء الشاشة')}${tool('info','help','طريقة اللعب')}<a class="enter" href="?join">${icon('pad')} دخول برمز</a></div>
      </div>
      <aside class="panel">
        <div class="connect">
          <div id="scan"><h2>امسح وانضم</h2><p>وجّه كاميرا جوالك للرمز</p></div>
          <canvas class="qr" id="qr" aria-label="رمز دخول الغرفة"></canvas>
          <button id="share" title="نسخ رابط الغرفة" aria-label="نسخ رابط الغرفة"><span>رمز الغرفة</span><b class="roomCode" dir="ltr">····</b>${icon('copy')}</button>
        </div>
        <section class="lobbySeats">
          <div class="titleRow"><div>${icon('people')} اللاعبون</div><b dir="ltr" id="count"></b></div>
          <div id="roster"></div>
        </section>
        ${steppers()}
        <button id="start" class="gold">${icon('play')}<span id="startlabel">ابدأ اللعب</span></button>
        <a class="mobileEnter" href="?join">${icon('pad')} دخول برمز الغرفة</a>
      </aside>
    </div>
    <div id="arena" hidden>
      <div id="stage">
        <canvas id="sky"></canvas>
        <div id="hud">
          <div id="world"></div>
          <div id="clock" dir="ltr">1:00</div>
          <div id="leaders"></div>
        </div>
        <div id="toast"></div><div id="replay" hidden></div>

        <div id="event"></div>
      </div>
      <div id="overlay"></div><div id="joinLive"><button id="mini" aria-label="نسخ رابط الغرفة"><canvas class="qr" aria-label="انضم"></canvas><b class="roomCode" dir="ltr"></b></button><div id="queue" hidden></div></div>
      <div id="playTools">${tool('menu','home','القائمة الرئيسية')}${tool('sound','sound','الصوت')}</div>
      <div id="local" hidden>
        <button id="inflate">${pic('balloon')} انفخ <kbd>Space</kbd></button>
        <button id="tug" class="gold"><span id="tuglabel">اسحب</span><kbd>Enter</kbd></button>
      </div>
    </div>
    <div id="network" role="status" hidden></div>
  </div>`
  let link='',pendingNotice=0,current='',lastRoster='',lastFr=0,lastBoard='',lastMessage=0,hitTime=0
  let g=new Match(events),view=new View($('sky'),g),music=new Sound(g)
  const qaCode=document.querySelectorAll('.roomCode')
  const net=new Screen(g,(what,code)=>{
    if(what==='code'){
      link=location.origin+location.pathname+'?join='+code+loc;qr(link)
      qaCode.forEach(el=>el.textContent=code)
      $('share').disabled=false
    }else if(what==='down'){
      show('network',true);put('network','نعيد الاتصال بالغرفة… تقدر تلعب على هالشاشة')
    }else show('network',false)
  })
  function notice(msg){
    show('network',true);put('network',msg);clearTimeout(pendingNotice)
    pendingNotice=setTimeout(()=>show('network',false),2400)
  }
  bind('share',async()=>{
    if(!link)return
    try{await navigator.clipboard.writeText(link);notice('نسخنا رابط الغرفة')}
    catch{modal('رابط الغرفة',`<a class="link" href="${link}" dir="ltr">${link}</a>`,'تم')}
  })
  bind('info',help);bind('mini',$('share').onclick)
  music.enabled=false
  for(const id of ['audio','sound'])$(id).innerHTML=icon('mute')
  const soundOn=e=>{
    if(e.target.closest?.('#audio,#sound'))return
    if(!music.ctx){music.enabled=true;music.start()
      for(const id of ['audio','sound'])$(id).innerHTML=icon('sound')
    }
  }
  for(const id of ['audio','sound'])bind(id,()=>{
    music.toggle()
    for(const k of ['audio','sound'])$(k).innerHTML=icon(music.enabled?'sound':'mute')
    if(music.enabled)music.fx('join')
  })
  bind('full',async()=>{
    try{
      if(!document.fullscreenElement)await document.documentElement.requestFullscreen()
      else await document.exitFullscreen()
    }catch{notice('ملء الشاشة غير متاح في هذا المتصفح')}
  })
  if(!document.documentElement.requestFullscreen)show('full',false)
  document.addEventListener('pointerdown',soundOn,{once:true})
  document.addEventListener('keydown',soundOn,{once:true})
  bind('start',()=>{music.start();g.start()})
  bind('menu',()=>home(()=>g.home()))
  bind('more',()=>{g.bots(1);music.fx('join')})
  bind('less',()=>{g.bots(-1);music.fx('tick')})
  const local=action=>g.control('local',action)
  holdButtons($('inflate'),$('tug'),local)
  document.addEventListener('keydown',e=>{
    if(!g.player('local')||$('popup')||!g.live||!['Space','Enter','ArrowUp'].includes(e.code))return
    e.preventDefault()
    if(!e.repeat)local(e.code==='Enter'?'pull':'up')
  })
  document.addEventListener('keyup',e=>{if(['Space','ArrowUp'].includes(e.code))local('down')})
  window.addEventListener('blur',()=>local('down'))
  function eventMsg(msg,duration=1450){
    put('toast',msg);$('toast').classList.remove('in');void $('toast').offsetWidth;$('toast').classList.add('in')
    lastMessage=performance.now()+duration
  }
  function events(type,p,other){
    if(type==='phase'){
      if(g.phase==='intro'){view.history=[];view.clip=null}
      current='';paintPhase();view.event('phase')
      if(g.live)music.fx('go')
      else if(g.phase!=='lobby')music.fx(g.phase)
      return
    }
    if(type==='bump'&&performance.now()-hitTime<250)return
    if(type==='bump')hitTime=performance.now()
    music.fx(type);view.event(type,p,other)
    if(type==='lead')eventMsg(p.name+' سبق '+other.name+'!')
    if(type==='pop'&&other)eventMsg(other.name+' فجّر بالون '+p.name+'!')
    if(type==='secret')eventMsg(p.name+' فاز بالتحدي السرّي! +12')
    if(type==='teamWin')eventMsg('نجحتوا! +10 للجميع')
    if(type==='teamPop')eventMsg('فرقع البالون الكبير!')
    if(type==='double')eventMsg('آخر ١٠ ثوانٍ • النقاط ×٢',2300)
    if(type==='surprise')eventMsg(({gust:'هبّت الريح!',cut:'انقطعت الحبال!',vacuum:'الشفّاط سحبكم!',together:'بالون واحد! انفخوا مع بعض'})[p])
  }
  function lobby(){
    const f=g.frame(),sig=JSON.stringify(f)
    if(sig===lastRoster)return
    lastRoster=sig;put('count',g.players.length+' / 8');setBots(f)
    const humans=g.players.filter(p=>!p.bot)
    $('roster').innerHTML=[...humans,...g.players.filter(p=>p.bot)].map(card).join('')||'<span class="empty">بانتظار أول لاعب…</span>'
    put('startlabel',humans.some(p=>!p.off)?'ابدأ المباراة':'العب على هالشاشة')
  }
  function results(){
    const list=g.sorted
    const winners=[1,0,2].filter(i=>list[i])
    return `<div class="winnerBoard">
      <h2>أبطال السماء</h2>
      <div class="podium">${winners.map(i=>{
        const p=list[i]
        return `<div class="place place${i}" style="--p:${colors[p.av]}">
          ${i===0?pic('cup','trophy'):''}${pic(art[p.av],'winner')}
          <bdi>${safe(p.name)}</bdi><span>${p.score} نقطة</span><strong>${i+1}</strong>
        </div>`
      }).join('')}</div>
      <div class="others">${list.slice(3).map((p,i)=>`<span>${i+4} • ${safe(p.name)} <b>${p.score}</b></span>`).join('')}</div>
      <footer><button class="gold" id="again">العب من جديد</button><button id="back">الغرفة</button></footer>
    </div>`
  }
  function paintPhase(){
    if(current===g.phase)return
    current=g.phase;const mode=g.phase

    $('tv').dataset.phase=mode
    show('lobby',mode==='lobby');show('arena',mode!=='lobby')
    const instant=g.phase==='result'&&g.t>5&&!!view.clip
    show('stage',g.live||instant);show('overlay',!g.live&&!instant);show('local',g.live&&!!g.player('local'))
    $('arena').classList.toggle('solo',!!g.player('local'))
    $('overlay').style.backgroundImage='linear-gradient(#17094c4a,#17094cca),url('+url('bg'+g.world)+')'
    $('toast').classList.remove('in');lastMessage=0;lastBoard=''
    const [name,rule,hazard]=worlds[g.world]
    if(mode==='lobby'){lastRoster='';lobby();return}
    if(mode==='intro'){
      $('overlay').innerHTML=`<article class="brief glass">
        ${pic(hazard,'heroItem')}<b>الجولة ${g.world+1} من 6</b>
        <h2>${name}</h2><p>${rule}</p>
        <div class="briefHints"><span>${pic('balloon')}اضغط للارتفاع، واترك للنزول</span>
        <span>${pic('star')}${g.line.length>1?'اسحب منافسيك واجمع النجوم':'استخدم الدرع واجمع النجوم'}</span></div>
        <strong id="timer"></strong>
      </article>`
    }else if(mode==='result'){
      $('overlay').innerHTML=`<article class="scorecard glass">
        <h2>نتائج الجولة ${g.world+1}</h2>
        <div class="scores">${g.sorted.map((p,i)=>`<div><b>${i+1}</b>${avatar(p.av)}<bdi>${safe(p.name)}</bdi><em dir="ltr">${p.round>=0?'+':''}${p.round}</em><b>${p.score}</b></div>`).join('')}</div>
        <p>${g.world===5?'التتويج':'الجولة التالية • '+worlds[g.world+1][0]} <strong id="timer"></strong></p>
      </article>`
    }else if(mode==='podium'){
      $('overlay').innerHTML=results()
      bind('again',()=>g.start());bind('back',()=>g.home())
    }else{
      put('world',name+' • '+(g.world+1)+'/6')
      if(g.world===0)eventMsg('اجمع النجوم وتفادَ الصدمات!',2100)
    }
  }
  function ui(){
    paintPhase()
    if(g.phase==='lobby')return lobby()
    const waiting=g.all.filter(p=>p.wait)
    show('queue',!!waiting.length)
    if(waiting.length)put('queue',(g.world===5?'المباراة الجاية':'الجولة الجاية')+' • '+waiting.map(p=>p.name).join('، '))
    const replay=!!(g.phase==='result'&&g.t>5&&view.clip)
    show('stage',g.live||replay);show('overlay',!g.live&&!replay)
    show('hud',!replay);show('event',!replay);show('replay',replay)
    if(replay)put('replay','إعادة • '+view.clip.caption)
    if(!g.live){
      if($('timer'))put('timer',Math.ceil(g.t))
      return
    }
    const now=performance.now()
    if(now>lastMessage)$('toast').classList.remove('in')
    const left=Math.ceil(60-g.t)
    put('clock',left===60?'1:00':'0:'+String(left).padStart(2,'0'))
    $('clock').classList.toggle('hot',left<=10)
    const scores=g.sorted
    const key=scores.map(p=>p.id+':'+p.score).join(',')
    if(lastBoard!==key){
      lastBoard=key
      $('leaders').innerHTML=scores.map(p=>`<span style="--p:${colors[p.av]}">${avatar(p.av)}<bdi>${safe(p.name)}</bdi><b>${p.score}</b></span>`).join('')
      $('leaders').classList.toggle('many',scores.length>4)
    }

    put('event',g.t>=50?'النقاط ×٢':g.fx?({cut:'الحبال مقطوعة',gust:'رياح قوية',vacuum:'الشفّاط',together:'بالون واحد • '+Math.ceil(g.until-g.t)+' ث'})[g.fx]:'')
    const me=g.player('local')
    if(me){
      $('tug').disabled=me.cool>0||me.dead>0||g.fx==='cut'&&g.line.length>1
      put('tuglabel',me.cool>0?Math.ceil(me.cool)+' ث':g.pack||g.line.length===1?'درع':'اسحب')
      $('inflate').disabled=me.dead>0
    }
  }
  let prev=performance.now(),acc=0
  function loop(now){
    const dt=Math.min(.22,(now-prev)/1000);prev=now
    acc+=dt
    while(acc>=1/60){g.step(1/60);acc-=1/60}
    if(g.live)view.draw(dt)
    else if(g.phase==='result'&&g.t>5)view.playback(dt,g.t)
    if(now-lastFr>80){ui();lastFr=now}
    requestAnimationFrame(loop)
  }
  ui();requestAnimationFrame(loop)
  window.addEventListener('pagehide',e=>{if(!e.persisted)net.close()})
}
