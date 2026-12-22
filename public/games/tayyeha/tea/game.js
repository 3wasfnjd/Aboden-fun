export const names=['أبو شنب','نورة','فهد','أبو سعد','سارة','بدر','أم راشد','بو نعناع']
export const colors=['#ff8357','#55dabc','#ffce46','#ffbd87','#ff99c0','#70c9ff','#c7a4ff','#bfd968']
export const rounds=['حارة الطين','درب النخيل','سوق الليل','زحمة العصر','هبّة غبار','آخر طلب']
export const tips=['اضغط عكس ميل الكوب','عاكس الهوا قبل يطيح الكوب','ثبّت الكوب عند المطبّات','انتبه من خبطة جارك','الهوا يغيّر اتجاهه بسرعة','آخر عشر ثواني بدبل النقاط!']
const runner=(id,name,av,bot=false)=>({id,name,av,bot,off:false,score:0,dir:0,gain:0,spills:0,events:0})
const reset=p=>Object.assign(p,{dir:0,x:0,v:0,roll:0,fall:0,jump:0,think:0,tap:0,cool:0,next:0,gain:0,streak:0,risk:false,flash:0,help:false})
export class Game{
 constructor(emit=()=>{},random=Math.random){
  this.emit=emit;this.random=random;this.phase='lobby';this.players=[];this.queue=[]
  this.t=this.round=this.n=0;this.bot(1);this.bot(2)
 }
 get live(){return this.phase==='race'}
 get all(){return this.players.concat(this.queue)}
 get humans(){return this.all.filter(p=>!p.bot)}
 get order(){return this.players.slice().sort((a,b)=>Math.round(b.score)-Math.round(a.score)||a.spills-b.spills)}
 get left(){return Math.max(0,Math.ceil(({ready:5,race:50,result:6}[this.phase]||0)-this.t))}
 player(id){return this.all.find(p=>p.id===id)}
 free(list){return names.findIndex((_,i)=>!list.some(p=>p.av===i))}
 bot(av=this.free(this.players)){if(av>=0)this.players.push(runner('bot'+ ++this.n,names[av],av,true))}
 remove(id){
  this.players=this.players.filter(p=>p.id!==id);this.queue=this.queue.filter(p=>p.id!==id)
  if(!this.players.length&&this.phase!=='lobby')this.home()
 }
 less(){this.remove(this.players.slice().reverse().find(p=>p.bot)?.id)}
 join(id,name,av){
  if(this.player(id))return this.player(id)
  if(this.humans.length>=8)return null
  const p=runner(id,name,this.humans.some(q=>q.av===av)?this.free(this.humans):av)
  if(this.phase==='lobby')this.seat(p)
  else{p.waiting=true;this.queue.push(p)}
  this.emit('arrival',p);return p
 }
 seat(p){
  const other=this.players.find(q=>q.bot&&q.av===p.av)
  if(this.players.length===8){if(other)this.remove(other.id);else this.less()}
  else if(other){other.av=this.free(this.players);other.name=names[other.av]}
  p.waiting=false;this.players.push(p);this.players.sort((a,b)=>Number(a.bot)-Number(b.bot))
 }
 admit(inherit){
  const middle=this.order[Math.floor(this.players.length/2)]?.score||0
  for(const p of this.queue.splice(0)){this.seat(p);p.score=inherit?Math.floor(middle*.9):0}
 }
 change(phase){
  this.phase=phase;this.t=this.slow=this.msgTime=this.shake=0;this.h=null;this.emit(phase)
 }
 home(){
  this.change('lobby');this.remove('local');this.round=0;this.admit(false)
  for(const p of this.players){reset(p);p.score=p.spills=0}
 }
 start(){
  if(!['final','lobby'].includes(this.phase))return
  this.admit(false)
  if(!this.humans.length)this.join('local','أنت',0)
  for(const p of this.players)p.score=p.spills=0
  this.round=0;this.prepare()
 }
 prepare(){
  this.admit(true);this.players.forEach(reset);this.next=5;this.hits=0;this.prev='';this.lastCall=0
  this.seed=this.random()*7;this.change('ready')
 }
 control(id,a){
  const p=this.player(id)
  if(id!=='tv'&&(!p||p.bot))return
  if(a==='home')return this.home()
  if(a==='start')return this.start()
  if(this.phase==='lobby'){
   if(a==='more'&&this.players.filter(p=>p.bot).length<7)this.bot()
   if(a==='less')this.less()
  }
  // Read only a direction. Repeat presses cannot add forces.
  if(this.live&&p&&!p.waiting&&['rightTap','leftTap'].includes(a)&&p.cool<=0){p.tap=.09;p.dir=a==='rightTap'?1:-1;p.cool=.1;return}
  if(!this.live||!p||p.waiting||![-1,0,1].includes(a))return
  p.next=a
  if(!a&&p.tap<=0)p.dir=0
 }
 frame(){
  const order=this.order
  return {phase:this.phase,round:this.round,time:this.left,players:this.all.map(p=>({
   id:p.id,name:p.name,av:p.av,bot:p.bot,waiting:p.waiting,rank:order.indexOf(p)+1,
   score:Math.floor(p.score),gain:Math.floor(p.gain),events:p.events,event:p.event,
   state:p.fall>0?'نصبّ لك…':Math.abs(p.x)>.72?'انتبه!':p.help?'دفعة لحاق':Math.abs(p.x)<=.27?'ثابت!':'وازن الكوب'
  }))}
 }
 say(text){this.msg=text;this.msgTime=1.7}
 event(p,kind){p.event=kind;p.events++;this.emit(kind,p)}
 award(p,n){let add=n*(p.help?1.25:1)*(this.t>=40?2:1);p.gain+=add;p.score+=add}
 hazard(){
  const plan=['bwgbwgb','wwgbwgc','bcgbbgw','cwgccgw','wbwwwgb','cwgbcgw'][this.round]
  let kind=plan[this.hits++%7]
  if(kind==='c'&&this.players.length<2)kind='b'
  this.h={kind,age:0,side:this.random()<.5?-1:1,pair:Math.floor(this.random()*(this.players.length-1))}
  this.next=this.t+6.5+this.random()*.65-this.round*.19;this.emit('warning')
 }
 impact(h){
  h.hit=true;const k=h.kind
  if(k==='b'||k==='c')this.shake=.31
  this.players.forEach((p,i)=>{
   if(p.fall>0)return
   if(k==='b'){p.jump=.48;p.v+=h.side*(1.18+this.round*.07)}
   if(k==='w')p.v+=h.side*.65
   if(k==='c'&&(i===h.pair||i===h.pair+1)){p.jump=.34;p.v+=i===h.pair?-1.53:1.53}
   if(k==='g'&&Math.abs(p.x)<=.27){this.award(p,24);p.flash=1.3;this.event(p,'gift')}
  })
  this.emit(k)
 }
 tick(dt){
  if(['lobby','final'].includes(this.phase))return
  if(this.slow>0){this.slow-=dt;dt*=.46}
  const before=this.left
  this.t+=dt
  if(this.left!==before&&this.left<=3&&this.left)this.emit('tick')
  if(this.phase==='ready'){if(this.t>=5)this.change('race');return}
  if(this.phase==='result'){
   if(this.t>=6){if(this.round===5)this.change('final');else{this.round++;this.prepare()}}
   return
  }
  const t=this.t,r=this.round
  this.shake-=dt;this.msgTime-=dt
  if(t>=40&&t-dt<40)this.emit('double')
  if(t>=this.next&&t<48)this.hazard()
  let h=this.h
  if(h){
   h.age+=dt
   if(!h.hit&&h.age>=1.65)this.impact(h)
   if(h.age>3.24)this.h=h=null
  }
  const top=this.order[0],wind=h?.hit&&h.kind==='w'?h.side*1.68:0
  const road=(1+r*.13)*(.91*Math.sin(t*1.72+this.seed)+.72*Math.sin(t*.81+1)+.43*Math.cos(t*3.18))
  for(const p of this.players){
   p.tap-=dt;p.flash-=dt;p.jump-=dt;p.cool-=dt
   p.help=top.score-p.score>85
   if(p.fall>0){
    if((p.fall-=dt)<=0){p.v=p.x=p.roll=0;p.risk=false;this.event(p,'refill')}
    continue
   }
   if(p.bot||p.off){
    if((p.think-=dt)<=0){
     p.think=.32+this.random()*.32
     let e=p.x+.25*p.v+(this.random()-.5)*.55
     p.dir=Math.abs(e)<.24||this.random()<.16?0:-Math.sign(e)
    }
   }else if(p.cool<=0&&p.next!==p.dir){p.dir=p.next;p.cool=.085}
   const torque=Math.max(-7.6,Math.min(7.6,road+wind+p.x*1.1+p.dir*5.9))
   p.roll+=(torque-p.roll)*dt*11
   p.v+=(p.roll-2.8*p.v)*dt;p.x+=p.v*dt
   const x=Math.abs(p.x)
   if(x>=1){
    p.x=Math.sign(p.x);p.fall=1.7;p.spills++;p.streak=0;this.event(p,'drop')
    if(this.msgTime<=0)this.say(p.name+' طيّح الشاي!')
    continue
   }
   if(x>.82)p.risk=true
   if(p.risk&&x<.38){
    p.risk=false;this.event(p,'save')
    if(this.msgTime<=0){this.say('لحقتها يا '+p.name+'!');this.slow=.5}
   }
   this.award(p,dt*(x<=.27?7:2))
   p.streak=x<=.27?p.streak+dt:0
   if(p.streak>=2.5){this.award(p,10);p.streak=0;p.flash=.75;this.event(p,'streak')}
  }
  if(this.prev&&top.id!==this.prev&&t-this.lastCall>6&&this.msgTime<0&&this.player(this.prev)){
   this.say(top.name+' سبق '+this.player(this.prev).name+'!');this.lastCall=t
  }
  this.prev=top.id
  if(t>=50){
   for(const p of this.players){p.gain=Math.round(p.gain);p.score=Math.round(p.score)}
   this.change('result')
  }
 }
}
