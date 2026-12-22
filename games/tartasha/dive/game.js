export const names=['مشمش','لولو','ليمون','توتة','موفي','موج','فستق','فلفل']
export const colors=['#ff9327','#1bd9bb','#ffdc2a','#ff659f','#b68aff','#4ebeff','#96dc34','#ff5144']
export const rounds=['المسبح الأولمبي','النطّاطة','برج الرياض','شاطئ الهوا','مسبح الأمواج','الغطسة الذهبية']
export const tips=['اضغط للشقلبة وارفع إصبعك عند الأخضر','النطّة تتغيّر مع كل قفزة','ارتفاع أكبر، وقت أكثر للشقلبات','الهوا يغيّر سرعة الدوران','انتبه! الموج يغيّر وقت النزول','كل النقاط تتضاعف في النهائي']
const diver=(id,name,av,bot=false)=>({id,name,av,bot,off:false,score:0,dir:0,gain:0,spills:0,events:0})
const reset=p=>Object.assign(p,{dir:0,turn:0,omega:0,hold:0,gain:0,cool:0,land:null,help:false})
export class Game{
 constructor(emit=()=>{},random=Math.random){
  this.emit=emit;this.random=random;this.phase='lobby';this.players=[];this.queue=[]
  this.t=this.round=this.n=0;this.bot(1);this.bot(2)
 }
 get live(){return this.phase==='race'}
 get all(){return this.players.concat(this.queue)}
 get humans(){return this.all.filter(p=>!p.bot)}
 get order(){return this.players.slice().sort((a,b)=>Math.round(b.score)-Math.round(a.score)||a.spills-b.spills)}
 get left(){return Math.max(0,Math.ceil(({ready:5,race:42,replay:4,result:6}[this.phase]||0)-this.t))}
 player(id){return this.all.find(p=>p.id===id)}
 free(list){return names.findIndex((_,i)=>!list.some(p=>p.av===i))}
 bot(av=this.free(this.players)){if(av>=0)this.players.push(diver('bot'+ ++this.n,names[av],av,true))}
 remove(id){
  this.players=this.players.filter(p=>p.id!==id);this.queue=this.queue.filter(p=>p.id!==id)
  if(!this.players.length&&this.phase!=='lobby')this.home()
 }
 less(){this.remove(this.players.slice().reverse().find(p=>p.bot)?.id)}
 join(id,name,av){
  if(this.player(id))return this.player(id)
  if(this.humans.length>=8)return null
  const p=diver(id,name,this.humans.some(q=>q.av===av)?this.free(this.humans):av)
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
  this.phase=phase;this.t=this.shake=0;this.emit(phase)
 }
 home(){
  this.change('lobby');this.remove('local');this.round=0;this.admit(false)
  for(const p of this.players){reset(p);p.score=p.spills=0}
 }
 start(){
  if(!['final','lobby'].includes(this.phase))return
  this.admit(false)
  if(!this.humans.length)this.join('local','أنت',this.players.some(p=>p.av===0)?this.free(this.players):0)
  for(const p of this.players)p.score=p.spills=0
  this.award=null;this.round=0;this.prepare()
 }
 prepare(){
  this.admit(true);this.players.forEach(reset);this.best=null;this.funniest=null;this.jump=-1;this.change('ready')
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
  if(!p||!this.live||p.waiting||!(a===0||a===1))return
  p.dir=a
 }
 frame(){
  const order=this.order
  return {phase:this.phase,round:this.round,time:this.left,players:this.all.map(p=>({
   id:p.id,name:p.name,av:p.av,bot:p.bot,waiting:p.waiting,rank:order.indexOf(p)+1,
   score:p.score,gain:p.gain,events:p.events,event:p.event,
   state:!this.live?'':p.land?p.land.title:this.air<0?'استعدّ':p.hold?'تشقلب!':'طالع الشاشة'
  }))}
 }
 event(p,kind){p.event=kind;p.events++;this.emit(kind,p)}
 begin(j){
  this.jump=j;this.air=-1.8;this.shake=0;this.called=false
  this.speed=[.68,.74,.79,.73,.79,.88][this.round]
  this.flight=[3.85,3.5+this.random()*1.12,4.62,4.12,4.23,4.68][this.round]
  this.board=[4.45,4.4,5.5,4.55,4.7,5.5][this.round]
  this.wind=this.random()<.5?-1:1
  this.waveSeed=this.random()*6
  this.previous=this.order[0]?.id
  const top=this.order[0]?.score||0
  for(const p of this.players){
   const target=Math.floor(this.speed*this.flight-.63)
   const aim=Math.max(0,target-(this.random()<.46?1:0))+.5
   Object.assign(p,{turn:0,omega:0,hold:0,cool:0,y:this.board,x:0,land:null,
    aim:aim+(this.random()-.5)*.33,delay:this.random()*.36,
    help:top-p.score>=130,trace:[],jumped:false})
  }
  this.emit('tick')
 }
 get wave(){return this.round===4?.53*Math.sin(this.air*3.42+this.waveSeed):0}
 get gust(){return this.round===3&&this.air>.84&&this.air<2.42?this.wind*.26:0}
 motion(p,dt){
  const t=this.air
  if(p.land){p.land.age+=dt;return}
  if(t<0){p.y=this.board+.13*Math.sin(t*9);return}
  if(!p.jumped){p.jumped=true;this.event(p,'launch')}
  const a=t/this.flight
  // A shared parabolic trajectory. The wave moves the actual contact surface.
  p.y=.8+(1-a)*(this.board-.8+12.6*a)
  p.x=Math.sin(a*Math.PI*.65)*.42+(this.round===3?this.wind*.42*Math.min(1,Math.max(0,t-.84)):0)
  const auto=p.bot||p.off
  const want=auto?Number(t>p.delay&&p.turn+p.omega*.042<p.aim):p.dir
  p.cool-=dt
  if(!want)p.hold=0
  else if(!p.hold&&p.cool<=0){p.hold=1;p.cool=.13}
  // Holding changes the target angular velocity, never the accumulated angle directly.
  const rate=this.speed+this.gust
  p.omega+=(rate*p.hold-p.omega)*Math.min(1,dt*(p.hold?10:22))
  p.turn+=p.omega*dt
  if(Math.floor(p.turn)>Math.floor(p.turn-p.omega*dt))this.event(p,"flip")
  const size=.65+.23*Math.abs(Math.cos(p.turn*Math.PI*2))
  const y=p.y-this.wave
  p.trace.push({turn:p.turn,x:p.x,y,omega:p.omega,hold:p.hold})
  if(y<=size)this.land(p)
 }
 land(p){
  const mark=judge(p.turn,p.help,this.round===5)
  p.land={...mark,age:0};p.score+=mark.points;p.gain+=mark.points
  if(mark.flop){p.spills++;this.shake=.27}
  this.event(p,mark.flop?'slap':mark.perfect?'perfect':'splash')
  const clip={name:p.name,av:p.av,trace:p.trace,mark}
  if(!this.best||mark.points>this.best.mark.points)this.best=clip
  if(mark.flop&&p.turn>=.25){
   if(!this.funniest||mark.error>this.funniest.mark.error)this.funniest=clip
   if(!this.award||mark.error>this.award.mark.error)this.award=clip
  }
 }
 tick(dt){
  if(['lobby','final'].includes(this.phase))return
  const before=this.left
  this.t+=dt
  if(this.phase==='ready'){
   if(before!==this.left&&this.left<=3&&this.left)this.emit('tick')
   if(this.t>=5){this.change('race');this.begin(0)}
   return
  }
  if(this.phase==='replay'){if(this.t>=4)this.change('result');return}
  if(this.phase==='result'){
   if(this.t>=6){if(this.round===5)this.change('final');else{this.round++;this.prepare()}}
   return
  }
  if(this.t>=42){this.clip=this.funniest||this.best;this.change(this.clip?'replay':'result');return}
  if(Math.floor(this.t/8.4)!==this.jump)this.begin(Math.floor(this.t/8.4))
  this.air=this.t-this.jump*8.4-1.8;this.shake-=dt
  for(const p of this.players)this.motion(p,dt)
  if(!this.called&&this.players.every(p=>p.land)){
   this.called=true
   const top=this.order[0],prev=this.player(this.previous),best=this.players.slice().sort((a,b)=>b.land.points-a.land.points)[0]
   this.msg=prev&&prev!==top?top.id==='local'?'تصدّرت!':top.name+' في الصدارة!':best.land.flop?'وش هالطرطشة!':best.id==='local'?best.land.title:best.name+' .. '+best.land.title
  }
 }
}
// Rotations are measured in revolutions. Head-first is the ideal entry.
export function judge(turn,help=false,gold=false){
 const rotations=Math.floor(turn+.00001),fraction=turn%1
 const head=Math.abs(fraction-.5),feet=Math.min(fraction,1-fraction)
 const error=Math.min(head,feet),flop=turn<.25||error>.133
 const perfect=head<=(help?.072:.052)
 const base=flop?0:(perfect?100:50)+rotations*10
 return {rotations,perfect,flop,error,points:base*(gold?2:1),
  title:turn<.25?'ما تشقلبت!':flop?(fraction<.5?'على البطن!':'على الظهر!'):perfect?'غطسة مثالية!':'دخول مستقيم'}
}
export function green(p){return Math.abs(((p.turn+p.omega*.037)%1)-.5)<=(p.help?.072:.052)}
