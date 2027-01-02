shader_type spatial;
render_mode unshaded, skip_vertex_transform;
#include "madar.gdshaderinc"
// The hill: glassy ice with depth in the middle, drifts of snow around it and
// a soft skirt of snow that melts into the table. VERTEX is flat (x, 0, z).
uniform sampler2D ice_tex : filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 ice_a;
uniform vec3 ice_b;
uniform vec3 snow;
uniform vec3 aurora;
uniform float rink = 205.0;       // ice radius for a closed rink; 0 = endless ice
uniform float edge = 285.0;
uniform float terrace = 0.0;      // raised snow step that carries the year
varying vec2 v_p;                 // disc position, hill centre = 0
varying vec3 v_w;
varying vec3 v_n;

float land(vec2 p) {
	float r = length(p);
	float a = atan(p.y, p.x);
	float y = -CURVE * r * r;
	float k = smoothstep(edge - 50.0, edge, r);       // beyond the rim the snow rolls down onto the surface
	float lumps = sin(a * 7.0) * 3.0 + sin(a * 13.0 + 1.3) * 2.0;
	y -= k * k * (14.0 + lumps * 0.5);
	float bank = rink > 0.0 ? smoothstep(rink - 2.0, rink + 16.0, r) * (1.0 - k) : smoothstep(edge - 44.0, edge - 24.0, r) * (1.0 - k);
	y += bank * (5.0 + lumps * 0.5);
	if (terrace > 0.0) {
		float da = abs(a + 1.5707963);
		float side = 1.0 - smoothstep(0.58, 0.84, da);
		float step_ = smoothstep(207.0, 222.0, r) * (1.0 - smoothstep(244.0, 278.0, r));
		float drift = 2.6 * sin(a * 31.0) * sin(r * 0.21) + 1.6 * sin(a * 19.0 + 2.0);
		y += terrace * side * step_ * (10.0 + drift);
	}
	return y;
}
void vertex() {
	vec2 p = VERTEX.xz * mix(0.05, 1.0, smoothstep(0.0, 0.55, g_grow));
	float y = land(p);
	v_p = p;
	v_w = to_world(vec3(p.x, y, p.y));
	float e = 2.5;
	v_n = normalize(vec3(land(p - vec2(e, 0.0)) - land(p + vec2(e, 0.0)), 2.0 * e, land(p - vec2(0.0, e)) - land(p + vec2(0.0, e))));
	VERTEX = (VIEW_MATRIX * vec4(v_w, 1.0)).xyz;
	NORMAL = (VIEW_MATRIX * vec4(normalize(mat3(g_dome) * v_n), 0.0)).xyz;
}
void fragment() {
	float r = length(v_p);
	vec2 wp = v_p + g_scroll;
	vec3 n = normalize(mat3(g_dome) * normalize(v_n));
	vec3 v = normalize(CAMERA_POSITION_WORLD - v_w);
	vec3 vu = normalize((g_dome_inv * vec4(v, 0.0)).xyz);
	vec2 par = vu.xz / max(vu.y, 0.25);
	vec3 top = texture(ice_tex, wp / 260.0).rgb;
	vec3 deep = texture(ice_tex, (wp - par * 9.0) / 340.0 + 0.37).rgb;
	vec3 deeper = texture(ice_tex, (wp - par * 24.0) / 520.0 + 0.11).rgb;
	float cloud = texture(ice_tex, wp / 900.0).b;
	float centre = 1.0 - smoothstep(0.0, 250.0, r);
	vec3 c = mix(ice_b, ice_a, clamp(0.22 + centre * 0.35 + (cloud - 0.5) * 1.3 + (deeper.b - 0.5) * 0.7, 0.0, 1.0));
	c *= 0.82 + 0.25 * deep.b;
	c += ice_a * (deep.g * 0.42 + deeper.g * 0.16);
	c += vec3(0.9, 0.97, 1.0) * top.r * 0.14;
	// reflections: sky glow at grazing angles, a wandering aurora and the moon
	vec2 bump = (top.rb - 0.45) * vec2(0.05, 0.08);
	vec3 rn = normalize(vec3(v_n.x + bump.x, v_n.y, v_n.z + bump.y));
	vec3 rf = reflect(-vu, rn);
	float fres = 0.05 + 0.95 * pow(1.0 - clamp(dot(vu, rn), 0.0, 1.0), 4.0);
	float band = smoothstep(0.15, 0.9, sin(rf.x * 5.0 + g_now * 0.22 + sin(rf.z * 4.0 - g_now * 0.17) * 1.3) * 0.5 + 0.5);
	c += (mix(vec3(0.10, 0.20, 0.34), aurora, band * 0.8)) * (0.10 + fres * 0.9);
	c += vec3(1.0, 0.95, 0.85) * pow(max(0.0, dot(rf, normalize(SUN))), 240.0) * 1.3;
	// warm pool of light under the spark
	float sd = distance(wp, g_spark.xz);
	c += vec3(1.0, 0.55, 0.17) * g_spark.w * (0.55 * exp(-sd * sd * 0.0011) + 0.22 * exp(-sd * 0.018));
	// snow
	float wob = (texture(ice_tex, wp / 190.0).b - 0.5) * 26.0;
	float sn = rink > 0.0 ? smoothstep(rink - 5.0, rink + 3.0, r + wob * 0.45) : smoothstep(edge - 50.0, edge - 36.0, r + wob * 0.6);
	if (rink <= 0.0) sn = max(sn, smoothstep(0.735, 0.775, cloud + (top.b - 0.5) * 0.22) * 0.9);
	vec3 sl = normalize(mat3(g_dome) * SUN);
	vec3 sc = snow * (0.34 + 0.62 * smoothstep(-0.2, 1.0, dot(n, sl))) * (0.9 + 0.2 * top.b);
	sc += snow * vec3(1.0, 0.52, 0.18) * g_spark.w * 0.8 / (1.0 + sd * sd * 0.003);
	float sp = fract(sin(dot(floor(wp * 1.4), vec2(12.9898, 78.233))) * 43758.5453);
	sc += vec3(0.8) * step(0.994, sp) * pow(0.5 + 0.5 * sin(sp * 900.0 + dot(vu, vec3(37.0, 51.0, 23.0)) + g_now), 6.0);
	c = mix(c, sc, sn);
	ALBEDO = clamp(c, 0.0, 1.0);
	ALBEDO = to_target(ALBEDO, OUTPUT_IS_SRGB);
}
