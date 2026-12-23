export const names=['جود','ريم','نجد','لانا','غلا','سما','ليان','نور']
export const colors=['#ff78b6','#58dbde','#b19bfd','#ff9b61','#ffda57','#95dd91','#86b9ff','#ff7785']
export const rounds=['زواج بنت خالتك','طلعة كوفي','حفلة تنكّرية','شتاء باريس','حفلة أميرات','السجادة الحمراء']
export const types=['الفستان','الحذاء','الشنطة','الرأس','المجوهرات','النظارة','التسريحة']
export const short=['زواج','كوفي','تنكّر','شتاء','أميرات','سجادة']
export const tones=['وردي','ليلكي','نعناعي','سماوي','ذهبي','توتي','لؤلؤي','كحلي','خوخي']
export const palette=['#f55298','#9763e1','#30c8b5','#459be9','#edaa32','#b6234a','#fff2dd','#303c81','#fc845b']
export const cuts=[
 ['ورد الدار','حرير','لؤلؤ','كتان','مربعات','دنيم','فراشة','نجوم الليل','ساحرة','معطف','مخمل','ثلج','زهرة القصر','شفق','قصر','سهرة','موجة','ماسة'],
 ['كعب لؤلؤ','ساتان','زهرة','رياضي','سنيكرز','مسطّح','كرنفال','نجمة','جناح','بوت طويل','فرو','بوت قصير','كريستال','باليه','أميرة','كعب لامع','كعب مخمل','كعب ذهبي'],
 ['كلتش','صدفة','مطرّزة','كتف','سلّة','توت','قلب','قمر','فراشة','فرو','حقيبة سفر','جلد','تاج','حلوى','لؤلؤة','ظرف','ميني','مخمل'],
 ['طوق ورد','تاج صغير','وردة','فيونكة','قبعة شمس','عقدة','أذنان','قبعة نجوم','قرنان','بيريه','قبعة صوف','دفّاية','تاج ملكي','تاج نجوم','تاج لؤلؤ','ريشة','طوق ألماس','مشبك'],
 ['عقد ورد','عقد لؤلؤ','عقد قطرة','سلسلة','تعليقة','خرز','فراشة','هلال','نجم','وشاح','ياقة فرو','وشاح صوف','قلب','قلادة ملكية','عقد تاج','عقد ألماس','جوهرة','ذهب'],
 ['عين القطة','دائرية','شفافة','شمسية','قراءة','عريضة','قناع','نظارة نجوم','قلوب','جليد','ثلجية','طيّار','فراشة','زمرد','إطار لؤلؤ','جريئة','مربعة','هوليوود'],
 ['جديلة ورد','كعكة عالية','شلال','ذيل حصان','كعكتان','خصل','ضفيرتان','حلزوني','مموّج','جديلة شتوية','تموّجات','جانبية','ملكيّة','ضفيرة تاج','حرير طويل','كلاسيك','غُرّة','مرفوعة']
]
// Seven categories × six events × three designs, plus the two mystery items.
export const closet=cuts.flatMap((row,slot)=>row.map((name,style)=>{
 const theme=Math.floor(style/3),variant=style%3
 const hue=([0,2,1,3,0,5][theme]+variant*3+slot%2*variant)%9
 return {id:slot*18+style,slot,style,theme,variant,name,hue,color:palette[hue],fabric:(style+slot*2)%9}
}))
closet.push({id:126,slot:4,name:'ألماسة نادرة',hue:6,style:16,theme:6,variant:1,color:'#9ff5ff',fabric:8},
 {id:127,slot:1,name:'شبشب حمّام',hue:2,style:3,theme:-1,variant:2,color:'#71f4ab',fabric:1})
export const matches=(item,theme)=>item.theme===6||item.theme===theme
export const score=(look,theme)=>{
 const pieces=look.filter(i=>i>=0).map(i=>closet[i])
 const dress=closet[look[0]]
 const occasion=pieces.reduce((s,it)=>s+(matches(it,theme)?[16,4,4,4,4,4,4][it.slot]:0),0)
 const related=pieces.filter(it=>dress&&(it.hue===dress.hue||[4,6].includes(it.hue)||it.hue%3===dress.hue%3)).length
 const harmony=dress?Math.round(25*related/7):0
 const complete=Math.round(20*pieces.length/7)
 const extras=pieces.filter(it=>[2,3,4,5].includes(it.slot)).length
 const accessory=Math.min(15,extras*3+(look[4]===126?6:look[4]>=0&&matches(closet[look[4]],theme)?3:0))
 return {occasion,harmony,complete,accessory,total:occasion+harmony+complete+accessory}
}
export const seconds=60/28
export function deck(theme,next,round,rng){
 const choose=n=>Math.floor(rng()*n)
 const cards=[]
 for(let loop=0;loop<4;loop++){
  const order=[0,1,2,3,4,5,6]
  for(let i=6;i>0;i--){const j=choose(i+1);[order[i],order[j]]=[order[j],order[i]]}
  if(!loop){const j=order.indexOf(0);[order[0],order[j]]=[order[j],order[0]]}
  for(const slot of order){
   const good=loop===3?next:theme
   const kind=(loop===3 ? (slot===0||rng()<.48) : loop===slot%3||rng()<.23)?good:(good+1+choose(5))%6
   let id=slot*18+kind*3+(loop+round+slot)%3
   cards.push({id,slot,kind:'normal'})
  }
 }
 cards[9]={id:rng()<.5?126:127,kind:'mystery'}
 cards[17]={id:126,kind:'rare'}
 return cards
}
