/** عالم الرمل: كثبان تتكرر كل ١٠٢٤ مترًا مصنوعة بالحساب عند الفتح، وفوقها عند الحاجة خط سريع. نفس دوال Track، فتقود عليه الفيزياء والكاميرات كما هي. بدون متصفح أيضًا (Node). */
import { BLEND, DUNES, FLAT, LANE, MAP, OTHER, OURS, ROAD, WORLD } from '../map.ts';
import { centrePoint, surfacePoint, Track, type CentrePoint, type Solid, type StagePoint, type SurfacePoint, type Vec3 } from './track.ts';

export const N = 1024, CELL = 1, SIZE = N * CELL; const M = N - 1, TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, sst = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** ضجيج ناعم −1 … 1 يتكرر كل p خلية */
function noise(p: number, seed: number) {
  const v = new Float32Array(p * p); let h = seed * 7919 + 13; for (let i = 0; i < v.length; i++) { h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; h ^= h >>> 12; v[i] = ((h >>> 0) / 4294967295) * 2 - 1; }
  return (x: number, y: number) => { x = x * p / N; y = y * p / N; const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * a * (a * (a * 6 - 15) + 10), w = b * b * b * (b * (b * 6 - 15) + 10), i0 = ((i % p) + p) % p, i1 = (i0 + 1) % p, j0 = (((j % p) + p) % p) * p, j1 = ((((j + 1) % p) + p) % p) * p; return (v[j0 + i0] * (1 - u) + v[j0 + i1] * u) * (1 - w) + (v[j1 + i0] * (1 - u) + v[j1 + i1] * u) * w; };
}
/** مقطع الطعس: يطلع بهدوء من جهة الريح حتى الحافة، ثم ينزل على زاوية انهيال الرمل */
const WIND = .70, wave = (t: number) => { t -= Math.floor(t); if (t < WIND) { const s = t / WIND; return s * s * (.45 + .55 * (3 - 2 * s) * .9 + .055); } const q = (t - WIND) / (1 - WIND); return Math.pow(1 - q, 1.12); };

function dunes(): Float32Array {
  const h = new Float32Array(N * N), a = noise(4, 3), b = noise(9, 5), c = noise(5, 11), e = noise(6, 17), f = noise(40, 23), g = noise(13, 29), big = DUNES;
  const p1 = new Float32Array(N * N), p2 = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N, w = a(i, j) * .62 + b(i, j) * .20; p1[j * N + i] = 7 * u + 2 * v + w * 1.0; p2[j * N + i] = 3 * u - 10 * v + w * 1.8 + .3; }
  // قمم كبيرة: «الطعس»
  const peaks = big ? [[250, 700, 22, 125], [760, 250, 19, 110], [820, 800, 25, 135], [300, 250, 15, 95]] : [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const m = sst(-.75, .55, c(i, j)), m2 = sst(-.5, .8, e(i, j)), o = j * N + i, tall = (q: Float32Array, whole: number, z: number, most: number) => { const d = (x: number) => x - Math.round(x), px = d(q[j * N + ((i + 3) & M)] - q[j * N + ((i - 3) & M)]), py = d(q[((j + 3) & M) * N + i] - q[((j - 3) & M) * N + i]); return Math.min(z, whole * most * (1 - WIND) / (Math.hypot(px, py) / 6 + 1e-5)); };
    // موجة مضغوطة تكون أقصر، حتى لا يزيد الميل عن زاوية انهيال الرمل
    let z = wave(p1[o]) * tall(p1, 1, big ? 4 + 19 * m : .8 + 5.2 * m, .60) + wave(p2[o]) * tall(p2, 1, big ? .8 + 4.6 * m2 : .4 + 1.6 * m2, .24) + f(i, j) * .13 + g(i, j) * (big ? .9 : .5);
    for (const [px, py, k, r] of peaks) { let dx = i - px, dy = j - py; dx -= Math.round(dx / N) * N; dy -= Math.round(dy / N) * N; const q = Math.hypot(dx * (dx > 0 ? 1.45 : .8), dy * .85) / r; if (q < 1) { const s = 1 - q; z += k * s * s * (3 - 2 * s); } }
    if (big && !WORLD) { const dx = i > N / 2 ? i - N : i, dy = j > N / 2 ? j - N : j, r = Math.hypot(dx, dy); z = 1.2 + (z - 1.2) * (.10 + .90 * sst(22, 115, r)); }
    h[j * N + i] = z;
  }
  // الحواف تستدير قليلًا حتى ما تعلق السيارة عليها
  const t = new Float32Array(N * N), K = [.06, .24, .40, .24, .06]; for (let pass = 0; pass < 2; pass++) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0; for (let k = -2; k < 3; k++) s += h[j * N + ((i + k) & M)] * K[k + 2]; t[j * N + i] = s; } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0; for (let k = -2; k < 3; k++) s += t[((j + k) & M) * N + i] * K[k + 2]; h[j * N + i] = s; } }
  return h;
}

/** خط الطريق كل ٤ أمتار، من ١٦٠٠ م قبل البداية إلى ١٦٠٠ م بعد النهاية */
export const LINE_DS = 4, LINE_BACK = 1600; const LINE_N = Math.round((MAP.length + 2 * LINE_BACK) / LINE_DS) + 1;
export interface Flag { x: number; y: number; z: number }

export class DesertTrack {
  readonly meta = { length: MAP.length, ds: LINE_DS, n: LINE_N, halfWidth: 7, jump: 0, solidTypes: ['sign'], solidInfo: [{ name: 'post', kind: 'breaks', mass: 30 }] } as unknown as Track['meta'];
  readonly runMeta = null; readonly runTime = 0; readonly length = MAP.length; readonly solids: Solid[] = []; readonly tile: Float32Array; readonly flags: Flag[] = [];
  /** x, y, z, heading لكل نقطة من خط الطريق */
  readonly line = new Float32Array(LINE_N * 4);
  constructor() {
    this.tile = dunes(); let x = 0, y = 0; const L = this.line, bend = (s: number) => ROAD ? .30 * Math.sin((s - 260) / 610) * sst(120, 620, Math.abs(s)) + .10 * Math.sin(s / 233) * sst(120, 620, Math.abs(s)) : 0, rise = (s: number) => ROAD ? 5.2 * Math.sin(s / 290) + 3 * Math.sin(s / 131 + 1) + 6 : 0, i0 = LINE_BACK / LINE_DS;
    if (ROAD) { for (const dir of [1, -1]) { x = y = 0; for (let i = i0; i >= 0 && i < LINE_N; i += dir) { const s = (i - i0) * LINE_DS, h = bend(s), o = i * 4; L[o] = x; L[o + 1] = y; L[o + 2] = rise(s); L[o + 3] = h; const m = bend(s + dir * LINE_DS / 2); x += Math.sin(m) * LINE_DS * dir; y += Math.cos(m) * LINE_DS * dir; } } }
    else for (let i = 0; i < LINE_N; i++) { L[i * 4 + 1] = (i - i0) * LINE_DS - MAP.start; }
    if (DUNES && !WORLD) this.plant(); (Track as { last: Track | null }).last = this.as;
  }
  get as() { return this as unknown as Track; }
  /** أعلام على أعلى الطعوس حول المخيم، بترتيب دائرة */
  private plant() {
    const t = this.tile, all: { x: number; y: number; z: number }[] = []; for (let j = 0; j < N; j += 4) for (let i = 0; i < N; i += 4) { const z = t[j * N + i], x = i > N / 2 ? i - N : i, y = j > N / 2 ? j - N : j, r = Math.hypot(x, y); if (r < 130 || r > 470 || z < 12) continue; let top = true; for (let q = -3; q < 4 && top; q++) for (let p = -3; p < 4; p++) if (t[((j + q * 5) & M) * N + ((i + p * 5) & M)] > z + 1e-4) { top = false; break; } if (top) all.push({ x, y, z }); }
    all.sort((a, b) => b.z - a.z); const out: typeof all = []; for (const q of all) { if (out.length < 6 && out.every(o => Math.hypot(o.x - q.x, o.y - q.y) > 170)) out.push(q); } out.sort((a, b) => Math.atan2(a.x, a.y) - Math.atan2(b.x, b.y)); this.flags.push(...out.map(q => ({ ...q, z: this.ground(q.x, q.y) })));
  }

  // ---------------------------------------------------------------- الخط
  private at(s: number) { return clamp(s / LINE_DS + LINE_BACK / LINE_DS, 0, LINE_N - 1.000001); }
  sample(s: number, o: CentrePoint = centrePoint()): CentrePoint {
    const f = this.at(s), i = Math.floor(f), u = f - i, a = i * 4, b = a + 4, L = this.line; o.s = s; o.x = L[a] + (L[b] - L[a]) * u; o.y = L[a + 1] + (L[b + 1] - L[a + 1]) * u; o.z = L[a + 2] + (L[b + 2] - L[a + 2]) * u; o.heading = L[a + 3] + (L[b + 3] - L[a + 3]) * u; o.curvature = (L[b + 3] - L[a + 3]) / LINE_DS; o.slope = (L[b + 2] - L[a + 2]) / LINE_DS; o.bank = 0; o.edgeL = ROAD ? -OURS[0] : 1e6; o.edgeR = ROAD ? OURS[1] : 1e6; o.open = 1; o.lineD = ROAD ? LANE : 0; o.lineV = 30; if (!ROAD) o.z = this.ground(o.x, o.y); return o;
  }
  private P = centrePoint();
  profile(s: number) { return this.sample(s, this.P).z; }
  toWorld(s: number, d: number, o: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 { const p = this.sample(s, this.P), h = p.heading; o.x = p.x + Math.cos(h) * d; o.y = p.y - Math.sin(h) * d; o.z = this.height(s, d); return o; }
  project(x: number, y: number, hint = NaN, o: StagePoint = { s: 0, d: 0 }): StagePoint {
    if (!ROAD) { o.s = y + MAP.start; o.d = x; return o; } const L = this.line; let s = hint; if (!(s === s) || Math.abs(L[Math.floor(this.at(s)) * 4 + 1] - y) > 80) { let lo = 0, hi = LINE_N - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m * 4 + 1] <= y) lo = m; else hi = m; } s = lo * LINE_DS - LINE_BACK; }
    let d = 0; for (let k = 0; k < 8; k++) { const f = this.at(s), i = Math.floor(f), u = f - i, a = i * 4, h = L[a + 3] + (L[a + 7] - L[a + 3]) * u, sn = Math.sin(h), cs = Math.cos(h), px = x - (L[a] + (L[a + 4] - L[a]) * u), py = y - (L[a + 1] + (L[a + 5] - L[a + 1]) * u), al = px * sn + py * cs, q = 1 - d * (L[a + 7] - L[a + 3]) / LINE_DS; d = px * cs - py * sn; s += al / Math.max(q, .3); if (Math.abs(al) < 1e-6) break; } o.s = s; o.d = d; return o;
  }

  // ---------------------------------------------------------------- الأرض
  /** ارتفاع الرمل وحده: منحنى ناعم على ٣×٣ خلايا، نفسه في desert.wgsl */
  dune(x: number, y: number): number {
    const t = this.tile, fx = x / CELL, fy = y / CELL, i = Math.floor(fx + .5), j = Math.floor(fy + .5), a = fx - i, b = fy - j, x0 = .5 * (.5 - a) * (.5 - a), x1 = .75 - a * a, x2 = .5 * (.5 + a) * (.5 + a), y0 = .5 * (.5 - b) * (.5 - b), y1 = .75 - b * b, y2 = .5 * (.5 + b) * (.5 + b), i0 = (i - 1) & M, i1 = i & M, i2 = (i + 1) & M, r0 = ((j - 1) & M) * N, r1 = (j & M) * N, r2 = ((j + 1) & M) * N;
    return (t[r0 + i0] * x0 + t[r0 + i1] * x1 + t[r0 + i2] * x2) * y0 + (t[r1 + i0] * x0 + t[r1 + i1] * x1 + t[r1 + i2] * x2) * y1 + (t[r2 + i0] * x0 + t[r2 + i1] * x1 + t[r2 + i2] * x2) * y2;
  }
  private over(d: number) { return Math.max(FLAT[0] - d, d - FLAT[1], 0); }
  private S: StagePoint = { s: 0, d: 0 };
  ground(x: number, y: number): number { if (!ROAD) return this.dune(x, y); const q = this.project(x, y, NaN, this.S); return this.height(q.s, q.d); }
  height(s: number, d: number): number {
    if (!ROAD) return this.dune(d, s - MAP.start); const f = this.at(s), i = Math.floor(f), u = f - i, a = i * 4, L = this.line, z = L[a + 2] + (L[a + 6] - L[a + 2]) * u, e = this.over(d); if (e <= 0) { const m = d < OURS[0] - .3 && d > OTHER + -OURS[0] + .3; return m ? z - .10 : z; }
    const h = L[a + 3] + (L[a + 7] - L[a + 3]) * u, x = L[a] + (L[a + 4] - L[a]) * u + Math.cos(h) * d, y = L[a + 1] + (L[a + 5] - L[a + 1]) * u - Math.sin(h) * d; return z - .9 * sst(0, 7, e) + this.dune(x, y) * sst(3, BLEND, e);
  }
  normal(s: number, d: number, o: Vec3 = { x: 0, y: 0, z: 1 }, e = .09): Vec3 { const h = this.sample(s, this.P).heading, sn = Math.sin(h), cs = Math.cos(h), gs = (this.height(s + e, d) - this.height(s - e, d)) / (2 * e), gd = (this.height(s, d + e) - this.height(s, d - e)) / (2 * e), nx = -(gs * sn + gd * cs), ny = -(gs * cs - gd * sn), l = 1 / Math.sqrt(nx * nx + ny * ny + 1); o.x = nx * l; o.y = ny * l; o.z = l; return o; }
  surface(s: number, d: number, o: SurfacePoint = surfacePoint()): SurfacePoint {
    o.water = o.patch = 0; if (!ROAD) { o.soft = 1; o.dirt = 1; return o; } const a = Math.max(OURS[0] - d, d - OURS[1]), m = 2 * OTHER / 2 - d, b = Math.max(OURS[0] - m, m - OURS[1]), e = Math.min(a, b); o.soft = sst(0, 3.5, e); o.dirt = e > 0 ? 1 : .04 + .3 * sst(-.8, 0, e); return o;
  }

  // ---------------------------------------------------------------- أشياء تصطدم بها
  private grid = new Map<number, Solid[]>();
  addSolid(x: number, y: number, r: number, height: number, type: string, kind: Solid['kind'], mass: number) { const q: Solid = { index: this.solids.length, x, y, r, top: this.ground(x, y) + height, type, kind, mass }; this.solids.push(q); const k = Math.floor(x / 16) * 65536 + Math.floor(y / 16), c = this.grid.get(k); if (c) c.push(q); else this.grid.set(k, [q]); return q; }
  solidsNear(x: number, y: number, r: number, out: Solid[] = []): Solid[] { out.length = 0; const R = r + 3; for (let i = Math.floor((x - R) / 16); i <= Math.floor((x + R) / 16); i++) for (let j = Math.floor((y - R) / 16); j <= Math.floor((y + R) / 16); j++) for (const q of this.grid.get(i * 65536 + j) ?? []) { const dx = q.x - x, dy = q.y - y, l = r + q.r; if (dx * dx + dy * dy < l * l) out.push(q); } return out; }

  // ---------------------------------------------------------------- لا يوجد فيلم هنا
  runAt(_t: number, o: unknown = {}) { return o; } runTimeAt() { return 0; } runAtS(_s: number, o: unknown = {}) { return o; }

  /** لكل خلية: ميل الأرض في x و y، وكم يصلها من الشمس، وكم ترى من السماء. نصف دقة (float16) مع كل المستويات الأصغر. */
  /** ظل الشمس على الطعوس: خط ارتفاع الظل يمشي بعكس الشمس وينزل بميلها. ١ = شمس */
  shadow(el = MAP.sunElevation): Float32Array {
    const t = this.tile, out = new Float32Array(N * N), sx = Math.sin(MAP.sunAzimuth), sy = Math.cos(MAP.sunAzimuth), tan = Math.tan(el), alongX = Math.abs(sx) >= Math.abs(sy), main = alongX ? sx : sy, side = (alongX ? sy : sx) / Math.abs(main), drop = tan * CELL / Math.abs(main), way = main > 0 ? -1 : 1, at = (k: number, q: number) => alongX ? (q & M) * N + (k & M) : (k & M) * N + (q & M); let last = new Float32Array(N).fill(-1e3), now = new Float32Array(N);
    for (let k = 0; k < N * 2; k++) { const c = way > 0 ? k : -k; for (let q = 0; q < N; q++) { const p = q + side, i = Math.floor(p), u = p - i, sh = last[i & M] * (1 - u) + last[(i + 1) & M] * u - drop, o = at(c, q), h = t[o]; if (k >= N) out[o] = 1 - sst(-.05, .55, sh - h); now[q] = Math.max(h, sh); } [last, now] = [now, last]; } return out;
  }
  field(): Uint16Array[] {
    const t = this.tile, F = new Float32Array(N * N * 4), sun = this.shadow(); for (let o = 0; o < N * N; o++) F[o * 4 + 2] = sun[o];
    // السماء المكشوفة: مقارنة بمتوسط ما حولها
    const wide = blur(t, 14); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i; F[o * 4] = (t[j * N + ((i + 1) & M)] - t[j * N + ((i - 1) & M)]) / (2 * CELL); F[o * 4 + 1] = (t[((j + 1) & M) * N + i] - t[((j - 1) & M) * N + i]) / (2 * CELL); F[o * 4 + 3] = clamp(.90 + (t[o] - wide[o]) * .085, .42, 1.12); }
    const out: Uint16Array[] = []; let a = F, n = N; for (;;) { out.push(half(a)); if (n === 1) break; const m = n >> 1, b = new Float32Array(m * m * 4); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) for (let c = 0; c < 4; c++) b[(j * m + i) * 4 + c] = (a[((2 * j) * n + 2 * i) * 4 + c] + a[((2 * j) * n + 2 * i + 1) * 4 + c] + a[((2 * j + 1) * n + 2 * i) * 4 + c] + a[((2 * j + 1) * n + 2 * i + 1) * 4 + c]) / 4; a = b; n = m; } return out;
  }
}
/** متوسط متحرك دائري مرتين */
function blur(a: Float32Array, r: number): Float32Array { let s = a; for (let p = 0; p < 2; p++) for (const row of [true, false]) { const o = new Float32Array(N * N), at = (k: number, q: number) => row ? q * N + (k & M) : (k & M) * N + q; for (let q = 0; q < N; q++) { let m = 0; for (let k = -r; k <= r; k++) m += s[at(k, q)]; for (let k = 0; k < N; k++) { o[at(k, q)] = m / (2 * r + 1); m += s[at(k + r + 1, q)] - s[at(k - r, q)]; } } s = o; } return s; }
export function half(a: Float32Array): Uint16Array { const u = new Uint32Array(a.buffer, a.byteOffset, a.length), o = new Uint16Array(a.length); for (let i = 0; i < u.length; i++) { const x = u[i], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112; o[i] = e <= 0 ? s : e >= 31 ? s | 0x7bff : s | e << 10 | x >>> 13 & 1023; } return o; }
