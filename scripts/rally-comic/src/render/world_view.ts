/** ما يخص المدينة في الرسم: خريطة الأرض، ظل المباني، والنخيل مع ظله. */
import type { Textures } from '../core/textures';
import type { Loader } from '../core/loader';
import { CELL_SHADE, CITY, CROSS, LOOP, source, MID, QUIET, OLAYA, SERVICE, SERVICE_W, WEST, WIDE } from '../world/city';
import type { World } from '../world/world';
import { shops } from './shops';

export interface Tree { x: number; y: number; z: number; yaw: number; size: number; kind: number }
export const TREE_NAMES = ['tree_palm', 'tree_athl', 'tree_sidr'];
const TX = 512, TY = 3840, TS = 3;
export class OpenWorld {
  readonly trees: Tree[] = []; readonly boxes = new Map<number, Tree[]>(); shade!: Uint8Array; /** ظل العصر الطويل */ gold!: Uint8Array; /** ٠ شمس الظهر، ١ شمس العصر */ late = 0; shadeTex!: GPUTexture; treeTex!: GPUTexture; classTex!: GPUTexture; shopTex!: GPUTexture; /** شمس واطية: الشوارع كلها ظل */ low = 0;
  private readonly src = { x: 0, y: 0 }; private seed = 9; private rnd() { this.seed = Math.imul(this.seed ^ this.seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((this.seed ^ this.seed >>> 13) >>> 0) / 4294967296; }
  constructor(private W: World) {
    // نخيل الجزيرة الوسطية في العليا، ونخيل أرصفة خدمة الملك فهد
    for (let y = 8; y < CITY; y += 16) { if (Math.abs(y % 48 - 24) > 17) continue; this.put(OLAYA, y, 0, .86 + .16 * this.rnd(), 11); } for (let y = 12; y < CITY; y += 18) if (y < QUIET[0] || y > QUIET[1]) for (const e of [-1, 1]) { const x = MID + e * (SERVICE + SERVICE_W + 1.7); if (!W.city.at(x, y) && !W.city.at(x + 1.4 * e, y)) this.put(x, y, 0, .80 + .2 * this.rnd(), 7); }
  }
  private put(x: number, y: number, kind: number, size: number, gap: number, solid = true) { for (const c of CROSS) { let d = Math.abs(y - c.y); d = Math.min(d, LOOP - d); if (d < c.w + gap) return; } if (this.W.under(x, y, 4.5) || this.W.under(x, y, 1.6, false)) return; const t = { x, y, z: this.W.land(x, y) - .06, yaw: this.rnd() * 6.28, size, kind }; this.trees.push(t); if (solid) this.W.addSolid(x, y, [.26, .32, .22][kind] * size, 4, 'tree', 'fixed', 4000); const k = Math.floor(x / 64) * 4096 + Math.floor(y / 64), l = this.boxes.get(k); if (l) l.push(t); else this.boxes.set(k, [t]); }
  /** نخل وسدر داخل الحدائق، من خريطة الأرض */
  private parks(C: Uint8Array) { let n = 0; for (let j = 0; j < TY; j += 4) for (let i = 0; i < TX; i += 4) { const a = Math.min(TX - 1, i + Math.floor(this.rnd() * 4)), b = Math.min(TY - 1, j + Math.floor(this.rnd() * 4)); if (C[(b * TX + a) * 4 + 1] < 160 || this.rnd() < .42 || n > 1100) continue; const x = WEST + a * TS + 1 + this.rnd(), y = b * TS + 1 + this.rnd(), S = a > 0 && a < TX - 1 ? Math.max(C[(b * TX + a) * 4], C[(b * TX + a + 1) * 4], C[(b * TX + a - 1) * 4]) : 255; if (S > 95) continue; void 0; if (this.W.city.at(x, y) || !this.W.free(x, y, 2)) continue; n++; const wide = y > 8900 && y < 10000; if (wide && this.rnd() < .72) continue; this.put(x, y, wide || this.rnd() < .6 ? 0 : 2, .8 + .45 * this.rnd(), 3); } }

  private shadows(az: number, el: number): Uint8Array {
    const A = this.W.city.shadows(az, el), dx = -Math.sin(az), dy = -Math.cos(az), S = CELL_SHADE, WW = WIDE / S, HH = CITY / S, run = Math.min(1 / Math.tan(el), 3.2), rnd = () => this.rnd();
    const blot = (x: number, y: number, a: number, b: number, k: number) => { a /= S; b /= S; const m = Math.ceil(Math.max(a, b)), X = (x - WEST) / S, Y = y / S; for (let j = Math.floor(Y - m); j <= Y + m; j++) for (let i = Math.floor(X - m); i <= X + m; i++) { if (i < 0 || i >= WW) continue; const ex = i + .5 - X, ey = j + .5 - Y, u = (ex * dx + ey * dy) / a, v = (ex * dy - ey * dx) / b, q = u * u + v * v, o = ((j + HH) % HH) * WW + i; if (q < 1) A[o] = Math.max(60, A[o] * (1 - k * (1 - q) * (1 - q * .4))); } };
    for (const t of this.trees) { const h = [8.6, 4.6, 4.4][t.kind] * t.size, w = [3.3, 3.0, 2.5][t.kind] * t.size; for (let q = 0; q < (t.kind ? 9 : 6); q++) { const o = (rnd() - .5) * w * 1.5, e = h * (1 + (rnd() - .5) * (t.kind ? .7 : .22)) * run; blot(t.x + dx * e + dy * o, t.y + dy * e - dx * o, 1.7 * run * .7 + 1, 1.5, .62); } for (let s = 0; s < h * run; s += 1.1) blot(t.x + dx * s, t.y + dy * s, 1.3, .75, .55); } return A;
  }
  /** الظل عند نقطة: متوسط صغير بحجم السيارة. داخل الخندق يُسأل عن فتحته فوق */
  shadeAt(x: number, y: number): number { let s = 0; for (const [a, b] of [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.4], [0, -1.4]]) { const o = this.src; if (!source(x + a, y + b, o)) { s += 255; continue; } const k = Math.floor(o.y / CELL_SHADE) * (WIDE / CELL_SHADE) + Math.floor((o.x - WEST) / CELL_SHADE); s += this.shade[k] + (this.gold[k] - this.shade[k]) * this.late; } s /= 1275; return s + (Math.min(s, .22) - s) * this.low; }

  async load(d: GPUDevice, loader: Loader, textures: Textures, az: number, el: number) {
    const raw = await loader.bytes('city/ground.bin'), C = new Uint8Array(await new Response(new Blob([raw as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); this.parks(C);
    { const M = 6, t = this.classTex = d.createTexture({ label: 'city ground', size: [TX, TY], format: 'rgba8unorm', mipLevelCount: M, usage: 6 }); let a = C, w = TX, h = TY; for (let m = 0; m < M; m++) { d.queue.writeTexture({ texture: t, mipLevel: m }, a as BufferSource, { bytesPerRow: w * 4 }, [w, h]); const W = w >> 1, H = h >> 1, b = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let c = 0; c < 4; c++) { const o = (2 * j * w + 2 * i) * 4 + c; b[(j * W + i) * 4 + c] = (a[o] + a[o + 4] + a[o + w * 4] + a[o + w * 4 + 4] + 2) >> 2; } a = b; w = W; h = H; } }
    this.shade = this.shadows(az, el); this.gold = this.shadows(az, 17 * Math.PI / 180); const both = new Uint8Array(this.shade.length * 2); for (let k = 0; k < this.shade.length; k++) { both[k * 2] = this.shade[k]; both[k * 2 + 1] = this.gold[k]; } this.shadeTex = d.createTexture({ label: 'city shade', size: [WIDE / CELL_SHADE, CITY / CELL_SHADE], format: 'rg8unorm', usage: 6 }); d.queue.writeTexture({ texture: this.shadeTex }, both as BufferSource, { bytesPerRow: WIDE / CELL_SHADE * 2 }, [WIDE / CELL_SHADE, CITY / CELL_SHADE]);
    const img = await createImageBitmap(new Blob([await loader.bytes('desert/trees.webp') as BlobPart], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); this.treeTex = textures.source(img, { kind: 'data', mips: 6, label: 'trees' }); img.close(); this.shopTex = textures.source(shops(), { kind: 'color', mips: 6, label: 'shops' });
  }
}
