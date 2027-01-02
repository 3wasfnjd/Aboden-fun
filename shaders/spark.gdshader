shader_type spatial;
render_mode unshaded, skip_vertex_transform, cull_disabled, depth_draw_never;
#include "madar.gdshaderinc"
// Every flying bit: star bursts, snow spray, ice shards and firework streaks.
// x = velocity, y = (birth, life, size), z = (drag, gravity, streak seconds).
uniform bool bent = true;
varying vec2 v_q;
varying vec4 v_c;
varying float v_k;
vec3 at(vec3 o, vec3 vel, float a, float drag, float grav) {
	a = max(a, 0.0);
	float f = drag > 0.01 ? (1.0 - exp(-drag * a)) / drag : a;
	return o + vel * f - vec3(0.0, grav * a * a, 0.0);
}
void vertex() {
	mat4 m = g_dome_inv * MODEL_MATRIX;
	vec3 o = m[3].xyz;
	float a = g_now - m[1].x;
	v_k = m[2].z < 0.0 ? 1.0 : 0.0;     // negative streak = a twinkling four-point glint
	float life = max(m[1].y, 0.01);
	v_q = VERTEX.xz;
	if (a < 0.0 || a > life) {
		VERTEX = vec3(0.0, 0.0, 9.0);
		v_c = vec4(0.0);
	} else {
		float k = a / life;
		vec3 p1 = at(o, m[0].xyz, a, m[2].x, m[2].y);
		vec3 p0 = at(o, m[0].xyz, a - max(m[2].z, 0.0) * (1.0 + k), m[2].x, m[2].y);
		if (bent) { p1.y = max(p1.y, 0.6); p0.y = max(p0.y, 0.6); p1 = bend(p1); p0 = bend(p0); }
		vec3 e1 = (VIEW_MATRIX * vec4(to_world(p1), 1.0)).xyz;
		vec3 e0 = (VIEW_MATRIX * vec4(to_world(p0), 1.0)).xyz;
		float s = m[1].z * length(g_dome[0].xyz) * (1.0 - k * 0.6) * (v_k > 0.5 ? 2.0 * abs(sin(g_now * 7.0 + o.x + o.z)) + 0.8 : 1.0);
		vec2 d = e1.xy - e0.xy;
		d = length(d) > 0.0001 ? normalize(d) : vec2(1.0, 0.0);
		vec3 c = mix(e0, e1, VERTEX.x * 0.5 + 0.5);
		VERTEX = c + vec3(d * VERTEX.x + vec2(-d.y, d.x) * VERTEX.z, 0.0) * s;
		float tw = m[2].z > 0.0 ? 0.75 + 0.25 * sin(g_now * 31.0 + o.x + m[0].x) : 1.0;
		v_c = vec4(mix(COLOR.rgb, vec3(1.0, 0.95, 0.8), exp(-a * 7.0) * 0.8), (1.0 - k * k * k) * tw * COLOR.a);
	}
}
void fragment() {
	float r = length(vec2(max(0.0, abs(v_q.x) - 0.2) * 1.25, v_q.y));
	float core = smoothstep(0.62, 0.25, r);
	if (v_k > 0.5) {
		vec2 q = abs(v_q);
		float star = max(0.0, 1.0 - (sqrt(q.x) + sqrt(q.y)) * 1.02);
		core = smoothstep(0.02, 0.16, star); r = 1.0 - star;
	}
	ALBEDO = mix(v_c.rgb, vec3(1.0), core * 0.45 * smoothstep(-0.2, 1.0, v_q.x));
	ALPHA = clamp(core + pow(max(0.0, 1.0 - r), 2.0) * 0.5, 0.0, 1.0) * v_c.a;
	ALBEDO = to_target(ALBEDO, OUTPUT_IS_SRGB);
}
