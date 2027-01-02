shader_type spatial;
render_mode unshaded, skip_vertex_transform, cull_disabled, depth_draw_never, shadows_disabled;
#include "madar.gdshaderinc"
// One quad per step of the skater, mitred to the previous one:
// x = (dir.x, dir.z, half length), y = (birth, hue, combo), z = (distance, previous dir).
uniform float closed_at = -9.0;
uniform vec3 loop = vec3(-99.0, -98.0, -99.0);   // first birth, last birth, moment it closed
uniform int style = 0;
uniform vec3 col_a = vec3(1.0, 0.45, 0.1);
uniform vec3 col_b = vec3(1.0, 0.15, 0.2);
uniform sampler2D ice_tex : filter_linear_mipmap, repeat_enable;
varying vec2 v_q;
varying vec4 v_m;      // alpha, distance, hue, age
varying vec2 v_f;      // loop flash, combo
vec3 hue(float h) { return pow(clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0), vec3(0.8)); }
// The living part: a low curtain of light that stands up out of the cut.
uniform float tall = 16.0;
const float LIFE = 4.6;
void vertex() {
	mat4 m = g_dome_inv * MODEL_MATRIX;
	vec3 o = m[3].xyz;
	float t0 = m[1].x - (VERTEX.x < 0.0 ? m[0].z * 0.0135 : 0.0);
	float old = g_now - t0;
	float inloop = step(loop.x, m[1].x) * step(m[1].x, loop.y);
	float lt = g_now - loop.z;
	float u = (m[1].x - loop.x) / max(loop.y - loop.x, 0.01);
	float surge = inloop * step(0.0, lt) * smoothstep(0.0, 0.12, lt * 1.5 - u) * exp(-max(lt - u / 1.5, 0.0) * 2.1);
	float k = clamp(1.0 - old / LIFE, 0.0, 1.0);
	float h = tall * (1.0 + 0.55 * m[1].z) * smoothstep(0.0, 0.28, old) * pow(k, 1.2) + tall * 2.0 * surge;
	float show = (1.0 - smoothstep(g_vis - 48.0, g_vis - 30.0, length(o.xz - g_scroll))) * smoothstep(0.0, 1.0, h);
	// decided per step, never per corner, or a half-hidden quad would streak to the eye
	float whole = g_now - m[1].x;
	bool live = whole >= 0.0 && (whole < LIFE || (inloop > 0.5 && lt < 4.0));
	vec2 d = m[0].xy;
	float y = VERTEX.z * 0.5 + 0.5;
	float dist = m[2].x + VERTEX.x * m[0].z;
	vec2 p = o.xz + d * VERTEX.x * m[0].z + vec2(-d.y, d.x) * sin(dist * 0.07 + g_now * 2.3) * 3.2 * y * y;
	v_q = vec2(VERTEX.x, y);
	v_f = vec2(surge, m[1].z);
	v_m = vec4(show * smoothstep(0.0, 0.3, max(k, surge)), dist, m[1].y, old);
	VERTEX = (VIEW_MATRIX * vec4(to_world(bend(vec3(p.x, 0.5 + y * h, p.y))), 1.0)).xyz;
	if (!live) VERTEX = vec3(0.0, 0.0, 9.0);
}
float n(vec2 p) { return texture(ice_tex, p).b; }
void fragment() {
	float d = v_m.y, h = v_q.y, t = g_now, a = 0.0;
	vec3 c = mix(col_a, col_b, h);
	if (style == 0) {                              // ember: tongues of flame
		float f = n(vec2(d / 95.0, h * 0.10 - t * 0.33)) * 0.75 + n(vec2(d / 37.0 + 0.3, h * 0.16 - t * 0.55)) * 0.6;
		a = smoothstep(0.0, 0.22, f * 1.25 - 0.25 - h * 0.85);
		c = mix(vec3(1.0, 0.86, 0.36), c, smoothstep(0.0, 0.5, h + 0.35 - f * 0.3));
	} else if (style == 1) {                       // frost: a hedge of ice needles
		float i = floor(d / 5.0), f = abs(fract(d / 5.0) - 0.5) * 2.0;
		float r = fract(sin(i * 91.7) * 4375.5);
		a = smoothstep(0.02, -0.02, h - (0.35 + 0.65 * r) * (1.0 - f)) * (0.55 + 0.4 * h);
		c = mix(col_a, vec3(0.95, 1.0, 1.0), 0.35 + 0.65 * step(0.5, fract(d / 5.0))) + 0.5 * pow(0.5 + 0.5 * sin(t * 5.0 + r * 40.0), 12.0);
	} else if (style == 2) {                       // petals: a soft breathing veil
		a = pow(1.0 - h, 1.3) * (0.50 + 0.60 * n(vec2(d / 120.0 - t * 0.07, h * 0.2)));
	} else if (style == 3) {                       // stardust: fine vertical rays
		float r = n(vec2(d / 46.0, t * 0.04));
		a = pow(1.0 - h, 1.4) * smoothstep(0.35, 0.8, r + 0.18 * sin(d * 0.9 + t * 3.0));
		c += 0.25 * (1.0 - h);
	} else if (style == 4) {                       // aurora: tall waving folds
		float r = 0.45 + 0.55 * sin(d * 0.16 + sin(d * 0.05 + t) * 2.5 + t * 1.3);
		a = smoothstep(0.0, 0.10, h) * pow(1.0 - h, 1.3) * (0.30 + 0.70 * r);
	} else {                                       // lightning: two restless arcs
		float q = floor(t * 16.0);
		float w1 = 0.38 + 0.55 * (n(vec2(d / 52.0, q * 0.137)) - 0.5) * 2.0, w2 = 0.55 + 0.6 * (n(vec2(d / 33.0 + 0.5, q * 0.211)) - 0.5) * 2.0;
		float l = smoothstep(0.075, 0.0, abs(h - w1)) + 0.8 * smoothstep(0.05, 0.0, abs(h - w2));
		float g = 0.35 * smoothstep(0.38, 0.0, abs(h - w1));
		a = (l + g) * step(0.16, fract(sin(floor(d / 30.0) * 7.0 + q) * 91.0));
		c = mix(c, vec3(1.0), clamp(l, 0.0, 1.0) * 0.8);
	}
	if (v_m.z >= 0.0) c = hue(d / 150.0 - t * 0.35 + h * 0.25);
	c += v_f.x * (1.0 - h) * 0.55;
	a = clamp(a + v_f.x * pow(1.0 - h, 1.5) * 0.7, 0.0, 1.0);
	ALBEDO = to_target(c, OUTPUT_IS_SRGB);
	ALPHA = a * v_m.x * (0.80 + 0.2 * v_f.y);
}
