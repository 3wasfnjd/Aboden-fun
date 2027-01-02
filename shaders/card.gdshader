shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_opaque;
// A pane of frosted night ice: rounded card with a lit rim. Opaque enough to
// read over any living room.
uniform vec2 size = vec2(0.4, 0.2);
uniform float radius = 0.03;
uniform vec3 top : source_color = vec3(0.10, 0.22, 0.42);
uniform vec3 bottom : source_color = vec3(0.03, 0.08, 0.20);
uniform vec3 rim : source_color = vec3(0.62, 0.86, 1.0);
uniform float hot = 0.0;
uniform float alpha = 1.0;
void fragment() {
	vec2 p = (UV - 0.5) * size;
	vec2 q = abs(p) - size * 0.5 + radius;
	float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
	float w = fwidth(d);
	float a = smoothstep(w, -w, d);
	if (a < 0.02) discard;
	vec3 c = mix(top, bottom, UV.y);
	float sweep = smoothstep(0.5, 0.0, abs(UV.x - 0.18 - UV.y * 0.35) * 5.0) * 0.06;
	c += sweep + hot * rim * 0.16;
	float line = smoothstep(0.0022 + w, 0.0022 - w, abs(d + 0.0030));
	c = mix(c, rim, line * (0.45 + 0.55 * hot));
	ALBEDO = c;
	ALPHA = a * alpha;
}
