/** سيارات الخط السريع: كل سيارة تمشي في مسارها وتهدي للي قدامها. تتجدد قدام اللاعب، واللي تنصدم توقف. */
import { LANES, MAP, OTHER, WORLD } from '../map.ts';
import { medianOpen, type World } from '../world/world.ts';
import { pack, unpack } from './police.ts';
import type { Car } from '../physics/car.ts';
import { centrePoint, type Track } from '../world/track.ts';

export interface Vehicle { s: number; d: number; v: number; want: number; lane: number; side: number; /** سرعة جانبية ودوران بعد الصدمة */ dv: number; spin: number; yaw: number; hit: number; model: number; tint: number; x: number; y: number; z: number; pitch: number; ours: boolean; braking: boolean; passed: boolean; /** انبعاج: قدام، ورا، يسار، يمين */ crush: number[]; /** قوة آخر صدمة، م/ث */ jolt: number; /** ٠ سيارة عادية، ١ دورية تمشي مع الطريق، ٢ دورية سرية */ cop: number }
const OURS_N = 15, OTHER_N = 10, AHEAD = 620, BEHIND = -190, SPEED = [23.5, 27, 30.5, 35];
/** سيارات الشرطة بين سيارات الخط: دوريتان وسرية معنا، ودورية وسرية في الاتجاه الثاني */ const COPS: Record<number, number> = { 3: 1, 9: 2, 12: 1, 16: 1, 21: 2 };
export class Traffic {
  /** دورية طلعت من السير تطارد: مكانها يدخل من بعيد */ leave(c: Vehicle) { if (c.ours) this.enter(c, c.s + 520); else this.other(c, c.s - 520); this.place(c); }
  readonly cars: Vehicle[] = []; /** كم سيارة تجاوزها اللاعب */ passed = 0; private P = centrePoint(); private seed = 1;
  private get world(): World | null { return WORLD ? this.track as unknown as World : null; } private get line(): Track { return (this.world?.highway ?? this.track) as unknown as Track; }
  constructor(private track: Track) { for (let i = 0; i < OURS_N + OTHER_N; i++) this.cars.push({ s: 0, d: 0, v: 0, want: 0, lane: 0, side: 0, dv: 0, spin: 0, yaw: 0, hit: 0, model: COPS[i] === 1 ? 1 : COPS[i] === 2 ? 0 : i % 5, tint: i === 9 ? 3 : i === 21 ? 2 : i * 7 % 6, x: 0, y: 0, z: 0, pitch: 0, ours: i < OURS_N, braking: false, passed: false, crush: [0, 0, 0, 0], jolt: 0, cop: COPS[i] ?? 0 }); this.reset(MAP.start); }
  /** العالم لفّ دورة: السيارات تنتقل معه */
  shift(turns: number) { if (this.world && !this.off) for (const c of this.cars) { c.s += turns * this.world.loop; this.place(c); } }
  private rnd() { this.seed = Math.imul(this.seed ^ this.seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((this.seed ^ this.seed >>> 13) >>> 0) / 4294967296; }
  /** بدون سيارات (أونلاين): كل جوال له سيره، فالشوارع فاضية للكل */ off = false; hide() { this.off = true; for (const c of this.cars) { c.x = 0; c.y = -1e6; c.v = c.dv = c.hit = 0; } }
  reset(s: number) { if (this.off) return; this.seed = 77; this.passed = 0; let k = 0; for (const c of this.cars) { if (c.ours) this.enter(c, s + 70 + (k++) * 43); else { c.s = s - 100 + (k++ - OURS_N) * 95; c.lane = k % 3; c.d = OTHER - LANES[c.lane]; c.want = c.v = 27 + 7 * this.rnd(); c.hit = c.jolt = 0; c.crush.fill(0); } this.place(c); } }
  private enter(c: Vehicle, s: number) { const near = (l: number) => this.cars.reduce((m, o) => o !== c && o.ours && o.lane === l ? Math.min(m, Math.abs(o.s - s)) : m, 1e9); let l = Math.floor(this.rnd() * 4); for (let k = 0; k < 4 && near(l) < 34; k++) l = (l + 1) % 4; c.lane = l; c.s = s; c.d = LANES[l]; c.want = SPEED[l] * (.92 + .16 * this.rnd()); if (c.model === 4) { c.lane = 0; c.d = LANES[0]; c.want = 22.5; } c.v = c.want; c.dv = c.spin = c.yaw = c.hit = c.jolt = 0; c.crush.fill(0); c.passed = false; }
  private place(c: Vehicle) { const p = this.line.sample(c.s, this.P), h = p.heading; c.x = p.x + Math.cos(h) * c.d; c.y = p.y - Math.sin(h) * c.d; c.z = p.z; c.pitch = p.slope * (c.ours ? 1 : -1); c.side = h + (c.ours ? 0 : Math.PI); }
  /** شريط السيارات للإعادة: عشر مرات في الثانية، نفس مدة شريط سيارتك */
  private log: { t: number; a: Float32Array }[] = []; private now: Float32Array | null = null;
  private state() { const a = new Float32Array(this.cars.length * 7); this.cars.forEach((c, k) => a.set([c.s, c.d, c.yaw, c.braking ? 1 : 0, pack(c.crush), c.v, c.dv], k * 7)); return a; }
  keep(t: number) { if (this.log.length && t < this.log[this.log.length - 1].t) this.log.length = 0; this.log.push({ t, a: this.state() }); if (this.log.length > 2800) this.log.splice(0, 100); }
  /** مكان السيارات عند لحظة من الشريط؛ null = رجوع للحظة الحالية */
  at(t: number | null) {
    const L = this.log; if (t === null) { if (this.now) this.put(this.now, this.now, 0); this.now = null; return; } this.now ??= this.state(); if (!L.length) return; let i = 0, j = L.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (L[m].t <= t) i = m; else j = m; } this.put(L[i].a, L[j].a, Math.min(Math.max((t - L[i].t) / Math.max(L[j].t - L[i].t, 1e-3), 0), 1));
  }
  private put(a: Float32Array, b: Float32Array, u: number) { this.cars.forEach((c, k) => { const o = k * 7, far = Math.abs(b[o] - a[o]) > 30, m = (n: number) => far ? a[o + n] : a[o + n] + (b[o + n] - a[o + n]) * u; c.s = m(0); c.d = m(1); c.yaw = m(2); c.braking = a[o + 3] > .5; unpack(a[o + 4], c.crush); c.v = m(5); c.dv = m(6); this.place(c); }); }
  /** نقطة تفتيش على الخط: السيارات تهدي وتمر من الفتحة */ block: { s: number; ours: boolean; d: number } | null = null; /** اتجاه اللاعب على الخط: ١ معنا، −١ الاتجاه الثاني */ private face = 1; /** اللاعب داخل من اليوتيرن: القادمين يفتحون له */ private crossing = false;
  private other(c: Vehicle, s: number) { const near = (l: number) => this.cars.reduce((m, o) => o !== c && !o.ours && o.lane === l ? Math.min(m, Math.abs(o.s - s)) : m, 1e9); let l = Math.floor(this.rnd() * 4); for (let k = 0; k < 4 && near(l) < 34; k++) l = (l + 1) % 4; c.lane = l; c.s = s; c.d = OTHER - LANES[l]; c.want = c.v = SPEED[l] * (.92 + .16 * this.rnd()); c.hit = c.jolt = c.dv = c.spin = c.yaw = 0; c.crush.fill(0); }
  /** سيارة من الاتجاه الثاني: تمشي عكسنا، تهدي للي قدامها، واللي تنصدم توقف */
  private back(c: Vehicle, dt: number, me: number, md: number, mv: number) {
    if (c.hit > 0) { c.hit += dt; c.v *= Math.exp(-dt * 1.1); c.dv *= Math.exp(-dt * 1.6); c.spin *= Math.exp(-dt * 1.15); this.pile(c); c.d = Math.max(OTHER - 9.4, Math.min(OTHER + 12.4, c.d - c.dv * dt)); c.yaw += c.spin * dt; c.s -= c.v * dt; c.braking = true; }
    else { let gap = 1e9, lead = c.want, long = 5.6; for (const o of this.cars) if (o !== c && !o.ours && Math.abs(o.d - c.d) < 2.2 && o.s < c.s && c.s - o.s < gap) { gap = c.s - o.s; lead = o.v; long = o.model === 4 ? 12.2 : 5.6; } if (Math.abs(md - c.d) < (this.crossing ? 14 : Math.abs(mv) < 10 ? 6 : 2.4) && me < c.s && c.s - me < gap) { gap = c.s - me; lead = Math.max(0, -mv); long = 5.6; } this.follow(c, dt, gap, lead, long, c.s - (this.block?.s ?? 0), this.block && !this.block.ours ? this.block : null); c.s -= c.v * dt; }
    if (this.face > 0) { if (c.s < me - 140) this.other(c, me + AHEAD + 120 * this.rnd()); else if (c.s > me + AHEAD + 200) c.s = me - 100; } else if (c.s > me - BEHIND) this.other(c, me - AHEAD + 160 * this.rnd()); else if (c.s < me - AHEAD - 60) this.other(c, me - BEHIND - 30);
  }
  /** سيارة طايشة بعد حادث تصدم اللي حولها، فيصير تصادم متسلسل */
  private pile(c: Vehicle) {
    const w = c.ours ? 1 : -1; if (Math.abs(c.v) + Math.abs(c.dv) < 3) return; for (const o of this.cars) { if (o === c || o.ours !== c.ours) continue; const ds = (o.s - c.s) * w, dd = (o.d - c.d) * w, l = Math.hypot(ds, dd), m = o.model === 4 && ds > -2 ? 7 : 3.7; if (Math.abs(ds) > m || Math.abs(dd) > 2.1) continue; const into = ((c.v - o.v) * ds + (c.dv - o.dv) * dd) / (l || 1); if (into < 1.5) continue; const k = into * (o.model === 4 ? .15 : .55), a = ds / (l || 1), b = dd / (l || 1);
      c.v = Math.max(0, c.v - k * a); c.dv -= k * b; o.v = Math.max(0, o.v + k * a); o.dv += k * b; if (into > 3.5) { o.hit = Math.max(o.hit, .01); o.spin += (dd > 0 ? 1 : -1) * Math.min(k * .22, 2.2) * (o.model === 4 ? .1 : 1); const e = Math.abs(a) > .75 ? a > 0 ? 1 : 0 : b > 0 ? 2 : 3, g = Math.abs(a) > .75 ? a > 0 ? 0 : 1 : b > 0 ? 3 : 2; o.crush[e] = Math.min(1, o.crush[e] + into / 15); c.crush[g] = Math.min(1, c.crush[g] + into / 15); } } }
  private follow(c: Vehicle, dt: number, gap: number, lead: number, long: number, to: number, b: { d: number } | null) {
    let want = c.want; if (b && to > -20 && to < 230) { want = Math.min(want, 7 + Math.max(0, to - 40) * .11); if (to < 150) { const e = b.d - c.d; c.d += Math.sign(e) * Math.min(Math.abs(e), dt * (.6 + .12 * c.v)); } } else if (Math.abs(c.dv) < .1) { const e = (c.ours ? LANES[c.lane] : OTHER - LANES[c.lane]) - c.d; if (Math.abs(e) > .02 && !(b && to > -60 && to < 0)) c.d += Math.sign(e) * Math.min(Math.abs(e), dt * 1.2); }
    const g = Math.max(gap - long, .5), star = 3 + 1.1 * c.v + c.v * (c.v - lead) / (2 * Math.sqrt(1.6 * 3)), a = 1.6 * (1 - (c.v / want) ** 4 - (Math.max(star, 0) / g) ** 2); c.braking = a < -1.2; c.v = Math.max(0, c.v + Math.max(a, -8.5) * dt);
  }
  step(dt: number, B: Car | null) {
    const at = this.world && B ? this.world.highway.project(B.pos[0], B.pos[1]) : B, high = this.world && B ? B.pos[2] > (at as { z: number }).z + 3 : false, me = at ? at.s : MAP.start, md = at && !high ? at.d : 99, go = this.world && B && at ? B.vel[0] * Math.sin((at as { h: number }).h) + B.vel[1] * Math.cos((at as { h: number }).h) : B ? B.speed : 0, mv = Math.max(go, 0); if (this.world) { if (this.face > 0 ? go < -6 && Math.abs(md - OTHER) < 14 : go > 6) this.face = -this.face; }
    this.crossing = !!this.world && !!B && !high && medianOpen(B.pos[1]) && md < -8 && md > -36;
    for (const c of this.cars) {
      if (!c.ours) { this.back(c, dt, me, md, go); this.place(c); continue; }
      if (c.hit > 0) { c.hit += dt; const k = Math.exp(-dt * 1.1); c.v *= k; c.dv *= Math.exp(-dt * 1.6); c.spin *= Math.exp(-dt * 1.15); this.pile(c); c.d += c.dv * dt; c.yaw += c.spin * dt; c.s += c.v * dt; c.d = Math.max(-12.4, Math.min(9.4, c.d)); c.braking = true; }
      else {
        let gap = 1e9, lead = c.want, long = 5.6; for (const o of this.cars) if (o !== c && o.ours && Math.abs(o.d - c.d) < 2.2 && o.s > c.s && o.s - c.s < gap) { gap = o.s - c.s; lead = o.v; long = o.model === 4 ? 12.2 : 5.6; } if (Math.abs(md - c.d) < (mv < 8 ? 5 : 1.9) && me > c.s && me - c.s < gap) { gap = me - c.s; lead = mv; long = 5.6; }
        this.follow(c, dt, gap, lead, long, (this.block?.s ?? 0) - c.s, this.block?.ours ? this.block : null); c.s += c.v * dt;
      }
      if (!c.passed && c.s < me - 3 && B && Math.abs(md) < 11) { c.passed = true; this.passed++; } else if (c.passed && c.s > me + 6) { c.passed = false; this.passed = Math.max(0, this.passed - 1); }
      if (this.face < 0) { if (c.s > me + 140) this.enter(c, me - AHEAD - 120 * this.rnd()); else if (c.s < me - AHEAD - 200) this.enter(c, me + 100); } else if (c.s < me + BEHIND) this.enter(c, me + AHEAD - 160 * this.rnd()); else if (c.s > me + AHEAD + 60) this.enter(c, me + BEHIND + 30); this.place(c);
    }
  }
}
