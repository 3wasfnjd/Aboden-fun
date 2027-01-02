shader_type spatial;
render_mode unshaded, skip_vertex_transform, cull_disabled, depth_draw_never;
#include "madar.gdshaderinc"
// Soft halo billboards. x = (radius, birth, death), y = (twinkle, flat, -).
varying vec2 v_q;
varying vec4 v_c;
void vertex() {
	mat4 m = g_dome_inv * MODEL_MATRIX;
	vec3 o = m[3].xyz;
	float s = m[0].x * presence(o.xz) * clamp((g_now - m[0].y) * 3.0, 0.0, 1.0) * (1.0 - clamp((g_now - m[0].z) * 4.0, 0.0, 1.0));
	s *= 1.0 + m[1].x * sin(g_now * 4.0 + o.x * 0.3 + o.z);
	v_q = VERTEX.xz;
	v_c = COLOR;
	if (m[1].y > 0.5) {
		VERTEX = (VIEW_MATRIX * vec4(to_world(bend(o + vec3(VERTEX.x, 0.0, VERTEX.z) * s)), 1.0)).xyz;
	} else {
		vec3 c = (VIEW_MATRIX * vec4(to_world(bend(o)), 1.0)).xyz;
		VERTEX = c + vec3(VERTEX.x, VERTEX.z, 0.0) * s * length(g_dome[0].xyz);
	}
}
void fragment() {
	float r = length(v_q);
	float a = pow(max(0.0, 1.0 - r), 2.2);
	ALBEDO = v_c.rgb;
	ALPHA = a * v_c.a;
	ALBEDO = to_target(ALBEDO, OUTPUT_IS_SRGB);
}
