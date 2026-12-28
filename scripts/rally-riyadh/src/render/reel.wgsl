// آخر خطوة في مقطع الإعادة: درجة اللون، الشريطين، الوميض، تسرب الضوء، وشكل الكاسيت. الداخل والخارج بترميز sRGB.
struct O { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn full(@builtin(vertex_index) i: u32) -> O { var o: O; let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); o.pos = vec4f(p * vec2f(2, -2) + vec2f(-1, 1), 0, 1); o.uv = p; return o; }
struct S { size: vec4f, time: vec4f, dark: vec4f, light: vec4f, tone: vec4f, fx: vec4f, cut: vec4f }
// size: w h aspect بذرة اللقطة · time: ثوانٍ، عمر اللقطة، عمر الصدمة، قوتها · dark.w = split · tone: lift punch sat mono · fx: tape bars streak leak · cut: flash whip kick
@group(0) @binding(0) var<uniform> P: S;
@group(0) @binding(1) var pic: texture_2d<f32>;
@group(0) @binding(2) var lin: sampler;
fn h1(x: f32) -> f32 { return fract(sin(x * 127.1 + 11.7) * 43758.5453); }
fn h2(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn at(u: vec2f) -> vec3f { return textureSampleLevel(pic, lin, clamp(u, vec2f(.0005), vec2f(.9995)), 0).rgb; }
fn luma(c: vec3f) -> f32 { return dot(c, vec3f(.299, .587, .114)); }
@fragment fn reel(i: O) -> @location(0) vec4f {
  var uv = i.uv; let t = P.time.x; let age = P.time.y; let seed = P.size.w; let asp = P.size.z; let fresh = exp(-age * 9.0); let blow = P.time.w * exp(-P.time.z * 7.0) * P.cut.z;
  // الصدمة تهز الصورة وتدفعها لقدام
  uv += vec2f(sin(P.time.z * 71.0), cos(P.time.z * 57.0) / max(asp, .4)) * .010 * blow; let zoom = 1 - .045 * blow - .06 * P.cut.y * fresh; uv = .5 + (uv - .5) * zoom;
  let tape = P.fx.x;
  if (tape > 0) { let line = floor(uv.y * 270); let roll = fract(t * .11 + seed * .37); let band = smoothstep(.05, .0, abs(uv.y - roll)) * step(.55, h1(floor(t * 1.7))); uv.x += ((h2(vec2f(line, floor(t * 30))) - .5) * .0011 + band * (h2(vec2f(line, floor(t * 60))) - .5) * .016 + smoothstep(.972, 1.0, uv.y) * (.02 + .02 * h1(floor(t * 24))) * sin(uv.y * 900.0)) * tape; }
  var c: vec3f; let whip = P.cut.y * fresh; let away = uv - .5;
  if (whip > .03) { var s = vec3f(0); for (var k = 0; k < 9; k++) { s += at(.5 + away * (1 - .16 * whip * (f32(k) + h2(i.pos.xy)) / 9)); } c = s / 9; } else { c = at(uv); }
  if (blow > .02) { let o = away * .014 * blow; c.r = at(uv + o).r; c.b = at(uv - o).b; }
  if (tape > 0) { var y = luma(c); var q = vec3f(0); for (var k = 0; k < 7; k++) { q += at(uv + vec2f((f32(k) - 2.0) * .0019, .0012)); } q /= 7; let chroma = q - luma(q); y += (y - luma(at(uv - vec2f(.0022, 0)))) * .5; c = mix(c, vec3f(y) + chroma * 1.15, tape); }
  // خط ضوء أفقي من كل شي يلمع، مثل عدسات السينما العريضة
  if (P.fx.z > 0) { var s = vec3f(0); for (var k = -7; k <= 7; k++) { if (k == 0) { continue; } let x = f32(k) + (h2(i.pos.xy + 3) - .5); let q = at(uv + vec2f(x * .021 / max(asp, 1.0), 0)); let l = max(luma(q) - .90, 0.0) * 10; s += vec3f(.32, .55, 1.0) * l * l * exp(-abs(x) * .34); } c += s * .030 * P.fx.z; }
  // درجة اللون
  let l0 = saturate(luma(c)); c = mix(c, vec3f(dot(c, vec3f(.40, .45, .15))), P.tone.w); let soft = c * c * (3 - 2 * c); c = mix(c, soft, P.tone.y * 2);
  let sh = (1 - smoothstep(0, .55, l0)); let hi = smoothstep(.35, .95, l0); let base = vec3f(luma(c)); c = base + (c - base) * P.tone.z;
  let dk = P.dark.rgb - luma(P.dark.rgb); let lt = P.light.rgb - luma(P.light.rgb); c += P.dark.w * (dk * sh * (.10 + .5 * l0) + lt * hi * .22 * (1.12 - l0)); c = P.tone.x + c * (1 - P.tone.x);
  // ضوء يتسرب من طرف العدسة
  if (P.fx.w > 0) { let side = select(-1.0, 1.0, h1(seed) > .5); let e = saturate(.5 + side * (i.uv.x - .5)); let wave = .55 + .45 * sin(t * .7 + i.uv.y * 2.4 + seed); let k = P.fx.w * (pow(e, 5.0) * .42 * wave + pow(e, 2.0) * 1.1 * exp(-age * 3.2)); c = 1 - (1 - saturate(c)) * (1 - saturate(k * mix(vec3f(1.0, .34, .08), vec3f(1.0, .74, .36), e * wave))); }
  c += vec3f(1.0, .98, .94) * P.cut.x * exp(-age * 13.0);
  if (tape > 0) { let l = .5 + .5 * sin(i.uv.y * 540 * 3.14159); c = c * (.955 + .045 * l) + (h2(vec2f(floor(i.uv.x * 480), floor(i.uv.y * 270)) + fract(t) * 91) - .5) * .055; let drop = step(.9988, h2(vec2f(floor(i.uv.y * 270), floor(t * 30)))) * step(h2(vec2f(floor(i.uv.x * 14), floor(t * 30))), .3); c += drop * .5; }
  if (P.fx.y > 0 && abs(i.uv.y - .5) > P.fx.y * .5) { c = vec3f(0); }
  return vec4f(saturate(c), 1);
}
