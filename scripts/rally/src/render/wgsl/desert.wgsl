// الرمل والإسفلت. الشبكة مربعات متداخلة تكبر مع البعد (CDLOD)، والارتفاع نفسه في src/world/desert.ts.
struct Patch { at: vec2f, size: f32, reach: f32 }
struct Desert { tracks: vec4f, eye: vec4f }
@group(1) @binding(0) var heights: texture_2d<f32>;
@group(1) @binding(1) var ripple: texture_2d<f32>;
@group(1) @binding(2) var<storage, read> line: array<vec4f>;               // كل ٤ م على محور y: x، الارتفاع، الاتجاه، s
@group(1) @binding(3) var trackTex: texture_2d<f32>;                       // آثار الكفرات: ١٠٢٫٤ × ١٠٢٫٤ م حول السيارة، تلتف
@group(1) @binding(4) var<uniform> D: Desert;
@group(1) @binding(5) var baseTex: texture_2d<f32>;                        // العالم: ارتفاع القاعدة، قوة الطعوس؛ خلايا ٤ م
@group(1) @binding(6) var zoneTex: texture_2d<f32>;                        // مزرعة، جو
@group(1) @binding(7) var shadeTex: texture_2d<f32>;                       // ظل الأشجار على الطريق الزراعي، ١ م
@group(1) @binding(8) var treeTex: texture_2d<f32>;
const LINE_Y0 = -1600.0; const LINE_STEP = 4.0; const PERIOD = 8192.0;

fn dune(p: vec2f) -> f32 {
  let i = floor(p + .5); let a = p - i; let k = vec2i(i); let x = vec3f(.5 * (.5 - a.x) * (.5 - a.x), .75 - a.x * a.x, .5 * (.5 + a.x) * (.5 + a.x)); let y = vec3f(.5 * (.5 - a.y) * (.5 - a.y), .75 - a.y * a.y, .5 * (.5 + a.y) * (.5 + a.y)); var h = 0.0;
  for (var j = 0; j < 3; j++) { h += y[j] * (x.x * textureLoad(heights, (k + vec2i(-1, j - 1)) & vec2i(1023), 0).r + x.y * textureLoad(heights, (k + vec2i(0, j - 1)) & vec2i(1023), 0).r + x.z * textureLoad(heights, (k + vec2i(1, j - 1)) & vec2i(1023), 0).r); } return h;
}
fn line_at(y: f32) -> vec4f { let f = clamp((y - LINE_Y0) / LINE_STEP, 0, f32(arrayLength(&line)) - 1.001); let i = u32(f); return mix(line[i], line[i + 1u], fract(f)); }
/** قاعدة الأرض وقوة الطعوس بنفس منحنى world.ts */
fn grid4(p: vec2f) -> vec2f {
  let q = vec2f(clamp((p.x + 1536) / 4, 1, 766), (p.y - floor(p.y / PERIOD) * PERIOD) / 4); let i = floor(q + .5); let a = q - i; let k = vec2i(i); let x = vec3f(.5 * (.5 - a.x) * (.5 - a.x), .75 - a.x * a.x, .5 * (.5 + a.x) * (.5 + a.x)); let y = vec3f(.5 * (.5 - a.y) * (.5 - a.y), .75 - a.y * a.y, .5 * (.5 + a.y) * (.5 + a.y)); var h = vec2f(0);
  for (var j = 0; j < 3; j++) { let r = (k.y + j + 2047) & 2047; h += y[j] * (x.x * textureLoad(baseTex, vec2i(k.x - 1, r), 0).rg + x.y * textureLoad(baseTex, vec2i(k.x, r), 0).rg + x.z * textureLoad(baseTex, vec2i(k.x + 1, r), 0).rg); } return h;
}
fn zone_at(p: vec2f) -> vec4f { return textureSampleLevel(zoneTex, linearRepeat, vec2f(clamp((p.x + 1536) / 3072, .002, .998), p.y / PERIOD), 0); }
fn amp_at(p: vec2f) -> f32 { return textureSampleLevel(baseTex, linearRepeat, vec2f(clamp((p.x + 1536 + 2) / 3072, .002, .998), (p.y + 2) / PERIOD), 0).g; }
fn station_sun(p: vec2f) -> f32 {
  var e = p - STOP_AT.xy; e.y -= round(e.y / PERIOD) * PERIOD; if (dot(e, e) > 8100) { return 1.0; } let s = sin(STOP_AT.z); let c = cos(STOP_AT.z); let q = vec2f(e.x * s + e.y * c, e.x * c - e.y * s); let v = vec2f(F.sunDir.x * s + F.sunDir.y * c, F.sunDir.x * c - F.sunDir.y * s) / max(F.sunDir.z, .05) + 1e-4; var lit = 1.0;
  var at = array<vec4f, 6>(vec4f(-34, -21, 3.6, 2.4), vec4f(-37.2, -22.3, .8, 1.15), vec4f(0, -8, 18, 8.5), vec4f(0, 21.5, 13.6, 4.7), vec4f(25, 19, 4, 4), vec4f(29.6, 15.2, .65, .65));  var hz = array<vec2f, 6>(vec2f(0, 4.9), vec2f(0, 7.3), vec2f(5.5, 6.7), vec2f(0, 5), vec2f(0, 4.2), vec2f(0, 9.4));
  for (var k = 0; k < 6; k++) { let t0 = (-at[k].zw - (q - at[k].xy)) / v; let t1 = (at[k].zw - (q - at[k].xy)) / v; let lo = max(max(min(t0.x, t1.x), min(t0.y, t1.y)), hz[k].x); let hi = min(min(max(t0.x, t1.x), max(t0.y, t1.y)), hz[k].y); lit = min(lit, 1 - .88 * clamp((hi - lo) / .3, 0.0, 1.0)); } return lit;
}
/** أسفلت المحطة: كم متر داخل طرفه الخارجي (سالب = برا)، و١ جنب كتف الخط على طول الفتحة */
fn apron(p: vec2f, d: f32) -> vec2f {
  var e = p - STOP_AT.xy; e.y -= round(e.y / PERIOD) * PERIOD; if (abs(e.y) > 230 || abs(e.x) > 160) { return vec2f(-99, 0); } let a = abs(e.x * sin(STOP_AT.z) + e.y * cos(STOP_AT.z)); let r = STOP_SIZE.y; let o = max(a - 34, 0.0);
  var out = -99.0; if (o < r) { out = STOP_SIZE.x + sqrt(r * r - o * o); } let ks = array<vec2f, 5>(vec2f(34, 43.7), vec2f(60, 40.0), vec2f(88, 28.0), vec2f(128, 16.0), vec2f(172, 9.4));
  for (var k = 0; k < 4; k++) { if (a >= ks[k].x && a < ks[k + 1].x) { out = max(out, mix(ks[k].y, ks[k + 1].y, (a - ks[k].x) / (ks[k + 1].x - ks[k].x))); } } return vec2f(out - 1.5 - d, (1 - smoothstep(168, 182, a)) * step(0.0, d));
}
fn storm_sand(p: vec2f) -> f32 {
  if (F.air.w <= .36) { return 0; }
  let band = sin(dot(p, vec2f(.085, .0475534044)));
  return smoothstep(.36, .95, F.air.w) * smoothstep(.43, .93, band);
}
fn damp_at(z: f32) -> f32 { return max(max(z, .8 * smoothstep(0, .25, z)) * F.wet, F.air.z); }
/** نور سيارتي: دائرتان قدامها، تكمّل بعيد وتخف */
fn headlight(rel: vec3f, n: vec3f) -> vec3f {
  if (F.lamps.x < .01) { return vec3f(0); } let p = beside(rel); if (p.y < CAR_LAMP.y || p.y > 130 || abs(p.x) > 45) { return vec3f(0); } var e = 0.0;
  for (var k = 0; k < 2; k++) { let d = p - vec3f(CAR_LAMP.x * f32(k * 2 - 1), CAR_LAMP.yz); let y = max(d.y, .02); let t = d.xz / y; let far = length(d); let l = -(F.carX * d.x + F.carY * d.y + F.carZ * d.z) / far; let wide = exp(-t.x * t.x * 12) + .16 * exp(-t.x * t.x * 1.6); let up = exp(-sq(t.y + .04) * 16) * mix(1.0, .22, smoothstep(-.012, .035, t.y)); e += wide * up * smoothstep(.2, 3.2, y) / (1 + sq(y / 24)) * mix(max(dot(n, l), 0), 1, .42); }
  return vec3f(1, .90, .72) * (e * F.lamps.x * mix(.16, 1.0, F.airLow.w) * 4.2);
}
/** أعمدة وسط الخط السريع: بقعة تحت كل عمود */
fn street(s: f32, d: f32) -> vec3f { if (F.airLow.w < .3) { return vec3f(0); } let a = (fract(s / LAMP_GAP + .5) - .5) * LAMP_GAP; let b = abs(d - MAP_WALL) - 3; return vec3f(1, .74, .44) * (1.5 * smoothstep(.3, .9, F.airLow.w) * exp(-a * a / 260 - b * b / 90)); }
/** أنوار المحطة: المظلة والمباني والكشك والساحة */
fn station_light(p: vec2f) -> vec3f {
  if (F.airLow.w < .3) { return vec3f(0); } var e = p - STOP_AT.xy; e.y -= round(e.y / PERIOD) * PERIOD; if (dot(e, e) > 14400) { return vec3f(0); } let s = sin(STOP_AT.z); let c = cos(STOP_AT.z); let q = vec2f(e.x * s + e.y * c, e.x * c - e.y * s);
  let a = max(abs(q - vec2f(0, -8)) - vec2f(17, 8), vec2f(0)); let b = max(abs(q - vec2f(4, 15)) - vec2f(17, 1), vec2f(0)); let k = max(abs(q - vec2f(-34, -18)) - vec2f(3, 2), vec2f(0)); let f = q / vec2f(46, 34);
  return 1.7 * (vec3f(.95, .97, 1.0) * exp(-dot(a, a) / 60) * .95 + vec3f(1, .86, .62) * (exp(-dot(b, b) / 30) * .7 + exp(-dot(k, k) / 26) * .7) + vec3f(1, .9, .74) * exp(-dot(f, f)) * .16) * smoothstep(.3, .9, F.airLow.w);
}
fn shade_at(p: vec2f) -> f32 { return tree_shade(p) * station_sun(p); }
fn tree_shade(p: vec2f) -> f32 { let q = vec2f((p.x - 120) / 768, (p.y - floor(p.y / PERIOD) * PERIOD - 1500) / 3072); if (any(q < vec2f(0)) || any(q > vec2f(1))) { return 1.0; } return textureSampleLevel(shadeTex, linearClamp, q, 0).r; }
struct Foot { d: f32, s: f32, z: f32, h: f32 }
fn loop_at(y: f32) -> vec4f { let f = y / LINE_STEP; let i = i32(floor(f)); var a = line[(i + 2048) & 2047]; var b = line[(i + 2049) & 2047]; if (b.w < a.w) { b.w += line[2047].w - line[2046].w + a.w; b.w = a.w + 4.0; } return mix(a, b, fract(f)); }
fn foot_loop(p: vec2f) -> Foot { let q0 = p.y - floor(p.y / PERIOD) * PERIOD; var q = q0; var l = loop_at(q); var d = 0.0; for (var k = 0; k < 4; k++) { let c = cos(l.z); let n = sin(l.z); let ex = p.x - l.x; let ey = q0 - q; d = ex * c - ey * n; if (k < 3) { q += (ex * n + ey * c) * c; l = loop_at(q); } } return Foot(d, l.w, l.y, l.z); }
/** أقرب نقطة من الطريق */
fn foot(p: vec2f) -> Foot { if (MAP_WORLD) { return foot_loop(p); } var l = line_at(p.y); var d = 0.0; var y = p.y; for (var k = 0; k < 3; k++) { let c = cos(l.z); let q = sin(l.z); let e = p - vec2f(l.x, y); d = e.x * c - e.y * q; let al = e.x * q + e.y * c; y += al * c; l = line_at(y); } return Foot(d, l.w, l.y, l.z); }
fn beyond(d: f32) -> f32 { return max(max(MAP_FLAT.x - d, d - MAP_FLAT.y), 0.0); }
fn ground_height(p: vec2f) -> f32 { if (!MAP_ROAD) { return dune(p); } let f = foot(p); let e = beyond(f.d);
  if (MAP_WORLD) { if (e <= 0) { return f.z - select(0.0, .10, f.d < OUR_L - .3 && f.d > MAP_OTHER - OUR_L + .3); } let zh = (f.z - .9 * smoothstep(0, 7, e)) * (1 - smoothstep(40, 420, e)); let k = smoothstep(3, MAP_BLEND, e); let g = grid4(p); var h = g.x; if (g.y > .002) { h += g.y * dune(p); } return zh + h * k; }
  let median = select(0.0, .10, f.d < OUR_L - .3 && f.d > MAP_OTHER - OUR_L + .3); return f.z - median - .9 * smoothstep(0, 7, e) + dune(p) * smoothstep(3, MAP_BLEND, e); }

struct SandOut { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) p: vec2f, @location(2) n: vec3f }
@vertex fn sand_vertex(@location(0) g: vec2f, @location(1) at: vec2f, @location(2) size: vec2f) -> SandOut {
  let cell = size.x / 16; var p = at + g * cell; let far = distance(p, V.cam.xy); let m = smoothstep(.66, .96, far / size.y); p -= fract(g * .5) * 2 * cell * m; let z = ground_height(p); var o: SandOut; o.rel = vec3f(p, z) - V.cam; o.p = p; o.pos = V.viewProj * vec4f(o.rel, 1);
  if (MAP_ROAD) { let e = max(.6, cell * .5); o.n = normalize(vec3f(z - ground_height(p + vec2f(e, 0)), z - ground_height(p + vec2f(0, e)), e)); } else { o.n = vec3f(0, 0, 1); } return o;
}

fn turned(p: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(p.x * c - p.y * s, p.x * s + p.y * c); }
fn ripples(p: vec2f) -> vec4f { return textureSample(ripple, linearRepeat, p); }
/** نفس الإحداثيات لكن بدقة ثابتة مهما بعدنا عن أول العالم (الإزاحة عن الكاميرا + كسر مكانها) */
fn near_uv(rel: vec2f, size: f32) -> vec2f { return rel / size + fract(V.cam.xy / size); }
fn near_turned(rel: vec2f, a: f32, size: f32) -> vec2f { return turned(rel, a) / size + fract(turned(V.cam.xy, a) / size); }
/** ظل التماس تحت السيارة: بدونه تبان طايرة */
fn under_car(w: vec3f) -> f32 {
  let r = w - F.carPos; if (dot(r, r) > 25) { return 1.0; } let l = vec3f(dot(r, F.carX), dot(r, F.carY), dot(r, F.carZ)); let q = max(abs(l.xy) - vec2f(CAR_SIDE - .35, CAR_AXLE + .45), vec2f(0)); let down = -vec3f(F.carX.z, F.carY.z, F.carZ.z); let fall = normalize(down.yz + vec2f(0, -1e-4)); let body = exp(-dot(q, q) * 5.5); var feet = 0.0;
  for (var k = 0; k < 4; k++) { let hub = vec3f(select(-CAR_HALF, CAR_HALF, (k & 1) == 1), select(-CAR_AXLE, CAR_AXLE, k > 1), CAR_TYRE); let c = l - hub - vec3f(clamp(down.x * 6, -1, 1) * CAR_WIDE * .45, fall * CAR_TYRE); let gap = max(dot(c, down), 0); let e = vec2f(c.x * 4.6, dot(c.yz, vec2f(-fall.y, fall.x)) * 3.0); feet = max(feet, exp(-dot(e, e)) * exp(-gap * 9)); }
  return 1 - max(.78 * body * exp(-max(-l.z - .10, 0) * 2.4), .92 * feet);
}
/** ارتفاع أثر الكفر: حفرة وحافتان */
fn rut(p: vec2f) -> vec2f { let t = textureSampleLevel(trackTex, linearRepeat, p / 102.4, 0).rg; return t; }
fn shine(n: vec3f, v: vec3f, rough: f32) -> f32 { let h = normalize(F.sunDir + v); return ggx(sat(dot(n, h)), max(dot(n, F.sunDir), .02), max(dot(n, v), .05), rough) * fresnel1(.04, sat(dot(v, h))); }
/** خط بعرض w حول x، ناعم بحجم البكسل */
fn stripe(x: f32, w: f32, px: f32) -> f32 { return sat((w * .5 - abs(x)) / px + .5) * min(1.0, w / px); }

@fragment fn sand_fragment(i: SandOut) -> @location(0) vec4f {
  let v = normalize(-i.rel); let far = length(i.rel); let p = i.p; var q = textureSample(sunGround, linearRepeat, p / 1024.0); var zone = vec4f(0); var amp = 1.0; var tree = 1.0; if (MAP_WORLD) { zone = zone_at(p); amp = amp_at(p); tree = shade_at(p); let k = sat(amp * 1.15); q = vec4f(q.xy * amp, mix(1.0, q.b, k), mix(1.0, q.a, k)); }
  var slope = q.xy; if (MAP_ROAD) { slope = -i.n.xy / i.n.z; } let steep = smoothstep(.36, .56, length(slope)); let n0 = normalize(vec3f(-slope, 1));
  // نيم الرمل: مقاسان من التموج وحبيبات، تختفي على الوجه المنهال
  let r1 = ripples(near_turned(i.rel.xy, .5, 1.9)).xyz * 2 - 1; let r2 = ripples(near_turned(i.rel.xy, -.35, 5.3)).xyz * 2 - 1; let r3 = ripples(near_uv(i.rel.xy, .43)).xyz * 2 - 1; let patch_ = ripples(p / 71.0).b; let big = ripples(turned(p, 1.1) / 233.0).b;
  let fine = (1 - steep * .85) * (.45 + .9 * smoothstep(.34, .66, patch_)); var bump = (r1.xy * .42 + r2.xy * .26) * fine + r3.xy * .16 * smoothstep(26, 5, far);
  // آثار الكفرات قريبة من السيارة
  var pressed = 0.0; var rim = 0.0; let away = max(abs(p.x - F.carPos.x), abs(p.y - F.carPos.y)); let wide = fwidth(p.x) * .5; let seen = smoothstep(50, 44, away) * smoothstep(90, 60, far); if (seen > 0) { let e = max(.05, wide); let c = rut(p); let hx = rut(p + vec2f(e, 0)) - rut(p - vec2f(e, 0)); let hy = rut(p + vec2f(0, e)) - rut(p - vec2f(0, e)); let k = vec2f(-.075, .045); bump += vec2f(-dot(hx, k), -dot(hy, k)) / (2 * e) * seen; pressed = c.x * seen; rim = c.y * seen; bump *= 1 - .35 * pressed; }
  var n = normalize(n0 + vec3f(bump, 0)); n = normalize(mix(n, n0, smoothstep(120, 700, far) * .6));
  let tone = (big - .5) * .34 + (patch_ - .5) * .26; var base = MAP_SAND * (1 + tone) * mix(vec3f(1), vec3f(1.04, .97, .90), steep); base = mix(base, base * vec3f(.92, .86, .80), sat(rim * .5) ) * (1 - .20 * pressed); base *= 1 + (r3.x + r3.y) * .06 * smoothstep(30, 8, far);
  if (amp > .3) {
    base *= mix(vec3f(1.10, .89, .76), vec3f(1.0, 1.07, 1.11), big);
    if (steep > .1 && far < 280) {
      let stream = textureSampleLevel(ripple, linearRepeat, p * vec2f(.08, .29) - vec2f(F.time * .41, 0), 1).b;
      base += vec3f(.28, .18, .094) * smoothstep(.38,.80,stream) * steep * (1 - smoothstep(180,280,far));
    }
  }
  // المزارع: تربة بنية وحقول مخططة، والمطر يغمقها
  let grit2 = ripples(near_uv(i.rel.xy, 1.3)).b;
  if (MAP_WORLD && zone.r > .01) {
    let cell = vec2f(108, 172); let g = floor(p / cell); let q2 = p - g * cell; let id = hash1((u32(i32(g.x) + 4000) * 1597334677u) ^ (u32(i32(g.y) + 4000) * 3812015801u)); let rim_ = min(min(q2.x, cell.x - q2.x), min(q2.y, cell.y - q2.y)); let inside = smoothstep(1.6, 2.6, rim_ + (patch_ - .5) * 1.4) * zone.r; let along = select(p.x, p.y, id > .5); let row = sin(along * 6.28318 / .95); let near_ = smoothstep(48, 10, far);
    let soil = vec3f(.150, .094, .054) * (.80 + .5 * grit2 + tone); var crop = vec3f(.070, .150, .026); if (id > .62) { crop = vec3f(.30, .215, .062); } if (id < .22) { crop = soil; }
    let cover = select(mix(.82, .45 + .55 * smoothstep(-.5, .4, row + (grit2 - .5) * 1.8), near_), 1.0, id > .62); let leafy = crop * (.55 + .9 * grit2) * mix(1.0, .82 + .18 * row, near_); var field = mix(soil, leafy, cover * mix(.8, 1.0, 1 - near_)); if (id < .22) { field = soil * (.85 + .15 * row * near_); }
    base = mix(base, mix(soil * 1.15, field, inside), zone.r); let tilt_ = cos(along * 6.28318 / .95) * .15 * inside * near_; let dirn = select(vec2f(1, 0), vec2f(0, 1), id > .5); n = normalize(n + vec3f(dirn * tilt_, 0) + vec3f((grit2 - .5) * .5 * near_ * zone.r, (r3.x) * .3 * near_ * zone.r, 0)); base *= 1 - .22 * pressed;
  }
  let damp = damp_at(zone.g); base *= mix(vec3f(1), vec3f(.50, .64, .80), damp);
  var rough = mix(.85, .55, damp); var spec = .35; var sky = 0.0; var ao = q.a; var black = 0.0; var road = Foot(99, 0, 0, 0);
  if (MAP_ROAD) {
    road = foot(p); let d = road.d; let mir = MAP_OTHER - d; let ours = max(OUR_L - d, d - OUR_R); let theirs = max(OUR_L - mir, mir - OUR_R); let door = apron(p, d); if (door.x > 0 && d > OUR_R + .5) { discard; } let e = mix(min(ours, theirs), -3.2, door.y * smoothstep(5.0, 7.0, d) * step(d, OUR_R + 1.2)); let side = select(d, mir, theirs < ours); let px = max(fwidth(d), 1e-4); let pl = max(fwidth(p.y), 1e-4); let s = road.s * select(1.0, -1.0, theirs < ours);
    // رمل زاحف على الكتف
    let creep = ripples(vec2f(s / 60, side / 24)).b * .6 + ripples(vec2f(s / 13, side / 9)).b * .4; let grit = ripples(vec2f(s, side) / 1.9).b; let edge = e + ((creep - .5) * .9 + (grit - .5) * .45) * smoothstep(-3.0, 0, e); black = 1 - smoothstep(-.05 - px, .05 + px, edge); let dust = smoothstep(.50, .74, creep * .75 + (grit - .5) * .35 + .30 * smoothstep(-3.2, 0, e)) * smoothstep(-2.0, -.1, e) * .30; let worn = exp(-pow((abs(fract(side / MAP_LANE) - .5) * MAP_LANE - .85) / .34, 2)); let seam = ripples(vec2f(s / 190, side / 31)).b; var tar = vec3f(.088, .083, .078) * (.92 + .45 * (grit - .5) * smoothstep(40, 8, far) + .26 * (seam - .5)) * (1 - .16 * worn * step(abs(side), 7.3));
    let w1 = stripe(side + 7.46, .16, px); let w2 = stripe(side - 7.46, .16, px); let on = smoothstep(0, .1 + pl, fract(s / 9) * 9) * smoothstep(3.0 + pl, 3.0 - .1, fract(s / 9) * 9); let lanes = (stripe(side + MAP_LANE, .14, px) + stripe(side, .14, px) + stripe(side - MAP_LANE, .14, px)) * mix(on, .33, smoothstep(1.5, 5, pl)); let scuff = .62 + .38 * smoothstep(.30, .55, creep + (grit - .5) * .6);
    tar = mix(tar, vec3f(.62, .61, .58), sat(w2 + lanes) * scuff); tar = mix(tar, vec3f(.62, .40, .06), w1 * scuff); let eye_ = step(.965, fract(s / 9 + .02)) ; tar = mix(tar, MAP_SAND * .9, dust);
    tar = mix(tar, vec3f(.011), sat(pressed * 1.15) * .86 * (1 - .6 * dust));   // مطاط الكفرات
    tar = mix(tar, MAP_SAND * (.84 + .16 * grit), storm_sand(p) * black * .87);
    let wr = F.air.z * black; let puddle = smoothstep(.60, .74, ripples(vec2f(s / 2.4, side) / 11.0).b * .6 + ripples(vec2f(s / 1.6, side) / 3.7).b * .4) * wr; tar *= 1 - .45 * wr; let nt = normalize(vec3f(i.n.xy * 1.0 + (1 - puddle) * (vec2f(grit, creep) - .5) * .10 * smoothstep(50, 10, far), i.n.z)); base = mix(base, tar, black); n = normalize(mix(n, nt, black)); rough = mix(rough, mix(.46, .7, dust), black); spec = mix(spec, 1.0, black); ao = mix(ao, 1.0, black); let g = sat(1 - dot(v, i.n)); sky = black * (1 - dust) * (.04 + .55 * pow(g, 7.0)); rough = mix(rough, .16, wr * .8); sky = max(sky, wr * (.05 + .90 * pow(g, 4.5)) + puddle * .13 * (1 - wr * pow(g, 4.5)));
    // سراب: الإسفلت البعيد يعكس السماء
    let low = asin(clamp(dot(v, i.n), 0, 1)); sky = max(sky, black * .82 * F.air.x * (1 - F.airTop.w) * smoothstep(.021, .008, low + .002 * sin(F.time * 4 + s * .16 + side * .87)) * smoothstep(110, 260, far)); let wall = abs(d - MAP_WALL); ao *= mix(1.0, .62 + .38 * smoothstep(.2, 1.3, wall), step(wall, 1.4)); _ = eye_;
  }
  let uc = under_car(i.rel + V.cam); let sun = q.b * tree * sun_car(i.rel + V.cam + n0 * .01, i.pos.xy) * mix(1.0, uc, .6); let NoL = max(dot(n, F.sunDir), 0); let wrap = mix(NoL, sqrt(NoL * max(dot(n0, F.sunDir), 0)), .35); let e = F.sunColor * F.sun * mix(q.b, sun, 1.0); let amb = ambient_eval(ambient_fetch(vec2f(0), .2), n) * ao * beside_sky(i.rel) * uc;
  var c = base * (amb + e * wrap * .31831) + e * NoL * shine(n, v, rough) * spec; if (sky > 0) { let r = reflect(-v, normalize(mix(n, i.n, .8))); c = mix(c, sky_color(normalize(vec3f(r.xy, abs(r.z) + .02))) * uc, sky); }
  { var lit = headlight(i.rel, n) + station_light(p); if (MAP_ROAD) { lit += street(road.s, road.d); } c += base * lit * 1.25 + lit * black * .05 * F.air.z; }
  // لمعة حبيبات الرمل بعكس الشمس
  if (far < 22) { let cell = floor(p * 90); let h = hash1((u32(i32(cell.x)) * 1597334677u) ^ (u32(i32(cell.y)) * 3812015801u)); let g = pow(sat(dot(reflect(-F.sunDir, normalize(n + (vec3f(h, fract(h * 17.3), .8) - .5) * 1.1)), v)), 90.0); c += e * g * step(.95, h) * .10 * smoothstep(22, 4, far) * (1 - black) * (1 - zone.r) * (1 - F.wet) * F.air.y * (1 - F.airTop.w); }
  return vec4f(c, 1);
}

// ---------------------------------------------------------------- الأشياء: سيارات، أعلام، خيمة، شجيرات، أعمدة، لوحات
struct Thing { a: vec4f, b: vec4f, c: vec4f }                                // المكان والدوران | المقاس، الميل، الحركة، النوع | اللون وقوته
@group(2) @binding(0) var<storage, read> things: array<Thing>;
@group(2) @binding(1) var signs: texture_2d<f32>;
struct ThingOut { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) n: vec3f, @location(2) color: vec4f, @location(3) uv: vec2f, @location(4) @interpolate(flat) id: u32, @location(5) at: vec3f, @location(6) bad: f32 }
/** انبعاج سيارات الخط والدوريات: كل جهة بقوتها، والمعدن يتجعد */
fn crushed(q: vec3f, code: f32) -> vec4f {
  let u = u32(code + .5); let k = vec4f(f32(u & 15u), f32((u >> 4u) & 15u), f32((u >> 8u) & 15u), f32((u >> 12u) & 15u)) / 15; var p = q; let w = .72 + .28 * sin(q.x * 6.1 + q.z * 9.3) + .16 * sin(q.x * 13.7 - q.z * 5.1 + q.y * 4); let up = smoothstep(.25, .6, q.z);
  let f = k.x * smoothstep(.7, 2.55, q.y); let b = k.y * smoothstep(.9, 2.6, -q.y); let l = k.z * smoothstep(.35, 1.0, -q.x) * smoothstep(2.4, .8, abs(q.y)) * up; let g = k.w * smoothstep(.35, 1.0, q.x) * smoothstep(2.4, .8, abs(q.y)) * up;
  p.y -= f * .74 * w; p.y += b * .62 * w; p.x += (l - g) * .30 * w; p.z += up * f * smoothstep(1.35, .8, abs(q.y - 1.7) + .4) * .22 * (.5 + .5 * sin(q.x * 3 + 1)) - f * .10 * smoothstep(.9, 1.4, q.z); return vec4f(p, max(max(f, b), max(l, g)));
}
@vertex fn thing_vertex(@builtin(instance_index) id: u32, @location(0) pos: vec4f, @location(1) nrm: vec4f, @location(2) color: vec4f, @location(3) uv: vec2f) -> ThingOut {
  let t = things[id]; var p = pos.xyz * t.b.x; var n = nrm.xyz; let kind = u32(t.b.w + .5); var o: ThingOut; o.at = p; if ((kind == 6u || kind == 8u || kind == 9u) && t.c.w > 1.5) { let q = crushed(p, t.c.w - 1); if (q.w > .01) { let e = .07; let qx = crushed(p + vec3f(e, 0, 0), t.c.w - 1).xyz - q.xyz; let qy = crushed(p + vec3f(0, e, 0), t.c.w - 1).xyz - q.xyz; let qz = crushed(p + vec3f(0, 0, e), t.c.w - 1).xyz - q.xyz; n = normalize(n.x * cross(qy, qz) + n.y * cross(qz, qx) + n.z * cross(qx, qy) + n * 1e-6); p = q.xyz; o.bad = q.w; } }
  if (kind == 1u) { let k = uv.x; let w = sin(F.time * 7.5 - k * 5 + f32(id)) * .16 * k + sin(F.time * 12.1 - k * 9) * .05 * k; p.y += w; p.z -= k * k * .16; n = normalize(n + vec3f(-cos(F.time * 7.5 - k * 5 + f32(id)) * .7 * k, 0, 0)); }   // علم
  if (kind == 7u) { let k = max(p.z - 1, 0); p.x += (sin(F.time * 1.3 + t.a.x) * .010 + sin(F.time * 4.1 + p.y * 2 + p.z) * .004 * uv.x) * k; p.y += sin(F.time * 1.7 + t.a.y) * .006 * k; }
  if (kind == 2u) { let k = max(p.z, 0); p.x += sin(F.time * 1.9 + t.a.x) * .035 * k + sin(F.time * 5.3 + p.y * 4) * .012 * k; }                                                    // شجيرة
  let cp = cos(t.b.y); let sp = sin(t.b.y); p = vec3f(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp); n = vec3f(n.x, n.y * cp - n.z * sp, n.y * sp + n.z * cp); let c = cos(t.a.w); let s = sin(t.a.w); let w = vec3f(p.x * c + p.y * s, -p.x * s + p.y * c, p.z); o.rel = t.a.xyz + w - V.cam; o.pos = V.viewProj * vec4f(o.rel, 1); o.n = vec3f(n.x * c + n.y * s, -n.x * s + n.y * c, n.z); o.color = color; if (color.a > .4 && color.a < .6) { o.color = vec4f(t.c.rgb * color.r * 2, .5); } o.uv = uv; o.id = id; return o;
}
@fragment fn thing_fragment(i: ThingOut, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let print = textureSample(signs, linearClamp, (i.uv - 2) * vec2f(.6666667, .5)).rgb; let t = things[i.id]; let v = normalize(-i.rel); var n = normalize(i.n); if (dot(n, v) < 0) { n = -n; } var base = i.color.rgb; let a = i.color.a; var gloss = 0.0; var glow = vec3f(0); let kind = u32(t.b.w + .5);
  if (a > .4 && a < .6) { gloss = .9; } else if (a < .1) { gloss = 1.0; base = vec3f(.012, .014, .016); } else if (a > .1 && a < .3) { glow = base * (1.2 + 6 * t.b.z); gloss = .5; }        // دهان، زجاج، أنوار
  if (i.uv.x > 1.5) { base = print; gloss = .15; }
  if (kind == 3u && i.uv.x < 1.5 && dot(i.rel,i.rel) < 7200) {
    var e = i.rel.xy + V.cam.xy - STOP_AT.xy;
    e.y -= round(e.y / PERIOD) * PERIOD;
    if (dot(e,e) < 3600) {
      let local = i.at.xy + vec2f(i.at.z * .31, i.at.z);
      let mottled = textureSampleLevel(ripple, linearRepeat, local * .61, 1).b;
      base *= .91 + .16 * mottled;
      if (i.at.z > 5.41 && i.at.z < 5.52 && n.z < -.6) {
        glow += vec3f(.74, .86, 1) * F.airLow.w * 2;
      }
      if (i.at.z > 1.2 && i.at.z < 1.58 && max(base.x,base.z) < .08) {
        gloss = .58;
        glow += vec3f(.024,.10,.086) * (.35 + F.airLow.w);
      }
    }
  }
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
  if ((kind == 6u || kind == 8u) && gloss > .65 && i.uv.x < 1.5) {
    let panel = vec2f(sat(.5 + i.at.y * .19), sat(i.at.z * .55));
    let coat = textureSampleLevel(signs, linearClamp, (vec2f(1384,1860) + panel * vec2f(144,176)) / vec2f(1536,2048), 0).rgb;
    base *= .72 + coat * .43;
    base += coat * (.045 + .095 * pow(1 - sat(dot(n,v)), 3));
  }
  if (kind == 9u && ((base.z > .5 && base.x < .2) || (base.x > .5 && base.z < .2))) { let time = F.time * 2.6; let turn_ = fract(time + select(0.0, .5, i.at.x > 0)); let on = step(turn_, .5) * step(.32, fract(turn_ * 6)); gloss = .8; glow = base * (.10 + 26 * on * t.b.z); base *= .5; }
  // السفتي: العدسات من الصورة، وكل لون يومض بدوره
  if (kind == 9u && i.uv.x > 1.5) { let blue = base.z > .003 && base.z > base.x * 3; let red = base.x > .003 && base.x > base.z * 3; gloss = .8; if (blue || red) { let turn_ = fract(F.time * 2.6 + select(0.0, .5, blue)); let on = step(turn_, .5) * step(.32, fract(turn_ * 6)); let lum = max(base.x, base.z); let hue = select(vec3f(1, .012, .008), vec3f(.01, .06, 1), blue); base = hue * (.06 + lum * .9); glow = hue * (.05 + .5 * lum + (5 + 26 * lum) * on * t.b.z); } }
  // المعدن المضروب: خدوش وغبرة
  if (i.bad > .02) { let q = floor(i.at * vec3f(26, 60, 60)); let h = fract(sin(dot(q, vec3f(12.9, 78.2, 37.7))) * 43758.5); let k = .55 * sat(i.bad * 1.3 - h * .9) * step(.4, a); base = mix(base, vec3f(.09, .085, .08), k * .8); gloss *= 1 - .7 * sat(i.bad * 1.4); if (a > .1 && a < .3 && i.bad > .35) { glow *= .04; base *= .3; } }
  let sun = F.sunColor * F.sun * sun_baked(i.rel + V.cam); let NoL = max(dot(n, F.sunDir), 0); let leaf = select(select(0.0, .35, kind == 1u || kind == 2u), .55 * i.uv.x, kind == 7u); let amb = ambient_eval(ambient_fetch(vec2f(0), 1), n) * mix(.55, 1.0, sat((n.z + 1) * .5 + .2)); var c = base * (amb + sun * (NoL * (1 - leaf) + leaf * .8 * sat(.5 + .5 * dot(-n, F.sunDir))) * .31831) + glow;
  { let lit = headlight(i.rel, n) + station_light((i.rel + V.cam).xy) * (.35 + .65 * abs(n.z)); c += base * lit * 1.1; if (i.uv.x > 1.5 && kind != 9u) { c += print * print * .5 * smoothstep(.3, .9, F.airLow.w); } }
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
  if (kind == 4u || kind == 6u || kind == 8u) { let big = select(1.0, 2.0, kind == 4u); let b = car_box(big); let sv = vec2f(sun.x * c - sun.y * s, sun.x * s + sun.y * c) * select(1.25, 2.9, kind == 4u); let lo = vec2f(-b.y, b.x - b.z) + min(sv, vec2f(0)) - .5; let hi = vec2f(b.y, b.x + b.z) + max(sv, vec2f(0)) + .5; let m = mix(lo, hi, q * .5 + .5); let p = t.a.xy + vec2f(m.x * c + m.y * s, -m.x * s + m.y * c); let flat_ = t.a.z + m.y * tan(t.b.y); let g = ground_height(p); let rel = vec3f(p, select(flat_, max(g, flat_), abs(g - flat_) < .25) + .02) - V.cam; o.pos = V.viewProj * vec4f(rel * (1 - .0028), 1); o.at = m; o.car = vec4f(sv, big, 0); o.k = smoothstep(500, 200, length(rel)); return o; }
  let l = q * half * 1.35; var p = t.a.xy + vec2f(l.x * c + l.y * s, -l.x * s + l.y * c) + sun * high * .5 * (.5 + .5 * dot(normalize(q + 1e-4), normalize(sun))) * 1.6; let z = ground_height(p) + .035; let rel = vec3f(p, z) - V.cam; o.pos = V.viewProj * vec4f(rel * (1 - .0012), 1); o.at = q; o.k = select(.62, .4, kind == 2u) * smoothstep(500, 200, length(rel)); return o;
}
@fragment fn shade_fragment(i: ShadeOut) -> @location(0) vec4f {
  if (i.car.z > .5) { let b = car_box(i.car.z); let p = i.at - vec2f(0, b.x); var fall_ = 0.0; for (var k = 0; k < 7; k++) { let u = f32(k) / 6; fall_ = max(fall_, soft_box(p - i.car.xy * u, b.yz * mix(.97, .82, u), mix(.10, .30, u))); }
    let under = soft_box(p, b.yz * .93, .30); var feet = 0.0; if (i.car.z < 1.5) { let w = vec2f(abs(i.at.x) - .83, min(abs(i.at.y - 1.75), abs(i.at.y + 1.32))) * vec2f(4.4, 2.8); feet = exp(-dot(w, w)); } else { let w = vec2f(abs(i.at.x) - 1.05, min(min(abs(i.at.y - 3.45), abs(i.at.y - .1) - .55), abs(i.at.y + 7.0) - 1.0)); let e = vec2f(w.x, max(w.y, 0)) * vec2f(3.6, 2.6); feet = exp(-dot(e, e)); }
    return vec4f(0, 0, 0, (1 - (1 - .60 * fall_) * (1 - .55 * under) * (1 - .70 * feet)) * i.k); }
  let e = 1 - abs(i.at); let a = smoothstep(0, .5, e.x) * smoothstep(0, .3, e.y) * i.k; return vec4f(0, 0, 0, a); }

// ---------------------------------------------------------------- الطرق الفرعية: شريط أسفلت مع كتفه
struct RoadOut { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) p: vec2f, @location(2) n: vec3f, @location(3) c: vec4f, @location(4) lap: f32 }
/** more.y = وسط الطريق على y: الطريق كله ينتقل مع لفة العالم مرة وحدة، وإلا تمدد مثلث منه بعرض العالم وطلع شارع معلق */
@vertex fn road_vertex(@location(0) at: vec3f, @location(1) c: vec4f, @location(2) n: vec3f, @location(3) more: vec2f) -> RoadOut { var o: RoadOut; let turns = floor(V.cam.y / PERIOD + .5 - more.y / PERIOD); let w = vec3f(at.x, at.y + turns * PERIOD, at.z); o.rel = w - V.cam; o.p = w.xy; o.n = n; o.c = c; let order = floor(more.x * .5 + .001); o.lap = more.x - 2 * order; o.pos = V.viewProj * vec4f(o.rel * (1 - .0004 - .00012 * order), 1); return o; }
@fragment fn road_fragment(i: RoadOut) -> @location(0) vec4f {
  let v = normalize(-i.rel); let far = length(i.rel); let p = i.p; let kind = i.c.w; let yard = kind > 3.5 && kind < 4.5; let w = i.c.z; let e = abs(i.c.x) - w; let d = select(i.c.x, p.x, yard); let s = select(i.c.y, p.y, yard); let px = max(fwidth(d), 1e-4); let pl = max(fwidth(s), 1e-4); let zone = zone_at(p); let damp = damp_at(zone.g); let amp = amp_at(p);
  if (kind < 9.5 && i.n.z > .5) { let f = foot(p); let mir = MAP_OTHER - f.d; if (max(min(f.d - OUR_L, OUR_R - f.d), min(mir - OUR_L, OUR_R - mir)) > 0 && abs(i.rel.z + V.cam.z - f.z) < 1.2) { discard; } if (e > .1 && i.lap > .5) { discard; } }
  let conc = ripples(vec2f(s, i.rel.z + V.cam.z) / 2.7).b; var side_ = vec3f(0); if (kind > 9.5) { let c0 = vec3f(.42, .40, .37) * (.85 + .3 * conc); let nl = max(dot(i.n, F.sunDir), 0); side_ = c0 * (ambient_eval(ambient_fetch(vec2f(0), 1), i.n) * .8 + F.sunColor * F.sun * nl * .31831); }
  let creep = ripples(vec2f(s / 47, d / 21)).b * .6 + ripples(vec2f(s / 11, d / 7)).b * .4; let grit = ripples(vec2f(s, d) / 1.7).b; let r3 = ripples(near_uv(i.rel.xy, .43)).xyz * 2 - 1; let tone = ripples(p / 71.0).b - .5;
  var soil = mix(MAP_SAND * (1 + tone * .3), vec3f(.150, .094, .054) * (.8 + .5 * grit), zone.r); soil *= (1 + (r3.x + r3.y) * .10 * smoothstep(30, 8, far)) * mix(vec3f(1), vec3f(.62, .74, .86), damp); let gravel = mix(soil, vec3f(.27, .225, .175) * (.65 + .7 * grit), smoothstep(EDGE_, .3, e) * .75) * mix(1.0, .75, damp);
  var pressed = 0.0; let away = max(abs(p.x - F.carPos.x), abs(p.y - F.carPos.y)); if (away < 50 && abs(i.rel.z + V.cam.z - F.carPos.z) < 3) { pressed = rut(p).x * smoothstep(50, 44, away); }
  let black = 1 - smoothstep(-.06 - px, .06 + px, e + (creep - .5) * .5 + (grit - .5) * .35); let worn = select(1.0, 0.0, yard) * exp(-pow((abs(select(abs(abs(d) - select(1.9, 0.0, kind == 1.0)), abs(abs(abs(d) - 3.75) - 1.875), kind == 2.0)) - .85) / .36, 2)); let seam = ripples(vec2f(s / 150, d / 29)).b; let crack = smoothstep(.62, .66, ripples(vec2f(s, d * 1.4) / 17).b) * smoothstep(.5, .7, seam);
  var tar = vec3f(.082, .078, .073) * (.90 + .5 * (grit - .5) * smoothstep(40, 8, far) + .3 * (seam - .5)) * (1 - .15 * worn) * (1 - .35 * crack);
  let scuff = .55 + .45 * smoothstep(.30, .55, creep + (grit - .5) * .6); let on = smoothstep(0, .1 + pl, fract(s / 9) * 9) * smoothstep(3.0 + pl, 2.9, fract(s / 9) * 9); let mid = select(1.0, 0.0, yard) * select(stripe(d, .13, px) * mix(on, .33, smoothstep(1.5, 5, pl)) * step(1.5, kind), stripe(abs(d) - 3.75, .13, px) * mix(on, .33, smoothstep(1.5, 5, pl)) * smoothstep(5.5, 7.5, w), kind == 2.0) * (1 - i.lap); let twin = select(0.0, stripe(abs(d) - .16, .11, px), kind == 2.0) * smoothstep(4.0, 6.5, w) * (1 - i.lap); let side = stripe(e + .42, .14, px) * select(1.0, 0.0, yard) * (1 - i.lap) * smoothstep(1.0, 2.2, w); let bars = step(2.5, kind) * select(1.0, 0.0, yard) * step(s, -8) * step(-92, s) * stripe(fract(s / 14) * 14 - 7, .30, pl) * step(abs(d), w - .4);
  tar = mix(tar, vec3f(.60, .59, .56), mid * scuff); tar = mix(tar, vec3f(.58, .38, .065), sat(side + bars + twin) * scuff); let ends = step(2.5, kind) * select(1.0, 0.0, yard) * smoothstep(-70, 4, s); let dust = sat(smoothstep(.56, .80, creep * .75 + (grit - .5) * .35 + .28 * smoothstep(-1.3, 0, e) * (1 - i.lap) * smoothstep(0, 2, abs(foot(p).d - OUR_R)) + .42 * ends * ends) * mix(.55, .25, zone.r) + smoothstep(-6, 0, s) * step(2.5, kind) * select(1.0, 0.0, yard)); tar = mix(tar, vec3f(.011), sat(pressed * 1.15) * .86 * (1 - .6 * dust)); tar = mix(tar, soil * .92, dust);
  // آثار تفحيط قديمة على الساحة: حلقات كفرات متداخلة
  if (yard) { var old = 0.0; for (var k = 0u; k < 9u; k++) { let q = vec2f(hash1(k * 71u + 3u), hash1(k * 131u + 7u)) - .5; let c = vec2f(p.x, p.y - floor(p.y / PERIOD) * PERIOD) - (YARD_AT + q * vec2f(34, 86)); let r = 5.5 + 9 * hash1(k * 17u + 5u); let l = length(c); let a = atan2(c.y, c.x) + 6.3 * hash1(k * 29u); let arc = smoothstep(-.2, .5, sin(a * .5 + f32(k))); let wob = .5 * sin(a * 3 + f32(k)); old = max(old, max(stripe(l - r - wob, .22, px), stripe(l - r - 1.5 - wob, .22, px)) * arc * (.35 + .4 * hash1(k * 5u + 1u))); } tar = mix(tar, vec3f(.014), old * (.6 + .8 * (grit - .2))); }
  // المطر: لمعة وبرك صغيرة تعكس السماء
  tar = mix(tar, MAP_SAND * (.84 + .16 * grit), storm_sand(p) * .87);
  let pool = smoothstep(.51, .65, ripples(p / 23.0).b * .7 + ripples(p / 6.1).b * .3 + worn * .06) * damp * black; tar *= 1 - .42 * damp; var base = mix(gravel, tar, black); var n = normalize(i.n + vec3f((vec2f(grit, creep) - .5) * .12 * smoothstep(50, 10, far) * (1 - pool), 0)); n = normalize(mix(n + vec3f(r3.xy * .25 * (1 - black) * smoothstep(26, 5, far), 0), i.n, pool)); let rough = mix(.88, mix(mix(.48, .72, dust), .10, max(damp * .55, pool)), black);
  let uc = under_car(i.rel + V.cam); let q = textureSampleLevel(sunGround, linearRepeat, p / 1024.0, 1); let lit = mix(1.0, q.b, sat(amp * 1.15)) * shade_at(p) * mix(1.0, uc, .6) * sun_car(i.rel + V.cam + i.n * .01, i.pos.xy); let nl = max(dot(n, F.sunDir), 0); let E = F.sunColor * F.sun * lit; var c = base * (ambient_eval(ambient_fetch(vec2f(0), .2), n) * beside_sky(i.rel) * uc + E * nl * .31831) + E * nl * shine(n, v, rough) * mix(.4, 1.0, black);
  let g = sat(1 - dot(v, n)); let f = black * (1 - dust * .8) * mix(.03 + .45 * pow(g, 7.0), .05 + .95 * pow(g, 5.0), max(damp * .7, pool)) ; let r = reflect(-v, n); var m = sky_color(normalize(vec3f(r.xy, abs(r.z) + .02))); m = mix(m, vec3f(.030, .034, .022) * (.4 + F.sky), zone.g * exp(-abs(r.z) * 7) * .55); c = mix(c, m * uc, sat(f)); { let f2 = foot(p); c += base * (headlight(i.rel, n) + station_light(p) + street(f2.s, f2.d)) * 1.25; } return vec4f(select(c, side_, kind > 9.5), 1);
}
const EDGE_ = 2.6;

// ---------------------------------------------------------------- أشجار بعيدة: صورة من أقرب جهة من ٨
struct TreeOut { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) uv: vec2f, @location(2) q: vec2f, @location(3) @interpolate(flat) tint: vec3f, @location(4) @interpolate(flat) cell: vec2f }
@vertex fn tree_vertex(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f) -> TreeOut {
  let kind = u32(b.y + .5); let wide = array<f32, 3>(9.2, 7.8, 6.6)[kind] * b.x; let high = array<f32, 3>(11.0, 7.2, 7.0)[kind] * b.x; let to = V.cam - a.xyz; let l = max(length(to.xy), .01); let f = to.xy / l; let side = vec2f(-f.y, f.x); let q = vec2f(f32(vi & 1u), f32(vi >> 1u)); let sway = sin(F.time * 1.3 + a.x) * .012 * q.y * q.y * high;
  let turn = atan2(f.x, f.y) - a.w; let view = floor(fract(turn / 6.283185 + 1.0625) * 8); var o: TreeOut; o.rel = vec3f(a.xy + side * ((q.x - .5) * wide + sway), a.z + q.y * high) - V.cam; o.pos = V.viewProj * vec4f(o.rel, 1); o.q = q * 2 - 1; o.cell = vec2f(view, f32(kind)); o.uv = vec2f((view + q.x) / 8, (f32(kind) + 1 - q.y) / 3); o.tint = vec3f(.85 + .3 * fract(a.x * 7.13), .85 + .3 * fract(a.y * 3.7), .9 + .2 * fract(a.x * 1.7)); return o;
}
@fragment fn tree_fragment(i: TreeOut) -> @location(0) vec4f {
  let t = textureSample(treeTex, linearClamp, i.uv); let a = t.a * (1 + .35 * smoothstep(0, 3, log2(max(fwidth(i.uv.x) * 2048, 1)))); if (a < .42) { discard; } let base = t.rgb * t.rgb * i.tint; let v = normalize(-i.rel); let r = normalize(cross(vec3f(0, 0, 1), v)); let n = normalize(r * i.q.x * .9 + vec3f(0, 0, 1) * (i.q.y * .5 + .15) + v * .55); let E = F.sunColor * F.sun; let nl = max(dot(n, F.sunDir), 0); let thru = pow(sat(dot(-v, F.sunDir)), 4.0); let low = mix(.55, 1.0, sat(i.q.y + .9));
  let amb = ambient_eval(ambient_fetch(vec2f(0), 2), n) * low; return vec4f(base * (amb + E * (nl * .75 + .12 + thru * 1.1) * .31831) + base * headlight(i.rel, n), 1);
}

// ---------------------------------------------------------------- أنوار السيارات والأعمدة: وهج، وبقعة على الأرض
struct GlowOut { @builtin(position) pos: vec4f, @location(0) q: vec2f, @location(1) @interpolate(flat) c: vec4f }
@vertex fn glow_vertex(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f, @location(2) d: vec4f) -> GlowOut {
  let q = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2 - 1; var o: GlowOut; o.q = q; o.c = b; var rel = a.xyz - V.cam;
  if (b.w > 2.5) { rel += vec3f(q * a.w, 0); } else if (b.w > 1.5) { rel += normalize(vec3f(V.right.xy, 0)) * (q.x * a.w) + vec3f(0, 0, (q.y * .5 + .5) * d.z); } else if (b.w < .5) { let far = length(rel); rel -= rel / max(far, .01) * min(.45, far * .3); let r = max(a.w, far * V.tanX / V.size.x * 2.6); o.c = vec4f(b.rgb * sq(a.w / r) * mix(1.0, 2.2, smoothstep(40, 300, far)), 0); rel += (V.right * q.x + V.up * q.y) * r; } else { let side = vec2f(d.y, -d.x); rel += vec3f(d.xy * ((q.y * .5 + .5) * d.z) + side * (q.x * a.w), d.w * (q.y * .5 + .5) * d.z); }
  o.pos = V.viewProj * vec4f(rel, 1); return o;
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
  let show = smoothstep(.8, 2.2, far) * smoothstep(box.x * .5, box.x * .32, length(rel.xy)); let lit = (F.airLow.rgb + F.airTop.rgb) * .5 + headlight(rel, -normalize(rel)) * .9 + station_light((rel + V.cam).xy) * .5; let tint = select(vec3f(1.05), vec3f(1.25, 1.02, .72), sand); var o: DropOut; o.x = q.x; o.c = vec4f(lit * tint, show * thin * select(1.0, .50 * (.3 + .7 * own), sand)); o.pos = V.viewProj * vec4f(rel, 1); return o;
}
@fragment fn drop_fragment(i: DropOut) -> @location(0) vec4f { let a = i.c.w * (1 - i.x * i.x); return vec4f(i.c.rgb * a, a); }
