/** أشعة الشمس في الهوا بين المباني: نص الدقة، كم خطوة على طول النظر تسأل خريطة ظل المدينة، وبعدها تنعيم يحترم الحواف. النتيجة يقرأها الضباب (shaft_at). */
import type { Renderer } from './renderer'; import { SHARED } from './shared'; import { VIEW_BYTES, entry, layoutOf } from './layouts'; import { shader } from '../core/gpu'; import type { FrameInput } from './parts';
const FORMAT: GPUTextureFormat = 'rg16float';
const code = /* wgsl */`
struct FsOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn shaft_vs(@builtin(vertex_index) i: u32) -> FsOut { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); var o: FsOut; o.pos = vec4f(p.x * 2 - 1, 1 - p.y * 2, 0, 1); o.uv = p; return o; }
@group(1) @binding(0) var depthIn: texture_depth_2d; @group(1) @binding(1) var shadeTex: texture_2d<f32>; @group(1) @binding(2) var<uniform> P: vec4f; @group(1) @binding(3) var last: texture_2d<f32>;
CITY_SPOT
/** هل الشمس توصل للنقطة في الهوا؟ ننزل على خط الشمس لين الأرض ونسأل الظل هناك */
fn lit(p: vec3f, tail: vec2f) -> f32 { let q = spot(p.xy - tail * max(p.z, 0.0)); if (!q.ok) { return 1.0; } let s = textureSampleLevel(shadeTex, linearRepeat, city_uv(q), 0).rg; return smoothstep(.22, .95, mix(s.g, s.r, golden_mix())); }
@fragment fn march(i: FsOut) -> @location(0) vec4f {
  let hi = vec2i(textureDimensions(depthIn)) - 1; let c = min(vec2i(i.pos.xy) * 2 + vec2i(i32(F.frame & 1u), i32((F.frame >> 1u) & 1u)), hi); let z = textureLoad(depthIn, c, 0); if (z <= 0) { return vec4f(1, 1e4, 0, 0); }
  let rel = rel_from_depth((vec2f(c) + .5) * V.size.zw, z); let dist = length(rel); let dir = rel / dist; let l = min(dist, P.y); let j = noise4(i.pos.xy, F.frame).x; let tail = F.sunDir.xy / max(F.sunDir.z, .12); var sum = 0.0; var ws = 0.0;
  for (var k = 0.0; k < P.x; k += 1) { let t = l * sq((k + j) / P.x); let w = (k + j) / P.x; sum += lit(V.cam + unfold(dir * t), tail) * w; ws += w; } return vec4f(mix(1.0, .10 + 1.35 * sum / max(ws, 1e-4), min(l / dist * 1.4, 1.0)), dist, 0, 0);
}
@fragment fn soften(i: FsOut) -> @location(0) vec4f {
  let hi = vec2i(textureDimensions(last)) - 1; let c = textureLoad(last, vec2i(i.pos.xy), 0); if (c.g > 5e3) { return c; } var s = c.r; var ws = 1.0; let lc = log2(max(c.g, .1));
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { if (x == 0 && y == 0) { continue; } let q = textureLoad(last, clamp(vec2i(i.pos.xy) + vec2i(x, y) * 2, vec2i(0), hi), 0); let w = exp(-abs(log2(max(q.g, .1)) - lc) * 6) * .8; s += q.r * w; ws += w; } } return vec4f(s / ws, c.g, 0, 0);
}`;
export class Shafts {
  /** خطوات، ٠ = مطفي (الرسوم الخفيفة) */ steps = 9;
  private layout: GPUBindGroupLayout; private pipes: GPURenderPipeline[] = []; private buf: GPUBuffer; private bound: GPUTexture | null = null; private air: GPUTexture[] = []; private groups: GPUBindGroup[] = [];
  constructor(private R: Renderer, private shade: GPUTexture, spot: string) {
    const d = R.gpu.device, { tex, uni } = entry; this.layout = layoutOf(R.gpu, 'shafts', [tex(0, 'depth', '2d', 2), tex(1, 'float', '2d', 2), uni(2, false, 2), tex(3, 'float', '2d', 2)]); this.buf = d.createBuffer({ size: 16, usage: 72 });
    const m = shader(d, SHARED + '\n' + code.replace('CITY_SPOT', spot), 'shafts'), layout = d.createPipelineLayout({ bindGroupLayouts: [R.frameLayout, this.layout] }); this.pipes = ['march', 'soften'].map(entryPoint => d.createRenderPipeline({ label: 'shafts ' + entryPoint, layout, vertex: { module: m, entryPoint: 'shaft_vs' }, fragment: { module: m, entryPoint, targets: [{ format: FORMAT }] } }));
  }
  encode(enc: GPUCommandEncoder, i: FrameInput) {
    const R = this.R, d = R.gpu.device; if (!this.steps || (i.air?.[8] ?? 1) < .08) { R.shaft = null; return; }
    if (this.bound !== R.t.depth) { this.bound = R.t.depth; this.air.forEach(t => t.destroy()); this.air = [0, 1].map(k => d.createTexture({ label: 'shafts ' + k, size: [Math.max(1, R.rw >> 1), Math.max(1, R.rh >> 1)], format: FORMAT, usage: 4 | 16 })); this.groups = [R.white, this.air[0]].map(t => d.createBindGroup({ layout: this.layout, entries: [{ binding: 0, resource: R.t.depth.createView() }, { binding: 1, resource: this.shade.createView() }, { binding: 2, resource: { buffer: this.buf } }, { binding: 3, resource: t.createView({ baseMipLevel: 0, mipLevelCount: 1 }) }] })); }
    R.gpu.queue.writeBuffer(this.buf, 0, new Float32Array([this.steps, 420, 0, 0])); for (let k = 0; k < 2; k++) { const p = enc.beginRenderPass({ label: 'shafts', colorAttachments: [{ view: this.air[k].createView(), loadOp: 'clear', storeOp: 'store' }], timestampWrites: R.timer.pass('shaft') }); p.setPipeline(this.pipes[k]); p.setBindGroup(0, R.group, [R.main.slot * VIEW_BYTES]); p.setBindGroup(1, this.groups[k]); p.draw(3); p.end(); } R.shaft = this.air[1];
  }
}
