shader_type spatial;
render_mode unshaded, skip_vertex_transform, cull_disabled, depth_draw_never;
#include "madar.gdshaderinc"
uniform vec3 tint = vec3(0.2, 0.9, 0.65);
uniform float power = 1.0;
varying vec2 v_q;
void vertex() {
	vec3 p = VERTEX;
	v_q = UV;
	p.x += sin(UV.x * 9.0 + g_now * 0.35) * 16.0;
	p.z += cos(UV.x * 7.0 - g_now * 0.28) * 22.0;
	p.y += sin(UV.x * 11.0 + g_now * 0.5) * 9.0;
	VERTEX = (VIEW_MATRIX * vec4(to_world(p), 1.0)).xyz;
}
void fragment() {
	float ray = 0.55 + 0.45 * sin(v_q.x * 90.0 + sin(v_q.x * 23.0 + g_now * 0.6) * 4.0);
	float body = smoothstep(0.0, 0.14, v_q.y) * pow(1.0 - v_q.y, 1.7);
	float ends = smoothstep(0.0, 0.2, v_q.x) * smoothstep(1.0, 0.8, v_q.x);
	ALBEDO = mix(tint, vec3(0.55, 0.42, 1.0), v_q.y);
	ALPHA = body * ends * (0.35 + 0.65 * ray) * 0.5 * power * clamp(g_grow * 2.0 - 1.0, 0.0, 1.0);
	ALBEDO = to_target(ALBEDO, OUTPUT_IS_SRGB);
}
