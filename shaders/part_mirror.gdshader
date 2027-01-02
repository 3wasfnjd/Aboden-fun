shader_type spatial;
render_mode unshaded, skip_vertex_transform, cull_disabled, depth_draw_never, shadows_disabled;
#include "madar.gdshaderinc"
// Skater, owl and other fully posed parts: ordinary instance transforms in
// world units. INSTANCE_CUSTOM = (rough, metal, glow, -). `flap` drives wings.
uniform float flap = 0.0;
const bool mirror = true;
uniform vec2 ground = vec2(0.0);
varying vec3 v_units;
varying vec3 v_nunits;
varying vec3 v_n;
varying vec3 v_v;
varying vec4 v_mat;
varying vec3 v_col;

void vertex() {
	mat4 m = g_dome_inv * MODEL_MATRIX;
	vec3 v = VERTEX;
	if (flap != 0.0) {
		float span = abs(v.z);
		float a = flap * (0.55 + span * 0.028) * sign(v.z);
		float c = cos(a), s = sin(a);
		v.yz = vec2(v.y * c + v.z * s, v.z * c - v.y * s);
	}
	vec3 u = (m * vec4(v, 1.0)).xyz;
	mat3 b = mat3(m);
	vec3 n = normalize(b * (NORMAL / vec3(dot(b[0], b[0]), dot(b[1], b[1]), dot(b[2], b[2]))));
	float g = clamp(g_grow * 3.0 - 1.6, 0.0, 1.0);
	u = vec3(ground.x, 0.0, ground.y) + (u - vec3(ground.x, 0.0, ground.y)) * g;
	v_units = u;
	v_nunits = n;
	vec3 w = to_world(bend(u));
	v_n = normalize(mat3(g_dome) * n);
	v_v = CAMERA_POSITION_WORLD - w;
	v_mat = INSTANCE_CUSTOM;
	v_col = COLOR.rgb;
	if (mirror) {
		// A reflection drawn as an image on the ice: mirror the point, then slide
		// it along the eye ray to just above the surface (keeps occlusion right).
		vec3 p = bend(vec3(u.x, -u.y, u.z));
		vec3 base = bend(vec3(ground.x, 0.0, ground.y));
		vec3 up = hill_normal(ground - g_scroll);
		vec3 eye = (g_dome_inv * vec4(CAMERA_POSITION_WORLD, 1.0)).xyz;
		float he = dot(eye - base, up), hp = dot(p - base, up);
		float keep = 0.5 + 0.012 * clamp(60.0 - u.y, 0.0, 60.0);
		float k = clamp((he - keep) / max(he - hp, 1.0), 0.0, 1.0);
		w = to_world(mix(eye, p, k));
	}
	VERTEX = (VIEW_MATRIX * vec4(w, 1.0)).xyz;
	NORMAL = (VIEW_MATRIX * vec4(v_n, 0.0)).xyz;
}
void fragment() {
	vec3 c = toy_light(v_col, normalize(v_n), normalize(v_v), v_units, normalize(v_nunits), v_mat.x, v_mat.z * 3.0);
	ALBEDO = c * vec3(0.7, 0.9, 1.0);
	ALPHA = 0.30 * exp(-max(v_units.y, 0.0) * 0.022);
	ALBEDO = to_target(ALBEDO, OUTPUT_IS_SRGB);
}
