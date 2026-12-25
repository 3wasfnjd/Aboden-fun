/** الدوريات: وحدة واقفة على كتف الخط تراقب، ولو شافتك تسرع أو تفحط أو تصدم تلحقك. كل ما طالت المطاردة زادت الدوريات (حتى ثلاث).
 *  تلحق أثرك على الطريق، ولو قربت تحاصرك. تهرب إذا بعدت عنها ثواني، وتنمسك إذا وقفت وهي عندك. */
import { WALL } from '../map.ts';
import type { World } from '../world/world.ts';
import type { Car } from '../physics/car.ts';
import { law, type Pace, type Wheel } from '../physics/law.ts';
import type { Traffic, Vehicle } from './traffic.ts';

export interface Patrol extends Vehicle { on: boolean; siren: boolean; wear: number; at: number; stuck: number; stun: number; up: number; left: number; /** ثواني الهجمة: + يهاجم، − يستعد */ rage: number }
export interface Chase { level: number; near: number; hide: number; hold: number }
const PERIOD = 8192, TAU = Math.PI * 2, MOST = 3, /** من سرعة سيارتك القصوى */ TOP = [.95, .99, 1.02], KEY = 'aboden.rally.police';
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, sst = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, turn = (a: number) => a - Math.round(a / TAU) * TAU;
/** من الإعدادات: دوريات في القيادة الحرة أو بدون. التحدي حقها يشتغل دائمًا */
export let patrols = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
export function setPatrols(on: boolean) { patrols = on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* نافذة خاصة */ } }

export class Police {
  readonly cars: Patrol[] = []; /** ٠ = لا مطاردة */ level = 0; /** ثواني المطاردة */ time = 0; hide = 0; hold = 0; near = 1e9; wrecks = 0;
  /** رسالة لمرة واحدة */ note: { text: string; good: boolean } | null = null; /** تنادى لما تمسكك أو تهرب منها */ caught = 0; escaped = 0;
  private ax = 0; private ay = 0; private still = 0; private helped = false; private trail: { x: number; y: number }[] = []; private seen = 0; private calm = 6; private heat = 0; private wait = 0; private forced = false; private tick = 0; private crash = 9;
  constructor(private W: World, private T: Traffic) { for (let i = 0; i < MOST; i++) this.cars.push({ s: 0, d: 0, v: 0, want: 0, lane: 0, side: 0, dv: 0, spin: 0, yaw: 0, hit: 0, model: 1, tint: 0, x: 0, y: -1e6, z: 0, pitch: 0, ours: true, braking: false, passed: false, crush: [0, 0, 0, 0], jolt: 0, on: false, siren: false, wear: 0, at: 0, stuck: 0, stun: 0, up: 0, left: 0, rage: 0 }); }

  /** السيارة انتقلت لمكان ثاني: لا دوريات حولها */
  reset() { for (const c of this.cars) this.away(c); this.level = this.time = this.hide = this.hold = this.seen = this.heat = this.wait = this.wrecks = 0; this.calm = 6; this.near = 1e9; this.trail.length = 0; this.forced = false; this.crash = 9; }
  shift(turns: number) { const d = turns * PERIOD; for (const c of this.cars) if (c.on) c.y += d; for (const p of this.trail) p.y += d; }
  /** يبدأ مطاردة على طول (التحدي) */
  begin(level = 1) { this.forced = true; this.level = level; this.time = this.hide = this.hold = this.wrecks = 0; this.wait = .2; this.still = 0; this.helped = true; }
  stop() { if (this.level) for (const c of this.cars) c.siren = false; this.level = 0; this.forced = false; this.hide = this.hold = 0; this.calm = 45; this.heat = 0; this.near = 1e9; }
  get chase(): Chase | null { return this.level ? { level: this.level, near: Math.min(this.near, 999), hide: this.hide, hold: this.hold } : null; }

  private away(c: Patrol) { c.on = c.siren = false; c.y = -1e6; c.v = c.dv = c.spin = 0; }
  private put(c: Patrol, x: number, y: number, h: number, v: number, siren: boolean) { c.on = true; c.siren = siren; c.x = x; c.y = y; c.side = h; c.v = v; c.dv = c.spin = c.yaw = c.hit = c.stun = c.stuck = c.wear = c.jolt = c.up = c.left = c.rage = 0; c.want = 0; c.crush.fill(0); c.at = 0; const W = this.W, q = W.zq; W.zq = 1e9; c.z = W.ground(x, y); W.zq = q; }

  /** ١٢٠ مرة في الثانية. slide = يفحط الآن على الأسفلت */
  step(dt: number, B: Car, slide: boolean) {
    const W = this.W, zq = W.zq, x = B.pos[0], y = B.pos[1], pv = Math.hypot(B.vel[0], B.vel[1]), L = this.trail, e = L[L.length - 1]; this.tick++; if (!e || Math.hypot(e.x - x, e.y - y) > 4) { L.push({ x, y }); if (L.length > 260) { L.shift(); for (const c of this.cars) c.at = Math.max(0, c.at - 1); } }
    this.crash += dt; if (B.hit > 1.5) this.crash = 0; this.calm -= dt; if (this.level) this.hunt(dt, B, pv); else if (patrols) this.watch(dt, B, pv, slide);
    this.near = 1e9; for (const c of this.cars) if (c.on) { this.drive(c, dt, B, pv); const l = Math.hypot(c.x - x, c.y - y); if (c.siren && c.wear < 1) this.near = Math.min(this.near, l); if (!c.siren && l > 420) this.away(c); }
    for (let i = 0; i < MOST; i++) for (let j = i + 1; j < MOST; j++) { const a = this.cars[i], b = this.cars[j]; if (!a.on || !b.on) continue; const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, m = 4.6 - l; if (m > 0) { const k = m * .12; a.x -= dx / l * k; a.y -= dy / l * k; b.x += dx / l * k; b.y += dy / l * k; } }
    W.zq = zq;
  }

  /** قبل المطاردة */
  private watch(dt: number, B: Car, pv: number, slide: boolean) {
    const W = this.W, x = B.pos[0], y = B.pos[1], c = this.cars[0]; if (this.tick % 30 === 0 && !c.on && this.calm < 0) { const q = W.highway.project(x, y); if (Math.abs(q.d) < 13 && Math.abs(q.z - B.pos[2]) < 4 && pv > 12) { const p = W.highway.point(q.s + 420, 9.3); if (!W.near(p.x, p.y).way) this.put(c, p.x, p.y, p.h - .10, 0, false); } }
    // في الساحة ما أحد يجيك إلا بعد تفحيط طويل
    if (W.inYard(x, y, 3)) { if (slide) this.heat += dt; if (this.heat > 40 && this.calm < 0) { this.start('وصلت الدورية!', 1); return; } }
    const l = c.on ? Math.hypot(c.x - x, c.y - y) : 1e9, bad = l < 75 && (pv > 36 || slide || this.crash < 2.5); this.seen = bad ? this.seen + dt : Math.max(0, this.seen - dt); if (this.seen > .35 && this.calm < 0) this.start('الدورية وراك!', 1);
  }
  private start(text: string, level: number) { this.level = level; this.time = this.hide = this.hold = this.seen = this.heat = this.wrecks = this.still = 0; this.helped = false; this.wait = .1; this.note = { text, good: false }; const c = this.cars[0]; if (c.on) { c.siren = true; c.at = Math.max(0, this.trail.length - 2); } }

  private hunt(dt: number, B: Car, pv: number) {
    this.time += dt; const x = B.pos[0], y = B.pos[1], want = Math.min(MOST, Math.max(this.level, this.time > 40 || this.wrecks > 1 ? 3 : this.time > 14 || this.wrecks ? 2 : 1)); if (want > this.level) { this.level = want; this.note ??= { text: 'زادت الدوريات', good: false }; }
    // اللي كانت واقفة تبدأ من الصفر: تلحقها ثانية قريبة
    if (!this.helped && this.time > 4 && this.near > 110) { this.helped = true; const c = this.cars.find(q => q.on && q.siren && q.wear < 1); if (c) this.join(c, B, pv); }
    let n = 0; for (const c of this.cars) if (c.on && c.siren && c.wear < 1) n++; this.wait -= dt; if (n < this.level && this.wait < 0) { const c = this.cars.find(q => !q.on) ?? this.cars.find(q => q.wear >= 1 && Math.hypot(q.x - x, q.y - y) > 90) ?? this.cars.find(q => q.on && !q.siren); if (c && this.join(c, B, pv)) this.wait = 6; else this.wait = 1; }
    if (this.time > 3 && (this.near > 185 || n === 0 && this.time > 6)) { this.hide += dt / 8; if (this.hide >= 1) { this.stop(); this.escaped++; this.note = { text: 'هربت منهم!', good: true }; } } else this.hide = Math.max(0, this.hide - dt * .5);
    // كسرت خمس دوريات؟ يوقفون عنك
    if (this.level && this.wrecks >= 5) { this.stop(); this.escaped++; this.note = { text: 'ما بقى دوريات!', good: true }; return; }
    // واقف، أو يلف بنفس المكان
    if (Math.hypot(x - this.ax, y - this.ay) > 9) { this.ax = x; this.ay = y; this.still = 0; } else this.still += dt; if ((pv < 2.2 || this.still > 5) && this.near < 9.5) { this.hold += dt / (pv < 2.2 ? 2.4 : 6); if (this.hold >= 1) { this.stop(); this.caught++; } } else this.hold = Math.max(0, this.hold - dt * .8);
  }
  /** دورية تدخل من ورا، على أثرك إذا فيه أثر، وإلا من أقرب طريق */
  private join(c: Patrol, B: Car, pv: number): boolean {
    const W = this.W, L = this.trail, x = B.pos[0], y = B.pos[1]; let i = L.length - 1; while (i > 0 && Math.hypot(L[i].x - x, L[i].y - y) < 72) i--; if (i > 0 && Math.hypot(L[i].x - x, L[i].y - y) >= 72) { const a = L[i], b = L[i + 1]; this.put(c, a.x, a.y, Math.atan2(b.x - a.x, b.y - a.y), clamp(pv + 9, 18, 58), true); c.at = i + 1; return true; }
    const q = W.highway.project(x, y); if (Math.abs(q.d) < 130 && Math.abs(q.z - B.pos[2]) < 5) { const p = W.highway.point(q.s - 130, 7.2); this.put(c, p.x, p.y, p.h, clamp(pv + 9, 20, 58), true); c.at = L.length; return true; }
    const k = c === this.cars[1] ? 2.4 : 3.6, s = W.rescue(x - Math.sin(B.yaw + k - 3) * 95, y - Math.cos(B.yaw + k - 3) * 95), d = Math.hypot(s.x - x, s.y - y); if (d < 45 || d > 700) return false; this.put(c, s.x, s.y, Math.atan2(x - s.x, y - s.y), 14, true); c.at = L.length; return true;
  }

  private drive(c: Patrol, dt: number, B: Car, pv: number) {
    const W = this.W, x = B.pos[0], y = B.pos[1], L = this.trail, dx = x - c.x, dy = y - c.y, dist = Math.hypot(dx, dy) || 1; W.zq = c.z + 1.2;
    if (c.jolt > 0) { c.stun = Math.max(c.stun, Math.min(.8, c.jolt * .06)); c.wear += Math.max(0, c.jolt - 3) / 42; if (c.siren && c.wear >= 1 && !c.left) { c.left = 1; this.wrecks++; this.note = { text: 'تعطلت دورية', good: true }; } c.jolt = 0; } c.hit = 0; c.stun = Math.max(0, c.stun - dt);
    const h = c.side, sn = Math.sin(h), cs = Math.cos(h), v = Math.hypot(c.v, c.dv), I = this.pad, P = this.pace; I.turn = I.gas = I.stop = I.hand = 0; P.soft = W.surface(c.y, c.x).soft; P.top = B.top * TOP[Math.max(this.level, 1) - 1]; P.kick = 1; P.fit = 1 - .4 * sst(.5, 1, c.wear);
    if (c.siren && c.wear < 1) {
      while (c.at < L.length && Math.hypot(L[c.at].x - c.x, L[c.at].y - c.y) < 6 + v * .38) c.at++; const w = W.foot(c.x, c.y), p = { d: w.d, z: w.z }, m = W.foot(x, y), split = Math.abs(p.d - WALL) < 26 && (p.d - WALL) * (m.d - WALL) < 0 && Math.abs(m.d - WALL) < 26, direct = c.at >= L.length || !split && dist < 60 && Math.abs(B.pos[2] - c.z) < 3.5, k = this.cars.indexOf(c), s = Math.sin(B.yaw), q = Math.cos(B.yaw), ahead = -(dx * s + dy * q), beside = -(dx * q - dy * s);
      // هجمة ثم يرجع يستعد: الأول يضرب المؤخرة ويلفك، الثاني يزاحمك من الجنب، والثالث يتعداك ويسكر عليك
      c.rage -= dt; if (c.rage < -1.1 + .3 * this.level && dist < 30) c.rage = 2.4 + .5 * this.level; const mad = c.rage > 0, role = this.level === 1 ? 0 : k; let tx: number, ty: number, quick: number;
      if (direct) {
        const lead = clamp(dist / Math.max(v, 14), 0, 1.0), e = beside > 0 ? 1 : -1; let side = 0, far = 0; quick = dist > 45 ? P.top : pv + clamp((dist - 7) * .6, -3, 16) + (mad ? 8 : 0);
        if (dist < 32) { if (role === 0) { side = e * (mad ? .9 : 1.6); far = mad ? -1.2 : -7; } else if (role === 1) { side = e * (mad ? .6 : 3.1); far = .6; if (Math.abs(ahead) < 4) quick = pv + (mad ? 2 : 0) - ahead; } else { side = ahead > 4 ? 0 : e * 3.4; far = 11; quick = ahead > 6 && Math.abs(beside) < 3 ? Math.max(0, pv - (mad ? 9 : 4)) : pv + 13; } }
        // واقف؟ يسكرون عليه من كل جهة
        if (pv < 5) { const a = k * 2.1 + .5; side = Math.sin(a) * 3.6; far = Math.cos(a) * 5.2; quick = clamp((Math.hypot(x + q * side + s * far - c.x, y - s * side + q * far - c.y) - 1.5) * 1.3, 0, 18); }
        tx = x + B.vel[0] * lead + q * side + s * far; ty = y + B.vel[1] * lead - s * side + q * far;
      } else { const a = L[c.at]; tx = a.x; ty = a.y; quick = P.top; }
      if (dist > 45) P.kick = 1.3; const go = Math.atan2(tx - c.x, ty - c.y), slip = v > 4 ? Math.atan2(c.dv, c.v) : 0; let err = turn(go - h) * .55 + turn(go - h - slip) * .45; if (dist < 7.5 && pv < 3) { err = 0; quick = 0; }
      // يتفادى سيارات الخط
      for (const o of this.T.cars) { const ox = o.x - c.x, oy = o.y - c.y, f = ox * sn + oy * cs, r = ox * cs - oy * sn; if (f > 0 && f < 9 + Math.max(0, v - o.v) * 1.5 && Math.abs(r) < 2.6 && Math.abs(o.z - c.z) < 3) { err -= Math.sign(r || 1) * (.16 + .10 * (1 - Math.abs(r) / 2.6)); break; } }
      const a = Math.abs(err), goal = quick * (1 - .5 * sst(.5, 1.6, a)); if (c.stun <= 0) { I.turn = clamp(err * 2.4 - c.want * .22, -1, 1); I.gas = goal > v - .5 ? 1 : 0; I.stop = goal < v - 2.5 ? clamp((v - goal) / 9, .15, 1) : 0; if (a > .75 && v > 13 && dist > 9) { I.hand = 1; I.gas = 1; I.stop = 0; } }   // لفة قوية: يفحط مثلك
      c.stuck = v < 2.5 && dist > 16 ? c.stuck + dt : 0; if (c.stuck > 2.2 || dist > 620) { this.away(c); return; }
    } else I.stop = v > .3 ? .18 : 0;
    // نفس قانون الشاص
    const g1 = W.ground(c.x + sn * 1.5, c.y + cs * 1.5), g0 = W.ground(c.x - sn * 1.5, c.y - cs * 1.5), low = c.z > W.ground(c.x, c.y) + .25, A = this.out, ny = low ? 0 : -9.8 * (g1 - g0) / Math.hypot(3, g1 - g0); if (!low) { law(I, P, c.v, c.dv, 0, ny, A); c.v += (A.y + ny) * dt; c.dv += A.x * dt; c.want += (A.w - c.want) * Math.min(1, 8 * dt); } c.braking = I.stop > .1; c.spin *= Math.exp(-dt * 3); c.yaw = 0;
    { const t = (c.want + c.spin) * dt, a = Math.cos(t), b = Math.sin(t), f = c.v * a + c.dv * b; c.dv = c.dv * a - c.v * b; c.v = f; c.side = turn(h + t); } const s = Math.sin(c.side), q = Math.cos(c.side); c.x += (s * c.v + q * c.dv) * dt; c.y += (q * c.v - s * c.dv) * dt;
    if (this.tick % 4 === this.cars.indexOf(c)) this.touch(c); const g = W.ground(c.x, c.y); if (c.z > g + .03) { c.up -= 9.8 * dt; c.z = Math.max(g, c.z + c.up * dt); if (c.z === g) c.up = 0; } else { c.up = clamp((g - c.z) / dt, 0, v * .22); c.z = g; } const a = W.ground(c.x + s * 1.5, c.y + q * 1.5), b = W.ground(c.x - s * 1.5, c.y - q * 1.5); c.pitch += (Math.atan2(a - b, 3) + (I.gas ? .012 : 0) - I.stop * .05 - c.pitch) * (1 - Math.exp(-dt * 12));
  }
  private pad: Wheel = { turn: 0, gas: 0, stop: 0, hand: 0, back: false }; private pace: Pace = { top: 60, kick: 1, fit: 1, pull: 0, soft: 0 }; private out = { x: 0, y: 0, w: 0 };
  private near_: { x: number; y: number; r: number; kind: string }[] = [];
  /** أعمدة وحاجز وسيارات */
  private touch(c: Patrol) {
    const W = this.W, w = W.foot(c.x, c.y), off = w.d - WALL, e = off > 0 ? 1 : -1; if (Math.abs(off) < 1.35 && Math.abs(w.z - c.z) < 2) { const m = 1.35 - off * e; c.x += Math.cos(w.h) * m * e; c.y -= Math.sin(w.h) * m * e; c.v *= .992; c.dv *= .6; c.crush[off > 0 ? 2 : 3] = Math.min(.5, c.crush[off > 0 ? 2 : 3] + .02); }
    for (const o of W.solidsNear(c.x, c.y, 3, this.near_ as never) as typeof this.near_) { if (o.kind !== 'fixed') continue; const dx = c.x - o.x, dy = c.y - o.y, l = Math.hypot(dx, dy) || 1, m = 1.25 + o.r - l; if (m <= 0) continue; c.x += dx / l * m; c.y += dy / l * m; if (c.v > 6) { c.jolt += c.v * .6; c.crush[0] = Math.min(1, c.crush[0] + c.v / 26); c.v *= .25; c.spin += (Math.random() - .5) * 2; } }
    for (const o of this.T.cars) { const dx = o.x - c.x, dy = o.y - c.y, l = Math.hypot(dx, dy); if (l > 3.6 || Math.abs(o.z - c.z) > 3) continue; const s = Math.sin(o.side), q = Math.cos(o.side), vx = Math.sin(c.side) * c.v, vy = Math.cos(c.side) * c.v, rel = ((vx - s * o.v) * dx + (vy - q * o.v) * dy) / (l || 1); if (rel > 1) { const k = rel * (o.model === 4 ? .15 : .55); if (o.ours) { o.v = Math.max(0, o.v + k * (dx * s + dy * q) / l); o.dv += k * (dx * q - dy * s) / l; if (rel > 5) { o.hit = Math.max(o.hit, .01); o.spin += Math.sign(dx * q - dy * s) * k * .1; o.crush[1] = Math.min(1, o.crush[1] + rel / 22); } } c.v = Math.max(0, c.v - rel * .5); c.jolt += rel * .5; c.crush[0] = Math.min(1, c.crush[0] + rel / 26); } const m = 3.6 - l; c.x -= dx / (l || 1) * m * .2; c.y -= dy / (l || 1) * m * .2; }
  }

  // ---------------------------------------------------------------- الإعادة
  private log: { t: number; a: Float32Array }[] = []; private now: Float32Array | null = null;
  private state() { const a = new Float32Array(MOST * 8); this.cars.forEach((c, k) => a.set([c.x, c.y, c.z, c.side, c.yaw, c.pitch, (c.on ? 1 : 0) + (c.siren ? 2 : 0) + (c.braking ? 4 : 0) + (c.wear >= 1 ? 8 : 0), pack(c.crush)], k * 8)); return a; }
  keep(t: number) { const L = this.log; if (L.length && t < L[L.length - 1].t) L.length = 0; L.push({ t, a: this.state() }); if (L.length > 2500) L.splice(0, 100); }
  private was: number[] = [];
  at(t: number | null) {
    const L = this.log; if (t === null) { if (this.now) { this.show(this.now, this.now, 0); this.cars.forEach((c, k) => { c.wear = this.was[k]; }); } this.now = null; return; } if (!this.now) { this.now = this.state(); this.was = this.cars.map(c => c.wear); } if (!L.length) return; let i = 0, j = L.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (L[m].t <= t) i = m; else j = m; } this.show(L[i].a, L[j].a, clamp((t - L[i].t) / Math.max(L[j].t - L[i].t, 1e-3), 0, 1));
  }
  private show(a: Float32Array, b: Float32Array, u: number) { this.cars.forEach((c, k) => { const o = k * 8, far = Math.hypot(b[o] - a[o], b[o + 1] - a[o + 1]) > 30, m = (n: number) => far ? a[o + n] : a[o + n] + (b[o + n] - a[o + n]) * u, f = a[o + 6]; c.x = m(0); c.y = m(1); c.z = m(2); c.side = a[o + 3] + (far ? 0 : turn(b[o + 3] - a[o + 3]) * u); c.yaw = m(4); c.pitch = m(5); c.on = (f & 1) > 0; c.siren = (f & 2) > 0; c.braking = (f & 4) > 0; c.wear = f & 8 ? 1 : 0; unpack(a[o + 7], c.crush); }); }
}
/** أربع جهات (قدام، ورا، يسار، يمين) في رقم واحد */
export const pack = (q: number[]) => q.reduce((s, x, k) => s + Math.round(clamp(x, 0, 1) * 15) * 16 ** k, 0);
export const unpack = (n: number, o: number[]) => { for (let k = 0; k < 4; k++) { o[k] = (n % 16) / 15; n = Math.floor(n / 16); } };
