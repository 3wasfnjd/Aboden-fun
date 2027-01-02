#include "madar.gdshaderinc"
// Sculpted characters. COLOR = paint (square-rooted for precision, occlusion
// baked in), UV = (coat tint, scarf tint), UV2 = (roughness, feel):
// (glTF stores v upside down, so both are read back as 1 - v.)
// feel 0..1 wool and down, below 0 metal, 2 always bright.
uniform vec3 coat = vec3(1.0);
uniform vec3 scarf = vec3(1.0);
uniform float dim = 0.0;
varying vec3 v_units;
varying vec3 v_nunits;
varying vec3 v_n;
varying vec3 v_v;
varying vec3 v_col;
varying vec2 v_feel;

vec3 hero_light(vec3 base, vec3 n, vec3 v, vec3 p_units, vec3 n_units, float rough, float feel) {
	float bright = step(1.5, feel);
	float fuzz = clamp(feel, 0.0, 1.0) * (1.0 - bright), metal = clamp(-feel, 0.0, 1.0);
	vec3 l = normalize(mat3(g_dome) * SUN);
	vec3 up = normalize(mat3(g_dome) * vec3(0.0, 1.0, 0.0));
	float nl = dot(n, l), nv = clamp(dot(n, v), 0.0, 1.0), sky = 0.5 + 0.5 * dot(n, up);
	float d = smoothstep(-0.45, 1.0, nl);
	vec3 shade = mix(vec3(0.30, 0.20, 0.27), vec3(0.50, 0.58, 0.74), sky);          // warm bounce below, cool sky above
	vec3 c = base * (vec3(1.95, 1.84, 1.70) * d * d + shade + vec3(0.13, 0.05, 0.03) * smoothstep(0.5, 0.0, abs(nl)));
	c += base * vec3(0.62, 0.58, 0.56) * nv * (1.0 - 0.6 * d);      // a soft fill from the player, so faces never go dark
	vec3 s = g_spark.xyz - p_units;
	float sd = length(s);
	c += base * vec3(2.6, 1.45, 0.5) * g_spark.w * 0.55 * max(0.0, dot(n_units, s / max(sd, 1.0)) * 0.6 + 0.4) / (1.0 + sd * sd * 0.0022);
	float gloss = 1.0 - rough;
	vec3 h = normalize(l + v), h2 = normalize(normalize(mat3(g_dome) * vec3(0.55, 0.55, -0.62)) + v);
	float pw = mix(10.0, 260.0, gloss * gloss);
	float spec = pow(max(0.0, dot(n, h)), pw) + 0.35 * pow(max(0.0, dot(n, h2)), pw);
	c += mix(vec3(1.0, 0.96, 0.90), base * 1.6, metal) * spec * gloss * gloss * 1.9;
	float rim = pow(1.0 - nv, 3.0);
	vec3 rf = reflect(-v, n);
	c += mix(vec3(0.16, 0.26, 0.42), vec3(0.75, 0.90, 1.05), smoothstep(-0.2, 0.9, dot(rf, up))) * (rim * 0.35 + metal * 0.55) * (0.25 + gloss);
	c += (base * 0.85 + 0.10) * fuzz * pow(1.0 - nv, 2.0) * (0.35 + 0.65 * sky);      // light caught in the wool
	// the sculpts are painted in true colours, so finish with a real display curve
	return mix(pow(aces(c * 0.50), vec3(1.0 / 2.1)), vec3(1.0), bright);
}
vec3 paint(vec3 c, vec2 t) { return c * c * mix(vec3(1.0), coat, t.x) * mix(vec3(1.0), scarf, t.y); }
