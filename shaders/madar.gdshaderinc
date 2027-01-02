// Everything in the little world is authored in flat "world units" and bent
// over a soft snowy hill that sits on the player's own table or floor.
global uniform mat4 g_dome;
global uniform mat4 g_dome_inv;
global uniform vec2 g_scroll;
global uniform float g_now;
global uniform float g_vis;
global uniform float g_grow;
global uniform vec4 g_spark;      // skater light: xyz in world units, w strength

const float CURVE = 0.00040;      // must match View.CURVE
const vec3 SUN = vec3(-0.52, 0.72, 0.46);

vec3 hill_normal(vec2 p) { return normalize(vec3(2.0 * CURVE * p.x, 1.0, 2.0 * CURVE * p.y)); }
vec3 bend(vec3 p) {
	p.xz -= g_scroll;
	return vec3(p.x, -CURVE * dot(p.xz, p.xz), p.z) + hill_normal(p.xz) * p.y;
}
vec3 to_world(vec3 p) { return (g_dome * vec4(p, 1.0)).xyz; }

// 0..1 presence of an object standing at p: grows from the middle outwards
// when a world appears, and folds away at the rim of a scrolling world.
float presence(vec2 p) {
	float r = length(p - g_scroll);
	float a = clamp(g_grow * 1.9 - r / 330.0, 0.0, 1.0);
	a = a < 1.0 ? a * a * (3.0 - 2.0 * a) + sin(a * 3.14159) * 0.16 : 1.0;
	return a * (1.0 - smoothstep(g_vis - 40.0, g_vis - 6.0, r));
}

vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

// Painted-toy lighting: wrapped moonlight, cool sky fill, warm bounce from the
// skater's spark, a thin rim and one soft highlight. n, v, p in world space.
vec3 toy_light(vec3 base, vec3 n, vec3 v, vec3 p_units, vec3 n_units, float rough, float emit) {
	vec3 l = normalize(mat3(g_dome) * SUN);
	float nl = dot(n, l);
	float d = smoothstep(-0.35, 1.0, nl);
	vec3 up = normalize(mat3(g_dome) * vec3(0.0, 1.0, 0.0));
	float sky = 0.5 + 0.5 * dot(n, up);
	vec3 c = base * (vec3(2.15, 2.02, 1.86) * d * d + mix(vec3(0.16, 0.15, 0.26), vec3(0.44, 0.56, 0.74), sky));
	vec3 s = g_spark.xyz - p_units;
	float sd = length(s);
	c += base * vec3(2.6, 1.45, 0.5) * g_spark.w * max(0.0, dot(n_units, s / max(sd, 1.0)) * 0.6 + 0.4) / (1.0 + sd * sd * 0.0022);
	vec3 h = normalize(l + v);
	float g = 1.0 - rough;
	c += vec3(1.0, 0.96, 0.88) * pow(max(0.0, dot(n, h)), mix(8.0, 90.0, g)) * g * 0.9;
	c += vec3(0.30, 0.46, 0.66) * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0) * (0.35 + 0.4 * sky);
	c += base * emit;
	return aces(c);
}

// Colours here are composed display-referred. The desktop (GL) path writes them
// as they are; the headset renderer encodes to sRGB itself, so undo that first.
vec3 to_target(vec3 c, bool srgb_out) {
	c = clamp(c, 0.0, 1.0);
	return srgb_out ? c : mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
