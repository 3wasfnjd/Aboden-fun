import {cast,art,colors,hues,worlds,clamp} from './match.js'
import {Handset,connectPad,read,keep,token,parse} from './network.js'
import {$,root,bind,show,tool,icon,avatar,pic,safe,put,holdButtons,steppers,setBots,home,modal,help,loc} from './ui.js'
export function pad(initial){
  let code=initial,selected=0,key='',wire=null,id='',phase='',lastSignal=-1,done=false,client=null,joining=false,latest=null
  root.innerHTML=`<div id="pad">
    <div class="padPage" id="entry">
      <header><a href="./" class="icon" title="شاشة التلفزيون" aria-label="شاشة التلفزيون">${icon('home')}</a><b class="brand">لا يفجرونك</b>${tool('guide','help','طريقة اللعب')}</header>
      <section id="lookup" hidden class="glass">
        ${pic('cat','peek')}<h2>ادخل الغرفة</h2><p>اكتب الحروف الأربعة اللي على التلفزيون</p>
        <form id="codeForm"><input id="code" dir="ltr" placeholder="ABCD" maxlength="4" autocapitalize="characters" aria-label="رمز الغرفة" required autocomplete="off" spellcheck="false">
        <button class="gold">التالي</button></form>
      </section>
      <form id="choose" class="glass" hidden>
        <div class="roomLine"><b>الغرفة <span dir="ltr" id="num"></span></b><button type="button" class="textBtn" id="change">تغيير</button></div>
        <label for="nickname">اسمك</label>
        <input id="nickname" placeholder="اكتب اسمك هنا" required maxlength="14" autocomplete="nickname" enterkeyhint="done">
        <div class="roomLine"><b>اختر شخصيتك</b><span id="chosen"></span></div>
        <div id="grid"></div>
        <button class="gold" id="join">انضم للّعبة</button>
      </form>
      <p id="error" role="status"></p>
    </div>
    <div id="remote" hidden>
      <header>${tool('remoteHome','home','القائمة الرئيسية')}<div id="who"></div><i id="connection" title="حالة الاتصال"></i></header>
      <div id="standby">
        <section class="glass" id="standCard">
          <div id="myArt"></div><h2 id="ready"></h2><p id="watch"></p>
          <div id="settings">${steppers()}</div>
          <button class="gold" id="launch">ابدأ المباراة</button>
          <button id="exit" class="textBtn">مغادرة الغرفة</button>
        </section>
      </div>
      <div id="controls" hidden>
        <button id="up">${pic('balloon')}<span>انفخ</span></button>
        <button class="gold" id="pull">${pic('knot')}<span id="pullText">اسحب</span></button>
        <div id="mission" hidden></div><div id="lost" hidden></div>
      </div>
      <div id="reconnect" hidden>نعيد الاتصال…</div>
      <div id="rotate">${icon('pad')}<b>لفّ الجوال بالطول</b></div>
    </div>
  </div>`
  const err={taken:'هالشخصية أخذها لاعب ثاني، اختر غيرها.',missing:'ما لقينا الغرفة. تأكد من الرمز وأن شاشة التلفزيون مفتوحة.',full:'الغرفة مكتملة. الحد ٨ لاعبين.',name:'اكتب اسمك بحروف أو أرقام.',gone:'انتهت الجلسة. ادخل برمز الغرفة من جديد.'}
  const fail=e=>{put('error',err[e.message]||'تعذّر الاتصال. حاول مرة ثانية.')}
  bind('guide',help)
  bind('change',()=>{location.href='?join'+loc})
  const lookup=()=>{show('lookup',true);show('choose',false)}
  $('code').oninput=()=>{$('code').value=$('code').value.toUpperCase().replace(/[^A-Z]/g,'')}
  $('codeForm').onsubmit=e=>{
    e.preventDefault();code=$('code').value
    if(!/^[A-Z]{4}$/.test(code))return put('error','الرمز ٤ حروف إنجليزية')
    history.replaceState(null,'','?join='+code+loc);loadRoom()
  }
  async function loadRoom(){
    put('error','نتأكد من الغرفة…')
    key=read('key.'+code)||token()
    keep('key.'+code,key)
    try{
      client?.close?.()
      client=await connectPad(code,key)
    }catch(e){lookup();put('error',err.missing);return}
    let seen=false
    client.on('data',m=>{
      if(!m||done)return
      if(m.t==='err'){joining=false;$('join').disabled=false;put('error',err[m.e]||'تعذّر الانضمام.');return}
      if(m.t==='joined'){joining=false;keep('nickname',$('nickname').value.trim());if(!wire)start();return}
      if(m.t==='frame'&&m.f){
        latest=m.f
        if(wire)return
        const mine=(m.f.players||[]).find(p=>p.id===key&&!p.bot)
        if(mine){start();return}
        if(!seen){seen=true;showChoose(m.f)}else refreshTaken(m.f)
      }
    })
    setTimeout(()=>{if(!seen&&!wire&&!done){lookup();put('error',err.missing);client?.close?.()}},12000)
  }
  function takenOf(f){return (f.players||[]).filter(p=>!p.bot&&p.id!==key).map(p=>p.av)}
  function refreshTaken(f){
    const taken=takenOf(f)
    for(const btn of $('grid').children)btn.disabled=taken.includes(+btn.dataset.i)
  }
  function showChoose(f){
    const taken=takenOf(f)
    show('lookup',false);show('choose',true)
    put('num',code);put('error','')
    $('nickname').value=read('nickname')||''
    $('grid').innerHTML=art.map((k,i)=>`<button type="button" aria-label="${cast[i]}" data-i="${i}" style="--p:${colors[i]}" ${taken.includes(i)?'disabled':''}>${pic(k)}<b>${cast[i]}</b></button>`).join('')
    const select=i=>{
      selected=i;put('chosen',cast[i])
      for(const btn of $('grid').children)btn.setAttribute('aria-pressed',Number(btn.dataset.i)===i?'true':'false')
    }
    for(const btn of $('grid').children)btn.onclick=()=>select(+btn.dataset.i)
    const first=art.findIndex((k,i)=>!taken.includes(i))
    $('join').disabled=first<0
    if(first<0)return put('error',err.full)
    select(first)
  }
  $('choose').onsubmit=e=>{
    e.preventDefault()
    const name=$('nickname').value.trim()
    if(!name)return put('error',err.name)
    if(!client||joining)return
    joining=true;$('join').disabled=true;put('error','')
    client.send({t:'join',name,av:selected})
    setTimeout(()=>{if(joining&&!wire){joining=false;$('join').disabled=false;put('error','تعذّر الاتصال. حاول مرة ثانية.')}},6000)
  }
  function status(state){
    if(done)return
    show('reconnect',state!=='up')
    $('connection').classList.toggle('bad',state!=='up')

  }
  function start(){
    id=key
    show('entry',false);show('remote',true);show('launch',false);show('settings',false)
    put('ready','نوصلك بالتلفزيون…');put('watch','الغرفة '+code)
    wire=new Handset(client,update,status)
    if(latest)update(latest)
  }
  function update(f){
    if(done||!Array.isArray(f.players))return
    const p=f.players.find(p=>p.id===id)
    if(!p)return
    const mode=p.wait&&f.phase!=='podium'?'wait':f.phase
    const changed=phase!==mode
    phase=mode
    const playing=mode==='flight'
    const rank=!p.wait&&(playing||mode==='result'||mode==='podium')?'المركز '+p.rank:p.name
    const who=avatar(p.av)+'<bdi>'+safe(rank)+'</bdi>'
    if($('who').dataset.label!==who){
      $('who').dataset.label=who;$('who').innerHTML=who
      $('remote').style.setProperty('--p',colors[p.av])
      $('up').style.setProperty('--deg',hues[p.av]+'deg')
    }
    if(changed||$('myArt').dataset.av!==String(p.av)){
      $('myArt').dataset.av=String(p.av)
      if(playing)navigator.vibrate?.(75)
      show('standby',!playing);show('controls',playing)
      show('settings',mode==='lobby')
      show('launch',mode==='lobby'||mode==='podium')
      show('exit',mode==='lobby'||mode==='wait'||mode==='podium')
      $('myArt').innerHTML=pic(mode==='podium'&&p.rank===1?'cup':art[p.av])
    }
    if(playing){
      show('lost',p.dead>0);put('lost','ترجع بعد '+p.dead)
      $('up').disabled=p.dead>0
      show('mission',!!p.mission||f.together)
      if(p.mission)put('mission','مهمتك السرية • فجّر بالون '+p.mission+' خلال '+Math.max(1,f.seconds-40)+' ث')
      else if(f.together)put('mission','بالون واحد • انفخوا مع بعض')
      const block=f.cut&&!f.solo
      $('pull').disabled=p.dead>0||p.cool>0||block
      put('pullText',block?'مقطوع':p.cool>0?Math.ceil(p.cool)+' ث':f.solo||f.together?'درع':'اسحب')
      if(p.signal!==lastSignal&&lastSignal>=0&&p.signal>0)navigator.vibrate?.(p.msg==='فرقع!'?[100,60,150]:p.msg==='نجمة'?25:60)
      lastSignal=p.signal
    }else if(mode==='lobby'){
      setBots(f);put('ready','جاهز يا '+p.name+'؟');put('launch','ابدأ المباراة')
      put('watch',cast[p.av]+' • '+f.players.length+' من 8 في الغرفة '+code)
    }else if(mode==='wait'){
      put('ready','حجزنا لك مكان يا '+p.name)
      put('watch',f.world===5?'تدخل في المباراة الجاية':'تدخل تلقائيًا في الجولة '+(f.world+2)+(f.phase==='flight'?' • باقي '+f.seconds+' ث':' • استعد!'))
    }else if(mode==='intro'){
      put('ready',worlds[f.world][0]+' • '+f.seconds)
      put('watch',f.solo?'انفخ عشان ترتفع واستخدم الدرع للحماية':'انفخ عشان ترتفع، واسحب عشان تورّطهم!')
    }else if(mode==='result'||mode==='podium'){
      put('ready',p.wait?'جاهز للمباراة؟':p.rank===1?'أنت الأول!':'المركز '+p.rank)
      put('watch',mode==='podium'?'انتهت المباراة':'شوف النتائج على التلفزيون')
      put('launch','العب من جديد')
    }
  }
  const send=action=>wire?.send(action)
  bind('launch',()=>send('start'));bind('more',()=>send('more'));bind('less',()=>send('less'))
  bind('remoteHome',()=>phase==='lobby'?leave():home(()=>send('home')))
  function leave(){
    modal('تطلع من الغرفة؟','بيصير مكانك متاح للاعب ثاني.','مغادرة',async()=>{
      wire?.leave();keep('key.'+code,null)
      setTimeout(()=>{done=true;wire?.close();location.href='?join'+loc},250)
    })
  }
  bind('exit',leave)
  holdButtons($('up'),$('pull'),send)
  window.addEventListener('pagehide',e=>{if(!e.persisted)wire?.close()})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)wire?.send('down')})
  if(/^[A-Z]{4}$/.test(code))loadRoom()
  else lookup()
}
