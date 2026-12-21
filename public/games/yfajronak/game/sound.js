// Small original score with six variations, scheduled just ahead of the beat.
export class Sound{
  constructor(game){this.g=game;this.enabled=true;this.beat=0;this.timer=setInterval(()=>this.play(),70)}
  start(){
    if(!this.enabled)return
    const Audio=window.AudioContext||window.webkitAudioContext
    if(!Audio)return
    if(!this.ctx){
      this.ctx=new Audio()
      this.master=this.ctx.createGain();this.master.gain.value=.6;this.master.connect(this.ctx.destination)
    }
    this.ctx.resume().catch(()=>{})
  }
  toggle(){
    this.enabled=!this.enabled
    if(this.enabled)this.start()
    if(this.master)this.master.gain.value=this.enabled?.6:0
  }
  note(f,t,len,level,wave='sine',end=f){
    if(!this.ctx||!this.enabled||this.ctx.state!=='running')return
    const c=this.ctx,osc=c.createOscillator(),gain=c.createGain(),at=c.currentTime+t
    osc.type=wave;osc.frequency.setValueAtTime(f,at);osc.frequency.exponentialRampToValueAtTime(end,at+len)
    gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(level,at+.009)
    gain.gain.exponentialRampToValueAtTime(.0001,at+len)
    osc.connect(gain).connect(this.master);osc.start(at);osc.stop(at+len+.01)
  }
  play(){
    if(!this.enabled||this.ctx?.state!=='running'||document.hidden)return
    const now=this.ctx.currentTime
    if(!this.next||this.next<now)this.next=now+.015
    if(this.next>now+.12)return
    const i=this.beat++%32,w=this.g.world,flight=this.g.live,t=this.next-now
    const root=[261.63,293.66,246.94,329.63,220,293.66][w]
    const seq=[0,4,7,12,9,7,4,2,5,9,12,9,7,4,0,4,9,12,16,12,9,4,0,2,7,11,14,12,7,4,2,7]
    const semi=n=>root*2**(n/12)
    if(i%4===0)this.note(semi([0,5,-3,-5][i>>3]-12),t,.38,.1,'triangle')
    if(i%2===0||flight&&i%3===0)this.note(semi(seq[i]),t,.26,flight?.065:.042,w%2?'triangle':'sine')
    if(flight&&i%2===0)this.note(i%4===0?138:560,t,.095,i%4===0?.16:.032,'sine',46)
    this.next+=flight?(this.g.t>50?.182:.238):.29
  }
  fx(type){
    const notes={join:[493,740],tick:[440],go:[523,659,784,1046],star:[980,1320,1660],close:[660,880],
      podium:[523,659,784,1046,784,1046,1318,1568],lead:[659,987],double:[870,870,1310],
      secret:[659,880,1047,1318],teamWin:[659,880,1100,1318],teamPop:[440,370,220],result:[784,659,523,659,784],surprise:[370,466,554,740],return:[330,495,660]}
    if(notes[type])notes[type].forEach((f,i)=>this.note(f,i*(type==='star'?.052:.105),.25,.23,'triangle'))
    if(type==='pull'){this.note(180,0,.23,.32,'triangle',980);this.note(630,.09,.28,.21,'sine',155)}
    if(type==='pop'){this.note(840,0,.112,.46,'sine',53);this.note(148,.01,.245,.32,'triangle',41);this.note(790,.09,.38,.12,'sine',145)}
    if(type==='bump')this.note(230,0,.18,.2,'sine',76)
    if(type==='fan')this.note(200,0,.41,.13,'triangle',920)
  }
}
