/** التحديات: حسب المكان وحسب السيارة. تبدأ من القائمة، أو من زر يظهر إذا مريت عند علمها. ما يبدأ شيء لحاله. */
import type { CarEvent, CarState } from '../types.ts';
import type { World } from '../world/world.ts';
import type { Traffic } from './traffic.ts';
import type { Police } from './police.ts';
import type { Hour, Wx } from '../weather.ts';
import type { TwoWheels } from '../physics/two.ts';
import { PERIOD, RING, TAAS } from '../world/world.ts';
import { END } from '../world/city.ts';
import { VEHICLE } from '../vehicle.ts';

/** أماكن الانتقال من الخريطة */ export type Place = 'yard' | 'highway' | 'olaya' | 'kingdom' | 'midan' | 'kafd' | 'khuzam' | 'thumamah';
export const PLACES: Record<Place, string> = { yard: 'ساحة التفحيط', highway: 'الفيصلية', olaya: 'شارع العليا', kingdom: 'برج المملكة', midan: 'ميدان الملك عبدالعزيز', kafd: 'كافد', khuzam: 'محطة خزام', thumamah: 'الثمامة' };
/** أماكن التحديات */ export type Where = 'yard' | 'highway' | 'olaya' | 'thumamah';
export const WHERE: Record<Where, string> = { highway: 'طريق الملك فهد', olaya: 'العليا', yard: 'الساحة', thumamah: 'الثمامة' };
type Kind = 'escape' | 'pass' | 'speed' | 'drift' | 'total' | 'air' | 'peaks' | 'road' | 'points' | 'ski' | 'skiDist' | 'skiPass' | 'knot' | 'back' | 'coffee' | 'half' | 'park' | 'run';
export interface Challenge {
  id: string; place: Where; title: string; text: string; kind: Kind; goal: number; /** نجوم الصعوبة ١ … ٣ */ hard: 1 | 2 | 3; at: number;
  /** سيارة التحدي: تتبدل لحالها */ car?: string; /** أي صدمة تنهيه */ clean?: boolean; /** يبدأ والدوريات وراك */ chase?: number; /** ثواني، وبعدها ينتهي */ time?: number; /** أقل سرعة كم/س */ min?: number; /** جو التحدي */ wx?: Wx; hour?: Hour;
}
export const CHALLENGES: Challenge[] = [
  // ساحة التفحيط
  { id: 'half', place: 'yard', title: 'اقلب وجهها', text: 'فوق ٦٠ كم/س، هاند بريك، ولف وجه السيارة للخلف', kind: 'half', goal: 150, hard: 2, min: 60, at: 0 },
  { id: 'slide', place: 'yard', title: 'لا توقف', text: 'تفحيط متواصل ٨ ثواني', kind: 'drift', goal: 8, hard: 1, at: 0 },
  { id: 'nerve', place: 'yard', title: 'عينك عينك', text: 'اجمع ٣٠٠٠ نقطة تفحيط والدورية وراك', kind: 'points', goal: 3000, hard: 2, chase: 1, at: 0 },
  { id: 'show', place: 'yard', title: 'ملك الساحة', text: 'اجمع ٦٠٠٠ نقطة تفحيط في جولة وحدة', kind: 'points', goal: 6000, hard: 2, at: 0 },
  { id: 'shaskg', place: 'yard', title: 'هجولة الشاص', text: 'اجمع ٩٠٠٠ نقطة في جولة وحدة بالشاص', kind: 'points', goal: 9000, hard: 3, car: 'shas', hour: 'dusk', at: 0 },
  // طريق الملك فهد
  { id: 'towers', place: 'highway', title: 'من البرج للبرج', text: 'من الفيصلية إلى برج المملكة قبل يخلص الوقت', kind: 'run', goal: 1, hard: 2, time: 70, at: 640 },
  { id: 'pass', place: 'highway', title: 'قص الخط', text: 'تجاوز ١٢ سيارة بدون ما تلمس أحد', kind: 'pass', goal: 12, hard: 1, clean: true, at: 900 },
  { id: 'fast', place: 'highway', title: 'علّق العداد', text: 'ثبّت فوق ٢٠٠ كم/س لمدة ٦ ثواني', kind: 'speed', goal: 6, hard: 1, min: 200, at: 1900 },
  { id: 'escape', place: 'highway', title: 'هروب', text: 'ثلاث دوريات وراك. ابعد عنها واختفِ', kind: 'escape', goal: 1, hard: 2, chase: 3, at: 2300 },
  { id: 'dust', place: 'highway', title: 'وسط العاصفة', text: 'تجاوز ٨ سيارات في عاصفة رمل بدون ما تلمس أحد', kind: 'pass', goal: 8, hard: 3, clean: true, wx: 'storm', at: 500 },
  { id: 'lx', place: 'highway', title: 'اللكزس على الآخر', text: 'ثبّت فوق ٢٢٠ كم/س لمدة ٥ ثواني باللكزس', kind: 'speed', goal: 5, hard: 2, min: 220, car: 'lexus', at: 2000 },
  { id: 'gmcrun', place: 'highway', title: 'الجمس المطلوب', text: 'اهرب بالجمس من ثلاث دوريات بالليل', kind: 'escape', goal: 1, hard: 3, chase: 3, car: 'gmc', wx: 'clear', hour: 'night', at: 2600 },
  { id: 'ski', place: 'highway', title: 'ربع على كفرين', text: 'امش على كفرين ٨ ثواني متواصلة', kind: 'ski', goal: 8, hard: 1, car: 'lj70', at: 1000 },
  { id: 'skipass', place: 'highway', title: 'سلّم عليهم', text: 'تجاوز ٣ سيارات وأنت على كفرين', kind: 'skiPass', goal: 3, hard: 3, car: 'lj70', at: 2900 },
  // شارع العليا
  { id: 'kafdrun', place: 'highway', title: 'دوام في كافد', text: 'من برج المملكة إلى كافد قبل يخلص الوقت', kind: 'run', goal: 1, hard: 2, time: 160, at: 3420 },
  { id: 'olrun', place: 'olaya', title: 'موعد في التحلية', text: 'من شمال العليا إلى التحلية قبل يخلص الوقت، بدون ما تصدم', kind: 'run', goal: 1, hard: 2, clean: true, time: 75, at: 3200 },
  { id: 'oldrift', place: 'olaya', title: 'درفت التقاطعات', text: 'اجمع ٨ ثواني درفت في شوارع العليا', kind: 'total', goal: 8, hard: 1, at: 1900 },
  { id: 'olhide', place: 'olaya', title: 'ضيّعهم في الحواري', text: 'دوريتين وراك. ادخل بين المباني واختفِ', kind: 'escape', goal: 1, hard: 2, chase: 2, at: 2500 },
  // الثمامة
  { id: 'taas', place: 'thumamah', title: 'طعس التحدي', text: 'اطلع لراس الطعس من أي جهة تبي', kind: 'peaks', goal: 1, hard: 1, at: 0 },
  { id: 'taas83', place: 'thumamah', title: 'طلعة وحدة', text: 'راس الطعس بالهايلكس ٨٣ قبل ٢٥ ثانية', kind: 'peaks', goal: 1, hard: 2, time: 25, car: 'hilux83', at: 1 },
  { id: 'qimam', place: 'thumamah', title: 'قمم الثمامة', text: 'مر على ٤ قمم، والسهم يدلّك', kind: 'peaks', goal: 4, hard: 3, at: 2 },
  { id: 'fly', place: 'thumamah', title: 'طيران', text: 'خلّ الكفرات بالهواء ثانية كاملة في قفزة وحدة', kind: 'air', goal: 1, hard: 2, at: 3 },
  { id: 'kashta', place: 'thumamah', title: 'كشتة الثمامة', text: 'من الدائري الشمالي إلى الثمامة قبل يخلص الوقت', kind: 'run', goal: 1, hard: 2, time: 75, at: 4 },
  { id: 'rainline', place: 'highway', title: 'بين قطرات المطر', text: 'تجاوز ٦ سيارات بالمطر من دون صدام', kind: 'pass', goal: 6, hard: 2, clean: true, wx: 'rain', hour: 'dusk', at: 1410 },
  { id: 'neon', place: 'olaya', title: 'أنوار العليا', text: 'اجمع ١٢ ثانية درفت بالهايلكس الغمارة ليلًا', kind: 'total', goal: 12, hard: 3, car: 'hilux09', wx: 'clear', hour: 'night', at: 3100 },
  { id: 'olski', place: 'olaya', title: 'ربع العليا', text: 'امش ٣٠٠ متر على كفرين في شارع العليا', kind: 'skiDist', goal: 300, hard: 3, car: 'lj70', at: 700 },
];
/** لقبك على قد ما خلصت */
export const RANKS: [number, string][] = [[0, 'توه يتعلم'], [3, 'راعي طارة'], [8, 'مطنوخ العليا'], [11, 'ذيب الرياض'], [15, 'هامور الساحة'], [24, 'أسطورة عبودين'], [CHALLENGES.length, 'أسطورة الرياض']];
export const rank = (n: number) => { let k = 0; while (k + 1 < RANKS.length && n >= RANKS[k + 1][0]) k++; return { title: RANKS[k][1], next: RANKS[k + 1]?.[0] ?? 0 }; };
const KEY = 'aboden.riyadh.done', wrap = (a: number) => a - Math.round(a / 6.283185307) * 6.283185307, DEG = 57.29578;
export interface Goal { x: number; y: number; z: number; /** نصف قطر الدائرة على الأرض */ r: number }
/** ما يشوفه التحدي من اللعبة غير حالة السيارة */
export interface Scene { traffic: Traffic | null; police: Police | null; /** ثواني بالهواء */ air: number; /** نقاط جولة التفحيط */ drift: number; two: TwoWheels }
export class Challenges {
  readonly done = new Set<string>(); active: Challenge | null = null; value = 0; /** رسالة لمرة واحدة للواجهة */ note: { text: string; good: boolean } | null = null; target: Goal | null = null; /** ثواني باقية، ٠ = بدون وقت */ left = 0;
  /** آخر تحدي انتهى: للبطاقة اللي بعده */ last: { c: Challenge; good: boolean; text: string } | null = null;
  readonly gates: { c: Challenge; x: number; y: number; z: number; h: number }[] = []; readonly peaks: { x: number; y: number; z: number }[] = []; private base = 0; private rest = 0; private ax = 0; private ay = 0; private k = 0; private yaw = 0; private stage = 0; private spun = 0; private far = 0;
  /** التحدي اللي علمه قريب، ويختفي بعد ثواني */ offer: Challenge | null = null; private offered = 0;
  constructor(private W: World) {
    try { for (const id of JSON.parse(localStorage.getItem(KEY) ?? '[]')) this.done.add(id); } catch { /* نافذة خاصة أو اختبار */ }
    for (const c of CHALLENGES) this.gates.push({ c, ...this.spot(c) });
    { const all: { x: number; y: number; z: number }[] = []; for (let x = TAAS.x - 520; x < TAAS.x + 560; x += 8) for (let y = TAAS.y - 540; y < TAAS.y + 540; y += 8) { const r = Math.hypot(x - TAAS.x, y - TAAS.y); if (r < 200 || r > 540) continue; const z = W.land(x, y); if (z < 14) continue; let top = true; for (let a = 0; a < 8 && top; a++) for (const q of [8, 18]) if (W.land(x + q * Math.cos(a * .785), y + q * Math.sin(a * .785)) > z) { top = false; break; } if (top) all.push({ x, y, z }); } all.sort((a, b) => b.z - a.z); this.peaks.push({ x: TAAS.x, y: TAAS.y, z: W.land(TAAS.x, TAAS.y) }); for (const p of all) if (this.peaks.length < 4 && this.peaks.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 170)) this.peaks.push(p); }
  }
  /** بداية التحدي على الطريق: موجب من أول الطريق، سالب من آخره. at للمحطة = على مدخلها */
  private spot(c: Challenge, d = 0) {
    const W = this.W;
    if (c.place === 'thumamah') { const h = Math.PI / 2; if (c.id === 'kashta') return { x: 640, y: RING - (d ? 9 : 23), z: 0, h }; return d ? { x: END - 4, y: RING, z: 0, h } : { x: END - 14 + c.at * 13, y: RING - 31 + c.at * 1.4, z: 0, h }; }
    if (c.place === 'yard') { const n = CHALLENGES.filter(q => q.place === 'yard').indexOf(c); return d ? W.on('yard', c.kind === 'half' ? 4 : 14, -8) : W.on('yard', n * 11, 35); }
    if (c.place === 'highway') return W.highway.point(c.at, d || 11.9); return W.on('العليا', c.at, d || 12.4);
  }
  private ring([x, y]: [number, number], r: number): Goal { const q = this.W.zq; this.W.zq = 1e9; const z = this.W.height(y, x); this.W.zq = q; return { x, y, z, r }; }
  /** أين تقف السيارة عند اختياره من القائمة */
  begin(c: Challenge) { const p = this.spot(c, c.place === 'highway' ? 1.825 : c.id === 'olrun' ? -5.6 : c.place === 'olaya' ? 5.6 : 1.9); return { x: p.x, y: p.y, h: p.h + (c.id === 'olrun' ? Math.PI : 0) }; }
  start(c: Challenge, T: Traffic | null, car: CarState) {
    this.active = c; this.last = null; this.offer = null; this.target = null; this.value = this.k = this.stage = this.spun = this.far = 0; this.base = T?.passed ?? 0; this.ax = car.x; this.ay = car.y; this.yaw = car.yaw; this.rest = 2; this.left = c.time ?? 0; this.note = { text: c.title, good: true };
    if (c.kind === 'run') this.target = c.id === 'towers' ? this.ring([0, 3324], 10) : c.id === 'kafdrun' ? this.ring([0, 9960], 10) : c.id === 'kashta' ? this.ring([END, RING], 12) : this.ring([345, 1437], 9);
  }
  stop() { this.active = null; this.last = null; this.offer = null; this.offered = 0; this.target = null; this.value = this.left = 0; }
  private end(good: boolean, text: string) { const c = this.active!; this.stop(); this.rest = 5; this.last = { c, good, text }; if (good) { this.done.add(c.id); try { localStorage.setItem(KEY, JSON.stringify([...this.done])); } catch { /* نافذة خاصة */ } } }
  get text(): string {
    const c = this.active, v = this.value; if (!c) return ''; const f = (x: number) => x.toFixed(1), t = this.left > 0 ? `${Math.ceil(this.left)} ث` : '', m = `${Math.floor(v / 10) * 10} من ${c.goal} م`; let s = '';
    switch (c.kind) {
      case 'escape': s = 'ابعد عن الدوريات'; break; case 'points': s = `${v} من ${c.goal}`; break; case 'pass': case 'skiPass': s = `${v} من ${c.goal} سيارة`; break;
      case 'peaks': s = c.goal > 1 ? `القمة ${v + 1} من ${c.goal}` : 'اطلع للقمة'; break; case 'road': case 'skiDist': s = m; break;
      case 'knot': s = this.stage ? 'وقّف داخل المحطة' : v > 25 ? `${Math.round(v)}°` : 'لف وانت داخل'; break; case 'back': s = 'ريوس للدائرة'; break; case 'coffee': s = 'الكشك'; break; case 'run': s = c.id === 'towers' ? 'برج المملكة' : c.id === 'kafdrun' ? 'كافد' : 'التحلية'; break;
      case 'half': s = this.stage ? `${Math.round(v)}°` : `فوق ${c.min} واضغط الهاند بريك`; break; case 'park': s = this.stage ? 'بالعرض في الدائرة' : `ادخل فوق ${c.min} كم/س`; break;
      default: s = `${f(v)} من ${c.goal} ث`;
    }
    return t ? `${s} · ${t}` : s;
  }
  step(dt: number, car: CarState, events: readonly CarEvent[], o: Scene) {
    this.rest -= dt; const c = this.active, P = PERIOD, y0 = car.y - Math.floor(car.y / P) * P;
    if (!c) { if (this.offer && (this.offered -= dt) < 0) this.offer = null; if (this.rest < 0) for (const g of this.gates) if (Math.hypot(g.x - car.x, g.y - y0) < 14 && !this.done.has(g.c.id) && (!g.c.car || g.c.car === VEHICLE.id) && !(g.c.kind === 'back' || g.c.time)) { this.offer = g.c; this.offered = 7; break; } return; }
    const T = o.traffic, v = Math.hypot(car.vx, car.vy), kmh = v * 3.6, slip = v > 6 && car.speed > 0 ? Math.abs(Math.atan2(car.vx * Math.cos(car.yaw) - car.vy * Math.sin(car.yaw), car.speed)) : 0, hard = car.wheels[2].contact && car.wheels[2].soft < .5, sliding = slip > .19 && hard && car.wheels[3].contact, moved = Math.min(5, Math.hypot(car.x - this.ax, car.y - this.ay)), turn = wrap(car.yaw - this.yaw), G = this.target; this.ax = car.x; this.ay = car.y; this.yaw = car.yaw;
    const at = G ? Math.hypot(G.x - car.x, G.y - y0) : 1e9, inside = false;
    if (c.clean && this.rest < 1 && events.some(e => e.type === 'hit' && e.strength > .12)) { this.end(false, 'صدمت! جرّب مرة ثانية'); return; }
    if (c.time && this.rest < 1.5) { this.left = Math.max(0, this.left - dt); if (this.left <= 0) { this.end(false, 'خلص الوقت'); return; } }
    switch (c.kind) {
      case 'escape': { const n = o.police?.escaped ?? 0; if (!this.k) { this.k = 1; this.base = n; } this.value = n - this.base; break; }
      case 'pass': { const n = T?.passed ?? 0; if (n < this.base) this.base = n; this.value = n - this.base; break; }
      case 'speed': this.value = car.speed * 3.6 >= c.min! ? this.value + dt : Math.max(0, this.value - dt * 2); break;
      case 'drift': if (sliding) { this.value += dt; this.k = .35; } else if ((this.k -= dt) < 0) this.value = 0; break;
      case 'total': if (sliding && !this.W.inYard(car.x, car.y)) this.value += dt; break;
      case 'air': this.value = Math.max(this.value, o.air); break;
      case 'points': this.value = Math.round(o.drift); break;
      case 'road': { const n = this.W.near(car.x, car.y); if (!n.way || n.a > n.way.w + 2.2) { this.k += dt; if (this.k > .6) { this.end(false, 'طلعت عن الطريق'); return; } } else { this.k = 0; this.value += moved; } break; }
      case 'peaks': { const p = this.peaks[c.goal === 1 ? 0 : this.value]; this.target = p ? { ...p, r: 7 } : null; if (p && Math.hypot(p.x - car.x, p.y - y0) < 9) this.value++; break; }
      // ---- على كفرين
      case 'ski': this.value = o.two.up && o.two.th > .3 ? o.two.time : 0; break;
      case 'skiDist': this.value = o.two.up ? o.two.dist : 0; break;
      case 'skiPass': { const n = T?.passed ?? 0; if (o.two.up) this.value += Math.max(0, n - this.base); else if (this.value) { this.value = 0; this.note = { text: 'نزلت، عدها من جديد', good: false }; } this.base = n; break; }
      // ---- المحطة
      case 'knot': if (this.stage) { this.k += dt; if (!inside) { this.end(false, 'طلعت من المحطة'); return; } if (kmh < 2) { this.end(true, 'كفو! دخلتها بعقدة'); return; } } else { if (inside && kmh > 5 && Math.abs(turn) > .004 && (!this.spun || Math.sign(turn) === Math.sign(this.spun))) { this.spun += turn; this.far = 0; } else if ((this.far += dt) > .35 || kmh < 3) this.spun = 0; this.value = Math.abs(this.spun) * DEG; if (this.value >= c.goal) { this.stage = 1; this.k = 0; this.note = { text: 'عقدة! وقّف', good: true }; } } return;
      case 'back': if (car.speed > .8) { this.k += dt; if (this.k > .9) { this.end(false, 'بالخلف بس، جرّب ثانية'); return; } } else this.k = Math.max(0, this.k - dt * .5); if (at < G!.r && kmh < 1.5) this.value = 1; break;
      case 'run': if (at < G!.r + 3 && Math.abs(car.z - G!.z) < 3) this.value = 1; break;
      // ---- هاند بريك
      case 'half': if (!this.stage) { if (kmh > c.min! && car.handbrake > .3) { this.stage = 1; this.spun = this.k = 0; } } else { this.k += dt; this.spun += turn; this.value = Math.min(c.goal, Math.abs(this.spun) * DEG); if (this.k > 5 || this.k > .8 && Math.abs(turn) < .002 && this.value < c.goal - 1) { this.stage = 0; this.value = 0; } } break;
      case 'park': if (!this.stage) { if (at < 60 && kmh > c.min!) { this.stage = 1; this.far = car.yaw; this.k = 0; } } else { if (car.handbrake > .3) this.k = 1; if (kmh < 1.5) { const a = Math.abs(wrap(car.yaw - this.far)) * DEG; if (at < G!.r && a > 60 && this.k) this.value = 1; else { this.end(false, at >= G!.r ? 'برا الدائرة' : 'وقّفها بالعرض'); return; } } } break;
    }
    if (this.value >= c.goal) this.end(true, `كفو! خلصت «${c.title}»`);
  }
}
