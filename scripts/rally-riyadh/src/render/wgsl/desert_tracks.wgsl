// أثر الكفر في الرمل: r = عمق الحفرة (٠ … ٣٦ سم)، g = الرمل المدفوع على الجنبين (٠ … ١٤ سم). على الأسفلت r = سواد المطاط
struct Step { from_: vec2f, to: vec2f, half: f32, press: f32, hard: f32, side: f32, tread: f32, mess: f32, w0: f32, w1: f32 }
@group(0) @binding(0) var<uniform> S: array<Step, 4>;
const WIDE = 81.92; const EDGE = .26;
struct Out { @builtin(position) pos: vec4f, @location(0) p: vec2f, @location(1) @interpolate(flat) k: u32 }
@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32((i << 1u) & 2u) * 2 - 1, 1 - f32(i & 2u) * 2, 0, 1); }
@fragment fn nothing() -> @location(0) vec4f { return vec4f(0); }
/** أربع نسخ حتى يعبر الأثر حافة المربع */
@vertex fn piece(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> Out {
  let k = n >> 2u; let s = S[k]; let way = s.to - s.from_; let len = length(way); let t = select(vec2f(0, 1), way / max(len, 1e-5), len > 1e-4); let q = vec2f(-t.y, t.x); let e = s.half + EDGE; let end = select(e, .05, s.hard > .5); let c = vec2f(f32(i & 1u), f32((i >> 1u) & 1u)); let p = s.from_ + t * mix(-end, len + end, c.y) + q * mix(-e, e, c.x);
  let base = floor(s.to / WIDE); let f = fract(s.to / WIDE); let turn = base + vec2f(f32(n & 1u), f32((n >> 1u) & 1u)) * select(vec2f(-1), vec2f(1), f > vec2f(.5)); var o: Out; o.p = p; o.k = k; let u = p / WIDE - turn; o.pos = vec4f(u.x * 2 - 1, 1 - u.y * 2, 0, 1); return o;
}
fn h2(i: vec2i) -> f32 { var n = (u32(i.x) * 1597334677u) ^ (u32(i.y) * 3812015801u); n = (n ^ (n >> 15u)) * 2246822519u; n ^= n >> 13u; return f32(n & 0xffffu) / 65535.0; }
fn bumpy(p: vec2f) -> f32 { let i = vec2i(floor(p)); let f = fract(p); let u = f * f * (3 - 2 * f); return mix(mix(h2(i), h2(i + vec2i(1, 0)), u.x), mix(h2(i + vec2i(0, 1)), h2(i + vec2i(1, 1)), u.x), u.y) - .5; }
@fragment fn press(i: Out) -> @location(0) vec4f {
  let s = S[i.k]; let way = s.to - s.from_; let len = length(way); let t = select(vec2f(0, 1), way / max(len, 1e-5), len > 1e-4); let d = i.p - s.from_; let a = dot(d, t); let across = dot(d, vec2f(-t.y, t.x));
  if (s.hard > .5) { let x = abs(across); let e = 1 - smoothstep(s.half - .03, s.half + .02, x); let ribs = .72 + .28 * smoothstep(.0, .35, abs(fract(x / .052) - .5) * 2); return vec4f(max(s.press * ribs, 0.0), 0, 0, e * step(.02, s.press)); }
  // آخر كفر يمر هو اللي يترك نقشته: ما نرسم ورا القطعة حتى ما نمسح اللي قبلها
  if (s.press < .001 || (len > .0005 && a < -.012)) { discard; }
  // الحافة مو خط مسطرة: الرمل ينهار عليها
  let over = a - clamp(a, 0, len); let x = length(vec2f(across, over)) + (bumpy(i.p * 4.7) * .045 + bumpy(i.p * 11.3) * .030) * s.mess;
  let under = 1 - smoothstep(s.half - .022, s.half + .030, x);
  // نقشة الكفر: صفين أسنان مايلة متبادلة، وخط في النص، وأكتاف. w0 = المسافة من أول الأثر حتى ما تنقطع النقشة
  let u = across / s.half; let row = step(0.0, u); let q = abs(fract((a + s.w0) / .19 + abs(u) * .55 + row * .5) - .5) * 2; let gap = max(smoothstep(.50, .72, q), 1 - smoothstep(.07, .17, abs(u))); let lug = 1 - s.tread * gap * (1 - step(.0005, abs(over)));
  let r = (x - s.half - .070) / .048; let rim = exp(-r * r) * clamp(1 + s.side * sign(across) * .95, .1, 1.95) * (1 + bumpy(i.p * 7.3) * .9 * s.mess);
  return vec4f(under * lug * s.press / .36, (1 - under) * rim * min(s.press * .42, .12) / .14, 0, max(under, sat1(rim * 1.6)));
}
fn sat1(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
