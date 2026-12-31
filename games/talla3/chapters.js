// The interactive objects in all four rooms share the same camera and tap vocabulary.
const ar=n=>String(n).replace(/\d/g,x=>'٠١٢٣٤٥٦٧٨٩'[x]);
const names={can:'المرشّ',bud:'الشتلة',bloom:'دوّار الشمس',mush:'الفطر',minus:'الشراب الأزرق',plus:'الشراب الوردي',ice:'قطعة الثلج',flat:'البطارية',robot:'الروبوت',planet:'الكوكب',rocket:'الصاروخ',star:'النجمة',berry:'الفراولة',mint:'الحلاوة',donut:'الدونات',pop:'المصّاصة'};
export const more=[
 ['صباح الورد','خلّ النبتة تفتّح.','can','الوردة طلعت قبلي… حتى هي مستعجلة!'],
 ['مقاس فلفل','الباب ما يقبل إلا مقاس ٢.','minus','صغرت أنا، ولا كبُر الباب؟'],
 ['وين اختفت؟','راقب النجمة قبل ما تختفي.','mush','دوّختني هالفطريات!'],
 ['درب الموية','اسقِ الكل واختم بالقلب.','bud','أخيرًا شربت الحديقة، وأنا عطشان!'],
 ['مرآة الحديقة','ازرع انعكاس الرسمة في المراية.','bloom','حتى الورد هنا يسوي العكس.'],
 ['نصّ بنصّ','خلّ كل إناء من الكبيرين فيه ٤.','can','أربع لك وأربع لي. طيب والنبتة؟'],
 ['ربيع مشاغب','خلّ الأربع وردات تتفتّح مع بعض.','bloom','شوي وأفتح محل ورد.'],
 ['مفتاح مثلّج','ذوّب الثلج وطلّع المفتاح.','ice','أول مرّة أشوف مفتاح بنكهة الثلج!'],
 ['حبتين حبتين','اقلب القطع واجمع كل زوج.','mint','حسبتها ثمان حبّات، طلعت أربع حجج عشان آكل.'],
 ['الطلب الناقص','وش الحلا الناقص من الطلب فوق؟','berry','خلصت الطلبات، وين طلبي أنا؟'],
 ['نهر الشوكولاتة','لفّ المواسير ووصّل الشوكولاتة للكوب.','donut','باقي بس نجيب بسكوت.'],
 ['وزنها صح','اختر ٣ حبّات مجموعها ١٤.','pop','الحمد لله ما وزنتوني معهم!'],
 ['زحمة الحلا','بدّل مكان البط والفراولة.','duck','البط ماشي صح، الفراولة معها رخصة؟'],
 ['برج الدونات','انقل البرج كامل للعمود اليمين.','donut','وصل البرج كامل، ولا حتى قضمة!'],
 ['شحنتي خلصت','صحّ الروبوت اللي ما فيه حيل.','robot','شحنّاه، وأول شي طلبه إجازة.'],
 ['فرامل وين؟','وصّل الروبوت للصاروخ بدون فرامل.','rocket','نزل من الصاروخ يدوّر على الفرامل.'],
 ['خريطة النجوم','ارسم كل خط مرّة واحدة.','star','طلع بيتنا له عنوان في السماء!'],
 ['حارس نايم','افتح الباب بدون ما تصحّي الحارس.','key','حتى الباب فتح على أطراف أصابعه.'],
 ['شعاع تايه','لفّ المرايا ونوّر النجمة.','planet','يا كثر اللفّات على مشوار قصير!'],
 ['ساعة الصفر','وجّه العقارب الثلاثة لفوق.','alarm','ضبطنا الوقت، نسينا أي يوم اليوم!'],
 ['آخر رحلة','فكّ شفرة الصاروخ وخلّه يطير.','rocket','قلنا له اطلع من الغرفة… راح للفضاء!']
].map(([title,task,art,win],i)=>[title,task,art,['garden','candy','cosmos'][Math.floor(i/7)],win]);

export const flowers=[1,0,0,1,1,0,0,0,1], capacities=[8,5,3], candy=['donut','mint','berry','pop'], weights=[1,2,3,5,8];
export const rocks=[1,8,9,11], edges=[[0,1],[1,2],[2,3],[3,4],[4,0],[1,3],[0,3],[1,4]];
export const switches=[2,0,1];
const dx=[0,1,0,-1],dy=[-1,0,1,0];
const nextCell=(p,d,size)=>{
  let x=p%size+dx[d],y=Math.floor(p/size)+dy[d];
  return x<0||x>=size||y<0||y>=size?-1:y*size+x;
};
const spots=['أعلى اليسار','أعلى الوسط','أعلى اليمين','وسط اليسار','الوسط','وسط اليمين','أسفل اليسار','أسفل الوسط','أسفل اليمين'];
const ordinal=i=>['اليسار','الوسط','اليمين'][i];
const adjacent=(i,j)=>Math.abs(i%3-j%3)+Math.abs(Math.floor(i/3)-Math.floor(j/3))===1;
function tracePlants(path){
  if(path.at(-1)===4)return path.length===9?path:null;
  for(let i=0;i<9;i++)if(!path.includes(i)&&adjacent(path.at(-1),i)){
    const found=tracePlants([...path,i]);if(found)return found;
  }
}
function traceStars(path,used){
  if(used.length===edges.length)return path;
  for(let [i,ends] of edges.entries())if(!used.includes(i)&&ends.includes(path.at(-1))){
    const found=traceStars([...path,ends.find(j=>j!==path.at(-1))],[...used,i]);if(found)return found;
  }
}
function pour(v,i,j){
  const a=[...v],amount=Math.min(v[i],capacities[j]-v[j]);a[i]-=amount;a[j]+=amount;return a;
}
function cycle(v,i,base){
  const a=[...v];a[i]=(a[i]+1)%base;
  const j=(i+1)%a.length;a[j]=(a[j]+1)%base;return a;
}
function leap(v,i){
  const j=v.indexOf(0),a=[...v];
  if(!v[i]||Math.sign(j-i)!==v[i]||Math.abs(i-j)>2)return v;
  a[j]=v[i];a[i]=0;return a;
}
function tower(v,i,j){
  let disk=v.indexOf(i),top=v.indexOf(j);
  if(disk<0||top!==-1&&top<disk)return v;
  const a=[...v];a[disk]=j;return a;
}
export function visibleDirection(start,end){
  if(start===end)return -1;
  const d=start%4===end%4?(end<start?0:2):Math.floor(start/4)===Math.floor(end/4)?(end>start?1:3):-1;
  if(d<0)return -1;
  while(start!==end){
    start=nextCell(start,d,4);
    if(start<0||rocks.includes(start))return -1;
  }
  return d;
}
function slide(p,d){
  for(;;){let n=nextCell(p,d,4);if(n===-1||rocks.includes(n))return p;p=n}
}
// Search only when the player requests help. Every state is encoded by its numeric vector.
export function route(n,v){
  const q=[[v,[]]],seen=new Set([v.join()]),goal={
    11:[2],15:[4,4,0],16:[2,2,2,2],22:[-1,-1,-1,0,1,1,1],23:[2,2,2],25:[15],29:[0,0,0]
  }[n].join();
  for(let p=0;p<q.length;p++){
    const [a,path]=q[p];if(a.join()===goal)return path;
    const push=(b,m)=>{if(!seen.has(b.join())){seen.add(b.join());q.push([b,path.concat([m])])}};
    if(n===11){
      if(a[0]<6)push([a[0]+1],'plus');if(a[0]%2===0)push([a[0]/2],'minus');
    }else if(n===25){
      for(let i=0;i<4;i++)push([slide(a[0],i)],i);
    }else for(let i=0;i<a.length;i++){
      if(n===16||n===29)push(cycle(a,i,n===16?3:4),i);
      else if(n===22)push(leap(a,i),i);
      else for(let j=0;j<a.length;j++)if(i!==j)push(n===15?pour(a,i,j):tower(a,i,j),[i,j]);
    }
  }
  return null;
}
// Pipes carry an ordered list of two ports. Mirrors have orientations 0 (/) and 1 (backslash).
export function follow(n,v){
  const laser=n===28,run=[];let i=laser?6:0,d=laser?1:2;
  for(let step=0;step<36;step++){
    const entry=(d+2)%4;
    let out;
    if(laser){
      if(v[i]===2)out=d;
      else if(v[i]!==3)out=d^(v[i]?3:1);
    }else out=v[i].includes(entry)?v[i].find(k=>k!==entry):undefined;
    run.push({i,entry,out});
    if(out==null)break;
    if(i===(laser?5:8)&&out===1)return {run,done:true};
    i=nextCell(i,out,3);if(i<0)break;d=out;
  }
  return {run,done:false};
}
export const mirrorGoal=[0,2,1,1,1,1,2,0,3];
export const pipeGoal=[[0,1],[3,1],[3,2],[1,2],[1,3],[0,3],[0,1],[3,1],[1,3]];
const rotate=ports=>ports.map(x=>(x+1)%4);
function shuffle(g){
  const s=g.s,I=g.items;
  g.locked=true;g.task=g.meta[1];s.show=true;s.positions=[0,1,2];
  for(let j=0;j<3;j++)I['c'+j].x=372+246*j;
  g.after(1.65,()=>{s.show=false;g.emit('pop')});
  [[0,1],[1,2],[0,1],[1,2],[0,2]].forEach(([a,b],i)=>{
    g.after(2.03+i*.72,()=>{
      let ia=s.positions[a],ib=s.positions[b],A=I['c'+ia],B=I['c'+ib],x=A.x;
      A.arc=-1;B.arc=1;g.place(A,B.x,761,.57);g.place(B,x,761,.57);s.positions[a]=ib;s.positions[b]=ia;g.emit('whoosh')
    });
  });
  g.after(5.63,()=>{g.locked=false;g.task='أي فطر خبّى النجمة؟'});
}
export function setup(g,add,set){
  const n=g.n,s=g.s={v:[],from:-1,trail:[],history:[]};
  const toy=(a,x,y,w,h,movable=false,id=a,attrs={})=>add(id,x,y,w,h,movable,a,{label:names[a],...attrs});
  const piece=(i,x,y,w,h,asset,label,kind='tile')=>add('c'+i,x,y,w,h,false,asset,{i,kind,label:label+' '+ar(i+1)});
  const board=(size,rows,art,label)=>{
    set(271,756,.68);
    const z=size===4?137:158,cy=rows===2?722:706;
    s.grid={size,rows,z,cx:648,cy};
    for(let i=0;i<size*rows;i++)piece(i,648+(i%size-(size-1)*.5)*z,cy+(Math.floor(i/size)-(rows-1)*.5)*z,z-9,z-9,art,label);
  };
  const row=(k,w,h,y,asset,label,kind,space=188)=>{
    set(532,600,.74);
    for(let i=0;i<k;i++)piece(i,623+space*(i-(k-1)/2),y-22*Math.abs(i-(k-1)/2),w,h,Array.isArray(asset)?asset[i]:asset,label,kind)
  };
  switch(n){
    case 10:
      set(519,689,.9);toy('can',393,803,213,124,true);toy('bud',791,737,179,189);
      toy('switch',102,572,77,109);g.night=true;break;
    case 11:set(576,708,1.18);s.v=[6];toy('minus',353,756,129,186);toy('plus',814,767,129,186);break;
    case 12:
      set(507,608,.78);for(let i=0;i<3;i++)toy('mush',372+246*i,761,172,175,false,'c'+i,{i,label:'الفطر '+ar(i+1)});shuffle(g);break;
    case 13:board(3,3,'bud','شتلة');s.trail=[0];break;
    case 14:board(3,3,'bloom','حوض');s.v=Array(9).fill(0);break;
    case 15:row(3,186,276,755,'can','إناء','jug',238);s.v=[8,0,0];break;
    case 16:row(4,167,217,775,'bloom','نبتة','grow',193);s.v=[0,1,0,2];break;
    case 17:
      set(464,716,.91);toy('fan',871,671,138,217);g.flying=true;g.toRight=false;
      toy('ice',654,814,159,171,true);toy('key',579,766,183,113,true,'key',{hide:true});break;
    case 18:
      board(4,2,'mint','بطاقة');s.v=[0,2,1,3,1,0,3,2];s.pairs=[];break;
    case 19:
      row(4,174,173,787,candy,'حلا','candy',201);s.round=0;s.recipe=[[3,0,1],[1,2,3],[2,0,1]];
      candy.forEach((a,i)=>g.items['c'+i].label=names[a]);break;
    case 20:board(3,3,'donut','ماسورة');s.v=pipeGoal.map((p,i)=>{for(let j=0;j<[1,1,2,3,0,3,1,1,0][i];j++)p=rotate(p);return p});break;
    case 21:row(5,151,179,778,[...candy,'mush'],'وزن','weight',169);s.v=[];break;
    case 22:row(7,118,135,768,'duck','خانة','leap',128);s.v=[1,1,1,0,-1,-1,-1];break;
    case 23:row(3,215,245,766,'donut','عمود','tower',243);s.v=[0,0,0];break;
    case 24:
      set(426,739,.88);toy('robot',855,694,178,227);toy('flat',619,845,111,164,true);toy('planet',378,364,171,119);break;
    case 25:board(4,4,'robot','بلاطة');s.v=[0];break;
    case 26:
      set(269,725,.68);s.trail=[0];s.used=[];
      [[429,874],[429,583],[650,397],[871,583],[871,874]].forEach(([x,y],i)=>piece(i,x,y,122,123,'star','نجمة','point'));break;
    case 27:
      set(389,717,.82);toy('robot',871,707,171,219);toy('key',601,823,189,115,true);break;
    case 28:board(3,3,'planet','مرآة');s.v=[1,2,0,0,0,1,2,1,3];break;
    case 29:row(3,205,213,773,'alarm','ساعة','dial',233);s.v=[0,1,3];break;
    case 30:
      set(483,666,.78);toy('switch',102,572,77,109);toy('rocket',856,565,157,247);
      ['planet','robot','star'].forEach((a,i)=>piece(i,376+i*223,814-(i===1?0:64),168,158,a,names[a],'code'));s.step=0;break;
  }
}
function bloom(g){
  if(g.s.wet&&!g.night){
    const flower=g.items.bud;Object.assign(flower,{asset:'bloom',w:149,h:261,y:695});
    g.emit('twinkle',flower.x,flower.y-88,20);g.hop(flower);g.locked=true;
    g.text('صباح الخير!',.95,3);g.after(1,()=>g.win());
  }else if(g.s.wet)g.task='ارتوت، بس باقي لها شي.';
}
const sum=v=>v.reduce((t,j)=>t+weights[j],0);
const same=(a,b)=>a.join()===b.join();
export function act(g,id,target=null,x=0,y=0){
  const {s,n,items:I}=g,o=I[id],i=o?.i,v=s.v,path=s.trail,prev=path.at(-1);
  if(o?.hide)return;
  if(target===null&&g.selected&&g.selected!==id&&!o?.drag&&id!=='hudkey'){
    const drag=g.selected;g.settle();return act(g,drag,id,o?.x??966,o?.y??496);
  }
  const was=g.selected;g.settle();
  const say=msg=>{g.emit('boop');g.text(msg,1.63,6)};
  const spark=(a=o,type='pop')=>{g.hop(a);g.emit(type,a.x,a.y-12,6)};
  const failed=msg=>{g.emit('thud');g.wrongAt=g.t;g.text(msg,1.6,0)};
  const reward=()=>{g.pendingWin=true;g.locked=true;g.emit('twinkle',619,612,12);g.after(.52,()=>g.win())};
  const resetTask=()=>g.task=g.meta[1];
  if(target!==null){
    if(n===10&&id==='can'){
      if(target!=='bud')return say('مو هنا المزرعة!');
      g.locked=true;g.task='تشرب الموية…';g.place(o,617,582);g.emit('whoosh');
      g.after(.35,()=>{s.pouring=true;g.emit('pop',785,718,10)});
      g.after(1.08,()=>{s.pouring=false;s.wet=true;g.locked=false;g.place(o,393,803);bloom(g)});return;
    }
    if(n===17&&id==='ice'){
      if(target!=='window')return say('أبي مكان دافي.');
      if(g.flying)return failed('الهوا يرجّع البرد!');
      g.locked=true;g.task='بدأ الثلج يذوب…';g.place(o,332,410,.44);g.emit('whoosh');
      g.after(.58,()=>{o.hide=true;g.emit('twinkle',331,409,19);I.key.hide=false;I.key.slip={x:332,y:410,start:g.t,d:.52};g.task='وصّل المفتاح للباب.'});
      g.after(1.1,()=>g.locked=false);return;
    }
    if(id==='key'){
      if(target!=='door'&&!(x>856&&x<1158&&y>265&&y<683))return say('جرّب القفل!');
      if(n===27&&!g.muted){
        s.awake=g.t+2;g.hop(I.robot);g.emit('alarm',876,572,7);
        g.text('سمع رنّة المفتاح!',2);g.task='كيف تخلّي اللعبة ساكتة؟';return;
      }
      g.releaseKey(x,y);return;
    }
    if(n===24&&id==='flat'){
      if(['planet','window','shelf'].includes(target)){
        if(s.charged)return say('خلاص فل!');
        g.locked=true;g.task='البطارية تشحن…';g.place(o,378,364,.45);g.emit('wind');
        g.after(.53,()=>{s.charged=true;o.asset='cell';g.emit('twinkle',378,364,18);g.task='رجّع الطاقة للروبوت.'});
        g.after(.91,()=>{g.place(o,614,827);g.locked=false});return;
      }
      if(target==='robot'){
        if(!s.charged)return failed('البطارية فاضية!');
        o.hide=true;s.power=true;g.task='باقي تشغّله.';spark(I.robot,'twinkle');return
      }
      return say('وين مصدر الطاقة؟');
    }
    if(n===30&&id==='hudkey'){
      if(!['rocket','plant','shelf'].includes(target))return say('عندنا قفل ثاني!');
      if(s.step!==3)return failed('باقي الشفرة!');
      g.stolen=true;g.locked=true;s.launch=g.t;g.emit('wind',851,713,21);g.task='ثلاثة… اثنين… واحد!';
      g.after(.74,()=>{g.place(I.rocket,856,-222,1.31);g.emit('whoosh',844,700,26)});
      g.after(1.62,()=>g.win());return;
    }
    return;
  }
  if(id==='door')return g.shakeDoor();
  if(id==='hero')return say(['أنا معك!','جرّب شي ثاني.','وش خطّتنا؟'][g.faceTaps++%3]);
  if(id==='clock'){
    if(n===12){shuffle(g);return}
    if(n===13||n===26){
      if(path.length>1){path.pop();s.used?.pop();resetTask();g.emit('click')}else say('هذي البداية.');
      return;
    }
    if([15,22,23,25].includes(n)){
      if(s.history.length){s.v=s.history.pop();s.from=-1;resetTask();g.emit('click')}
      else say('ما تحرّكنا للحين!');return;
    }
  }
  if(id==='hudkey'&&n!==30)return say('هذا حقي!');
  if(o?.drag||id==='hudkey'){
    if(was===id){resetTask();return}
    g.selected=id;g.emit('click');if(o)g.hop(o);
    g.task=({key:'وين تحطّ المفتاح؟',ice:'وين ألقى الشمس؟',can:'وين نصبّ الموية؟',flat:s.charged?'مين يحتاج البطارية؟':'وين ألقى طاقة؟',hudkey:'وش باقي ما شغّلناه؟'})[id];return;
  }
  if(id==='switch'){
    g.night=!g.night;g.emit('click');
    if(n===10)bloom(g);
    else if(s.step===3){g.night=false;g.task='الحين شغّل الصاروخ!'}
    else {s.seen=true;g.task=g.night?'احفظ ترتيب الأرقام.':'اضغط الرموز بالترتيب.'}
    return;
  }
  if(n===17&&id==='fan'){
    g.flying=!g.flying;g.emit(g.flying?'wind':'click');g.hop(o);resetTask();return;
  }
  if(n===11&&o){
    if(id==='minus'&&v[0]%2)return failed('ما أنقسم نصّين!');
    if(id==='plus'&&v[0]===6)return failed('ما أقدر أكبر!');
    v[0]=id==='minus'?v[0]/2:v[0]+1;g.heroScale=.28+.15*v[0];g.hopAt=g.t;
    spark(o,'twinkle');g.task='مقاس فلفل '+ar(v[0])+' والمطلوب ٢.';
    if(v[0]===2)reward();return;
  }
  if(n===24&&id==='robot'&&s.power){spark();reward();return}
  if(n===30&&id==='rocket')return say(s.step===3?'وين مفتاح التشغيل؟':'شفرة الإقلاع؟');
  if(i==null){
    if(n===27&&id==='robot')return say('هسّ… نايم!');
    if(n===10&&id==='bud')return say(s.wet?'بردانة…':'عطشانة!');
    if(n===24&&id==='planet')return say('كهرباء فضائية!');
    if(n===24&&id==='robot')return say('ما فيه شحن.');
    if(id==='window')return say(n===17?'هنا دافي!':'وش ورا الشبّاك؟');
    return say('دوّر حولك.');
  }
  const move=a=>{s.history.push(v);s.v=a;s.from=-1;spark()};
  switch(n){
    case 12:
      if(i===0){s.show=true;spark(o,'twinkle');reward()}
      else {failed('طلعت فاضية!');shuffle(g)}
      break;
    case 13:
      if(path.at(-2)===i){path.pop();g.emit('click');return}
      if(path.includes(i)||!adjacent(prev,i))return say('خطوة قريبة بس!');
      if(i===4&&path.length!==8)return say('القلب آخر شي!');
      path.push(i);spark();g.task='سقيت '+ar(path.length)+' من ٩.';
      if(path.length===9)reward();else if(!tracePlants(path))g.task='درب مسدود! اضغط الساعة للتراجع.';
      break;
    case 14:
      v[i]=1-v[i];spark();if(v.every((a,k)=>a===flowers[k+2-2*(k%3)]))reward();break;
    case 15:case 23:{
      let a=s.from;
      if(a<0){
        if(n===15?!v[i]:!v.includes(i))return say('فاضي!');
        s.from=i;spark();g.task=n===15?'اختر الإناء اللي نصبّ فيه.':'وين ننقل أعلى دونات؟';return;
      }
      s.from=-1;resetTask();if(a===i){g.emit('click');return}
      const b=n===15?pour(v,a,i):tower(v,a,i);
      if(same(v,b))return failed(n===15?'مليان للآخر!':'الكبيرة ما تركب!');
      move(b);g.emit('whoosh');
      if(same(b,n===15?[4,4,0]:[2,2,2]))reward();break;
    }
    case 16:case 29:{
      const j=(i+1)%v.length;s.v=cycle(v,i,n===16?3:4);spark();g.hop(I['c'+j]);
      if(s.v.every(k=>k===(n===16?2:0)))reward();
      break;
    }
    case 18:
      if(s.pairs.includes(i)||i===s.from)return;
      spark();
      if(s.from<0){s.from=i;return}
      if(v[s.from]===v[i]){
        s.pairs.push(s.from,i);s.from=-1;g.emit('twinkle',o.x,o.y,8);
        if(s.pairs.length===8)reward();
      }else{
        s.other=i;g.locked=true;g.after(1.04,()=>{s.from=-1;s.other=null;g.locked=false;g.emit('click')});
      }
      break;
    case 19:
      if(s.recipe[s.round].includes(i))return failed('هذي موجودة!');
      spark(o,'twinkle');s.round++;
      if(s.round===3)reward();else g.task='وش الناقص؟ الطلب '+ar(s.round+1)+' من ٣.';break;
    case 20:case 28:
      if(n===28&&v[i]>1)return say('لفّ المرايا بس!');
      v[i]=n===20?rotate(v[i]):1-v[i];g.emit('click');o.turn=g.t;
      if(follow(n,v).done)reward();break;
    case 21:
      if(v.includes(i))v.splice(v.indexOf(i),1);
      else if(v.length===3)return say('شيل وحدة أول!');
      else v.push(i);
      spark();g.task=v.length===3?'اضغط حبّة لإزالتها.':g.meta[1];
      if(v.length===3&&sum(v)===14)reward();break;
    case 22:{
      const b=leap(v,i);
      if(b===v)return say('قدّام، خطوة أو قفزة!');
      move(b);if(v[i]===1)g.emit('quack');
      const left=route(n,b);
      if(!left)g.task='طريق مسدود! الساعة ترجّعك.';
      else if(!left.length)reward();else resetTask();break;
    }
    case 25:{
      const r=v[0],d=visibleDirection(r,i);
      if(d===-1)return say('جرّب اتجاه السهم!');
      const p=slide(r,d);if(r===p)return say('فيه حاجز!');
      move([p]);s.slide={start:g.t,from:r};g.emit('whoosh');g.locked=true;
      g.after(.31,()=>{g.locked=false;if(p===15)reward()});break;
    }
    case 26:{
      const e=edges.findIndex(ends=>ends.includes(prev)&&ends.includes(i));
      if(prev===i)return;
      if(e<0||s.used.includes(e))return say('خط جديد بس!');
      path.push(i);s.used.push(e);spark(o,'twinkle');g.task='رسمت '+ar(s.used.length)+' من ٨ خطوط.';
      if(s.used.length===8)reward();
      else if(!traceStars(path,s.used))g.task='اضغط الساعة وجرّب مسار ثاني.';
      break;
    }
    case 30:
      if(s.step===3)return say('وين المفتاح؟');
      if(g.night)return say('شغّل النور أول.');
      if(!s.seen)return say('الشفرة تحب الظلام.');
      if(switches[s.step]!==i){s.step=0;return failed('من الأول!')}
      s.step++;spark(o,'twinkle');g.task=s.step===3?'الحين شغّل الصاروخ!':'صح، كمّل الترتيب!';break;
  }
}
function pourHint(n,v){
  const steps=route(n,v)||[];
  return (n===15?'صبّ':'انقل')+' حسب هذا الترتيب. '+steps.map(([i,j])=>'من '+ordinal(i)+' إلى '+ordinal(j)).join('، ')+'.';
}
const numbers=path=>path.map(i=>ar(i+1)).join(' ثم ');
const direct=['فوق','يمين','تحت','يسار'];
export function hints(g){
  const {s,n}=g,{v,trail:t}=s,again='اضغط ساعة الحائط للتراجع خطوة، ثم افتح الحل من جديد.';
  if(g.won||g.finished||s.launch!=null||g.pendingWin)return ['الباب انفتح!','فلفل في طريقه للباب.'];
  switch(n){
    case 10:return ['النبتة تحتاج شمس وموية.','شغّل النور من الزر يسار الغرفة، واسحب المرشّ الأزرق على الشتلة.'];
    case 11:return ['الأزرق ينصّف المقاس الزوجي، والوردي يزيده واحد.','اضغط '+route(n,v).map(a=>names[a]).join(' ثم ')+'.'];
    case 12:return ['تابع الفطر اللي فوقه نجمة من البداية. تقدر تعيد العرض بساعة الحائط.','بعد ما توقف الفطريات، اضغط الفطر اللي في الوسط.'];
    case 13:{
      const path=tracePlants(t);
      return ['ابدأ من الوردة المفتوحة. اضغط شتلة ملاصقة كل مرّة بدون تكرار أو حركات مائلة. خلّ القلب للنهاية.',path?'كمّل على الترتيب. '+path.slice(t.length).map(i=>spots[i]).join('، ')+'.':again];
    }
    case 14:return ['المراية تبدّل اليمين واليسار. الأعلى يبقى فوق.','خلّ الورد في أعلى اليمين، ووسط اليمين، والوسط، وأسفل اليسار فقط.'];
    case 15:return ['الرقم الفاتح سعة الإناء، والغامق كمية الموية فيه. اختر إناء ثم الثاني. الموية تنصبّ لين يفضى الأول أو يمتلئ الثاني.',pourHint(n,v)];
    case 16:case 29:return [n===16?'كل ضغطة تغيّر نبتتين، اللي تختارها واللي على يمينها. الأخيرة ترجع للأولى.':'كل ساعة تتقدّم ربع دورة ومعها الساعة على يمينها. الأخيرة تحرّك الأولى.','عدّ من اليسار واضغط رقم '+numbers(route(n,v))+'.'];
    case 17:if(!g.items.key.hide)return ['المفتاح جاهز.','اسحب المفتاح الذهبي للباب.'];
      return ['حتى لو لقيت شمس، المروحة تبرد الثلج.','طفّ المروحة بلمسة، واسحب الثلج للشبّاك ثم المفتاح للباب.'];
    case 18:{
      if(s.pairs.length===8)return ['كلها متطابقة!','انتهت البطاقات.'];
      const i=s.from>=0?s.from:v.findIndex((_,j)=>!s.pairs.includes(j)),j=v.findIndex((a,k)=>k!==i&&a===v[i]);
      return ['كل صورة لها نسخة ثانية. جرّب تحفظ مكانها.','عدّ من اليسار، الصف العلوي ثم السفلي. '+(s.from>=0?'رفيقة بطاقتك رقم '+ar(j+1):'افتح البطاقتين '+ar(i+1)+' و'+ar(j+1))+'.'];
    }
    case 19:return ['قارن الطلب فوق بالحبّات الأربع تحت. اختر الشي اللي ما تشوفه فوق.','بالترتيب من أول طلب، اختر الفراولة ثم الدونات ثم المصّاصة.'];
    case 20:{
      const k=v.findIndex((a,i)=>!a.every(d=>pipeGoal[i].includes(d)));
      let a=v[k],count=0;
      if(k>=0)while(count<4&&!a.every(d=>pipeGoal[k].includes(d))){count++;a=rotate(a)}
      return ['ابدأ من فوق يسار، وامشِ يمين ثم ارجع يسار في الصف الثاني ثم يمين في الأخير.',k<0?'الشوكولاتة وصلت!':'لفّ ماسورة '+spots[k]+' '+['','مرّة','مرّتين','ثلاث مرّات'][count]+'. افتح الحل مرّة ثانية للخطوة التالية.'];
    }
    case 21:return ['تقدر تشيل أي حبّة بلمسها من جديد. ابدأ بأثقل وحدة.','اختر الأوزان ٨ و٥ و١ فقط.'];
    case 22:{
      const path=route(n,v);
      return ['اضغط القطعة عشان تتقدّم خانة أو تقفز فوق وحدة بس. البط يمين والفراولة يسار. الساعة تتراجع خطوة.',path?'عدّ الخانات من اليسار، واحسب الفراغ معها. اضغط '+numbers(path.slice(0,5))+'. ارجع للحل للخطوات الباقية.':again];
    }
    case 23:return ['اضغط عمود ثم عمود ثاني لنقل أعلى دونات. الكبيرة ما تنحط فوق الصغيرة.',pourHint(n,v)];
    case 24:if(s.power)return ['وصلت الطاقة!','اضغط على الروبوت.'];
      return ['الروبوت جوعان كهرباء. جرّبت تشحن البطارية من الفضاء؟','اسحب البطارية للكوكب عند الشبّاك. بعد ما تخضرّ اسحبها على الروبوت واضغط عليه.'];
    case 25:return ['اضغط بلاطة في صف الروبوت أو عموده. بينزلق في اتجاهها لين يصطدم بشي.','اضغط في هالاتجاهات بالترتيب. '+(route(n,v)||[]).map(i=>direct[i]).join('، ')+'.'];
    case 26:{
      const a=traceStars(t,s.used);
      return ['من النجمة المضيئة اضغط نجمة متّصلة فيها. تقدر تزور النجمة أكثر من مرّة، بس الخط مرّة واحدة.',a?'كمّل من مكانك. '+a.slice(t.length).map(i=>['أسفل يسار','أعلى يسار','القمّة','أعلى يمين','أسفل يمين'][i]).join('، ')+'.':again];
    }
    case 27:return ['حتى رنّة المفتاح تصحّيه. فيه زر خارج الغرفة يساعدك.','اكتم صوت اللعبة من زر السمّاعة فوق، ثم وصّل المفتاح للباب.'];
    case 28:return ['كل ضغطة تعكس ميل المرآة. ابدأ من الشعاع تحت يسار، وخلّه يطلع للصف الأوسط.','غيّر المرايا التالية فقط. '+v.map((d,i)=>d!==mirrorGoal[i]?spots[i]:'').filter(Boolean).join('، ')+'.'];
    case 30:if(s.step===3)return ['فكّيت الشفرة، باقي مفتاح التشغيل.','اسحب المفتاح الذهبي بجانب اسم المرحلة إلى الصاروخ.'];
      return ['في الظلام تنكشف الشفرة. وبعدها تذكّر وين كان المفتاح في المرحلة ٩.','طفّ النور ثم شغّله. اضغط النجمة ثم الكوكب ثم الروبوت. اسحب المفتاح الذهبي بجانب اسم المرحلة إلى الصاروخ.'];
  }
}
