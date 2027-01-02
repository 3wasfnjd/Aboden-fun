shader_type spatial;
render_mode unshaded, skip_vertex_transform;
#include "madar.gdshaderinc"
// Instanced scenery. The instance matrix is packed (full-precision floats):
//   x = (scale, yaw, birth)  y = (motion, phase, lit)  z = (death, lift, squash)
// Vertex COLOR = colour, UV.x = how much the instance tint applies,
// UV.y = glow when lit, UV2 = (sway weight, spin weight).
uniform float rough = 0.6;
varying vec3 v_units;
varying vec3 v_nunits;
varying vec3 v_n;
varying vec3 v_v;
varying flat vec2 v_lit;
varying vec4 v_col;

void vertex() {
	mat4 m = g_dome_inv * MODEL_MATRIX;
	vec3 o = m[3].xyz;
	float scale = m[0].x, yaw = m[0].y, birth = m[0].z;
	float motion = m[1].x, phase = m[1].y, lit = m[1].z;
	float death = m[2].x, lift = m[2].y, squash = m[2].z;
	float born = clamp((g_now - birth) * 2.6, 0.0, 1.0);
	float pop = born < 1.0 ? 1.0 - pow(1.0 - born, 3.0) + 0.3 * sin(born * 3.14159) : 1.0;
	float gone = clamp((g_now - death) * 4.0, 0.0, 1.0);
	float s = scale * presence(o.xz) * pop * (1.0 - gone * gone);
	vec3 v = VERTEX;
	vec3 n = NORMAL;
	if (motion > 2.5) {                      // spinning parts (mill blades): about local z
		float a = g_now * 0.9 + phase;
		mat2 r = mat2(vec2(cos(a), sin(a)), vec2(-sin(a), cos(a)));
		v.xy = mix(v.xy, r * (v.xy - vec2(0.0, lift)) + vec2(0.0, lift), UV2.y);
		n.xy = mix(n.xy, r * n.xy, UV2.y);
	} else if (motion > 1.5) {               // hover and turn: stars, gifts
		yaw += g_now * 1.5 + phase + gone * 6.0;
		v.y += lift + sin(g_now * 3.0 + phase * 1.7) * 2.2 + gone * 26.0;
	} else {
		v.y += lift;
		float sway = sin(g_now * 1.6 + phase + o.x * 0.02) * 0.035 * motion;
		v.x += sway * v.y * UV2.x;
	}
	v.y *= 1.0 - squash;
	mat2 ry = mat2(vec2(cos(yaw), -sin(yaw)), vec2(sin(yaw), cos(yaw)));
	v.xz = ry * v.xz;
	n.xz = ry * n.xz;
	vec3 u = o + v * s;
	vec3 w = to_world(bend(u));
	vec3 up = hill_normal(o.xz - g_scroll);
	v_nunits = normalize(n + vec3(up.x, 0.0, up.z) * n.y);
	v_units = u;
	v_n = normalize(mat3(g_dome) * v_nunits);
	v_v = CAMERA_POSITION_WORLD - w;
	v_lit = vec2(lit, 0.0);
	float tint = UV.x;
	v_col = vec4(mix(COLOR.rgb, COLOR.rgb * INSTANCE_CUSTOM.rgb, tint), UV.y);
	VERTEX = (VIEW_MATRIX * vec4(w, 1.0)).xyz;
	NORMAL = (VIEW_MATRIX * vec4(v_n, 0.0)).xyz;
}
void fragment() {
	ALBEDO = toy_light(v_col.rgb, normalize(v_n), normalize(v_v), v_units, normalize(v_nunits), rough, v_col.a * (v_lit.x * 5.0));
	ALBEDO = to_target(ALBEDO, OUTPUT_IS_SRGB);
}
