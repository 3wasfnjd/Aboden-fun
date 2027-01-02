shader_type spatial;
render_mode unshaded, skip_vertex_transform, cull_disabled, depth_draw_never;
#include "madar.gdshaderinc"
// One quad per step of the skater: x = (dir.x, dir.z, half length), y = (birth, hue, -).
uniform float closed_at = -9.0;
uniform float life = 15.0;
varying vec2 v_q;
varying vec4 v_c;
vec3 hue(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
void vertex() {
	mat4 m = g_dome_inv * MODEL_MATRIX;
	vec3 o = m[3].xyz;
	vec2 d = m[0].xy;
	float old = g_now - m[1].x;
	float k = clamp(1.0 - old / life, 0.0, 1.0);
	float show = (old >= 0.0 && k > 0.0) ? 1.0 : 0.0;
	show *= 1.0 - smoothstep(g_vis - 48.0, g_vis - 30.0, length(o.xz - g_scroll));
	vec2 p = o.xz + d * VERTEX.x * (m[0].z + 0.06) + vec2(-d.y, d.x) * VERTEX.z * 7.5;
	v_q = VERTEX.xz;
	v_c = vec4(m[1].y >= 0.0 ? pow(hue(fract(m[1].y)), vec3(1.6)) : COLOR.rgb, pow(k, 0.7));
	v_c.a *= m[1].x < closed_at ? 0.35 : 1.0;
	v_c.rgb += vec3(0.6, 0.5, 0.3) * exp(-old * 2.2);
	VERTEX = (VIEW_MATRIX * vec4(to_world(bend(vec3(p.x, 0.42, p.y) )), 1.0)).xyz * 1.0;
	if (show < 0.01) VERTEX = vec3(0.0, 0.0, 9.0);
	v_c.a *= show;
}
void fragment() {
	float x = abs(v_q.y);
	float blade = smoothstep(0.17, 0.08, abs(x - 0.34));
	float glow = pow(max(0.0, 1.0 - x), 2.0);
	ALBEDO = clamp(mix(v_c.rgb, vec3(1.0), blade * 0.45), 0.0, 1.0);
	ALPHA = clamp(blade * 0.95 + glow * 0.42, 0.0, 1.0) * v_c.a;
	ALBEDO = to_target(ALBEDO, OUTPUT_IS_SRGB);
}
