import {awake,root} from './ui.js'
import {tv} from './tv.js'
import {pad} from './pad.js'
const params=new URL(location.href).searchParams
try{
  if(sessionStorage.getItem('abodenSplash'))document.getElementById('intro')?.remove()
  else sessionStorage.setItem('abodenSplash','1')
}catch{}
root.addEventListener('contextmenu',e=>{if(e.target.tagName!=='INPUT')e.preventDefault()})
for(const event of ['gesturestart','gesturechange','gestureend'])document.addEventListener(event,e=>e.preventDefault(),{passive:false})
document.addEventListener('visibilitychange',awake)
document.addEventListener('pointerdown',awake,{once:true})
if(params.has('join'))pad((params.get('join')||'').toUpperCase())
else tv()
