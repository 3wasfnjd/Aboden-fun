// أرض المقطع: شوارع وأرصفة وحدائق تتكرر بالطول والعرض (src/world/city.ts). مستوية، وتنثني حول السيارة عند الرسم (fold).
struct Patch { at: vec2f, size: f32, reach: f32 }
struct Desert { tracks: vec4f, eye: vec4f }
@group(1) @binding(0) var classTex: texture_2d<f32>;                       // خانة ٢ م: بُعدنا داخل الشارع، الحديقة، المبنى، المواقف (±٨ م)
@group(1) @binding(1) var ripple: texture_2d<f32>;
@group(1) @binding(2) var heights: texture_2d<f32>;                        // طعوس الثمامة، تتكرر كل ١٠٢٤ م
@group(1) @binding(3) var trackTex: texture_2d<f32>;                       // آثار الكفرات: ١٠٢٫٤ × ١٠٢٫٤ م حول السيارة، تلتف
@group(1) @binding(4) var<uniform> D: Desert;
@group(1) @binding(5) var shopTex: texture_2d<f32>;                        // لوحات المحلات
@group(1) @binding(7) var shadeTex: texture_2d<f32>;                       // ظل المباني والأشجار، ١ م
@group(1) @binding(8) var treeTex: texture_2d<f32>;
fn loop_y(y: f32) -> f32 { return y - floor(y / PERIOD) * PERIOD; }
/** مكان النقطة في خريطة المدينة، نفس source() في city.ts. side = داخل النسخ الثلاث بالعرض */
struct Spot { x: f32, y: f32, ok: bool }
fn spot(p: vec2f) -> Spot { return Spot(p.x - floor(p.x / CITY_WIDE) * CITY_WIDE, p.y - floor(p.y / CITY) * CITY, true); }
fn city_uv(s: Spot) -> vec2f { return vec2f(s.x / CITY_WIDE, s.y / CITY); }
/** رقم ثابت لكل نسخة من المقطع، نفس copyOf */
fn copy_of(k: vec2f) -> f32 { return fract(sin(k.x * 12.9898 + (k.y - floor(k.y / 8) * 8) * 78.233) * 43758.5453); }
fn ground_height(p: vec2f) -> f32 { return 0.0; }
fn damp_at(z: f32) -> f32 { return max(max(z, .8 * smoothstep(0, .25, z)) * F.wet, F.air.z); }
/** نور سيارتي: دائرتان قدامها، تكمّل بعيد وتخف */
fn headlight(rel: vec3f, n: vec3f) -> vec3f {
  if (F.lamps.x < .01) { return vec3f(0); } let p = beside(rel); if (p.y < CAR_LAMP.y || p.y > 130 || abs(p.x) > 45) { return vec3f(0); } var e = 0.0;
  for (var k = 0; k < 2; k++) { let d = p - vec3f(CAR_LAMP.x * f32(k * 2 - 1), CAR_LAMP.yz); let y = max(d.y, .02); let t = d.xz / y; let far = length(d); let l = -(F.carX * d.x + F.carY * d.y + F.carZ * d.z) / far; let wide = exp(-t.x * t.x * 12) + .16 * exp(-t.x * t.x * 1.6); let up = exp(-sq(t.y + .04) * 16) * mix(1.0, .22, smoothstep(-.012, .035, t.y)); e += wide * up * smoothstep(.2, 3.2, y) / (1 + sq(y / 24)) * mix(max(dot(n, l), 0), 1, .42); }
  return vec3f(1, .90, .72) * (e * F.lamps.x * mix(.16, 1.0, F.airLow.w) * 4.2);
}
fn night() -> f32 { return smoothstep(.3, .9, F.airLow.w); }
/** أعمدة الشوارع: بقعة تحت كل عمود، ونور عام من المدينة */
fn pools(y: f32, d: f32, wide: f32) -> f32 { let a = (fract(y / LAMP_GAP + .5) - .5) * LAMP_GAP; let b = max(abs(d) - 3, 0.0); return exp(-a * a / 260 - b * b / wide); }
fn street(p: vec2f) -> vec3f {
  if (F.airLow.w < .3) { return vec3f(0); } let q = spot(p); var e = 1.5 * pools(p.y, q.x - AVE, 80); let c = cross_in(q.y); e += .7 * exp(-sq(max(-c.x, 0.0)) / 60) * (.6 + .4 * cos(p.x * .1745)); let b = min(q.x, CITY_WIDE - q.x); e += .55 * exp(-sq(max(b - 4, 0.0)) / 40) * (.6 + .4 * cos(p.y * .2)); let y = vec2f(q.x, q.y) - YARD_AT; e += 1.5 * exp(-dot(y, y) / 1500); return vec3f(1, .76, .47) * (e + .13) * night();
}
/** ظل المباني: محسوب لشمس الظهر، ووقت المغرب الشوارع كلها ظل */
fn shade_read(uv: vec2f) -> f32 { let s = textureSampleLevel(shadeTex, linearRepeat, uv, 0).rg; return mix(s.g, s.r, golden_mix()); }
/** ظل ناعم: حاد عند أصل المبنى ويتوسع كل ما بعدنا عنه، مثل ظل الشمس الحقيقي */
fn shade_at(p: vec2f) -> f32 {
  let q = spot(p); let uv = city_uv(q); let near = textureSampleLevel(classTex, linearRepeat, uv, 0).b * 16 - 8; let r = mix(.5, mix(3.6, 1.9, golden_mix()), smoothstep(-1.0, -7.5, near)); let k = r / vec2f(CITY_WIDE, CITY); var s = shade_read(uv) * 2;
  s += shade_read(uv + k * vec2f(.92, .38)) + shade_read(uv + k * vec2f(-.38, .92)) + shade_read(uv + k * vec2f(-.92, -.38)) + shade_read(uv + k * vec2f(.38, -.92)); s /= 6; return mix(s, min(s, .22), smoothstep(.27, .17, F.sunDir.z));
}

struct SandOut { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) p: vec2f, @location(2) n: vec3f }
@vertex fn sand_vertex(@location(0) g: vec2f, @location(1) at: vec2f, @location(2) size: vec2f) -> SandOut {
  let cell = size.x / 16; var p = at + g * cell; let far = distance(p, V.cam.xy); let m = smoothstep(.66, .96, far / size.y); p -= fract(g * .5) * 2 * cell * m; var o: SandOut; o.rel = vec3f(p, 0) - V.cam; o.p = p; o.pos = V.viewProj * vec4f(fold(o.rel), 1); o.n = vec3f(0, 0, 1); return o;
}

fn turned(p: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(p.x * c - p.y * s, p.x * s + p.y * c); }
fn ripples(p: vec2f) -> vec4f { return textureSample(ripple, linearRepeat, p); }
/** نفس الإحداثيات لكن بدقة ثابتة مهما بعدنا عن أول العالم (الإزاحة عن الكاميرا + كسر مكانها) */
fn near_uv(rel: vec2f, size: f32) -> vec2f { return rel / size + fract(V.cam.xy / size); }
/** ظل التماس تحت السيارة: بدونه تبان طايرة */
fn under_car(w: vec3f) -> f32 {
  let r = w - F.carPos; if (dot(r, r) > 25) { return 1.0; } let l = vec3f(dot(r, F.carX), dot(r, F.carY), dot(r, F.carZ)); let q = max(abs(l.xy) - vec2f(CAR_SIDE - .35, CAR_AXLE + .45), vec2f(0)); let down = -vec3f(F.carX.z, F.carY.z, F.carZ.z); let fall = normalize(down.yz + vec2f(0, -1e-4)); let body = exp(-dot(q, q) * 5.5); var feet = 0.0;
  for (var k = 0; k < 4; k++) { let hub = vec3f(select(-CAR_HALF, CAR_HALF, (k & 1) == 1), select(-CAR_AXLE, CAR_AXLE, k > 1), CAR_TYRE); let c = l - hub - vec3f(clamp(down.x * 6, -1, 1) * CAR_WIDE * .45, fall * CAR_TYRE); let gap = max(dot(c, down), 0); let e = vec2f(c.x * 4.6, dot(c.yz, vec2f(-fall.y, fall.x)) * 3.0); feet = max(feet, exp(-dot(e, e)) * exp(-gap * 9)); }
  return 1 - max(.78 * body * exp(-max(-l.z - .10, 0) * 2.4), .92 * feet);
}
/** خط بعرض w حول x، ناعم بحجم البكسل */
fn stripe(x: f32, w: f32, px: f32) -> f32 { return sat((w * .5 - abs(x)) / px + .5) * min(1.0, w / px); }
/** خطوط متقطعة على طول الطريق: ٣ م خط و٦ م فاضي */
fn dashes(s: f32, pl: f32) -> f32 { let q = fract(s / 9) * 9; return mix(smoothstep(0, .1 + pl, q) * smoothstep(3.0 + pl, 2.9, q), .33, smoothstep(1.5, 5.0, pl)); }
/** بُعد داخل مستطيل طريق: موجب جوّا */
fn cross_in(y: f32) -> vec2f { var b = -1e3; var w = 0.0; for (var i = 0; i < CROSS_N; i++) { var d = y - CROSS[i].x; d -= round(d / CITY) * CITY; let e = CROSS[i].y - abs(d); if (e > b) { b = e; w = d; } } return vec2f(b, w); }

/** نتوءات الأسفلت: حصى صغير وتموج واسع من نفس خريطة العمودي */
fn road_bump(rel: vec3f, far: f32) -> vec2f { let a = ripples(near_uv(rel.xy, .61)).xy * 2 - 1; let b = ripples(near_uv(rel.yx, 6.7)).xy * 2 - 1; return a * .075 * smoothstep(24, 4, far) + b * .030 * smoothstep(110, 20, far); }
struct Paint { base: vec3f, n: vec3f, rough: f32, spec: f32, tar: f32, sand: f32 }
fn rg(p: vec2f, dx: vec2f, dy: vec2f, size: f32) -> vec4f { return textureSampleGrad(ripple, linearRepeat, p / size, dx / size, dy / size); }
/** اللون والملمس لنقطة على أرض المقطع */
fn city_paint(p: vec2f, rel: vec3f, far: f32) -> Paint {
  let s0 = spot(p); let dx = dpdx(p); let dy = dpdy(p); let x = s0.x; let y = s0.y; let uvs = vec2f(CITY_WIDE, CITY); let c = (textureSampleGrad(classTex, linearRepeat, city_uv(s0), dx / uvs, dy / uvs) * 255 - 127.5) / 127.5 * 8; let px = max(max(fwidth(p.x), fwidth(p.y)), 1e-4); let pl = max(fwidth(p.y), 1e-4); let pc = max(fwidth(p.x), 1e-4);
  let grit = ripples(near_uv(rel.xy, 1.9)).b; let r3 = ripples(near_uv(rel.xy, .43)).xyz * 2 - 1; let big = ripples(p / 71.0).b; let wide = ripples(p / vec2f(31.0, 190.0)).b; let close = smoothstep(40, 8, far); let bumps = road_bump(rel, far); let kind = copy_of(floor(p / uvs));
  let od = x - AVE; let a = abs(od); let ci = cross_in(y); let ave = AVE_W - a; let bx = min(x, CITY_WIDE - x); let back = BACK_W - bx; let yq = vec2f(x - YARD_AT.x, max(abs(y - YARD_AT.y) - YARD_L, 0.0)); let yard = YARD_R - length(yq); let gate = min(6 - abs(y - YARD_AT.y), min(x - YARD_AT.x, AVE - x)); let main_ = max(max(ave, back), max(ci.x, max(yard, gate)));
  // الجزيرة الوسطية تنقطع عند التقاطعات وعند مدخل الساحة
  let isle = select(-1.0, min(min(1.25 - a, -ci.x - 9), abs(y - YARD_AT.y) - 12), ave > 0); let road = main_; let on = smoothstep(-px * .5, px * .5, road) * (1 - smoothstep(-px * .5, px * .5, isle));
  // أسفلت: حصى وبقع ورقع وتشققات مرممة، مثل شارع مستعمل
  var o: Paint; var tar = vec3f(.098, .096, .094) * (.97 + .40 * (grit - .5) * close + .26 * (wide - .5) + .22 * (big - .5)); { let g = p / vec2f(5.2, 11.0) + kind * 7; let id = floor(g); let h = hash1((u32(i32(id.x)) * 1597334677u) ^ (u32(i32(id.y)) * 3812015801u)); let q = abs(fract(g) - .5) * vec2f(5.2, 11.0); let half_ = vec2f(1.1 + 1.3 * fract(h * 17), 1.6 + 3.2 * fract(h * 31)); let ed = max(q.x - half_.x, q.y - half_.y); let patch_ = step(.80, h) * smoothstep(px, -px, ed); tar = mix(tar, tar * mix(.70, 1.22, fract(h * 53)), patch_); tar *= 1 - .45 * step(.80, h) * stripe(ed, .10, px);
    let crack = abs(ripples(p / 13.7).b - .5) + abs(ripples(p.yx / 31.0).b - .5) * .5; tar *= 1 - .55 * smoothstep(.030, .012, crack) * smoothstep(70, 20, far); let worn = exp(-sq((abs(fract((a - 1.7) / 3.45) - .5) * 3.45 - .85) / .36)); tar *= 1 + .10 * worn * step(1.7, a) * step(a, 12);
    // أغطية المناهل
    let m = p / vec2f(6.9, 47.0) + .37; let mi = floor(m); let mh = hash1((u32(i32(mi.x)) * 747796405u) ^ (u32(i32(mi.y)) * 2891336453u)); let mq = (fract(m) - .5) * vec2f(6.9, 47.0) - vec2f(0, (mh - .5) * 30); let ml = length(mq); if (mh > .45 && ml < .8) { let lid = smoothstep(.40 + px, .40 - px, ml); tar = mix(tar * (1 - .35 * smoothstep(.62, .42, ml)), vec3f(.16, .155, .145) * (.8 + .4 * step(.5, fract(mq.x * 9)) * step(.5, fract(mq.y * 9))), lid); } }
  var white = 0.0; var gold = 0.0; let clear_ = smoothstep(1.5, 2.5, -ci.x); let open = smoothstep(.5, 1.5, a - AVE_W) * smoothstep(.2, 1.0, bx - BACK_W);
  if (ave > 0) { white += (stripe(a - 5.25, .14, pc) + stripe(a - 8.55, .14, pc) + stripe(a - 11.75, .14, pc)) * dashes(y, pl) * clear_; gold += stripe(a - 1.65, .14, pc) * clear_ * step(isle, -.0) ; white += stripe(a - 11.9, .12, pc) * step(.94, fract(y / 6.2)) * 0.0; }
  else if (back > 0) { white += stripe(bx, .12, pc) * dashes(y, pl) * clear_; }
  if (ci.x > 0) { let q = abs(ci.y); gold += (stripe(q - .17, .12, pl)) * open; let ln = max(round(q / 3.6), 1.0); white += stripe(q - ln * 3.6, .13, pl) * step(ln * 3.6, ci.x + q - 1.4) * dashes(p.x, pc) * open; }
  // خطوط المشاة: برتقالية مثل المشهد
  if (ave > .5 && -ci.x > 2.2 && -ci.x < 6.4 && isle < 0) { gold += 1.25 * mix(step(.5, fract(od / 1.3)), .5, smoothstep(.3, 1.1, pc)) * smoothstep(2.2, 2.5, -ci.x) * smoothstep(5.4, 5.1, -ci.x); white += stripe(-ci.x - 6.1, .35, pl); }
  if (ci.x > .5 && a - AVE_W > 1.2 && a - AVE_W < 5.4) { let q = a - AVE_W; gold += 1.25 * mix(step(.5, fract(ci.y / 1.3)), .5, smoothstep(.3, 1.1, pl)) * smoothstep(1.2, 1.5, q) * smoothstep(4.4, 4.1, q); }
  let scuff = .58 + .42 * smoothstep(.34, .56, grit); tar = mix(tar, vec3f(.60, .60, .58), sat(white) * scuff); tar = mix(tar, vec3f(.74, .34, .035), sat(gold) * scuff);
  if (yard > 0) { var old = 0.0; for (var k = 0u; k < 9u; k++) { let q = vec2f(hash1(k * 71u + 3u), hash1(k * 131u + 7u)) - .5; let e = vec2f(x, y) - (YARD_AT + q * vec2f(36, 78)); let r = 5.5 + 9 * hash1(k * 17u + 5u); let l = length(e); let t = atan2(e.y, e.x) + 6.3 * hash1(k * 29u); let arc = smoothstep(-.2, .5, sin(t * .5 + f32(k))); let wob = .5 * sin(t * 3 + f32(k)); old = max(old, max(stripe(l - r - wob, .22, px), stripe(l - r - 1.5 - wob, .22, px)) * arc * (.35 + .4 * hash1(k * 5u + 1u))); } tar = mix(tar, vec3f(.014), old * (.6 + .8 * (grit - .2))); tar = mix(tar, vec3f(.62, .39, .05), stripe(yard - 1.0, .22, px) * scuff * step(gate, 0.0)); }
  // رصيف: بلاط متداخل، وحافة خرسانة، وبعده أرض القطعة. لونه يتبدل مع كل نسخة
  let e = max(-road, isle); let t = p * 2.5; let row = floor(t.y); let cell = vec2f(fract(t.x + .5 * (row - 2 * floor(row / 2))), fract(t.y)); let joint = 1 - smoothstep(.02, .09, min(min(cell.x, 1 - cell.x), min(cell.y, 1 - cell.y))); let tile = hash1((u32(i32(floor(t.x + .5 * (row - 2 * floor(row / 2))))) * 1597334677u) ^ (u32(i32(row)) * 3812015801u)); let warm = mix(vec3f(.40, .385, .355), vec3f(.40, .335, .265), step(.5, kind));
  let walk = warm * mix(1.0, .76, step(.5, fract(p.x / 6.4 + .25 * step(.5, fract(p.y / 6.4))))) * (1 + ((tile - .5) * .20 - joint * .32) * smoothstep(26, 9, far)); let plot = vec3f(.30, .275, .235) * (.86 + .34 * (big - .5) + .2 * (grit - .5) * close);
  var land = mix(walk, plot, smoothstep(6.2, 6.5, -road)); land = mix(land, vec3f(.46, .45, .42) * (.95 + .2 * (grit - .5)), smoothstep(.34 + px, .34 - px * .2, e));
  let green = smoothstep(-.3, .5, max(c.y, min(isle - .45, 1.0)) + (grit - .5) * .5); let grass = vec3f(.105, .175, .042) * (.72 + .55 * grit * close + .6 * (big - .5) + .25); land = mix(land, grass, green * step(.42, e));
  tar *= 1 - .25 * exp(-max(road, 0.0) * 5) * step(isle, 0.0); o.base = mix(land, tar, on); o.tar = on; { let paved = (1 - on) * (1 - green) * smoothstep(6.5, 6.2, -road) * smoothstep(22, 6, far); let edge_ = (1 - smoothstep(vec2f(0), vec2f(.10), cell) - smoothstep(vec2f(.90), vec2f(1), cell)) * .32; o.n = normalize(vec3f(bumps * on + (vec2f(grit, big) - .5) * .08 * (1 - on) * smoothstep(50, 10, far) + edge_ * vec2f(-1, -1) * paved + r3.xy * .10 * green * (1 - on) * smoothstep(26, 5, far), 1)); } o.rough = mix(.82, .50, on); o.spec = mix(.45, 1.0, on); return o;
}
fn kerb_ao(p: vec2f) -> f32 { let b = textureSampleLevel(classTex, linearRepeat, city_uv(spot(p)), 0).b; return 1 - .45 * smoothstep(.02, .5, b); }
/** إضاءة الأرض: شمس وظل مبانٍ وأنوار الشوارع، والبلل يلمع */
fn ground_lit(i: SandOut, pix: vec2f, q: Paint, sun0: f32, ao: f32, lamp: vec3f) -> vec4f {
  let v = eye(i.rel); let far = length(i.rel); let p = i.p; let w = i.rel + V.cam; var base = q.base; var n = q.n; let away = max(abs(p.x - F.carPos.x), abs(p.y - F.carPos.y)); let seen = smoothstep(50, 44, away) * smoothstep(90, 60, far) * step(abs(w.z - F.carPos.z), 3.0); let pressed = textureSampleLevel(trackTex, linearRepeat, p / 102.4, 0).r * seen; base = mix(base, vec3f(.011), sat(pressed * 1.15) * .86 * (1 - q.sand));
  let damp = damp_at(0); let pool = smoothstep(.56, .70, ripples(p / 23.0).b * .65 + ripples(p / 6.1).b * .35) * damp * q.tar; base *= 1 - .42 * damp; n = normalize(mix(n, i.n, pool * .9)); let rough = mix(q.rough, .10, max(damp * .55, pool)); let uc = under_car(w);
  let sun = sun0 * sun_car(w + i.n * .01, pix) * mix(1.0, uc, .6); let nl = max(dot(n, F.sunDir), 0); let E = F.sunColor * F.sun * sun; let h = normalize(F.sunDir + v); let glint = ggx(sat(dot(n, h)), max(dot(n, F.sunDir), .02), max(dot(n, v), .05), rough) * fresnel1(.04, sat(dot(v, h)));
  var c = base * (ambient_eval(ambient_fetch(vec2f(0), .2), n) * ao * beside_sky(i.rel) * uc + E * nl * .31831) + E * nl * glint * q.spec; let g = sat(1 - dot(v, n)); var f = q.tar * mix(.02 + .20 * pow(g, 7.0), .05 + .95 * pow(g, 5.0), max(damp * .7, pool)); let r = reflect(-v, n); let low = asin(clamp(dot(v, i.n), 0, 1)); f = max(f, q.tar * .6 * F.air.x * (1 - F.airTop.w) * smoothstep(.016, .006, low) * smoothstep(140, 320, far));
  c = mix(c, sky_color(normalize(vec3f(r.xy, abs(r.z) + .02))) * uc * mix(.55, 1.0, ao), sat(f)); let lit = headlight(i.rel, n) + lamp; c += base * lit * 1.25 + lit * q.tar * (.012 + .10 * damp * pow(g, 3.0)); return vec4f(c, 1);
}
@fragment fn sand_fragment(i: SandOut) -> @location(0) vec4f { let q = city_paint(i.p, i.rel, length(i.rel)); return ground_lit(i, i.pos.xy, q, shade_at(i.p), kerb_ao(i.p), street(i.p)); }

// ---------------------------------------------------------------- الأشياء
struct Thing { a: vec4f, b: vec4f, c: vec4f }                                // المكان والدوران | المقاس، الميل، الحركة، النوع | اللون وقوته
@group(2) @binding(0) var<storage, read> things: array<Thing>;
@group(2) @binding(1) var signs: texture_2d<f32>;
struct ThingOut { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) n: vec3f, @location(2) color: vec4f, @location(3) uv: vec2f, @location(4) @interpolate(flat) id: u32, @location(5) at: vec3f, @location(6) bad: f32 }
/** انبعاج سيارات الخط والدوريات: كل جهة بقوتها، والمعدن يتجعد */
fn crushed(q: vec3f, code: f32) -> vec4f {
  let u = u32(code + .5); let k = vec4f(f32(u & 15u), f32((u >> 4u) & 15u), f32((u >> 8u) & 15u), f32((u >> 12u) & 15u)) / 15; var p = q; let w = .72 + .28 * sin(q.x * 6.1 + q.z * 9.3) + .16 * sin(q.x * 13.7 - q.z * 5.1 + q.y * 4); let up = smoothstep(.25, .6, q.z);
  let f = k.x * smoothstep(.7, 2.55, q.y); let b = k.y * smoothstep(.9, 2.6, -q.y); let l = k.z * smoothstep(.35, 1.0, -q.x) * smoothstep(2.4, .8, abs(q.y)) * up; let g = k.w * smoothstep(.35, 1.0, q.x) * smoothstep(2.4, .8, abs(q.y)) * up;
  p.y -= f * .96 * w; p.y += b * .84 * w; p.x += (l - g) * .42 * w; p.z += up * f * smoothstep(1.35, .8, abs(q.y - 1.7) + .4) * .32 * (.5 + .5 * sin(q.x * 3 + 1)) - f * .10 * smoothstep(.9, 1.4, q.z); return vec4f(p, max(max(f, b), max(l, g)));
}
@vertex fn thing_vertex(@builtin(instance_index) id: u32, @location(0) pos: vec4f, @location(1) nrm: vec4f, @location(2) color: vec4f, @location(3) uv: vec2f) -> ThingOut {
  let t = things[id]; var p = pos.xyz * t.b.x; var n = nrm.xyz; let kind = u32(t.b.w + .5); var o: ThingOut; o.at = p; if ((kind == 6u || kind == 8u || kind == 9u) && t.c.w > 1.5) { let q = crushed(p, t.c.w - 1); if (q.w > .01) { let e = .07; let qx = crushed(p + vec3f(e, 0, 0), t.c.w - 1).xyz - q.xyz; let qy = crushed(p + vec3f(0, e, 0), t.c.w - 1).xyz - q.xyz; let qz = crushed(p + vec3f(0, 0, e), t.c.w - 1).xyz - q.xyz; n = normalize(n.x * cross(qy, qz) + n.y * cross(qz, qx) + n.z * cross(qx, qy) + n * 1e-6); p = q.xyz; o.bad = q.w; } }
  if (kind == 1u) { let k = uv.x; let w = sin(F.time * 7.5 - k * 5 + f32(id)) * .16 * k + sin(F.time * 12.1 - k * 9) * .05 * k; p.y += w; p.z -= k * k * .16; n = normalize(n + vec3f(-cos(F.time * 7.5 - k * 5 + f32(id)) * .7 * k, 0, 0)); }   // علم
  if (kind == 7u) { let k = max(p.z - 1, 0); p.x += (sin(F.time * 1.3 + t.a.x) * .010 + sin(F.time * 4.1 + p.y * 2 + p.z) * .004 * uv.x) * k; p.y += sin(F.time * 1.7 + t.a.y) * .006 * k; }
  if (kind == 2u) { let k = max(p.z, 0); p.x += sin(F.time * 1.9 + t.a.x) * .035 * k + sin(F.time * 5.3 + p.y * 4) * .012 * k; }                                                    // شجيرة
  let cp = cos(t.b.y); let sp = sin(t.b.y); p = vec3f(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp); n = vec3f(n.x, n.y * cp - n.z * sp, n.y * sp + n.z * cp); let c = cos(t.a.w); let s = sin(t.a.w); let w = vec3f(p.x * c + p.y * s, -p.x * s + p.y * c, p.z); o.rel = t.a.xyz + w - V.cam; o.pos = V.viewProj * vec4f(fold(o.rel), 1); o.n = vec3f(n.x * c + n.y * s, -n.x * s + n.y * c, n.z); o.color = color; if (color.a > .4 && color.a < .6) { o.color = vec4f(t.c.rgb * color.r * 2, .5); } o.uv = uv; o.id = id; return o;
}
@fragment fn thing_fragment(i: ThingOut, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let print = textureSample(signs, linearClamp, (i.uv - 2) * vec2f(.6666667, .5)).rgb; let t = things[i.id]; let v = eye(i.rel); var n = normalize(i.n); if (dot(n, v) < 0) { n = -n; } var base = i.color.rgb; let a = i.color.a; var gloss = 0.0; var glow = vec3f(0); let kind = u32(t.b.w + .5);
  if (a > .4 && a < .6) { gloss = .9; } else if (a < .1) { gloss = 1.0; base = vec3f(.012, .014, .016); } else if (a > .1 && a < .3) { glow = base * (1.2 + 6 * t.b.z); gloss = .5; }        // دهان، زجاج، أنوار
  if (i.uv.x > 1.5) { base = print; gloss = .15; }
  // الدورية: أبيض وخط أزرق على الجنب والكبوت، وكلمة على الباب
  let lines = fwidth(i.at.z);  let wide = max(length(fwidth(i.at)) * 170, 1);
  if (kind == 8u && a > .4 && a < .6) {
    let q = i.at; let far = lines + .006; let flank = step(.70, abs(q.x)); let lean = (q.z - .9) * .22;
    let door = flank * smoothstep(-.98 - far, -.98 + far, q.y - lean) * smoothstep(.90 + far, .90 - far, q.y + lean * .4) * step(.44, q.z); let top = smoothstep(1.52 - far, 1.52 + far, q.z); let white = max(door, top); base = mix(vec3f(.011, .011, .013), vec3f(.80, .80, .79), white); gloss = max(gloss, .75);
    // u = على طول السيارة، مقروء من الجهتين
    let run = select(q.y, -q.y, q.x < 0); let lod = log2(wide);
    let d1 = vec2f((run - select(.07, -.07, q.x < 0)) / 1.36 + .5, (1.13 - q.z) / .54); if (flank > .5 && all(d1 > vec2f(.01)) && all(d1 < vec2f(.99))) { base = min(base, textureSampleLevel(signs, linearClamp, vec2f((.75 + d1.x * .25) * .6666667, .375 + d1.y * .0449), lod).rgb * .85); }
    let mid = select(-1.84, 1.84, q.x < 0); let d2 = vec2f((run - mid) / .42 + .5, (1.28 - q.z) / .21); if (flank > .5 && all(d2 > vec2f(.02)) && all(d2 < vec2f(.98))) { base = max(base, textureSampleLevel(signs, linearClamp, vec2f((.758 + d2.x * .109) * .6666667, .4709 + d2.y * .0275), lod).rgb * .85); }
    let d3 = vec2f(-q.x / 1.0 + .5, (q.y - 1.28) / .42); if (q.z > .95 && q.z < 1.45 && flank < .5 && all(d3 > vec2f(.01)) && all(d3 < vec2f(.99))) { base = max(base, textureSampleLevel(signs, linearClamp, vec2f((.75 + d3.x * .25) * .6666667, .4204 + d3.y * .046), lod).rgb * .85); }
  }
  if (kind == 9u && ((base.z > .5 && base.x < .2) || (base.x > .5 && base.z < .2))) { let time = F.time * 2.6; let turn_ = fract(time + select(0.0, .5, i.at.x > 0)); let on = step(turn_, .5) * step(.32, fract(turn_ * 6)); gloss = .8; glow = base * (.10 + 26 * on * t.b.z); base *= .5; }
  // السفتي: العدسات من الصورة، وكل لون يومض بدوره
  if (kind == 9u && i.uv.x > 1.5) { let blue = base.z > .003 && base.z > base.x * 3; let red = base.x > .003 && base.x > base.z * 3; gloss = .8; if (blue || red) { let turn_ = fract(F.time * 2.6 + select(0.0, .5, blue)); let on = step(turn_, .5) * step(.32, fract(turn_ * 6)); let lum = max(base.x, base.z); let hue = select(vec3f(1, .012, .008), vec3f(.01, .06, 1), blue); base = hue * (.06 + lum * .9); glow = hue * (.05 + .5 * lum + (5 + 26 * lum) * on * t.b.z); } }
  // المعدن المضروب: خدوش وغبرة
  if (i.bad > .02) { let q = floor(i.at * vec3f(26, 60, 60)); let h = fract(sin(dot(q, vec3f(12.9, 78.2, 37.7))) * 43758.5); let k = .55 * sat(i.bad * 1.3 - h * .9) * step(.4, a); base = mix(base, vec3f(.09, .085, .08), k * .8); gloss *= 1 - .7 * sat(i.bad * 1.4); if (a > .1 && a < .3 && i.bad > .35) { glow *= .04; base *= .3; } }
  let sun = F.sunColor * F.sun * mix(select(shade_at((i.rel + V.cam).xy), 1.0, i.rel.z + V.cam.z < -1.5), 1.0, smoothstep(3.0, 14.0, i.rel.z + V.cam.z)); let NoL = max(dot(n, F.sunDir), 0); let leaf = select(select(0.0, .35, kind == 1u || kind == 2u), .55 * i.uv.x, kind == 7u); let amb = ambient_eval(ambient_fetch(vec2f(0), 1), n) * mix(.55, 1.0, sat((n.z + 1) * .5 + .2)); var c = base * (amb + sun * (NoL * (1 - leaf) + leaf * .8 * sat(.5 + .5 * dot(-n, F.sunDir))) * .31831) + glow;
  { let lit = headlight(i.rel, n) + street((i.rel + V.cam).xy) * (.35 + .5 * abs(n.z)); c += base * lit * 1.1; if (i.uv.x > 1.5 && kind != 9u) { c += print * print * .5 * smoothstep(.3, .9, F.airLow.w); } }
  if (gloss > 0) { let r = reflect(-v, n); let f = fresnel1(.04, max(dot(n, v), .02)) * gloss; var m = sky_color(vec3f(r.xy, abs(r.z))); if (r.z < 0) { m = MAP_SAND * .55 * F.air.x; } c = mix(c, m, f) + sun * NoL * ggx(sat(dot(n, normalize(F.sunDir + v))), NoL, max(dot(n, v), .05), .22) * .04 * gloss; } return vec4f(c, 1);
}
/** ظل بسيط تحت الأشياء، ممدود بعكس الشمس */
struct ShadeOut { @builtin(position) pos: vec4f, @location(0) at: vec2f, @location(1) @interpolate(flat) k: f32, @location(2) @interpolate(flat) car: vec4f }
/** وسط السيارة على طولها، ونصف عرضها وطولها */
fn car_box(big: f32) -> vec3f { return select(vec3f(0, .93, 2.45), vec3f(-2.46, 1.25, 6.85), big > 1.5); }
fn soft_box(p: vec2f, h: vec2f, r: f32) -> f32 { let d = abs(p) - h; return 1 - smoothstep(-r, r, max(d.x, d.y)); }
@vertex fn shade_vertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) id: u32) -> ShadeOut {
  let t = things[id]; let q = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2 - 1; let kind = u32(t.b.w + .5); var o: ShadeOut; let sun = -normalize(F.sunDir.xy) / max(F.sunDir.z / length(F.sunDir.xy), .3); var half = vec2f(1.05, 2.6); var high = 1.0; if (kind == 2u) { half = vec2f(.55) * t.b.x; high = .5 * t.b.x; } if (kind == 4u) { half = vec2f(1.4, 8.2); high = 2.2; } if (kind == 5u) { half = vec2f(4.2, 3.4); high = 1.9; } if (kind == 1u || kind == 3u || kind == 7u) { half = vec2f(0); }
  let c = cos(t.a.w); let s = sin(t.a.w);
  // السيارات: الظل يبدأ من كفراتها ويمتد عكس الشمس، على ارتفاعها هي، فما تبان طايرة
  if (kind == 4u || kind == 6u || kind == 8u) { let big = select(1.0, 2.0, kind == 4u); let b = car_box(big); let sv = vec2f(sun.x * c - sun.y * s, sun.x * s + sun.y * c) * select(1.25, 2.9, kind == 4u); let lo = vec2f(-b.y, b.x - b.z) + min(sv, vec2f(0)) - .5; let hi = vec2f(b.y, b.x + b.z) + max(sv, vec2f(0)) + .5; let m = mix(lo, hi, q * .5 + .5); let p = t.a.xy + vec2f(m.x * c + m.y * s, -m.x * s + m.y * c); let flat_ = t.a.z + m.y * tan(t.b.y); let g = ground_height(p); let rel = vec3f(p, select(flat_, max(g, flat_), abs(g - flat_) < .25) + .02) - V.cam; o.pos = V.viewProj * vec4f(fold(rel) * (1 - .0028), 1); o.at = m; o.car = vec4f(sv, big, 0); o.k = smoothstep(1000, 500, length(rel)); return o; }
  let l = q * half * 1.35; var p = t.a.xy + vec2f(l.x * c + l.y * s, -l.x * s + l.y * c) + sun * high * .5 * (.5 + .5 * dot(normalize(q + 1e-4), normalize(sun))) * 1.6; let z = ground_height(p) + .035; let rel = vec3f(p, z) - V.cam; o.pos = V.viewProj * vec4f(fold(rel) * (1 - .0012), 1); o.at = q; o.k = select(.62, .4, kind == 2u) * smoothstep(1000, 500, length(rel)); return o;
}
@fragment fn shade_fragment(i: ShadeOut) -> @location(0) vec4f {
  if (i.car.z > .5) { let b = car_box(i.car.z); let p = i.at - vec2f(0, b.x); var fall_ = 0.0; for (var k = 0; k < 7; k++) { let u = f32(k) / 6; fall_ = max(fall_, soft_box(p - i.car.xy * u, b.yz * mix(.97, .82, u), mix(.10, .30, u))); }
    let under = soft_box(p, b.yz * .93, .30); var feet = 0.0; if (i.car.z < 1.5) { let w = vec2f(abs(i.at.x) - .83, min(abs(i.at.y - 1.75), abs(i.at.y + 1.32))) * vec2f(4.4, 2.8); feet = exp(-dot(w, w)); } else { let w = vec2f(abs(i.at.x) - 1.05, min(min(abs(i.at.y - 3.45), abs(i.at.y - .1) - .55), abs(i.at.y + 7.0) - 1.0)); let e = vec2f(w.x, max(w.y, 0)) * vec2f(3.6, 2.6); feet = exp(-dot(e, e)); }
    return vec4f(0, 0, 0, (1 - (1 - .60 * fall_) * (1 - .55 * under) * (1 - .70 * feet)) * i.k); }
  let e = 1 - abs(i.at); let a = smoothstep(0, .5, e.x) * smoothstep(0, .3, e.y) * i.k; return vec4f(0, 0, 0, a); }

// ---------------------------------------------------------------- أشجار بعيدة: صورة من أقرب جهة من ٨
struct TreeOut { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) uv: vec2f, @location(2) q: vec2f, @location(3) @interpolate(flat) tint: vec3f, @location(4) @interpolate(flat) cell: vec2f }
@vertex fn tree_vertex(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f) -> TreeOut {
  let kind = u32(b.y + .5); let wide = array<f32, 3>(9.2, 7.8, 6.6)[kind] * b.x; let high = array<f32, 3>(11.0, 7.2, 7.0)[kind] * b.x; let to = eye(a.xyz - V.cam); let l = max(length(to.xy), .01); let f = to.xy / l; let side = vec2f(-f.y, f.x); let q = vec2f(f32(vi & 1u), f32(vi >> 1u)); let sway = sin(F.time * 1.3 + a.x) * .012 * q.y * q.y * high;
  // كل ما شفناها من فوق مالت الصورة وصارت كأنها تاج مدور
  let above = smoothstep(.25, .95, to.z); let up = normalize(vec3f(-f * above, 1.02 - above)); let mid = high * .56; let rise = (q.y - .56) * high * mix(1.0, .92, above); let turn = atan2(f.x, f.y) - a.w; let view = floor(fract(turn / 6.283185 + 1.0625) * 8); var o: TreeOut; let at = vec3f(a.xy + side * ((q.x - .5) * wide + sway), a.z + mid) + up * rise; o.rel = at - V.cam; o.pos = V.viewProj * vec4f(fold(o.rel), 1); o.q = q * 2 - 1; o.cell = vec2f(view, f32(kind)); o.uv = vec2f((view + q.x) / 8, (f32(kind) + 1 - q.y) / 3); o.tint = vec3f(.85 + .3 * fract(a.x * 7.13), .85 + .3 * fract(a.y * 3.7), .9 + .2 * fract(a.x * 1.7)) * select(vec3f(1), b.z * vec3f(1.05, 1.22, .72), kind != 0u); return o;
}
@fragment fn tree_fragment(i: TreeOut) -> @location(0) vec4f {
  let t = textureSample(treeTex, linearClamp, i.uv); let a = t.a * (1 + .35 * smoothstep(0, 3, log2(max(fwidth(i.uv.x) * 2048, 1)))); if (a < .42) { discard; } let base = t.rgb * t.rgb * i.tint * 1.35; let v = eye(i.rel); let r = normalize(cross(vec3f(0, 0, 1), v)); let n = normalize(r * i.q.x * .9 + vec3f(0, 0, 1) * (i.q.y * .5 + .15) + v * .55); let E = F.sunColor * F.sun; let nl = max(dot(n, F.sunDir), 0); let thru = pow(sat(dot(-v, F.sunDir) * .5 + .5), 5.0) * smoothstep(.20, .9, i.uv.y * 0 + sat(i.q.y * .5 + .7)); let leaf = base * vec3f(1.45, 1.30, .45); let low = mix(.55, 1.0, sat(i.q.y + .9));
  let amb = ambient_eval(ambient_fetch(vec2f(0), 2), n) * low; return vec4f(base * (amb + E * shade_at((i.rel + V.cam).xy) * (nl * .75 + .12) * .31831 + leaf * E * shade_at((i.rel + V.cam).xy) * thru * 1.25 * .31831 / max(base, vec3f(.004))) + base * (headlight(i.rel, n) + street((i.rel + V.cam).xy) * .5), 1);
}

// ---------------------------------------------------------------- أنوار السيارات والأعمدة: وهج، وبقعة على الأرض
struct GlowOut { @builtin(position) pos: vec4f, @location(0) q: vec2f, @location(1) @interpolate(flat) c: vec4f }
@vertex fn glow_vertex(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f, @location(2) d: vec4f) -> GlowOut {
  let q = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2 - 1; var o: GlowOut; o.q = q; o.c = b; var rel = a.xyz - V.cam; if (b.w < .5) { rel = fold(rel); }
  if (b.w > 2.5) { rel += vec3f(q * a.w, 0); } else if (b.w > 1.5) { rel += normalize(vec3f(V.right.xy, 0)) * (q.x * a.w) + vec3f(0, 0, (q.y * .5 + .5) * d.z); } else if (b.w < .5) { let far = length(rel); rel -= rel / max(far, .01) * min(.45, far * .3); let r = max(a.w, far * V.tanX / V.size.x * 2.6); o.c = vec4f(b.rgb * sq(a.w / r) * mix(1.0, 2.2, smoothstep(40, 300, far)), 0); rel += (V.right * q.x + V.up * q.y) * r; } else { let side = vec2f(d.y, -d.x); rel += vec3f(d.xy * ((q.y * .5 + .5) * d.z) + side * (q.x * a.w), d.w * (q.y * .5 + .5) * d.z); }
  if (b.w > .5) { rel = fold(rel); } o.pos = V.viewProj * vec4f(rel, 1); return o;
}
@fragment fn glow_fragment(i: GlowOut) -> @location(0) vec4f {
  let fr = fwidth(length(i.q)); if (i.c.w > 2.5) { let r = length(i.q); let w = max(fr, .002); let edge = (1 - smoothstep(1 - w * 1.5, 1.0, r)) * smoothstep(.86 - w, .86, r); let turn = .72 + .28 * step(.5, fract(atan2(i.q.y, i.q.x) * 1.9098593 + F.time * .35)); return vec4f(i.c.rgb * (edge * turn * 1.6 + (1 - smoothstep(.9, 1.0, r)) * .10 * (.3 + r * r)), 0); }
  if (i.c.w > 1.5) { let y = i.q.y * .5 + .5; let x = abs(i.q.x); return vec4f(i.c.rgb * (exp(-x * x * 9) * .35 + (1 - smoothstep(0, .10, x)) * .5) * pow(1 - y, 1.6) * smoothstep(0, .02, y) * (1 - smoothstep(.8, 1.0, x)), 0); }
  if (i.c.w > .5) { let y = i.q.y * .5 + .5; let w = .16 + .84 * y; let x = i.q.x / w; return vec4f(i.c.rgb * exp(-x * x * 3.2) * smoothstep(0, .16, y) * (1 - smoothstep(.25, 1.0, y)) * (1 - smoothstep(.75, 1.0, abs(i.q.x))), 0); }
  let r = dot(i.q, i.q); if (r > 1) { discard; } return vec4f(i.c.rgb * (exp(-r * 34) * 3.2 + exp(-r * 6) * .22) * (1 - r), 0);
}
// ---------------------------------------------------------------- المطر، ورمل العاصفة الطاير
struct DropOut { @builtin(position) pos: vec4f, @location(0) x: f32, @location(1) @interpolate(flat) c: vec4f }
@vertex fn drop_vertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) id: u32) -> DropOut {
  let sand = id >= 8192u; let box = select(vec3f(26, 26, 15), vec3f(46, 46, 9), sand); let h = vec3f(hash1(id * 3u + 1u), hash1(id * 3u + 2u), hash1(id * 3u + 7u)); let own = fract(h.x * 91.7);
  let vel = select(vec3f(3.5, 1.5, -15 - 5 * own), vec3f(17 + 9 * own, 6 + 3 * own, sin(F.time * 2 + h.y * 40) * .8), sand); let base = select(V.cam, vec3f(V.cam.xy, F.carPos.z + 3.6), sand);
  var rel = (fract(h + (vel * F.time - base) / box) - .5) * box + base - V.cam; var dir = (vel - V.camStep / max(F.dt, .004)) * .026; let l = length(dir); dir *= min(1.0, select(1.0, .55, sand) / max(l, .01));
  let far = length(rel); let q = vec2f(f32(vi & 1u) * 2 - 1, f32(vi >> 1u)); let side = normalize(cross(dir, rel) + vec3f(1e-5, 0, 0)); let w = max(select(.006, .009, sand), far * V.tanX / V.size.x * 1.1); rel += dir * (q.y - .5) + side * (q.x * w); let thin = select(.006, .009, sand) / w;
  let show = smoothstep(.8, 2.2, far) * smoothstep(box.x * .5, box.x * .32, length(rel.xy)); let lit = (F.airLow.rgb + F.airTop.rgb) * .5 + headlight(rel, -normalize(rel)) * .9 + street((rel + V.cam).xy) * .25; let tint = select(vec3f(1.05), vec3f(1.25, 1.02, .72), sand); var o: DropOut; o.x = q.x; o.c = vec4f(lit * tint, show * thin * select(1.0, .50 * (.3 + .7 * own), sand)); o.pos = V.viewProj * vec4f(rel, 1); return o;
}
@fragment fn drop_fragment(i: DropOut) -> @location(0) vec4f { let a = i.c.w * (1 - i.x * i.x); return vec4f(i.c.rgb * a, a); }
