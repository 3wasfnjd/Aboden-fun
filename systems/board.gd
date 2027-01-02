class_name Board
extends Node3D
## Floating panes of frosted ice: HUD line, menus and the seven-planet orbit.
## Sizes are metres so text stays readable at any world scale.

signal chosen(id: String)

class Item:
	var id: String
	var node: Node3D
	var mat: ShaderMaterial
	var size: Vector2
	var round_ := 0.0
	var on := true
	var hot := 0.0

var items: Array[Item] = []
var hover := ""
var width := 0.56
var content: Node3D
var planet_meshes := {}
var _t := 0.0
var _open := 0.0

func _ready() -> void:
	content = Node3D.new(); add_child(content)

func clear() -> void:
	items.clear(); hover = ""; _open = 0.0
	for c in content.get_children(): c.queue_free()

static func write(parent: Node, text: String, at: Vector3, height: float, col := Color("#fff4d6"), wrap := 0.0) -> Label3D:
	var l := Label3D.new()
	l.font = Models.font(); l.font_size = 72; l.pixel_size = height / 72.0; l.outline_size = 0; l.modulate = col
	l.text = text; l.position = at; l.double_sided = false; l.render_priority = 12; l.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	if wrap > 0.0: l.width = wrap / l.pixel_size; l.autowrap_mode = TextServer.AUTOWRAP_WORD; l.line_spacing = 6
	parent.add_child(l); return l

static func card(parent: Node, size: Vector2, at: Vector3, style := "pane", radius := 0.03) -> ShaderMaterial:
	var m := MeshInstance3D.new(); var q := QuadMesh.new(); q.size = size; m.mesh = q; m.position = at
	var s := ShaderMaterial.new(); s.shader = load("res://shaders/card.gdshader"); s.set_shader_parameter("size", size); s.set_shader_parameter("radius", minf(radius, size.y * 0.5))
	s.render_priority = 10
	match style:
		"gold": s.set_shader_parameter("top", Color("#ffe6a6")); s.set_shader_parameter("bottom", Color("#ffb845")); s.set_shader_parameter("rim", Color("#fff8dd"))
		"button": s.set_shader_parameter("top", Color("#31609c")); s.set_shader_parameter("bottom", Color("#1b3c70"))
		"off": s.set_shader_parameter("top", Color("#2a3850")); s.set_shader_parameter("bottom", Color("#202b40")); s.set_shader_parameter("rim", Color("#50617c"))
		"pane": s.set_shader_parameter("top", Color("#173a68")); s.set_shader_parameter("bottom", Color("#0a1c3d"))
	m.material_override = s; parent.add_child(m); return s

func button(id: String, text: String, at: Vector2, size: Vector2, style := "button") -> void:
	var n := Node3D.new(); n.position = Vector3(at.x, at.y, 0.008); content.add_child(n)
	var it := Item.new(); it.id = id; it.node = n; it.size = size; it.on = style != "off"
	it.mat = card(n, size, Vector3.ZERO, style, 0.026); it.mat.render_priority = 11
	write(n, text, Vector3(0, 0, 0.004), minf(size.y * 0.56, 0.032), Color("#15294a") if style == "gold" else (Color("#8796ac") if style == "off" else Color("#fff4d6")))
	items.append(it)

## rows: arrays of [id, label, style]; laid out top to bottom.
func menu(title: String, body: String, rows: Array, body_h := 0.0) -> void:
	clear()
	var rh := 0.066
	var h := 0.05 + (0.06 if title != "" else 0.0) + body_h + rows.size() * rh
	card(content, Vector2(width, h), Vector3.ZERO)
	var y := h * 0.5 - 0.025
	if title != "": write(content, title, Vector3(0, y - 0.027, 0.005), 0.040, Color("#ffd983")); y -= 0.06
	if body != "": write(content, body, Vector3(0, y - body_h * 0.5, 0.005), 0.022, Color("#eaf4ff"), width - 0.07)
	y -= body_h
	for r in rows:
		var n: int = r.size(); var w := (width - 0.05 - 0.012 * (n - 1)) / n
		for i in n: button(r[i][0], r[i][1], Vector2((width - 0.05) * 0.5 - w * 0.5 - i * (w + 0.012), y - rh * 0.5), Vector2(w, 0.056), r[i][2] if r[i].size() > 2 else "button")
		y -= rh

## Seven little worlds on an arc; the unlocked ones are bright.
func orbit() -> void:
	clear()
	write(content, "رحلة الشرارة", Vector3(0, 0.235, 0), 0.046, Color("#ffd983")).outline_size = 18
	for i in 7:
		var x := 0.335 - i * 0.1117
		var at := Vector3(x, 0.10 - 0.05 * cos(x * 5.0) + (0.045 if i % 2 else 0.0), 0.02 + 0.10 * (1.0 - cos(x * 2.2)))
		var n := Node3D.new(); n.position = at; content.add_child(n)
		var m := MeshInstance3D.new()
		if not planet_meshes.has(i): planet_meshes[i] = Models.planet(i)
		m.mesh = planet_meshes[i]; m.scale = Vector3.ONE * 0.00122
		var s := ShaderMaterial.new(); s.shader = load("res://shaders/mini.gdshader"); m.material_override = s; n.add_child(m)
		var open: bool = i < SaveData.d.unlocked
		s.set_shader_parameter("dim", 0.0 if open else 0.6)
		var medal := int(SaveData.d.medals[i])
		for k in 3:
			var st := MeshInstance3D.new(); st.mesh = _star_mesh(); st.scale = Vector3.ONE * 0.00085; st.position = Vector3((1 - k) * 0.021, -0.053 - (0.004 if k == 1 else 0.0), 0.02)
			var sm := ShaderMaterial.new(); sm.shader = s.shader; sm.set_shader_parameter("dim", 0.0 if k < medal else 0.9); st.material_override = sm; n.add_child(st)
		var it := Item.new(); it.id = "stage%d" % i; it.node = n; it.round_ = 0.05; it.mat = s; it.on = open; items.append(it)
	var pane := Node3D.new(); pane.position = Vector3(0, -0.125, 0); content.add_child(pane)
	card(pane, Vector2(0.56, 0.115), Vector3.ZERO)
	var nl := write(pane, "اختر عالمًا", Vector3(0, 0.022, 0.005), 0.034, Color("#ffd983")); nl.name = "N"
	var tl := write(pane, "كل عالم تحدٍّ مختلف • ثلاث نجوم للأسرع", Vector3(0, -0.025, 0.005), 0.021, Color("#eaf4ff"), 0.52); tl.name = "T"
	pane.name = "Info"
	button("home", "رجوع", Vector2(0, -0.222), Vector2(0.2, 0.052))

var _sm: ArrayMesh
func _star_mesh() -> ArrayMesh:
	if _sm == null: _sm = Models.star()
	return _sm

## Ray in global space; returns {id, at, dist} for the nearest item or the pane.
func hit(from: Vector3, dir: Vector3) -> Dictionary:
	if not visible or _open < 0.6: return {}
	var inv := content.global_transform.affine_inverse()
	var o := inv * from; var d := (inv.basis * dir)
	var best := {}
	for it in items:
		var p := it.node.position
		var k := -1.0
		if it.round_ > 0.0:
			k = (p - o).dot(d) / d.length_squared()
			if k < 0.0 or (o + d * k).distance_to(p) > it.round_: continue
		else:
			if absf(d.z) < 1e-5: continue
			k = (p.z - o.z) / d.z
			var q := o + d * k
			if k < 0.0 or absf(q.x - p.x) > it.size.x * 0.5 or absf(q.y - p.y) > it.size.y * 0.5: continue
		if best.is_empty() or k < best.k: best = {"id": it.id if it.on else "", "k": k, "at": content.global_transform * (o + d * k)}
	return best

func update(dt: float) -> void:
	_t += dt; _open = minf(1.0, _open + dt * 4.0)
	var e := 1.0 + 0.5 * pow(_open - 1.0, 3) + 0.35 * pow(_open - 1.0, 2) if _open < 1.0 else 1.0
	content.scale = Vector3.ONE * maxf(0.01, e * smoothstep(0.0, 0.35, _open))
	for it in items:
		it.hot = move_toward(it.hot, 1.0 if it.id == hover and hover != "" else 0.0, dt * 8.0)
		it.node.scale = Vector3.ONE * (1.0 + 0.05 * it.hot) if it.round_ == 0.0 else Vector3.ONE * (1.0 + 0.24 * it.hot)
		if it.round_ > 0.0:
			(it.node.get_child(0) as Node3D).basis = Basis(Vector3.RIGHT, 0.34) * Basis(Vector3.UP, _t * (0.25 + it.hot * 0.9) + it.node.position.x * 9.0) * Basis.from_scale(Vector3.ONE * 0.00130)
			it.node.position.y += sin(_t * 1.3 + it.node.position.x * 14.0) * 0.00006
			for k in range(1, 4): (it.node.get_child(k) as Node3D).rotation.y = sin(_t * 1.6 + k) * 0.4
		else: it.mat.set_shader_parameter("hot", it.hot)
	var info := content.get_node_or_null("Info")
	if info and hover.begins_with("stage"):
		var w: Dictionary = Worlds.LIST[int(hover.substr(5))]
		info.get_node("N").text = w.name + " • " + w.goal; info.get_node("T").text = w.tip

# --- HUD line ---------------------------------------------------------------
var hud_l: Label3D
var hud_r: Label3D
var hud_m: Label3D
var hud_bar: MeshInstance3D
func hud() -> void:
	clear()
	card(content, Vector2(0.56, 0.122), Vector3.ZERO, "pane", 0.036)
	hud_r = write(content, "", Vector3(0.16, 0.025, 0.005), 0.042, Color("#ffd983"))
	hud_l = write(content, "", Vector3(-0.17, 0.025, 0.005), 0.040, Color("#ff9d8f"))
	hud_m = write(content, "", Vector3(0, -0.023, 0.005), 0.0265, Color("#eaf4ff"))
	hud_bar = MeshInstance3D.new(); var q := QuadMesh.new(); q.size = Vector2(1, 0.004); hud_bar.mesh = q
	var m := StandardMaterial3D.new(); m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; m.albedo_color = Color("#ffb845"); m.render_priority = 11; m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	hud_bar.material_override = m; hud_bar.position = Vector3(0, -0.049, 0.005); content.add_child(hud_bar)

func set_hud(right: String, left: String, middle: String, fill: float) -> void:
	if hud_r == null or not is_instance_valid(hud_r): return
	if hud_r.text != right: hud_r.text = right
	if hud_l.text != left: hud_l.text = left
	if hud_m.text != middle: hud_m.text = middle
	var w := clampf(fill, 0.0, 1.0) * 0.48
	hud_bar.visible = w > 0.004; hud_bar.scale.x = maxf(w, 0.001); hud_bar.position.x = 0.24 - w * 0.5
