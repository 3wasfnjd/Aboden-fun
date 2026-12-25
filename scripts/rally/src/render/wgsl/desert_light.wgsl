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
const DESERT_UP = MAP_ZENITH * .44 + MAP_HORIZON * .27;
const DESERT_BOUNCE = MAP_SAND * vec3f(.62, .55, .46);
fn ambient_fetch(sd: vec2f, height: f32) -> AmbientCube {
  let side = MAP_HORIZON * .24 + MAP_ZENITH * .15 + DESERT_BOUNCE * .46; let d = F.sunDir; let glow = sun_tint() * .16; var c: AmbientCube; c.xp = side + glow * max(d.x, 0); c.xn = side + glow * max(-d.x, 0); c.yp = side + glow * max(d.y, 0); c.yn = side + glow * max(-d.y, 0); c.zp = DESERT_UP + glow * d.z; c.zn = DESERT_BOUNCE; return c;
}
// ---- fn soft_fetch
fn soft_fetch(sd: vec2f, height: f32) -> Soft { let e = (DESERT_UP + DESERT_BOUNCE) * .5; return Soft(e, vec4f(0, 0, .3, 0), vec2f(0)); }
// ---- fn sky_color
fn sky_noise(p: vec2f) -> f32 { let i = vec2i(floor(p)); let f = fract(p); let u = f * f * (3 - 2 * f); let h = array<f32, 4>(hash1((u32(i.x) * 1597334677u) ^ (u32(i.y) * 3812015801u)), hash1((u32(i.x + 1) * 1597334677u) ^ (u32(i.y) * 3812015801u)), hash1((u32(i.x) * 1597334677u) ^ (u32(i.y + 1) * 3812015801u)), hash1((u32(i.x + 1) * 1597334677u) ^ (u32(i.y + 1) * 3812015801u))); return mix(mix(h[0], h[1], u.x), mix(h[2], h[3], u.x), u.y); }
fn sky_color(dir: vec3f) -> vec3f {
  let z = max(dir.z, 0.0); let c = max(dot(dir, F.sunDir), 0.0); let c2 = c * c; let c8 = c2 * c2 * c2 * c2; let tint = sun_tint();
  var k = mix(MAP_ZENITH, MAP_HORIZON, exp(-z * 6.4)); k = mix(k, MAP_HORIZON * vec3f(1.05, 1.0, .93), exp(-z * 22) * .55); k += tint * (c8 * .16 + pow(c, 60) * .55 + pow(c, 700) * 3.0) + tint * (c2 * .12 * exp(-z * 7));
  if (z > .03) { let q = dir.xy / (z + .18) * vec2f(1.1, 2.6) + F.time * .0015; let n = sky_noise(q) * .5 + sky_noise(q * 2.3 + 5) * .28 + sky_noise(q * vec2f(5.1, 7.9) + 9) * .22; let w = smoothstep(.52, .86, n) * smoothstep(.03, .22, z) * .50; k = mix(k, vec3f(.86, .85, .84) + tint * (c8 * .7), w); }
  return k * F.sky;
}
// ---- fn low_sun
fn low_sun(dir: vec3f) -> vec3f { let a = acos(clamp(dot(dir, F.sunDir), -1.0, 1.0)) * 57.29578; return sun_tint() * ((1 - smoothstep(.45, .62, a)) * 34 + 1.6 * exp(-a / 1.6)); }
// ---- fn openness
fn openness(xy: vec2f) -> f32 { return 1.0; }
// ---- fn fog_between
fn fog_between(eye: vec3f, p: vec3f) -> Fog {
  let v = p - eye; let l = length(v); let dir = v / max(l, 1e-4); let low = exp(-max((eye.z + p.z) * .5, 0) * .012); var f: Fog; f.amount = 1 - exp(-pow(l * MAP_HAZE * (.55 + .75 * low), 1.25) * F.fog); f.sky = mix(MAP_HORIZON, MAP_HORIZON * .8 + MAP_SAND * .22, .5) * F.sky; let c = max(dot(dir, F.sunDir), 0.0); f.sun = sun_tint() * (c * c * .16 + pow(c, 12) * .30); return f;
}
// ---- fn ground_light
fn ground_light(sd: vec2f, lod: f32) -> vec3f { return DESERT_UP; }
// ---- fn sun_baked
/** ظل الطعوس محسوب عند الفتح في خريطة الأرض؛ فوق الأرض يخف */
fn sun_baked(p: vec3f) -> f32 { return textureSampleLevel(sunGround, linearRepeat, p.xy / 1024.0, 1.0).b; }
// ---- fn sun_visible_ground
fn sun_visible_ground(rel: vec3f, n: vec3f, pix: vec2f) -> f32 { return sun_baked(rel + V.cam) * sun_car(rel + V.cam + n * .01, pix); }
