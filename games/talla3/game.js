import {Game,ar,W,H,dist,levels,label,colorNames} from './world.js';
import {stage,canvas,fit,draw,hit,particles,loadArt,resetView} from './paint.js';
const el=id=>document.getElementById(id);
const $layer=el('layer'),$dialog=el('dialog'),$close=el('closeDialog'),$hudKey=el('hudkey');
const get=(k,d)=>{try{return localStorage.getItem('aboden.filfil.'+k)??d}catch{return d}};
const put=(k,v)=>{try{localStorage.setItem('aboden.filfil.'+k,String(v))}catch{}};
const saved=get('solved',null),legacy=Math.min(9,Number(get('done',0))||0);
const solved=new Set((saved===null?Array.from({length:legacy},(_,i)=>i+1):saved.split(',').map(Number)).filter(i=>Number.isInteger(i)&&i>=1&&i<=levels.length));
function mergeProgress(){
  for(const value of get('solved','').split(',')){
    const i=Number(value);if(Number.isInteger(i)&&i>=1&&i<=levels.length)solved.add(i)
  }
}
const nextMissing=()=>levels.findIndex((_,i)=>!solved.has(i+1))+1||1;
let sfx=get('sound',1)!=='0';
let game,drag,hover,keyboardTarget,sprite,mode='',lastTask='',oldLabels='',returnFocus,lastTime=0,ac;
function wake(){
  if(!sfx)return;
  try {const C=window.AudioContext||window.webkitAudioContext;if(!C)return;if(!ac)ac=new C();if(ac.state==='suspended')ac.resume().catch(()=>{})}catch{}
}
function fx(name){
  if(!sfx||!ac||ac.state!=='running')return;
  const now=ac.currentTime;
  function bend(freq,end,duration,volume=.085,delay=0,type='sine'){
    const o=ac.createOscillator(),gain=ac.createGain(),t=now+delay;
    o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.009);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(gain);gain.connect(ac.destination);o.start(t);o.stop(t+duration+.015)
  }
  function noise(t,peak){
    let buffer=ac.createBuffer(1,Math.floor(ac.sampleRate*t),ac.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(Math.sin(3.14*i/data.length),1.5);
    const source=ac.createBufferSource(),low=ac.createBiquadFilter(),gain=ac.createGain();
    source.buffer=buffer;low.type='lowpass';low.frequency.value=830;gain.gain.value=peak;source.connect(low);low.connect(gain);gain.connect(ac.destination);source.start()
  }
  switch(name){
    case 'thud':bend(164,43,.23,.16,0,'triangle');bend(103,37,.15,.105,.12);break;
    case 'click':bend(827,493,.069,.08);break;
    case 'boop':bend(327,583,.17,.119);bend(640,377,.17,.085,.095,'triangle');break;
    case 'quack':bend(712,213,.19,.062,0,'sawtooth');bend(658,219,.14,.04,.16,'triangle');break;
    case 'alarm':for(let i=0;i<5;i++)bend(1336,1210,.12,.041,i*.135,'square');break;
    case 'snore':bend(118,175,.54,.076,0,'triangle');noise(.65,.08);break;
    case 'twist':bend(517,298,.12);noise(.23,.164);break;
    case 'unlock':noise(.47,.12);bend(161,839,.51,.102);bend(1240,1603,.41,.069,.168);break;
    case 'twinkle':bend(890,1695,.302,.081);bend(1783,1441,.331,.1,.074);break;
    case 'pop':bend(372,967,.167,.074);break;
    case 'wind':noise(1.1,.24);break;
    case 'whoosh':noise(.29,.23);break;
    case 'pad0':case 'pad1':case 'pad2':{let n=Number(name[3]);bend(320+n*175,265+n*146,.254,.157,0,'triangle');break}
  }
}
function paintSound(){
  let s=el('sound');s.setAttribute('aria-label',sfx?'كتم الصوت':'تشغيل الصوت');s.title=sfx?'كتم الصوت':'تشغيل الصوت';
  s.querySelector('use').setAttribute('href',sfx?'#speaker':'#silence');
}
function stars(){
  let seed=926;
  function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
  const frag=document.createDocumentFragment();
  for(let i=0;i<69;i++){
    let x=rnd()*100,y=rnd()*100,dot=i>18;
    if(x>29&&x<71&&y<19)continue;
    let size=dot?2+3*rnd():7+11*rnd(),v=document.createElement('i');
    v.className=dot?'dot':'diamond';
    v.style.cssText='--col:'+['#ffd26f','#c6b5ff','#bcfff2','#edddff'][i%4]+';--t:-'+rnd()*6+'s;--size:'+size+'px;left:'+x+'%;top:'+y+'%';frag.append(v)
  }
  el('dust').append(frag)
}
function setGame(index){
  release();close();
  game=new Game(index);game.muted=!sfx;lastTask='';oldLabels='';hover='';keyboardTarget='';
  put('current',index);
  el('name').textContent=game.meta[0];el('levelNum').textContent='المرحلة '+ar(index);
  $hudKey.classList.remove('chosen');$hudKey.style.visibility='';
  resetView(game);fit();sync();
}
function sync(){
  if(game.task!==lastTask){lastTask=game.task;el('task').textContent=lastTask}
  if(game.stolen)$hudKey.style.visibility='hidden';
  $hudKey.classList.toggle('chosen',game.selected==='hudkey');
  const list=Object.values(game.items).filter(o=>!o.hide);
  const ids=list.map(o=>o.id).join('-');
  if(oldLabels!==ids){
    oldLabels=ids;
    const box=el('targets');box.replaceChildren();
    for(const o of [...list,{id:'door'},{id:'hero'},{id:'clock'},{id:'window'}]){
      let btn=document.createElement('button');
      let txt=o.label||label[o.id]||label[o.asset]||o.id;
      if(o.tint!=null)txt+=' '+colorNames[o.tint];
      else if(o.index!=null)txt+=' '+ar(o.index+1);
      btn.textContent=txt;
      btn.addEventListener('focus',()=>keyboardTarget=o.id);
      btn.addEventListener('blur',()=>keyboardTarget='');
      btn.addEventListener('click',()=>{wake();if(game.selected==='fan'&&o.id==='window')game.drop('fan',390,514);else game.tap(o.id)});
      box.append(btn)
    }
  }
}
function loop(ms){
  if(ms-lastTime<25 && !drag && !game.locked)return void requestAnimationFrame(loop);
  const dt=Math.min(.25,Math.max(0,(ms-lastTime)*.001));lastTime=ms;
  if(!mode&&!document.hidden){
    const steps=Math.max(1,Math.ceil(dt*45));
    for(let s=0;s<steps;s++)game.tick(dt/steps);
    for(const e of game.events){fx(e.type);if(e.count)particles(e)}
    game.events.length=0;
    sync();draw(game,drag,keyboardTarget||hover,dt);
    if(game.finished){
      mergeProgress();solved.add(game.n);put('solved',[...solved].join(','));put('current',game.n===levels.length?nextMissing():game.n+1);
      victory();
    }
  }
  requestAnimationFrame(loop)
}
function xy(e){
  let r=canvas.getBoundingClientRect();
  return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]
}
function press(e){
  if(!game||mode||drag||!e.isPrimary||e.button!==0)return;
  e.preventDefault();wake();if(game.locked)return;
  const [x,y]=xy(e),id=e.currentTarget===$hudKey?'hudkey':hit(game,x,y);
  if(!id&&!game.selected)return;
  const canMove=(id==='hudkey'?(game.n===9||game.n===30):game.items[id]?.drag);
  drag={id,sx:e.clientX,sy:e.clientY,x,y,pointer:e.pointerId,moveable:!!canMove,moved:false};
  hover='';keyboardTarget='';
  try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
}
function move(e){
  if(!game||mode)return;
  const [x,y]=xy(e);
  if(!drag){
    if(e.pointerType==='mouse'&&e.currentTarget===canvas){
      let id=hit(game,x,y),item=game.items[id];hover=item?.drag?id:'';
      canvas.style.cursor=item?.drag?'grab':id?'pointer':'default';
    }
    return;
  }
  if(drag.pointer!==e.pointerId)return;
  e.preventDefault();
  if(!drag.moved&&drag.moveable&&dist(e.clientX,e.clientY,drag.sx,drag.sy)>6){
    drag.moved=true;game.settle();game.touched=true;fx('click');canvas.style.cursor='grabbing';
    if(drag.id==='hudkey'){
      sprite=document.createElement('img');sprite.className='key-drag';sprite.src='art/key.webp';document.body.append(sprite);$hudKey.style.opacity='.2';
    }
  }
  drag.x=x;drag.y=y;
  if(sprite){sprite.style.left=e.clientX+'px';sprite.style.top=e.clientY+'px'}
}
function release(){
  sprite?.remove();sprite=null;drag=null;$hudKey.style.opacity='';canvas.style.cursor='default'
}
function lift(e){
  if(!drag||drag.pointer!==e.pointerId||mode)return;
  const d=drag,[x,y]=xy(e);
  const dest=hit(game,x,y,d.moved?d.id:'');
  const selected=game.selected;
  const far=dist(e.clientX,e.clientY,d.sx,d.sy)>8;
  release();
  if(game.locked)return;
  if(d.moved||d.moveable&&far){game.drop(d.id,x,y,dest)}
  else if(!far){
    if(selected&&selected!==d.id&&(selected==='fan'||(!game.items[d.id]?.drag&&d.id!=='hudkey'))){
      game.drop(selected,x,y,d.id)
    }else if(d.id)game.tap(d.id);
    else game.settle()
  }
}
for(const surface of [canvas,$hudKey]){
  surface.addEventListener('pointerdown',press);
  surface.addEventListener('pointermove',move);
  surface.addEventListener('pointerup',lift);
  surface.addEventListener('pointercancel',release);
  surface.addEventListener('lostpointercapture',e=>{if(drag?.pointer===e.pointerId)release()});
  surface.addEventListener('contextmenu',e=>e.preventDefault())
}
$hudKey.addEventListener('click',e=>{if(e.detail===0&&game&&!mode){wake();game.tap('hudkey')}});
canvas.addEventListener('pointerleave',()=>hover='');
function button(title,classes,fn){
  const b=document.createElement('button');b.textContent=title;b.className=classes;
  b.addEventListener('click',()=>{wake();fx('click');fn()});return b
}
function panel(kind){
  if(!mode){returnFocus=document.activeElement;release()}
  mode=kind;hover='';keyboardTarget='';
  $layer.hidden=false;el('game').inert=true;$close.hidden=kind==='win';$dialog.replaceChildren();
  el('panel').scrollTop=0;
}
function focusFirst(){(mode==='win'?$dialog.querySelector('button'):$close).focus({preventScroll:true})}
function close(){
  if(!mode)return;
  mode='';$layer.hidden=true;el('game').inert=false;
  if(returnFocus?.isConnected&&returnFocus!==document.body)returnFocus.focus({preventScroll:true});
  returnFocus=null
}
const worlds=[['الغرفة',1,9],['الحديقة',10,16],['الحلويات',17,23],['الفضاء',24,30]];
function openMap(){
  mergeProgress();panel('map');
  $dialog.innerHTML='<h2 id="dialogTitle">المراحل</h2><div class="worlds" role="group" aria-label="العوالم"></div><div class="map"></div><div class="progress"></div>';
  const tabs=$dialog.querySelector('.worlds'),grid=$dialog.querySelector('.map');
  worlds.forEach(([name,first,last],j)=>{
    const tab=button('','world',()=>show(j));
    tab.innerHTML=name+'<b>'+ar(first)+'&lrm; – &lrm;'+ar(last)+'</b>';tabs.append(tab);
  });
  function show(j){
    [...tabs.children].forEach((tab,k)=>tab.setAttribute('aria-pressed',String(k===j)));
    grid.replaceChildren();
    const [,first,last]=worlds[j];
    for(let m=first;m<=last;m++){
      const [title,_,art]=levels[m-1],done=solved.has(m);
      let btn=button('','control'+(game.n===m?' yellow':''),()=>setGame(m));
      btn.setAttribute('aria-label','المرحلة '+ar(m)+' '+title+(done?' مكتملة':''));
      btn.title=title;btn.innerHTML='<img alt="" src="art/'+art+'.webp"><span>'+ar(m)+'</span>'+(done?'<svg class="stamp"><use href="#check"/></svg>':'');
      grid.append(btn)
    }
  }
  show(worlds.findIndex(([,a,b])=>game.n>=a&&game.n<=b));
  $dialog.querySelector('.progress').textContent='أنجزت '+ar(solved.size)+' من '+ar(levels.length)+' مرحلة';
  focusFirst()
}
function hint(second=false){
  panel('hint');
  const body=game.hintsFor()[+second];game.hints=Math.max(game.hints,second?2:1);
  $dialog.innerHTML='<img src="art/bulb.webp" alt="" class="hintIcon"><h2 id="dialogTitle">'+(second?'طريقة الحل':'تلميح')+'</h2><p>'+body+'</p>';
  $dialog.append(button('نرجع للغرفة','control big yellow',close));
  if(!second)$dialog.append(button('ورّني الحل','sub',()=>hint(true)));
  focusFirst()
}
function victory(){
  panel('win');
  const last=game.n===levels.length,all=solved.size===levels.length;
  const heading=all?'خلّصت الـ٣٠ مرحلة!':last?'أقلع الصاروخ!':'طلع فلفل!';
  $dialog.innerHTML='<img class="hero" src="art/face3.webp" alt=""><h2 id="dialogTitle">'+heading+'</h2><p>'+game.meta[4]+'</p>';
  if(last||all)$dialog.querySelector('img').src='art/cup.webp';
  $dialog.append(button(last?(all?'العب من البداية':'كمّل المراحل الباقية'):'المرحلة التالية','control big yellow',()=>setGame(last?nextMissing():game.n+1)));
  const group=document.createElement('div');group.className='finishActions';
  group.append(button('إعادة المرحلة','sub',()=>setGame(game.n)),button('المراحل','sub',openMap));
  $dialog.append(group);focusFirst()
}
function action(id,fn){
  el(id).addEventListener('click',()=>{
    if(!game||mode)return;
    wake();fx('click');fn()
  })
}
action('levels',openMap);action('hint',()=>hint());action('restart',()=>setGame(game.n));
el('sound').onclick=()=>{sfx=!sfx;game.muted=!sfx;put('sound',+sfx);paintSound();if(sfx){wake();fx('pop')}else if(ac?.state==='running')ac.suspend().catch(()=>{})};
function dismiss(){if(mode==='win')return;if(game.finished)victory();else close()}
$close.onclick=dismiss;$layer.addEventListener('click',e=>{if(e.target===$layer)dismiss()});
document.addEventListener('keydown',e=>{
  if(!game)return;
  if(e.key==='Escape'){if(mode)dismiss();else game.settle();return}
  if(mode&&e.key==='Tab'){
    const focusable=[...el('panel').querySelectorAll('button:not(:disabled):not([hidden])')];
    let i=focusable.indexOf(document.activeElement);
    if(e.shiftKey&&i===0){focusable.at(-1).focus();e.preventDefault()}
    if(!e.shiftKey&&i===focusable.length-1){focusable[0].focus();e.preventDefault()}
  }
});
document.addEventListener('visibilitychange',()=>{release();if(document.hidden)ac?.suspend().catch(()=>{});else if(ac&&sfx)ac.resume().catch(()=>{})});
window.addEventListener('resize',fit);
new ResizeObserver(fit).observe(stage.parentElement);
async function start(){
  stars();fit();paintSound();
  try{
    await loadArt();
    const requested=Number(get('current',1));
    const index=Number.isInteger(requested)&&levels[requested-1]?requested:1;
    setGame(index);el('loading').hidden=true;requestAnimationFrame(loop)
  }catch(err){
    const loading=el('loading');loading.querySelector('span').textContent='ما اكتمل تحميل الغرفة.';
    loading.append(button('حاول مرّة ثانية','control wide yellow',()=>location.reload()));
    console.error(err)
  }
}
start();
