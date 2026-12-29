/** مقطع شارع واحد ٥١٢ × ١١٥٢ م يتكرر للأبد بالطول والعرض: شارع رئيسي وتقاطعات وشارع خلفي ومبانٍ وحديقة وساحة تفحيط.
 *  كل دورة لها ألوان وارتفاعات وسيارات غير. x = يمين، y = على طول الشارع. الأرض مستوية؛ الانحناء للعرض فقط (render/fold.ts). */
export const TILE = 1152, WIDE = 512, /** عدد الدورات المختلفة قبل ما ترجع نفس السيارات */ TURNS = 8, LOOP = TILE * TURNS, WEST = 0, /** خانة خريطة الظل */ CELL_SHADE = 1, /** خانة خريطة الأرض */ CELL_LAND = 2;
/** وسط الشارع الرئيسي ونصف عرضه */ export const AVE = 256, AVE_W = 14.7, /** الشارع الخلفي على خط التكرار */ BACK_W = 6;
/** الشوارع العرضية داخل المقطع: وسطها ونصف عرضها */
export const CROSS: { name: string; y: number; w: number }[] = [{ name: 'تقاطع ١', y: 0, w: 10 }, { name: 'تقاطع ٢', y: 372, w: 7.4 }, { name: 'تقاطع ٣', y: 796, w: 7.4 }];
/** ساحة التفحيط: وسطها، ونصف طولها، ونصف قطرها */ export const YARD = { x: 128, y: 584, l: 24, r: 40 };
/** الساحة حول المعلم */ export const PLAZA = { x: 372, y: 584, r: 34 };
/** المعالم بالتناوب، بمقاس أصغر حتى لا تلمس الجهة الثانية من العالم */ export const LANDMARK = .62;
export const TOWERS = { kingdom: { x: 372, y: 584, h: 302 }, faisaliah: { x: 372, y: 584, h: 267 }, majdoul: { x: 372, y: 584, h: 244 }, pif: { x: 372, y: 584, h: 300 } };
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, wrap = (v: number, n: number) => v - Math.floor(v / n) * n;
/** المكان داخل المقطع */
export function source(x: number, y: number, o: { x: number; y: number }): boolean { o.x = wrap(x, WIDE); o.y = wrap(y, TILE); return true; }
/** رقم ثابت لكل نسخة من المقطع، ٠ … ١. نفسه في city.wgsl */
export const copyOf = (kx: number, ky: number) => { const v = Math.sin(kx * 12.9898 + wrap(ky, TURNS) * 78.233) * 43758.5453; return v - Math.floor(v); };
/** بُعدك عن أقرب شارع عرضي (سالب = داخله) */ export const crossGap = (y: number) => { let m = 1e9; y = wrap(y, TILE); for (const c of CROSS) { const d = Math.abs(y - c.y); m = Math.min(m, Math.min(d, TILE - d) - c.w); } return m; };
/** كم متر داخل أسفلت أي شارع، سالب برا */
export function road(x: number, y: number): number { x = wrap(x, WIDE); y = wrap(y, TILE); const b = Math.min(x, WIDE - x); return Math.max(AVE_W - Math.abs(x - AVE), BACK_W - b, -crossGap(y), YARD.r - Math.hypot(x - YARD.x, Math.max(Math.abs(y - YARD.y) - YARD.l, 0)), gate(x, y)); }
/** مدخل الساحة من الشارع الرئيسي */ const gate = (x: number, y: number) => Math.min(6 - Math.abs(y - YARD.y), Math.min(x - YARD.x, AVE - x));
/** الحديقة: مستطيل أخضر */ export const PARK = { x0: 286, y0: 818, x1: 398, y1: 950 };
/** kind: ٠ فلل وعمائر، ١ برج زجاج، ٢ تجاري، ٣ قاعدة المعلم، ٥ برج مائل */
export interface Building { p: Float32Array; n: number; h: number; kind: number; seed: number; x0: number; y0: number; x1: number; y1: number }
const CELL = 16;
export class City {
  readonly list: Building[] = []; /** حدائق صغيرة بين المباني: x0 y0 x1 y1 */ readonly gardens: number[][] = []; private grid = new Map<number, number[]>();
  constructor() {
    let s = 11; const rnd = () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; }, pick = (a: number, b: number) => a + (b - a) * rnd();
    const lot = (x0: number, y0: number, x1: number, y1: number, front: number) => {   // front: ٢ على الشارع الرئيسي، ١ صف ثاني، ٠ حي
      if (x1 > PARK.x0 && x0 < PARK.x1 && y1 > PARK.y0 && y0 < PARK.y1) return; const hit = (o: { x: number; y: number }, a: number, b: number) => x1 > o.x - a && x0 < o.x + a && y1 > o.y - b && y0 < o.y + b; if (hit(YARD, YARD.r + 11, YARD.r + YARD.l + 11) || hit(PLAZA, PLAZA.r + 6, PLAZA.r + 6) || x1 > YARD.x && x0 < AVE && y1 > YARD.y - 13 && y0 < YARD.y + 13) return;
      if (rnd() < [.24, .10, .04][front]) { this.gardens.push([x0 + 1, y0 + 1, x1 - 1, y1 - 1]); return; } const w = x1 - x0, d = y1 - y0, q = rnd(), tall = front === 2 ? q > .70 : front === 1 && q > .86, h = tall ? pick(74, 168) : front === 2 ? pick(20, 52) : front === 1 ? pick(13, 34) : pick(8, 17), kind = tall ? rnd() < .62 ? 5 : 1 : front === 2 ? rnd() < .3 ? 1 : 2 : front === 1 ? rnd() < .4 ? 2 : 0 : 0, seed = Math.floor(rnd() * 250); let P: number[];
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, form = rnd(); if (tall) { const r = Math.min(w, d) / 2, a = Math.min(w / 2, r * 1.25), b = Math.min(d / 2, r * 1.25), c = form < .5 ? .30 : 0; P = c ? [cx - a, cy - b * (1 - c), cx - a * (1 - c), cy - b, cx + a * (1 - c), cy - b, cx + a, cy - b * (1 - c), cx + a, cy + b * (1 - c), cx + a * (1 - c), cy + b, cx - a * (1 - c), cy + b, cx - a, cy + b * (1 - c)] : [cx - a, cy - b, cx + a, cy - b, cx + a, cy + b, cx - a, cy + b]; }
      else if (form < .30 && w > 18 && d > 18) { const u = pick(.4, .6), v = pick(.4, .6); P = [x0, y0, x1, y0, x1, y0 + d * v, x0 + w * u, y0 + d * v, x0 + w * u, y1, x0, y1]; if (rnd() < .5) for (let k = 1; k < P.length; k += 2) P[k] = y0 + y1 - P[k]; if (rnd() < .5) for (let k = 0; k < P.length; k += 2) P[k] = x0 + x1 - P[k]; }
      else if (form < .42 && w > 16) { const u = pick(3, 6); P = [x0, y0 + u, x0 + u, y0, x1 - u, y0, x1, y0 + u, x1, y1 - u, x1 - u, y1, x0 + u, y1, x0, y1 - u]; } else P = [x0, y0, x1, y0, x1, y1, x0, y1]; this.add(new Float32Array(P), h, kind, seed);
    };
    const Y = [...CROSS.map(c => [c.y - c.w, c.y + c.w]), [TILE - CROSS[0].w, TILE]]; for (let b = 0; b < CROSS.length; b++) { const a0 = Y[b][1] + 6.5, a1 = Y[b + 1][0] - 6.5; for (const side of [0, 1]) {
      const near = AVE_W + 7.5, far = AVE - BACK_W - 5; let e = near; const deep = [pick(34, 42), pick(30, 38), pick(26, 32), pick(24, 30), pick(26, 32), 60]; for (let c = 0; c < 8 && e < far - 14; c++) { const d = c < 6 ? Math.min(deep[c], far - e) : far - e, last = far - e - d < 16, w = last ? far - e : d; for (let y = a0; y < a1 - 10;) { let l = c === 0 ? pick(24, 44) : c === 1 ? pick(20, 38) : pick(15, 26); if (a1 - y - l < 15) l = a1 - y; const g = c === 0 ? pick(1.2, 4) : pick(1, 3), x0 = e + (c ? 1.6 : pick(0, 3)), x1 = e + w - (c < 2 ? 4 : 2); if (side) lot(AVE + x0, y + g, AVE + x1, y + l - g, c === 0 ? 2 : c === 1 ? 1 : 0); else lot(AVE - x1, y + g, AVE - x0, y + l - g, c === 0 ? 2 : c === 1 ? 1 : 0); y += l; } e += w + (c === 1 ? 7 : c === 3 ? 6 : 0); if (last) break; } } }
    const Q = PLAZA, m = 24; this.add(new Float32Array(Array.from({ length: 12 }, (_, k) => [Q.x + m * Math.cos(k * .5236), Q.y + m * Math.sin(k * .5236)]).flat()), 6.5, 3, 7);
  }
  private add(p: Float32Array, h: number, kind: number, seed: number) { const n = p.length / 2, q: Building = { p, n, h, kind, seed, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; for (let k = 0; k < n; k++) { q.x0 = Math.min(q.x0, p[k * 2]); q.x1 = Math.max(q.x1, p[k * 2]); q.y0 = Math.min(q.y0, p[k * 2 + 1]); q.y1 = Math.max(q.y1, p[k * 2 + 1]); } const id = this.list.push(q) - 1; for (let i = Math.floor((q.x0 - 1) / CELL); i <= Math.floor((q.x1 + 1) / CELL); i++) for (let j = Math.floor((q.y0 - 1) / CELL); j <= Math.floor((q.y1 + 1) / CELL); j++) { const c = i * 4096 + j, l = this.grid.get(c); if (l) l.push(id); else this.grid.set(c, [id]); } }
  private readonly S = { x: 0, y: 0 };
  /** المبنى عند نقطة، أو null */
  at(x: number, y: number): Building | null { source(x, y, this.S); x = this.S.x; y = this.S.y; for (const id of this.grid.get(Math.floor(x / CELL) * 4096 + Math.floor(y / CELL)) ?? []) { const b = this.list[id]; if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue; if (inside(b, x, y)) return b; } return null; }
  /** أقصر طريق للخروج من المبنى: اتجاه ومسافة */
  private readonly O = { x: 0, y: 0, d: 0 };
  push(x: number, y: number): { x: number; y: number; d: number } | null { const b = this.at(x, y); if (!b) return null; x = this.S.x; y = this.S.y; const p = b.p, o = this.O; o.d = 1e9; for (let k = 0; k < b.n; k++) { const j = (k + 1) % b.n, ax = p[k * 2], ay = p[k * 2 + 1], ex = p[j * 2] - ax, ey = p[j * 2 + 1] - ay, l2 = ex * ex + ey * ey, t = clamp(((x - ax) * ex + (y - ay) * ey) / l2, 0, 1), dx = ax + ex * t - x, dy = ay + ey * t - y, l = Math.hypot(dx, dy); if (l < o.d) { o.d = l; const q = Math.sqrt(l2); o.x = ey / q; o.y = -ex / q; if (o.x * dx + o.y * dy < 0) { o.x = -o.x; o.y = -o.y; } } } return o; }
  /** يشوف بينهم مبنى؟ z = ارتفاع العين */
  blocked(ax: number, ay: number, bx: number, by: number, z = 1.5): boolean { const l = Math.hypot(bx - ax, by - ay), n = Math.ceil(l / 2.5); for (let i = 1; i < n; i++) { const t = i / n, b = this.at(ax + (bx - ax) * t, ay + (by - ay) * t); if (b && b.h > z) return true; } return false; }
  /** كم تقدر الكاميرا تبعد عن السيارة قبل ما يدخل بينهم مبنى: ٠ … ١ */
  reach(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number { const l = Math.hypot(bx - ax, by - ay), n = Math.ceil(l / .45); for (let i = 1; i <= n + 1; i++) { const t = i / n, b = this.at(ax + (bx - ax) * t, ay + (by - ay) * t); if (b && b.h > az + (bz - az) * t) return Math.max(0, (i - 2.2) / n); } return 1; }
  /** خريطة الأرض، خانة ٢ م: داخل الشارع، الحديقة، المبنى، المواقف (±٨ م حول ١٢٧) */
  land(): Uint8Array { const S = CELL_LAND, W = WIDE / S, H = TILE / S, o = new Uint8Array(W * H * 4), code = (d: number) => Math.round(127.5 + clamp(d / 8, -1, 1) * 127.5); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = (i + .5) * S, y = (j + .5) * S, k = (j * W + i) * 4; o[k] = code(road(x, y)); let g = Math.min(x - PARK.x0, PARK.x1 - x, y - PARK.y0, PARK.y1 - y); for (const q of this.gardens) if (x > q[0] - 8 && x < q[2] + 8 && y > q[1] - 8 && y < q[3] + 8) g = Math.max(g, Math.min(x - q[0], q[2] - x, y - q[1], q[3] - y)); o[k + 1] = code(g); let b = -8; for (let r = 0; r < 4 && b < 0; r++) for (const [u, v] of r ? [[r * 2, 0], [-r * 2, 0], [0, r * 2], [0, -r * 2]] : [[0, 0]]) if (this.at(x + u, y + v)) { b = r ? -r * 2 + 1 : 2; break; } o[k + 2] = code(b); o[k + 3] = 0; } return o; }
  /** ظل المباني على الأرض، خانة ١ م، يلف على المقطع */
  shadows(az: number, el: number): Uint8Array {
    const W = WIDE, H = TILE, A = new Uint8Array(W * H).fill(255), run = 1 / Math.tan(Math.max(el, .08)), sx = -Math.sin(az) * run, sy = -Math.cos(az) * run, X = new Float32Array(64);
    const fill = (P: number[][]) => { let lo = 1e9, hi = -1e9; for (const q of P) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); } for (let j = Math.ceil(lo - .5); j <= hi - .5; j++) { const yy = j + .5; let n = 0; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length]; if (a[1] <= yy !== b[1] <= yy) X[n++] = a[0] + (b[0] - a[0]) * (yy - a[1]) / (b[1] - a[1]); } if (n < 2) continue; let x0 = 1e9, x1 = -1e9; for (let k = 0; k < n; k++) { x0 = Math.min(x0, X[k]); x1 = Math.max(x1, X[k]); } const row = wrap(j, H) * W; for (let i = Math.round(x0); i < x1; i++) A[row + wrap(i, W)] = 60; } };
    for (const b of this.list) { const h = Math.min(b.h, 120); for (let k = 0; k < b.n; k++) { const j = (k + 1) % b.n, a = [b.p[k * 2], b.p[k * 2 + 1]], c = [b.p[j * 2], b.p[j * 2 + 1]]; fill(hull([a, c, [c[0] + sx * h, c[1] + sy * h], [a[0] + sx * h, a[1] + sy * h]])); } }
    const o = A.slice(); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (const [u, v, w] of [[0, 0, 2], [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1]]) s += A[wrap(j + v, H) * W + wrap(i + u, W)] * w; o[j * W + i] = s / 6; } return o;
  }
}
function hull(P: number[][]): number[][] { P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), L: number[][] = [], U: number[][] = []; for (const p of P) { while (L.length > 1 && c(L[L.length - 2], L[L.length - 1], p) <= 0) L.pop(); L.push(p); } for (const p of [...P].reverse()) { while (U.length > 1 && c(U[U.length - 2], U[U.length - 1], p) <= 0) U.pop(); U.push(p); } L.pop(); U.pop(); return [...L, ...U]; }
function inside(b: Building, x: number, y: number): boolean { let c = false; const p = b.p; for (let i = 0, j = b.n - 1; i < b.n; j = i++) { const yi = p[i * 2 + 1], yj = p[j * 2 + 1]; if (yi > y !== yj > y && x < (p[j * 2] - p[i * 2]) * (y - yi) / (yj - yi) + p[i * 2]) c = !c; } return c; }
