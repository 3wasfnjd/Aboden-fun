/** التحديات: حسب المكان وحسب السيارة. تبدأ من القائمة، أو من زر يظهر إذا مريت عند علمها. ما يبدأ شيء لحاله. */
import type { CarEvent, CarState } from '../types.ts';
import type { World } from '../world/world.ts';
import type { Traffic } from './traffic.ts';
import type { Police } from './police.ts';
import type { Hour, Wx } from '../weather.ts';
import type { TwoWheels } from '../physics/two.ts';
import { VEHICLE } from '../vehicle.ts';

/** أماكن الانتقال من الخريطة */ export type Place = 'yard' | 'highway' | 'nafud' | 'farm';
export const PLACES: Record<Place, string> = { yard: 'ساحة التفحيط', highway: 'الخط السريع', nafud: 'النفود', farm: 'الطريق الزراعي' };
/** أماكن التحديات */ export type Where = Place | 'station';
export const WHERE: Record<Where, string> = { station: 'المحطة', yard: 'الساحة', highway: 'الخط السريع', nafud: 'النفود', farm: 'الزراعي' };
type Kind = 'escape' | 'pass' | 'speed' | 'drift' | 'total' | 'air' | 'peaks' | 'road' | 'points' | 'ski' | 'skiDist' | 'skiPass' | 'knot' | 'back' | 'coffee' | 'half' | 'park' | 'run';
export interface Challenge {
  id: string; place: Where; title: string; text: string; kind: Kind; goal: number; /** نجوم الصعوبة ١ … ٣ */ hard: 1 | 2 | 3; at: number;
  /** سيارة التحدي: تتبدل لحالها */ car?: string; /** أي صدمة تنهيه */ clean?: boolean; /** يبدأ والدوريات وراك */ chase?: number; /** ثواني، وبعدها ينتهي */ time?: number; /** أقل سرعة كم/س */ min?: number; /** جو التحدي */ wx?: Wx; hour?: Hour;
}
export const CHALLENGES: Challenge[] = [
  // المحطة
  { id: 'knot', place: 'station', title: 'ادخلها بعقدة', text: 'ادخل المحطة وانت تلف لفة كاملة، وبعدها وقّف داخلها', kind: 'knot', goal: 330, hard: 3, clean: true, at: 8 },
  { id: 'back', place: 'station', title: 'ادخلها ريوس', text: 'ادخل المحطة بالخلف ووقّف في الدائرة', kind: 'back', goal: 1, hard: 2, clean: true, at: 60 },
  { id: 'coffee', place: 'station', title: 'لحق على القهوة', text: 'من الخط السريع إلى شباك الكشك قبل يخلص الوقت', kind: 'coffee', goal: 1, hard: 1, time: 55, at: 1200 },
  { id: 'slot', place: 'station', title: 'ادخلها بالهاند بريك', text: 'ادخل مسرع ووقّف بالعرض في الدائرة', kind: 'park', goal: 1, hard: 3, clean: true, min: 50, at: 14 },
  // ساحة التفحيط
  { id: 'half', place: 'yard', title: 'اقلب وجهها', text: 'فوق ٦٠ كم/س، هاند بريك، ولف وجه السيارة للخلف', kind: 'half', goal: 150, hard: 2, min: 60, at: 0 },
  { id: 'slide', place: 'yard', title: 'لا توقف', text: 'تفحيط متواصل ٨ ثواني', kind: 'drift', goal: 8, hard: 1, at: 0 },
  { id: 'nerve', place: 'yard', title: 'عينك عينك', text: 'اجمع ٣٠٠٠ نقطة تفحيط والدورية وراك', kind: 'points', goal: 3000, hard: 2, chase: 1, at: 0 },
  { id: 'show', place: 'yard', title: 'ملك الساحة', text: 'اجمع ٦٠٠٠ نقطة تفحيط في جولة وحدة', kind: 'points', goal: 6000, hard: 2, at: 0 },
  { id: 'shaskg', place: 'yard', title: 'هجولة الشاص', text: 'اجمع ٩٠٠٠ نقطة في جولة وحدة بالشاص', kind: 'points', goal: 9000, hard: 3, car: 'shas', hour: 'dusk', at: 0 },
  // الخط السريع
  { id: 'pass', place: 'highway', title: 'قص الخط', text: 'تجاوز ١٢ سيارة بدون ما تلمس أحد', kind: 'pass', goal: 12, hard: 1, clean: true, at: 700 },
  { id: 'fast', place: 'highway', title: 'علّق العداد', text: 'ثبّت فوق ٢٠٠ كم/س لمدة ٦ ثواني', kind: 'speed', goal: 6, hard: 1, min: 200, at: 2900 },
  { id: 'escape', place: 'highway', title: 'هروب', text: 'ثلاث دوريات وراك. ابعد عنها واختفِ', kind: 'escape', goal: 1, hard: 2, chase: 3, at: 5200 },
  { id: 'dust', place: 'highway', title: 'وسط العاصفة', text: 'تجاوز ٨ سيارات في عاصفة رمل بدون ما تلمس أحد', kind: 'pass', goal: 8, hard: 3, clean: true, wx: 'storm', at: 3700 },
  { id: 'lx', place: 'highway', title: 'اللكزس على الآخر', text: 'ثبّت فوق ٢٢٠ كم/س لمدة ٥ ثواني باللكزس', kind: 'speed', goal: 5, hard: 2, min: 220, car: 'lexus', at: 4300 },
  { id: 'gmcrun', place: 'highway', title: 'الجمس المطلوب', text: 'اهرب بالجمس من ثلاث دوريات بالليل', kind: 'escape', goal: 1, hard: 3, chase: 3, car: 'gmc', wx: 'clear', hour: 'night', at: 6100 },
  { id: 'ski', place: 'highway', title: 'ربع على كفرين', text: 'امش على كفرين ٨ ثواني متواصلة', kind: 'ski', goal: 8, hard: 1, car: 'lj70', at: 300 },
  { id: 'skipass', place: 'highway', title: 'سلّم عليهم', text: 'تجاوز ٣ سيارات وأنت على كفرين', kind: 'skiPass', goal: 3, hard: 3, car: 'lj70', at: 6900 },
  // النفود
  { id: 'top', place: 'nafud', title: 'راس الطعس', text: 'اطلع لأعلى طعس حول نهاية الطريق', kind: 'peaks', goal: 1, hard: 1, at: -150 },
  { id: 'jump', place: 'nafud', title: 'طيران', text: 'خلّ الكفرات بالهواء ثانية كاملة في قفزة وحدة', kind: 'air', goal: 1, hard: 2, at: -90 },
  { id: 'tour', place: 'nafud', title: 'جولة القمم', text: 'مر على ٤ قمم، والسهم يدلّك', kind: 'peaks', goal: 4, hard: 2, at: -30 },
  { id: 'old83', place: 'nafud', title: 'قوة القديم', text: 'قمتين بالهايلكس ٨٣ قبل دقيقتين', kind: 'peaks', goal: 2, hard: 2, time: 120, car: 'hilux83', at: -210 },
  { id: 'lc4', place: 'nafud', title: 'اللاندكروزر سيد البر', text: 'القمم الأربع كلها قبل ٤ دقايق', kind: 'peaks', goal: 4, hard: 3, time: 240, car: 'landcruiser', at: -270 },
  // الطريق الزراعي
  { id: 'clean', place: 'farm', title: 'سوّاق المزارع', text: 'امش ٢ كم على الطريق الزراعي بدون ما تطلع عنه أو تصدم', kind: 'road', goal: 2000, hard: 1, clean: true, at: 260 },
  { id: 'rain', place: 'farm', title: 'درفت المطر', text: 'اجمع ١٢ ثانية درفت تحت المطر', kind: 'total', goal: 12, hard: 2, wx: 'rain', at: 900 },
  { id: 'crates', place: 'farm', title: 'وصّل الخضار', text: 'حمولة الهايلكس للجهة الثانية من الطريق قبل يخلص الوقت، ولا تصدم', kind: 'run', goal: 1, hard: 2, clean: true, time: 95, car: 'hilux09', at: 420 },
  { id: 'skifarm', place: 'farm', title: 'ربع المزارع', text: 'امش ٤٠٠ متر على كفرين', kind: 'skiDist', goal: 400, hard: 3, car: 'lj70', at: 640 },
];
/** لقبك على قد ما خلصت */
export const RANKS: [number, string][] = [[0, 'توه يتعلم'], [3, 'راعي طارة'], [8, 'مطنوخ الخط'], [14, 'ذيب النفود'], [20, 'هامور الساحة'], [CHALLENGES.length, 'أسطورة عبودين']];
export const rank = (n: number) => { let k = 0; while (k + 1 < RANKS.length && n >= RANKS[k + 1][0]) k++; return { title: RANKS[k][1], next: RANKS[k + 1]?.[0] ?? 0 }; };
const KEY = 'aboden.rally.done', wrap = (a: number) => a - Math.round(a / 6.283185307) * 6.283185307, DEG = 57.29578;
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
    // قمم حول نهاية طريق النفود، بينها مسافة
    const N = W.ways.find(w => w.name === 'nafud')!, ex = N.x[N.n - 1], ey = N.y[N.n - 1], all: { x: number; y: number; z: number }[] = []; for (let j = -520; j <= 520; j += 8) for (let i = -560; i <= 240; i += 8) { const x = ex + i, y = ey + j, r = Math.hypot(i, j); if (r < 90 || r > 520) continue; const z = W.land(x, y); if (z < 14) continue; let top = true; for (let a = 0; a < 8 && top; a++) if (W.land(x + Math.cos(a * .785) * 9, y + Math.sin(a * .785) * 9) > z) top = false; if (top) all.push({ x, y, z }); }
    all.sort((a, b) => b.z - a.z); for (const p of all) if (this.peaks.length < 4 && this.peaks.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 150)) this.peaks.push(p); this.peaks.sort((a, b) => Math.hypot(a.x - ex, a.y - ey) - Math.hypot(b.x - ex, b.y - ey));
  }
  /** بداية التحدي على الطريق: موجب من أول الطريق، سالب من آخره. at للمحطة = على مدخلها */
  private spot(c: Challenge, d = 0) {
    const W = this.W; if (c.kind === 'coffee') { const s = W.highway.project(...this.pump(0, 0)).s - c.at; return W.highway.point(s, d || 11.9); }
    if (c.place === 'station') { const w = W.ways.find(q => q.name === 'in')!, k = { knot: 6, slot: 26, back: 60 }[c.id] ?? 10; return W.on('in', d ? c.at : k, d || w.ww[Math.min(w.n - 1, Math.round(k / w.s[w.n - 1] * (w.n - 1)))] + 3); }
    if (c.place === 'yard') { const n = CHALLENGES.filter(q => q.place === 'yard').indexOf(c); return d ? W.on('yard', c.kind === 'half' ? 4 : 14, -8) : W.on('yard', 4 + n * 16, 31); }
    if (c.place === 'highway') return W.highway.point(c.at, d || 11.9); const w = W.ways.find(q => q.name === c.place)!; return W.on(c.place, c.at < 0 ? w.s[w.n - 1] + c.at : c.at, d || w.w + 2.2);
  }
  /** نقطة داخل المحطة: a على طولها، d لليمين */
  private pump(a: number, d: number): [number, number] { const w = this.W.ways.find(q => q.name === 'stop')!, c = this.W.on('stop', w.s[w.n - 1] / 2); return [c.x + Math.sin(c.h) * a + Math.cos(c.h) * d, c.y + Math.cos(c.h) * a - Math.sin(c.h) * d]; }
  private ring([x, y]: [number, number], r: number): Goal { return { x, y, z: this.W.height(y, x), r }; }
  /** أين تقف السيارة عند اختياره من القائمة */
  begin(c: Challenge) { const p = this.spot(c, c.kind === 'coffee' || c.place === 'highway' ? 1.825 : c.place === 'station' ? .01 : c.place === 'farm' ? 3.6 : 1.9); return { x: p.x, y: p.y, h: p.h + (c.kind === 'back' ? Math.PI : 0) }; }
  start(c: Challenge, T: Traffic | null, car: CarState) {
    this.active = c; this.last = null; this.offer = null; this.target = null; this.value = this.k = this.stage = this.spun = this.far = 0; this.base = T?.passed ?? 0; this.ax = car.x; this.ay = car.y; this.yaw = car.yaw; this.rest = 2; this.left = c.time ?? 0; this.note = { text: c.title, good: true };
    if (c.kind === 'back') this.target = this.ring(this.pump(-26, 5), 4.2); else if (c.kind === 'park') this.target = this.ring(this.pump(-24, 6), 5); else if (c.kind === 'coffee') this.target = this.ring(this.pump(-33.8, -16.4), 2.6);
    else if (c.kind === 'run') { const w = this.W.ways.find(q => q.name === 'farm')!, p = this.W.on('farm', w.s[w.n - 1] - 700, 3.6); this.target = this.ring([p.x, p.y], 6); }
  }
  stop() { this.active = null; this.last = null; this.offer = null; this.offered = 0; this.target = null; this.value = this.left = 0; }
  private end(good: boolean, text: string) { const c = this.active!; this.stop(); this.rest = 5; this.last = { c, good, text }; if (good) { this.done.add(c.id); try { localStorage.setItem(KEY, JSON.stringify([...this.done])); } catch { /* نافذة خاصة */ } } }
  get text(): string {
    const c = this.active, v = this.value; if (!c) return ''; const f = (x: number) => x.toFixed(1), t = this.left > 0 ? `${Math.ceil(this.left)} ث` : '', m = `${Math.floor(v / 10) * 10} من ${c.goal} م`; let s = '';
    switch (c.kind) {
      case 'escape': s = 'ابعد عن الدوريات'; break; case 'points': s = `${v} من ${c.goal}`; break; case 'pass': case 'skiPass': s = `${v} من ${c.goal} سيارة`; break;
      case 'peaks': s = c.goal > 1 ? `القمة ${v + 1} من ${c.goal}` : 'اطلع للقمة'; break; case 'road': case 'skiDist': s = m; break;
      case 'knot': s = this.stage ? 'وقّف داخل المحطة' : v > 25 ? `${Math.round(v)}°` : 'لف وانت داخل'; break; case 'back': s = 'ريوس للدائرة'; break; case 'coffee': s = 'الكشك'; break; case 'run': s = 'وصّلها'; break;
      case 'half': s = this.stage ? `${Math.round(v)}°` : `فوق ${c.min} واضغط الهاند بريك`; break; case 'park': s = this.stage ? 'بالعرض في الدائرة' : `ادخل فوق ${c.min} كم/س`; break;
      default: s = `${f(v)} من ${c.goal} ث`;
    }
    return t ? `${s} · ${t}` : s;
  }
  step(dt: number, car: CarState, events: readonly CarEvent[], o: Scene) {
    this.rest -= dt; const c = this.active, P = 8192, y0 = car.y - Math.floor(car.y / P) * P;
    if (!c) { if (this.offer && (this.offered -= dt) < 0) this.offer = null; if (this.rest < 0) for (const g of this.gates) if (Math.hypot(g.x - car.x, g.y - y0) < 14 && !this.done.has(g.c.id) && (!g.c.car || g.c.car === VEHICLE.id) && !(g.c.kind === 'back' || g.c.time)) { this.offer = g.c; this.offered = 7; break; } return; }
    const T = o.traffic, v = Math.hypot(car.vx, car.vy), kmh = v * 3.6, slip = v > 6 && car.speed > 0 ? Math.abs(Math.atan2(car.vx * Math.cos(car.yaw) - car.vy * Math.sin(car.yaw), car.speed)) : 0, hard = car.wheels[2].contact && car.wheels[2].soft < .5, sliding = slip > .19 && hard && car.wheels[3].contact, moved = Math.min(5, Math.hypot(car.x - this.ax, car.y - this.ay)), turn = wrap(car.yaw - this.yaw), G = this.target; this.ax = car.x; this.ay = car.y; this.yaw = car.yaw;
    const at = G ? Math.hypot(G.x - car.x, G.y - y0) : 1e9, name = this.W.near(car.x, car.y).way?.name, inside = name === 'stop' || name === 'in';
    if (c.clean && this.rest < 1 && events.some(e => e.type === 'hit' && e.strength > .12)) { this.end(false, 'صدمت! جرّب مرة ثانية'); return; }
    if (c.time && this.rest < 1.5) { this.left = Math.max(0, this.left - dt); if (this.left <= 0) { this.end(false, 'خلص الوقت'); return; } }
    switch (c.kind) {
      case 'escape': { const n = o.police?.escaped ?? 0; if (!this.k) { this.k = 1; this.base = n; } this.value = n - this.base; break; }
      case 'pass': { const n = T?.passed ?? 0; if (n < this.base) this.base = n; this.value = n - this.base; break; }
      case 'speed': this.value = car.speed * 3.6 >= c.min! ? this.value + dt : Math.max(0, this.value - dt * 2); break;
      case 'drift': if (sliding) { this.value += dt; this.k = .35; } else if ((this.k -= dt) < 0) this.value = 0; break;
      case 'total': if (sliding && (this.W.mood(car.x, car.y) > .5 || c.wx === 'rain')) this.value += dt; break;
      case 'air': this.value = Math.max(this.value, o.air); break;
      case 'points': this.value = Math.round(o.drift); break;
      case 'road': { const n = this.W.near(car.x, car.y); if (n.way?.name !== 'farm' || n.a > n.way.w + 2.2) { this.k += dt; if (this.k > .6) { this.end(false, 'طلعت عن الطريق'); return; } } else { this.k = 0; this.value += moved; } break; }
      case 'peaks': { const p = this.peaks[c.goal === 1 ? this.peaks.reduce((b, q, i) => q.z > this.peaks[b].z ? i : b, 0) : this.value]; this.target = p ? { ...p, r: 7 } : null; if (p && Math.hypot(p.x - car.x, p.y - y0) < 9) this.value++; break; }
      // ---- على كفرين
      case 'ski': this.value = o.two.up && o.two.th > .3 ? o.two.time : 0; break;
      case 'skiDist': this.value = o.two.up ? o.two.dist : 0; break;
      case 'skiPass': { const n = T?.passed ?? 0; if (o.two.up) this.value += Math.max(0, n - this.base); else if (this.value) { this.value = 0; this.note = { text: 'نزلت، عدها من جديد', good: false }; } this.base = n; break; }
      // ---- المحطة
      case 'knot': if (this.stage) { this.k += dt; if (!inside) { this.end(false, 'طلعت من المحطة'); return; } if (kmh < 2) { this.end(true, 'كفو! دخلتها بعقدة'); return; } } else { if (inside && kmh > 5 && Math.abs(turn) > .004 && (!this.spun || Math.sign(turn) === Math.sign(this.spun))) { this.spun += turn; this.far = 0; } else if ((this.far += dt) > .35 || kmh < 3) this.spun = 0; this.value = Math.abs(this.spun) * DEG; if (this.value >= c.goal) { this.stage = 1; this.k = 0; this.note = { text: 'عقدة! وقّف', good: true }; } } return;
      case 'back': if (car.speed > .8) { this.k += dt; if (this.k > .9) { this.end(false, 'بالخلف بس، جرّب ثانية'); return; } } else this.k = Math.max(0, this.k - dt * .5); if (at < G!.r && kmh < 1.5) this.value = 1; break;
      case 'coffee': if (this.W.atKiosk(car.x, car.y) && kmh < 2) this.value = 1; break;
      case 'run': if (at < G!.r + 2) this.value = 1; break;
      // ---- هاند بريك
      case 'half': if (!this.stage) { if (kmh > c.min! && car.handbrake > .3) { this.stage = 1; this.spun = this.k = 0; } } else { this.k += dt; this.spun += turn; this.value = Math.min(c.goal, Math.abs(this.spun) * DEG); if (this.k > 5 || this.k > .8 && Math.abs(turn) < .002 && this.value < c.goal - 1) { this.stage = 0; this.value = 0; } } break;
      case 'park': if (!this.stage) { if (at < 60 && kmh > c.min!) { this.stage = 1; this.far = car.yaw; this.k = 0; } } else { if (car.handbrake > .3) this.k = 1; if (kmh < 1.5) { const a = Math.abs(wrap(car.yaw - this.far)) * DEG; if (at < G!.r && a > 60 && this.k) this.value = 1; else { this.end(false, at >= G!.r ? 'برا الدائرة' : 'وقّفها بالعرض'); return; } } } break;
    }
    if (this.value >= c.goal) this.end(true, `كفو! خلصت «${c.title}»`);
  }
}
