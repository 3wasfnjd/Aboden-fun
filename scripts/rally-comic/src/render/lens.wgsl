// عمق العدسة: السيارة واضحة والخلفية تنعّم مثل كاميرا بعدسة مفتوحة. نجمع من دائرة حول كل نقطة، واللي قدام يغطي اللي ورا وليس العكس.
struct O { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn full(@builtin(vertex_index) i: u32) -> O { var o: O; let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); o.pos = vec4f(p * vec2f(2, -2) + vec2f(-1, 1), 0, 1); o.uv = p; return o; }
struct L { size: vec4f, k: vec4f }                                          // size: w h 1/w 1/h. k: مسافة التركيز، القوة، أكبر نصف قطر بالبكسل، مسافة واضحة حول التركيز
@group(0) @binding(0) var<uniform> P: L;
@group(0) @binding(1) var color: texture_2d<f32>;
@group(0) @binding(2) var motion: texture_2d<f32>;
@group(0) @binding(3) var lin: sampler;
fn far_of(q: vec4f) -> f32 { return select(q.z, 4000.0, q.z <= .01); }
fn blur_of(q: vec4f) -> f32 { if (q.w > .01 && q.w < .6) { return 0.0; } let d = far_of(q); let o = d - P.k.x; let e = P.k.x + sign(o) * max(abs(o) - P.k.w, 0.0); return min(P.k.y * abs(1 - P.k.x / max(e, .2)), P.k.z); }
@fragment fn lens(i: O) -> @location(0) vec4f {
  let hi = vec2i(P.size.xy) - 1; let at = vec2i(i.pos.xy); let me = textureLoad(motion, at, 0); let z0 = far_of(me); let r0 = blur_of(me); let c0 = textureLoad(color, at, 0); var sum = c0.rgb; var n = 1.0;
  let turn = fract(52.9829189 * fract(dot(i.pos.xy, vec2f(.06711056, .00583715)))) * 6.2831853; let most = P.k.z; let taps = 34.0;
  for (var k = 1.0; k <= taps; k += 1) {
    let r = most * sqrt(k / taps); let a = turn + k * 2.3999632; let p = i.pos.xy + vec2f(cos(a), sin(a)) * r; let q = textureLoad(motion, clamp(vec2i(p), vec2i(0), hi), 0); let z = far_of(q); var s = blur_of(q); if (z > z0 * 1.03) { s = min(s, r0 * 1.6); }
    let c = min(textureSampleLevel(color, lin, p * P.size.zw, 0).rgb, vec3f(60)); let m = smoothstep(r - .75, r + .75, s); sum += mix(sum / n, c, m); n += 1;
  }
  return vec4f(sum / n, c0.a);
}
