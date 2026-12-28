/** The car: cabin, driver, steering wheel, outside. Baked materials, light from 24 directions measured in the live surroundings, sun with shadows. */
import { headFolder, windows } from '../driver_look';
import { VEHICLE } from '../vehicle';
import { glassTint, DECAL, drawDecals, paintColor, paintVersion, paint } from '../paint';
import { drawPlate, plateMesh } from './plate';
import type { Gpu } from '../core/gpu';
import { bufferOf, shader, target } from '../core/gpu';
import type { Loader } from '../core/loader';
import type { Textures } from '../core/textures';
import type { CarState } from '../types';
import type { BodyMeta } from './body';
import { DEPTH, HDR, depthState, entry, layoutOf } from './layouts';
import { mat4, type Mat4 } from '../core/math';
import type { Hurt } from './hurt';
import { LO, SIZE } from './crumple';
import commonCode from './wgsl/car_common.wgsl?raw';
import carCode from './wgsl/car.wgsl?raw';

export type DrawKind = 'opaque' | 'glass' | 'visor' | 'screen' | 'led' | 'emissive' | 'cutout' | 'mirror' | 'lamp' | 'print';
export interface Draw { kind: DrawKind; first: number; count: number; hero?: number; lod?: number; name?: string; index?: number; color?: number[]; strength?: number; light?: string }
interface NodeMeta { name: string; parent: string | null; lo: number[]; size: number[]; pivot?: number[]; axes?: number[][]; draws: Draw[] }
interface SetMeta { nodes: NodeMeta[]; /** skeleton of the driver: the 4th value of the place of a vertex says which bone moves it */ body?: BodyMeta; morph?: { nodes: string[]; angles: number[]; scale: number; first?: number; count?: number; /** right glove: three more shapes */ grip?: { first: number; count: number } }; /** no light maps: every point is lit by the lobes it faces */ plain?: boolean; prtScale: number[]; indScale?: number[]; fillScale?: number; emitScale?: number; [k: string]: any }

export const SETS = ['driver', 'wheel', 'shemagh', 'exterior'] as const; export type SetName = typeof SETS[number];
/** numbers of the nodes: those of the sets, the bones of the driver, the parts of the damaged car (hurt.ts) */
const NODE_FLOATS = 32, MAX_NODES = 64, BONES = 40, ALL_NODES = 170; export const HURT_NODES = MAX_NODES + BONES;

interface Node { meta: NodeMeta; id: number; rest: Mat4; inv: Mat4; local: Mat4 }
export interface CarSet { name: string; meta: SetMeta; vb: GPUBuffer; ib: GPUBuffer; group: GPUBindGroup; nodes: Node[]; morph: boolean; uniform: GPUBuffer; /** عليها ملصقات من الورشة */ decals: boolean; /** ملصقات جديدة */ stick?: (t: GPUTexture | null) => void; /** يفرغ صورها قبل ما تتحمل سيارة ثانية */ rest?: () => Promise<void>; free: () => void; /** the same without light maps, for parts that are no longer where these were made */ plain: () => GPUBindGroup; /** vertices of outside and cabin, triangles of the cabin, until the damaged car is made of them */ raw?: Uint8Array; rawIndex?: Uint8Array }

/** What to draw: which sets, which level, only what the driver's eyes can see. */
export interface CarView { lightHead?: boolean; sets: SetName[]; lod: number; hero: boolean; kinds: DrawKind[]; /** draws whose name begins like this are left out */ without?: string[] }

/** Which switch of F.lamps a lamp belongs to (0 = always off). */
const LAMP: Record<string, number> = { head: 1, aux: 2, brake: 3, rear: 4, indicator: 5, reverse: 6 };
/** حجم الصورة على معالج الرسوم تقريبًا (مضغوطة ٤×٤) */
const sizeOf = (t: GPUTexture) => { const comp = /^(bc|astc)/.test(t.format), px = t.width * t.height * t.depthOrArrayLayers * (t.mipLevelCount > 1 ? 1.33 : 1); return px * (comp ? 1 : 4); };
const tyres: Record<string, number> = { wheel_fl: 0, wheel_fr: 1, wheel_rl: 2, wheel_rr: 3 };
export class Car {
  readonly sets = new Map<string, CarSet>(); /** the damaged car, once it is loaded */ hurt: Hurt | null = null; readonly setLayout: GPUBindGroupLayout; readonly code: string; readonly layout: GPUBindGroupLayout; private pipes = new Map<string, GPURenderPipeline>(); private module!: GPUShaderModule; readonly nodeBuf: GPUBuffer; private nodeData = new Float32Array(NODE_FLOATS * (MAX_NODES + BONES)); /** bones of the driver, 3 rows each: what they have done since the straight wheel (DriverBody.bones) */ readonly bones = new Float32Array(BONES * 12); private bonesWas: Float32Array | null = null; private nodes: Node[] = []; private tmp = mat4.create(); private tmp2 = mat4.create();
  readonly prev = new Map<number, Mat4>(); /** folder of the sets inside the assets */ folder = 'car';
  constructor(private gpu: Gpu, private frameLayout: GPUBindGroupLayout, private shared: string) {
    const { sto, tex, uni } = entry; const d = gpu.device;
    this.layout = layoutOf(gpu, 'car', [sto(0), sto(1), tex(2, 'float', 'cube'), tex(3), tex(4, 'depth'), uni(5), tex(6), tex(7),
      // Reserved slot and the deformation field are never sampled by fragments.
      tex(8, 'float', '2d', GPUShaderStage.VERTEX), tex(9, 'float', '3d', GPUShaderStage.VERTEX)]);
    const material = (binding: number, dim: GPUTextureViewDimension = '2d') =>
      tex(binding, 'float', dim, GPUShaderStage.FRAGMENT);
    this.setLayout = layoutOf(gpu, 'car set', [
      material(0), material(1), material(2), material(3, '2d-array'),
      material(4, '2d-array'), material(5), material(6), uni(7), sto(8), sto(9),
    ]);
    for (let b = 0; b < BONES; b++) for (let k = 0; k < 3; k++) this.bones[b * 12 + k * 5] = 1; this.nodeBuf = d.createBuffer({ size: NODE_FLOATS * ALL_NODES * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST, label: 'car nodes' }); this.code = `${shared}\n${commonCode}\nconst GRID_LO = vec3f(${LO.join(', ')}); const GRID_SIZE = vec3f(${SIZE.join(', ')});\n${carCode}`; this.module = shader(d, this.code, 'car');
  }

  async load(loader: Loader, textures: Textures, name: string) { this.install(await this.make(loader, textures, name)); }
  /** يضع الجزء في مكانه، ويرمي القديم لو كان فيه واحد بنفس الاسم */
  install(set: CarSet) {
    const old = this.sets.get(set.name); if (old) { this.nodes = this.nodes.filter(n => !old.nodes.includes(n)); for (const n of old.nodes) this.prev.delete(n.id); }
    const used = new Set(this.nodes.map(n => n.id)); let id = 0; for (const n of set.nodes) { while (used.has(id)) id++; n.id = id; used.add(id); this.nodes.push(n); if (id >= MAX_NODES) throw new Error('too many car nodes'); }
    this.sets.set(set.name, set); if (set.decals) this.painted = 0; if (set.name === 'exterior') for (const [k, s] of this.sets) if (k !== 'exterior') this.gpu.queue.writeBuffer(s.uniform, 240, new Float32Array(VEHICLE.driver));
    if (old) this.gpu.queue.onSubmittedWorkDone().then(() => old.free()); if (set.name === 'exterior') this.plates();
  }
  /** يحمّل جزءًا إلى معالج الرسوم بدون أن يظهر */
  async make(loader: Loader, textures: Textures, name: string, folder = VEHICLE.folder): Promise<CarSet> {
    const dir = name === 'exterior' ? folder : name === 'shemagh' ? headFolder() : this.folder, d = this.gpu.device, p = await loader.pack<SetMeta>(`${dir}/${name}.pack`), m = p.meta, U = GPUBufferUsage, f = (x: string) => `${dir}/${name}_${x}.avif`;
    const tiny = (c: number[], srgb = false, layers = 1) => { const t = d.createTexture({ size: [1, 1, layers], format: srgb ? 'rgba8unorm-srgb' : 'rgba8unorm', usage: 6 }); for (let l = 0; l < layers; l++) d.queue.writeTexture({ texture: t, origin: [0, 0, l] }, new Uint8Array(c), { bytesPerRow: 256 }, [1, 1]); return t; };
    const one = async (x: string, kind: 'color' | 'data' | 'normal', fallback: () => GPUTexture) => { try { return await textures.image(await loader.bytes(f(x)), { kind, label: `${name} ${x}`, full: name === 'shemagh' || (name === 'exterior' && (x === 'orm' || x === 'fill')),
        alone: name === 'exterior' && (x === 'base' || x === 'orm') }); } catch (e) { console.warn(`${name}: no ${x}`); return fallback(); } };
    const many = async (x: string, fallback: () => GPUTexture) => { try { return await textures.array(await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(k => loader.bytes(f(x + k)))), {
        kind: 'data', label: `${name} ${x}`,
        // Baked exterior lighting is already at the old lite resolution.
        full: name === 'exterior',
      }); } catch (e) { console.warn(`${name}: no ${x}`); return fallback(); } };
    const [vb, ib, base, nrm, orm, prt, ind, emit, fill, mp, mn] = await Promise.all([p.bytes('vb'), p.bytes('ib'), one('base', 'color', () => tiny([128, 128, 128, 255], true)), one('nrm', 'data', () => tiny([128, 128, 255, 255])), one('orm', 'data', () => tiny([0, 150, 0, 255])), m.plain ? Promise.resolve(tiny([90, 90, 90, 255], false, 8)) : many('prt', () => tiny([90, 90, 90, 255], false, 8)), name === 'exterior' ? Promise.resolve(tiny([0, 0, 0, 0], true, 8)) : m.indScale ? many('ind', () => tiny([0, 0, 0, 255], false, 8)) : Promise.resolve(tiny([0, 0, 0, 255], false, 8)), m.emitScale ? one('emit', 'color', () => tiny([0, 0, 0, 255], true)) : Promise.resolve(tiny([0, 0, 0, 255], true)), m.fillScale || name === 'exterior' ? one('fill', 'data', () => tiny([0, 0, 0, 255])) : Promise.resolve(tiny([0, 0, 0, 255])), m.morph ? p.bytes('morph_pos') : Promise.resolve(null), m.morph ? p.bytes('morph_nrm') : Promise.resolve(null)]);
    for (const n of m.nodes) if (!n.parent && n.name.startsWith('wheel_') && m.nodes.some(h => h.name === n.name.replace('wheel', 'hub'))) n.parent = n.name.replace('wheel', 'hub');       // a wheel steers and moves with its hub
    for (const n of m.nodes) for (const x of n.draws) { if (x.kind === 'lamp') x.index = LAMP[x.light ?? ''] ?? 0; if (x.kind === 'glass') x.index = (x as { tint?: number[] }).tint?.every(k => k === 1) ? 1 : 0; }
    // light scales, morph table
    const u = new Float32Array(168), uu = new Uint32Array(u.buffer); for (let i = 0; i < 24; i++) { u[i] = m.prtScale?.[i] ?? 1; u[24 + i] = m.indScale?.[i] ?? 1; } u[48] = m.fillScale ?? 0; u[49] = m.emitScale ?? 0; u[51] = m.plain ? 1 : 0;
    if (m.morph) { uu[52] = m.morph.first ?? 0; uu[53] = m.morph.count ?? p.shape('morph_pos')[1]; u[54] = m.morph.scale; uu[55] = m.morph.angles.length; uu[56] = m.morph.grip?.first ?? 0; uu[57] = m.morph.grip?.count ?? 0; }
    if (name !== 'exterior') u.set(VEHICLE.driver, 60);
    const nodes: Node[] = m.nodes.map(meta => { const a = meta.axes ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]], c = meta.pivot ?? [0, 0, 0], rest = mat4.create(); for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) rest[k * 4 + i] = a[k][i]; rest[12] = c[0]; rest[13] = c[1]; rest[14] = c[2]; return { meta, id: 0, rest, inv: mat4.invert(mat4.create(), rest), local: mat4.create() }; });
    const uniform = bufferOf(d, u, U.UNIFORM), pad = (x: Uint8Array | null) => bufferOf(d, x ?? new Uint8Array(16), U.STORAGE), mpb = pad(mp), mnb = pad(mn), all = [base, nrm, orm, prt, ind, emit, fill];
    const bind = (u: GPUBuffer, [base, nrm, orm, prt, ind, emit, fill] = all) => d.createBindGroup({ layout: this.setLayout, label: name, entries: [...[base, nrm, orm].map((t, binding) => ({ binding, resource: t.createView() as GPUBindingResource })), { binding: 3, resource: prt.createView({ dimension: '2d-array' }) }, { binding: 4, resource: ind.createView({ dimension: '2d-array' }) }, { binding: 5, resource: emit.createView() }, { binding: 6, resource: fill.createView() }, { binding: 7, resource: { buffer: u } }, { binding: 8, resource: { buffer: mpb } }, { binding: 9, resource: { buffer: mnb } }] });
    const plain = () => { const v = u.slice(); v[51] = 1; return bind(bufferOf(d, v, U.UNIFORM)); };
    const drop = (t: GPUTexture) => { textures.bytes -= sizeOf(t); t.destroy(); }; this.textures = textures; const own: CarSet = { name, meta: m, vb: bufferOf(d, vb, U.VERTEX | U.STORAGE, name + ' vertices'), ib: bufferOf(d, ib, U.INDEX, name + ' indices'), group: bind(uniform), nodes, morph: !!m.morph, uniform, plain, decals: name === 'exterior',
      // ملصقات جديدة، أو null = بدون: ما نحجز لها شي
      stick: t => { const old = all[4]; all[4] = t ?? tiny([0, 0, 0, 0], true, 8); own.group = bind(uniform); d.queue.onSubmittedWorkDone().then(() => drop(old)); },
      // تتفرغ صورها وتبقى ظلًا رماديًا لين توصل السيارة الجديدة، فما تجتمع سيارتين في الذاكرة
      rest: async () => { const old = all.splice(0, 7, tiny([70, 70, 72, 255], true), tiny([128, 128, 255, 255]), tiny([0, 170, 0, 255]), tiny([90, 90, 90, 255], false, 8), tiny([0, 0, 0, 0], true, 8), tiny([0, 0, 0, 255], true), tiny([0, 0, 0, 255])); own.group = bind(uniform); await d.queue.onSubmittedWorkDone(); old.forEach(drop); },
      free: () => { for (const t of all) drop(t); mpb.destroy(); mnb.destroy(); own.vb.destroy(); own.ib.destroy(); uniform.destroy(); } }; return own;
  }

  /** لوحتا السيارة الحالية، وصورتهما تتغير مع الأرقام والحروف */
  private plateTex: GPUTexture | null = null; private plateText = '';
  private plates() {
    const d = this.gpu.device, U = GPUBufferUsage, g = plateMesh(), px = (c: number[], srgb = false, layers = 1) => { const t = d.createTexture({ size: [1, 1, layers], format: srgb ? 'rgba8unorm-srgb' : 'rgba8unorm', usage: 6 }); for (let l = 0; l < layers; l++) d.queue.writeTexture({ texture: t, origin: [0, 0, l] }, new Uint8Array(c), { bytesPerRow: 256 }, [1, 1]); return t; };
    const base = this.plateTex = d.createTexture({ label: 'plate', size: [1024, 512], mipLevelCount: 8, format: 'rgba8unorm-srgb', usage: 4 | 2 | 16 }), rest = [px([128, 128, 215, 255]), px([0, 90, 0, 255]), px([90, 90, 90, 255], false, 8), px([0, 0, 0, 255], false, 8), px([0, 0, 0, 255], true), px([0, 0, 0, 255])], u = new Float32Array(168); u.fill(1, 0, 48); u[51] = 1; const uniform = bufferOf(d, u, U.UNIFORM), none = bufferOf(d, new Uint8Array(16), U.STORAGE);
    const group = d.createBindGroup({ layout: this.setLayout, label: 'plate', entries: [base, rest[0], rest[1]].map((t, binding) => ({ binding, resource: t.createView() as GPUBindingResource })).concat([{ binding: 3, resource: rest[2].createView({ dimension: '2d-array' }) }, { binding: 4, resource: rest[3].createView({ dimension: '2d-array' }) }, { binding: 5, resource: rest[4].createView() }, { binding: 6, resource: rest[5].createView() }, { binding: 7, resource: { buffer: uniform } }, { binding: 8, resource: { buffer: none } }, { binding: 9, resource: { buffer: none } }]) });
    const meta = { nodes: [{ name: 'plate', parent: null, lo: g.lo, size: g.size, pivot: [0, 0, 0], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], draws: [{ kind: 'opaque', first: 0, count: g.ib.length, lod: 0, hero: 0, name: 'plate' }] }], plain: true, prtScale: [] } as unknown as SetMeta, nodes: Node[] = meta.nodes.map(m => ({ meta: m, id: 0, rest: mat4.create(), inv: mat4.create(), local: mat4.create() }));
    const own: CarSet = { name: 'plate', meta, vb: bufferOf(d, g.vb, U.VERTEX | U.STORAGE, 'plate'), ib: bufferOf(d, g.ib, U.INDEX, 'plate'), group, nodes, morph: false, uniform, decals: false, plain: () => group, free: () => { base.destroy(); for (const t of rest) t.destroy(); own.vb.destroy(); own.ib.destroy(); uniform.destroy(); none.destroy(); } }; this.plateText = ''; this.install(own); this.replate();
  }
  private replate() { const t = this.plateTex, k = paint.digits + paint.letters; if (!t || k === this.plateText) return; this.plateText = k; let from = drawPlate(), w = 1024, h = 512; for (let m = 0; m < 8; m++) { this.gpu.queue.copyExternalImageToTexture({ source: from }, { texture: t, mipLevel: m, premultipliedAlpha: true }, [w, h]); w >>= 1; h >>= 1; const n = document.createElement('canvas'); n.width = w; n.height = h; const c = n.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(from, 0, 0, w, h); from = n; } }
  private textures: Textures | null = null; private painted = 0;
  /** الثقوب: تنكتب فقط لما تتغير */ holes: { seen(t: number, out: Float32Array): number } | null = null; holesAt = 0; private pierced = -1; private shade = [-1, -1]; private punch = new Float32Array(96); private punchWas = new Float32Array(96);
  private pierce() { const s = this.sets.get('exterior'); if (!s?.decals) return; const n = this.holes?.seen(this.holesAt, this.punch) ?? 0, k = glassTint(); if (this.painted !== 0 && k[0] === this.shade[0] && k[1] === this.shade[1] && n === this.pierced && this.punch.every((x, i) => i >= n * 4 || x === this.punchWas[i])) return; this.pierced = n; this.shade = k; this.punchWas.set(this.punch); this.gpu.queue.writeBuffer(s.uniform, 272, new Float32Array([n, k[0], k[1], 0])); if (n) this.gpu.queue.writeBuffer(s.uniform, 288, this.punch); }
  /** اللون والملصقات المختارة إلى معالج الرسوم، فقط إذا تغيرت */
  repaint() {
    this.replate();
    this.pierce();
    const s = this.sets.get('exterior'), X = this.textures, q = this.gpu.queue; if (!s?.stick || !X || this.painted === paintVersion()) return; this.painted = paintVersion(); q.writeBuffer(s.uniform, 256, new Float32Array([...paintColor(), 1]));
    const list = drawDecals().slice(0, 5); if (!list.some(e => e)) { s.stick(null); return; } while (list.length < 5) list.push(null); const empty = document.createElement('canvas'); empty.width = DECAL.w; empty.height = DECAL.h; empty.getContext('2d');
    s.stick(X.source(list.map(e => (e ?? empty) as HTMLCanvasElement), { kind: 'color', layers: 5, mips: DECAL.mips, premul: true, label: 'stickers' }));
  }
  node(name: string): Node | undefined { return this.nodes.find(n => n.meta.name === name); }

  /** Set the turn of a node about the axes of its own frame: rotation vector in radians, and a shift. */
  pose(name: string, rx = 0, ry = 0, rz = 0, tx = 0, ty = 0, tz = 0) {
    for (const n of this.nodes) if (n.meta.name === name) {
      const a = Math.hypot(rx, ry, rz), m = this.tmp; if (a > 1e-9) mat4.axisAngle(m, rx / a, ry / a, rz / a, a); else mat4.translation(m, 0, 0, 0); m[12] = tx; m[13] = ty; m[14] = tz;
      mat4.mul(this.tmp2, n.rest, m); mat4.mul(n.local, this.tmp2, n.inv);
    }
  }

  /** Matrices of all nodes to the graphics card, and the step of each node since the last frame (now -> then) for the anti-aliasing. */
  cloth = 0;
  readonly squash = new Float32Array(4);
  upload() {
    const f = this.nodeData; for (const n of this.nodes) {
      const o = n.id * NODE_FLOATS, parent = n.meta.parent ? this.node(n.meta.parent) : undefined, w = parent && parent !== n ? mat4.mul(this.tmp, parent.local, n.local) : n.local, was = this.prev.get(n.id) ?? mat4.copy(mat4.create(), w), st = mat4.mul(this.tmp2, was, mat4.invRigid(this.tmp2, w));
      f.set([n.meta.lo[0], n.meta.lo[1], n.meta.lo[2], /^(wheel|hub|arm|flap)_/.test(n.meta.name) ? 1 : 0, n.meta.size[0], n.meta.size[1], n.meta.size[2], n.meta.name === 'head' ? -1 - this.cloth : this.squash[tyres[n.meta.name]] ?? 0, w[0], w[4], w[8], w[12], w[1], w[5], w[9], w[13], w[2], w[6], w[10], w[14]], o);
      f.set([st[0], st[4], st[8], st[12], st[1], st[5], st[9], st[13], st[2], st[6], st[10], st[14]], o + 20); this.prev.set(n.id, mat4.copy(was, w));
    }
    const b = this.bones, was = this.bonesWas ?? b; for (let k = 0; k < BONES; k++) { const o = (MAX_NODES + k) * NODE_FLOATS + 8; f.set(b.subarray(k * 12, k * 12 + 12), o); f.set(was.subarray(k * 12, k * 12 + 12), o + 12); } (this.bonesWas ??= new Float32Array(b.length)).set(b); this.gpu.queue.writeBuffer(this.nodeBuf, 0, f);
  }

  pipe(kind: string, formats: GPUTextureFormat[], o: { depthOnly?: boolean; blend?: boolean; frontFace?: GPUFrontFace }) {
    const key = `${kind} ${formats} ${o.depthOnly} ${o.frontFace}`; let p = this.pipes.get(key); if (p) return p; const d = this.gpu.device, blend: GPUBlendState | undefined = o.blend ? { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } : undefined;
    p = d.createRenderPipeline({ label: `car ${key}`, layout: d.createPipelineLayout({ bindGroupLayouts: [this.frameLayout, this.layout, this.setLayout] }),
      vertex: { module: this.module, entryPoint: o.depthOnly ? 'car_depth' : 'car_vertex', buffers: [{ arrayStride: 20, attributes: [{ shaderLocation: 0, offset: 0, format: 'unorm16x4' }, { shaderLocation: 1, offset: 8, format: 'snorm16x2' }, { shaderLocation: 2, offset: 12, format: 'snorm8x4' }, { shaderLocation: 3, offset: 16, format: 'unorm16x2' }] }] },
      ...(o.depthOnly ? {} : { fragment: { module: this.module, entryPoint: `car_${kind}${formats.length > 1 && !blend ? '_two' : ''}`, targets: formats.map((format, i) => ({ format, ...(blend ? i ? { writeMask: 0 } : { blend } : {}), ...(kind === 'print' ? { writeMask: 8 } : {}) })) } }), primitive: { topology: 'triangle-list', cullMode: o.depthOnly || kind === 'glass' || kind === 'print' ? 'none' : 'back', frontFace: o.frontFace ?? 'ccw' }, depthStencil: o.depthOnly ? { ...depthState(), depthBias: -2, depthBiasSlopeScale: -2 } : depthState(!o.blend && kind !== 'print') });
    this.pipes.set(key, p); return p;
  }

  draw(pass: GPURenderPassEncoder | GPURenderBundleEncoder, frame: GPUBindGroup, offsets: number[], group: GPUBindGroup, v: CarView, formats: GPUTextureFormat[], o: { depthOnly?: boolean; frontFace?: GPUFrontFace } = {}) {
    pass.setBindGroup(0, frame, offsets); pass.setBindGroup(1, group);
    for (const name of v.sets.includes('exterior') && !o.depthOnly ? [...v.sets, 'plate'] : v.sets) { if (VEHICLE.closed && name !== 'exterior' && name !== 'plate') continue;
      const s = this.sets.get(name);
      if (!s) continue;
      const hurt = this.hurt?.on ? this.hurt : null;
      const bent = name === 'exterior' ? hurt : null;
      const walls = null as null | NonNullable<typeof hurt>['cabin'];
      pass.setBindGroup(2, s.group);
      pass.setVertexBuffer(0, walls?.vb ?? s.vb);
      pass.setIndexBuffer(walls?.ib ?? s.ib, 'uint32');
      const requested = name === 'shemagh' ? Number(!!v.lightHead) : v.lod;
      const lod = s.nodes.some(n => n.meta.draws.some(x => x.lod === requested)) ? requested : 0;
      for (const kind of v.kinds) { if (kind === 'glass' && windows.down) continue; let set = false; for (const n of s.nodes) if (!bent || n.meta.name !== 'body' && !bent.lost.has(n.meta.name)) for (const x of n.meta.draws) { if ((kind === 'print' ? x.kind !== 'glass' : x.kind !== kind) || (x.lod ?? 0) !== lod || (v.hero && x.hero === 0) || v.without?.some(w => x.name?.startsWith(w))) continue; if (!set) { pass.setPipeline(this.pipe(kind, formats, { ...o, blend: kind === 'glass' })); set = true; } const id = n.id | (((x.index ?? 0) & 255) << 8), more = x.name && walls?.more.get(x.name); pass.drawIndexed(x.count, 1, x.first, 0, id); if (more) pass.drawIndexed(more[1], 1, more[0], 0, id); } }
      bent?.draw(pass, windows.down ? { ...v, kinds: v.kinds.filter(k => k !== 'glass') } : v, lod, formats, o);
    }
  }
}
