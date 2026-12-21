// التلفزيون يدير اللعبة، والجوالات ترسل الأزرار.
// الاتصال: WebRTC عن طريق PeerJS، وطريق احتياطي عند تعذّره.
import * as net from './net.js?v=1'
export const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
export const parse=(x,d={})=>{try{return JSON.parse(x)||d}catch{return d}}
export function read(k){try{return parse(localStorage.getItem('air.'+k),null)}catch{return null}}
export function keep(k,v){try{localStorage.setItem('air.'+k,JSON.stringify(v))}catch{}}
export const wait=ms=>new Promise(r=>setTimeout(r,ms))
const CMDS=['start','home','more','less']

// ---------------- التلفزيون ----------------
export class Screen{
  constructor(game,notify){
    this.g=game;this.notify=notify;this.online=new Set();this.lastCmd=new Map();this.lastJson=''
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
    host.on('connect',id=>{this.online.add(id);const p=this.g.player(id);if(p)p.off=false;this.push(id)})
    host.on('close',id=>{this.online.delete(id);const p=this.g.player(id);if(p){p.off=true;p.held=false}})
    host.on('data',(id,m)=>this.receive(id,m))
    this.notify('code',host.code);this.notify('up')
    this.broadcast=setInterval(()=>this.tick(),110)
  }
  push(id){
    const f=this.g.frame()
    this.host?.send(id,{t:'frame',f})
  }
  tick(){
    if(!this.host||!this.online.size)return
    const f=this.g.frame(),s=JSON.stringify(f),now=Date.now()
    if(s===this.lastJson&&now-(this.lastPush||0)<1500)return
    this.lastJson=s;this.lastPush=now
    for(const id of this.online)this.host.send(id,{t:'frame',f})
  }
  receive(id,m){
    if(!m||typeof m!=='object')return
    const g=this.g
    if(m.t==='join'){
      const name=String(m.name||'').trim().slice(0,14),av=Math.max(0,Math.min(7,m.av|0))
      if(!name)return this.host.send(id,{t:'err',e:'name'})
      const taken=g.all.some(p=>!p.bot&&p.id!==id&&p.av===av)
      if(taken&&!g.player(id))return this.host.send(id,{t:'err',e:'taken'})
      const p=g.join(id,name,av)
      if(!p)return this.host.send(id,{t:'err',e:'full'})
      p.off=false
      this.host.send(id,{t:'joined'});this.push(id);this.lastJson=''
      return
    }
    if(m.t==='leave'){g.remove(id);this.lastJson='';return}
    const p=g.player(id)
    if(!p||m.t!=='c')return
    p.off=false
    const a=m.a
    if(CMDS.includes(a)){
      const now=Date.now()
      if(now-(this.lastCmd.get(id)||0)<170)return
      this.lastCmd.set(id,now);g.control(id,a)
    }else if(['up','down','tap','pull'].includes(a))g.control(id,a)
  }
  close(){this.closed=true;clearInterval(this.broadcast)}
}

// ---------------- الجوال ----------------
export async function connectPad(code,key){
  return net.joinHost(code,key,'')
}
export class Handset{
  constructor(client,onFrame,status){
    this.c=client;this.onFrame=onFrame;this.status=status;this.up=false;this.last=Date.now()
    client.on('data',m=>{
      if(this.closed||!m)return
      if(m.t==='frame'&&m.f){this.last=Date.now();this.status('up');this.onFrame(m.f)}
    })
    client.on('lost',()=>this.status('down'))
    client.on('reopen',()=>{this.status('up');this.c.send({t:'c',a:this.up?'up':'down'})})
    this.timer=setInterval(()=>{
      if(Date.now()-this.last>4800)this.status('down')
      if(this.up)this.c.send({t:'c',a:'up'})
    },700)
  }
  send(action){
    if(this.closed||!action)return
    if(action==='up')this.up=true
    else if(action==='down')this.up=false
    this.c.send({t:'c',a:action})
  }
  leave(){this.c.send({t:'leave'})}
  close(){this.closed=true;clearInterval(this.timer);try{this.c.close()}catch{}}
}
