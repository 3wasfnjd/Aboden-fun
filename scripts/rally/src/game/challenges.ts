/** التحديات: موزعة على الخط السريع والنفود والطريق الزراعي. تبدأ من القائمة، أو من زر يظهر إذا مريت عند علمها. ما يبدأ شيء لحاله. */
import type { CarEvent, CarState } from '../types.ts';
import type { World } from '../world/world.ts';
import type { Traffic } from './traffic.ts';
import type { Police } from './police.ts';

export type Place = 'yard' | 'highway' | 'nafud' | 'farm';
export const PLACES: Record<Place, string> = { yard: 'ساحة التفحيط', highway: 'الخط السريع', nafud: 'النفود', farm: 'الطريق الزراعي' };
type Kind = 'escape' | 'pass' | 'speed' | 'drift' | 'total' | 'air' | 'peaks' | 'road' | 'points';
export interface Challenge { id: string; place: Place; title: string; text: string; kind: Kind; goal: number; /** أي صدمة تنهيه */ clean?: boolean; /** يبدأ والدوريات وراك */ chase?: number; at: number }
export const CHALLENGES: Challenge[] = [
  { id: 'pass', place: 'highway', title: 'قص الخط', text: 'تجاوز ١٢ سيارة بدون ما تلمس أحد', kind: 'pass', goal: 12, clean: true, at: 700 },
  { id: 'fast', place: 'highway', title: 'علّق العداد', text: 'ثبّت فوق ٢٠٠ كم/س لمدة ٦ ثواني', kind: 'speed', goal: 6, at: 2900 },
  { id: 'escape', place: 'highway', title: 'هروب', text: 'ثلاث دوريات وراك. ابعد عنها واختفِ', kind: 'escape', goal: 1, chase: 3, at: 5200 },
  { id: 'nerve', place: 'yard', title: 'عينك عينك', text: 'اجمع ٣٠٠٠ نقطة تفحيط والدورية وراك', kind: 'points', goal: 3000, chase: 1, at: 0 },
  { id: 'slide', place: 'yard', title: 'لا توقف', text: 'تفحيط متواصل ٨ ثواني', kind: 'drift', goal: 8, at: 0 },
  { id: 'show', place: 'yard', title: 'ملك الساحة', text: 'اجمع ٦٠٠٠ نقطة تفحيط في جولة وحدة', kind: 'points', goal: 6000, at: 0 },
  { id: 'top', place: 'nafud', title: 'راس الطعس', text: 'اطلع لأعلى طعس حول نهاية الطريق', kind: 'peaks', goal: 1, at: -150 },
  { id: 'jump', place: 'nafud', title: 'طيران', text: 'خلّ الكفرات بالهواء ثانية كاملة في قفزة وحدة', kind: 'air', goal: 1, at: -90 },
  { id: 'tour', place: 'nafud', title: 'جولة القمم', text: 'مر على ٤ قمم، والسهم يدلّك', kind: 'peaks', goal: 4, at: -30 },
  { id: 'clean', place: 'farm', title: 'سوّاق المزارع', text: 'امش ٢ كم على الطريق الزراعي بدون ما تطلع عنه أو تصدم', kind: 'road', goal: 2000, clean: true, at: 260 },
  { id: 'rain', place: 'farm', title: 'درفت المطر', text: 'اجمع ١٢ ثانية درفت تحت المطر', kind: 'total', goal: 12, at: 900 },
];
const KEY = 'aboden.rally.done';
export class Challenges {
  readonly done = new Set<string>(); active: Challenge | null = null; value = 0; /** رسالة لمرة واحدة للواجهة */ note: { text: string; good: boolean } | null = null; target: { x: number; y: number; z: number } | null = null;
  readonly gates: { c: Challenge; x: number; y: number; z: number; h: number }[] = []; readonly peaks: { x: number; y: number; z: number }[] = []; private base = 0; private rest = 0; private ax = 0; private ay = 0; private k = 0;
  /** التحدي اللي علمه قريب، ويختفي بعد ثواني */ offer: Challenge | null = null; private offered = 0;
  constructor(private W: World) {
    try { for (const id of JSON.parse(localStorage.getItem(KEY) ?? '[]')) this.done.add(id); } catch { /* نافذة خاصة أو اختبار */ }
    for (const c of CHALLENGES) this.gates.push({ c, ...this.spot(c) });
    // قمم حول نهاية طريق النفود، بينها مسافة
    const N = W.ways.find(w => w.name === 'nafud')!, ex = N.x[N.n - 1], ey = N.y[N.n - 1], all: { x: number; y: number; z: number }[] = []; for (let j = -520; j <= 520; j += 8) for (let i = -560; i <= 240; i += 8) { const x = ex + i, y = ey + j, r = Math.hypot(i, j); if (r < 90 || r > 520) continue; const z = W.land(x, y); if (z < 14) continue; let top = true; for (let a = 0; a < 8 && top; a++) if (W.land(x + Math.cos(a * .785) * 9, y + Math.sin(a * .785) * 9) > z) top = false; if (top) all.push({ x, y, z }); }
    all.sort((a, b) => b.z - a.z); for (const p of all) if (this.peaks.length < 4 && this.peaks.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 150)) this.peaks.push(p); this.peaks.sort((a, b) => Math.hypot(a.x - ex, a.y - ey) - Math.hypot(b.x - ex, b.y - ey));
  }
  /** بداية التحدي على الطريق: موجب من أول الطريق، سالب من آخره */
  private spot(c: Challenge, d = 0) { const W = this.W; if (c.place === 'yard') return d ? W.on('yard', 14, -8) : W.on('yard', c.id === 'show' ? 68 : c.id === 'nerve' ? 36 : 4, 31); if (c.place === 'highway') return W.highway.point(c.at, d || 11.9); const w = W.ways.find(q => q.name === c.place)!; return W.on(c.place, c.at < 0 ? w.s[w.n - 1] + c.at : c.at, d || w.w + 2.2); }
  /** أين تقف السيارة عند اختياره من القائمة */
  begin(c: Challenge) { const p = this.spot(c, c.place === 'highway' ? 1.825 : c.place === 'farm' ? 3.6 : 1.9); return { x: p.x, y: p.y, h: p.h }; }
  start(c: Challenge, T: Traffic | null, car: CarState) { this.active = c; this.offer = null; this.target = null; this.value = this.k = 0; this.base = T?.passed ?? 0; this.ax = car.x; this.ay = car.y; this.rest = 2; this.note = { text: c.title, good: true }; }
  stop() { this.active = null; this.offer = null; this.offered = 0; this.target = null; this.value = 0; }
  private end(good: boolean, text: string) { const c = this.active!; this.stop(); this.rest = 5; this.note = { text, good }; if (good) { this.done.add(c.id); try { localStorage.setItem(KEY, JSON.stringify([...this.done])); } catch { /* نافذة خاصة */ } } }
  get text(): string { const c = this.active, v = this.value; if (!c) return ''; const f = (x: number) => x.toFixed(1); return c.kind === 'escape' ? 'ابعد عن الدوريات' : c.kind === 'points' ? `${v} من ${c.goal}` : c.kind === 'pass' ? `${v} من ${c.goal} سيارة` : c.kind === 'peaks' ? c.goal > 1 ? `القمة ${v + 1} من ${c.goal}` : 'اطلع للقمة' : c.kind === 'road' ? `${Math.floor(v / 10) * 10} من ${c.goal} م` : `${f(v)} من ${c.goal} ث`; }
  step(dt: number, car: CarState, events: readonly CarEvent[], T: Traffic | null, air: number, drift = 0, P0: Police | null = null) {
    this.rest -= dt; const c = this.active, P = 8192, y0 = car.y - Math.floor(car.y / P) * P; if (!c) { if (this.offer && (this.offered -= dt) < 0) this.offer = null; if (this.rest < 0) for (const g of this.gates) if (Math.hypot(g.x - car.x, g.y - y0) < 14 && !this.done.has(g.c.id)) { this.offer = g.c; this.offered = 7; break; } return; }
    const v = Math.hypot(car.vx, car.vy), slip = v > 6 && car.speed > 0 ? Math.abs(Math.atan2(car.vx * Math.cos(car.yaw) - car.vy * Math.sin(car.yaw), car.speed)) : 0, hard = car.wheels[2].contact && car.wheels[2].soft < .5, sliding = slip > .19 && hard && car.wheels[3].contact, moved = Math.hypot(car.x - this.ax, car.y - this.ay); this.ax = car.x; this.ay = car.y;
    if (c.clean && this.rest < 1 && events.some(e => e.type === 'hit' && e.strength > .12)) { this.end(false, 'صدمت! جرّب مرة ثانية'); return; }
    if (c.kind === 'escape') { if (!this.k) { this.k = 1; this.base = P0?.escaped ?? 0; } this.value = (P0?.escaped ?? 0) - this.base; } else if (c.kind === 'pass') { if ((T?.passed ?? 0) < this.base) this.base = T!.passed; this.value = (T?.passed ?? 0) - this.base; } else if (c.kind === 'speed') this.value = car.speed * 3.6 >= 200 ? this.value + dt : Math.max(0, this.value - dt * 2); else if (c.kind === 'drift') { if (sliding) { this.value += dt; this.k = .35; } else if ((this.k -= dt) < 0) this.value = 0; } else if (c.kind === 'total') { if (sliding && this.W.mood(car.x, car.y) > .5) this.value += dt; } else if (c.kind === 'air') this.value = Math.max(this.value, air);
    else if (c.kind === 'points') this.value = Math.round(drift); else if (c.kind === 'road') { const n = this.W.near(car.x, car.y); if (n.way?.name !== 'farm' || n.a > n.way.w + 2.2) { this.k += dt; if (this.k > .6) { this.end(false, 'طلعت عن الطريق'); return; } } else { this.k = 0; if (moved < 5) this.value += moved; } }
    else { const p = this.peaks[c.goal === 1 ? this.peaks.reduce((b, q, i) => q.z > this.peaks[b].z ? i : b, 0) : this.value]; this.target = p ?? null; if (p && Math.hypot(p.x - car.x, p.y - y0) < 9) this.value++; }
    if (this.value >= c.goal) this.end(true, `كفو! خلصت «${c.title}»`);
  }
}
