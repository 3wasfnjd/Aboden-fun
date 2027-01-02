shader_type spatial;
render_mode unshaded, skip_vertex_transform;
#include "hero.gdshaderinc"
// In the world: posed by its skeleton, then bent over the hill.
uniform vec2 ground = vec2(0.0);
void vertex() {
	mat4 m = g_dome_inv * MODEL_MATRIX;
	vec3 u = (m * vec4(VERTEX, 1.0)).xyz;
	float g = clamp(g_grow * 3.0 - 1.6, 0.0, 1.0);
	vec3 f = vec3(ground.x, 0.0, ground.y);
	u = f + (u - f) * g;
	v_units = u;
	v_nunits = normalize(mat3(m) * NORMAL);
	vec3 w = to_world(bend(u));
	v_n = normalize(mat3(g_dome) * v_nunits);
	v_v = CAMERA_POSITION_WORLD - w;
	v_col = paint(COLOR.rgb, vec2(UV.x, 1.0 - UV.y));
	v_feel = vec2(UV2.x, 1.0 - UV2.y);
	VERTEX = (VIEW_MATRIX * vec4(w, 1.0)).xyz;
	NORMAL = (VIEW_MATRIX * vec4(v_n, 0.0)).xyz;
}
void fragment() {
	ALBEDO = to_target(hero_light(v_col, normalize(v_n), normalize(v_v), v_units, normalize(v_nunits), v_feel.x, v_feel.y), OUTPUT_IS_SRGB);
}
