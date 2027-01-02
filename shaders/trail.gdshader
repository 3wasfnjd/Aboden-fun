shader_type spatial;
render_mode unshaded, skip_vertex_transform, cull_disabled, depth_draw_never;
#include "madar.gdshaderinc"
// One quad per step of the skater, mitred to the previous one:
// x = (dir.x, dir.z, half length), y = (birth, hue, combo), z = (distance, previous dir).
uniform float closed_at = -9.0;
uniform vec3 loop = vec3(-99.0, -98.0, -99.0);   // first birth, last birth, moment it closed
uniform int style = 0;
uniform vec3 col_a = vec3(1.0, 0.45, 0.1);
uniform vec3 col_b = vec3(1.0, 0.15, 0.2);
uniform sampler2D ice_tex : filter_linear_mipmap, repeat_enable;
varying vec2 v_q;
varying vec4 v_m;      // alpha, distance, hue, age
varying vec2 v_f;      // loop flash, combo
vec3 hue(float h) { return pow(clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0), vec3(0.8)); }
uniform float life = 15.0;
void vertex() {
	mat4 m = g_dome_inv * MODEL_MATRIX;
	vec3 o = m[3].xyz;
	float old = g_now - m[1].x;
	float k = clamp(1.0 - old / life, 0.0, 1.0);
	float show = (old >= 0.0 && k > 0.0) ? 1.0 : 0.0;
	show *= 1.0 - smoothstep(g_vis - 48.0, g_vis - 30.0, length(o.xz - g_scroll));
	vec2 d = m[0].xy, pd = m[2].yz;
	vec2 dir = VERTEX.x < 0.0 ? normalize(pd + d * 0.001) : d;
	float inloop = step(loop.x, m[1].x) * step(m[1].x, loop.y);
	float lt = g_now - loop.z;
	float u = (m[1].x - loop.x) / max(loop.y - loop.x, 0.01);
	float ahead = (u - lt * 1.5) * 7.0;      // squared by hand: pow() of a negative is undefined on the headset
	float flash = inloop * (exp(-ahead * ahead) + 0.7 * exp(-lt * 2.4) * step(u, lt * 1.5)) * step(0.0, lt);
	float wide = (8.5 + 3.5 * m[1].z) * (1.0 + 0.7 * flash) * (0.55 + 0.45 * k);
	vec2 p = o.xz + d * VERTEX.x * m[0].z + vec2(-dir.y, dir.x) * VERTEX.z * wide;
	v_q = VERTEX.xz;
	v_f = vec2(flash, m[1].z);
	float fade = mix(1.0, 0.4, step(m[1].x, closed_at - 0.001) * smoothstep(0.6, 1.6, g_now - closed_at));
	v_m = vec4(pow(k, 0.65) * show * fade, m[2].x + VERTEX.x * m[0].z, m[1].y, old);
	VERTEX = (VIEW_MATRIX * vec4(to_world(bend(vec3(p.x, 0.42, p.y))), 1.0)).xyz;
	if (show < 0.01) VERTEX = vec3(0.0, 0.0, 9.0);
}
void fragment() {
	float x = abs(v_q.y), d = v_m.y;
	vec3 a = v_m.z >= 0.0 ? hue(d / 150.0 - g_now * 0.35) : col_a;
	vec3 b = v_m.z >= 0.0 ? hue(d / 150.0 - g_now * 0.35 + 0.16) : col_b;
	vec3 c = mix(a, b, 0.5 + 0.5 * sin(d * 0.045 - g_now * 1.6));
	float run = pow(0.5 + 0.5 * sin(d * 0.075 - g_now * 8.0), 10.0);                 // light running towards the skater
	float cut = smoothstep(0.13, 0.05, abs(x - 0.34));
	float glow = pow(max(0.0, 1.0 - x), 2.0);
	float fern = texture(ice_tex, vec2(d / 70.0, v_q.y * 0.16)).r * smoothstep(1.0, 0.35, x);   // frost feathering out of the cuts
	float fresh = exp(-v_m.w * 1.5);
	c += vec3(1.0) * (cut * 0.42 + run * cut * 0.6 + fresh * glow * 0.45 + v_f.x * 0.8);
	ALBEDO = clamp(c, 0.0, 1.0);
	ALPHA = clamp(cut * 0.95 + glow * (0.34 + 0.25 * run + 0.3 * fresh + 0.2 * v_f.y) + fern * 0.5 + v_f.x * glow, 0.0, 1.0) * v_m.x;
	ALBEDO = to_target(ALBEDO, OUTPUT_IS_SRGB);
}
