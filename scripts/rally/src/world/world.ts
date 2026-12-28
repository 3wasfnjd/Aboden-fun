/** العالم المفتوح: خط سريع، ومخرج وكوبري وطريق ينتهي في النفود، وطريق زراعي بجو ماطر يرجع للخط. كله بالحساب: نفس الأرقام للفيزياء هنا وللرسم في desert.wgsl.
 *  الإحداثيات للفيزياء عالمية مباشرة: s = y و d = x. العالم يتكرر كل ٨١٩٢ م على محور y. */
import { BLEND, FLAT, OTHER, OURS, WALL } from '../map.ts';
import { centrePoint, surfacePoint, Track, type CentrePoint, type Solid, type StagePoint, type SurfacePoint, type Vec3 } from './track.ts';
import { CELL, DesertTrack, half, N } from './desert.ts';

export const PERIOD = 8192, LINE_N = 2048, LINE_DY = 4, GX = 768, GY = 2048, GC = 4, X0 = -1536; const M = N - 1, TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, sst = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mod = (y: number) => y - Math.floor(y / PERIOD) * PERIOD, hyp = Math.hypot;
/** ساحة التفحيط: على يمين الخط قريب من البداية، نصف قطرها YARD_R حول خط قصير */
export const YARD_Y = 420, YARD_R = 36, YARD_D = 47.2;
/** محطة البنزين: يمين الخط بعد الكوبري */
/** كشك القهوة بين المضخات والخط السريع: على طول المحطة، وعرضها */ export const KIOSK = [-34, -21];
export const STOP_Y = 2340, STOP_R = 30, STOP_D = 38.4;
/** يوتيرن مدور في الجزيرة الوسطية، ٣٠٠ م بعد المحطة: فتحة في الحاجز، ومسار جانبي قبلها من كل جهة */
export const UTURN_Y = STOP_Y + 298, UTURN_L = 21, UTURN_R = 6.3;
/** هنا الحاجز الوسطي مفتوح؟ */ export const medianOpen = (y: number) => Math.abs(y - Math.floor(y / 8192) * 8192 - UTURN_Y) < UTURN_L + 4;
export const JUNCTION = 1560, DECK = 6.9, EDGE = 2.6;
/** طريق فرعي: نقاط كل ٢ م تقريبًا. w نصف عرض الأسفلت، air = كوبري (لا أرض تحته) */
/** عرض الكتف: يضيق مع الطريق */ export const edgeOf = (ww: number) => EDGE * clamp(ww / 2.6, .06, 1);
export interface Way { name: string; /** أوسع نقطة */ w: number; /** نصف العرض عند كل نقطة: يضيق عند الدخول على الخط */ ww: Float32Array; lanes: number; n: number; x: Float32Array; y: Float32Array; z: Float32Array; h: Float32Array; s: Float32Array; air: Uint8Array }
interface Near { a: number; d: number; z: number; /** نصف عرض الطريق هنا */ w: number; way: Way | null; i: number; u: number }
/** وسط الخط السريع: x والارتفاع عند كل y */
export const highwayX = (y: number) => { const a = mod(y) * TAU / PERIOD; return 150 * Math.sin(a * 2) + 24 * Math.sin(a * 7); };
const rise = (y: number) => { const q = mod(y), a = q * TAU / PERIOD, r = 6.5 + 4.2 * Math.sin(a * 5) + 1.8 * Math.sin(a * 11 + 1), k = sst(620, 330, Math.abs(q - JUNCTION)); return r + (6 - r) * k; };

export class World extends DesertTrack {
  /** x، الارتفاع، الاتجاه، المسافة؛ لكل ٤ م من y */
  readonly road = new Float32Array(LINE_N * 4); readonly loop: number; readonly ways: Way[] = []; /** B وA لكل خلية ٤ م */ readonly base = new Float32Array(GX * GY * 2); /** مزرعة، جو، نوع الحقل: خلايا ٨ م */ readonly zone = new Uint8Array(GX / 2 * GY / 2 * 4);
  /** أعلام التحديات */ gates?: { x: number; y: number }[];
  /** ارتفاع من يسأل: تحت الكوبري أو فوقه */ zq = 1e9;
  private cells = new Map<number, number[]>(); readonly highway: Highway;
  constructor() {
    super(); const R = this.road; let s = 0; for (let i = 0; i < LINE_N; i++) { const y = i * LINE_DY, g = (highwayX(y + 1) - highwayX(y - 1)) / 2; R[i * 4] = highwayX(y); R[i * 4 + 1] = rise(y); R[i * 4 + 2] = Math.atan(g); R[i * 4 + 3] = s; s += Math.hypot(LINE_DY, highwayX(y + LINE_DY) - highwayX(y)); } this.loop = s; this.highway = new Highway(this);
    this.lay(); this.shape(); (Track as { last: Track | null }).last = this.as;
  }

  // ---------------------------------------------------------------- الطرق
  private lay() {
    const J = JUNCTION, hx = highwayX(J), off = (d: number, y: number): number[] => { const g = (highwayX(y + 1) - highwayX(y - 1)) / 2, l = Math.hypot(1, g); return [highwayX(y) + d / l, y - d * g / l, rise(y)]; }, X = hx + 230;
    this.add('nafud', 4.6, 2, [[X, J, 6], [hx + 170, J, 6], [hx + 120, J, 7.2], [hx + 50, J, 6 + DECK], [hx - 8, J, 6.2 + DECK], [hx - 66, J, 6 + DECK], [hx - 140, J, 7], [hx - 210, J + 4, 4.6], [hx - 330, J + 30, 4], [hx - 480, J + 95, 5], [hx - 640, J + 110, 6.5], [hx - 790, J + 60, 7.5], [hx - 930, J + 95, 8.5], [hx - 1020, J + 170, 9.5]], [hx - 62, hx + 44]);
    this.add('exit', 3.1, 1, [off(10.3, J - 440), off(11.9, J - 370), off(15.8, J - 295), off(26.5, J - 215), [hx + 88, J - 128, 6], [hx + 165, J - 62, 6], [X - 12, J - 26, 6], [X, J, 6]]);
    this.add('merge', 3.1, 1, [[X, J, 6], [X - 12, J + 28, 6], [hx + 165, J + 66, 6], [hx + 88, J + 134, 6], off(26.5, J + 225), off(15.8, J + 305), off(11.9, J + 380), off(10.3, J + 450)]);
    this.add('farm', 7.7, 2, [[X, J, 6], [hx + 330, J, 5], [hx + 420, J + 26, 4], [hx + 486, J + 110, 3.4], [hx + 470, J + 330, 3], [hx + 540, J + 620, 3.2], [hx + 460, J + 960, 2.8], [hx + 520, J + 1330, 3.2], [hx + 430, J + 1700, 3], [hx + 470, J + 2080, 3], [hx + 400, J + 2420, 3.6], [highwayX(J + 2650) + 190, J + 2650, 5], [highwayX(J + 2760) + 80, J + 2760, rise(J + 2760)], off(26.5, J + 2860), off(15.8, J + 2950), off(11.9, J + 3030), off(10.3, J + 3100)]);
    this.add('yard', YARD_R, 4, [off(YARD_D, YARD_Y - 36), off(YARD_D, YARD_Y - 12), off(YARD_D, YARD_Y + 12), off(YARD_D, YARD_Y + 36)]);
    this.add('stop', STOP_R, 4, [off(STOP_D, STOP_Y - 34), off(STOP_D, STOP_Y - 11), off(STOP_D, STOP_Y + 11), off(STOP_D, STOP_Y + 34)]);
    // مسار دخول وخروج، يفتحان من كتف الخط
    this.add('in', 18, 1, [off(8.6, STOP_Y - 190), off(12.4, STOP_Y - 128), off(18.4, STOP_Y - 88), off(24.4, STOP_Y - 60), off(26, STOP_Y - 34)]);   // مدخل أسفلت واسع: لاصق بكتف الخط من جهة، ومن الثانية ينفتح لين يلتقي ساحة المحطة
    this.add('out', 18, 1, [off(26, STOP_Y + 34), off(24.4, STOP_Y + 60), off(18.4, STOP_Y + 88), off(12.4, STOP_Y + 128), off(8.6, STOP_Y + 190)]);
    // اليوتيرن: دائرة ممدودة بعرض الجزيرة، ومسار تهدئة يوصلها من كل اتجاه
    this.add('uturn', UTURN_R, 4, [-UTURN_L, -UTURN_L / 3, UTURN_L / 3, UTURN_L].map(k => off(WALL, UTURN_Y + k)));
    this.add('bay', 2.3, 1, [off(-8.3, UTURN_Y - 150), off(-9.6, UTURN_Y - 100), off(-10.2, UTURN_Y - 55), off(-10.3, UTURN_Y - 14)]);
    this.add('bay2', 2.3, 1, [off(OTHER + 8.3, UTURN_Y + 150), off(OTHER + 9.6, UTURN_Y + 100), off(OTHER + 10.2, UTURN_Y + 55), off(OTHER + 10.3, UTURN_Y + 14)]);
  }
  /** داخل الساحة أو على طرفها؟ */
  inYard(x: number, y: number, more = 0) { const n = this.near(x, y); return n.way?.name === 'yard' && n.a < YARD_R + more; }
  /** ساحة التفحيط أو المحطة: لا سياج ولا لوحات داخلها */
  open(x: number, y: number, more = 0) { const n = this.near(x, y); return !!n.way && (n.way.lanes === 4 || n.way.name === 'in' || n.way.name === 'out') && n.a < n.w + more; }
  private add(name: string, w: number, lanes: number, P: number[][], air?: [number, number]) {
    const x: number[] = [], y: number[] = [], z: number[] = [], at = (i: number) => P[clamp(i, 0, P.length - 1)]; for (let i = 0; i < P.length - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), l = hyp(c[0] - b[0], c[1] - b[1]), n = Math.max(2, Math.round(l / 2)), t0 = 0, k = (p: number[], q: number[]) => Math.sqrt(hyp(p[0] - q[0], p[1] - q[1])) || 1e-3, t1 = t0 + k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d); for (let j = 0; j < n; j++) { const t = t1 + (t2 - t1) * j / n, f = (m: number) => { const A = ((t1 - t) * a[m] + (t - t0) * b[m]) / (t1 - t0), B = ((t2 - t) * b[m] + (t - t1) * c[m]) / (t2 - t1), C = ((t3 - t) * c[m] + (t - t2) * d[m]) / (t3 - t2), D = ((t2 - t) * A + (t - t0) * B) / (t2 - t0), E = ((t3 - t) * B + (t - t1) * C) / (t3 - t1); return ((t2 - t) * D + (t - t1) * E) / (t2 - t1); }; x.push(f(0)); y.push(f(1)); const u = j / n; z.push(b[2] + (c[2] - b[2]) * u * u * (3 - 2 * u)); } } const e = P[P.length - 1]; x.push(e[0]); y.push(e[1]); z.push(e[2]);
    const n = x.length, W: Way = { name, w, ww: new Float32Array(n).fill(w), lanes, n, x: new Float32Array(x), y: new Float32Array(y), z: new Float32Array(n), h: new Float32Array(n), s: new Float32Array(n), air: new Uint8Array(n) }; for (let i = 0; i < n; i++) { let a = 0, b = 0; for (let k = -9; k <= 9; k++) { const j = clamp(i + k, 0, n - 1), g = Math.exp(-k * k / 40); a += z[j] * g; b += g; } W.z[i] = a / b; const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1); W.h[i] = Math.atan2(x[q] - x[p], y[q] - y[p]); W.s[i] = i ? W.s[i - 1] + hyp(x[i] - x[i - 1], y[i] - y[i - 1]) : 0; if (air && x[i] > air[0] && x[i] < air[1]) W.air[i] = 1; }
    // عند الدخول على الخط والخروج منه يضيق حتى يذوب في كتفه، بدون ما يركب فوقه
    if (name === 'uturn') for (let i = 0; i < n; i++) W.z[i] = this.foot(W.x[i], W.y[i]).z;
    const E = W.s[n - 1]; for (let i = 0; i < n; i++) { const s = W.s[i], out = E - s; if (name === 'bay' || name === 'bay2') W.ww[i] = .12 + (w - .12) * sst(0, 70, s); else if (name === 'exit') W.ww[i] = .12 + (w - .12) * sst(0, 125, s); else if (name === 'in' || name === 'out') W.ww[i] = clamp(this.foot(W.x[i], W.y[i]).d - 8.3, .12, w); else if (name === 'merge') W.ww[i] = .12 + (w - .12) * sst(0, 125, out); else if (name === 'farm') W.ww[i] = out > 330 ? 3.1 + (w - 3.1) * sst(330, 520, out) : .12 + 2.98 * sst(0, 125, out); }
    // جنب الخط السريع: نفس مستوى أسفلته بالضبط، فلا حافة ولا رمل يغطي بداية المخرج
    if (name === 'in' || name === 'out' || name === 'exit' || name === 'merge' || name === 'farm' || name.startsWith('bay')) for (let i = 0; i < n; i++) { const f = this.foot(W.x[i], W.y[i]); W.z[i] = f.z + (W.z[i] - f.z) * sst(17, 60, Math.abs(f.d)); }
    const id = this.ways.push(W) - 1; for (let i = 0; i < n - 1; i++) { const r = w + EDGE + 1, a = Math.floor((Math.min(x[i], x[i + 1]) - r) / 16), b = Math.floor((Math.max(x[i], x[i + 1]) + r) / 16), c = Math.floor((Math.min(y[i], y[i + 1]) - r) / 16), d = Math.floor((Math.max(y[i], y[i + 1]) + r) / 16); for (let p = a; p <= b; p++) for (let q = c; q <= d; q++) { const k = (p + 512) * 1024 + q, l = this.cells.get(k); if (l) l.push(id * 65536 + i); else this.cells.set(k, [id * 65536 + i]); } }
  }
  private no: Near = { a: 1e9, d: 0, z: 0, w: 0, way: null, i: 0, u: 0 };
  /** أقرب طريق فرعي في مدى أمتار قليلة */
  private readonly G = { d: 0, s: 0, z: 0, h: 0 }; private flat = 0; private hub: number[] | null = null;
  /** المحطة مستوية تمامًا تحت المظلة والمباني، وتنزل بهدوء إلى مستوى الخط */
  /** وين توقف السيارة عند شباك كشك القهوة */
  private window: { x: number; y: number } | null = null;
  private readonly along1 = { h: 0, d: 0 }; private readonly near1: Near = { a: 1e9, d: 0, z: 0, w: 0, way: null, i: 0, u: 0 }; private readonly foot1 = { d: 0, s: 0, z: 0, h: 0 };
  /** الطريق تحتك: h فرق اتجاهه عن وجهك، d بعدك عن وسطه لليمين. null = ما فيه طريق */
  along(x: number, y: number, yaw: number): { h: number; d: number } | null { const o = this.along1, n = this.near(x, y, this.near1); let h: number; if (n.way && n.a < n.w + 1 && n.way.name !== 'stop' && n.way.name !== 'yard') { h = n.way.h[n.i]; o.d = n.d; } else { const f = this.foot(x, y, this.foot1); if (!this.paved(f.d)) return null; h = f.h; o.d = f.d; } let e = h - yaw; e -= Math.round(e / 6.283185307) * 6.283185307; if (Math.abs(e) > 1.5708) { e -= Math.sign(e) * Math.PI; o.d = -o.d; } o.h = e; return Math.abs(e) < .7 ? o : null; }
  atKiosk(x: number, y: number): boolean { const q = this.window ??= (() => { const w = this.ways.find(v => v.name === 'stop')!, c = this.on('stop', w.s[w.n - 1] / 2), a = KIOSK[0] + .2, d = KIOSK[1] + 4.6; return { x: c.x + Math.sin(c.h) * a + Math.cos(c.h) * d, y: c.y + Math.cos(c.h) * a - Math.sin(c.h) * d }; })(), dy = y - q.y; return hyp(x - q.x, dy - Math.round(dy / PERIOD) * PERIOD) < 2.6; }
  private stopZ(x: number, y: number): number { if (!this.hub) { const h = highwayX(STOP_Y), f = this.foot(h, STOP_Y, this.G); this.hub = [f.s]; this.flat = f.z; } const f = this.foot(x, y, this.G), t = (1 - sst(37, 95, Math.abs(f.s - this.hub[0]))) * sst(14.4, 23, f.d); return f.z + (this.flat - f.z) * t; }
  near(x: number, y: number, o: Near = this.no): Near {
    y = mod(y); o.a = 1e9; o.way = null; const L = this.cells.get((Math.floor(x / 16) + 512) * 1024 + Math.floor(y / 16)); if (!L) return o; let best = 1e9;
    for (const q of L) { const W = this.ways[q >> 16], i = q & 65535, ax = W.x[i], ay = W.y[i], bx = W.x[i + 1] - ax, by = W.y[i + 1] - ay, l2 = bx * bx + by * by, u = clamp(((x - ax) * bx + (y - ay) * by) / l2, 0, 1), ex = x - ax - bx * u, ey = y - ay - by * u, a = Math.sqrt(ex * ex + ey * ey); const ww = W.ww[i] + (W.ww[i + 1] - W.ww[i]) * u; if (a - ww < best) { const z = W.z[i] + (W.z[i + 1] - W.z[i]) * u; if (W.air[i] && this.zq < z - 1.7) continue; best = a - ww; o.w = ww; o.a = a; o.d = ex * by - ey * bx > 0 ? a : -a; o.z = z; o.way = W; o.i = i; o.u = u; } }
    if (o.way && (o.way.name === 'stop' || o.way.name === 'in' || o.way.name === 'out')) o.z = this.stopZ(x, y); else if (o.way && (o.way.name === 'uturn' || o.way.name.startsWith('bay'))) o.z = this.foot(x, y, this.G).z; return o;
  }
  /** أقرب نقطة من الخط السريع: d يمين الاتجاه */
  foot(x: number, y: number, o: { d: number; s: number; z: number; h: number } = this.F) {
    const R = this.road, q0 = mod(y); let q = q0; for (let k = 0; k < 4; k++) { const f = q / LINE_DY, i = Math.floor(f), u = f - i, a = ((i % LINE_N) + LINE_N) % LINE_N * 4, b = ((i + 1) % LINE_N + LINE_N) % LINE_N * 4, h = R[a + 2] + (R[b + 2] - R[a + 2]) * u, c = Math.cos(h), n = Math.sin(h), ex = x - (R[a] + (R[b] - R[a]) * u), ey = q0 - q; o.d = ex * c - ey * n; o.z = R[a + 1] + (R[b + 1] - R[a + 1]) * u; o.h = h; const s1 = b < a ? this.loop : R[b + 3]; o.s = R[a + 3] + (s1 - R[a + 3]) * u; if (k < 3) q += (ex * n + ey * c) * c; } return o;
  }
  private F = { d: 0, s: 0, z: 0, h: 0 };

  // ---------------------------------------------------------------- شكل الأرض
  private shape() {
    const B = this.base, Z = this.zone, farm = this.ways.find(w => w.name === 'farm')!, hill = (x: number, y: number) => { const a = y * TAU / PERIOD, b = x * TAU / 1900; return 3.2 * Math.sin(a * 9 + b) + 2.6 * Math.sin(a * 5 - b * 1.7 + 2) + 1.6 * Math.sin(a * 17 + b * 2.3 + 4); };
    // بعد كل نقطة عن الطريق الزراعي، على شبكة ٣٢ م
    const fx = GX / 8, fy = GY / 8, D = new Float32Array(fx * fy).fill(1e9); for (let i = 0; i < farm.n; i += 6) { if (farm.s[i] < 560 || farm.s[i] > farm.s[farm.n - 1] - 640) continue; for (let j = 0; j < fy; j++) { const dy = j * 32 - farm.y[i]; if (Math.abs(dy) > 900) continue; for (let k = 0; k < fx; k++) { const d = hyp(X0 + k * 32 - farm.x[i], dy), o = j * fx + k; if (d < D[o]) D[o] = d; } } }
    const away = (i: number, j: number) => { const u = Math.min(i / 8, fx - 1.001), v = j / 8, a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, c = (b + 1) % fy; return (D[b * fx + a] * (1 - p) + D[b * fx + a + 1] * p) * (1 - q) + (D[c * fx + a] * (1 - p) + D[c * fx + a + 1] * p) * q; };
    for (let j = 0; j < GY; j++) { const y = j * GC, hx = highwayX(y); for (let i = 0; i < GX; i++) { const x = X0 + i * GC, r = x - hx, f = away(i, j), green = sst(330, 230, f), west = sst(-150, -520, r), east = sst(620, 1100, r), A = Math.max(.10, west, east * .7) * (1 - sst(430, 280, f)), o = (j * GX + i) * 2; B[o] = hill(x, y) * .6 * (1 - green) + 2.4 * green + west * 1.5; // Vary the dune field continuously. The shared grid drives both physics and rendering.
      const ridge = west > .05 ? Math.sin(x * .009 + y * TAU * 13 / PERIOD) : 0;
      B[o + 1] = A * (1 + west * (.14 * ridge - .045));
      if (!(i & 1) && !(j & 1)) { const q = ((j >> 1) * (GX >> 1) + (i >> 1)) * 4; Z[q] = Math.round(255 * sst(250, 215, f) * sst(6, 13, f)); Z[q + 1] = Math.round(255 * sst(560, 170, f)); Z[q + 2] = 0; Z[q + 3] = 255; } } }
    // الطرق الفرعية تشق الأرض: تحتها تمامًا بقليل، وتذوب في ما حولها
    const want = new Float32Array(GX * GY).fill(NaN), weight = new Float32Array(GX * GY), gap = new Float32Array(GX * GY).fill(1e9); for (const W of this.ways) for (let i = 0, reach = Math.max(44, W.w + 30); i < W.n; i++) { if (W.air[i]) continue; const ci = Math.round((W.x[i] - X0) / GC), cj = Math.round(W.y[i] / GC), m = Math.ceil(reach / GC); for (let b = -m; b <= m; b++) for (let a = -m; a <= m; a++) { const p = ci + a, q = (cj + b + GY) % GY; if (p < 0 || p >= GX) continue; const d = hyp(X0 + p * GC - W.x[i], (cj + b) * GC - W.y[i]), k = 1 - sst(W.ww[i] + EDGE + 3.5, Math.max(44, W.ww[i] + 30), d), o = q * GX + p; if (k > 0 && d - W.ww[i] < gap[o]) { gap[o] = d - W.ww[i]; weight[o] = k; want[o] = W.name === 'stop' || W.name === 'in' || W.name === 'out' ? this.stopZ(X0 + p * GC, q * GC) : W.z[i]; } } }
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const o = j * GX + i, k = weight[o]; if (!(k > 0)) continue; const x = X0 + i * GC, y = j * GC, f = this.foot(x, y), e = this.beyond(f.d), up = sst(3, BLEND, e); if (up < .02) { this.base[o * 2 + 1] *= 1 - k; continue; } const zh = (f.z - .9 * sst(0, 7, e)) * (1 - sst(40, 420, e)), t = (want[o] - .42 - zh) / Math.max(up, .06); B[o * 2] += (t - B[o * 2]) * k; B[o * 2 + 1] *= 1 - k; }
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { /* نفس دقة معالج الرسوم */ const o = (j * GX + i) * 2; B[o] = Math.round(B[o] * 256) / 256; B[o + 1] = Math.round(B[o + 1] * 1024) / 1024; }
  }
  /** على أسفلت الخط السريع */ paved(d: number) { const m = OTHER - d; return d > OURS[0] && d < OURS[1] || m > OURS[0] && m < OURS[1]; }
  private beyond(d: number) { return Math.max(FLAT[0] - d, d - FLAT[1], 0); }
  private bz = 0; private az = 0;
  /** B وA بمنحنى ناعم على ٣×٣ خلايا، نفسه في البرنامج */
  private grid4(x: number, y: number) {
    const fx = clamp((x - X0) / GC, 1, GX - 2), fy = mod(y) / GC, i = Math.floor(fx + .5), j = Math.floor(fy + .5), a = fx - i, b = fy - j, u0 = .5 * (.5 - a) * (.5 - a), u1 = .75 - a * a, u2 = .5 * (.5 + a) * (.5 + a), v0 = .5 * (.5 - b) * (.5 - b), v1 = .75 - b * b, v2 = .5 * (.5 + b) * (.5 + b), B = this.base, r0 = ((j - 1 + GY) % GY) * GX + i, r1 = (j % GY) * GX + i, r2 = ((j + 1) % GY) * GX + i, g = (c: number) => (B[(r0 - 1) * 2 + c] * u0 + B[r0 * 2 + c] * u1 + B[(r0 + 1) * 2 + c] * u2) * v0 + (B[(r1 - 1) * 2 + c] * u0 + B[r1 * 2 + c] * u1 + B[(r1 + 1) * 2 + c] * u2) * v1 + (B[(r2 - 1) * 2 + c] * u0 + B[r2 * 2 + c] * u1 + B[(r2 + 1) * 2 + c] * u2) * v2; this.bz = g(0); this.az = g(1);
  }
  /** الأرض بدون الطرق الفرعية */
  land(x: number, y: number): number {
    const f = this.foot(x, y), e = this.beyond(f.d); if (e <= 0) return f.d < OURS[0] - .3 && f.d > OTHER - OURS[0] + .3 ? f.z - .10 : f.z; const zh = (f.z - .9 * sst(0, 7, e)) * (1 - sst(40, 420, e)), k = sst(3, BLEND, e); if (k <= 0) return zh; this.grid4(x, y); return zh + (this.bz + (this.az > .002 ? this.az * this.dune(x, y) : 0)) * k;
  }
  override ground(x: number, y: number): number { const n = this.near(x, y), W = n.way; if (W) { const ww = n.w; if (n.a <= ww || W.air[n.i]) { if (n.a <= ww + (W.air[n.i] ? .7 : 0)) return n.z; } else if (n.a < ww + edgeOf(ww)) { if (this.paved(this.foot(x, y).d)) return this.land(x, y); const z = n.z, a = n.a; return z + (this.land(x, y) - z) * sst(ww, ww + edgeOf(ww), a); } } return this.land(x, y); }
  override height(s: number, d: number): number { return this.ground(d, s); }
  override project(x: number, y: number, _hint = NaN, o: StagePoint = { s: 0, d: 0 }): StagePoint { o.s = y; o.d = x; return o; }
  override sample(s: number, o: CentrePoint = centrePoint()): CentrePoint { o.s = s; o.x = 0; o.y = s; o.z = 0; o.heading = o.curvature = o.slope = o.bank = 0; o.edgeL = o.edgeR = 1e6; o.open = 1; o.lineD = 0; o.lineV = 30; return o; }
  override profile(s: number) { return this.ground(0, s); }
  override toWorld(s: number, d: number, o: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 { o.x = d; o.y = s; o.z = this.ground(d, s); return o; }
  override surface(s: number, d: number, o: SurfacePoint = surfacePoint()): SurfacePoint {
    o.water = o.patch = 0; const n = this.near(d, s), W = n.way; if (W && n.a < n.w + edgeOf(n.w) && (n.a < n.w || W.air[n.i] || !this.paved(this.foot(d, s).d))) { o.soft = W.air[n.i] ? 0 : sst(n.w + edgeOf(n.w) * .6, n.w + edgeOf(n.w), n.a) * .8; o.dirt = .04 + .96 * sst(n.w - .2, n.w + .4, n.a); return o; }
    const f = this.foot(d, s), a = Math.max(OURS[0] - f.d, f.d - OURS[1]), m = OTHER - f.d, b = Math.max(OURS[0] - m, m - OURS[1]), e = Math.min(a, b); o.soft = sst(0, 3.5, e); o.dirt = e > 0 ? 1 : .04 + .3 * sst(-.8, 0, e); if (o.soft > 0) {
      const loose = this.kind(d, s) > .5 ? .55 : 1;
      o.soft *= loose * (.82 + .18 * Math.sin(d * .031 + Math.sin(s * .011) * 3));
    }
    return o;
  }
  amp(x: number, y: number) { this.grid4(x, y); return this.az; }
  private zoneAt(x: number, y: number, c: number) { const i = clamp(Math.round((x - X0) / 8), 0, GX / 2 - 1), j = Math.round(mod(y) / 8) % (GY / 2); return this.zone[(j * (GX / 2) + i) * 4 + c] / 255; }
  /** ١ = تربة مزارع */ kind(x: number, y: number) { return this.zoneAt(x, y, 0); }
  /** ٠ صحراء مشمسة … ١ جو الطريق الزراعي */ mood(x: number, y: number) { return this.zoneAt(x, y, 1); }
  /** نقطة على طريق فرعي عند المسافة s، وبُعد d يمينه */
  on(name: string, s: number, d = 0): { x: number; y: number; z: number; h: number } { const W = this.ways.find(w => w.name === name)!; let i = 0, j = W.n - 1; while (j - i > 1) { const m = (i + j) >> 1; if (W.s[m] <= s) i = m; else j = m; } const u = clamp((s - W.s[i]) / Math.max(W.s[j] - W.s[i], 1e-3), 0, 1), h = W.h[i] + Math.atan2(Math.sin(W.h[j] - W.h[i]), Math.cos(W.h[j] - W.h[i])) * u; return { x: W.x[i] + (W.x[j] - W.x[i]) * u + Math.cos(h) * d, y: W.y[i] + (W.y[j] - W.y[i]) * u - Math.sin(h) * d, z: W.z[i] + (W.z[j] - W.z[i]) * u, h }; }
  /** أقرب مكان على أسفلت، للرجوع */
  rescue(x: number, y: number): { x: number; y: number; h: number } { const f = this.foot(x, y), q = this.highway.point(f.s, clamp(f.d, -5.4, 5.4)); let best = Math.abs(f.d), o = { x: q.x, y: q.y + y - mod(y), h: f.h }; for (const W of this.ways) if (W.lanes !== 4) for (let i = 6; i < W.n - 6; i += 3) { const l = hyp(W.x[i] - x, W.y[i] - mod(y)); if (l < best) { best = l; o = { x: W.x[i], y: W.y[i] + y - mod(y), h: W.h[i] }; } } return o; }
  override solidsNear(x: number, y: number, r: number, out: Solid[] = []): Solid[] { const y0 = mod(y), off = y - y0; super.solidsNear(x, y0, r, out); if (off) for (let i = 0; i < out.length; i++) out[i] = { ...out[i], y: out[i].y + off }; return out; }
  baseHalf() { return half(this.base); }
}

/** الخط السريع كطريق مستقل لحركة السيارات: s على طوله و d يمينه */
export class Highway {
  constructor(private W: World) {}
  sample(s: number, o: CentrePoint = centrePoint()): CentrePoint { const L = this.W.loop, R = this.W.road, turns = Math.floor(s / L), q = s - turns * L; let i = clamp(Math.floor(q / L * LINE_N), 0, LINE_N - 1); while (i > 0 && R[i * 4 + 3] > q) i--; while (i < LINE_N - 1 && R[i * 4 + 7] <= q) i++; const a = i * 4, b = (i + 1) % LINE_N * 4, s1 = i === LINE_N - 1 ? L : R[b + 3], u = (q - R[a + 3]) / (s1 - R[a + 3]); o.s = s; o.x = R[a] + (R[b] - R[a]) * u; o.y = (i + u) * LINE_DY + turns * PERIOD; o.z = R[a + 1] + (R[b + 1] - R[a + 1]) * u; o.heading = R[a + 2] + (R[b + 2] - R[a + 2]) * u; o.slope = (R[b + 1] - R[a + 1]) / (s1 - R[a + 3]); o.curvature = 0; return o; }
  private P = centrePoint();
  point(s: number, d: number) { const p = this.sample(s, this.P), h = p.heading; return { x: p.x + Math.cos(h) * d, y: p.y - Math.sin(h) * d, z: p.z, h, slope: p.slope }; }
  /** مكان العالم على الخط، مع عدد اللفات */
  project(x: number, y: number) { const f = this.W.foot(x, y); return { s: f.s + Math.floor(y / PERIOD) * this.W.loop, d: f.d, h: f.h, z: f.z }; }
}
void CELL; void M;
