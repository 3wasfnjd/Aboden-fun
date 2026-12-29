/** ما يخص المقطع في الرسم: خريطة الأرض، ظل المباني، والأشجار مع ظلها. */
import type { Textures } from '../core/textures';
import type { Loader } from '../core/loader';
import { AVE, AVE_W, BACK_W, CELL_LAND, CELL_SHADE, CROSS, crossGap, PARK, PLAZA, source, TILE, TURNS, WIDE, YARD } from '../world/city';
import type { World } from '../world/world';
import { shops } from './shops';

export interface Tree { x: number; y: number; z: number; yaw: number; size: number; kind: number }
export const TREE_NAMES = ['tree_palm', 'tree_athl', 'tree_sidr'];
const TX = WIDE / CELL_LAND, TY = TILE / CELL_LAND;
export class OpenWorld {
  readonly trees: Tree[] = []; readonly boxes = new Map<number, Tree[]>(); shade!: Uint8Array; /** ظل العصر الطويل */ gold!: Uint8Array; /** ٠ شمس الظهر، ١ شمس العصر */ late = 0; shadeTex!: GPUTexture; treeTex!: GPUTexture; classTex!: GPUTexture; shopTex!: GPUTexture; /** شمس واطية: الشوارع كلها ظل */ low = 0;
  private readonly src = { x: 0, y: 0 }; private seed = 9; private rnd() { this.seed = Math.imul(this.seed ^ this.seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((this.seed ^ this.seed >>> 13) >>> 0) / 4294967296; }
  constructor(private W: World) {
    const r = () => this.rnd(), clear = (y: number, m: number) => crossGap(y) > m && Math.abs(y - YARD.y) > 13;
    // صفين أشجار كثيفة على رصيف الشارع الرئيسي، ونخيل في الجزيرة
    for (const e of [-1, 1]) for (let y = 4; y < TILE; y += 6.6 + r() * 1.6) { if (!clear(y, 7.5) && !(e > 0 && crossGap(y) > 7.5)) continue; if (r() < .07) continue; this.put(AVE + e * (AVE_W + 2.1), y, r() < .16 ? 1 : 2, 1.22 + .5 * r()); } for (let y = 12; y < TILE; y += 12) if (y % 48 && crossGap(y) > 11 && Math.abs(y - YARD.y) > 14) this.put(AVE, y, y % 24 ? 0 : 0, .74 + .16 * r());
    // الشوارع العرضية والشارع الخلفي
    for (const c of CROSS) for (const e of [-1, 1]) for (let x = BACK_W + 8; x < WIDE - BACK_W - 6; x += 11 + r() * 3) if (Math.abs(x - AVE) > AVE_W + 8) this.put(x, (c.y + e * (c.w + 2.1) + TILE) % TILE, r() < .3 ? 0 : 2, 1.0 + .4 * r()); for (const e of [-1, 1]) for (let y = 6; y < TILE; y += 13 + r() * 4) if (crossGap(y) > 6) this.put(e > 0 ? BACK_W + 1.9 : WIDE - BACK_W - 1.9, y, r() < .4 ? 0 : 2, .8 + .3 * r());
    // الحديقة والقطع الخضراء، وحزام أشجار ورا الساحة، ودائرة نخل حول المعلم
    for (let y = PARK.y0 + 5; y < PARK.y1 - 3; y += 9) for (let x = PARK.x0 + 5; x < PARK.x1 - 3; x += 9) if (r() < .72) this.put(x + r() * 4, y + r() * 4, r() < .3 ? 0 : r() < .5 ? 1 : 2, .9 + .5 * r()); for (const g of W.city.gardens) for (let y = g[1] + 3; y < g[3] - 2; y += 7.5) for (let x = g[0] + 3; x < g[2] - 2; x += 7.5) if (r() < .8) this.put(x + r() * 2, y + r() * 2, r() < .3 ? 1 : 2, .85 + .4 * r());
    for (let k = 0; k < 26; k++) { const a = k / 26 * 6.283; this.put(PLAZA.x + (PLAZA.r + 1) * Math.cos(a), PLAZA.y + (PLAZA.r + 1) * Math.sin(a), 0, .95); } for (let k = 0; k < 34; k++) { const a = k / 34 * 6.283, c = Math.cos(a), q = Math.sin(a), x = YARD.x + (YARD.r + 11) * c, y = YARD.y + Math.sign(q) * YARD.l + (YARD.r + 11) * q; if (Math.abs(y - YARD.y) > 12 || c < 0) this.put(x, y, k % 3 ? 2 : 0, .95 + .25 * r()); }
  }
  private put(x: number, y: number, kind: number, size: number) { if (this.W.city.at(x, y) || this.W.city.at(x + 1, y) || this.W.city.at(x - 1, y)) return; if (x !== AVE && !this.W.free(x, y, .6)) return; const t = { x, y, z: -.06, yaw: this.rnd() * 6.28, size, kind }; this.trees.push(t); for (let k = 0; k < TURNS; k++) this.W.addSolid(x, y + k * TILE, [.26, .32, .22][kind] * size, 4, 'tree', 'fixed', 4000); const k = Math.floor(x / 64) * 64 + Math.floor(y / 64), l = this.boxes.get(k); if (l) l.push(t); else this.boxes.set(k, [t]); }

  private shadows(az: number, el: number): Uint8Array {
    const A = this.W.city.shadows(az, el), dx = -Math.sin(az), dy = -Math.cos(az), S = CELL_SHADE, WW = WIDE / S, HH = TILE / S, run = Math.min(1 / Math.tan(el), 3.2), rnd = () => this.rnd();
    const blot = (x: number, y: number, a: number, b: number, k: number) => { a /= S; b /= S; const m = Math.ceil(Math.max(a, b)), X = x / S, Y = y / S; for (let j = Math.floor(Y - m); j <= Y + m; j++) for (let i = Math.floor(X - m); i <= X + m; i++) { const ex = i + .5 - X, ey = j + .5 - Y, u = (ex * dx + ey * dy) / a, v = (ex * dy - ey * dx) / b, q = u * u + v * v, o = ((j + HH) % HH) * WW + (i + WW) % WW; if (q < 1) A[o] = Math.max(60, A[o] * (1 - k * (1 - q) * (1 - q * .4))); } };
    for (const t of this.trees) { const h = [8.6, 4.6, 4.4][t.kind] * t.size, w = [3.3, 3.0, 2.5][t.kind] * t.size; for (let q = 0; q < (t.kind ? 9 : 6); q++) { const o = (rnd() - .5) * w * 1.5, e = h * (1 + (rnd() - .5) * (t.kind ? .7 : .22)) * run; blot(t.x + dx * e + dy * o, t.y + dy * e - dx * o, 1.7 * run * .7 + 1, 1.5, .62); } for (let s = 0; s < h * run; s += 1.1) blot(t.x + dx * s, t.y + dy * s, 1.3, .75, .55); } return A;
  }
  /** الظل عند نقطة: متوسط صغير بحجم السيارة */
  shadeAt(x: number, y: number): number { let s = 0; for (const [a, b] of [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.4], [0, -1.4]]) { const o = this.src; if (!source(x + a, y + b, o)) { s += 255; continue; } const k = Math.floor(o.y / CELL_SHADE) * (WIDE / CELL_SHADE) + Math.floor(o.x / CELL_SHADE); s += this.shade[k] + (this.gold[k] - this.shade[k]) * this.late; } s /= 1275; return s + (Math.min(s, .22) - s) * this.low; }

  async load(d: GPUDevice, loader: Loader, textures: Textures, az: number, el: number) {
    const C = this.W.city.land();
    { const M = 6, t = this.classTex = d.createTexture({ label: 'city ground', size: [TX, TY], format: 'rgba8unorm', mipLevelCount: M, usage: 6 }); let a = C, w = TX, h = TY; for (let m = 0; m < M; m++) { d.queue.writeTexture({ texture: t, mipLevel: m }, a as BufferSource, { bytesPerRow: w * 4 }, [w, h]); const W = w >> 1, H = h >> 1, b = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let c = 0; c < 4; c++) { const o = (2 * j * w + 2 * i) * 4 + c; b[(j * W + i) * 4 + c] = (a[o] + a[o + 4] + a[o + w * 4] + a[o + w * 4 + 4] + 2) >> 2; } a = b; w = W; h = H; } }
    this.shade = this.shadows(az, el); this.gold = this.shadows(az, 17 * Math.PI / 180); const both = new Uint8Array(this.shade.length * 2); for (let k = 0; k < this.shade.length; k++) { both[k * 2] = this.shade[k]; both[k * 2 + 1] = this.gold[k]; } this.shadeTex = d.createTexture({ label: 'city shade', size: [WIDE / CELL_SHADE, TILE / CELL_SHADE], format: 'rg8unorm', usage: 6 }); d.queue.writeTexture({ texture: this.shadeTex }, both as BufferSource, { bytesPerRow: WIDE / CELL_SHADE * 2 }, [WIDE / CELL_SHADE, TILE / CELL_SHADE]);
    const img = await createImageBitmap(new Blob([await loader.bytes('desert/trees.webp') as BlobPart], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); this.treeTex = textures.source(img, { kind: 'data', mips: 6, label: 'trees' }); img.close(); this.shopTex = textures.source(shops(), { kind: 'color', mips: 6, label: 'shops' });
  }
}
