shader_type spatial;
render_mode unshaded, skip_vertex_transform;
#include "madar.gdshaderinc"
// Free-floating toys: balloons, title lettering, planet buttons.
uniform vec3 tint = vec3(1.0);
uniform float lit = 1.0;
uniform float dim = 0.0;
uniform float frost = 0.0;        // snow settled on top and drifted round the foot
uniform float tall = 100.0;
varying vec3 v_o;
varying float v_up;
varying vec3 v_n;
varying vec3 v_v;
varying vec4 v_c;
void vertex() {
	v_o = VERTEX;
	v_up = NORMAL.y;
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	v_n = normalize(mat3(MODEL_MATRIX) * NORMAL);
	v_v = CAMERA_POSITION_WORLD - w;
	v_c = vec4(mix(COLOR.rgb, COLOR.rgb * tint, UV.x), UV.y);
	VERTEX = (VIEW_MATRIX * vec4(w, 1.0)).xyz;
	NORMAL = (VIEW_MATRIX * vec4(v_n, 0.0)).xyz;
}
void fragment() {
	vec3 b = v_c.rgb;
	float glow = v_c.a;
	if (frost > 0.0) {
		float h = v_o.y / tall;
		float q = v_o.x / tall * 104.0;
		float w = sin(q * 0.31 + 0.6) * 0.45 + sin(q * 0.117 + v_o.z * 0.3 + 1.0) * 0.55 + sin(q * 0.83) * 0.16;
		b = mix(b * 0.62, b * 1.12, smoothstep(0.0, 0.8, h));
		float snow = max(smoothstep(0.45, 0.75, v_up), smoothstep(0.17 + w * 0.045, 0.10 + w * 0.045, h));
		snow = max(snow, smoothstep(0.955 + w * 0.012, 0.975 + w * 0.012, h));
		b = mix(b, vec3(0.80, 0.90, 1.0), snow * frost);
		glow *= 1.0 - snow * frost;
	}
	b = mix(b, vec3(dot(b, vec3(0.3, 0.5, 0.2))) * vec3(0.30, 0.38, 0.55), dim);
	ALBEDO = toy_light(b, normalize(v_n), normalize(v_v), vec3(0.0, 9999.0, 0.0), vec3(0.0, 1.0, 0.0), 0.55, glow * lit * 4.0 * (1.0 - dim));
	ALBEDO = to_target(ALBEDO, OUTPUT_IS_SRGB);
}
