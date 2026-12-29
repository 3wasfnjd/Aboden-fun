/** برامج الرسم الكوميك: لونين لكل سطح، نقط طباعة بين الظل والشمس، والحبر ينرسم في آخر مرحلة من فرق العمق والاتجاه */
import { MAP } from '../map';
import { CITY, CROSS, BOWL, BOWL_L, DEEP, END, HALF, MID, OLAYA, OLAYA_W, PLAZA, QUIET, RING, SERVICE, SERVICE_W, SHIFT, SPLIT, STATION, TAAS, WEST, WIDE } from '../world/city';
import { PERIOD, YARD_L, YARD_R, YARD_X, YARD_Y } from '../world/world';
const n = (x: number) => x.toFixed(4); void MAP;
export const HEAD = `layout(std140) uniform Frame { mat4 vp; vec4 cam; vec4 sun; vec4 lit; vec4 dim; vec4 fogc; vec4 car; vec4 carX; vec4 carY; vec4 pal; } F;
#define TIME F.cam.w
#define GOLD F.sun.w
#define NIGHT F.lit.w
#define WET F.dim.w
float sat(float x) { return clamp(x, 0., 1.); } vec3 sat(vec3 x) { return clamp(x, 0., 1.); }
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 show(vec3 c) { c = pow(max(c, vec3(0)), vec3(.4545)); float l = dot(c, vec3(.3, .59, .11)); return sat(mix(vec3(l), c, 1.28) * 1.04); }
`;
/** يُضاف لكل برنامج رسم: الإضاءة والمخرجات */
export const OUT = `layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
float lamp(vec3 rel) { vec3 r = rel + F.cam.xyz - F.car.xyz; if (F.car.w < .01 || dot(r, r) > 3600.) return 0.; float y = dot(r, F.carY.xyz), x = abs(dot(r, F.carX.xyz)); return F.car.w * step(1.9, y) * step(x, .75 + y * .30) * step(y, 46. - x * x * .06) * (y < 24. - x * x * .05 ? 1. : .5); }
float sunlit(vec3 nn, float sh) { float t = smoothstep(-.10, .46, dot(nn, F.sun.xyz)) * sh; vec2 q = gl_FragCoord.xy / F.carX.w; q = vec2(q.x + q.y, q.x - q.y) * .13; float d = length(fract(q) - .5); return smoothstep(-.05, .05, t - .12 - (.70 - d) * .62); }
vec3 toon(vec3 base, vec3 nn, float sh, vec3 rel) { float k = sunlit(nn, sh); vec3 c = base * mix(F.dim.rgb, F.lit.rgb, k); float l = lamp(rel); return mix(c, base * vec3(1.05, .98, .78), l * .85); }
void put(vec3 c, vec3 nn, float id, float ink, float far) { float f = 1. - exp(-far * F.fogc.w); o0 = vec4(mix(c, F.fogc.rgb, f), ink * (1. - f)); o1 = vec4(nn * .5 + .5, id); }
`;
export const ROADS = `const float PERIOD = ${n(PERIOD)}, WEST = ${n(WEST)}, WIDE = ${n(WIDE)}, OLAYA = ${n(OLAYA)}, OLAYA_W = ${n(OLAYA_W)}, SERVICE = ${n(SERVICE)}, SERVICE_W = ${n(SERVICE_W)}, HALF = ${n(HALF)}, DEEP = ${n(DEEP)}, YARD_R = ${n(YARD_R)}, YARD_L = ${n(YARD_L)}, RING = ${n(RING)}, BOWL = ${n(BOWL)}, BOWL_L = ${n(BOWL_L)}, CITY = ${n(CITY)}, SHIFT = ${n(SHIFT)}, SPLIT = ${n(SPLIT)}, END = ${n(END)}, PLAZA = ${n(PLAZA)}, QUIET_A = ${n(QUIET[0])}, QUIET_B = ${n(QUIET[1])}, MID = ${n(MID)};
const vec2 YARD = vec2(${n(YARD_X)}, ${n(YARD_Y)}), STATION = vec2(${n(STATION.x)}, ${n(STATION.y)}); const vec3 TAAS = vec3(${n(TAAS.x)}, ${n(TAAS.y)}, ${n(TAAS.h)}); const int CN = ${CROSS.length};
const vec3 CROSS[${CROSS.length}] = vec3[](${CROSS.map(c => `vec3(${n(c.y)}, ${n(c.w)}, ${c.over ? 1 : 0}.)`).join(', ')});
float sq(float x) { return x * x; } float loopY(float y) { return y - floor(y / PERIOD) * PERIOD; }
vec3 spot(vec2 p) { float y = loopY(p.y), k = floor((p.x - WEST) / WIDE), x = p.x - k * WIDE; if (abs(k) > 1.5) return vec3(x, 0, 0); if (y > PERIOD - 20.) return vec3(x, .5, 1); if (y >= CITY) return vec3(x, 0, 0); if (abs(k) < .5 || y < SPLIT + 205.5) return vec3(x, y, 1); return vec3(x, y - SHIFT, y - SHIFT < SPLIT ? 1. : 0.); }
vec2 cityUv(vec3 s) { return vec2((s.x - WEST) / WIDE, s.y / CITY); }
float bell(float q) { return q >= 1. ? 0. : sq(1. - q * q); }
float sands(vec2 p) { if (p.x < 2300.) return 0.; float y = loopY(p.y), a = max(abs(y - RING) - 21., 0.), d1 = min(length(vec2(max(p.x - END, 0.), a)), max(length(vec2(p.x - END, y - RING)) - PLAZA, 0.)), d2 = length(vec2(max(abs(p.x - STATION.x) - 66., 0.), max(abs(y - 9410.) - 40., 0.))); return .85 * smoothstep(2300., 2650., p.x) * smoothstep(16., 170., min(d1, d2)) * (1. - .9 * bell(length(vec2(p.x, y) - TAAS.xy) / 270.)); }
float taas(vec2 p) { vec2 d = vec2(p.x, loopY(p.y)) - TAAS.xy; return TAAS.z * bell(length(vec2(d.x / (d.x < 0. ? 165. : 120.), d.y / 200.))); }
float eastRoad(vec2 p) { if (p.x < 540.) return -99.; float y = loopY(p.y), b = RING - 21. - y, e = abs(p.x - STATION.x), r = p.x < END ? 21. - abs(y - RING) : -99.; r = max(r, PLAZA - length(vec2(p.x - END, y - RING))); if (b > -8. && e < 156.) r = max(r, max(min(62. - e, 62. - b), min(155. - e, 15. * min(1., (155. - e) / 90.) - b))); return r; }
float depthAt(float y0) { float y = loopY(y0), k = 0.; for (int i = 0; i < CN; i++) if (CROSS[i].z > .5) { float d = abs(y - CROSS[i].x); d = min(d, PERIOD - d); k = max(k, 1. - smoothstep(95., 330., d)); } return -DEEP * k; }
float rim(float y0) { float d = abs(loopY(y0) - RING); return d > BOWL_L ? 0. : depthAt(y0) * smoothstep(45., 115., d); }
bool inBowl(vec2 p) { float e = abs(p.x - MID) - HALF; return e > 0. && e < BOWL && abs(loopY(p.y) - RING) < BOWL_L; }
bool deckAt(vec2 p) { float y = loopY(p.y); for (int i = 0; i < CN; i++) if (CROSS[i].z > .5) { float d = abs(y - CROSS[i].x); if (min(d, PERIOD - d) < CROSS[i].y + 2.6) return true; } return false; }
bool inBand(float x) { return abs(x - MID) < HALF; }
`;
const DUNE = `uniform sampler2D heights;
float dune(vec2 p) { vec2 i = floor(p + .5), a = p - i; ivec2 k = ivec2(i); vec3 x = vec3(.5 * (.5 - a.x) * (.5 - a.x), .75 - a.x * a.x, .5 * (.5 + a.x) * (.5 + a.x)), y = vec3(.5 * (.5 - a.y) * (.5 - a.y), .75 - a.y * a.y, .5 * (.5 + a.y) * (.5 + a.y)); float h = 0.; for (int j = 0; j < 3; j++) h += y[j] * (x.x * texelFetch(heights, (k + ivec2(-1, j - 1)) & 1023, 0).r + x.y * texelFetch(heights, (k + ivec2(0, j - 1)) & 1023, 0).r + x.z * texelFetch(heights, (k + ivec2(1, j - 1)) & 1023, 0).r); return h; }
float wild(vec2 p) { if (p.x < 2300.) return 0.; float a = sands(p), h = taas(p); return a > .001 ? h + a * dune(p) : h; }
`;
export const GROUND_VS = ROADS + DUNE + `
#ifdef PATCH
layout(location = 0) in vec2 g; layout(location = 1) in vec4 at;
#else
layout(location = 0) in vec4 at; uniform float turn;
#endif
out vec3 rel; out vec2 P; out vec3 N;
void main() {
#ifdef PATCH
  float cell = at.z / 16.; vec2 p = at.xy + g * cell; float far = distance(p, F.cam.xy), m = smoothstep(.66, .96, far / at.w); p -= fract(g * .5) * 2. * cell * m; float z = wild(p); N = vec3(0, 0, 1); if (p.x > 2290.) { float e = max(.6, cell * .5); N = normalize(vec3(z - wild(p + vec2(e, 0)), z - wild(p + vec2(0, e)), e)); }
#else
  vec2 p = vec2(at.x, at.y + turn); float z = at.z;
#ifdef BOWLS
  float e = abs(at.x - MID) - HALF, r0 = rim(at.y), gx = -r0 * (smoothstep(0., BOWL, e + 1.) - smoothstep(0., BOWL, e - 1.)) * .5 * sign(at.x - MID), gy = (rim(at.y + 1.) - rim(at.y - 1.)) * .5 * (1. - smoothstep(0., BOWL, e)); N = normalize(vec3(-gx, -gy, 1));
#else
  N = normalize(vec3(0, -at.w, 1));
#endif
#endif
  P = p; rel = vec3(p, z) - F.cam.xyz; gl_Position = F.vp * vec4(rel, 1); }`;
const SAND = `uniform sampler2D heights;
/** ميل الرمل عند كل نقطة شاشة، فما يعتمد على تقسيم الأرض */
vec3 sandN(vec2 p, float px) { float e = clamp(px * 1.5, 1.6, 14.), a = sands(p); vec2 u = (p + .5) / 1024., o = vec2(e, 0) / 1024.; vec2 g = a * vec2(textureLod(heights, u + o, 0.).r - textureLod(heights, u - o, 0.).r, textureLod(heights, u + o.yx, 0.).r - textureLod(heights, u - o.yx, 0.).r); g += vec2(taas(p + vec2(e, 0)) - taas(p - vec2(e, 0)), taas(p + vec2(0, e)) - taas(p - vec2(0, e))); return normalize(vec3(-g / (2. * e), 1)); }
/** رمل: تدرج ناعم من الذهبي للبني المحمر، بلا نقط ولا حدود قاسية */
vec3 dunes(vec3 b, vec3 nn, float sh, vec3 rel) { float flat_ = max(F.sun.z, .22), q = dot(nn, normalize(vec3(F.sun.xy, max(F.sun.z, .42)))) / max(F.sun.z, .42); float t = smoothstep(.46, 1.30, q); t = mix(t, floor(t * 6. + .5) / 6., .30); vec3 deep = b * mix(F.dim.rgb, F.lit.rgb, .34) * vec3(1.02, .86, .78), mid_ = b * F.lit.rgb * vec3(.97, .93, .90), top = b * F.lit.rgb * vec3(1.05, 1.10, 1.14); vec3 c = t < .62 ? mix(deep, mid_, smoothstep(0., .62, t)) : mix(mid_, top, (t - .62) / .38); c = mix(b * F.dim.rgb, c, mix(.0, 1., sh)); void_(flat_); return mix(c, b * vec3(1.05, .98, .78), lamp(rel) * .85); }
`;
export const GROUND_FS = OUT + ROADS + `
#ifdef PATCH
` + SAND.replace(' void_(flat_);', '').replace('float flat_ = max(F.sun.z, .22), q', 'float q') + `
#endif
in vec3 rel; in vec2 P; in vec3 N; uniform sampler2D classTex, shadeTex;
const vec3 TAR = vec3(.315, .326, .443), WHITE = vec3(.98, .97, .94), GOLDEN = vec3(1., .76, .16), WALK = vec3(.90, .82, .68), PLOT = vec3(.95, .83, .60), GRASS = vec3(.47, .72, .30), KERB = vec3(.97, .95, .90);
vec3 sandAt(float x) { return mix(vec3(1., .78, .45), vec3(.98, .49, .235), smoothstep(1200., 2500., x)); }
// Faded patches and long flecks are anchored in road space.
vec3 pavement(vec3 tar, vec2 p, float dist) {
  float near = 1. - smoothstep(12., 77., dist);
  vec2 stone = vec2(p.x + .1 * p.y, p.y - .08 * p.x) * vec2(18., 4.);
  float speck = hash(floor(stone));
  float grit = (step(.94, speck) - step(speck, .08)) * near;
  float wash = noise(p * vec2(.55, .12));
  float mask = smoothstep(.47, .58, wash);
  vec3 road = tar * (1. + near * (.10 * mask - .045) + grit * .047);
  float pool = smoothstep(.55, .585, wash + speck * .045 * near) * WET;
  vec3 mirror = mix(F.fogc.rgb, vec3(.38, .64, .94), NIGHT * .47);
  return mix(road * (1. - WET * .23), mirror, pool * (.2 + .4 * (1. - near)));
}
float stripe(float x, float w, float px) { return sat((w * .5 - abs(x)) / px + .5) * min(1., w / px); }
float dashes(float s, float pl) { float q = fract(s / 9.) * 9.; return mix(smoothstep(0., .1 + pl, q) * smoothstep(3. + pl, 2.9, q), .33, smoothstep(1.5, 5., pl)); }
vec2 crossIn(float y) { float b = -1e3, w = 0.; for (int i = 0; i < CN; i++) { float d = y - CROSS[i].x; d -= round(d / PERIOD) * PERIOD; float e = CROSS[i].y - abs(d); if (e > b) { b = e; w = d; } } return vec2(b, w); }
float shadeAt(vec2 p) { vec3 q = spot(p); if (q.z < .5) return 1.; vec2 s = textureLod(shadeTex, cityUv(q), 0.).rg; return smoothstep(.40, .62, mix(s.r, s.g, step(.5, GOLD))); }
/** بقع أعمدة النور بالليل: دوائر واضحة */
float pool(float y, float d) { float a = (fract(y / 48. + .5) - .5) * 48., r = length(vec2(a, max(abs(d) - 3., 0.) * 1.1)); return (r < 9. ? 1. : r < 15. ? .5 : 0.); }
#ifdef HIGHWAY
void main() {
  float d = P.x, mir = 2. * MID - d, side = d < MID ? mir : d, px = max(fwidth(d), 1e-4), pl = max(fwidth(P.y), 1e-4), z = rel.z + F.cam.z, wall = HALF - abs(d - MID); vec3 c = pavement(TAR, P, length(rel));
  c = mix(c, c * .93, stripe(abs(fract(side / 3.65) - .5) * 3.65 - .85, .5, px) * step(abs(side), 7.3)); c = mix(c, WHITE, sat((stripe(side + 3.65, .17, px) + stripe(side, .17, px) + stripe(side - 3.65, .17, px)) * dashes(P.y, pl) + stripe(side - 7.46, .19, px))); c = mix(c, GOLDEN, stripe(side + 7.46, .19, px)); c = mix(c, vec3(.80, .77, .70), smoothstep(-px, px, -8.5 - side));
  float up = rim(P.y) - z; vec2 v = F.sun.xy / max(F.sun.z, .1), top = P + v * up, md = P + v * max(up - .7, 0.); bool over = up > 1. && deckAt(P); float open = step(0., HALF - abs(top.x - MID)), sh = (up > .4 ? open : 1.) * (up > 1. && deckAt(md) ? 0. : 1.) * shadeAt(top);
  vec3 t = toon(c, N, sh * (over ? 0. : 1.), rel); float l = NIGHT * max(over ? .8 : 0., pool(P.y, d - MID)); t = mix(t, c * vec3(1.05, .84, .52), l * .75); float far = length(rel); put(t, N, .1, 1., far); }
#else
void main() {
#ifdef PATCH
  if ((inBand(P.x) && !deckAt(P)) || inBowl(P)) discard;
#endif
  vec3 s0 = spot(P); vec2 dx = dFdx(P), dy = dFdy(P); float x = s0.z > .5 ? s0.x : 1e4, y = loopY(P.y), far = length(rel); vec2 uvs = vec2(WIDE, CITY); vec3 c = s0.z > .5 ? (textureGrad(classTex, cityUv(s0), dx / uvs, dy / uvs).rgb * 255. - 127.5) / 127.5 * 8. : vec3(-8); float pc = max(fwidth(P.x), 1e-4), pl = max(fwidth(P.y), 1e-4), px = max(pc, pl);
  float od = x - OLAYA, sd = abs(x - MID) - SERVICE; vec2 ci = crossIn(y); if (s0.z < .5) ci = P.x > 0. && P.x < END - 40. ? vec2(21. - abs(y - RING), y - RING) : vec2(-1e3, 0); bool onring = abs(y - RING) < 24., quiet = y > QUIET_A && y < QUIET_B; float olaya = OLAYA_W - abs(od), serve = quiet ? -1e3 : SERVICE_W - abs(sd), main_ = max(olaya, max(serve, ci.x)), yard = YARD_R - length(vec2(x - YARD.x, max(abs(y - YARD.y) - YARD_L, 0.))), east = eastRoad(P), gore = quiet ? -1. : min(.95 - abs(abs(x - MID) - HALF - .78), -ci.x - 5.), cw = ci.x + abs(ci.y);
  float isle = max(olaya > 0. ? min(1.25 - abs(od), -ci.x - 9.) : -1., max(gore, cw > 20. && ci.x > 0. && P.x < END - 70. ? min(1.15 - abs(ci.y), min(abs(od) - OLAYA_W, abs(x - MID) - SERVICE - SERVICE_W) - 9.) : -1.)), road = max(max(max(c.x, main_), yard), east), on = smoothstep(-px * .5, px * .5, road) * (1. - smoothstep(-px * .5, px * .5, isle));
  float white = 0., gold = 0., clr = smoothstep(1.5, 2.5, -ci.x), clrO = smoothstep(.5, 1.5, abs(od) - OLAYA_W) * smoothstep(.2, 1., abs(sd) - SERVICE_W);
  if (olaya > 0.) { float a = abs(od); white += (stripe(a - 5.25, .16, pc) + stripe(a - 8.55, .16, pc) + stripe(a - 11.75, .16, pc)) * dashes(y, pl) * clr + stripe(a - 14.35, .16, pc) * clr; gold += stripe(a - 1.65, .16, pc) * clr; } else if (serve > 0.) white += stripe(sd, .15, pc) * dashes(y, pl) * clr + stripe(abs(sd) - 4.85, .15, pc) * clr;
  if (ci.x > 0. && (onring || abs(x - MID) > SERVICE + SERVICE_W || abs(x - MID) < HALF + 1.5)) { float a = abs(ci.y), w = ci.x + a, ln = max(round(a / 3.65), 1.); gold += stripe(a - .17, .14, pl) * clrO; white += stripe(a - ln * 3.65, .16, pl) * step(ln * 3.65, w - 1.6) * dashes(P.x, pc) * clrO + stripe(ci.x - .4, .16, pl) * clrO; }
  if (olaya > .5 && -ci.x > 2.2 && -ci.x < 6.4 && isle < 0.) white += mix(step(.5, fract(od / 1.1)), .5, smoothstep(.3, 1.1, pc)) * smoothstep(2.2, 2.5, -ci.x) * smoothstep(5.4, 5.1, -ci.x) + stripe(-ci.x - 6.1, .35, pl);
  if (ci.x > .5 && abs(od) - OLAYA_W > 1.2 && abs(od) - OLAYA_W < 5.4) { float q = abs(od) - OLAYA_W; white += mix(step(.5, fract(ci.y / 1.1)), .5, smoothstep(.3, 1.1, pl)) * smoothstep(1.2, 1.5, q) * smoothstep(4.4, 4.1, q); }
  if (quiet && main_ < 0. && c.x > 0. && abs(y - RING) < 600.) white += stripe(c.x - .55, .17, px); if (east > 0. && ci.x < 0.) white += stripe(east - .6, .17, px);
  float park = smoothstep(-px, px, min(c.z, 1.5)) * (1. - step(0., main_)); if (park > 0.) white += stripe(fract(P.x / 2.7) * 2.7 - 1.35, .12, pc) * step(.35, fract(P.y / 17.)) * park * step(.6, c.z);
  vec3 tar = on > .0 ? pavement(TAR, P, far) : TAR; if (yard > 0.) { float old = 0.; for (int k = 0; k < 7; k++) { float f = float(k); vec2 q = vec2(hash(vec2(f, 3)), hash(vec2(f, 7))) - .5, e = vec2(x, y) - (YARD + q * vec2(36, 78)); float r = 5.5 + 9. * hash(vec2(f, 11)), l = length(e), a = atan(e.y, e.x) + 6.3 * hash(vec2(f, 13)); old = max(old, max(stripe(l - r, .24, px), stripe(l - r - 1.5, .24, px)) * step(0., sin(a * .5 + f))); } tar = mix(tar, vec3(.20, .19, .25), old); tar = mix(tar, GOLDEN, stripe(yard - 1., .24, px)); }
  tar = mix(tar, WHITE, sat(white)); tar = mix(tar, GOLDEN, sat(gold));
  float e = max(-road, isle); vec3 land = mix(WALK, PLOT, smoothstep(3.6 - px, 3.6 + px, -road)); vec2 tl = floor(P / 1.6); land *= 1. - .05 * mod(tl.x + tl.y, 2.) * step(-road, 3.6) * smoothstep(1., .3, px); float line = max(.10, px * .9); land = mix(land, KERB * mix(1., .55, step(.5, fract((P.x + P.y) / 2.4)) * smoothstep(1.2, .5, px)), smoothstep(.40 + px, .40 - px, e)); float green = smoothstep(-px * .5, px * .5, max(c.y, gore > -.5 ? -1. : isle - .45) + (noise(P * .9) - .5) * .8); land = mix(land, GRASS * (1. - .10 * step(.58, noise(P * .35))), green * step(.42, e));
  float ink = stripe(e - .42, line, px) * smoothstep(120., 30., far) * (1. - on);
  if (s0.z < .5) { vec3 sd3 = sandAt(P.x); float rip = noise(P * vec2(.10, .32) + noise(P * .05) * 5.), wind = sin((P.x * .42 + P.y * .9 + noise(P * .16) * 5.) * 5.2); land = sd3 * (1. - .035 * smoothstep(.55, .68, rip)) * (1. - .05 * smoothstep(.45, .95, wind) * smoothstep(.16, .05, px)); ink = 0.; float creep = noise(P * .4) * 2.4; road = road - creep * step(road, 3.); on = smoothstep(-px, px, road); tar = mix(tar, sd3 * .92, smoothstep(2.2, .2, road) * .0); }
  vec3 b = mix(land, tar, on); b = mix(b, b * .30, ink * .8); float sh = shadeAt(P); vec3 nn = N; vec3 t;
#ifdef PATCH
  if (s0.z < .5 && P.x > 2290.) { nn = sandN(P, px); t = mix(dunes(b, nn, sh, rel), toon(b, vec3(0, 0, 1), sh, rel), on); } else
#endif
  t = toon(b, N, sh, rel);
  if (NIGHT > .3) { float l = max(pool(P.y, P.x - MID), max(s0.z > .5 ? pool(P.y, x - OLAYA) : 0., P.x < END && P.x > WEST - WIDE ? pool(P.x, y - RING) : 0.)); vec2 st = vec2(P.x, y) - STATION; if (abs(st.x) < 40. && abs(st.y) < 34.) l = 1.; vec2 q = vec2(x, y) - YARD; if (dot(q, q) < 3200.) l = 1.; t = mix(t, b * vec3(1.05, .84, .52), l * .75 * NIGHT); }
  put(t, nn, .1, 1., far); }
#endif`;

export const HOUSE_VS = `layout(location = 0) in vec3 at; layout(location = 1) in vec4 nn; layout(location = 2) in vec2 uv_; layout(location = 3) in vec4 k_; layout(location = 4) in float h; uniform vec2 tile; out vec3 rel; out vec3 N; out vec2 U; out float Z; flat out vec3 K;
void main() { rel = vec3(at.xy + tile, at.z) - F.cam.xyz; N = nn.xyz; U = uv_; Z = at.z; K = vec3(k_.xy, h); gl_Position = F.vp * vec4(rel, 1); }`;
export const HOUSE_FS = OUT + `in vec3 rel; in vec3 N; in vec2 U; in float Z; flat in vec3 K; uniform sampler2D shopTex; const float HALF = ${n(HALF)};
const vec3 WALLS[8] = vec3[](vec3(.97, .86, .66), vec3(.99, .93, .80), vec3(.90, .70, .50), vec3(.98, .95, .89), vec3(.80, .77, .74), vec3(.93, .76, .60), vec3(.86, .60, .46), vec3(.78, .84, .84)); const vec3 PANES[4] = vec3[](vec3(.34, .62, .80), vec3(.28, .66, .68), vec3(.42, .55, .82), vec3(.22, .40, .62));
float span(float x, float a, float b, float px) { return sat(min(x - a, b - x) / px + .5); }
/** زجاج: لون سادة ولمعات بيض مايلة، وبالليل شبابيك مضوية */
vec3 pane(vec3 c, float u, float z, float cell, float seed, float home, out float glow) { float g = step(.80, fract((u * .55 + z * .8) / 13. + seed * .13)) + step(.94, fract((u * .55 + z * .8) / 13. + .17 + seed * .13)); vec3 d = mix(c, vec3(.92, .98, 1.), min(g, 1.) * .62); float on = step(home, hash(vec2(cell, seed * 7.1 + 3.))) * NIGHT; glow = on; return mix(mix(d, c * .55, NIGHT * .5), mix(vec3(1., .82, .36), vec3(1., .94, .70), step(.5, hash(vec2(cell, 9.)))), on); }
void main() {
  float far = length(rel), u = U.x, L = U.y, z = Z, H = K.z, seed = K.x, pu = max(fwidth(u), 1e-3), pz = max(fwidth(z), 1e-3), glow = 0.; vec3 nn = normalize(N); if (dot(nn, rel) > 0.) nn = -nn; int kind = int(K.y + .5); float r1 = fract(seed * .618), r2 = fract(seed * .7549), r3 = fract(seed * .5698), up = step(.5, abs(nn.z)); vec3 wall = WALLS[int(r1 * 7.99)], glass = PANES[int(r2 * 3.99)], b = vec3(.85); float near = smoothstep(260., 60., far), id = .2;
  if (kind <= 3 || kind == 8) {
    if (kind == 8) b = vec3(.80, .78, .74); else if (up > .5) b = mix(wall, vec3(.80, .78, .75), .6); else {
      float fh = kind == 1 ? 3.9 : 3.45, low = kind > 0 ? 5. : .4, zz = z - low, fl = floor(zz / fh); int style = int(r3 * 3.99); bool sleek = kind == 3 || (kind == 1 && style < 2) || (kind == 2 && style == 0); float bw = sleek ? 3.1 : kind == 0 ? 3.1 : 3.6, nb = max(1., floor(L / bw)), cw = L / nb, bay = floor(u / cw), fu = u - bay * cw, fz = zz - fl * fh, fade = smoothstep(.12, .45, max(pu / cw, pz / fh)); float hf = sleek ? .5 : kind == 0 ? .26 : .33, z0 = sleek ? .55 : .95, z1 = sleek ? fh : 2.75, win = span(fu, cw * (.5 - hf), cw * (.5 + hf), pu) * span(fz, z0, z1, pz), ln = max(.09, max(pu, pz)), inn = span(fu, cw * (.5 - hf) + ln, cw * (.5 + hf) - ln, pu) * span(fz, z0 + ln, z1 - ln, pz), body = step(low, z) * step(z, H - 1.3); b = wall; if (!sleek) b *= 1. - .10 * (1. - span(fz, .14, fh, pz)) * body * (1. - fade);
      float avg = sleek ? .84 : hf * 2. * .52; vec3 g = pane(glass, u, z, bay + fl * 57., seed, sleek ? .62 : .66, glow); float cover = mix(win, avg, fade) * body; vec3 far_ = mix(glass, vec3(1., .82, .40), NIGHT * .30); float band = smoothstep(.47, .53, fract((u + z * 1.76) * .042 + seed));
      g *= mix(vec3(.52, .67, .88), vec3(1.26, 1.17, 1.1), smoothstep(.04, .8, z / max(1., H)));
      g += vec3(.07, .12, .14) * band * (1. - NIGHT);
      b = mix(b, mix(mix(vec3(.12, .12, .20), g, mix(1., inn, near)), far_, fade), cover); glow *= cover * (1. - fade);
      if (kind > 0 && z < 5.) { float sw = L / max(1., floor(L / 6.4)), su = mod(u, sw), pick = floor(hash(vec2(floor(u / sw), seed)) * 15.99); b = wall * .95; float shop = span(su, .3, sw - .3, pu) * span(z, .35, 3.05, pz); b = mix(b, mix(glass * .85, vec3(1., .88, .56), max(.25, NIGHT)), shop); b = mix(b, vec3(.12, .12, .2), shop * (1. - span(mod(su, 1.9), .06, 1.84, pu)) * near); vec2 q = vec2((su - .28) / (sw - .56), (4.55 - z) / 1.25); if (all(greaterThan(q, vec2(0))) && all(lessThan(q, vec2(1)))) { float lod = log2(max(max(pu / (sw - .56) * 512., pz / 1.25 * 88.), 1.)); b = textureLod(shopTex, (vec2(mod(pick, 2.), floor(pick / 2.)) + mix(vec2(.012), vec2(.988), q)) * vec2(.5, .125), lod).rgb; glow = .8 * NIGHT; } else glow = shop * NIGHT; }
      if (z > H - 1.3) b = mix(wall, vec3(1), .25); }
  } else if (kind == 5 || kind == 27 || kind == 29 || kind == 20 || kind == 23) {
    float fh = kind == 5 ? 3.9 : 4.1, a = kind == 5 && r3 > .5 ? .7853 : 0.; vec2 q = vec2(u, z); if (kind == 5) { q = r3 > .5 ? vec2(u + z, u - z) * .7071 / 4.6 : vec2(u / 2.6, z / fh); } else q = vec2(u / 3.1, z / fh); vec2 f = fract(q), px = max(fwidth(q), vec2(1e-3)); float fade = smoothstep(.12, .5, max(px.x, px.y)), ln = span(f.x, .05, .95, px.x) * span(f.y, .10, .95, px.y); vec3 c = kind == 5 ? PANES[int(r2 * 3.99)] : kind == 27 ? vec3(.36, .52, .66) : kind == 29 ? vec3(.30, .56, .66) : kind == 23 ? vec3(.36, .62, .70) : vec3(.42, .68, .86); if (up > .5 && kind != 27) b = vec3(.75); else { vec3 g = pane(c, u, z, floor(q.x) + floor(q.y) * 57., seed, .74, glow); b = mix(mix(kind == 5 ? vec3(.93, .93, .95) : vec3(.88, .90, .92), g, ln), mix(c, vec3(1., .85, .45), NIGHT * .22), fade); glow *= ln * (1. - fade); }
  } else if (kind == 10) { b = vec3(.93, .84, .68); float w = abs(fract(u / 5.2) - .5) * 5.2, tri = step(z, -1.05) * step(-3.0, z) ; b = mix(b, vec3(.84, .52, .30), span(z, -2.6, -2.2, pz) + step(w, (z + 2.2) * 1.4) * step(-2.2, z) * step(z, -1.0)); b *= 1. - .25 * (1. - span(fract(u / 5.2) * 5.2, .05, 5.15, pu)) * near; }
  else if (kind == 11) { b = vec3(.90, .87, .80); b *= 1. - .22 * (1. - span(fract(u / 6.) * 6., .04, 5.96, pu)) * near; }
  else if (kind == 12) b = vec3(.62, .60, .62);
  else if (kind == 13) { b = vec3(.315, .326, .443); b = mix(b, vec3(.98), span(abs(L), 3.7, 3.9, pu)); id = .1; }
  else if (kind == 21) { b = vec3(.96, .97, 1.); glow = NIGHT * .8; b = mix(b, .55 + .45 * cos(6.2832 * (TIME * .05 + z / 900. + vec3(0, .33, .67))), NIGHT); }
  else if (kind == 22) { b = mix(vec3(.95), vec3(.45, .70, .88), span(fract(z / 3.2), .16, .88, pz / 3.2)); glow = NIGHT * .7; }
  else if (kind == 24) b = vec3(.95, .96, .98);
  else if (kind == 25) { float ln = min(span(fract(u / 2.6), .05, .95, pu / 2.6), span(fract(z / 2.6), .05, .95, pz / 2.6)); b = mix(vec3(.62, .36, .06), mix(vec3(1., .72, .14), vec3(1., .92, .52), step(.72, hash(floor(vec2(u, z) / 2.6)))), ln); glow = NIGHT * .5; }
  else if (kind == 28) { float a = u / 3.4, q = (rel.x + F.cam.x + z * 1.3) / 3.4, cell = abs(fract(a + .5 * floor(q)) - .5) * 2. + abs(fract(q) - .5) * 1.4; b = mix(vec3(.98), mix(vec3(.30, .42, .56), vec3(1., .85, .5), NIGHT), 1. - smoothstep(.62, .70 + pu * .4, cell)); }
  if (kind <= 3) {
    float rise = sat(z / max(1., H));
    b *= mix(vec3(.79, .76, .88), vec3(1.07, 1.02, 1.), rise);
    if (z > 3.1 && z < 3.4) {
      b = mix(b, r2 > .55 ? vec3(.23, .94, 1.) : vec3(1., .39, .33), NIGHT);
      glow = max(glow, NIGHT);
    }
  }
  float sh = 1.; if (kind == 10) sh = smoothstep(-.4, 1., z + HALF * 2. * F.sun.z / max(abs(F.sun.x), .05)); vec3 t = toon(b, nn, sh, rel); t = mix(t, b, sat(glow)); put(t, nn, id, 1., far); }`;

const THING_IO = `layout(location = 0) in vec4 pos; layout(location = 1) in vec4 nrm; layout(location = 2) in vec4 col; layout(location = 3) in vec2 uv; layout(location = 4) in vec4 ta; layout(location = 5) in vec4 tb; layout(location = 6) in vec4 tc;
vec4 crushed(vec3 q, float code) { uint u = uint(code + .5); vec4 k = vec4(float(u & 15u), float(u >> 4 & 15u), float(u >> 8 & 15u), float(u >> 12 & 15u)) / 15.; vec3 p = q; float w = .72 + .28 * sin(q.x * 6.1 + q.z * 9.3) + .16 * sin(q.x * 13.7 - q.z * 5.1 + q.y * 4.), up = smoothstep(.25, .6, q.z), f = k.x * smoothstep(.7, 2.55, q.y), b = k.y * smoothstep(.9, 2.6, -q.y), l = k.z * smoothstep(.35, 1., -q.x) * smoothstep(2.4, .8, abs(q.y)) * up, g = k.w * smoothstep(.35, 1., q.x) * smoothstep(2.4, .8, abs(q.y)) * up; p.y += -f * .96 * w + b * .84 * w; p.x += (l - g) * .42 * w; p.z += up * f * smoothstep(1.35, .8, abs(q.y - 1.7) + .4) * .32 * (.5 + .5 * sin(q.x * 3. + 1.)) - f * .10 * smoothstep(.9, 1.4, q.z); return vec4(p, max(max(f, b), max(l, g))); }
`;
export const THING_VS = THING_IO + `out vec3 rel; out vec3 N; out vec4 C; out vec2 U; out vec3 At; out float bad; flat out vec4 B; flat out vec3 T;
void main() { vec3 p = pos.xyz * tb.x, nn = nrm.xyz; int kind = int(tb.w + .5); At = p; bad = 0.; if ((kind == 6 || kind == 8 || kind == 9) && tc.w > 1.5) { vec4 q = crushed(p, tc.w - 1.); p = q.xyz; bad = q.w; }
  if (kind == 1) { float k = uv.x; p.y += sin(TIME * 7.5 - k * 5.) * .16 * k; p.z -= k * k * .16; } if (kind == 7 || kind == 2) { float k = max(p.z - .5, 0.); p.x += sin(TIME * 1.3 + ta.x) * .012 * k; p.y += sin(TIME * 1.7 + ta.y + p.x) * .008 * k; }
  float cp = cos(tb.y), sp = sin(tb.y); p = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp); nn = vec3(nn.x, nn.y * cp - nn.z * sp, nn.y * sp + nn.z * cp); float c = cos(ta.w), s = sin(ta.w); vec3 w = vec3(p.x * c + p.y * s, -p.x * s + p.y * c, p.z);
#ifdef FLAT
  float z0 = ta.z + (p.y) * tan(tb.y); vec2 v = -F.sun.xy / max(F.sun.z, .32); float hgt = max(p.z - p.y * tan(tb.y), 0.); w = vec3(w.xy + v * hgt, z0 - ta.z + .03);
#endif
  rel = ta.xyz + w - F.cam.xyz; gl_Position = F.vp * vec4(rel, 1);
#ifdef FLAT
  gl_Position.z -= .0006 * gl_Position.w;
#endif
  N = vec3(nn.x * c + nn.y * s, -nn.x * s + nn.y * c, nn.z); C = col; if (col.a > .4 && col.a < .6) C = vec4(tc.rgb * min(col.r * 2., 1.), .5); U = uv; B = tb; T = tc.rgb; }`;
export const FLAT_FS = `layout(location = 0) out vec4 o0; void main() { o0 = vec4(F.dim.rgb / max(F.lit.rgb, vec3(.1)), 1); }`;
export const THING_FS = OUT + `in vec3 rel; in vec3 N; in vec4 C; in vec2 U; in vec3 At; in float bad; flat in vec4 B; flat in vec3 T; uniform sampler2D signs;
void main() { float a = C.a, glow = 0., far = length(rel); int kind = int(B.w + .5); vec3 nn = normalize(N); if (bad > .02) nn = normalize(cross(dFdx(rel), dFdy(rel))); if (dot(nn, rel) > 0.) nn = -nn; vec3 lin = C.rgb, b = show(lin), print = texture(signs, (U - 2.) * vec2(.6666667, .5)).rgb;
  if (a < .1) { float g = fract((At.y * .9 + At.z * 1.6 + At.x * .3)); b = mix(vec3(.24, .40, .54), vec3(.78, .92, .98), step(.72, g) * step(g, .92)) * mix(1., .55, NIGHT); } else if (a > .1 && a < .3) { glow = max(NIGHT * .9, sat(B.z)); b = lin.r > lin.g * 2. ? mix(vec3(.72, .08, .08), vec3(1., .22, .14), sat(B.z)) : vec3(1., .97, .84); }
  float lines = fwidth(At.z), wide = max(length(fwidth(At)) * 170., 1.); if (U.x > 1.5) { b = print; glow = NIGHT * .5; }
  if (kind == 8 && a > .4 && a < .6) { vec3 q = At; float w = lines + .006, flank = step(.70, abs(q.x)), lean = (q.z - .9) * .22, door = flank * smoothstep(-.98 - w, -.98 + w, q.y - lean) * smoothstep(.90 + w, .90 - w, q.y + lean * .4) * step(.44, q.z), top = smoothstep(1.52 - w, 1.52 + w, q.z); b = mix(vec3(.13, .13, .18), vec3(.97), max(door, top)); float run = q.x < 0. ? -q.y : q.y, lod = log2(wide); vec2 d1 = vec2((run - (q.x < 0. ? .07 : -.07)) / 1.36 + .5, (1.13 - q.z) / .54); if (flank > .5 && all(greaterThan(d1, vec2(.01))) && all(lessThan(d1, vec2(.99)))) b = min(b, textureLod(signs, vec2((.75 + d1.x * .25) * .6666667, .375 + d1.y * .0449), lod).rgb); vec2 d3 = vec2(-q.x + .5, (q.y - 1.28) / .42); if (q.z > .95 && q.z < 1.45 && flank < .5 && all(greaterThan(d3, vec2(.01))) && all(lessThan(d3, vec2(.99)))) b = max(b, textureLod(signs, vec2((.75 + d3.x * .25) * .6666667, .4204 + d3.y * .046), lod).rgb); }
  if (kind == 9) { bool blue = lin.b > .003 && lin.b > lin.r * 2., red = lin.r > .003 && lin.r > lin.b * 2.; if (U.x > 1.5) { blue = print.b > print.r * 1.7 && print.b > .1; red = print.r > print.b * 1.7 && print.r > .1; } if (blue || red) { float t = fract(TIME * 2.6 + (blue ? .5 : 0.)), on = step(t, .5) * step(.32, fract(t * 6.)) * B.z; b = blue ? vec3(.12, .30, 1.) : vec3(1., .12, .12); b = mix(b * .75, mix(b, vec3(1), .45), on); glow = max(glow, on); } }
  if (bad > .02) { float h = noise(vec2(At.x + At.y, At.z) * vec2(7., 16.) + At.x * 3.); b = mix(b, vec3(.24, .22, .25), step(1. - sat(bad) * .42, h) * step(.4, a)); if (bad > .35) glow *= step(.3, a); }
  vec3 t = toon(b, nn, 1., rel);
  if ((kind == 6 || kind == 8) && far < 85.) {
    float flank = smoothstep(.45, .8, abs(nn.z));
    float band = 1. - smoothstep(.018, .052, abs(At.z - 1.03 + At.y * .035));
    t += (flank * .09 + band * .19) * mix(vec3(.8,.89,1.), vec3(1.,.46,.18), GOLD);
  }
  put(mix(t, b, sat(glow)), nn, .3 + (kind >= 6 && kind != 7 ? .05 : 0.), 1., far); }`;

export const CAR_VS = `layout(location = 0) in vec4 pos; layout(location = 1) in vec4 nrm; layout(location = 2) in vec4 col; layout(location = 3) in vec2 uv; uniform mat4 body, node; uniform vec3 shift; uniform float bend; uniform sampler3D crumple; out vec3 rel; out vec3 N; out vec4 C; out vec3 P; out vec3 M; out vec2 U; out float hurt;
#ifdef MAN
uniform vec4 bones[120]; vec3 bone(int i, vec4 q) { return vec3(dot(bones[i * 3], q), dot(bones[i * 3 + 1], q), dot(bones[i * 3 + 2], q)); }
#endif
vec3 dent(vec3 p) { return textureLod(crumple, (p - vec3(-1.3, -3.1, -.05)) / vec3(2.6, 6.2, 2.35), 0.).xyz; }
void main() {
#ifdef MAN
  int c = int(uv.x + .5); float s = min(uv.y, 6.999); int i = (c - 1) * 8 + int(floor(s)); vec3 p = c == 0 ? pos.xyz : mix(bone(i, vec4(pos.xyz, 1)), bone(i + 1, vec4(pos.xyz, 1)), fract(s)), nn = c == 0 ? nrm.xyz : mix(bone(i, vec4(nrm.xyz, 0)), bone(i + 1, vec4(nrm.xyz, 0)), fract(s));
#else
  vec3 p = (node * vec4(pos.xyz, 1)).xyz, nn = mat3(node) * nrm.xyz;
#endif
  p += shift; hurt = 0.; P = p; M = nn; if (bend > .5) { vec3 d = dent(p); hurt = length(d); if (hurt > .002) { float e = .11; vec3 dx = (dent(p + vec3(e, 0, 0)) - d) / e, dy = (dent(p + vec3(0, e, 0)) - d) / e, dz = (dent(p + vec3(0, 0, e)) - d) / e; nn = normalize(nn - vec3(dot(dx, nn), dot(dy, nn), dot(dz, nn)) * .8); p += d; } }
  vec3 w = mat3(body) * p + body[3].xyz;
#ifdef FLAT
  /* pal = مستوى الأرض تحت السيارة */ float hgt = max(dot(F.pal.xyz, w) + F.pal.w, 0.); vec3 sd = normalize(vec3(F.sun.xy, max(F.sun.z, .32))); w -= sd * (hgt / max(dot(F.pal.xyz, sd), .2)); w += F.pal.xyz * .03;
#endif
  rel = w - F.cam.xyz; gl_Position = F.vp * vec4(rel, 1);
#ifdef FLAT
  gl_Position.z -= .0008 * gl_Position.w;
#endif
  N = mat3(body) * nn; C = col; U = uv; }`;
export const CAR_FS = OUT + `in vec3 rel; in vec3 N; in vec4 C; in vec3 P; in vec3 M; in vec2 U; in float hurt; uniform vec3 paint, lamps; uniform vec2 tint; uniform sampler2DArray decals; uniform sampler2D plateTex; uniform vec4 holes[56]; uniform int holeN; uniform float isPlate, stickers;
void main() { float a = C.a, far = length(rel), glow = 0.; vec3 nn = normalize(N); if (hurt > .03) nn = normalize(mix(nn, normalize(cross(dFdx(rel), dFdy(rel))) * sign(-dot(cross(dFdx(rel), dFdy(rel)), rel)), .7)); if (dot(nn, rel) > 0.) nn = -nn; vec3 b = show(C.rgb), m = normalize(M), p = P;
#ifdef GLASS
  bool front = p.y > .2 && m.y > .35;
  if (tint.x < 0. && !front) discard;
  float k = front ? tint.y : tint.x;
  vec3 refl = reflect(normalize(rel), nn);
  float g = fract(dot(p, vec3(.55, .47, -.91)) + refl.x * .32);
  float shine = step(.72, g) * step(g, .81) + step(.85, g) * step(g, .87);
  vec3 sky = mix(vec3(.07, .10, .23), vec3(.19, .72, .89), smoothstep(-.25, .68, refl.z));
  sky *= 1. - NIGHT * .62;
  vec3 glass = mix(sky, vec3(.044, .042, .115), k);
  glass = mix(glass, vec3(.71, .97, 1.), shine * (.63 - k * .45));
  o0 = vec4(glass, mix(.26 + .24 * shine, .98, k));
  o1 = vec4(0);
  return;
#endif
  if (isPlate > .5) b = U.x < .03 && U.y > .4 && U.y < .6 ? vec3(.2) : texture(plateTex, U).rgb;
  else if (a > .4 && a < .6) { b = paint * min(1., C.r * 2.); if (stickers > .5) { vec2 q = vec2(-1); float l = 0.; if (abs(m.x) > .55 && p.z < 1.42) { float y = (p.y + 2.7) / 5.1; q = vec2(m.x > 0. ? y : 1. - y, (1.42 - p.z) / .92); l = m.x > 0. ? 0. : 1.; } else if (m.z > .6 && p.y > .95 && p.y < 2.3 && p.z < 1.6) { q = vec2((.75 - p.x) / 1.5, (p.y - .95) / 1.35); l = 2.; } else if (m.y < -.6 && p.y < -2.4) { q = vec2((p.x + .8) / 1.6, (1.3 - p.z) / .55); l = 3.; } if (all(greaterThan(q, vec2(0))) && all(lessThan(q, vec2(1)))) { vec4 d = textureLod(decals, vec3(q, l), log2(max(length(fwidth(p)) * 200., 1.))); b = b * (1. - d.a) + d.rgb; } } }
  else if (a > .1 && a < .3) { bool red = C.r > C.g * 2.; float on = red ? max(lamps.x * .6, lamps.y) : lamps.x; b = red ? mix(vec3(.75, .10, .10), vec3(1., .26, .16), on) : C.g > C.b * 6. ? vec3(1., .60, .12) : mix(vec3(.93, .95, .97), vec3(1., .98, .80), on); glow = on; }
  for (int k = 0; k < holeN; k++) { vec4 h = holes[k]; bool back = h.w < .5; if (back ? m.y > -.3 : h.w < 1.5 ? m.x < .3 : m.x > -.3) continue; vec2 q = (back ? p.xz : p.yz) - h.xy; float d = length(q) / h.z; if (d > 3.4) continue; float e = 1. + .22 * sin(atan(q.y, q.x) * 6. + float(k)); b = d < 1.05 * e ? vec3(.05, .05, .08) : d < 2.3 * e ? vec3(.95) : d < 2.8 * e ? vec3(.10, .09, .14) : b; }
  if (hurt > .05 && a > .4 && a < .6) { float h = noise(vec2(p.x + p.y, p.z) * vec2(7., 17.) + p.x * 3.); b = mix(b, vec3(.34, .31, .36), step(1. - sat(hurt * 2.4) * .42, h)); }
  vec3 t = toon(b, nn, F.pal.w > 1e8 ? 0. : 1., rel);
#ifndef MAN
  if (isPlate < .5) {
    vec3 eye = normalize(-rel);
    vec3 R = reflect(-eye, nn);
    float edge = 1. - sat(dot(nn, eye));
    float rimLight = smoothstep(.54, .93, edge);
    float sky = smoothstep(.02, .35, R.z);
    vec3 sun = mix(vec3(1., .96, .77), vec3(1., .56, .28), GOLD);
    vec3 shine = mix(vec3(.35, .72, .96), sun, sky);
    if (a > .4 && a < .6) {
      float belt = 1. - smoothstep(.014, .042, abs(p.z - 1.04 + p.y * .035));
      float glaze = smoothstep(.64, .72, R.z + .09 * p.y);
      t = mix(t, b * vec3(.36, .31, .49), .33 * (1. - smoothstep(.32, 1., p.z)));
      t += shine * (.25 * rimLight + .21 * belt + .12 * glaze) * (.94 - NIGHT * .43);
      t += sun * .44 * smoothstep(.956, .995, dot(R, F.sun.xyz));
    } else if (a > .1 && a < .3) {
      float lens = smoothstep(.9, .97, fract(p.z * 18.));
      t *= .83 + .22 * sky + .25 * lens;
    } else {
      float metal = smoothstep(.31, .67, b.b) * (1. - smoothstep(.10, .28, abs(b.b - b.r)));
      t = mix(t, mix(vec3(.15, .13, .26), vec3(.83, .92, 1.), sky), metal * .52);
      t += vec3(.27, .44, .64) * rimLight * .14;
    }
  }
#endif
  put(mix(t, b, glow), nn,
#ifdef MAN
  .55
#else
  .5
#endif
  , 1., far); }`;

export const MARK_VS = `layout(location = 0) in vec3 at; layout(location = 1) in float k; out float K; out vec3 rel; void main() { K = k; rel = at - F.cam.xyz; gl_Position = F.vp * vec4(rel, 1); gl_Position.z -= .0004 * gl_Position.w; }`;
export const MARK_FS = `in float K; in vec3 rel; layout(location = 0) out vec4 o0; void main() { if (K < .08) discard; o0 = vec4(mix(vec3(1), K > 1. ? vec3(.86, .78, .74) : vec3(.46, .44, .50), smoothstep(200., 90., length(rel))), 1); }`;

/** كرات الدخان واللهب والشرر: a = مكان ونصف قطر، b = لون ونوع */
export const PUFF_VS = `layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; out vec2 q; out vec3 rel; flat out vec4 B; flat out float R; uniform vec3 right, upw;
void main() { q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; q *= 1.15; B = b; R = a.w; rel = a.xyz + (right * q.x + upw * q.y) * a.w - F.cam.xyz; gl_Position = F.vp * vec4(rel, 1);
#ifndef GLOW
  { float w = gl_Position.w; if (w > .5) gl_Position.z = w * (1. - (w - gl_Position.z) / max(w - R * .8, .4)); } /* أقرب للعدسة بنصف قطرها، فما تنقص عند الأرض */
#endif
}`;
export const PUFF_FS = OUT + `in vec2 q; in vec3 rel; flat in vec4 B; flat in float R; uniform vec3 right, upw;
void main() { float l = length(q), an = atan(q.y, q.x), type = floor(B.w), s = fract(B.w) * 40.; 
#ifdef GLOW
  if (B.w > 0.) { float g = (B.w - 1.) * 6.2832, ca = cos(g), sa = sin(g); vec2 k = vec2(q.x * ca + q.y * sa, -q.x * sa + q.y * ca); float w = .065 * (1. + k.x * .5) * sqrt(max(1. - k.x * k.x, 0.)), z = smoothstep(w + fwidth(k.y), w, abs(k.y)) * step(abs(k.x), 1.); if (z < .02) discard; o0 = vec4(mix(B.rgb, vec3(1., .98, .86), smoothstep(-.1, 1., k.x)) * z, z); o1 = vec4(0); return; }
  float e = l < .34 ? 1. : l < .62 ? .45 : l < 1. ? .20 : 0.; if (e <= 0.) discard; o0 = vec4(B.rgb * e, 0); o1 = vec4(0); return;
#endif
  if (type < .5) { float r = .86 + .10 * sin(an * 5. + s) + .05 * sin(an * 9. - s * 2.); if (l > r) discard; vec2 k = q / r; vec3 nn = normalize(right * k.x + upw * k.y + cross(right, upw) * sqrt(max(1. - dot(k, k), 0.))); float t = dot(nn, normalize(F.sun.xyz + vec3(0, 0, .5))); vec3 c = B.rgb * mix(mix(F.dim.rgb, F.lit.rgb, .50), F.lit.rgb, smoothstep(.10, .34, t)); put(c, nn, .8, .6, length(rel)); }
  else if (type < 1.5) { float r = .78 + .22 * sin(an * 5. + s + TIME * 9.); if (l > r) discard; vec3 c = l < r * .42 ? vec3(1., .97, .62) : l < r * .74 ? vec3(1., .74, .16) : vec3(1., .36, .10); put(c, normalize(cross(right, upw)), .85, 1., length(rel)); }
  else { float r = mix(.40, 1., pow(abs(cos(an * 4. + s)), 2.5) * (.72 + .28 * sin(an * 3. + s * 2.))); if (l > r) discard; put(B.rgb, normalize(cross(right, upw)), .9, .25, length(rel)); } }`;

export const FULL_VS = `out vec2 uv; void main() { uv = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.; gl_Position = vec4(uv * 2. - 1., 0, 1); }`;
/** آخر مرحلة: السماء، ثم خطوط الحبر، والمطر وخطوط السرعة */
export const FINAL_FS = `in vec2 uv; out vec4 o; uniform sampler2D colorTex, normTex, depthTex, roofTex; uniform vec4 lens; uniform vec3 right, upw, back; uniform vec4 sky0, sky1, sky2; uniform vec3 mid; uniform vec4 fx, look; uniform vec2 size; uniform float warm; uniform vec3 pen;
/** تلوين دافي: خضار زيتوني، ظل مزرق مخضر، وشمس ذهبية */
vec3 grade(vec3 c) { float g = max(c.g - max(c.r, c.b), 0.); c += vec3(.62, -.16, -.10) * g; float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, .90); c += mix(vec3(-.030, .012, .026), vec3(.040, .012, -.050), smoothstep(.12, .80, l)); return sat(mix(c, c * c * (3. - 2. * c), .32)); }
vec3 heaven(vec3 d) {
  float h = max(d.z, 0.);
  float t = sat(sqrt(h) * 1.46);
  float band = mix(t, floor(t * 10.) * .1, .46);
  vec3 c = mix(sky1.rgb, mid, smoothstep(.0, .54, band));
  c = mix(c, sky0.rgb, smoothstep(.48, 1., band));
  float s = dot(d, F.sun.xyz);
  float polar = atan(d.x, d.y);
  if (sky1.w > .3) {
    vec2 star = vec2(polar * 76., d.z * 86.);
    float l = length(fract(star) - .5);
    c += step(.969, hash(floor(star))) * (1. - smoothstep(.06, .23, l)) * sky1.w * step(.05, h);
  }
  float r = sky2.w;
  if (r > .00001) {
    float delta = max(0., 1. - s);
    c = mix(c, look.rgb, .14 * (1. - smoothstep(0., r * 16., delta)));
    c = mix(c, look.rgb, .23 * step(delta, r * 3.2));
    c = mix(c, look.rgb, 1. - smoothstep(r, r + .00025, delta));
  }
  if (sky0.w > .01 && h > 0.) {
    // Three octaves shared by both the dark side and sunlit lip of each cloud.
    vec2 q = d.xy / (h + .145) + F.cam.xy * .00004 + TIME * .002;
    q.y += q.x * .35;
    float n = noise(q * vec2(1.2, 2.2)) * .61 + noise(q * 4.2 + 7.) * .28 + noise(q * 11.) * .11;
    float th = mix(.705, .40, sky0.w);
    float mask = smoothstep(th, th + .012, n) * smoothstep(.024, .115, h);
    vec3 body = mix(sky2.rgb, sky2.rgb * vec3(.77, .74, .87), smoothstep(th + .035, th + .046, n));
    vec3 lip = mix(sky2.rgb, look.rgb, .58);
    c = mix(c, mix(lip, body, smoothstep(th, th + .032, n)), mask);
  }
  return c;
}
void main() {
  vec2 px = 1. / size, p = uv; float d0 = texture(depthTex, p).r; vec4 c = texture(colorTex, p); vec3 ray = normalize(right * (p.x * 2. - 1.) * lens.x + upw * (p.y * 2. - 1.) * lens.y - back), col; float inv0 = 1. - d0, z = lens.z / max(inv0, 1e-7);
  bool air = d0 >= .9999999; bool roof = lens.w > .5 && air;
  if (roof) {
    vec2 st = vec2(p.x, 1. - p.y);
    st.x = (st.x - .5) * clamp(size.x / size.y / 2.20, .76, 1.) + .5;
    vec3 art = textureLod(roofTex, st, 0.).rgb;
    // Multiply the illustrated floor by the actual projected vehicle shadow.
    col = art * mix(vec3(.21, .15, .39), vec3(1), smoothstep(.72, .98, c.r));
  } else col = air ? heaven(ray) : c.rgb;
  float w = max(fx.x * mix(.85, 1.7, (1. - smoothstep(4., 40., z))) * pen.x, 1.); vec2 e = px * w; vec2 A[4] = vec2[](vec2(e.x, 0), vec2(-e.x, 0), vec2(0, e.y), vec2(0, -e.y)); float d[4]; vec4 m[4]; vec3 nearby = vec3(0); float sameSurface = 0.; float ink = air ? 0. : c.a, zmin = z; for (int i = 0; i < 4; i++) { d[i] = texture(depthTex, p + A[i]).r; m[i] = texture(normTex, p + A[i]); zmin = min(zmin, lens.z / max(1. - d[i], 1e-7)); if (d[i] < .9999999) {
      vec4 neighbour = texture(colorTex, p + A[i]);
      ink = max(ink, neighbour.a);
      float car = step(.44, m[i].a) * step(m[i].a, .60);
      nearby += neighbour.rgb * car;
      sameSurface += car;
    }
  }
  float mx = max(inv0, max(max(1. - d[0], 1. - d[1]), max(1. - d[2], 1. - d[3]))), lap = max(abs(d[0] + d[1] - 2. * d0), abs(d[2] + d[3] - 2. * d0)) / max(mx, 1e-7); vec4 n0 = texture(normTex, p); float smoke = (abs(n0.a - .8) < .02 ? 1. : 0.); float edge = smoothstep(.05, .13, lap), dn = max(dot(abs(m[0].rgb - m[1].rgb), vec3(1)), dot(abs(m[2].rgb - m[3].rgb), vec3(1))), di = max(abs(m[0].a - m[1].a), abs(m[2].a - m[3].a)); float same = smoke * step(di, .02); edge *= 1. - same; float hero = step(.44, n0.a) * step(n0.a, .60); edge = max(edge, smoothstep(.34 + .42 * hero, .72 + .62 * hero, dn) * (1. - same) * (1. - smoothstep(40., 130., zmin)) * .85 * pen.z); edge = max(edge, smoothstep(.02, .045, di) * step(.09, min(m[0].a, m[1].a) + (air ? 1. : 0.) + 1.));
  if (hero > .5) col = mix(col, (nearby + col) / (1. + sameSurface), .27);
  float k = pen.y * edge * ink * mix(.30, 1., (1. - smoothstep(60., 520., zmin))); col = mix(col, look.w > .5 ? vec3(0) : vec3(.047, .033, .113), sat(k));
  if (!roof) col = mix(col, grade(col), warm);
  vec2 s = (p - .5) * vec2(size.x / size.y, 1);
  if (fx.y > .02) { vec2 q = s; q.x += q.y * .16; q = q * vec2(70., 5.) + vec2(0, TIME * 9.); float h = hash(floor(vec2(q.x, 0.))); q.y += h * 9.; float r = step(1. - fx.y * .22, hash(floor(q))) * step(abs(fract(q.x) - .5), .07); col = mix(col, vec3(.86, .93, 1.), r * .6); }
  if (fx.z > .01) { float an = atan(s.y, s.x) * 38., l = length(s), h = hash(vec2(floor(an), floor(TIME * 14.))); float r = step(.72, h) * step(abs(fract(an) - .5), .30 * smoothstep(.52, 1.15, l)) * smoothstep(.60, .78, l + h * .1); col = mix(col, vec3(1), r * fx.z * .55); }
  if (look.w > .5) { float g = dot(col, vec3(.3, .59, .11)); col = vec3(smoothstep(.08, .92, g)); } if (fx.w > .5) { float b = abs(p.y - .5); if (b > .405) col = vec3(.02); }
  o = vec4(col, 1); }`;
