shader_type spatial;
render_mode unshaded, skip_vertex_transform;
#include "hero.gdshaderinc"
// On menu tiles, in ordinary metres.
void vertex() {
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_n = normalize(mat3(MODEL_MATRIX) * NORMAL);
	v_nunits = vec3(0.0, 1.0, 0.0);
	v_units = vec3(0.0, 9999.0, 0.0);
	v_v = CAMERA_POSITION_WORLD - w;
	v_col = paint(COLOR.rgb, vec2(UV.x, 1.0 - UV.y));
	v_feel = vec2(UV2.x, 1.0 - UV2.y);
	VERTEX = (VIEW_MATRIX * vec4(w, 1.0)).xyz;
	NORMAL = (VIEW_MATRIX * vec4(v_n, 0.0)).xyz;
}
void fragment() {
	vec3 b = mix(v_col, vec3(dot(v_col, vec3(0.3, 0.5, 0.2))) * vec3(0.5, 0.6, 0.8), dim);
	ALBEDO = to_target(hero_light(b, normalize(v_n), normalize(v_v), v_units, v_nunits, v_feel.x, v_feel.y), OUTPUT_IS_SRGB);
}
