/** برامج رسم بسيطة جدًا: تشتغل فقط إذا كرت الجهاز رفض البرنامج الأصلي. الشكل أبسط، لكن اللعبة تفتح. ?spare=1 يجبرها للفحص */
import { HALF, MID, OLAYA, OLAYA_W, SERVICE, SERVICE_W, WEST, WIDE, CITY } from '../world/city';
import { PERIOD } from '../world/world';
const n = (x: number) => x.toFixed(4);
const OUT = `layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void put(vec3 b, vec3 m, float id, vec3 rel) { float k = step(.15, dot(m, F.sun.xyz)), f = 1. - exp(-length(rel) * F.fogc.w); o0 = vec4(mix(b * mix(F.dim.rgb, F.lit.rgb, k), F.fogc.rgb, f), 1. - f); o1 = vec4(m * .5 + .5, id); }
`;
const ROUND = `vec3 m = normalize(N); if (dot(m, rel) > 0.) m = -m; `;
export const SPARE_THING = OUT + `in vec3 rel; in vec3 N; in vec4 C; in vec2 U; uniform sampler2D signs;
void main() { ${ROUND}vec3 b = show(C.rgb); if (U.x > 1.5) b = texture(signs, (U - 2.) * vec2(.6666667, .5)).rgb; else if (C.a < .1) b = vec3(.30, .48, .62); put(b, m, .3, rel); }`;
export const SPARE_CAR = OUT + `in vec3 rel; in vec3 N; in vec4 C; in vec2 U; uniform vec3 paint; uniform float isPlate; uniform sampler2D plateTex;
void main() {
#ifdef GLASS
  o0 = vec4(.45, .62, .70, .35); o1 = vec4(0);
#else
  ${ROUND}vec3 b = show(C.rgb);
#ifndef MAN
  if (isPlate > .5) b = texture(plateTex, U).rgb; else if (C.a > .4 && C.a < .6) b = paint * min(1., C.r * 2.);
#endif
  put(b, m, .5, rel);
#endif
}`;
export const SPARE_HOUSE = OUT + `in vec3 rel; in vec3 N; in vec2 U; in float Z; flat in vec3 K;
void main() { ${ROUND}float r = fract(K.x * .618), w = step(.5, abs(m.z)) < .5 && K.y < 3.5 ? step(.3, fract(U.x / 3.4)) * step(.4, fract(Z / 3.5)) * smoothstep(300., 120., length(rel)) : 0.; vec3 b = mix(vec3(.97, .88, .70), vec3(.86, .68, .52), r); if (K.y > 3.5) b = vec3(.80, .80, .80); put(mix(b, vec3(.30, .52, .70), w), m, .2, rel); }`;
export const SPARE_GROUND = OUT + `in vec3 rel; in vec2 P; in vec3 N; uniform sampler2D classTex;
void main() { vec3 m = normalize(N), b = vec3(.43, .43, .50);
#ifdef PATCH
  if (abs(P.x - ${n(MID)}) < ${n(HALF)}) discard;
  float y = P.y - floor(P.y / ${n(PERIOD)}) * ${n(PERIOD)}; vec2 uv = vec2((P.x - ${n(WEST)}) / ${n(WIDE)}, y / ${n(CITY)}); vec3 c = texture(classTex, uv).rgb; bool city = uv.x > 0. && uv.x < 1. && uv.y < 1.;
  bool road = city && (c.r > .5 || abs(P.x - ${n(OLAYA)}) < ${n(OLAYA_W)} || abs(abs(P.x - ${n(MID)}) - ${n(SERVICE)}) < ${n(SERVICE_W)});
  if (!road) b = city ? c.g > .5 ? vec3(.47, .72, .30) : vec3(.95, .83, .60) : mix(vec3(.96, .80, .52), vec3(.96, .57, .30), smoothstep(1200., 2500., P.x));
#endif
#ifdef HIGHWAY
  float d = abs(P.x - ${n(MID)}); b = mix(b, vec3(.98), step(abs(fract(d / 3.65) - .5), .025) * step(fract(P.y / 9.), .35));
#endif
  put(b, m, .1, rel); }`;
export const SPARE_FINAL = `in vec2 uv; out vec4 o; uniform sampler2D colorTex, depthTex, roofTex; uniform vec4 lens, sky0, sky1; uniform vec2 size;
void main() { vec3 c = texture(colorTex, uv).rgb; float d = texture(depthTex, uv).r; vec2 e = vec2(1. / size.x, 0.); float k = abs(texture(depthTex, uv + e).r + texture(depthTex, uv - e).r - 2. * d) / max(1. - d, 1e-6);
  if (d >= .9999999) c = lens.w > .5 ? texture(roofTex, vec2(uv.x, 1. - uv.y)).rgb : mix(sky1.rgb, sky0.rgb, uv.y); else c *= 1. - .6 * step(.1, k);
  o = vec4(c, 1); }`;
