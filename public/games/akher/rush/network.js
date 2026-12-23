// التلفزيون يحسب اللعب، والجوالات ترسل الأوامر.
// الاتصال: WebRTC عن طريق PeerJS، وطريق احتياطي عند تعذّره.
import * as net from './net.js?v=1'
export const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
export const parse=(x,d={})=>{try{return JSON.parse(x)||d}catch{return d}}
export function read(k){try{return parse(localStorage.getItem('akher-habba.'+k),null)}catch{return null}}
export function keep(k,v){try{localStorage.setItem('akher-habba.'+k,JSON.stringify(v))}catch{}}
export const wait=ms=>new Promise(r=>setTimeout(r,ms))
const ALLOW=/^(start|home|more|less|left|right|pull|jump)$/,FAST=new Set(['pull','jump']),COOL=115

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
    host.on('close',id=>{this.online.delete(id);const p=this.g.player(id);if(p)p.off=true})
    host.on('data',(id,m)=>this.receive(id,m))
    this.notify('code',host.code);this.notify('up')
    this.broadcast=setInterval(()=>this.tick(),110)
  }
  push(id){this.host?.send(id,{t:'frame',f:this.g.frame()})}
  tick(){
    const now=Date.now()
    for(const [id,t] of this.seen){const p=this.g.player(id);if(p&&now-t>9500)p.off=true}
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
    const p0=g.player(id);if(p0)p0.off=false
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
    if(!p||m.t!=='c'||typeof m.a!=='string'||!ALLOW.test(m.a))return
    if(FAST.has(m.a))return g.control(id,m.a)
    const now=Date.now()
    if(now-(this.lastCmd.get(id)||0)<COOL)return
    this.lastCmd.set(id,now);g.control(id,m.a)
  }
  close(){this.closed=true;clearInterval(this.broadcast)}
}

// ---------------- الجوال ----------------
export async function connectPad(code,key){return net.joinHost(code,key,'')}
export class Handset{
  constructor(client,onFrame,status){
    this.c=client;this.onFrame=onFrame;this.status=status;this.last=Date.now()
    client.on('data',m=>{
      if(this.closed||!m)return
      if(m.t==='frame'&&m.f){this.last=Date.now();this.status('up');this.onFrame(m.f)}
    })
    client.on('lost',()=>this.status('down'))
    client.on('reopen',()=>this.status('up'))
    this.timer=setInterval(()=>{
      if(Date.now()-this.last>4800)this.status('down')
      this.c.send({t:'ping'})
    },1400)
  }
  send(action){
    if(this.closed||!action)return
    if(action==='pull'){if(Date.now()-(this.lastTap||0)<70)return;this.lastTap=Date.now()}
    this.c.send({t:'c',a:String(action)})
  }
  leave(){this.c.send({t:'leave'})}
  close(){this.closed=true;clearInterval(this.timer);try{this.c.close()}catch{}}
}
