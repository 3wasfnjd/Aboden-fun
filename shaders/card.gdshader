shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_opaque;
// Snow-glass panes: pearl white, softly lit from above, with a slow aurora
// that wakes up under the pointer. style: 0 pane, 1 inset, 2 warm, 3 off, 4 shadow, 5 aurora fill.
uniform vec2 size = vec2(0.4, 0.2);
uniform float radius = 0.03;
uniform int style = 0;
uniform float hot = 0.0;
uniform float fill = 1.0;
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
float sd(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + vec2(1, 1), vec2(127.1, 311.7)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
vec3 aurora(vec2 uv) {
	float a = 0.5 + 0.5 * sin(uv.x * 3.2 + uv.y * 1.7 + TIME * 0.7);
	float b = 0.5 + 0.5 * sin(uv.x * 2.1 - uv.y * 2.6 - TIME * 0.5 + 1.7);
	return mix(mix(vec3(0.30, 0.88, 0.80), vec3(0.36, 0.66, 1.0), a), vec3(0.70, 0.56, 1.0), b * 0.75);
}
void fragment() {
	vec2 p = (UV - 0.5) * size;
	float d = sd(p, size * 0.5, radius);
	float w = max(fwidth(d), 0.00001);
	if (style == 4) {
		d = sd(p, size * 0.5 - 0.03, radius);
		ALBEDO = vec3(0.01, 0.025, 0.06);
		ALPHA = pow(smoothstep(0.030, -0.012, d), 1.6) * 0.34;
	} else {
		float a = smoothstep(w, -w, d);
		if (a < 0.02) discard;
		float deep = -d;
		vec3 c;
		if (style == 2) c = mix(vec3(1.0, 0.76, 0.36), vec3(1.0, 0.47, 0.37), clamp(UV.y * 0.65 + UV.x * 0.35, 0.0, 1.0));
		else if (style == 5) c = aurora(UV) * 0.92;
		else if (style == 1) c = mix(vec3(0.835, 0.905, 0.965), vec3(0.775, 0.862, 0.945), UV.y);
		else if (style == 3) c = mix(vec3(0.80, 0.84, 0.885), vec3(0.755, 0.80, 0.86), UV.y);
		else {
			c = mix(vec3(0.992, 0.998, 1.0), vec3(0.865, 0.925, 0.975), smoothstep(0.0, 1.0, UV.y));
			float frost = smoothstep(0.050, 0.0, deep) * n2(p * 260.0) * n2(p * 90.0 + 7.0);
			c -= frost * vec3(0.16, 0.08, 0.02);
			c = mix(c, aurora(UV), 0.10 * smoothstep(0.45, 1.0, UV.y));
		}
		c += smoothstep(0.0045, 0.0, deep) * (1.0 - UV.y) * 0.22;             // lit upper lip
		c -= smoothstep(0.006, 0.0, deep) * smoothstep(0.55, 1.0, UV.y) * 0.10; // lower lip
		if (style == 0 || style == 1) {
			c = mix(c, aurora(UV) + 0.10, hot * (style == 1 ? 0.85 : 0.42));
			c = mix(c, aurora(UV * 1.6) * 0.9, hot * smoothstep(0.0055, 0.0035, deep));
		} else c += hot * 0.10;
		ALBEDO = lin(clamp(c, 0.0, 1.0));
		if (OUTPUT_IS_SRGB) ALBEDO = clamp(c, 0.0, 1.0);
		ALPHA = a * 0.985;
	}
}
