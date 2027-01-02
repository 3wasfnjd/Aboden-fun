shader_type spatial;
render_mode unshaded, skip_vertex_transform, cull_disabled, depth_draw_never, shadows_disabled;
#include "hero.gdshaderinc"
// The same pose seen in the ice: mirrored, then slid along the eye ray to
// just above the surface so scenery in front still hides it.
uniform vec2 ground = vec2(0.0);
void vertex() {
	mat4 m = g_dome_inv * MODEL_MATRIX;
	vec3 u = (m * vec4(VERTEX, 1.0)).xyz;
	v_units = u;
	v_nunits = normalize(mat3(m) * NORMAL);
	v_n = normalize(mat3(g_dome) * v_nunits);
	vec3 p = bend(vec3(u.x, -u.y, u.z));
	vec3 base = bend(vec3(ground.x, 0.0, ground.y));
	vec3 up = hill_normal(ground - g_scroll);
	vec3 eye = (g_dome_inv * vec4(CAMERA_POSITION_WORLD, 1.0)).xyz;
	float he = dot(eye - base, up), hp = dot(p - base, up);
	float keep = 0.5 + 0.012 * clamp(60.0 - u.y, 0.0, 60.0);
	vec3 w = to_world(mix(eye, p, clamp((he - keep) / max(he - hp, 1.0), 0.0, 1.0)));
	v_v = CAMERA_POSITION_WORLD - w;
	v_col = paint(COLOR.rgb, vec2(UV.x, 1.0 - UV.y));
	v_feel = vec2(UV2.x, 1.0 - UV2.y);
	VERTEX = (VIEW_MATRIX * vec4(w, 1.0)).xyz;
	NORMAL = (VIEW_MATRIX * vec4(v_n, 0.0)).xyz;
}
void fragment() {
	vec3 c = hero_light(v_col, normalize(v_n), normalize(v_v), v_units, normalize(v_nunits), 0.8, 0.0);
	ALBEDO = to_target(c * vec3(0.7, 0.9, 1.0), OUTPUT_IS_SRGB);
	ALPHA = 0.32 * exp(-max(v_units.y, 0.0) * 0.022) * clamp(g_grow * 3.0 - 2.0, 0.0, 1.0);
}
