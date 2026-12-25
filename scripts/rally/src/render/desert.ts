/** خرائط الرمل: الأرض كلها، آثار الكفرات، والأشياء اللي عليها (أعلام، خيمة، سيارات، لوحات). بدون ملفات مسار: كل شيء من src/world/desert.ts وملف things.pack. */
import { DUNES, LANE, MAP, OTHER, ROAD, WALL } from '../map';
import type { Loader } from '../core/loader';
import { bufferOf, shader } from '../core/gpu';
import { DesertTrack, LINE_BACK, LINE_DS, N } from '../world/desert';
import { Track } from '../world/track';
import { HDR, VIEW_BYTES, depthState, entry, layoutOf } from './layouts';
import type { FrameInput, WorldPart, WorldView } from './parts';
import type { Renderer } from './renderer';
import { SHARED } from './shared';
import code from './wgsl/desert.wgsl?raw';
import trackCode from './wgsl/desert_tracks.wgsl?raw';
import { drawSigns } from './desert_signs';

const PATCHES = 420, THINGS = 900, TRACK_PX = 2048, TRACK_M = 102.4, NEAR = 8, LEVELS = 9, PLANES_AT = 92;
/** خريطة الأرض (ميل، شمس، سماء) تُصنع مرة وتُستعمل في كل البرامج: group 0، binding 9 */
let field: GPUTexture | null = null;
export function fieldTexture(d: GPUDevice): GPUTexture {
  if (field) return field; const T = Track.last as unknown as DesertTrack, levels = T.field(), t = d.createTexture({ label: 'desert field', size: [N, N], format: 'rgba16float', mipLevelCount: levels.length, usage: 6 }); levels.forEach((a, m) => { const n = N >> m; d.queue.writeTexture({ texture: t, mipLevel: m }, a as BufferSource, { bytesPerRow: n * 8 }, [n, n]); }); return field = t;
}
interface Item { first: number; count: number }
/** نوع الحركة في البرنامج: ٠ ثابت، ١ علم، ٢ شجيرة، ٣ بلا ظل، ٤ تريلة، ٥ خيمة، ٦ سيارة */
interface Fixed { name: string; x: number; y: number; z: number; yaw: number; size: number; pitch: number; kind: number; far: number; tint: number[]; flag: number }
const TINTS = [[.72, .71, .68], [.72, .71, .68], [.045, .047, .05], [.33, .34, .35], [.55, .46, .33], [.24, .03, .03]];

export class Desert implements WorldPart {
  readonly name = 'desert'; private items: Record<string, [number, number]> = {}; private vb!: GPUBuffer; private ib!: GPUBuffer; private grid!: GPUBuffer; private gridIb!: GPUBuffer; private patchBuf: GPUBuffer; private patches = new Float32Array(PATCHES * 4); private group1!: GPUBindGroup; private group2!: GPUBindGroup; private sand!: GPURenderPipeline; private thing!: GPURenderPipeline; private shade!: GPURenderPipeline; private uniform: GPUBuffer; private thingBuf: GPUBuffer; private things = new Float32Array(THINGS * 12); private fixed: Fixed[] = []; private groups = new Map<string, Fixed[]>(); private T = Track.last as unknown as DesertTrack; private i: FrameInput | null = null; private tracks: Tracks;
  constructor(private R: Renderer) { const d = R.gpu.device; this.patchBuf = d.createBuffer({ size: this.patches.byteLength * 4, usage: 32 | 8, label: 'desert patches' }); this.uniform = d.createBuffer({ size: 32, usage: 72 }); this.thingBuf = d.createBuffer({ size: this.things.byteLength, usage: 128 | 8, label: 'desert things' }); this.tracks = new Tracks(R); }

  async load(loader: Loader) {
    const R = this.R, d = R.gpu.device, T = this.T, [pack, ripple] = await Promise.all([loader.pack<{ items: Record<string, [number, number]> }>('desert/things.pack'), loader.bytes('desert/ripple.avif').then(b => R.textures.image(b, { kind: 'data', label: 'ripples' }))]); this.items = pack.meta.items; this.vb = bufferOf(d, await pack.bytes('vb'), 32, 'things'); this.ib = bufferOf(d, await pack.bytes('ib'), 16, 'things');
    const h = d.createTexture({ label: 'dunes', size: [N, N], format: 'r32float', usage: 6 }); d.queue.writeTexture({ texture: h }, T.tile as BufferSource, { bytesPerRow: N * 4 }, [N, N]);
    // خط الطريق على محور y بدل المسافة
    const n = Math.round((MAP.length + 2 * LINE_BACK) / LINE_DS), L = new Float32Array(n * 4), q = { s: 0, d: 0 }; for (let i = 0; i < n; i++) { const y = i * LINE_DS - LINE_BACK; if (!ROAD) { L.set([0, 0, 0, y], i * 4); continue; } let s = i ? L[i * 4 - 1] + LINE_DS : y; for (let k = 0; k < 6; k++) { const p = T.sample(s); s += (y - p.y) / Math.cos(p.heading); } const p = T.sample(s); L.set([p.x, p.z, p.heading, s], i * 4); } void q;
    const g: number[] = [], ix: number[] = []; for (let j = 0; j < 17; j++) for (let i = 0; i < 17; i++) g.push(i, j); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const a = j * 17 + i; if ((i ^ j) & 1) ix.push(a, a + 1, a + 17, a + 1, a + 18, a + 17); else ix.push(a, a + 1, a + 18, a, a + 18, a + 17); } this.grid = bufferOf(d, new Float32Array(g), 32, 'patch'); this.gridIb = bufferOf(d, new Uint16Array(ix), 16, 'patch');
    const { tex, uni, sto } = entry, l1 = d.createBindGroupLayout({ label: 'desert', entries: [{ binding: 0, visibility: 1 | 2, texture: { sampleType: 'unfilterable-float' } }, tex(1), sto(2), tex(3), uni(4)] }), l2 = layoutOf(R.gpu, 'desert things', [sto(0), tex(1)]), signs = await this.signs();
    this.group1 = d.createBindGroup({ layout: l1, entries: [{ binding: 0, resource: h.createView() }, { binding: 1, resource: ripple.createView() }, { binding: 2, resource: { buffer: bufferOf(d, L, 128, 'line') } }, { binding: 3, resource: this.tracks.texture.createView() }, { binding: 4, resource: { buffer: this.uniform } }] }); this.group2 = d.createBindGroup({ layout: l2, entries: [{ binding: 0, resource: { buffer: this.thingBuf } }, { binding: 1, resource: signs.createView() }] });
    const m = shader(d, SHARED + '\n' + code, 'desert'), layout = d.createPipelineLayout({ bindGroupLayouts: [R.frameLayout, l1, l2] }), thingVb: GPUVertexBufferLayout = { arrayStride: 20, attributes: [{ shaderLocation: 0, offset: 0, format: 'float16x4' }, { shaderLocation: 1, offset: 8, format: 'snorm8x4' }, { shaderLocation: 2, offset: 12, format: 'unorm8x4' }, { shaderLocation: 3, offset: 16, format: 'float16x2' }] };
    [this.sand, this.thing, this.shade] = await Promise.all([
      d.createRenderPipelineAsync({ label: 'sand', layout, vertex: { module: m, entryPoint: 'sand_vertex', buffers: [{ arrayStride: 8, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x2' }] }, { arrayStride: 16, stepMode: 'instance', attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x2' }, { shaderLocation: 2, offset: 8, format: 'float32x2' }] }] }, fragment: { module: m, entryPoint: 'sand_fragment', targets: [{ format: HDR }] }, primitive: { cullMode: 'none' }, depthStencil: depthState() }),
      d.createRenderPipelineAsync({ label: 'things', layout, vertex: { module: m, entryPoint: 'thing_vertex', buffers: [thingVb] }, fragment: { module: m, entryPoint: 'thing_fragment', targets: [{ format: HDR }] }, primitive: { cullMode: 'none' }, depthStencil: depthState() }),
      d.createRenderPipelineAsync({ label: 'shade of things', layout, vertex: { module: m, entryPoint: 'shade_vertex' }, fragment: { module: m, entryPoint: 'shade_fragment', targets: [{ format: HDR, blend: { color: { srcFactor: 'zero', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }] }, primitive: { topology: 'triangle-strip', cullMode: 'none' }, depthStencil: depthState(false) })]);
    this.furnish(); R.before.push((enc, i) => this.tracks.encode(enc, i));
  }
  private async signs() { const d = this.R.gpu.device; await Promise.race([document.fonts.load('800 60px Changa', 'الرياض 120').catch(() => null), new Promise(r => setTimeout(r, 2500))]); let from = drawSigns(); const t = d.createTexture({ label: 'signs', size: [1024, 1024], format: 'rgba8unorm-srgb', mipLevelCount: 8, usage: 4 | 2 | 16 }); for (let m = 0; m < 8; m++) { d.queue.copyExternalImageToTexture({ source: from }, { texture: t, mipLevel: m }, [1024 >> m, 1024 >> m]); const n = document.createElement('canvas'); n.width = n.height = 1024 >> (m + 1); const c = n.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(from, 0, 0, n.width, n.height); from = n; } return t; }

  // ---------------------------------------------------------------- وش فيه وين
  private put(name: string, x: number, y: number, yaw = 0, o: Partial<Fixed> = {}) { this.fixed.push({ name, x, y, z: this.T.ground(x, y), yaw, size: 1, pitch: 0, kind: 0, far: 500, tint: [.6, .1, .08], flag: -1, ...o }); }
  private furnish() {
    const T = this.T; let seed = 5; const rnd = () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; };
    if (DUNES) {
      this.put('tent', 13, 9, -1.9, { kind: 5, far: 700 }); this.put('fire', 7.2, 6.0); this.put('car3', 17, 1.2, .6, { kind: 6, tint: [.62, .55, .42] }); this.put('car0', 20.5, 3.4, .9, { kind: 6, tint: TINTS[0] });
      T.flags.forEach((f, k) => this.put('flag', f.x, f.y, .4, { kind: 1, far: 1500, flag: k, tint: [.02, .24, .09] }));
      for (let k = 0; k < 900 && this.fixed.length < 520; k++) { const x = (rnd() - .5) * N, y = (rnd() - .5) * N, z = T.dune(x, y), r = Math.hypot(x, y); if (z > 9 || r < 9 || Math.hypot(T.dune(x + 1, y) - z, T.dune(x, y + 1) - z) > .20) continue; for (let q = 0; q < 1 + 3 * rnd(); q++) { const a = x + (rnd() - .5) * 7, b = y + (rnd() - .5) * 7; if (Math.hypot(a, b) > 8) this.put(rnd() < .5 ? 'bush0' : 'bush1', a, b, rnd() * 6.3, { kind: 2, size: .7 + 1.3 * rnd(), far: 240 }); } }
    } else {
      const at = (name: string, s: number, d: number, turn = 0, o: Partial<Fixed> = {}) => { const p = T.toWorld(s, d), h = T.sample(s).heading; this.put(name, p.x, p.y, h + turn, { z: p.z, ...o }); };
      for (let s = -400; s < MAP.length + 500; s += 4) at('wall', s, WALL, 0, { kind: 3, far: s % 16 ? 260 : 700, pitch: Math.atan(T.sample(s).slope) }); for (let s = -380; s < MAP.length + 500; s += 48) at('lamp', s, WALL, 0, { kind: 3, far: 900 });
      const post = (name: string, s: number, d = 11.2, o: Partial<Fixed> = {}) => { at(name, s, d, 0, { kind: 3, far: 700, ...o }); const p = T.toWorld(s, d); T.addSolid(p.x, p.y, .12, 2.4, 'post', 'breaks', name.startsWith('sign_b') || name === 'sign_end' ? 90 : 25); };
      for (const s of [160, 1500, 3100]) post('sign_big', s, 12.4); for (const s of [900, 2300, 3900]) post('sign_big2', s, 12.4); post('sign_end', 4700, 12.4); for (const s of [320, 1250, 2050, 2800, 3500, 4300]) post('sign_speed', s); for (const s of [620, 1800, 3300, 4100]) post('sign_camel', s); for (let s = 100; s < MAP.length; s += 100) at('km', s, 9.6, 0, { far: 260, kind: 3 });
      for (let s = -200; s < MAP.length + 400; s += 210) at('pylon', s, 74 + 6 * Math.sin(s), 0, { kind: 3, far: 2200 });
      for (let k = 0; k < 760; k++) { const s = rnd() * (MAP.length + 300) - 150, d = rnd() < .6 ? 15 + 60 * rnd() * rnd() : -42 - 60 * rnd() * rnd(); at(rnd() < .5 ? 'bush0' : 'bush1', s, d, rnd() * 6.3, { kind: 2, size: .7 + 1.4 * rnd(), far: 220 }); } at('tent', 2620, 52, 1.2, { kind: 5, far: 800 }); at('car3', 2612, 42, .5, { kind: 6, tint: [.6, .5, .33] });
    }
    // مربعات ٦٤ م حتى لا نمر على كل الأشياء كل صورة
    for (const f of this.fixed) { const k = `${Math.floor(f.x / 64)},${Math.floor(f.y / 64)}`; (this.groups.get(k) ?? this.groups.set(k, []).get(k)!).push(f); }
  }

  prepare(i: FrameInput) { this.i = i; this.made = false; }
  private made = false; private lists: { item: Item; from: number; n: number }[] = []; private shades = 0; private patchN = 0;

  /** يختار مربعات الأرض والأشياء لهذه الصورة */
  cull(_enc: GPUCommandEncoder, v: WorldView) {
    if (v.target !== 'main' || this.made || !this.i) return; this.made = true; const f = v.data.f, cam = v.data.pos, q = this.R.gpu.queue, P = this.patches, cx = cam[0], cy = cam[1], cz = cam[2]; let n = 0;
    const lo = -3 - cz, hi = 60 - cz, seen = (x: number, y: number, s: number) => { for (let o = PLANES_AT; o < PLANES_AT + 20; o += 4) { const a = f[o], b = f[o + 1], c = f[o + 2]; if (a * (a > 0 ? x + s - cx : x - cx) + b * (b > 0 ? y + s - cy : y - cy) + c * (c > 0 ? hi : lo) + f[o + 3] < 0) return false; } return true; };
    const reach = (l: number) => NEAR * (2 << l) * 1.6 * (this.i!.lodScale > 1.3 ? .8 : 1), dist = (x: number, y: number, s: number) => Math.hypot(Math.max(x - cx, cx - x - s, 0), Math.max(y - cy, cy - y - s, 0));
    const walk = (x: number, y: number, l: number) => { const s = NEAR * (1 << l); if (!seen(x, y, s) || n >= PATCHES) return; if (l && dist(x, y, s) < reach(l - 1)) { const h = s / 2; walk(x, y, l - 1); walk(x + h, y, l - 1); walk(x, y + h, l - 1); walk(x + h, y + h, l - 1); return; } P.set([x, y, s, reach(l)], n++ * 4); };
    const S = NEAR * (1 << (LEVELS - 1)), ix = Math.floor(cx / S), iy = Math.floor(cy / S); for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) walk((ix + a) * S, (iy + b) * S, LEVELS - 1); this.patchN = n; if (n) q.writeBuffer(this.patchBuf, 0, P, 0, n * 4);
    // ---- الأشياء
    const by = new Map<string, number[]>(), A = this.things, ball = (x: number, y: number, z: number, r: number) => { for (let o = PLANES_AT; o < PLANES_AT + 20; o += 4) if (f[o] * (x - cx) + f[o + 1] * (y - cy) + f[o + 2] * (z - cz) + f[o + 3] < -r) return false; return true; }, add = (name: string, row: number[]) => { const l = by.get(name); if (l) l.push(...row); else by.set(name, [...row]); };
    const g = this.R.input!, flags = (Track.last as any).taken as number | undefined, gx = Math.floor(cx / 64), gy = Math.floor(cy / 64), W = ROAD ? 14 : 8; for (let b = -W; b <= W; b++) for (let a = -W; a <= W; a++) for (const o of this.groups.get(`${gx + a},${gy + b}`) ?? []) { const l = Math.hypot(o.x - cx, o.y - cy); if (l > o.far || !ball(o.x, o.y, o.z + 2, o.name === 'pylon' ? 28 : o.name === 'lamp' ? 12 : 7)) continue; const tint = o.flag >= 0 && flags !== undefined ? o.flag < flags ? [.55, .55, .52] : o.flag === flags ? [.75, .05, .03] : [.02, .24, .09] : o.tint; add(o.name.startsWith('car') && l > 60 ? o.name + '_far' : o.name, [o.x, o.y, o.z, o.yaw, o.flag >= 0 ? 1.25 : o.size, o.pitch, 0, o.kind, ...tint, 1]); } void g;
    const tr = (Track.last as any).traffic as { cars: any[] } | undefined; if (tr) for (const c of tr.cars) { const l = Math.hypot(c.x - cx, c.y - cy); if (l > 900 || !ball(c.x, c.y, c.z, 10)) continue; add(`car${c.model}${l > 70 ? '_far' : ''}`, [c.x, c.y, c.z, c.side + c.yaw, 1, c.pitch, c.braking ? 1 : 0, c.model === 4 ? 4 : 6, ...TINTS[c.tint], 1]); }
    let k = 0; this.lists = []; for (const [name, rows] of by) { const it = this.items[name], c = Math.min(rows.length / 12, THINGS - k); if (!it || c <= 0) continue; A.set(rows.slice(0, c * 12), k * 12); this.lists.push({ item: { first: it[0], count: it[1] }, from: k, n: c }); k += c; } this.shades = k; if (k) q.writeBuffer(this.thingBuf, 0, A, 0, k * 12); void LANE; void OTHER;
  }

  draw(p: GPURenderPassEncoder, v: WorldView) {
    if (v.target !== 'main' || !this.patchN) return; p.setBindGroup(1, this.group1); p.setBindGroup(2, this.group2); p.setPipeline(this.thing); p.setVertexBuffer(0, this.vb); p.setIndexBuffer(this.ib, 'uint32'); for (const l of this.lists) p.drawIndexed(l.item.count, l.n, l.item.first, 0, l.from);
    p.setPipeline(this.sand); p.setVertexBuffer(0, this.grid); p.setVertexBuffer(1, this.patchBuf); p.setIndexBuffer(this.gridIb, 'uint16'); p.drawIndexed(16 * 16 * 6, this.patchN); if (this.shades) { p.setPipeline(this.shade); p.draw(4, this.shades); }
  }
}

/** آثار الكفرات في الرمل: مربع حول السيارة يلتف على نفسه، والأثر يبقى */
class Tracks {
  readonly texture: GPUTexture; private data = new Float32Array(4 * 8); private buf: GPUBuffer; private group: GPUBindGroup; private add: GPURenderPipeline; private wipe: GPURenderPipeline; private old = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, on: false })); private at: [number, number] | null = null;
  constructor(R: Renderer) {
    const d = R.gpu.device; this.queue = R.gpu.queue; const format: GPUTextureFormat = 'rg8unorm', m = shader(d, trackCode, 'sand tracks'); this.texture = d.createTexture({ label: 'sand tracks', size: [TRACK_PX, TRACK_PX], format, usage: 16 | 4 }); this.buf = d.createBuffer({ size: this.data.byteLength, usage: 72 }); const l = d.createBindGroupLayout({ entries: [{ binding: 0, visibility: 3, buffer: {} }] }), layout = d.createPipelineLayout({ bindGroupLayouts: [l] }); this.group = d.createBindGroup({ layout: l, entries: [{ binding: 0, resource: { buffer: this.buf } }] });
    const pipe = (vs: string, fs: string, blend?: GPUBlendState) => d.createRenderPipeline({ label: fs, layout, vertex: { module: m, entryPoint: vs }, fragment: { module: m, entryPoint: fs, targets: [{ format, ...(blend ? { blend } : {}) }] }, primitive: { topology: 'triangle-strip' } }), max: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one', operation: 'max' }; this.add = pipe('piece', 'press', { color: max, alpha: max }); this.wipe = pipe('whole', 'nothing'); void VIEW_BYTES;
  }
  encode(enc: GPUCommandEncoder, i: FrameInput) {
    const s = i.state; if (!s || i.dt <= 0) return; const x = s.x, y = s.y, jump = !this.at || Math.hypot(x - this.at[0], y - this.at[1]) > 30, u = this.data; if (jump) for (const o of this.old) o.on = false;
    for (let k = 0; k < 4; k++) { const w = s.wheels[k], o = this.old[k], run = Math.hypot(w.x - o.x, w.y - o.y), way = o.on && w.contact && run < 6 && run > .001, slip = Math.min(1, Math.hypot(w.slipLat, w.slipLong) / 7); const hard = w.soft < .5, skid = Math.min(1, Math.max(0, (Math.hypot(w.slipLat, w.slipLong) - 1.6) / 5)) * Math.min(1, w.load / 3500); u.set([o.x, o.y, w.x, w.y, hard ? .105 : .145 + .10 * slip, way ? hard ? skid : w.soft * Math.min(1, .55 + .2 * w.load / 5000 + .4 * slip) : 0, hard ? 1 : 0, 0], k * 8); if (!way && o.on && w.contact && run < 6) continue; o.x = w.x; o.y = w.y; o.on = w.contact; }
    this.write(u); const p = enc.beginRenderPass({ label: 'sand tracks', colorAttachments: [{ view: this.texture.createView(), loadOp: jump ? 'clear' : 'load', storeOp: 'store', clearValue: [0, 0, 0, 0] }] }); p.setBindGroup(0, this.group);
    // الشريط الجديد الذي يدخل المربع من الجهة المقابلة يُمسح
    if (!jump) { p.setPipeline(this.wipe); const px = TRACK_PX / TRACK_M, side = (a: number, b: number, col: boolean) => { const up = b > a, e = TRACK_M / 2; let r0 = Math.floor((up ? a + e : b - e) * px), r1 = Math.floor((up ? b + e : a - e) * px); r1 = Math.min(r1, r0 + TRACK_PX); for (let r = r0; r < r1;) { const m = ((r % TRACK_PX) + TRACK_PX) % TRACK_PX, n = Math.min(r1 - r, TRACK_PX - m); if (col) p.setScissorRect(m, 0, n, TRACK_PX); else p.setScissorRect(0, m, TRACK_PX, n); p.draw(3); r += n; } }; side(this.at![0], x, true); side(this.at![1], y, false); p.setScissorRect(0, 0, TRACK_PX, TRACK_PX); }
    p.setPipeline(this.add); p.draw(4, 16); p.end(); this.at = [x, y];
  }
  private write(u: Float32Array) { this.queue.writeBuffer(this.buf, 0, u); }
  private queue: GPUQueue;
}
