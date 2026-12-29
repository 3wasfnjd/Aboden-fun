// أثر الكفر في الرمل: المضغوط (r) وحافتاه (g)
struct Step { from_: vec2f, to: vec2f, half: f32, press: f32, a: f32, b: f32 }
@group(0) @binding(0) var<uniform> S: array<Step, 4>;
const WIDE = 102.4;
struct Out { @builtin(position) pos: vec4f, @location(0) p: vec2f, @location(1) @interpolate(flat) k: u32 }
@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32((i << 1u) & 2u) * 2 - 1, 1 - f32(i & 2u) * 2, 0, 1); }
@fragment fn nothing() -> @location(0) vec4f { return vec4f(0); }
/** أربع نسخ حتى يعبر الأثر حافة المربع */
@vertex fn piece(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> Out {
  let k = n >> 2u; let s = S[k]; let way = s.to - s.from_; let len = length(way); let t = select(vec2f(0, 1), way / max(len, 1e-5), len > 1e-4); let q = vec2f(-t.y, t.x); let e = s.half + .22; let c = vec2f(f32(i & 1u), f32((i >> 1u) & 1u)); let p = s.from_ + t * mix(-.05, len + .05, c.y) + q * mix(-e, e, c.x);
  let base = floor(s.to / WIDE); let f = fract(s.to / WIDE); let turn = base + vec2f(f32(n & 1u), f32((n >> 1u) & 1u)) * select(vec2f(-1), vec2f(1), f > vec2f(.5)); var o: Out; o.p = p; o.k = k; let u = p / WIDE - turn; o.pos = vec4f(u.x * 2 - 1, 1 - u.y * 2, 0, 1); return o;
}
@fragment fn press(i: Out) -> @location(0) vec4f { let s = S[i.k]; let way = s.to - s.from_; let len = length(way); let t = select(vec2f(0, 1), way / max(len, 1e-5), len > 1e-4); let x = abs(dot(i.p - s.from_, vec2f(-t.y, t.x))); let lug = .82 + .18 * step(.5, fract(dot(i.p, t) * 9)); if (s.a > .5) { let e = 1 - smoothstep(s.half - .03, s.half + .02, x); let ribs = .72 + .28 * smoothstep(.0, .35, abs(fract(x / .052) - .5) * 2); return vec4f(e * s.press * ribs, 0, 0, 0); } let under = 1 - smoothstep(s.half - .05, s.half + .03, x); let rim = exp(-pow((x - s.half - .075) / .055, 2)); return vec4f(under * s.press * lug, rim * s.press, 0, 0); }
