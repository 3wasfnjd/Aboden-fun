shader_type spatial;
render_mode unshaded, skip_vertex_transform;
#include "madar.gdshaderinc"
// Free-floating toys: balloons, title lettering, planet buttons.
uniform vec3 tint = vec3(1.0);
uniform float lit = 1.0;
uniform float dim = 0.0;
varying vec3 v_n;
varying vec3 v_v;
varying vec4 v_c;
void vertex() {
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_n = normalize(mat3(MODEL_MATRIX) * NORMAL);
	v_v = CAMERA_POSITION_WORLD - w;
	v_c = vec4(mix(COLOR.rgb, COLOR.rgb * tint, UV.x), UV.y);
	VERTEX = (VIEW_MATRIX * vec4(w, 1.0)).xyz;
	NORMAL = (VIEW_MATRIX * vec4(v_n, 0.0)).xyz;
}
void fragment() {
	vec3 b = v_c.rgb;
	b = mix(b, vec3(dot(b, vec3(0.3, 0.5, 0.2))) * vec3(0.30, 0.38, 0.55), dim);
	ALBEDO = toy_light(b, normalize(v_n), normalize(v_v), vec3(0.0, 9999.0, 0.0), vec3(0.0, 1.0, 0.0), 0.55, v_c.a * lit * 4.0 * (1.0 - dim));
	ALBEDO = to_target(ALBEDO, OUTPUT_IS_SRGB);
}
