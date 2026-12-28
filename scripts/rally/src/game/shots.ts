/** الرمي على الهارب: الدورية تنذر أول، ثم ترمي دفعات قصيرة من ورا. كل طلقة لها وقتها، فالإعادة تعرضها وتسمعها في نفس اللحظة.
 *  الطلقة إما تخطي، أو تثقب الصاج أو القزاز، أو تفجر كفر. القطع واللف يخلي التصويب أصعب، والبعد كذلك. */
import { VEHICLE } from '../vehicle.ts';
import type { Car } from '../physics/car.ts';

/** ثقب في إحداثيات السيارة. side: ٠ ورا (u عرض، v ارتفاع)، ١ يمين، ٢ يسار (u على الطول) */
export interface Hole { t: number; end: number; side: number; u: number; v: number; r: number }
/** رمية: من أي دورية، وهل صابت، ووش صابت */ export interface Fire { t: number; car: number; hit: '' | 'body' | 'glass' | 'tyre'; hole: Hole | null }
export interface Gunner { on: boolean; siren: boolean; wear: number; stun: number; x: number; y: number; z: number; side: number; v: number; mode: string }
/** ثواني من بداية المطاردة إلى الإنذار، ومنه إلى أول طلقة */ export const WARN = 7, MERCY = 4;
/** أكثر عدد ثقوب تنرسم */ export const HOLES = 24;
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;

export class Shots {
  readonly holes: Hole[] = []; readonly fires: Fire[] = []; /** هواء الكفرات الناقص: قدام يسار، قدام يمين، ورا يسار، ورا يمين */ readonly flat = [0, 0, 0, 0]; /** المكينة ٠ … ١ */ engine = 0;
  /** ثواني رفض الوقوف */ defy = 0; private pulledOver = false; warned = false; note: string | null = null;
  private left = 0; private wait = 0; private who = -1; private seed = 77; private bend = 0; private last = 0;
  private rnd() { this.seed = Math.imul(this.seed ^ this.seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((this.seed ^ this.seed >>> 13) >>> 0) / 4294967296; }
  get any() { return this.engine > 0 || this.flat.some(x => x > 0) || this.holes.some(h => h.end === Infinity); }
  /** قوة المكينة الباقية، وسحب الدركسون */
  get fit() { return Math.max(.55, 1 - .30 * this.engine - .14 * (this.flat[0] + this.flat[1] + this.flat[2] + this.flat[3])); }
  get pull() { const f = this.flat; return clamp((f[1] - f[0]) * .010 + (f[3] - f[2]) * .006, -.012, .012); }
  /** كم انضرت السيارة من الرمي، للعداد */ get harm() { return clamp((1 - this.fit) / .45, 0, 1) * .7; }
  /** تصليح: الثقوب تبقى للإعادة فقط */
  mend(t: number) { for (const h of this.holes) h.end = Math.min(h.end, t); this.flat.fill(0); this.engine = 0; }
  /** شوط جديد من الصفر */
  clear() { this.holes.length = this.fires.length = 0; this.mend(0); this.calm(); }
  /** انتهت المطاردة */ calm() { this.pulledOver = false; this.defy = 0; this.warned = false; this.left = 0; this.wait = 0; this.who = -1; this.note = null; }

  /** ١٢٠ مرة في الثانية وقت المطاردة. t = ساعة اللعبة */
  step(dt: number, t: number, B: Car, pv: number, cars: readonly Gunner[], level: number) {
    const go = Math.atan2(B.vel[0], B.vel[1]); let w = go - this.last; w -= Math.round(w / 6.2832) * 6.2832; this.last = go; this.bend += ((pv > 6 ? Math.abs(w) / dt : 0) - this.bend) * Math.min(1, dt * 3);
    // وقف؟ يوقف الرمي
    // A patrol bump must not restart a burst after the player has stopped.
    if (B.wheel.gas > .1) this.pulledOver = false;
    else if (pv < 5 || (pv < 10 && B.wheel.stop > .8)) this.pulledOver = true;
    if (pv < 5 || this.pulledOver) { this.defy = Math.max(0, this.defy - dt * 2.5); this.left = 0; return; } this.defy += dt; if (this.defy < WARN) return; if (!this.warned) { this.warned = true; this.wait = MERCY; this.note = 'وقّف وإلا بنرمي!'; return; }
    this.wait -= dt; if (this.wait > 0) return;
    if (this.left <= 0) { let best = 0; this.who = -1; cars.forEach((c, k) => { const a = this.aim(c, B); if (a > best) { best = a; this.who = k; } }); if (this.who < 0) { this.wait = .4; return; } this.left = 2 + Math.floor(this.rnd() * (1.2 + level)); }
    const c = cars[this.who], a = c ? this.aim(c, B) : 0; if (a <= 0) { this.left = 0; this.wait = .5; return; }
    this.shoot(t, c, this.who, B, a, pv); this.left--; this.wait = this.left > 0 ? .17 + .13 * this.rnd() : 3.4 - .5 * level + 2.2 * this.rnd();
  }
  /** فرصة الإصابة. صفر = ما يقدر يرمي من مكانه */
  private aim(c: Gunner, B: Car): number {
    if (!c.on || !c.siren || c.wear >= 1 || c.stun > 0 || c.mode !== 'hunt') return 0; const dx = B.pos[0] - c.x, dy = B.pos[1] - c.y, l = Math.hypot(dx, dy); if (l < 6 || l > 75 || Math.abs(B.pos[2] - c.z) > 3.5) return 0;
    const face = (dx * Math.sin(c.side) + dy * Math.cos(c.side)) / l, v = Math.hypot(B.vel[0], B.vel[1]) || 1, behind = (dx * B.vel[0] + dy * B.vel[1]) / l / v; if (face < .82 || behind < .55) return 0;
    return clamp(.62 - l / 125 - this.bend * .85, .07, .6);
  }
  private shoot(t: number, c: Gunner, k: number, B: Car, chance: number, pv: number) {
    const f: Fire = { t, car: k, hit: '', hole: null }; this.fires.push(f); if (this.fires.length > 400) this.fires.splice(0, 100); if (this.rnd() > chance) return;
    // من أي جهة جت في إحداثيات السيارة
    const R = B.R, dx = c.x - B.pos[0], dy = c.y - B.pos[1], r = dx * R[0] + dy * R[1], y = dx * R[3] + dy * R[4], V = VEHICLE, side = y < 0 && Math.abs(r) < -y * 1.2 ? 0 : r > 0 ? 1 : 2, q = this.rnd(), roof = V.roof - .12;
    const h: Hole = { t, end: Infinity, side, u: 0, v: V.floor + .16 + (roof - V.floor - .16) * (q < .72 ? q / .72 * .62 : .62 + (q - .72) / .28 * .38), r: .013 + .004 * this.rnd() }; if (side === 0) h.u = (this.rnd() * 2 - 1) * (V.side - .16); else h.u = V.tail + .35 + (V.nose - V.tail - .9) * this.rnd();
    const e = side === 0 ? h.u > 0 ? 1 : 0 : side === 1 ? 1 : 0, low = h.v < V.floor + .48;
    if (low && (side ? Math.abs(Math.abs(h.u) - V.axle) < .42 : Math.abs(h.u) > V.half - .24) && this.flat[(side && h.u > 0 ? 0 : 2) + e] < 1 && this.flat.filter(x => x > 0).length < 2) { const i = (side && h.u > 0 ? 0 : 2) + e; this.flat[i] = 1; f.hit = 'tyre'; this.note = 'طق الكفر!'; return; }
    f.hit = h.v > V.shoulder + .06 ? 'glass' : 'body'; f.hole = h; this.holes.push(h); if (this.holes.length > 96) this.holes.shift(); if (f.hit === 'body') this.engine = Math.min(1, this.engine + .13); B.hit = Math.max(B.hit, .3); void pv;
  }
  /** الثقوب الموجودة في لحظة t: آخر ٢٤ */
  seen(t: number, out: Float32Array): number { let n = 0; for (let i = this.holes.length - 1; i >= 0 && n < HOLES; i--) { const h = this.holes[i]; if (h.t > t || h.end <= t) continue; out.set([h.u, h.v, h.r, h.side], n++ * 4); } return n; }
}
