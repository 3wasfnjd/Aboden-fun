/** تمريرتان للإعادة فقط: عدسة مفتوحة قبل الفيلم، وتأثيرات الستايل بعده. ما تكلف شي أثناء اللعب. */
import type { Renderer } from './renderer';
import type { FrameInput } from './parts';
import { reel } from '../reel';
import lensCode from './lens.wgsl?raw';
import reelCode from './reel.wgsl?raw';
const USE = () => GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
export class ReelPass {
  private lens!: GPURenderPipeline; private last!: GPURenderPipeline; private a: GPUBuffer; private b: GPUBuffer; private lin: GPUSampler; private soft: GPUTexture | null = null; private pic: GPUTexture | null = null; private w = 0; private h = 0; private groups = new Map<GPUTexture, GPUBindGroup>(); private end: GPUBindGroup | null = null;
  private born = 0; private seed = 0; private hitAt = -99; private hit = 0; private focus = 0; private aperture = 0;
  constructor(private R: Renderer) {
    const d = R.gpu.device, buf = (size: number) => d.createBuffer({ size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); this.a = buf(32); this.b = buf(112); this.lin = d.createSampler({ minFilter: 'linear', magFilter: 'linear' });
    const make = (code: string, entryPoint: string, format: GPUTextureFormat) => { const module = d.createShaderModule({ code, label: 'reel ' + entryPoint }); return d.createRenderPipeline({ layout: 'auto', label: 'reel ' + entryPoint, vertex: { module, entryPoint: 'full' }, fragment: { module, entryPoint, targets: [{ format }] } }); };
    this.lens = make(lensCode, 'lens', 'rgba16float'); this.last = make(reelCode, 'reel', R.gpu.canvasFormat);
  }
  private fit() { const { width: w, height: h } = this.R.opt; if (w === this.w && h === this.h && this.soft) return; this.free(); this.w = w; this.h = h; const d = this.R.gpu.device; this.soft = d.createTexture({ size: [w, h], format: 'rgba16float', usage: USE(), label: 'lens' }); this.pic = d.createTexture({ size: [w, h], format: this.R.gpu.canvasFormat, usage: USE(), label: 'reel' }); }
  /** نرجّع الذاكرة بعد الإعادة */
  free() { this.soft?.destroy(); this.pic?.destroy(); this.soft = this.pic = null; this.end = null; this.groups.clear(); }
  private pass(enc: GPUCommandEncoder, pipe: GPURenderPipeline, group: GPUBindGroup, view: GPUTextureView) { const p = enc.beginRenderPass({ label: pipe.label, colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }] }); p.setPipeline(pipe); p.setBindGroup(0, group); p.draw(3); p.end(); }
  /** قبل الفيلم: يرجع الصورة بعد العدسة */
  before(enc: GPUCommandEncoder, i: FrameInput, hdr: GPUTexture): GPUTexture {
    this.fit(); const S = reel.style, d = this.R.gpu.device, m = i.camera, c = i.car, want = Math.hypot(c[12] - m[12], c[13] - m[13], c[14] + .8 - m[14]); if (i.cut || !this.focus) { this.focus = want; this.born = i.time; this.seed++; } else this.focus += (want - this.focus) * (1 - Math.exp(-Math.max(i.dt, 1 / 240) * 9)); this.aperture = i.cockpit ? 0 : S.lens;
    for (const e of i.events ?? []) if (e.type === 'hit' && e.strength > .2) { this.hitAt = i.time; this.hit = Math.min(1, .35 + e.strength); }
    if (this.aperture <= 0 || hdr.width !== this.w || hdr.height !== this.h) return hdr; const f = Math.max(this.focus, 2.5), most = Math.min(.016 * this.h, 20), power = Math.min(this.aperture * .021 / (Math.max(i.tanY, .08) * f) * this.h, most * 1.6);
    d.queue.writeBuffer(this.a, 0, new Float32Array([this.w, this.h, 1 / this.w, 1 / this.h, f, power, Math.max(1.5, Math.min(most, power * 1.7)), 2.3])); let g = this.groups.get(hdr); const one = (t: GPUTexture) => t.createView({ baseMipLevel: 0, mipLevelCount: 1 });
    if (!g) this.groups.set(hdr, g = d.createBindGroup({ layout: this.lens.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: this.a } }, { binding: 1, resource: one(hdr) }, { binding: 2, resource: one(this.R.t.motion) }, { binding: 3, resource: this.lin }] })); this.pass(enc, this.lens, g, one(this.soft!)); return this.soft!;
  }
  /** الفيلم يرسم هنا بدل الشاشة */ get target() { return this.pic!.createView(); }
  after(enc: GPUCommandEncoder, i: FrameInput, out: GPUTextureView) {
    const F = reel.style.fx, d = this.R.gpu.device, asp = this.w / this.h, bars = F.bars && asp > 1 ? Math.min(1, asp / 2.39) : 0, none: [number, number, number] = [.5, .5, .5], u = new Float32Array(28);
    u.set([this.w, this.h, asp, this.seed % 97, i.time % 600, Math.max(0, i.time - this.born), Math.max(0, i.time - this.hitAt), this.hit, ...(F.dark ?? none), F.split ?? 0, ...(F.light ?? none), 0, F.lift ?? 0, F.punch ?? 0, F.sat ?? 1, F.mono ?? 0, F.tape ?? 0, bars, F.streak ?? 0, F.leak ?? 0, F.flash ?? 0, F.whip ?? 0, F.kick ?? 0, 0]); d.queue.writeBuffer(this.b, 0, u);
    this.end ??= d.createBindGroup({ layout: this.last.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: this.b } }, { binding: 1, resource: this.pic!.createView() }, { binding: 2, resource: this.lin }] }); this.pass(enc, this.last, this.end, out);
  }
}
