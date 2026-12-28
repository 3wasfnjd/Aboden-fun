// سماء الصحراء وضوؤها: حساب مباشر بدون ملفات. يحل محل دوال ambient.wgsl و ends.wgsl و sun.wgsl (swap في shared.ts).
// ---- fn world_fold
fn world_fold(p: vec3f) -> vec3f { return p; }
// ---- fn stage_fold
fn stage_fold(s: f32) -> f32 { return s; }
// ---- fn evening
fn evening() -> f32 { return 0.0; }
// ---- fn closed_gain
fn closed_gain() -> f32 { return 1.0; }
// ---- fn haze
fn haze() -> f32 { return 0.0; }
// ---- fn ambient_fetch
/** الجو: ٠ صحراء، ١ الطريق الزراعي بعد المطر (F.wet) */
fn air_mood() -> f32 { return select(0.0, F.wet, MAP_WORLD); }
fn air_top() -> vec3f { return mix(F.airTop.rgb, vec3f(.150, .185, .240) * F.air.x, air_mood()); }
fn air_low() -> vec3f { return mix(F.airLow.rgb, vec3f(.60, .51, .395) * F.air.x, air_mood()); }
fn desert_up() -> vec3f { return air_top() * .44 + air_low() * mix(.27, .20, air_mood()); }
fn desert_bounce() -> vec3f { return mix(MAP_SAND * vec3f(.62, .55, .46), vec3f(.070, .068, .040), air_mood()) * F.air.x; }
fn ambient_fetch(sd: vec2f, height: f32) -> AmbientCube {
  let side = air_low() * .24 + air_top() * .15 + desert_bounce() * .46; let d = F.sunDir; let glow = sun_tint() * .16; var c: AmbientCube; c.xp = side + glow * max(d.x, 0); c.xn = side + glow * max(-d.x, 0); c.yp = side + glow * max(d.y, 0); c.yn = side + glow * max(-d.y, 0); c.zp = desert_up() + glow * d.z; c.zn = desert_bounce(); return c;
}
// ---- fn soft_fetch
fn soft_fetch(sd: vec2f, height: f32) -> Soft { let e = (desert_up() + desert_bounce()) * .5; return Soft(e, vec4f(0, 0, .3, 0), vec2f(0)); }
// ---- fn sky_color
fn sky_noise(p: vec2f) -> f32 { let i = vec2i(floor(p)); let f = fract(p); let u = f * f * (3 - 2 * f); let h = array<f32, 4>(hash1((u32(i.x) * 1597334677u) ^ (u32(i.y) * 3812015801u)), hash1((u32(i.x + 1) * 1597334677u) ^ (u32(i.y) * 3812015801u)), hash1((u32(i.x) * 1597334677u) ^ (u32(i.y + 1) * 3812015801u)), hash1((u32(i.x + 1) * 1597334677u) ^ (u32(i.y + 1) * 3812015801u))); return mix(mix(h[0], h[1], u.x), mix(h[2], h[3], u.x), u.y); }
fn sky_color(dir: vec3f) -> vec3f {
  let z = max(dir.z, 0.0); let c = max(dot(dir, F.sunDir), 0.0); let c2 = c * c; let c8 = c2 * c2 * c2 * c2; let tint = sun_tint();
  var k = mix(air_top(), air_low(), exp(-z * 6.4)); k = mix(k, air_low() * vec3f(1.05, 1.0, .93), exp(-z * 22) * .55); k += tint * (c8 * .16 + pow(c, 60) * .55 + pow(c, 700) * 3.0) + tint * (c2 * .12 * exp(-z * 7));
  let m = max(air_mood(), F.airTop.w);
  if (F.airLow.w > .3 && z > .02) { let g = dir * 190; let j = vec3i(floor(g)); let h = hash1((u32(j.x) * 1597334677u) ^ (u32(j.y) * 3812015801u) ^ (u32(j.z) * 2798796415u)); let q = fract(g) - .5; k += vec3f(.8, .9, 1.0) * step(.9965, h) * exp(-dot(q, q) * 22) * fract(h * 7919) * .30 * smoothstep(.3, .95, F.airLow.w) * (1 - m) * (1 - F.air.w) * smoothstep(.02, .25, z); }
  if (F.airLow.w > .65) {
    let lunar = normalize(vec3f(-.41, .82, .33));
    let dist = length(dir - lunar);
    let disc = 1 - smoothstep(.018, .022, dist);
    let phase = .22 + .78 * smoothstep(-.008, .006, dir.x - lunar.x);
    k += vec3f(.68,.79,1) * (disc * phase * 2.8 + .17 * exp(-dist * 20))
      * smoothstep(.65, 1, F.airLow.w) * (1 - m) * (1 - F.air.w);
  }
  if (F.air.w > .12 && z < .62) {
    let edge = sky_noise(dir.xy * 8 + F.time * .052);
    let height = F.air.w * (.34 + .23 * edge);
    let veil = smoothstep(.12, .67, F.air.w) * (1 - smoothstep(height - .08, height + .03, z));
    k = mix(k, vec3f(.77,.43,.19) * F.air.x * (.82 + edge * .35), veil);
  }
  if (z > .03 && F.air.w < .98) { let q = dir.xy / (z + .18) * vec2f(1.1, 2.6) + F.time * mix(.0015, .012, F.airTop.w); let n = sky_noise(q) * .5 + sky_noise(q * 2.3 + 5) * .28 + sky_noise(q * vec2f(5.1, 7.9) + 9) * .22; let w = smoothstep(mix(.52, .22, m), mix(.86, .62, m), n) * smoothstep(.03, .22, z) * mix(.50, .85, m); k = mix(k, (mix(vec3f(.86, .85, .84), mix(vec3f(.30, .315, .34), air_low() / max(F.air.x, .01) * .62, F.airTop.w), m) * F.air.x + tint * (c8 * .7)) , w * (1 - F.air.w)); }
  return k * F.sky;
}
// ---- fn low_sun
fn low_sun(dir: vec3f) -> vec3f { let a = acos(clamp(dot(dir, F.sunDir), -1.0, 1.0)) * 57.29578; return sun_tint() * ((1 - smoothstep(.45, .62, a)) * 34 + 1.6 * exp(-a / 1.6)); }
// ---- fn openness
fn openness(xy: vec2f) -> f32 { return 1.0; }
// ---- fn fog_between
fn fog_between(eye: vec3f, p: vec3f) -> Fog {
  let v = p - eye; let l = length(v); let dir = v / max(l, 1e-4); let low = exp(-max((eye.z + p.z) * .5, 0) * .012); var f: Fog; f.amount = 1 - exp(-pow(l * MAP_HAZE * (1 + 9 * air_mood()) * (.55 + .75 * low), 1.25) * F.fog); f.sky = mix(air_low() * mix(1.0, .62, air_mood()), F.airLow.rgb * .8 + MAP_SAND * .22 * F.air.x, .5 * (1 - air_mood())) * F.sky; let c = max(dot(dir, F.sunDir), 0.0); f.sun = sun_tint() * (c * c * mix(.16, .22, air_mood()) + pow(c, 12) * mix(.30, .75, air_mood())); return f;
}
// ---- fn ground_light
fn ground_light(sd: vec2f, lod: f32) -> vec3f { return desert_up(); }
// ---- fn sun_baked
/** ظل الطعوس محسوب عند الفتح في خريطة الأرض؛ فوق الأرض يخف */
fn sun_baked(p: vec3f) -> f32 { let t = textureSampleLevel(sunGround, linearRepeat, p.xy / 1024.0, 1.0).b; if (MAP_WORLD) { return mix(1.0, t, F.carSD.y) * mix(1.0, F.carSD.x, smoothstep(7, 3, distance(p, F.carPos))); } return t; }
// ---- fn sun_visible_ground
fn sun_visible_ground(rel: vec3f, n: vec3f, pix: vec2f) -> f32 { return sun_baked(rel + V.cam) * sun_car(rel + V.cam + n * .01, pix); }
// ---- fn sun_tint
fn sun_tint() -> vec3f { return F.sunColor / max(max(F.sunColor.r, max(F.sunColor.g, F.sunColor.b)), 1e-5) * F.air.y; }
