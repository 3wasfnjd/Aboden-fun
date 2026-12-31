import {more,setup,act,hints} from './chapters.js';
// Room coordinates refer to the 1260 x 1110 orthographic camera.
export const W=1260,H=1110;
export const ar=n=>String(n).replace(/\d/g,x=>'٠١٢٣٤٥٦٧٨٩'[x]);
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
export const mix=(a,b,t)=>a+(b-a)*t;
export const dist=(x,y,a,b)=>Math.hypot(x-a,y-b);
export const ease=t=>t*t*(3-2*t);
export const levels=[
 ['المفتاح الضايع','حرّك الأغراض وساعد فلفل يطلع!','pillow','room','من جدّك يا فلفل؟ طول الوقت تحت المخدّة!'],
 ['خلك مكانك','خلّ الزر مضغوط لين يطلع فلفل.','box','blue','أخيرًا لقينا شي أثقل من فلفل!'],
 ['خمس دقايق','نبّه فلفل عشان يقوم من فراشه.','alarm','peach','قام من النوم… وسأل عن الفطور.'],
 ['مفتاح طاير','طلّع المفتاح من الفقّاعة.','fan','blue','كان يبي يطير معها!'],
 ['طافي النور','اجمع النجوم الثلاث اللي اختفت.','star','room','آخر نجمة كانت تلعب غمّيضة.'],
 ['اعكسها','احفظ الومضات وكرّرها بالعكس.','pad','peach','للحين فلفل يحسبك تعزف له!'],
 ['ناقصنا واحد','خلّ الزرّين مضغوطين مع بعض.','donut','blue','من زين حظّنا إن فلفل يحب الدونات.'],
 ['طابور البط','خلّ كل البطّات تطالع جهة الباب.','duck','peach','طلعوا بالترتيب… إلا فلفل، تأخّر.'],
 ['برّا الغرفة','المفتاح قدّام عينك.','key','room','طلع فلفل من الغرفة… وين باب الحديقة؟']
];
levels.push(...more);
export const bubbles=['أنا الضيف هنا!','وش سويت أنا؟','ترا أدغدغ!','الباب من وين؟','ممكن تساعدني؟','أنا ما أعرف أفتح!'];
export const label={pillow:'المخدّة',key:'المفتاح',duck:'البطّة',box:'الصندوق',pad:'الزرّ',alarm:'المنبّه',fan:'المروحة',cactus:'الصبّار',bubble:'الفقّاعة',switch:'مفتاح النور',donut:'الدونات',star:'النجمة',fake:'المفتاح الفضي',door:'الباب',hero:'فلفل',clock:'ساعة الحائط',window:'الشبّاك',chest:'الأدراج',picture:'صورة الدب',plant:'النبتة',shelf:'الرف',floor:'السجادة',hudkey:'المفتاح الذهبي'};
export const plates=[[394,735],[839,744]];
export const colorNames=['الأحمر','الأصفر','الأزرق'];
const colorSeq=[0,2,0,1];
export const door=[966,496];
const atDoor=(x,y)=>x>=856&&x<=1158&&y>265&&y<683;
const pick=(xs,index)=>xs[index%xs.length];
export class Game {
  constructor(level=1){
    this.n=level;this.meta=levels[level-1];this.t=0;this.items={};this.events=[];this.delay=[];
    this.hero={x:472,y:768,pose:0,direction:1};
    this.chat='';this.sayUntil=0;this.actionUntil=0;this.selected='';this.task=this.meta[1];this.faceTaps=0;
    this.won=false;this.finished=false;this.doors=0;this.hints=0;this.touched=false;
    this.open=false;this.locked=false;this.hilite=-1;this.highUntil=0;
    this.night=false;this.hits=0;this.order=[];this.bits=21;this.pressed=[false,false];this.stars=0;
    this.asleep=false;this.flying=false;this.pillowMoved=false;this.ringUntil=0;
    this.heroScale=1;this.arrival=0;this.hopAt=-2;this.wrongAt=-2;
    const add=(id,x,y,w,h,drag=false,asset=id,extra={})=>{
      const o={id,x,y,w,h,drag,asset,...extra};this.items[id]=o;return o;
    };
    const set=(x,y,size=1)=>{Object.assign(this.hero,{x,y});this.heroScale=size};
    if(level>=10)setup(this,add,set);
    switch(level){
      case 1:
        set(461,766,1.04);
        add('key',693,811,172,105,true,'key',{hide:true});
        add('pillow',689,795,275,164,true);
        add('duck',918,741,128,125,true);
        break;
      case 2:
        set(547,681,.89);
        add('pad',783,763,222,146);
        add('box',360,767,184,193,true);
        add('duck',570,895,123,119,true);
        break;
      case 3:
        set(507,748,.96);this.asleep=true;
        add('pillow',511,751,292,172,true);
        add('alarm',843,710,154,166,true);
        break;
      case 4:
        set(330,764,.83);
        add('key',801,796,167,101,true,'key',{hide:true});
        add('cactus',880,682,153,218);
        add('bubble',632,558,195,195);
        add('fan',607,820,135,212,true);
        break;
      case 5:
        set(500,758,.95);
        add('switch',96,571,68,98);
        add('star0',350,375,110,110,false,'star',{hide:true});
        add('star1',661,312,104,104,false,'star',{hide:true});
        add('star2',784,795,126,126,false,'star',{hide:true});
        add('box',785,745,194,202,true);
        break;
      case 6:
        set(600,646,.82);
        [[376,760],[629,891],[891,753]].forEach(([x,y],i)=>add('p'+i,x,y,193,129,false,'pad',{tint:i}));
        this.repeat(1.5);break;
      case 7:
        set(618,644,.83);
        for(const i of [0,1])add('plate'+i,...plates[i],186,123,false,'pad',{tint:i===0?0:2});
        add('box',497,872,157,164,true,'box',{slot:-1});
        add('donut',742,880,147,97,true,'donut',{slot:-1});break;
      case 8:
        set(577,631,.79);
        [[316,729],[468,817],[625,903],[794,829],[958,748]].forEach(([x,y],i)=>add('d'+i,x,y,138,138,false,'duck',{index:i}));
        break;
      case 9:
        set(472,737);
        add('fake',749,774,189,115,true,'key',{silver:true});
        add('duck',575,914,119,116,true);
        break;
    }
  }
  // Callbacks are kept on the instance, so a replay never inherits old timers.
  after(sec,fn){this.delay.push({at:this.t+sec,fn})}
  emit(type,x=0,y=0,count=0){this.events.push({type,x,y,count})}
  text(msg,seconds=2,pose=0){
    this.chat=msg;this.sayUntil=this.t+seconds;this.pose=pose;this.actionUntil=this.sayUntil;
    this.hopAt=this.t;
  }
  settle(){this.selected='';this.chat=''}
  hop(o){o.bop=this.t}
  place(o,x,y,seconds=.33){
    o.slip={x:o.x,y:o.y,start:this.t,d:seconds};o.x=x;o.y=y;
  }
  walk(x,y,seconds=.65,out=false){
    const h=this.hero;
    h.moving={start:this.t,d:seconds,fromX:h.x,fromY:h.y,x,y,out};
    h.direction=x<h.x?-1:1;
  }
  tick(dt){
    this.t+=dt;
    const h=this.hero;
    if(h.moving){
      let m=h.moving,t=clamp((this.t-m.start)/m.d,0,1);
      h.x=mix(m.fromX,m.x,t);h.y=mix(m.fromY,m.y,t);
      if(t>=1){h.moving=null;h.direction=1}
    }
    for(let i=this.delay.length-1;i>=0;i--){
      if(this.t>=this.delay[i].at){let ev=this.delay.splice(i,1)[0];ev.fn()}
    }
    if(this.chat&&this.t>=this.sayUntil)this.chat='';
    if(this.t>this.highUntil)this.hilite=-1;
    let delta=this.open?1:-1;
    this.doors=clamp(this.doors+delta*dt*2.8,0,1);
    if(this.n===6 && this.demoStart!==undefined && !this.won){
      const age=this.t-this.demoStart;
      if(age>=0){
        const step=Math.floor(age/.84);
        if(step>=colorSeq.length){
          this.demoStart=undefined;this.locked=false;this.task='الحين اضغطها من الأخير للأول.';
        }else if(step!==this.demoIndex){
          this.demoIndex=step;this.flash(colorSeq[step],.53);
        }
      }
    }
  }
  win(){
    if(this.won)return;
    this.won=true;this.settle();this.locked=true;this.open=true;this.winAt=this.t;
    this.task=pick(['وأخيرًا… الباب مفتوح!','امش يا فلفل، قبل يتقفل!','طلع فلفل!'],this.n);
    this.emit('unlock',...door,24);this.pose=3;this.actionUntil=this.t+1;this.hopAt=this.t;
    const duration=clamp(dist(this.hero.x,this.hero.y,972,663)/550,.58,1.24);
    this.after(.53,()=>this.walk(972,663,duration,true));
    this.after(.53+duration,()=>{this.arrival=this.t;this.emit('pop',990,567,18)});
    this.after(1.11+duration,()=>this.finished=true);
  }
  releaseKey(x,y){
    const k=this.items.key;k.hide=true;this.selected='';
    this.emit('twist',...door,12);this.locked=true;
    this.flyKey={x,y,start:this.t};
    this.after(.38,()=>{this.flyKey=null;this.win()});
  }
  shakeDoor(){
    this.wrongAt=this.t;this.emit('thud',...door);
    this.text(this.n===3?'شوي وأنام…':this.n===8?'لازم نطلع كلنا!':this.n===7?'باقي زر!':this.n===2?'وين زرّ الباب؟':this.n===5?'النجوم وين؟':'مقفّل من جد!',1.85);
  }
  reveal(){
    const k=this.items.key;k.hide=false;this.hop(k);
    this.emit('twinkle',k.x,k.y,14);this.text(this.n===1?'هذا حق السيّارة؟':'الحمد لله ما طرت!',1.68,5);
    this.task='وصّل المفتاح لقفل الباب.';
  }
  repeat(wait=.28){
    this.order=[];this.demoStart=this.t+wait;this.demoIndex=-1;this.locked=true;
    this.hilite=-1;this.task='راقب الأزرار واحفظ الترتيب…';
  }
  flash(i,seconds=.22){
    this.hilite=i;this.highUntil=this.t+seconds;
    const p=this.items['p'+i];this.hop(p);this.emit('pad'+i,p.x,p.y-26,5);
  }
  // A keyboard or tap can reach the same actions as dragging.
  tap(id){
    if(this.won||this.locked)return;
    let obj=this.items[id],I=this.items,n=this.n;
    this.touched=true;
    if(n>=10)return act(this,id);
    if(this.selected && (id==='door'||id==='hero'||id==='floor'||obj?.asset==='pad'||id==='cactus'||id==='bubble')){
      let what=this.selected;this.selected='';
      const [x,y]=obj?[obj.x,obj.y]:id==='door'?door:id==='hero'?[this.hero.x,this.hero.y-80]:[602,848];
      this.drop(what,x,y,id);return;
    }
    if(id==='hudkey'){
      if(n!==9){this.text('هذا للزينة… صح؟',1.45,2);this.emit('boop');return}
      this.selected=this.selected==='hudkey'?'':'hudkey';this.emit('twinkle',...door);
      this.task=this.selected?'اضغط على الباب بالمفتاح الذهبي.':this.meta[1];return;
    }
    this.settle();
    if(id==='hero'){
      if(n===3&&this.asleep){this.text('ممم… خمس دقايق!',1.6,4);this.emit('snore')}
      else {this.text(pick(bubbles,this.faceTaps++),1.75,this.faceTaps%2?5:0);this.emit('boop')}
      return;
    }
    if(id==='door'){this.shakeDoor();return}
    if(n===6&&id==='clock'){this.repeat();return}
    if(!obj){
      const quips={picture:'الدب يقول ما شفت شي.',plant:'تستاهل شوية موية.',chest:'شرّابات… بس!',shelf:'هذي كتبي، جديدة من سنتين.',clock:'أصلاً وش ورانا؟',window:'تونا بالدور العاشر!',floor:'سجّادة… ما تطير!'};
      if(quips[id]){this.emit('boop');this.text(quips[id],1.63,6)}
      return;
    }
    if(obj.hide)return;
    this.hop(obj);
    if(id==='key'||id==='fake'){this.selected=id;this.emit('twinkle',obj.x,obj.y,4);this.task='اضغط على القفل أو اسحب المفتاح له.';return}
    if(id==='duck'){this.text('بطّتي مالها دخل!',1.6,2);this.emit('quack');return}
    if(id==='pillow'){this.drop('pillow',n===1?445:678,874);return}
    if(id==='alarm'){this.drop('alarm',obj.x,obj.y);if(!this.locked)this.selected=id;return}
    if(id==='pad'){this.tryPad();return}
    if(id==='box'&&n===5){this.drop('box',341,784);return}
    if(id==='box'||id==='donut'||id==='fan'){
      this.selected=id;this.emit('pop',obj.x,obj.y,4);
      this.task=id==='fan'?'اختر مكان للمروحة حول الفقّاعة.':id==='box'?'وين تحطّ الصندوق؟':'وين تحطّ الدونات؟';return;
    }
    if(id==='bubble'||id==='cactus'){this.emit('boop');this.text(id==='bubble'?'تزوغ من يدّي!':'آخ يا شوك!',1.7);return}
    if(id==='switch'){
      this.night=!this.night;this.emit('click');this.showStars();
      this.task=this.starsText();return;
    }
    if(n===5 && obj.asset==='star'){
      this.stars++;obj.gone=true;obj.hide=true;this.emit('twinkle',obj.x,obj.y,14);this.task=this.starsText();
      if(this.stars===3){this.night=false;this.win()}return;
    }
    if(n===6&&obj.asset==='pad'){
      const index=obj.tint;
      this.flash(index);
      if(index!==colorSeq[colorSeq.length-this.order.length-1]){
        this.order=[];this.wrongAt=this.t;this.emit('thud');this.text('من الآخر للأول!',1.32);this.task='جرّب من جديد، أو اضغط الساعة للإعادة.';return;
      }
      this.order.push(index);this.task='صح! كمل بالعكس…';
      if(this.order.length===4)this.win();
      return;
    }
    if(n===7&&obj.asset==='pad'){this.emit('click');this.text('أنا ما أقسّم نفسي!',1.6);return}
    if(n===8&&obj.asset==='duck'){
      const i=obj.index, mask=1<<i;
      this.bits^=(mask | mask<<1 | mask>>1)&31;
      this.emit('quack');
      for(let j=Math.max(0,i-1);j<=Math.min(4,i+1);j++)this.hop(I['d'+j]);
      if(!this.bits)this.win();
      return;
    }
  }
  tryPad(){
    this.locked=true;this.settle();this.text('ولا يهمّك!',.51,5);
    this.walk(782,765,.58);
    this.after(.6,()=>{this.pressed[0]=true;this.open=true;this.emit('click');this.text('شفني فتحته!',.88,3)});
    this.after(1.6,()=>{this.walk(882,695,.38,true)});
    this.after(1.79,()=>{this.pressed[0]=false;this.open=false;this.emit('thud');this.wrongAt=this.t});
    this.after(2.13,()=>{this.text('من قفّله؟!',1.65);this.walk(547,681,.66)});
    this.after(2.87,()=>{this.locked=false;this.task='حطّ شي ثقيل على الزر.'});
  }
  showStars(){
    for(let i=0;i<3;i++){
      const obj=this.items['star'+i];
      obj.hide=!!obj.gone||!this.night||(i===2&&!this.boxMoved);
    }
  }
  starsText(){return 'لقيت '+ar(this.stars)+' من ٣ نجوم.'}
  alarm(){
    const a=this.items.alarm;
    this.emit('alarm',a.x,a.y-50,6);this.ringUntil=this.t+.97;
    if(dist(a.x,a.y,this.hero.x,this.hero.y-85)>242){
      this.text('صوته بعييييد…',1.58,4);this.task='قرّب المنبّه من فلفل.';return;
    }
    this.asleep=false;this.locked=true;
    if(this.pillowMoved){this.text('خلاص قمت!',.61,5);this.after(.64,()=>this.win());return}
    this.text('مخدّتي!',1.15,2);this.task='إذا شاف مخدّته رجع نام!';
    this.after(1.21,()=>{this.asleep=true;this.locked=false});
  }
  blow(right){
    const f=this.items.fan,b=this.items.bubble;
    this.locked=true;this.flying=true;this.toRight=right;
    this.place(f,right?467:763,583);
    this.emit('wind');this.after(.35,()=>{this.place(b,right?854:301,552,.67)});
    this.after(1.04,()=>{
      this.flying=false;
      if(right){b.hide=true;this.emit('pop',b.x,b.y,20);this.reveal();this.locked=false}
      else{
        this.emit('boop');this.text('راحت للشبّاك!',1.49);
        this.place(b,632,558,.6);this.place(f,607,820,.6);
        this.after(.62,()=>this.locked=false);
      }
    });
  }
  drop(id,x,y,target=''){
    if(this.won||this.locked)return;
    this.settle();this.touched=true;
    const obj=this.items[id],I=this.items,n=this.n;
    if(n>=10)return act(this,id,target,x,y);
    if(id==='hudkey'&&n===9){
      if(atDoor(x,y)||target==='door'){
        this.stolen=true;this.emit('twist',...door,10);this.flyKey={x,y,start:this.t};this.locked=true;
        this.after(.31,()=>{this.flyKey=null;this.win()});
      }else {this.text('خذ المفتاح للباب!',1.5);this.task='اسحب المفتاح الذهبي إلى القفل.'}
      return;
    }
    if(!obj||obj.hide||!obj.drag)return;
    this.hop(obj);
    if(id==='key'||id==='fake'){
      if(atDoor(x,y)||target==='door'){
        if(id==='key')this.releaseKey(x,y);
        else{
          obj.hide=true;this.emit('thud',...door,12);this.wrongAt=this.t;
          this.text('هذا مفتاح لعبتي!',1.9,0);this.task='المفتاح الذهبي وين؟';
        }
      }else{
        if(target==='hero'||dist(x,y,this.hero.x,this.hero.y-126)<144){this.text('ألـو؟ من معي؟',1.8,5);this.ear=this.t+1.78}
        else this.text('القفل فوق!',1.25,5);
        this.emit('boop');this.task='اسحب المفتاح للباب.';
      }
      return;
    }
    if(id==='pillow'){
      const moved=dist(x,y,obj.x,obj.y)>97;
      if(!moved){this.text('خلّها على جنب.',1.3);return}
      const dest=n===1?[x>729?836:430,845]:[663,872];
      this.place(obj,...dest);this.pillowMoved=true;this.emit('whoosh',obj.x,obj.y,5);
      if(n===1&&I.key.hide)this.after(.31,()=>this.reveal());
      if(n===3){this.task='الحين قرّب المنبّه من فلفل.';this.text('بردت الأرض…',1.34,4)}
      return;
    }
    if(id==='alarm'){
      const near=dist(x,y,this.hero.x,this.hero.y-100)<268||target==='hero';
      if(near)this.place(obj,321,733);else this.place(obj,843,710);
      this.alarm();return;
    }
    if(id==='duck'){
      this.emit('quack');
      if(n===2&&dist(x,y,I.pad.x,I.pad.y)<157){this.text('خفيفة مرّة!',1.59,6);this.emit('boop')}
      else this.text('بطّتي!',1.33,2);
      obj.slip={x:clamp(x,130,1120),y:clamp(y,345,939),start:this.t,d:.48};
      return;
    }
    if(id==='box'&&n===2){
      if(dist(x,y,I.pad.x,I.pad.y)<166){
        this.place(obj,783,676,.26);this.pressed[0]=true;this.emit('thud');this.locked=true;
        this.after(.32,()=>this.win());
      }else{this.emit('thud');this.task=this.meta[1];this.text('وين أحطّه؟',1.4)}
      return;
    }
    if(id==='fan'){
      if(I.bubble.hide){this.text('يكفي هوا!',1.4);return}
      if(Math.abs(y-558)<191&&x<590)this.blow(true);
      else if(Math.abs(y-558)<191&&x>685)this.blow(false);
      else{this.emit('wind');this.text('الهوا تحتها!',1.6,6);this.task=this.meta[1]}
      return;
    }
    if(id==='box'&&n===5){
      if(dist(x,y,obj.x,obj.y)<95&&!this.boxMoved){this.emit('thud');return}
      this.boxMoved=true;this.place(obj,340,754);this.showStars();this.emit('thud',340,808,5);return;
    }
    if(n===7&&(id==='box'||id==='donut')){
      const idx=plates.findIndex(([px,py])=>dist(x,y,px,py)<160);
      if(idx<0){
        this.task=this.meta[1];this.text(id==='donut'?'بالعافية عليّ!':'له مكان ثاني.',1.52,id==='donut'?2:0);return;
      }
      let other=I[id==='box'?'donut':'box'];
      if(other.slot===idx){this.text('الزرّ الثاني فاضي!',1.5);return}
      obj.slot=idx;let [px,py]=plates[idx];
      this.place(obj,px,py-(id==='box'?76:38),.32);
      this.emit(id==='box'?'thud':'pop',px,py,5);this.task=this.meta[1];
      this.locked=true;
      if(id==='donut'){this.text('دووونات!',.86,3);this.walk(px,py,.72)}
      this.after(id==='box'?.32:.74,()=>{
        this.locked=false;this.pressed=plates.map((_,i)=>[I.box.slot,I.donut.slot].includes(i));this.emit('click');
        if(this.pressed.every(Boolean))this.win();
        else if(id==='donut')this.text('لا أحد يلمسها!',1.45,2);
      });
    }
  }
  hintsFor(){
    if(this.n>=10)return hints(this);
    const n=this.n;
    if((n===1||n===4)&&!this.items.key.hide)return ['فلفل يحسب المفتاح جوّال. خله بعيد عنه.','اسحب المفتاح الذهبي على قفل الباب، أو اضغط المفتاح ثم الباب.'];
    switch(n){
      case 1:return ['وين يحطّ فلفل راسه إذا نام؟','اسحب المخدّة الوردية على جنب، ثم اسحب المفتاح للباب.'];
      case 2:return ['فلفل إذا مشى عن الزر تقفّل الباب. وش يقدر يأخذ مكانه؟','اسحب الصندوق الخشبي فوق الزر الأحمر.'];
      case 3:return ['دام المخدّة قريبة، بيرجع ينام.','اسحب المخدّة بعيد عنه، ثم قرّب المنبّه من فلفل.'];
      case 4:return ['الفقّاعة تكره الشوك. وش اللي يدفّها صوب الصبّار؟','اسحب المروحة يسار الفقّاعة، بمستوى الفقّاعة نفسها، ثم خذ المفتاح للباب.'];
      case 5:return ['النجوم تلمع في الظلام. دور على مفتاح النور تحت صورة الدب.','طفّ النور. اضغط نجمة الشبّاك ونجمة الرف، وحرّك الصندوق عشان تشوف الثالثة.'];
      case 6:return ['ابدأ بآخر ضغطة شفتها. اضغط ساعة الحائط إذا تبي تشوف الترتيب مرّة ثانية.','من البداية، اضغط الأصفر ثم الأحمر ثم الأزرق ثم الأحمر.'];
      case 7:return ['الصندوق يكفي لزرّ واحد. كيف تجيب فلفل للثاني؟','حطّ الصندوق على أحد الزرّين، والدونات على الزرّ الثاني. فلفل بيلحقها.'];
      case 8:{
        let choices=[];
        for(let i=1;i<=31;i++)if(((i^i<<1^i>>1)&31)===this.bits)choices.push([1,2,3,4,5].filter(a=>i&1<<(a-1)));
        const moves=(choices.sort((a,b)=>a.length-b.length)[0]||[]).map(ar).join(' ثم ');
        return ['كل بطّة تلفّ معها جيرانها المباشرين. جرّب البطّة اللي بالنص.', 'من وضعك الحالي، عدّ البطّات من اليسار واضغط رقم '+moves+'.'];
      }
      case 9:return ['من أول مرحلة وأنت تشوف مفتاح ذهبي فوق الغرفة.','اسحب المفتاح اللي جنب اسم المرحلة فوق إلى قفل الباب.'];
    }
  }
}
