/** عالم «اللفة»: مقطع الشارع يتكرر بالطول والعرض للأبد. مستوي تمامًا للفيزياء، والانحناء في الرسم فقط.
 *  الإحداثيات عالمية: s = y و d = x. السيارات والأشياء تتكرر كل PERIOD على y. */
import { OTHER, OURS } from '../map.ts';
import { centrePoint, surfacePoint, Track, type CentrePoint, type Solid, type StagePoint, type SurfacePoint, type Vec3 } from './track.ts';
import { DesertTrack } from './desert.ts';
import { AVE, AVE_W, BACK_W, City, CROSS, LOOP, road, TILE, WIDE, YARD } from './city.ts';

export const PERIOD = LOOP, /** وسط اتجاهنا من الشارع الرئيسي */ LINE_X = AVE - OTHER / 2; const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, sst = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mod = (y: number) => y - Math.floor(y / PERIOD) * PERIOD, hyp = Math.hypot;
export const YARD_L = YARD.l, YARD_R = YARD.r;
/** هنا الحاجز الوسطي مفتوح؟ */ export const medianOpen = (_y: number) => false;
const EDGE = .5; export const edgeOf = (_w: number) => EDGE;
/** طريق فرعي: نقاط كل ٢ م تقريبًا. w نصف عرض الأسفلت، air = كوبري (لا أرض تحته) */
export interface Way { name: string; /** أوسع نقطة */ w: number; ww: Float32Array; lanes: number; n: number; x: Float32Array; y: Float32Array; z: Float32Array; h: Float32Array; s: Float32Array; air: Uint8Array }
interface Near { a: number; d: number; z: number; /** نصف عرض الطريق هنا */ w: number; way: Way | null; i: number; u: number }
const wx = (x: number) => x - Math.floor(x / WIDE) * WIDE, ty = (y: number) => y - Math.floor(y / TILE) * TILE;

export class World extends DesertTrack {
  readonly loop = PERIOD; readonly ways: Way[] = []; readonly city = new City(); /** أي نسخة من الشارع الرئيسي أقرب للاعب: حركة السيارات عليها */ lane = 0;
  /** أعلام التحديات */ gates?: { x: number; y: number }[];
  /** ارتفاع من يسأل: تحت الكوبري أو فوقه */ zq = 1e9;
  private cells = new Map<number, number[]>(); readonly highway: Highway;
  constructor() {
    super(); this.highway = new Highway(this); this.lay(); (Track as { last: Track | null }).last = this.as;
  }

  // ---------------------------------------------------------------- الطرق
  private lay() {
    const M = 24, line = (x: number, a: number, b: number, n = 32) => Array.from({ length: n + 1 }, (_, k) => [x, a + (b - a) * k / n, 0]), row = (y: number, a: number, b: number) => Array.from({ length: 17 }, (_, k) => [a + (b - a) * k / 16, y, 0]);
    this.add('الشارع', AVE_W, 3, line(AVE, -M, TILE + M)); this.add('الخلفي', BACK_W, 1, line(0, -M, TILE + M)); this.add('الخلفي ٢', BACK_W, 1, line(WIDE, -M, TILE + M));
    for (const c of CROSS) { this.add(c.name, c.w, 3, row(c.y, -M, WIDE + M)); if (!c.y) this.add(c.name + ' ٢', c.w, 3, row(TILE, -M, WIDE + M)); }
    this.add('yard', YARD_R, 4, line(YARD.x, YARD.y - YARD_L, YARD.y + YARD_L, 4));
  }
  /** داخل الساحة أو على طرفها؟ */
  inYard(x: number, y: number, more = 0) { const n = this.near(x, y); return n.way?.name === 'yard' && n.a < YARD_R + more; }
  private add(name: string, w: number, lanes: number, P: number[][], air?: [number, number], ramp = false) {
    const x: number[] = [], y: number[] = [], z: number[] = [], at = (i: number) => P[clamp(i, 0, P.length - 1)]; for (let i = 0; i < P.length - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), l = hyp(c[0] - b[0], c[1] - b[1]), n = Math.max(2, Math.round(l / 2)), t0 = 0, k = (p: number[], q: number[]) => Math.sqrt(hyp(p[0] - q[0], p[1] - q[1])) || 1e-3, t1 = t0 + k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d); for (let j = 0; j < n; j++) { const t = t1 + (t2 - t1) * j / n, f = (m: number) => { const A = ((t1 - t) * a[m] + (t - t0) * b[m]) / (t1 - t0), B = ((t2 - t) * b[m] + (t - t1) * c[m]) / (t2 - t1), C = ((t3 - t) * c[m] + (t - t2) * d[m]) / (t3 - t2), D = ((t2 - t) * A + (t - t0) * B) / (t2 - t0), E = ((t3 - t) * B + (t - t1) * C) / (t3 - t1); return ((t2 - t) * D + (t - t1) * E) / (t2 - t1); }; x.push(f(0)); y.push(f(1)); const u = j / n; z.push(b[2] + (c[2] - b[2]) * (ramp ? u : u * u * (3 - 2 * u))); } } const e = P[P.length - 1]; x.push(e[0]); y.push(e[1]); z.push(e[2]);
    const n = x.length, W: Way = { name, w, ww: new Float32Array(n).fill(w), lanes, n, x: new Float32Array(x), y: new Float32Array(y), z: new Float32Array(n), h: new Float32Array(n), s: new Float32Array(n), air: new Uint8Array(n) }; for (let i = 0; i < n; i++) { let a = 0, b = 0; for (let k = -9; k <= 9; k++) { const j = clamp(i + k, 0, n - 1), g = Math.exp(-k * k / 40); a += z[j] * g; b += g; } W.z[i] = a / b; const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1); W.h[i] = Math.atan2(x[q] - x[p], y[q] - y[p]); W.s[i] = i ? W.s[i - 1] + hyp(x[i] - x[i - 1], y[i] - y[i - 1]) : 0; if (air && x[i] >= air[0] && x[i] <= air[1]) W.air[i] = 1; }
    if (ramp) for (let k = 0; k < 90; k++) for (let i = 1, p = W.z[0]; i < n - 1; i++) { const q = W.z[i]; W.z[i] = (p + 2 * q + W.z[i + 1]) / 4; p = q; }
    if (ramp) for (let i = 0; i < n; i++) { const g = 0, up = W.z[i]; W.air[i] = up > .25 ? 1 : 0; W.z[i] = up > .02 ? Math.max(up, g) : g; }
    const id = this.ways.push(W) - 1; for (let i = 0; i < n - 1; i++) { const r = w + EDGE + 1, a = Math.floor((Math.min(x[i], x[i + 1]) - r) / 16), b = Math.floor((Math.max(x[i], x[i + 1]) + r) / 16), c = Math.floor((Math.min(y[i], y[i + 1]) - r) / 16), d = Math.floor((Math.max(y[i], y[i + 1]) + r) / 16); for (let p = a; p <= b; p++) for (let q = c; q <= d; q++) { const k = (p + 512) * 1024 + q, l = this.cells.get(k); if (l) l.push(id * 65536 + i); else this.cells.set(k, [id * 65536 + i]); } }
  }
  private readonly along1 = { h: 0, d: 0 }; private readonly near1: Near = { a: 1e9, d: 0, z: 0, w: 0, way: null, i: 0, u: 0 }; private readonly foot1 = { d: 0, s: 0, z: 0, h: 0 };
  /** الطريق تحتك: h فرق اتجاهه عن وجهك، d بعدك عن وسطه لليمين. null = ما فيه طريق */
  private near2: Near = { a: 1e9, d: 0, z: 0, w: 0, way: null, i: 0, u: 0 };
  along(x: number, y: number, yaw: number): { h: number; d: number } | null { const o = this.along1, n = this.near(x, y, this.near1); let h: number; if (n.way && n.a < n.w + 1 && n.way.name !== 'yard') { h = n.way.h[n.i]; o.d = n.d; } else { const f = this.foot(x, y, this.foot1); if (!this.paved(f.d)) return null; h = f.h; o.d = f.d; } let e = h - yaw; e -= Math.round(e / 6.283185307) * 6.283185307; if (Math.abs(e) > 1.5708) { e -= Math.sign(e) * Math.PI; o.d = -o.d; } o.h = e; return Math.abs(e) < .7 ? o : null; }
  private no: Near = { a: 1e9, d: 0, z: 0, w: 0, way: null, i: 0, u: 0 };
  /** أقرب طريق فرعي في مدى أمتار قليلة */
  near(x: number, y: number, o: Near = this.no): Near {
    x = wx(x); y = ty(y); o.a = 1e9; o.way = null; const L = this.cells.get((Math.floor(x / 16) + 512) * 1024 + Math.floor(y / 16)); if (!L) return o; let best = 1e9;
    for (const q of L) { const W = this.ways[q >> 16], i = q & 65535, ax = W.x[i], ay = W.y[i], bx = W.x[i + 1] - ax, by = W.y[i + 1] - ay, l2 = bx * bx + by * by, u = clamp(((x - ax) * bx + (y - ay) * by) / l2, 0, 1), ex = x - ax - bx * u, ey = y - ay - by * u, a = Math.sqrt(ex * ex + ey * ey); const ww = W.ww[i] + (W.ww[i + 1] - W.ww[i]) * u; if (a - ww < best) { const z = W.z[i] + (W.z[i + 1] - W.z[i]) * u; if (W.air[i] && this.zq < z - 1.7) continue; best = a - ww; o.w = ww; o.a = a; o.d = ex * by - ey * bx > 0 ? a : -a; o.z = z; o.way = W; o.i = i; o.u = u; } }
    return o;
  }
  /** بُعدك عن وسط اتجاهنا في أقرب شارع رئيسي */
  foot(x: number, y: number, o: { d: number; s: number; z: number; h: number } = this.F) { o.d = x - LINE_X - Math.round((x - AVE) / WIDE) * WIDE; o.s = mod(y); o.z = o.h = 0; return o; }
  private F = { d: 0, s: 0, z: 0, h: 0 };

  // ---------------------------------------------------------------- شكل الأرض
  /** على أسفلت الخط السريع */ paved(d: number) { const m = OTHER - d; return d > OURS[0] && d < OURS[1] || m > OURS[0] && m < OURS[1]; }
  keepIn(_cx: number, x: number, _cy?: number, _y?: number, _z?: number): number { return x; }
  land(_x: number, _y: number): number { return 0; }
  override ground(_x: number, _y: number): number { return 0; }
  under(): boolean { return false; }
  override height(s: number, d: number): number { return this.ground(d, s); }
  override project(x: number, y: number, _hint = NaN, o: StagePoint = { s: 0, d: 0 }): StagePoint { o.s = y; o.d = x; return o; }
  override sample(s: number, o: CentrePoint = centrePoint()): CentrePoint { o.s = s; o.x = 0; o.y = s; o.z = 0; o.heading = o.curvature = o.slope = o.bank = 0; o.edgeL = o.edgeR = 1e6; o.open = 1; o.lineD = 0; o.lineV = 30; return o; }
  override profile(s: number) { return this.ground(0, s); }
  override toWorld(s: number, d: number, o: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 { o.x = d; o.y = s; o.z = this.ground(d, s); return o; }
  /** أسفلت أو رصيف أو عشب؟ موجب = صلب */ firm(x: number, y: number): number { return road(x, y) > -8 ? 5 : 5; }
  override surface(s: number, d: number, o: SurfacePoint = surfacePoint()): SurfacePoint { o.water = o.patch = 0; const e = this.firm(d, s); o.soft = e > 0 ? 0 : sst(0, 3.5, -e) * (d > 2300 ? 1 : .5); o.dirt = e > 0 ? .05 : 1; return o; }
  /** قوة الطعوس */ amp(_x: number, _y: number) { return 0; } kind(_x: number, _y: number) { return 0; } mood(_x: number, _y: number) { return 0; }
  /** أسفل السقف فوق المكان: السماء مفتوحة دائمًا */ lid(_x: number, _y: number, _z: number): number { return 1e9; }
  /** مساحة فاضية: لا شارع ولا مبنى */
  free(x: number, y: number, m = 1) { const n = this.near(x, y); if (n.way && n.a < n.w + m) return false; for (const [a, b] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) if (this.city.at(x + a, y + b)) return false; return true; }
  /** نقطة على طريق فرعي عند المسافة s، وبُعد d يمينه */
  on(name: string, s: number, d = 0): { x: number; y: number; z: number; h: number } { const W = this.ways.find(w => w.name === name)!; let i = 0, j = W.n - 1; while (j - i > 1) { const m = (i + j) >> 1; if (W.s[m] <= s) i = m; else j = m; } const u = clamp((s - W.s[i]) / Math.max(W.s[j] - W.s[i], 1e-3), 0, 1), h = W.h[i] + Math.atan2(Math.sin(W.h[j] - W.h[i]), Math.cos(W.h[j] - W.h[i])) * u; return { x: W.x[i] + (W.x[j] - W.x[i]) * u + Math.cos(h) * d, y: W.y[i] + (W.y[j] - W.y[i]) * u - Math.sin(h) * d, z: W.z[i] + (W.z[j] - W.z[i]) * u, h }; }
  /** أقرب مكان على أسفلت، للرجوع */
  rescue(x: number, y: number): { x: number; y: number; h: number } { const X = x - wx(x), Y = y - ty(y), px = wx(x), py = ty(y); let best = 1e9, o = { x, y, h: 0 }; for (const W of this.ways) if (W.lanes !== 4) for (let i = 2; i < W.n - 2; i++) { const l = hyp(W.x[i] - px, W.y[i] - py); if (l < best) { const off = W.lanes === 3 && W.w === AVE_W ? Math.sign(px - W.x[i]) * 6.9 || 6.9 : 0; best = l; o = { x: X + W.x[i] + off, y: Y + W.y[i], h: W.h[i] + (off < 0 ? Math.PI : 0) }; } } return o; }
  override solidsNear(x: number, y: number, r: number, out: Solid[] = []): Solid[] { const x0 = wx(x), y0 = mod(y), a = x - x0, b = y - y0; super.solidsNear(x0, y0, r, out); if (a || b) for (let i = 0; i < out.length; i++) out[i] = { ...out[i], x: out[i].x + a, y: out[i].y + b }; return out; }
}

/** الشارع الرئيسي كطريق لحركة السيارات: s على طوله و d يمين وسط اتجاهنا */
export class Highway {
  constructor(private W: World) {}
  sample(s: number, o: CentrePoint = centrePoint()): CentrePoint { o.s = s; o.x = LINE_X + this.W.lane * WIDE; o.y = s; o.z = o.heading = o.slope = o.curvature = 0; return o; }
  point(s: number, d: number) { return { x: LINE_X + this.W.lane * WIDE + d, y: s, z: 0, h: 0, slope: 0 }; }
  /** اللاعب انتقل لشارع موازي؟ السيارات تنتقل معه */ follow(x: number) { const k = Math.round((x - AVE) / WIDE); if (Math.abs(x - AVE - this.W.lane * WIDE) > WIDE * .6) this.W.lane = k; }
  project(x: number, y: number) { return { s: y, d: x - LINE_X - this.W.lane * WIDE, h: 0, z: 0 }; }
}
