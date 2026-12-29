/** الرمي على الهارب: الدورية تنذر أول، ثم ترمي دفعات متكررة من ورا. دفعة الرشاش إذا مسكت السيارة تخيّط ثقوبها جنب بعض على البدي. كل طلقة لها وقتها، فالإعادة تعرضها وتسمعها في نفس اللحظة.
 *  الطلقة إما تخطي، أو تثقب الصاج أو القزاز، أو تفجر كفر. القطع واللف يخلي التصويب أصعب، والبعد كذلك. */
import { VEHICLE } from '../vehicle.ts';
import type { Car } from '../physics/car.ts';

/** ثقب في إحداثيات السيارة. side: ٠ ورا (u عرض، v ارتفاع)، ١ يمين، ٢ يسار (u على الطول) */
export interface Hole { t: number; end: number; side: number; u: number; v: number; r: number }
/** رمية: من أي دورية، وهل صابت، ووش صابت */ export interface Fire { t: number; car: number; hit: '' | 'body' | 'glass' | 'tyre'; hole: Hole | null; /** رشاش، وإلا مسدس */ auto: boolean }
export interface Gunner { on: boolean; siren: boolean; wear: number; stun: number; x: number; y: number; z: number; side: number; v: number; mode: string }
/** ثواني من بداية المطاردة إلى الإنذار، ومنه إلى أول طلقة */ export const WARN = 5.5, MERCY = 3.4;
/** أكثر عدد ثقوب تنرسم */ export const HOLES = 56;
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;

export class Shots {
  readonly holes: Hole[] = []; readonly fires: Fire[] = []; /** هواء الكفرات الناقص: قدام يسار، قدام يمين، ورا يسار، ورا يمين */ readonly flat = [0, 0, 0, 0]; /** المكينة ٠ … ١ */ engine = 0;
  /** ثواني رفض الوقوف */ defy = 0; warned = false; note: string | null = null;
  private auto = false; private left = 0; private wait = 0; private who = -1; private seed = 77; private bend = 0; private last = 0;
  /** خط الثقوب الجاري: آخر ثقب، وخطوته للي بعده؛ null = الدفعة طاشت */ private seam: { side: number; u: number; v: number; du: number; dv: number; n: number } | null = null; private wild = 0;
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
  /** انتهت المطاردة */ calm() { this.defy = 0; this.warned = false; this.left = 0; this.wait = 0; this.who = -1; this.note = null; }

  /** ١٢٠ مرة في الثانية وقت المطاردة. t = ساعة اللعبة */
  step(dt: number, t: number, B: Car, pv: number, cars: readonly Gunner[], level: number) {
    const go = Math.atan2(B.vel[0], B.vel[1]); let w = go - this.last; w -= Math.round(w / 6.2832) * 6.2832; this.last = go; this.bend += ((pv > 6 ? Math.abs(w) / dt : 0) - this.bend) * Math.min(1, dt * 3);
    // وقف؟ يوقف الرمي
    if (pv < 5) { this.defy = Math.max(0, this.defy - dt * 2.5); this.left = 0; this.wait = Math.max(this.wait, 1.5); return; } this.defy += dt; if (this.defy < WARN) return; if (!this.warned) { this.warned = true; this.wait = MERCY; this.note = 'وقّف وإلا بنرمي!'; return; }
    this.wait -= dt; if (this.wait > 0) return;
    if (this.left <= 0) { let best = 0; this.who = -1; cars.forEach((c, k) => { const a = this.aim(c, B); if (a > best) { best = a; this.who = k; } }); if (this.who < 0) { this.wait = .4; return; } this.auto = level >= 2 || this.defy > 22; this.left = this.auto ? 11 + Math.floor(this.rnd() * 8) : 3 + Math.floor(this.rnd() * 3); this.seam = null; this.wild = this.rnd() < best * 1.55 ? Math.floor(this.rnd() * 4) : 99; }
    const c = cars[this.who], a = c ? this.aim(c, B) : 0; if (a <= 0) { this.left = 0; this.wait = .5; return; }
    this.shoot(t, c, this.who, B, a, pv); this.left--; this.wait = this.left > 0 ? this.auto ? .080 + .010 * this.rnd() : .24 + .14 * this.rnd() : 1.9 - .3 * level + 1.3 * this.rnd();
  }
  /** فرصة الإصابة. صفر = ما يقدر يرمي من مكانه */
  private aim(c: Gunner, B: Car): number {
    if (!c.on || !c.siren || c.wear >= 1 || c.stun > 0 || c.mode !== 'hunt') return 0; const dx = B.pos[0] - c.x, dy = B.pos[1] - c.y, l = Math.hypot(dx, dy); if (l < 2.4 || l > 75 || Math.abs(B.pos[2] - c.z) > 3.5) return 0;
    const face = (dx * Math.sin(c.side) + dy * Math.cos(c.side)) / l, v = Math.hypot(B.vel[0], B.vel[1]) || 1, behind = (dx * B.vel[0] + dy * B.vel[1]) / l / v; // جنبك ويمشي معك: الراكب يرمي من الشباك على جنب السيارة
    if (l < 13 && Math.abs(face) < .75 && Math.cos(c.side - B.yaw) > .85) return clamp(.55 - this.bend * .7, .1, .55); if (l < 6 || face < .82 || behind < .55) return 0;
    return clamp(.62 - l / 125 - this.bend * .85, .07, .6);
  }
  private shoot(t: number, c: Gunner, k: number, B: Car, chance: number, pv: number) {
    const f: Fire = { t, car: k, hit: '', hole: null, auto: this.auto }; this.fires.push(f); if (this.fires.length > 600) this.fires.splice(0, 150); if (this.auto) { if (this.wild-- > 0 || this.rnd() > .72 + chance * .45 - this.bend * .8) return; } else if (this.rnd() > chance) return;
    // من أي جهة جت في إحداثيات السيارة
    const R = B.R, dx = c.x - B.pos[0], dy = c.y - B.pos[1], r = dx * R[0] + dy * R[1], y = dx * R[3] + dy * R[4], V = VEHICLE, side = y < 0 && Math.abs(r) < -y * 1.2 ? 0 : r > 0 ? 1 : 2, a = side ? V.tail + .30 : -(V.side - .15), b = side ? V.nose - .55 : V.side - .15, low = V.floor + .22, sill = V.shoulder - .04, roof = V.roof - .13; let q = this.seam, u: number, v: number;
    if (this.auto && q && q.side === side && q.n < 40) { u = q.u + q.du * (.8 + .4 * this.rnd()); v = q.v + q.dv + (this.rnd() - .5) * .022; if (u < a || u > b) { q.du = -q.du; q.dv = (v > (low + sill) / 2 ? -1 : 1) * .012; u = q.u + q.du * .5; v += q.dv * 6; } v = clamp(v, low, roof); q.u = u; q.v = v; q.n++; }   // الثقب اللي بعده جنبه على طول
    else { const h = this.rnd(); v = h < .80 ? low + (sill - low) * (.15 + .85 * h / .80) : sill + (roof - sill) * (h - .80) / .20; u = a + (b - a) * this.rnd(); if (this.auto) { const go = u - a < b - u ? 1 : -1; u = go > 0 ? a + (b - a) * .30 * this.rnd() : b - (b - a) * .30 * this.rnd(); this.seam = q = { side, u, v, du: go * (.082 + .035 * this.rnd()), dv: (this.rnd() - .45) * .018, n: 0 }; } }
    const h: Hole = { t, end: Infinity, side, u, v, r: (this.auto ? .0165 : .0145) + .004 * this.rnd() }, e = side === 0 ? u > 0 ? 1 : 0 : side === 1 ? 1 : 0, i = (side && u > 0 ? 0 : 2) + e;
    if (v < V.floor + .44 && (side ? Math.abs(Math.abs(u) - V.axle) < .40 : Math.abs(u) > V.half - .24) && this.flat[i] < 1 && this.rnd() < .4 && this.flat.filter(x => x > 0).length < 2) { this.flat[i] = 1; f.hit = 'tyre'; this.note = 'طق الكفر!'; return; }
    f.hit = v > V.shoulder + .06 ? 'glass' : 'body'; f.hole = h; this.holes.push(h); if (this.holes.length > 180) this.holes.shift(); if (f.hit === 'body') this.engine = Math.min(1, this.engine + (this.auto ? .022 : .06)); B.hit = Math.max(B.hit, .3); void pv;
  }
  /** الثقوب الموجودة في لحظة t: آخر HOLES */
  seen(t: number, out: Float32Array): number { let n = 0; for (let i = this.holes.length - 1; i >= 0 && n < HOLES; i--) { const h = this.holes[i]; if (h.t > t || h.end <= t) continue; out.set([h.u, h.v, h.r, h.side], n++ * 4); } return n; }
}
