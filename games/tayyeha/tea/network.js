// التلفزيون يحسب اللعب، والجوالات ترسل الاتجاه والأزرار.
// الاتصال: WebRTC عن طريق PeerJS، وطريق احتياطي عند تعذّره.
import * as net from './net.js?v=1'
export const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
export const parse=(x,d={})=>{try{return JSON.parse(x)||d}catch{return d}}
export function read(k){try{return parse(localStorage.getItem('tea.'+k),null)}catch{return null}}
export function keep(k,v){try{localStorage.setItem('tea.'+k,JSON.stringify(v))}catch{}}
export const wait=ms=>new Promise(r=>setTimeout(r,ms))
const CMDS=['start','home','more','less']

// ---------------- التلفزيون ----------------
export class Screen{
  constructor(game,notify){
    this.g=game;this.notify=notify;this.online=new Set();this.lastCmd=new Map();this.seen=new Map();this.lastJson=''
    this.open()
  }
  async open(){
    let host=null
    for(let i=0;i<4&&!host&&!this.closed;i++){
      try{host=await net.createHost(net.makeCode())}catch(e){if(e?.message==='nopeer')break;await wait(800)}
    }
    if(this.closed)return
    if(!host){this.notify('down');setTimeout(()=>this.open(),5000);return}
    this.host=host
    host.on('connect',id=>{this.online.add(id);this.seen.set(id,Date.now());const p=this.g.player(id);if(p)p.off=false;this.push(id)})
    host.on('close',id=>{this.online.delete(id);const p=this.g.player(id);if(p){p.off=true;this.g.control(id,0)}})
    host.on('data',(id,m)=>this.receive(id,m))
    this.notify('code',host.code);this.notify('up')
    this.broadcast=setInterval(()=>this.tick(),115)
  }
  push(id){this.host?.send(id,{t:'frame',f:this.g.frame()})}
  tick(){
    const now=Date.now()
    // جوال ساكت فترة طويلة: نخلي المساعد يتحكم
    for(const [id,t] of this.seen){const p=this.g.player(id);if(p&&now-t>9500)p.off=true;if(p&&now-t>1800&&p.dir)this.g.control(id,0)}
    if(!this.host||!this.online.size)return
    const f=this.g.frame(),s=JSON.stringify(f)
    if(s===this.lastJson&&now-(this.lastPush||0)<1500)return
    this.lastJson=s;this.lastPush=now
    for(const id of this.online)this.host.send(id,{t:'frame',f})
  }
  receive(id,m){
    if(!m||typeof m!=='object')return
    const g=this.g
    this.seen.set(id,Date.now())
    if(m.t==='join'){
      const name=String(m.name||'').trim().slice(0,14),av=Math.max(0,Math.min(7,m.av|0))
      if(!name)return this.host.send(id,{t:'err',e:'name'})
      if(!g.player(id)&&g.humans.length>=8)return this.host.send(id,{t:'err',e:'full'})
      const p=g.join(id,name,av)
      if(!p)return this.host.send(id,{t:'err',e:'full'})
      p.off=false
      this.host.send(id,{t:'joined'});this.push(id);this.lastJson=''
      return
    }
    if(m.t==='leave'){g.remove(id);this.seen.delete(id);this.lastJson='';return}
    const p=g.player(id)
    if(!p||m.t!=='c')return
    p.off=false
    const a=m.a
    if(CMDS.includes(a)){
      const now=Date.now()
      if(now-(this.lastCmd.get(id)||0)<170)return
      this.lastCmd.set(id,now);g.control(id,a)
    }else if([-1,0,1].includes(a)||a==='leftTap'||a==='rightTap')g.control(id,a)
  }
  close(){this.closed=true;clearInterval(this.broadcast)}
}

// ---------------- الجوال ----------------
export async function connectPad(code,key){return net.joinHost(code,key,'')}
export class Handset{
  constructor(client,onFrame,status){
    this.c=client;this.onFrame=onFrame;this.status=status;this.dir=0;this.last=Date.now();this.down=0
    client.on('data',m=>{
      if(this.closed||!m)return
      if(m.t==='frame'&&m.f){this.last=Date.now();this.status('up');this.onFrame(m.f)}
    })
    client.on('lost',()=>this.status('down'))
    client.on('reopen',()=>{this.status('up');this.c.send({t:'c',a:this.dir})})
    this.timer=setInterval(()=>{
      if(Date.now()-this.last>4800)this.status('down')
      this.c.send({t:'c',a:this.dir})          // نبضة: تبقي الاتجاه وتعلن إن الجوال حي
    },700)
  }
  send(action){
    if(this.closed)return
    if([-1,0,1].includes(action)){
      const prev=this.dir
      // ضغطة سريعة: نرسلها كدفعة واحدة عشان ما تضيع
      if(action&&!prev)this.down=Date.now()
      if(!action&&prev&&Date.now()-this.down<110)this.c.send({t:'c',a:prev===1?'rightTap':'leftTap'})
      this.dir=action
    }
    this.c.send({t:'c',a:action})
  }
  leave(){this.c.send({t:'leave'})}
  close(){this.closed=true;clearInterval(this.timer);try{this.c.close()}catch{}}
}
