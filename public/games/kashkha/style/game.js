import {names,colors,rounds,score,matches,seconds,deck,closet} from './closet.js'
const player=(id,name,av,bot=false)=>({id,name,av,bot,off:false,score:0,gain:0,votes:0,fun:0,events:0,look:Array(7).fill(-1)})
const reset=p=>Object.assign(p,{look:Array(7).fill(-1),gain:0,choice:null,last:-1,lastCard:-1,acted:-1,swaps:3,cool:0,state:'جاهزة',funRound:0,flash:0})
export class Game{
 constructor(emit=()=>{},random=Math.random){
  this.emit=emit;this.random=random;this.phase='lobby';this.players=[];this.queue=[]
  this.t=this.round=this.n=0;this.bot(1);this.bot(2)
 }
 get live(){return this.phase==='dress'||this.phase==='runway'}
 get all(){return this.players.concat(this.queue)}
 get humans(){return this.all.filter(p=>!p.bot)}
 points(p){return p.score+(this.phase==='dress'?score(p.look,this.theme).total:0)}
 get order(){return this.players.slice().sort((a,b)=>this.points(b)-this.points(a)||b.votes-a.votes)}
 get left(){return Math.max(0,Math.ceil(({ready:5,dress:60,runway:13,result:6}[this.phase]||0)-this.t))}
 player(id){return this.all.find(p=>p.id===id)}
 free(list){return names.findIndex((_,i)=>!list.some(p=>p.av===i))}
 bot(av=this.free(this.players)){if(av>=0)this.players.push(player('bot'+ ++this.n,names[av],av,true))}
 remove(id){
  this.players=this.players.filter(p=>p.id!==id);this.queue=this.queue.filter(p=>p.id!==id)
  if(!this.players.length&&this.phase!=='lobby')this.home()
 }
 less(){this.remove(this.players.slice().reverse().find(p=>p.bot)?.id)}
 join(id,name,av){
  if(this.player(id))return this.player(id)
  if(this.humans.length>=8)return null
  const p=player(id,name,this.humans.some(q=>q.av===av)?this.free(this.humans):av)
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
  for(const p of this.players){reset(p);p.score=p.votes=p.fun=0}
 }
 start(){
  if(!['final','lobby'].includes(this.phase))return
  this.admit(false)
  if(!this.humans.length)this.join('local','أنتِ',this.players.some(p=>p.av===0)?this.free(this.players):0)
  for(const p of this.players)p.score=p.votes=p.fun=0
  this.award=null;this.popular=null;this.round=0;this.prepare()
 }
 prepare(){
  this.admit(true)
  const top=this.order[0]?.score||0
  for(const p of this.players){reset(p);if(top-p.score>18)p.swaps=5}
  this.theme=this.round;this.nextTheme=[2,4].includes(this.round)?(this.round+1+Math.floor(this.random()*5))%6:this.round
  this.cards=deck(this.theme,this.nextTheme,this.round,this.random)
  this.leader=null;this.index=-1;this.msg='';this.until=0;this.change('ready')
 }
 get card(){return this.cards?.[this.index]}
 get focus(){return Math.min(this.players.length-1,Math.floor(this.t*this.players.length/13))}
 event(p,k,msg){
  p.state=msg;p.event=k;p.events++;p.flash=.42;this.emit(k,p)
 }
 say(s,k,span=2){this.msg=s;this.until=this.t+span;this.emit(k)}
 wear(p,id,k='take'){
  const item=closet[id];p.look[item.slot]=id;p.last=item.slot
  if(id===127)p.funRound+=4
  this.event(p,k,item.name)
 }
 control(id,a){
  const p=this.player(id)
  if(id!=='tv'&&(!p||p.bot))return
  if(a==='home')return this.home()
  if(a==='start')return this.start()
  if(this.phase==='lobby'){
   if(a==='more'&&this.players.filter(p=>p.bot).length<7)this.bot()
   if(a==='less')this.less()
   return
  }
  if(!p||p.waiting)return
  if(this.phase==='runway'&&typeof a==='string'&&a.startsWith('vote:')&&!p.choice){
   const target=this.players.find(q=>q.av===Number(a.slice(5)))
   if(!target||target===p)return
   p.choice=target.id;target.votes++;this.event(p,'heart','صوّتِ لـ '+target.name)
   return
  }
  if(this.phase!=='dress'||p.cool>0)return
  if(a==='take'&&p.lastCard!==this.index){
   p.lastCard=this.index;p.cool=.23
   if(this.card.taken){this.event(p,'miss','سبقتك '+this.card.taken);return}
   if(this.card.kind==='rare'){
    this.card.taken=p.name;this.say('الألماسة من نصيب '+p.name+'!','rare')
   }
   this.wear(p,this.card.id,this.card.kind==='mystery'?'reveal':'take')
   if(this.card.kind==='mystery')this.say('طلع في الشنطة '+closet[this.card.id].name+'!','reveal',1.4)
  }else if(a==='swap'){
   p.cool=.34
   if(!p.swaps||p.last<0||p.look[p.last]<0)return this.event(p,'miss',p.swaps?'اختاري قطعة أول':'خلص التبديل')
   const options=closet.filter(it=>it.id<126&&it.slot===p.last&&it.id!==p.look[p.last])
   const pool=this.random()<.55?options.filter(it=>matches(it,this.theme)):options
   p.swaps--;this.wear(p,pool[Math.floor(this.random()*pool.length)].id,'swap')
  }
 }
 surprise(){
  if(this.index===7&&[0,2,3,5].includes(this.round)){
   this.wind=this.t+2.6
   for(const p of this.players){
    const slot=p.look[3]>=0?3:6
    if(p.look[slot]>=0){p.look[slot]=-1;p.funRound++;this.event(p,'wind','طار مع الهوا!')}
   }
   this.say('هبّة هوا! انتبهي لشعرك','wind')
  }
  if(this.index===14&&[1,3,4,5].includes(this.round)){
   let list=this.players.filter(p=>p.look.some(i=>i>=0))
   if(list.length>=2){
    const a=list.splice(Math.floor(this.random()*list.length),1)[0],b=list[Math.floor(this.random()*list.length)]
    let slots=a.look.map((id,i)=>id!==b.look[i]&&id>=0&&b.look[i]>=0?i:-1).filter(i=>i>=0)
    if(!slots.length)slots=a.look.map((id,i)=>id!==b.look[i]?i:-1).filter(i=>i>=0)
    if(slots.length){
     const s=slots[Math.floor(this.random()*slots.length)]
     ;[a.look[s],b.look[s]]=[b.look[s],a.look[s]]
     for(const p of [a,b]){if(p.look[s]>=0)p.last=s;this.event(p,'trade','تبديل الدولاب!')}
     this.say('تبديل بين '+a.name+' و'+b.name+'!','trade',2.6)
    }
   }
  }
  if(this.index===21&&this.nextTheme!==this.theme){
   this.theme=this.nextTheme;this.say('تغيّرت الدعوة! '+rounds[this.theme],'invite',3.3)
  }
 }
 runway(){
  this.change('runway')
  for(const p of this.players){
   p.detail=score(p.look,this.theme);p.gain=p.detail.total;p.score+=p.gain
   p.fun+=p.funRound+new Set(p.look.filter(i=>i>=0).map(i=>closet[i].theme)).size
   p.state='اختاري إطلالتك المفضّلة'
  }
 }
 tick(dt){
  if(this.phase==='lobby'||this.phase==='final')return
  const was=this.left
  this.t+=dt
  if(was!==this.left&&this.left<=3&&this.left)this.emit('tick')
  if(this.phase==='ready'){
   if(this.t>=5){this.wind=0;this.change('dress');this.stepCard(0)}
  }else if(this.phase==='dress'){
   if(this.t>=60){this.runway();return}
   const i=Math.floor(this.t/seconds)
   if(i!==this.index)this.stepCard(i)
   for(const p of this.players){
    p.flash-=dt;p.cool-=dt
    if((p.bot||p.off)&&this.t>=p.pickAt&&p.acted!==this.index){
     p.acted=this.index
     const item=closet[this.card.id],old=p.look[item.slot]
     if((old<0&&this.random()<.8)||(matches(item,this.theme)&&this.random()<.69)||this.random()<.12)this.wearBot(p)
    }
   }
  }else if(this.phase==='runway'){
   if(this.t>=13)this.change('result')
  }else if(this.phase==='result'&&this.t>=6){
   if(this.round<5){this.round++;this.prepare()}
   else{
    this.popular=this.order.sort((a,b)=>b.votes-a.votes)[0]
    this.award=this.order.sort((a,b)=>b.fun-a.fun)[0]
    this.change('final')
   }
  }
 }
 stepCard(i){
  this.index=i
  if(i>0){
   const [a,b]=this.order
   if(b&&this.points(a)>this.points(b)){
    if(this.leader&&this.leader!==a.name&&this.until<this.t)this.say(a.name+' سبقت '+this.leader+'!','heart',1.4)
    this.leader=a.name
   }
  }
  this.surprise()
  for(const p of this.players)p.pickAt=this.t+.68+this.random()*.99
  this.emit('move')
 }
 wearBot(p){
  if(this.card.taken)return
  if(this.card.kind==='rare'){this.card.taken=p.name;this.say('الألماسة من نصيب '+p.name+'!','rare')}
  this.wear(p,this.card.id)
 }
 frame(){
  const order=this.order
  return {phase:this.phase,round:this.round,theme:this.theme,time:this.left,
   players:this.all.map(p=>({id:p.id,name:p.name,av:p.av,bot:p.bot,waiting:p.waiting,rank:p.waiting?0:1+order.filter(q=>this.points(q)>this.points(p)||this.points(q)===this.points(p)&&q.votes>p.votes).length,
    score:p.score,gain:p.gain,events:p.events,event:p.event,state:p.state,swaps:p.swaps,choice:!!p.choice,
    look:this.phase==='final'?p.look:undefined}))}
 }
}
