// الرمل والإسفلت. الشبكة مربعات متداخلة تكبر مع البعد (CDLOD)، والارتفاع نفسه في src/world/desert.ts.
struct Patch { at: vec2f, size: f32, reach: f32 }
struct Desert { tracks: vec4f, eye: vec4f }
@group(1) @binding(0) var heights: texture_2d<f32>;
@group(1) @binding(1) var ripple: texture_2d<f32>;
@group(1) @binding(2) var<storage, read> line: array<vec4f>;               // كل ٤ م على محور y: x، الارتفاع، الاتجاه، s
@group(1) @binding(3) var trackTex: texture_2d<f32>;                       // آثار الكفرات: ١٠٢٫٤ × ١٠٢٫٤ م حول السيارة، تلتف
@group(1) @binding(4) var<uniform> D: Desert;
const LINE_Y0 = -1600.0; const LINE_STEP = 4.0;

fn dune(p: vec2f) -> f32 {
  let i = floor(p + .5); let a = p - i; let k = vec2i(i); let x = vec3f(.5 * (.5 - a.x) * (.5 - a.x), .75 - a.x * a.x, .5 * (.5 + a.x) * (.5 + a.x)); let y = vec3f(.5 * (.5 - a.y) * (.5 - a.y), .75 - a.y * a.y, .5 * (.5 + a.y) * (.5 + a.y)); var h = 0.0;
  for (var j = 0; j < 3; j++) { h += y[j] * (x.x * textureLoad(heights, (k + vec2i(-1, j - 1)) & vec2i(1023), 0).r + x.y * textureLoad(heights, (k + vec2i(0, j - 1)) & vec2i(1023), 0).r + x.z * textureLoad(heights, (k + vec2i(1, j - 1)) & vec2i(1023), 0).r); } return h;
}
fn line_at(y: f32) -> vec4f { let f = clamp((y - LINE_Y0) / LINE_STEP, 0, f32(arrayLength(&line)) - 1.001); let i = u32(f); return mix(line[i], line[i + 1u], fract(f)); }
struct Foot { d: f32, s: f32, z: f32, h: f32 }
/** أقرب نقطة من الطريق */
fn foot(p: vec2f) -> Foot { var l = line_at(p.y); var d = 0.0; var y = p.y; for (var k = 0; k < 3; k++) { let c = cos(l.z); let q = sin(l.z); let e = p - vec2f(l.x, y); d = e.x * c - e.y * q; let al = e.x * q + e.y * c; y += al * c; l = line_at(y); } return Foot(d, l.w, l.y, l.z); }
fn beyond(d: f32) -> f32 { return max(max(MAP_FLAT.x - d, d - MAP_FLAT.y), 0.0); }
fn ground_height(p: vec2f) -> f32 { if (!MAP_ROAD) { return dune(p); } let f = foot(p); let e = beyond(f.d); let median = select(0.0, .10, f.d < -6.9 && f.d > MAP_OTHER + 6.9); return f.z - median - .9 * smoothstep(0, 7, e) + dune(p) * smoothstep(3, MAP_BLEND, e); }

struct SandOut { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) p: vec2f, @location(2) n: vec3f }
@vertex fn sand_vertex(@location(0) g: vec2f, @location(1) at: vec2f, @location(2) size: vec2f) -> SandOut {
  let cell = size.x / 16; var p = at + g * cell; let far = distance(p, V.cam.xy); let m = smoothstep(.66, .96, far / size.y); p -= fract(g * .5) * 2 * cell * m; let z = ground_height(p); var o: SandOut; o.rel = vec3f(p, z) - V.cam; o.p = p; o.pos = V.viewProj * vec4f(o.rel, 1);
  if (MAP_ROAD) { let e = max(.6, cell * .5); o.n = normalize(vec3f(ground_height(p - vec2f(e, 0)) - ground_height(p + vec2f(e, 0)), ground_height(p - vec2f(0, e)) - ground_height(p + vec2f(0, e)), 2 * e)); } else { o.n = vec3f(0, 0, 1); } return o;
}

fn turned(p: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(p.x * c - p.y * s, p.x * s + p.y * c); }
fn ripples(p: vec2f) -> vec4f { return textureSample(ripple, linearRepeat, p); }
/** ارتفاع أثر الكفر: حفرة وحافتان */
fn rut(p: vec2f) -> vec2f { let t = textureSampleLevel(trackTex, linearRepeat, p / 102.4, 0).rg; return t; }
fn shine(n: vec3f, v: vec3f, rough: f32) -> f32 { let h = normalize(F.sunDir + v); return ggx(sat(dot(n, h)), max(dot(n, F.sunDir), .02), max(dot(n, v), .05), rough) * fresnel1(.04, sat(dot(v, h))); }
/** خط بعرض w حول x، ناعم بحجم البكسل */
fn stripe(x: f32, w: f32, px: f32) -> f32 { return sat((w * .5 - abs(x)) / px + .5) * min(1.0, w / px); }

@fragment fn sand_fragment(i: SandOut) -> @location(0) vec4f {
  let v = normalize(-i.rel); let far = length(i.rel); let p = i.p; let q = textureSample(sunGround, linearRepeat, p / 1024.0);
  var slope = q.xy; if (MAP_ROAD) { slope = -i.n.xy / i.n.z; } let steep = smoothstep(.36, .56, length(slope)); let n0 = normalize(vec3f(-slope, 1));
  // نيم الرمل: مقاسان من التموج وحبيبات، تختفي على الوجه المنهال
  let wind = turned(p, .5); let r1 = ripples(wind / 1.9).xyz * 2 - 1; let r2 = ripples(turned(p, -.35) / 5.3).xyz * 2 - 1; let r3 = ripples(p / .43).xyz * 2 - 1; let patch_ = ripples(p / 71.0).b; let big = ripples(turned(p, 1.1) / 233.0).b;
  let fine = (1 - steep * .85) * (.45 + .9 * smoothstep(.34, .66, patch_)); var bump = (r1.xy * .42 + r2.xy * .26) * fine + r3.xy * .16 * smoothstep(26, 5, far);
  // آثار الكفرات قريبة من السيارة
  var pressed = 0.0; var rim = 0.0; let away = max(abs(p.x - F.carPos.x), abs(p.y - F.carPos.y)); let wide = fwidth(p.x) * .5; let seen = smoothstep(50, 44, away) * smoothstep(90, 60, far); if (seen > 0) { let e = max(.05, wide); let c = rut(p); let hx = rut(p + vec2f(e, 0)) - rut(p - vec2f(e, 0)); let hy = rut(p + vec2f(0, e)) - rut(p - vec2f(0, e)); let k = vec2f(-.075, .045); bump += vec2f(-dot(hx, k), -dot(hy, k)) / (2 * e) * seen; pressed = c.x * seen; rim = c.y * seen; bump *= 1 - .35 * pressed; }
  var n = normalize(n0 + vec3f(bump, 0)); n = normalize(mix(n, n0, smoothstep(120, 700, far) * .6));
  let tone = (big - .5) * .34 + (patch_ - .5) * .26; var base = MAP_SAND * (1 + tone) * mix(vec3f(1), vec3f(1.04, .97, .90), steep); base = mix(base, base * vec3f(.92, .86, .80), sat(rim * .5) ) * (1 - .20 * pressed); base *= 1 + (r3.x + r3.y) * .06 * smoothstep(30, 8, far);
  var rough = .85; var spec = .35; var sky = 0.0; var ao = q.a; var black = 0.0; var road = Foot(99, 0, 0, 0);
  if (MAP_ROAD) {
    road = foot(p); let d = road.d; let mir = MAP_OTHER - d; let ours = max(-6.6 - d, d - 8.2); let theirs = max(-6.6 - mir, mir - 8.2); let e = min(ours, theirs); let side = select(d, mir, theirs < ours); let px = max(fwidth(d), 1e-4); let pl = max(fwidth(p.y), 1e-4); let s = road.s * select(1.0, -1.0, theirs < ours);
    // رمل زاحف على الكتف
    let creep = ripples(vec2f(s / 60, side / 24)).b * .6 + ripples(vec2f(s / 13, side / 9)).b * .4; let grit = ripples(vec2f(s, side) / 1.9).b; let edge = e + ((creep - .5) * .9 + (grit - .5) * .45) * smoothstep(-3.0, 0, e); black = 1 - smoothstep(-.05 - px, .05 + px, edge); let dust = smoothstep(.50, .74, creep * .75 + (grit - .5) * .35 + .30 * smoothstep(-3.2, 0, e)) * smoothstep(-4.2, -.2, e) * .42; let worn = exp(-pow((abs(fract(side / MAP_LANE + .5) - .5) * MAP_LANE - .85) / .34, 2)); let seam = ripples(vec2f(s / 190, side / 31)).b; var tar = vec3f(.088, .083, .078) * (.92 + .45 * (grit - .5) * smoothstep(40, 8, far) + .26 * (seam - .5)) * (1 - .16 * worn * step(abs(side), 5.5));
    let w1 = stripe(side + 5.62, .16, px); let w2 = stripe(side - 5.62, .16, px); let on = smoothstep(0, .1 + pl, fract(s / 9) * 9) * smoothstep(3.0 + pl, 3.0 - .1, fract(s / 9) * 9); let lanes = (stripe(side + 1.825, .14, px) + stripe(side - 1.825, .14, px)) * mix(on, .33, smoothstep(1.5, 5, pl)); let scuff = .62 + .38 * smoothstep(.30, .55, creep + (grit - .5) * .6);
    tar = mix(tar, vec3f(.62, .61, .58), sat(w2 + lanes) * scuff); tar = mix(tar, vec3f(.62, .40, .06), w1 * scuff); let eye_ = step(.965, fract(s / 9 + .02)) ; tar = mix(tar, MAP_SAND * .9, dust);
    tar = mix(tar, vec3f(.011), sat(pressed * 1.15) * .86 * (1 - .6 * dust));   // مطاط الكفرات
    let nt = normalize(vec3f(i.n.xy + (vec2f(grit, creep) - .5) * .10 * smoothstep(50, 10, far), i.n.z)); base = mix(base, tar, black); n = normalize(mix(n, nt, black)); rough = mix(rough, mix(.46, .7, dust), black); spec = mix(spec, 1.0, black); ao = mix(ao, 1.0, black); let g = sat(1 - dot(v, i.n)); sky = black * (1 - dust) * (.04 + .55 * pow(g, 7.0));
    // سراب: الإسفلت البعيد يعكس السماء
    let low = asin(clamp(dot(v, i.n), 0, 1)); sky = max(sky, black * .82 * smoothstep(.020, .008, low) * smoothstep(110, 260, far)); let wall = abs(d - MAP_WALL); ao *= mix(1.0, .62 + .38 * smoothstep(.2, 1.3, wall), step(wall, 1.4)); _ = eye_;
  }
  let sun = q.b * sun_car(i.rel + V.cam + n0 * .01, i.pos.xy); let NoL = max(dot(n, F.sunDir), 0); let wrap = mix(NoL, sqrt(NoL * max(dot(n0, F.sunDir), 0)), .35); let e = F.sunColor * F.sun * mix(q.b, sun, 1.0); let amb = ambient_eval(ambient_fetch(vec2f(0), .2), n) * ao * beside_sky(i.rel);
  var c = base * (amb + e * wrap * .31831) + e * NoL * shine(n, v, rough) * spec; if (sky > 0) { let r = reflect(-v, normalize(mix(n, i.n, .8))); c = mix(c, sky_color(normalize(vec3f(r.xy, abs(r.z) + .02))), sky); }
  // لمعة حبيبات الرمل بعكس الشمس
  if (far < 22) { let cell = floor(p * 90); let h = hash1((u32(i32(cell.x)) * 1597334677u) ^ (u32(i32(cell.y)) * 3812015801u)); let g = pow(sat(dot(reflect(-F.sunDir, normalize(n + (vec3f(h, fract(h * 17.3), .8) - .5) * 1.1)), v)), 90.0); c += e * g * step(.95, h) * .10 * smoothstep(22, 4, far) * (1 - black); }
  return vec4f(c, 1);
}

// ---------------------------------------------------------------- الأشياء: سيارات، أعلام، خيمة، شجيرات، أعمدة، لوحات
struct Thing { a: vec4f, b: vec4f, c: vec4f }                                // المكان والدوران | المقاس، الميل، الحركة، النوع | اللون وقوته
@group(2) @binding(0) var<storage, read> things: array<Thing>;
@group(2) @binding(1) var signs: texture_2d<f32>;
struct ThingOut { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) n: vec3f, @location(2) color: vec4f, @location(3) uv: vec2f, @location(4) @interpolate(flat) id: u32 }
@vertex fn thing_vertex(@builtin(instance_index) id: u32, @location(0) pos: vec4f, @location(1) nrm: vec4f, @location(2) color: vec4f, @location(3) uv: vec2f) -> ThingOut {
  let t = things[id]; var p = pos.xyz * t.b.x; var n = nrm.xyz; let kind = u32(t.b.w + .5); 
  if (kind == 1u) { let k = uv.x; let w = sin(F.time * 7.5 - k * 5 + f32(id)) * .16 * k + sin(F.time * 12.1 - k * 9) * .05 * k; p.y += w; p.z -= k * k * .16; n = normalize(n + vec3f(-cos(F.time * 7.5 - k * 5 + f32(id)) * .7 * k, 0, 0)); }   // علم
  if (kind == 2u) { let k = max(p.z, 0); p.x += sin(F.time * 1.9 + t.a.x) * .035 * k + sin(F.time * 5.3 + p.y * 4) * .012 * k; }                                                    // شجيرة
  let cp = cos(t.b.y); let sp = sin(t.b.y); p = vec3f(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp); n = vec3f(n.x, n.y * cp - n.z * sp, n.y * sp + n.z * cp); let c = cos(t.a.w); let s = sin(t.a.w); let w = vec3f(p.x * c + p.y * s, -p.x * s + p.y * c, p.z); var o: ThingOut; o.rel = t.a.xyz + w - V.cam; o.pos = V.viewProj * vec4f(o.rel, 1); o.n = vec3f(n.x * c + n.y * s, -n.x * s + n.y * c, n.z); o.color = color; if (color.a > .4 && color.a < .6) { o.color = vec4f(t.c.rgb * color.r * 2, .5); } o.uv = uv; o.id = id; return o;
}
@fragment fn thing_fragment(i: ThingOut, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let print = textureSample(signs, linearClamp, i.uv - 2).rgb; let t = things[i.id]; let v = normalize(-i.rel); var n = normalize(i.n); if (dot(n, v) < 0) { n = -n; } var base = i.color.rgb; let a = i.color.a; var gloss = 0.0; var glow = vec3f(0); let kind = u32(t.b.w + .5);
  if (a > .4 && a < .6) { gloss = .9; } else if (a < .1) { gloss = 1.0; base = vec3f(.012, .014, .016); } else if (a > .1 && a < .3) { glow = base * (1.2 + 6 * t.b.z); gloss = .5; }        // دهان، زجاج، أنوار
  if (i.uv.x > 1.5) { base = print; gloss = .15; }
  let sun = F.sunColor * F.sun * sun_baked(i.rel + V.cam); let NoL = max(dot(n, F.sunDir), 0); let leaf = select(0.0, .35, kind == 1u || kind == 2u); let amb = ambient_eval(ambient_fetch(vec2f(0), 1), n) * mix(.55, 1.0, sat((n.z + 1) * .5 + .2)); var c = base * (amb + sun * (NoL * (1 - leaf) + leaf * .8 * sat(.5 + .5 * dot(-n, F.sunDir))) * .31831) + glow;
  if (gloss > 0) { let r = reflect(-v, n); let f = fresnel1(.04, max(dot(n, v), .02)) * gloss; var m = sky_color(vec3f(r.xy, abs(r.z))); if (r.z < 0) { m = MAP_SAND * .55; } c = mix(c, m, f) + sun * NoL * ggx(sat(dot(n, normalize(F.sunDir + v))), NoL, max(dot(n, v), .05), .22) * .04 * gloss; } return vec4f(c, 1);
}
/** ظل بسيط تحت الأشياء، ممدود بعكس الشمس */
struct ShadeOut { @builtin(position) pos: vec4f, @location(0) at: vec2f, @location(1) @interpolate(flat) k: f32 }
@vertex fn shade_vertex(@builtin(vertex_index) vi: u32, @builtin(instance_index) id: u32) -> ShadeOut {
  let t = things[id]; let q = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2 - 1; let kind = u32(t.b.w + .5); var o: ShadeOut; let sun = -normalize(F.sunDir.xy) / max(F.sunDir.z / length(F.sunDir.xy), .3); var half = vec2f(1.05, 2.6); var high = 1.0; if (kind == 2u) { half = vec2f(.55) * t.b.x; high = .5 * t.b.x; } if (kind == 4u) { half = vec2f(1.4, 8.2); high = 2.2; } if (kind == 5u) { half = vec2f(4.2, 3.4); high = 1.9; } if (kind == 1u || kind == 3u) { half = vec2f(0); }
  let c = cos(t.a.w); let s = sin(t.a.w); let l = q * half * 1.35; var p = t.a.xy + vec2f(l.x * c + l.y * s, -l.x * s + l.y * c) + sun * high * .5 * (.5 + .5 * dot(normalize(q + 1e-4), normalize(sun))) * 1.6; let z = ground_height(p) + .035; let rel = vec3f(p, z) - V.cam; o.pos = V.viewProj * vec4f(rel * (1 - .0012), 1); o.at = q; o.k = select(.62, .4, kind == 2u) * smoothstep(500, 200, length(rel)); return o;
}
@fragment fn shade_fragment(i: ShadeOut) -> @location(0) vec4f { let e = 1 - abs(i.at); let a = smoothstep(0, .5, e.x) * smoothstep(0, .3, e.y) * i.k; return vec4f(0, 0, 0, a); }
