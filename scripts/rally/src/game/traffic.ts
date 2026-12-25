/** سيارات الخط السريع: كل سيارة تمشي في مسارها وتهدي للي قدامها. تتجدد قدام اللاعب، واللي تنصدم توقف. */
import { LANES, MAP, OTHER, WORLD } from '../map.ts';
import type { World } from '../world/world.ts';
import { pack, unpack } from './police.ts';
import type { Car } from '../physics/car.ts';
import { centrePoint, type Track } from '../world/track.ts';

export interface Vehicle { s: number; d: number; v: number; want: number; lane: number; side: number; /** سرعة جانبية ودوران بعد الصدمة */ dv: number; spin: number; yaw: number; hit: number; model: number; tint: number; x: number; y: number; z: number; pitch: number; ours: boolean; braking: boolean; passed: boolean; /** انبعاج: قدام، ورا، يسار، يمين */ crush: number[]; /** قوة آخر صدمة، م/ث */ jolt: number }
const OURS_N = 15, OTHER_N = 10, AHEAD = 620, BEHIND = -190, SPEED = [23.5, 27, 30.5, 35];
export class Traffic {
  readonly cars: Vehicle[] = []; /** كم سيارة تجاوزها اللاعب */ passed = 0; private P = centrePoint(); private seed = 1;
  private get world(): World | null { return WORLD ? this.track as unknown as World : null; } private get line(): Track { return (this.world?.highway ?? this.track) as unknown as Track; }
  constructor(private track: Track) { for (let i = 0; i < OURS_N + OTHER_N; i++) this.cars.push({ s: 0, d: 0, v: 0, want: 0, lane: 0, side: 0, dv: 0, spin: 0, yaw: 0, hit: 0, model: i % 5, tint: i * 7 % 6, x: 0, y: 0, z: 0, pitch: 0, ours: i < OURS_N, braking: false, passed: false, crush: [0, 0, 0, 0], jolt: 0 }); this.reset(MAP.start); }
  /** العالم لفّ دورة: السيارات تنتقل معه */
  shift(turns: number) { if (this.world) for (const c of this.cars) { c.s += turns * this.world.loop; this.place(c); } }
  private rnd() { this.seed = Math.imul(this.seed ^ this.seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((this.seed ^ this.seed >>> 13) >>> 0) / 4294967296; }
  reset(s: number) { this.seed = 77; this.passed = 0; let k = 0; for (const c of this.cars) { if (c.ours) this.enter(c, s + 70 + (k++) * 43); else { c.s = s - 100 + (k++ - OURS_N) * 95; c.lane = k % 3; c.d = OTHER - LANES[c.lane]; c.want = c.v = 27 + 7 * this.rnd(); c.hit = c.jolt = 0; c.crush.fill(0); } this.place(c); } }
  private enter(c: Vehicle, s: number) { const near = (l: number) => this.cars.reduce((m, o) => o !== c && o.ours && o.lane === l ? Math.min(m, Math.abs(o.s - s)) : m, 1e9); let l = Math.floor(this.rnd() * 4); for (let k = 0; k < 4 && near(l) < 34; k++) l = (l + 1) % 4; c.lane = l; c.s = s; c.d = LANES[l]; c.want = SPEED[l] * (.92 + .16 * this.rnd()); if (c.model === 4) { c.lane = 0; c.d = LANES[0]; c.want = 22.5; } c.v = c.want; c.dv = c.spin = c.yaw = c.hit = c.jolt = 0; c.crush.fill(0); c.passed = false; }
  private place(c: Vehicle) { const p = this.line.sample(c.s, this.P), h = p.heading; c.x = p.x + Math.cos(h) * c.d; c.y = p.y - Math.sin(h) * c.d; c.z = p.z; c.pitch = p.slope * (c.ours ? 1 : -1); c.side = h + (c.ours ? 0 : Math.PI); }
  /** شريط السيارات للإعادة: عشر مرات في الثانية، نفس مدة شريط سيارتك */
  private log: { t: number; a: Float32Array }[] = []; private now: Float32Array | null = null;
  private state() { const a = new Float32Array(this.cars.length * 5); this.cars.forEach((c, k) => a.set([c.s, c.d, c.yaw, c.braking ? 1 : 0, pack(c.crush)], k * 5)); return a; }
  keep(t: number) { if (this.log.length && t < this.log[this.log.length - 1].t) this.log.length = 0; this.log.push({ t, a: this.state() }); if (this.log.length > 2500) this.log.splice(0, 100); }
  /** مكان السيارات عند لحظة من الشريط؛ null = رجوع للحظة الحالية */
  at(t: number | null) {
    const L = this.log; if (t === null) { if (this.now) this.put(this.now, this.now, 0); this.now = null; return; } this.now ??= this.state(); if (!L.length) return; let i = 0, j = L.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (L[m].t <= t) i = m; else j = m; } this.put(L[i].a, L[j].a, Math.min(Math.max((t - L[i].t) / Math.max(L[j].t - L[i].t, 1e-3), 0), 1));
  }
  private put(a: Float32Array, b: Float32Array, u: number) { this.cars.forEach((c, k) => { const o = k * 5, far = Math.abs(b[o] - a[o]) > 30, m = (n: number) => far ? a[o + n] : a[o + n] + (b[o + n] - a[o + n]) * u; c.s = m(0); c.d = m(1); c.yaw = m(2); c.braking = a[o + 3] > .5; unpack(a[o + 4], c.crush); this.place(c); }); }
  step(dt: number, B: Car | null) {
    const at = this.world && B ? this.world.highway.project(B.pos[0], B.pos[1]) : B, high = this.world && B ? B.pos[2] > (at as { z: number }).z + 3 : false, me = at ? at.s : MAP.start, md = at && !high ? at.d : 99, mv = B ? Math.max(B.speed, 0) : 0;
    for (const c of this.cars) {
      if (!c.ours) { c.s -= c.v * dt; if (c.s < me - 140) c.s = me + AHEAD + 120 * this.rnd(); if (c.s > me + AHEAD + 200) c.s = me - 100; this.place(c); continue; }
      if (c.hit > 0) { c.hit += dt; const k = Math.exp(-dt * 1.1); c.v *= k; c.dv *= Math.exp(-dt * 1.6); c.spin *= Math.exp(-dt * 1.8); c.d += c.dv * dt; c.yaw += c.spin * dt; c.s += c.v * dt; c.d = Math.max(-12.4, Math.min(24, c.d)); c.braking = true; }
      else {
        let gap = 1e9, lead = c.want, long = 5.6; for (const o of this.cars) if (o !== c && o.ours && Math.abs(o.d - c.d) < 2.2 && o.s > c.s && o.s - c.s < gap) { gap = o.s - c.s; lead = o.v; long = o.model === 4 ? 12.2 : 5.6; } if (Math.abs(md - c.d) < 1.9 && me > c.s && me - c.s < gap) { gap = me - c.s; lead = mv; long = 5.6; }
        const g = Math.max(gap - long, .5), star = 3 + 1.1 * c.v + c.v * (c.v - lead) / (2 * Math.sqrt(1.6 * 3)), a = 1.6 * (1 - (c.v / c.want) ** 4 - (Math.max(star, 0) / g) ** 2); c.braking = a < -1.2; c.v = Math.max(0, c.v + Math.max(a, -8.5) * dt); c.s += c.v * dt;
      }
      if (!c.passed && c.s < me - 3 && B && Math.abs(md) < 11) { c.passed = true; this.passed++; } else if (c.passed && c.s > me + 6) { c.passed = false; this.passed = Math.max(0, this.passed - 1); }
      if (c.s < me + BEHIND) this.enter(c, me + AHEAD - 160 * this.rnd()); else if (c.s > me + AHEAD + 60) this.enter(c, me + BEHIND + 30); this.place(c);
    }
  }
}
