/** ما يخص العالم المفتوح في الرسم: خرائط الأرض، شريط الطرق الفرعية والكوبري، والأشجار مع ظلها على الطريق. */
import { bufferOf } from '../core/gpu';
import { WALL } from '../map';
import type { Loader } from '../core/loader';
import { EDGE, edgeOf, GX, GY, highwayX, JUNCTION, PERIOD, type Way, type World } from '../world/world';

export interface Tree { x: number; y: number; z: number; yaw: number; size: number; kind: number }
export const TREE_NAMES = ['tree_palm', 'tree_athl', 'tree_sidr'];
const SX = 120, SY = 1500, SW = 768, SH = 3072;
export class OpenWorld {
  readonly trees: Tree[] = []; readonly boxes = new Map<number, Tree[]>(); shade!: Uint8Array; base!: GPUTexture; zone!: GPUTexture; shadeTex!: GPUTexture; treeTex!: GPUTexture; roadVb!: GPUBuffer; roadIb!: GPUBuffer; roadN = 0;
  constructor(private W: World) { this.plant(); }

  /** الأشجار: صفوف أثل على جانبي الطريق الزراعي، بساتين نخل، وسدر متفرق */
  private plant() {
    const W = this.W, farm = W.ways.find(w => w.name === 'farm')!, L = farm.s[farm.n - 1]; let seed = 9; const rnd = () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; };
    const free = (x: number, y: number, m: number) => { const n = W.near(x, y); if (n.way && n.a < n.w + m) return false; return Math.abs(W.foot(x, y).d - WALL) > 34; }, put = (x: number, y: number, kind: number, size: number, solid = true) => { if (!free(x, y, 4.2)) return; const t = { x, y, z: W.ground(x, y) - .06, yaw: rnd() * 6.28, size, kind }; this.trees.push(t); if (solid) W.addSolid(x, y, [.26, .32, .22][kind] * size, 4, 'tree', 'fixed', 4000); };
    for (let s = 250; s < L - 430; s += 7.5) for (const e of [-1, 1]) { const part = Math.floor(s / 260) % 4, u = (s % 260) / 260; if (u < .06 || rnd() < .10) continue; const d = e * (13 + 1.6 * rnd()), p = W.on('farm', s + 2.4 * (rnd() - .5), d); if (part === (e > 0 ? 1 : 3)) { if (Math.round(s / 7.5) % 2) put(p.x, p.y, 0, .92 + .24 * rnd()); } else if (part === 2 && e > 0) { if (rnd() < .3) put(p.x, p.y, 2, .9 + .5 * rnd()); } else put(p.x, p.y, rnd() < .86 ? 1 : 2, .95 + .55 * rnd()); }
    // صف ثانٍ أكثف خلفه في بعض المقاطع: ممر مظلل
    for (let s = 700; s < 1500; s += 8) for (const e of [-1, 1]) { const p = W.on('farm', s, e * (18.6 + 3 * rnd())); put(p.x, p.y, rnd() < .7 ? 1 : 2, 1.1 + .5 * rnd(), false); }
    for (const [s, side] of [[430, 1], [1750, -1], [2350, 1], [2900, -1]]) { const c = W.on('farm', s, side * 74); for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (rnd() > .08) put(c.x + a * 9 + rnd(), c.y + b * 9 + rnd(), 0, .85 + .3 * rnd()); }
    for (let k = 0; k < 90; k++) { const p = W.on('farm', 200 + rnd() * (L - 700), (rnd() < .5 ? -1 : 1) * (30 + 170 * rnd())); put(p.x, p.y, rnd() < .5 ? 2 : rnd() < .5 ? 1 : 0, .9 + .6 * rnd()); }
    // حول التقاطع وعلى أطراف النفود: طلح متفرق
    for (let k = 0; k < 40; k++) { const x = highwayX(JUNCTION) + (rnd() - .5) * 700, y = JUNCTION + (rnd() - .5) * 700; put(x, y, 2, .7 + .5 * rnd()); }
    for (const t of this.trees) { const k = Math.floor(t.x / 64) * 4096 + Math.floor(t.y / 64), l = this.boxes.get(k); if (l) l.push(t); else this.boxes.set(k, [t]); }
  }

  /** ظل الأشجار مرسوم على خريطة ١ م؛ تقرؤه الأرض، والسيارة تحته تنوّر وتظلّم */
  private shadows(az: number, el: number): Uint8Array {
    const A = new Float32Array(SW * SH).fill(1), dx = -Math.sin(az), dy = -Math.cos(az), run = Math.min(1 / Math.tan(el), 3.2); let r = 7; const rnd = () => { r = Math.imul(r ^ r >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((r ^ r >>> 13) >>> 0) / 4294967296; };
    const blot = (x: number, y: number, a: number, b: number, k: number) => { const m = Math.ceil(Math.max(a, b)), X = x - SX, Y = y - SY; for (let j = Math.floor(Y - m); j <= Y + m; j++) for (let i = Math.floor(X - m); i <= X + m; i++) { if (i < 0 || j < 0 || i >= SW || j >= SH) continue; const ex = i + .5 - X, ey = j + .5 - Y, u = (ex * dx + ey * dy) / a, v = (ex * dy - ey * dx) / b, q = u * u + v * v; if (q < 1) A[j * SW + i] *= 1 - k * (1 - q) * (1 - q * .4); } };
    for (const t of this.trees) { const h = [8.6, 4.6, 4.4][t.kind] * t.size, w = [3.3, 3.0, 2.5][t.kind] * t.size; for (let q = 0; q < (t.kind ? 9 : 6); q++) { const o = (rnd() - .5) * w * 1.5, e = h * (1 + (rnd() - .5) * (t.kind ? .7 : .22)) * run; blot(t.x + dx * e + dy * o, t.y + dy * e - dx * o, 1.7 * run * .7 + 1, 1.5, .62); } for (let s = 0; s < h * run; s += 1.1) blot(t.x + dx * s, t.y + dy * s, 1.3, .75, .55); }
    const o = new Uint8Array(SW * SH); for (let i = 0; i < o.length; i++) o[i] = Math.round(255 * Math.max(.12, A[i])); return o;
  }
  /** ظل الشجر عند نقطة: متوسط صغير بحجم السيارة */
  shadeAt(x: number, y: number): number { const X = x - SX, Y = y - Math.floor(y / PERIOD) * PERIOD - SY; let s = 0; for (const [a, b] of [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.4], [0, -1.4]]) { const i = Math.floor(X + a), j = Math.floor(Y + b); s += i < 0 || j < 0 || i >= SW || j >= SH ? 255 : this.shade[j * SW + i]; } return s / 1275; }

  async load(d: GPUDevice, loader: Loader, az: number, el: number) {
    const W = this.W, tex = (w: number, h: number, format: GPUTextureFormat, data: ArrayBufferView, row: number, label: string) => { const t = d.createTexture({ label, size: [w, h], format, usage: 6 }); d.queue.writeTexture({ texture: t }, data as BufferSource, { bytesPerRow: row }, [w, h]); return t; };
    this.base = tex(GX, GY, 'rg16float', W.baseHalf(), GX * 4, 'world base'); this.zone = tex(GX / 2, GY / 2, 'rgba8unorm', W.zone, GX * 2, 'world zones'); this.shade = this.shadows(az, el); this.shadeTex = tex(SW, SH, 'r8unorm', this.shade, SW, 'tree shade');
    const img = await createImageBitmap(new Blob([await loader.bytes('desert/trees.webp') as BlobPart], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = this.treeTex = d.createTexture({ label: 'trees', size: [img.width, img.height], format: 'rgba8unorm', mipLevelCount: 6, usage: 4 | 2 | 16 }); let from: ImageBitmap | null = img;
    for (let m = 0; m < 6; m++) { d.queue.copyExternalImageToTexture({ source: from! }, { texture: t, mipLevel: m, premultipliedAlpha: false }, [img.width >> m, img.height >> m]); from = m < 5 ? await createImageBitmap(img, { resizeWidth: img.width >> (m + 1), resizeHeight: img.height >> (m + 1), resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) : null; }
    this.ribbons(d);
  }

  /** الطرق على ارتفاع الأرض الحقيقي عشان الكفرات ما تغوص فيها. ترتيبها فوق بعض (id) يصير في العمق داخل road_vertex، لا برفع الأسفلت */
  private ribbons(d: GPUDevice) {
    // فوق أسفلت طريق ثاني؟ هناك تختفي الخطوط والحصى، فالتقاطع يطلع نظيف
    const lap = (w: Way, x: number, y: number) => { let m = 9; for (const o of this.W.ways) if (o !== w) for (let i = 0; i < o.n; i++) if (!o.air[i]) { const l = Math.hypot(o.x[i] - x, o.y[i] - y) - o.ww[i]; if (l < m) m = l; } return m < -.3 ? 1 : m > .9 ? 0 : (.9 - m) / 1.2; };
    const W = this.W, V: number[] = [], I: number[] = []; let id = 0; for (const w of W.ways) { const mid = w.y[w.n >> 1];
      if (w.lanes === 4) {   // ساحة: حلقات حول خط الوسط
        id++; const e = w.n - 1, rim: [number, number][] = []; for (let k = 0; k <= 36; k++) rim.push([e, k / 36 * Math.PI]); for (let i = e - 1; i > 0; i--) rim.push([i, Math.PI]); for (let k = 0; k <= 36; k++) rim.push([0, Math.PI + k / 36 * Math.PI]); for (let i = 1; i < e; i++) rim.push([i, 0]);
        const N = rim.length, rings = [0, .08, .17, .25, .33, .42, .5, .58, .67, .75, .83, .92, 1, 1 + EDGE * .5 / w.w, 1 + EDGE / w.w], base = V.length / 12; for (const q of rings) for (let k = 0; k < N; k++) { const [end, a] = rim[k], h = w.h[end], r = q * w.w, x = w.x[end] + Math.cos(a) * Math.cos(h) * r + Math.sin(a) * Math.sin(h) * r, y = w.y[end] - Math.cos(a) * Math.sin(h) * r + Math.sin(a) * Math.cos(h) * r, z = W.ground(x, y) + (q > 1 ? .012 : .003); V.push(x, y, z, r, k / N * Math.PI * 2 * w.w, w.w, 4, 0, 0, 1, 2 * id, mid); }
        for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < N; k++) { const a = base + r * N + k, b = base + r * N + (k + 1) % N; I.push(a, a + N, b, b, a + N, b + N); } continue;
      }
      const kind = w.name === 'nafud' ? 3 : w.lanes, L = w.s[w.n - 1], base = V.length / 12, wide = w.name === 'in' || w.name === 'out', cuts = wide ? Array.from({ length: 21 }, (_, k) => k / 10 - 1) : [-1, -.5, 0, .5, 1], NC = cuts.length + 4; id++;
      for (let i = 0; i < w.n; i++) { const cs = Math.cos(w.h[i]), sn = Math.sin(w.h[i]), a = Math.max(0, i - 1), b = Math.min(w.n - 1, i + 1), slope = (w.z[b] - w.z[a]) / Math.max(w.s[b] - w.s[a], .1), l = 1 / Math.hypot(slope, 1); const ww = w.ww[i], ed = edgeOf(ww); for (const c0 of [-(ww + ed), -(ww + ed * .5), ...cuts.map(k => k * ww), ww + ed * .5, ww + ed]) { const c = w.air[i] ? Math.max(-(ww + .7), Math.min(ww + .7, c0)) : c0, x = w.x[i] + cs * c, y = w.y[i] - sn * c, z = (Math.abs(c) <= ww + .71 && (w.air[i] || Math.abs(c) <= ww) && w.name !== 'in' && w.name !== 'out' ? w.z[i] : W.ground(x, y)) + .003; V.push(x, y, z, c, w.s[i] - L, ww, kind, -slope * sn * l, -slope * cs * l, l, (w.air[i] ? 0 : lap(w, x, y)) + 2 * id, mid); } if (i) for (let k = 0; k < NC - 1; k++) { const p = base + i * NC + k, q = p - NC; I.push(q, q + 1, p, q + 1, p + 1, p); } }
      // جوانب الكوبري وبطنه
      const deck = [...w.air.keys()].filter(i => w.air[i]); if (deck.length) { const a = deck[0] - 1, b = deck[deck.length - 1] + 1; for (const e of [-1, 1]) { const o = V.length / 12; for (let i = a; i <= b; i++) { const cs = Math.cos(w.h[i]), sn = Math.sin(w.h[i]), c = e * (w.w + .7), x = w.x[i] + cs * c, y = w.y[i] - sn * c; V.push(x, y, w.z[i] + .02, c, w.s[i], w.w, 10, cs * e, -sn * e, 0, 0, mid, x, y, w.z[i] - 1.25, c, w.s[i], w.w, 10, cs * e, -sn * e, 0, 0, mid); if (i > a) { const p = o + (i - a) * 2; I.push(p - 2, p - 1, p, p - 1, p + 1, p); } } } const o = V.length / 12; for (let i = a; i <= b; i++) { const cs = Math.cos(w.h[i]), sn = Math.sin(w.h[i]); for (const e of [-1, 1]) { const c = e * (w.w + .7); V.push(w.x[i] + cs * c, w.y[i] - sn * c, w.z[i] - 1.25, c, w.s[i], w.w, 10, 0, 0, -1, 0, mid); } if (i > a) { const p = o + (i - a) * 2; I.push(p - 2, p - 1, p, p - 1, p + 1, p); } } }
    }
    this.roadVb = bufferOf(d, new Float32Array(V), 32, 'roads'); this.roadIb = bufferOf(d, new Uint32Array(I), 16, 'roads'); this.roadN = I.length;
  }
}
