export const art=['cat','duck','bunny','aboden','croc','nut','monkey','rooster']
export const cast=['فلفل','بطبوط','لوزة','عبودين','قرموش','بندق','مشمش','كركور']
export const colors=['#ff4254','#12d8d2','#b674ff','#ff9b24','#8bdd39','#4094ff','#ff65be','#ffda34']
export const hues=[0,178,275,31,92,215,326,51]
export const worlds=[
  ['فوق الحارة','انتبه للصبار فوق السطوح!','cactus'],
  ['سوق الجمعة','المراوح تدفّك لفوق!','fan'],
  ['المزرعة','الصبار يقفز بين النخيل!','cactus'],
  ['مدينة الملاهي','السمكة الشوكية تتمايل معك!','fish'],
  ['العاصفة','لا تخلّي البرق يصيدك!','storm'],
  ['الفضاء','جاذبية خفيفة ونيازك سريعة!','rock']
]
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const rand=(a,b)=>a+Math.random()*(b-a)
const choose=a=>a[Math.floor(rand(0,a.length))]
const make=(id,name,av,bot=false)=>({id,name,av,bot,score:0,wait:false,off:false,held:false,dead:0,cool:0,round:0,pops:0,
  rank:0,stars:0,best:0,attacks:0,signal:0,msg:''})
const validName=n=>String(n).replace(/[^\p{L}\p{M}\p{N} _-]/gu,'').trim().slice(0,14)
export class Match {
  constructor(event=()=>{}){
    this.event=event;this.phase='lobby';this.players=[];this.line=[];this.wait=[];this.world=0
    this.t=0;this.fx='';this.objects=[];this.pack=null;this.slow=0;this.serial=0
    this.bots(1);this.bots(1)
  }
  get live(){return this.phase==='flight'}
  get all(){return [...this.players,...this.wait]}
  get roundPlayers(){return this.players.filter(p=>!p.wait)}
  get sorted(){return this.roundPlayers.sort((a,b)=>b.score-a.score||b.stars-a.stars||a.pops-b.pops||b.attacks-a.attacks)}
  player(id){return this.all.find(p=>p.id===id)}
  free(av,skip){
    const taken=this.all.filter(p=>p!==skip).map(p=>p.av)
    return [av,0,1,2,3,4,5,6,7].find(i=>!taken.includes(i))
  }
  bots(n){
    if(this.phase!=='lobby')return
    const pool=this.players.filter(p=>p.bot)
    if(n>0&&this.players.length<8){
      let av=this.free(pool.length%7+1)
      if(av===0&&this.players.length<7)av=this.free([1,2,3,4,5,6,7].find(i=>!this.players.some(p=>p.av===i)))
      this.players.push(make('b'+(++this.serial),cast[av],av,true))
    }else if(n<0&&pool.length)this.players=this.players.filter(p=>p!==pool.at(-1))
  }
  join(id,nick,av){
    if(this.player(id))return this.player(id)
    if(this.all.filter(p=>!p.bot).length>=8)return
    const late=!['lobby','intro'].includes(this.phase)
    let old=this.players.find(p=>p.bot&&p.av===av)
    if(!late&&this.players.length===8){
      old=old||this.players.find(p=>p.bot)
      this.players=this.players.filter(p=>p!==old);old=null
    }
    if(old&&!late){
      old.av=this.free(0,old)
      if(old.av===av)old.av=this.free((av+1)%8)
      old.name=cast[old.av]
    }
    if(late&&this.players.length===8){
      const reserved=this.wait.map(p=>p.replaces)
      const available=this.players.filter(p=>p.bot&&!reserved.includes(p.id))
      const target=available.find(p=>p.av===av)||available[0]
      if(!target)return
      const p=make(id,validName(nick),target.av);p.wait=true;p.replaces=target.id;this.wait.push(p)
      return p
    }
    const p=make(id,validName(nick),this.free(av))
    p.wait=late
    if(late&&old&&!this.all.some(q=>!q.bot&&q.requested===av))p.requested=av
    this.players.push(p)
    if(this.phase==='intro'){
      p.score=Math.max(0,Math.min(...this.players.filter(q=>q!==p).map(q=>q.score),100000)-5)
      this.prep(this.t)
    }
    if(!late)this.event('join',p)
    return p
  }
  remove(id){
    this.players=this.players.filter(p=>p.id!==id)
    this.wait=this.wait.filter(p=>p.id!==id)
    this.line=this.line.filter(p=>p.id!==id)
    if(!this.roundPlayers.length&&this.phase!=='lobby')this.home()
  }
  seatWaiting(){
    const low=Math.min(...this.roundPlayers.map(p=>p.score),Number.MAX_SAFE_INTEGER)
    for(const p of this.wait){
      this.players=this.players.filter(q=>q.id!==p.replaces)
      this.players.push(p)
    }
    this.wait=[]
    for(const p of this.players)if(p.wait){
      p.score=low===Number.MAX_SAFE_INTEGER?0:Math.max(0,low-5)
      if(p.requested!=null){
        const other=this.players.find(q=>q.bot&&q.av===p.requested)
        if(other){other.av=p.av;other.name=cast[other.av];p.av=p.requested}
        delete p.requested
      }
      p.wait=false
    }
  }
  home(){
    this.seatWaiting()
    this.players=this.players.filter(p=>p.id!=='local')
    for(const p of this.players)Object.assign(p,make(p.id,p.name,p.av,p.bot),{off:p.off})
    this.phase='lobby';this.world=0;this.t=0;this.slow=0;this.pack=null;this.mission=null;this.objects=[];this.line=[];this.fx=''
    this.event('phase')
  }
  start(){
    if(this.phase!=='lobby'&&this.phase!=='podium')return
    this.seatWaiting()
    if(!this.players.some(p=>!p.bot&&!p.off)){
      if(!this.join('local','أنت',0))return
    }
    for(const p of this.players){p.score=p.pops=p.stars=p.attacks=p.best=0}
    this.world=0;this.prep()
  }
  prep(remain=0){
    this.seatWaiting()
    this.phase='intro';this.t=remain||(this.world===0?8:5);this.fx='';this.slow=0
    this.objects=[];this.waves=0;this.spawn=1;this.gift=.1;this.lastTake=-10;this.trick=0
    this.line=this.roundPlayers
    this.pack=null;this.mission=null;this.highlight=false
    const best=Math.max(...this.line.map(p=>p.score))
    if(this.world>0)for(const q of this.line)q.score=Math.max(q.score,best-55)
    // Adjacent links form a chain: at most two neighbours for each balloon.
    for(let i=this.line.length-1;i>0;i--){
      const j=Math.floor(rand(0,i+1));[this.line[i],this.line[j]]=[this.line[j],this.line[i]]
    }
    this.line.forEach((p,i)=>{
      const spacing=Math.min(840/Math.max(this.line.length-1,1),245)
      const x=675+(i-(this.line.length-1)/2)*spacing
      Object.assign(p,{x,x0:x,y:300+120*(i%2),vx:0,vy:0,dead:0,respawning:false,shield:0,lock:0,pulledBy:null,held:false,ai:0,round:0,
        aiTarget:0,aiPull:rand(3,9),lost:0,cool:0,pull:0,start:p.score,points:0,msg:'',rank:0,pulse:0})
    })
    if(!remain)this.event('phase')
  }
  control(id,action){
    const p=this.player(id)
    if(!p||p.bot)return
    if(action==='home'){this.home();return}
    if(action==='start'){this.start();return}
    if(action==='more'||action==='less'){this.bots(action==='more'?1:-1);return}
    if(action==='up'){p.held=true;return}
    if(action==='down'){p.held=false;return}
    if(action==='tap'&&this.live)p.pulse=.115
    if(action==='pull'&&this.live&&!p.wait)this.pull(p)
  }
  links(p){
    if(this.fx==='cut')return []
    const i=this.line.indexOf(p)
    return [this.line[i-1],this.line[i+1]].filter(q=>q&&!q.dead)
  }
  tell(p,msg){
    p.msg=msg;p.signal++
  }
  pull(p){
    if(p.dead||p.cool>0)return
    if(this.pack){
      if(this.pack.shield<=0){
        this.pack.shield=.95;p.cool=4;this.tell(p,'درع');this.event('pull',p)
      }
      return
    }
    const targets=this.links(p).filter(q=>q.lock<=0&&q.shield<=0)
    if(!targets.length){
      if(this.line.length===1){p.shield=1.25;p.cool=4;this.tell(p,'درع');this.event('pull',p)}
      return
    }
    p.cool=(this.sorted.at(-1)===p?3.2:4);p.pull=.52;this.tell(p,'سحبة')
    for(const q of targets){
      q.vx+=Math.sign(p.x-q.x)*240
      const dir=Math.sign(p.y-q.y)||(p.held?-1:1)
      q.vy=dir*clamp(Math.abs(p.y-q.y)*2.8+330,380,750)
      q.pulledBy=p.id;q.lock=2.45
      this.tell(q,'انسحبت!')
    }
    this.event('pull',p)
  }
  add(p,amount){
    const n=amount>0&&this.t>=50?amount*2:amount
    p.score=Math.max(0,p.score+n);p.round=p.score-p.start
    return n
  }
  pop(p){
    p.pops++;p.lost++;p.respawning=true;p.dead=3;p.shield=0;p.held=false;p.vy=0;this.add(p,-10);this.tell(p,'فرقع!')
    const from=p.lock>1.05&&this.player(p.pulledBy)
    if(from){this.add(from,15);from.attacks++;this.tell(from,'صيد!')}
    this.highlight=true
    this.event('pop',p,from)
    if(from&&this.mission?.owner===from.id&&this.mission.target===p.id){
      this.add(from,12);this.event('secret',from,p);this.mission=null
    }
    if(this.t>48||from)this.slow=.48
  }
  spawnItem(type,y,speed){
    const r=type==='star'?23:type==='fan'?49:type==='fish'?46:42
    this.objects.push({type,r,x:1500,y,y0:y,t:0,speed,hit:new Set(),near:new Set()})
  }
  hazard(){
    const type=worlds[this.world][2]
    let y=rand(165,556)
    if(this.waves%4===2)y=175
    if(this.waves%4===0)y=536
    if(this.waves%5===4)y=choose(this.line)?.y||320
    this.spawnItem(type,y,rand(220,275)+this.world*10)
    if(this.waves%4===3)this.spawnItem(type,y>335?175:540,260)
    if(type==='fan'&&this.waves%2===0)this.spawnItem('fish',y>330?190:500,252)
    this.waves++;this.spawn=rand(1.8,2.45)-(this.t>48?.42:0)
  }
  ai(p,dt){
    p.ai-=dt;p.aiPull-=dt
    if(p.ai<=0){
      p.ai=rand(.25,.48)
      const ahead=this.objects.filter(o=>o.x>=p.x-12&&o.x<=p.x+250&&!o.hit.has(p.id))
      const danger=ahead.find(o=>o.type!=='star'&&o.type!=='fan'&&Math.abs(o.y-p.y)<115)
      const star=ahead.find(o=>o.type==='star')
      if(danger&&Math.random()>.42)p.aiTarget=danger.y>340?danger.y-153:danger.y+153
      else if(star&&Math.random()>.58)p.aiTarget=star.y
      else if(!p.aiTarget||Math.random()<.16)p.aiTarget=rand(195,520)
      p.held=p.y+p.vy*.15>p.aiTarget+rand(-42,42)
    }
    if(p.aiPull<0){this.pull(p);p.aiPull=rand(7,15)}
  }
  move(p,dt){
    for(const k of ['dead','shield','cool','lock','pull','pulse'])p[k]=Math.max(0,p[k]-dt)
    if(p.dead>0)return
    if(p.respawning){
      p.respawning=false;p.shield=2;p.y=350;p.vy=0;p.lock=0;this.tell(p,'رجعت!');this.event('return',p)
    }
    if(p.bot||p.off)this.ai(p,dt)
    p.points+=dt
    if(p.points>=1){p.points--;this.add(p,1)}
    const gravity=this.world===5?630:950
    let accel=(p.held||p.pulse>0)?-gravity:gravity*.86
    accel+=Math.sin(this.t*2+p.x*.001)*80
    if(this.fx==='gust')accel+=Math.sin(this.t*2.6)*1260
    if(this.fx==='vacuum')accel+=(350-p.y)*9
    if(this.world===4)accel+=Math.sin(this.t*3)*410
    for(const q of this.links(p))accel+=(q.y-p.y)*.56
    p.vy=clamp(p.vy+(accel-p.vy*2.45)*dt,-680,680)
    p.y+=p.vy*dt
    const min=163,max=555
    if(p.y<min||p.y>max){p.y=clamp(p.y,min,max);p.vy*=-.26}
    p.vx+=((p.x0-p.x)*23-p.vx*5.3)*dt
    p.x+=p.vx*dt
    p.x=clamp(p.x,p.x0-48,p.x0+48)
    for(const o of this.objects){
      if(o.used||o.hit.has(p.id))continue
      const dx=o.x-p.x,dy=o.y-p.y,dist=Math.hypot(dx,dy)
      const radius=o.r+35
      if(o.type==='star'){
        if(dist<radius||Math.hypot(dx,dy-98)<radius){
          o.hit.add(p.id);o.used=true;p.stars++
          const bonus=this.add(p,5);this.tell(p,'نجمة');this.event('star',p,bonus)
        }
      }else if(o.type==='fan'){
        if(dist<110){p.vy=-630;o.hit.add(p.id);this.event('fan',p)}
      }else if(dist<radius-5&&p.shield<=0){
        o.hit.add(p.id);this.pop(p);break
      }else if(dist<radius+22)o.near.add(p.id)
      else if(dx< -radius&&o.near.has(p.id)&&!p.shield){
        o.hit.add(p.id);const bonus=this.add(p,3);this.event('close',p,bonus)
      }
    }
  }
  step(dt){
    if(this.phase==='lobby'||this.phase==='podium')return
    if(!this.live){
      const prev=Math.ceil(this.t)
      this.t=Math.max(0,this.t-dt)
      if(this.phase==='intro'&&Math.ceil(this.t)!==prev&&prev<=4)this.event('tick')
      if(this.t>0)return
      if(this.phase==='intro'){this.phase='flight';this.event('phase')}
      else if(this.world<5){this.world++;this.prep()}
      else{this.phase='podium';this.event('phase')}
      return
    }
    if(this.slow>0){this.slow-=dt;dt*=.42}
    const last=this.t;this.t+=dt
    if(this.t>=60){
      for(const p of this.line)if(!p.lost){p.score+=20;p.round+=20}
      this.mission=null;this.phase='result';this.t=this.highlight?8:5;this.event('phase');return
    }
    if(this.t>=50&&last<50)this.event('double')
    if(last<5&&this.t>=5&&this.line.length>1){
      const owner=choose(this.line.filter(p=>!p.bot&&!p.off&&p.id!=='local'))
      const target=owner&&choose(this.links(owner))
      if(target){
        this.mission={owner:owner.id,target:target.id,name:target.name}
        this.tell(owner,'مهمة سرية')
      }
    }
    if(this.t>=20)this.mission=null
    const trick=['gust','vacuum','cut'][(this.world+this.trick)%3]
    if(this.t>=[14,29,43][this.trick]){
      if(this.trick===1&&[3,5].includes(this.world)&&this.line.length>1){
        this.fx='together';this.until=this.t+10;this.pack={x:675,y:308,v:0,shield:1.15}
        for(const p of this.line){p.dead=0;p.shield=0;p.lock=0;p.respawning=false;p.cool=0}
      }else{this.fx=trick==='cut'&&this.line.length===1?'gust':trick;this.until=this.t+4.5}
      this.trick++;this.event('surprise',this.fx)
    }
    if(this.t>this.until){if(this.pack)this.split(true);this.fx=''}
    this.spawn-=dt;this.gift-=dt
    if(this.spawn<=0)this.hazard()
    if(this.gift<=0){
      this.spawnItem('star',rand(172,590),rand(248,285))
      this.gift=rand(1.1,1.9)
    }
    this.objects=this.objects.filter(o=>o.x>-80&&!o.used)
    for(const o of this.objects){
      o.t+=dt;o.x-=o.speed*dt*(this.t>=50?1.16:1)
      const amp=o.type==='fish'?96:o.type==='storm'?83:o.type==='rock'?62:o.type==='cactus'&&this.world===2?108:18
      o.y=clamp(o.y0+amp*Math.sin(o.t*(this.world===2?3:1.95)),148,565)
    }
    if(this.pack){this.together(dt);return}
    for(const p of this.line)this.move(p,dt)
    for(let i=1;i<this.line.length;i++){
      const p=this.line[i-1],q=this.line[i]
      if(!p.dead&&!q.dead&&q.x-p.x<80&&Math.abs(p.y-q.y)<80){
        p.vx=-130;q.vx=130;p.vy+=Math.sign(p.y-q.y)*55;q.vy-=Math.sign(p.y-q.y)*55
        this.event('bump',p)
      }
    }
    this.sorted.forEach((p,i,order)=>{
      if(i===0&&p.rank>1&&order[1]&&this.t-this.lastTake>5&&p.score>order[1].score){
        this.lastTake=this.t;this.event('lead',p,order[1])
      }
      p.rank=i+1
    })
  }
  split(won){
    this.pack=null;this.fx=''
    for(const p of this.line){
      p.shield=1.8;p.cool=0;p.vy=0
      if(won)this.add(p,10)
    }
    this.event(won?'teamWin':'teamPop')
  }
  together(dt){
    const b=this.pack,crew=this.line
    b.shield=Math.max(0,b.shield-dt)
    let votes=0
    for(const p of crew){
      if(p.bot||p.off)p.held=b.y+b.v*.22>320+Math.sin(this.t*3+p.av)*80
      if(p.held||p.pulse>0)votes++
      p.pulse=Math.max(0,p.pulse-dt);p.cool=Math.max(0,p.cool-dt)
      p.points+=dt
      if(p.points>=1){this.add(p,1);p.points--}
    }
    b.v+=(790*(1-2*votes/crew.length)-1.65*b.v)*dt
    b.y=clamp(b.y+b.v*dt,221,446)
    if(b.y===221||b.y===446)b.v*=.2
    for(const p of crew){p.y=b.y+111;p.x=p.x0}
    for(const o of this.objects){
      if(o.used||Math.hypot(o.x-b.x,o.y-b.y)>o.r+67)continue
      if(o.type==='star'){
        o.used=true;for(const p of crew){this.add(p,5);p.stars++;this.tell(p,'نجمة')}
        this.event('star',b,5)
      }else if(!b.shield){
        this.split(false);this.slow=.4
        for(const p of crew)this.tell(p,'فرقع!')
        break
      }
    }
  }
  frame(){
    return {phase:this.phase,world:this.world,seconds:Math.ceil(this.live?60-this.t:this.t),
       together:!!this.pack,cut:this.fx==='cut',solo:this.line.length===1,bots:this.players.filter(p=>p.bot).length,
      players:this.all.map(p=>({id:p.id,av:p.av,name:p.name,bot:p.bot,wait:p.wait,off:p.off,
        rank:this.sorted.indexOf(p)+1,score:p.score,dead:Math.ceil(p.dead),cool:Math.ceil(p.cool*10)/10,
        mission:this.mission?.owner===p.id?this.mission.name:'',signal:p.signal,msg:p.msg}))}
  }
}
