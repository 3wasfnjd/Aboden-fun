/** عالم الرياض: طريق الملك فهد مستقيم على محور y، ينزل تحت التقاطعات الكبيرة، وحوله شوارع المدينة ومبانيها. كله بالحساب: نفس الأرقام للفيزياء هنا وللرسم في desert.wgsl.
 *  الإحداثيات للفيزياء عالمية مباشرة: s = y و d = x. العالم يتكرر كل ٤٠٩٦ م على محور y. */
import { OTHER, OURS, WALL } from '../map.ts';
import { centrePoint, surfacePoint, Track, type CentrePoint, type Solid, type StagePoint, type SurfacePoint, type Vec3 } from './track.ts';
import { DesertTrack } from './desert.ts';
import { BOWL, City, CITY, CROSS, END, eastRoad, PLAZA, RAMPS, RAMP_W, RING, sands, source, taas, deckAt, depth, HALF, LOOP, MID, OLAYA, OLAYA_W, QUIET, rim, SERVICE, SERVICE_W, SPLIT, STATION, WEST, WIDE } from './city.ts';

export { RING, STATION, TAAS } from './city.ts';
/** بقع الرمل الرخو */ const patch = (x: number, y: number) => { const q = Math.PI * 2 / LOOP; return sst(.46, .72, Math.sin(x * .031 + 2.2 * Math.sin(y * q * 44)) * Math.sin(y * q * 70 + 2 * Math.sin(x * .013))); };
export const PERIOD = LOOP, LINE_DY = 4, LINE_N = PERIOD / LINE_DY; const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, sst = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mod = (y: number) => y - Math.floor(y / PERIOD) * PERIOD, hyp = Math.hypot;
/** ساحة التفحيط: أرض فاضية بين طريق الملك فهد والعليا، شمال المملكة */
export const YARD_X = 150, YARD_Y = 3896, YARD_L = 24, YARD_R = 40;
/** هنا الحاجز الوسطي مفتوح؟ */ export const medianOpen = (_y: number) => false;
const EDGE = .5; export const edgeOf = (_w: number) => EDGE;
/** طرفا الخندق */ export const TRENCH = [MID - HALF, MID + HALF] as const; /** من هذا العمق يصير فيه جدار */ export const WALLED = .3; export const walled = (y: number) => rim(y) - depth(y) > WALLED;
/** طريق فرعي: نقاط كل ٢ م تقريبًا. w نصف عرض الأسفلت، air = كوبري (لا أرض تحته) */
export interface Way { name: string; /** أوسع نقطة */ w: number; ww: Float32Array; lanes: number; n: number; x: Float32Array; y: Float32Array; z: Float32Array; h: Float32Array; s: Float32Array; air: Uint8Array }
interface Near { a: number; d: number; z: number; /** نصف عرض الطريق هنا */ w: number; way: Way | null; i: number; u: number }
/** وسط الخط السريع: x والارتفاع عند كل y */
export const highwayX = (_y: number) => 0;

export class World extends DesertTrack {
  /** x، الارتفاع، الاتجاه، المسافة؛ لكل ٤ م من y */
  readonly road = new Float32Array(LINE_N * 4); readonly loop = PERIOD; readonly ways: Way[] = []; readonly city = new City();
  /** أعلام التحديات */ gates?: { x: number; y: number }[];
  /** ارتفاع من يسأل: تحت الكوبري أو فوقه */ zq = 1e9;
  private cells = new Map<number, number[]>(); readonly highway: Highway;
  constructor() {
    super(); const R = this.road; for (let i = 0; i < LINE_N; i++) { R[i * 4 + 1] = depth(i * LINE_DY); R[i * 4 + 3] = i * LINE_DY; } this.highway = new Highway(this); this.lay(); (Track as { last: Track | null }).last = this.as;
  }

  // ---------------------------------------------------------------- الطرق
  private lay() {
    const line = (x: number, a = 0, b = PERIOD, n = 32) => Array.from({ length: n + 1 }, (_, k) => [x, a + (b - a) * k / n, 0]);
    this.add('العليا', OLAYA_W, 3, line(OLAYA, 0, CITY)); for (const [e, name] of [[1, 'خدمة الملك فهد'], [-1, 'خدمة الملك فهد غرب']] as [number, string][]) { this.add(name, SERVICE_W, 1, line(MID + e * SERVICE, 0, QUIET[0])); this.add(name + ' ٢', SERVICE_W, 1, line(MID + e * SERVICE, QUIET[1], CITY, 4)); }
    for (const c of CROSS) for (const y of c.y ? [c.y] : [0, PERIOD]) { const row = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, k) => [a + (b - a) * k / n, y, 0]); if (c.over) this.add(c.name, c.w, 3, row(WEST, c.y === RING ? END : WEST + WIDE, c.y === RING ? 44 : 16), [TRENCH[0] - .4, TRENCH[1] + .4]); else { this.add(c.name + ' غرب', c.w, 3, row(WEST, MID - SERVICE - SERVICE_W, 8)); this.add(c.name, c.w, 3, row(MID + SERVICE + SERVICE_W, WEST + WIDE, 8)); } }
    for (const r of RAMPS) { const o = { x: 0, y: 0 }; void o; this.add(r.name, RAMP_W, 1, r.p.map(q => [q[0], q[1], q[2] ?? 0]), undefined, true); }
    this.add('ساحة الثمامة', PLAZA, 1, [[END - 4, RING, 0], [END + 4, RING, 0]]);
    this.add('yard', YARD_R, 4, line(YARD_X, YARD_Y - YARD_L, YARD_Y + YARD_L, 4));
  }
  /** داخل الساحة أو على طرفها؟ */
  inYard(x: number, y: number, more = 0) { const n = this.near(x, y); return n.way?.name === 'yard' && n.a < YARD_R + more; }
  private add(name: string, w: number, lanes: number, P: number[][], air?: [number, number], ramp = false) {
    const x: number[] = [], y: number[] = [], z: number[] = [], at = (i: number) => P[clamp(i, 0, P.length - 1)]; for (let i = 0; i < P.length - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), l = hyp(c[0] - b[0], c[1] - b[1]), n = Math.max(2, Math.round(l / 2)), t0 = 0, k = (p: number[], q: number[]) => Math.sqrt(hyp(p[0] - q[0], p[1] - q[1])) || 1e-3, t1 = t0 + k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d); for (let j = 0; j < n; j++) { const t = t1 + (t2 - t1) * j / n, f = (m: number) => { const A = ((t1 - t) * a[m] + (t - t0) * b[m]) / (t1 - t0), B = ((t2 - t) * b[m] + (t - t1) * c[m]) / (t2 - t1), C = ((t3 - t) * c[m] + (t - t2) * d[m]) / (t3 - t2), D = ((t2 - t) * A + (t - t0) * B) / (t2 - t0), E = ((t3 - t) * B + (t - t1) * C) / (t3 - t1); return ((t2 - t) * D + (t - t1) * E) / (t2 - t1); }; x.push(f(0)); y.push(f(1)); const u = j / n; z.push(b[2] + (c[2] - b[2]) * (ramp ? u : u * u * (3 - 2 * u))); } } const e = P[P.length - 1]; x.push(e[0]); y.push(e[1]); z.push(e[2]);
    const n = x.length, W: Way = { name, w, ww: new Float32Array(n).fill(w), lanes, n, x: new Float32Array(x), y: new Float32Array(y), z: new Float32Array(n), h: new Float32Array(n), s: new Float32Array(n), air: new Uint8Array(n) }; for (let i = 0; i < n; i++) { let a = 0, b = 0; for (let k = -9; k <= 9; k++) { const j = clamp(i + k, 0, n - 1), g = Math.exp(-k * k / 40); a += z[j] * g; b += g; } W.z[i] = a / b; const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1); W.h[i] = Math.atan2(x[q] - x[p], y[q] - y[p]); W.s[i] = i ? W.s[i - 1] + hyp(x[i] - x[i - 1], y[i] - y[i - 1]) : 0; if (air && x[i] >= air[0] && x[i] <= air[1]) W.air[i] = 1; }
    if (ramp) for (let k = 0; k < 90; k++) for (let i = 1, p = W.z[0]; i < n - 1; i++) { const q = W.z[i]; W.z[i] = (p + 2 * q + W.z[i + 1]) / 4; p = q; }
    if (ramp) for (let i = 0; i < n; i++) { const g = this.land(x[i], y[i]), up = W.z[i]; W.air[i] = up > .25 ? 1 : 0; W.z[i] = up > .02 ? Math.max(up, g) : g; }
    const id = this.ways.push(W) - 1; for (let i = 0; i < n - 1; i++) { const r = w + EDGE + 1, a = Math.floor((Math.min(x[i], x[i + 1]) - r) / 16), b = Math.floor((Math.max(x[i], x[i + 1]) + r) / 16), c = Math.floor((Math.min(y[i], y[i + 1]) - r) / 16), d = Math.floor((Math.max(y[i], y[i + 1]) + r) / 16); for (let p = a; p <= b; p++) for (let q = c; q <= d; q++) { const k = (p + 512) * 1024 + q, l = this.cells.get(k); if (l) l.push(id * 65536 + i); else this.cells.set(k, [id * 65536 + i]); } }
  }
  private readonly along1 = { h: 0, d: 0 }; private readonly near1: Near = { a: 1e9, d: 0, z: 0, w: 0, way: null, i: 0, u: 0 }; private readonly foot1 = { d: 0, s: 0, z: 0, h: 0 };
  /** الطريق تحتك: h فرق اتجاهه عن وجهك، d بعدك عن وسطه لليمين. null = ما فيه طريق */
  private near2: Near = { a: 1e9, d: 0, z: 0, w: 0, way: null, i: 0, u: 0 };
  along(x: number, y: number, yaw: number): { h: number; d: number } | null { const o = this.along1, n = this.near(x, y, this.near1); let h: number; if (n.way && n.a < n.w + 1 && n.way.name !== 'yard') { h = n.way.h[n.i]; o.d = n.d; } else { const f = this.foot(x, y, this.foot1); if (!this.paved(f.d)) return null; h = f.h; o.d = f.d; } let e = h - yaw; e -= Math.round(e / 6.283185307) * 6.283185307; if (Math.abs(e) > 1.5708) { e -= Math.sign(e) * Math.PI; o.d = -o.d; } o.h = e; return Math.abs(e) < .7 ? o : null; }
  private no: Near = { a: 1e9, d: 0, z: 0, w: 0, way: null, i: 0, u: 0 };
  /** أقرب طريق فرعي في مدى أمتار قليلة */
  near(x: number, y: number, o: Near = this.no): Near {
    y = mod(y); o.a = 1e9; o.way = null; const L = this.cells.get((Math.floor(x / 16) + 512) * 1024 + Math.floor(y / 16)); if (!L) return o; let best = 1e9;
    for (const q of L) { const W = this.ways[q >> 16], i = q & 65535, ax = W.x[i], ay = W.y[i], bx = W.x[i + 1] - ax, by = W.y[i + 1] - ay, l2 = bx * bx + by * by, u = clamp(((x - ax) * bx + (y - ay) * by) / l2, 0, 1), ex = x - ax - bx * u, ey = y - ay - by * u, a = Math.sqrt(ex * ex + ey * ey); const ww = W.ww[i] + (W.ww[i + 1] - W.ww[i]) * u; if (a - ww < best) { const z = W.z[i] + (W.z[i + 1] - W.z[i]) * u; if (W.air[i] && this.zq < z - 1.7) continue; best = a - ww; o.w = ww; o.a = a; o.d = ex * by - ey * bx > 0 ? a : -a; o.z = z; o.way = W; o.i = i; o.u = u; } }
    return o;
  }
  /** أقرب نقطة من الخط السريع: d يمين الاتجاه */
  foot(x: number, y: number, o: { d: number; s: number; z: number; h: number } = this.F) {
    const R = this.road, q0 = mod(y); let q = q0; for (let k = 0; k < 4; k++) { const f = q / LINE_DY, i = Math.floor(f), u = f - i, a = ((i % LINE_N) + LINE_N) % LINE_N * 4, b = ((i + 1) % LINE_N + LINE_N) % LINE_N * 4, h = R[a + 2] + (R[b + 2] - R[a + 2]) * u, c = Math.cos(h), n = Math.sin(h), ex = x - (R[a] + (R[b] - R[a]) * u), ey = q0 - q; o.d = ex * c - ey * n; o.z = R[a + 1] + (R[b + 1] - R[a + 1]) * u; o.h = h; const s1 = b < a ? this.loop : R[b + 3]; o.s = R[a + 3] + (s1 - R[a + 3]) * u; if (k < 3) q += (ex * n + ey * c) * c; } return o;
  }
  private F = { d: 0, s: 0, z: 0, h: 0 };


  // ---------------------------------------------------------------- شكل الأرض
  /** على أسفلت الخط السريع */ paved(d: number) { const m = OTHER - d; return d > OURS[0] && d < OURS[1] || m > OURS[0] && m < OURS[1]; }
  /** سيارة داخل الخندق: كاميرتها تبقى بين جداريه */
  keepIn(cx: number, x: number, cy: number, y: number, z: number): number { const [a, b] = TRENCH, m = .8; if (cx < a || cx > b || z > -.35 || !walled(cy) && !walled(y)) return x; return clamp(x, a + m, b - m); }
  /** الأرض بدون الجسور */
  land(x: number, y: number): number { if (x > 2300) { const k = sands(x, y); return (k > 0 ? k * this.dune(x, y) : 0) + taas(x, y); } const e = Math.max(TRENCH[0] - x, x - TRENCH[1]); if (e > BOWL) return 0; const r = e > 0 ? rim(y) : 0; if (r < -.01) return r * (1 - sst(0, BOWL, e)); if (e > 1) return 0; const z = depth(y); return e <= 0 ? z : z < -WALLED ? 0 : z * (1 - sst(0, 1, e)); }
  override ground(x: number, y: number): number { const z = this.zq > -1.7 && deckAt(x, y) ? 0 : this.land(x, y); return x > -400 && x < 460 ? Math.max(z, this.fly(x, y)) : z; }
  /** الجسم الصلب يقاس من الأرض نفسها، مو من سطح الكوبري اللي فوقه */
  override addSolid(...a: Parameters<DesertTrack['addSolid']>) { const zq = this.zq; this.zq = -1; super.addSolid(...a); const q = this.solids[this.solids.length - 1]; q.top = (deckAt(a[0], a[1]) && a[4] !== 'post' ? 0 : this.land(a[0], a[1])) + a[3]; this.zq = zq; return q; }
  /** على مخرج من مخارج الميدان، أو تحت كوبري منه، أو جنبه بأقل من m متر؟ */
  under(x: number, y: number, m: number, air = true): boolean { y = mod(y); if (x < -660 || x > 760 || y < 8870 || y > 10060) return false; for (const W of this.ways) if (W.w === RAMP_W) for (let i = 0; i < W.n; i++) if ((W.air[i] || !air) && hyp(W.x[i] - x, W.y[i] - y) < RAMP_W + m) return true; return false; }
  /** أعلى كوبري من كباري الميدان تحت من يسأل، أو −٩٩ */
  fly(x: number, y: number, o?: { way: Way | null; d: number; i: number; z: number }): number {
    y = mod(y); let best = -99; if (o) o.way = null; if (x < -400 || x > 460 || y < 9060 || y > 9690) return best; const L = this.cells.get((Math.floor(x / 16) + 512) * 1024 + Math.floor(y / 16)); if (!L) return best;
    for (const q of L) { const W = this.ways[q >> 16], i = q & 65535; if (!W.air[i] || W.w !== RAMP_W) continue; const ax = W.x[i], ay = W.y[i], bx = W.x[i + 1] - ax, by = W.y[i + 1] - ay, u0 = ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by), u = clamp(u0, 0, 1), ex = x - ax - bx * u0, ey = y - ay - by * u0, a = Math.sqrt(ex * ex + ey * ey), z = W.z[i] + (W.z[i + 1] - W.z[i]) * u; if (u0 < -.12 || u0 > 1.12 || a > RAMP_W + (o ? 3.4 : .35) || z > this.zq + 1.7 || z < best) continue; best = z; if (o) { o.way = W; o.i = i; o.z = z; o.d = ex * by - ey * bx > 0 ? a : -a; } } return best;
  }
  override height(s: number, d: number): number { return this.ground(d, s); }
  override project(x: number, y: number, _hint = NaN, o: StagePoint = { s: 0, d: 0 }): StagePoint { o.s = y; o.d = x; return o; }
  override sample(s: number, o: CentrePoint = centrePoint()): CentrePoint { o.s = s; o.x = 0; o.y = s; o.z = 0; o.heading = o.curvature = o.slope = o.bank = 0; o.edgeL = o.edgeR = 1e6; o.open = 1; o.lineD = 0; o.lineV = 30; return o; }
  override profile(s: number) { return this.ground(0, s); }
  override toWorld(s: number, d: number, o: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 { o.x = d; o.y = s; o.z = this.ground(d, s); return o; }
  /** على أسفلت أو رصيف؟ برا المدينة رمل */ firm(x: number, y: number): number { if (Math.abs(x - MID) < HALF) return 5; const y0 = mod(y); if (source(x, y, this.src) || (x < WEST + 2 * WIDE && x > WEST - WIDE && (y0 > LOOP - 20 || (y0 > SPLIT && y0 < RING)))) return 5; return eastRoad(x, y); } private readonly src = { x: 0, y: 0 };
  override surface(s: number, d: number, o: SurfacePoint = surfacePoint()): SurfacePoint { o.water = o.patch = 0; const e = this.firm(d, s); o.soft = e > 0 ? 0 : sst(0, 3.5, -e) * (d > 2300 ? 1 : .5); o.dirt = e > 0 ? .05 : 1; return o; }
  /** رخاوة الرمل ٠ … ١: وجه الطعس الواقف وبقع رخوة، والباقي متماسك. نفس loose في desert.wgsl */
  loose(x: number, y: number): number { const k = sst(.12, .5, sands(x, y)), h = taas(x, y); if (k <= 0 && h < .5) return 0; const e = 1.2, s = Math.hypot(this.land(x + e, y) - this.land(x - e, y), this.land(x, y + e) - this.land(x, y - e)) / (2 * e); return Math.min(1, .16 + (.10 + .65 * sst(.26, .52, s)) + .62 * k * patch(x, y)) * Math.max(k, sst(.5, 3, h)); }
  /** قوة الطعوس */ amp(x: number, y: number) { return sands(x, y); } kind(_x: number, _y: number) { return 0; } mood(_x: number, _y: number) { return 0; }
  /** مساحة فاضية: لا شارع ولا مبنى ولا ساحة */
/** أسفل السقف فوق المكان: كوبري أو مظلة المحطة. كبير إذا السماء مفتوحة */
  lid(x: number, y: number, z: number): number {
    if (z < 3 && Math.abs(x - STATION.x) < 18.6 && Math.abs(mod(y) - STATION.y - 8) < 9.1) return 5.4;
    const q = this.zq; this.zq = 1e9; const n = this.near(x, y, this.near2), way = n.way; this.zq = q; return way && way.air[n.i] && n.a < n.w + 2 && n.z > z + 3 ? n.z - 1.6 : 1e9;
  }
  free(x: number, y: number, m = 1) { if (this.city.at(x, y)) return false; if (mod(y) > QUIET[0] && mod(y) < QUIET[1] && Math.abs(x - MID) > HALF + 6) { const n = this.near(x, y); return !n.way || n.a > n.w + m; } if (Math.abs(x - MID) < SERVICE + SERVICE_W + m) return false; const n = this.near(x, y); if (n.way && n.a < n.w + m) return false; for (const [a, b] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) if (this.city.at(x + a, y + b)) return false; return true; }
  /** نقطة على طريق فرعي عند المسافة s، وبُعد d يمينه */
  on(name: string, s: number, d = 0): { x: number; y: number; z: number; h: number } { const W = this.ways.find(w => w.name === name)!; let i = 0, j = W.n - 1; while (j - i > 1) { const m = (i + j) >> 1; if (W.s[m] <= s) i = m; else j = m; } const u = clamp((s - W.s[i]) / Math.max(W.s[j] - W.s[i], 1e-3), 0, 1), h = W.h[i] + Math.atan2(Math.sin(W.h[j] - W.h[i]), Math.cos(W.h[j] - W.h[i])) * u; return { x: W.x[i] + (W.x[j] - W.x[i]) * u + Math.cos(h) * d, y: W.y[i] + (W.y[j] - W.y[i]) * u - Math.sin(h) * d, z: W.z[i] + (W.z[j] - W.z[i]) * u, h }; }
  /** أقرب مكان على أسفلت، للرجوع */
  rescue(x: number, y: number): { x: number; y: number; h: number } { const f = this.foot(x, y), q = this.highway.point(f.s, clamp(f.d, -5.4, 5.4)); let best = Math.abs(f.d), o = { x: q.x, y: q.y + y - mod(y), h: f.h }; for (const W of this.ways) if (W.lanes !== 4) for (let i = 6; i < W.n - 6; i += 3) { const l = hyp(W.x[i] - x, W.y[i] - mod(y)); if (l < best) { best = l; o = { x: W.x[i], y: W.y[i] + y - mod(y), h: W.h[i] }; } } return o; }
  override solidsNear(x: number, y: number, r: number, out: Solid[] = []): Solid[] { const y0 = mod(y), off = y - y0; super.solidsNear(x, y0, r, out); if (off) for (let i = 0; i < out.length; i++) out[i] = { ...out[i], y: out[i].y + off }; return out; }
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

