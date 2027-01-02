shader_type spatial;
render_mode unshaded, skip_vertex_transform, cull_disabled, depth_draw_never;
#include "madar.gdshaderinc"
// Snow over the little world, and confetti during the party (paper = 1).
uniform float paper = 0.0;
uniform float amount = 1.0;
uniform vec3 box = vec3(330.0, 300.0, 330.0);
varying vec2 v_q;
varying vec4 v_c;
void vertex() {
	vec4 r = INSTANCE_CUSTOM;
	float fall = paper > 0.5 ? 60.0 + 70.0 * r.w : 16.0 + 26.0 * r.w;
	vec3 p = vec3((r.x - 0.5) * 2.0 * box.x, 0.0, (r.z - 0.5) * 2.0 * box.z);
	p.y = box.y - mod(r.y * box.y + g_now * fall, box.y);
	float a = g_now * (1.0 + r.w * 3.0) + r.x * 40.0;
	p.x += sin(a * 0.6) * 12.0;
	p.z += cos(a * 0.47) * 12.0;
	float d = length(p.xz);
	p.y -= CURVE * d * d;
	float show = step(r.x * 7.13 - floor(r.x * 7.13), amount) * (1.0 - smoothstep(box.x * 0.86, box.x, d)) * clamp(g_grow * 2.0 - 1.0, 0.0, 1.0);
	show *= smoothstep(0.0, 20.0, box.y - p.y - CURVE * d * d);
	float s = length(g_dome[0].xyz);
	vec3 c = (VIEW_MATRIX * vec4(to_world(p), 1.0)).xyz;
	vec2 q = VERTEX.xz;
	v_q = q;
	if (paper > 0.5) {
		float ca = cos(a), sa = sin(a);
		q = vec2(q.x * abs(cos(a * 2.3)) * 1.1, q.y * 2.0);
		q = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca) * 2.3;
		v_c = vec4(COLOR.rgb * (0.65 + 0.35 * abs(cos(a * 2.3))), 1.0);
	} else {
		q *= 1.1 + r.w * 1.6;
		v_c = vec4(0.93, 0.97, 1.0, 0.85);
	}
	VERTEX = c + vec3(q * s * show, 0.0);
}
void fragment() {
	ALBEDO = v_c.rgb;
	ALPHA = paper > 0.5 ? 1.0 : smoothstep(1.0, 0.35, length(v_q)) * v_c.a;
	ALBEDO = to_target(ALBEDO, OUTPUT_IS_SRGB);
}
