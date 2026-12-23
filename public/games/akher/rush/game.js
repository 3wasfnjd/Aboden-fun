export const names=['لولو','مشمش','توتة','باندا','فوفو','غيمة','بيرلا','بسكوت']
export const colors=['#ff85bd','#34e2d1','#be95ff','#ffda38','#b3eb51','#8be8ff','#ff755c','#92a7ff']
export const items=['شنطة','سنيكرز','عطر','سمّاعة','تاج','كاميرا','هدية','الشنطة الذهبية']
export const rounds=['فتحت الأبواب!','العربات الفالتة','هدايا غامضة','سباق التيجان','زحمة آخر الليل','التصفية الكبرى']
export const tips=['اختاري جهة، ثم اضغطي شدّي بسرعة','اقفزي عند التنبيه عشان ما تصدمك العربة','الهدية تخبّي بين ٣ و١٦ نقطة','كل تاج يسوى ١٥ نقطة','انتبهي للعربات في كل عرض','كل القطع بدبل النقاط!']
const reset=p=>Object.assign(p,{side:-1,power:0,taps:0,credit:1,hit:false,jumped:false,jumpAt:-5,stun:0,win:false,prize:0,state:'جاهزة',next:0})
const player=(id,name,av,bot=false)=>reset({id,name,av,bot,off:false,score:0,gain:0,wins:0,events:0,boost:0})
export class Game{
 constructor(emit=()=>{},random=Math.random){
  this.emit=emit;this.random=random;this.phase='lobby';this.players=[];this.queue=[]
  this.t=this.round=this.n=this.serial=0;this.bot(1);this.bot(2)
 }
 get live(){return ['choose','pull','prize'].includes(this.phase)}
 get all(){return this.players.concat(this.queue)}
 get humans(){return this.all.filter(p=>!p.bot)}
 get order(){return this.players.slice().sort((a,b)=>b.score-a.score||b.wins-a.wins)}
 get duration(){return ({ready:4,choose:this.sale?1.65:2.55,pull:4,prize:1.25,result:4}[this.phase]||0)}
 get left(){return Math.max(0,Math.ceil(this.duration-this.t))}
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
  this.phase=phase;this.t=0;this.emit(phase)
 }
 home(){
  this.change('lobby');this.remove('local');this.round=0;this.admit(false)
  for(const p of this.players){reset(p);p.score=p.gain=p.wins=0}
 }
 start(){
  if(!['final','lobby'].includes(this.phase))return
  this.admit(false)
  if(!this.humans.length)this.join('local','أنتِ',this.players.some(p=>p.av===0)?this.free(this.players):0)
  for(const p of this.players)p.score=p.gain=p.wins=0
  this.round=0;this.prepare()
 }
 prepare(){
  this.admit(true);this.index=-1;this.sale=false
  for(const p of this.players){reset(p);p.gain=0}
  this.change('ready')
 }
 event(p,k,msg){p.events++;p.event=k;p.state=msg;this.emit(k,p)}
 offer(){
  this.index++;this.serial++
  this.sale=this.index===6
  this.cart=(this.round===1||this.round===4||(this.index+this.round)%2===1||this.sale)?1.9+this.random()*1.28:0
  this.warned=this.crashed=false
  const r=n=>Math.floor(this.random()*n),mul=this.round===5?2:1
  let a=this.round===2?6:this.round===3?4:r(6),b=r(6)
  if(b===a)b=(b+1)%6
  const values=this.random()>.5?[5+r(3),9+r(4)]:[9+r(4),5+r(3)]
  this.goods=this.sale?[{id:7,value:20*mul}]:[a,b].map((id,i)=>({id,value:mul*(id===6?3+r(14):id===4&&this.round===3?15:values[i])}))
  const top=this.order[0]?.score||0
  for(const p of this.players){
   reset(p);p.boost=Math.min(3,Math.floor((top-p.score)/14))
   p.pick=.35+this.random()*1.55
   if(this.sale)p.side=0
   p.state=this.sale?'الكل على الذهبية!':'اختاري جهة'
  }
  this.change('choose')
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
  if(this.phase==='choose'&&!this.sale&&(a==='left'||a==='right')){
   p.side=Number(a==='right')
   this.event(p,'select',p.side?'يمين':'يسار')
  }
  if(this.phase==='pull'){
   if(a==='pull')this.press(p,1)
   if(a==='jump'&&this.cart&&!p.jumped&&this.t<this.cart){
    p.jumped=true;p.jumpAt=this.t
    this.event(p,'jump',this.cart-this.t<=1?'قفزة!':'قفزتي بدري!')
   }
  }
 }
 // The TV owns the clock and tap budget. Accept a small burst for batched mobile packets.
 press(p,count){
  if(this.phase!=='pull'||p.waiting||p.stun>this.t||!Number.isInteger(count)||count<=0)return
  let add=Math.min(count,Math.floor(p.credit),1+Math.floor(this.t*7)-p.taps)
  if(add<1)return
  p.credit-=add;p.taps+=add;p.lastTap=this.t
  p.power+=add+(p.taps===add?p.boost:0)
  this.emit('tap',p)
 }
 beginPull(){
  for(const p of this.players){
   if(p.side<0)p.side=this.players.indexOf(p)%this.goods.length
   p.next=.23+this.random()*.3;p.rate=.19+this.random()*.14
   p.jumpBot=this.cart&&this.random()<.63?this.cart-.26-this.random()*.55:10
   p.state='شدّي بسرعة!';p.lastTap=-1
  }
  this.change('pull')
 }
 settle(){
  for(const [side,it] of this.goods.entries()){
   const list=this.players.filter(p=>p.side===side&&p.taps>0).sort((a,b)=>b.power-a.power||a.lastTap-b.lastTap)
   for(const [i,p] of list.entries()){
    p.win=i===0;p.prize=p.win?it.value:Math.min(3,Math.floor(p.taps/5))
    p.score+=p.prize;p.gain+=p.prize
    if(p.win)p.wins++
    this.event(p,p.win?'cash':'lose',p.win?'خطفتي '+items[it.id]+'!':'سبقتك '+list[0].name)
   }
  }
  for(const p of this.players)if(!p.taps)p.state='راحت عليك!'
  this.change('prize')
 }
 tick(dt){
  if(!this.duration)return
  this.t+=dt
  if(this.phase==='choose'){
   for(const p of this.players)if((p.bot||p.off)&&p.side<0&&this.t>=p.pick){
    const expensive=Number(this.goods[1].value>this.goods[0].value)
    p.side=this.random()<.65?expensive:1-expensive
   }
  }
  if(this.phase==='pull'){
   if(this.cart&&!this.warned&&this.t>=this.cart-1){this.warned=true;this.emit('alert')}
   if(this.cart&&!this.crashed&&this.t>=this.cart){
    this.crashed=true
    for(const p of this.players){
     if(this.t-p.jumpAt<=1.025)this.event(p,'safe','عدّت بسلام!')
     else{
      p.power=Math.max(0,p.power-3);p.hit=true;p.stun=this.t+.38;p.credit=0
      this.event(p,'bump','صدمة! −٣')
     }
    }
   }
   for(const p of this.players){
    p.credit=Math.min(4,p.credit+7*dt)
    if(!p.bot&&!p.off)continue
    if(this.t>=p.next){this.press(p,1);p.next=this.t+p.rate+this.random()*.085}
    if(this.t>=p.jumpBot&&this.t<this.cart){p.jumped=true;p.jumpAt=this.t;p.jumpBot=10}
   }
  }
  if(this.t+1e-7<this.duration)return
  switch(this.phase){
   case 'ready':this.offer();break
   case 'choose':this.beginPull();break
   case 'pull':this.settle();break
   case 'prize':if(this.index===6)this.change('result');else this.offer();break
   case 'result':if(this.round===5)this.change('final');else{this.round++;this.prepare()}break
  }
 }
 frame(){
  const order=this.order
  return {phase:this.phase,round:this.round,time:this.left,serial:this.serial,sale:this.sale,
   alert:this.phase==='pull'&&this.warned&&!this.crashed,cart:!!this.cart,
   players:this.all.map(p=>({id:p.id,name:p.name,av:p.av,bot:p.bot,waiting:p.waiting,rank:order.indexOf(p)+1,
   score:p.score,gain:p.gain,events:p.events,event:p.event,state:p.state,side:p.side,power:p.power,boost:p.boost,jumped:p.jumped,win:p.win,prize:p.prize}))}
 }
}
