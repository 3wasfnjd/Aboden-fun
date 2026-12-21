import {art,colors} from './match.js'
import {url} from './view.js'
export const $=id=>document.getElementById(id)
export const loc=new URLSearchParams(location.search).has('local')?'&local=1':''
export const root=$('game')
export const path={
 sound:'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 5q7 7 0 14',
 mute:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
 full:'M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5',
 home:'m3 11 9-8 9 8v9h-6v-7H9v7H3z',
 help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0 M9 9a3 3 0 1 1 4.7 2.5Q12 12.5 12 14 M12 17h.01',
 close:'M6 6l12 12 M18 6 6 18',
 copy:'M8 8h12v13H8z M4 15H3V3h12v1',
 pad:'M7 6h10Q21 6 22 17q0 4-4 1l-3-3H9l-3 3q-4 3-4-1Q3 6 7 6z M6 10h4 M8 8v4 M15 11h.2 M18 9h.2',
 bot:'M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2 M12 7V3 M10 3h4 M8 12v2 M16 12v2 M1 12v3 M23 12v3',
 people:'M15 8a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 0 1 7.4 0 M4 20q0-6 7-6t7 6 M18 5q6 3 0 7 M20 15q3 1 3 5',
 check:'m4 12 5 5L20 6',
 play:'M6 3 20 12 6 21z'
}
export const icon=k=>'<svg viewBox="0 0 24 24" fill="'+(k==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true"><path d="'+path[k]+'"/></svg>'
export const tool=(id,k,name)=>'<button id="'+id+'" class="icon" title="'+name+'" aria-label="'+name+'">'+icon(k)+'</button>'
export const pic=(name,cls='')=>'<img draggable="false" class="'+cls+'" alt="" src="'+url(name)+'">'
export const avatar=i=>'<span class="portrait" style="--p:'+colors[i]+'">'+pic(art[i])+'</span>'
export const safe=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
export const bind=(id,fn)=>$(id).onclick=fn
export const style=(el,key,val)=>{if(el.style[key]!==val)el.style[key]=val}
export const show=(id,on)=>{$(id).hidden=!on}
export const put=(id,txt)=>{if($(id).textContent!==String(txt))$(id).textContent=txt}
export function modal(title,copy,yes,cb,cancel='إلغاء'){
  $('popup')?.remove()
  const dialog=document.createElement('dialog');dialog.id='popup';dialog.className='glass'
  dialog.innerHTML='<h2>'+title+'</h2><div>'+copy+'</div><footer><button class="gold" id="yes">'+yes+'</button>'+(cb?'<button id="no">'+cancel+'</button>':'')+'</footer>'
  root.append(dialog);dialog.showModal()
  bind('yes',()=>{dialog.close();cb?.()})
  if(cb)bind('no',()=>dialog.close())
  dialog.onclose=()=>dialog.remove()
}
export function help(){
  modal('كيف تلعب؟',`
    <p>افتح اللعبة على التلفزيون، وخلّ كل لاعب يمسح الرمز بجواله. تقدر تبدأ لحالك من نفس الشاشة.</p>
    <section class="guide">${pic('balloon')}<span>اضغط باستمرار عشان ترتفع، وارفع إصبعك عشان تنزل.</span></section>
    <section class="guide">${pic('fish')}<span>اسحب اللي مربوطين فيك نحو العوائق. إذا فرقع بالونك ترجع بعد ٣ ثوانٍ.</span></section>
    <section class="guide">${pic('star')}<span>النجمة ٥ نقاط، والتفجير بالسحب ١٥. آخر ١٠ ثوانٍ النقاط تتضاعف!</span></section>
    <p>٦ جولات، كل جولة دقيقة. مع بداية كل جولة نقرّب المتأخرين إلى ٥٥ نقطة من المتصدر. أعلى مجموع يفوز.</p>
    <small>على لوحة المفاتيح، زر المسافة للنفخ و Enter للسحب.</small>`,'فهمت')
}
export function home(cb){
  modal('نرجع للقائمة؟','بتنتهي المباراة الحالية لكل اللاعبين.','إنهاء المباراة',cb,'نكمل اللعب')
}
export function steppers(){
  return `<div class="step"><span>${icon('bot')} منافسون آليون</span><div dir="ltr"><button id="less" aria-label="إنقاص المنافسين">−</button><b id="botcount">2</b><button id="more" aria-label="زيادة المنافسين">+</button></div></div>`
}
export function setBots(f){
  put('botcount',f.bots);$('less').disabled=f.bots<=0;$('more').disabled=f.players.length>=8
}
export function holdButtons(up,pull,send){
  let active=null
  const release=e=>{
    if(active===null||(e?.pointerId!=null&&e.pointerId!==active))return
    active=null;up.classList.remove('push');send('down')
  }
  up.onpointerdown=e=>{
    e.preventDefault()
    if(active!==null||up.disabled||e.button!==0)return
    active=e.pointerId;up.setPointerCapture?.(active);up.classList.add('push');send('up')
  }
  up.onpointerup=up.onlostpointercapture=up.onpointercancel=release
  pull.onpointerdown=e=>{
    e.preventDefault()
    if(!pull.disabled&&e.button===0)send('pull')
  }
  pull.onclick=e=>{if(e.detail===0)send('pull')}
  up.onclick=e=>{if(e.detail===0)send('tap')}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release()})
  window.addEventListener('blur',()=>release())
}
export async function awake(){
  try{if(navigator.wakeLock&&document.visibilityState==='visible')await navigator.wakeLock.request('screen')}catch{}
}
