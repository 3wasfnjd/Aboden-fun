class_name Board
extends Node3D
## Menus and the guidance line: panes of snow-glass with real little models
## on them. Sizes are metres, so text stays readable at any world scale.
## Every layout is written start-to-end and mirrors itself for Arabic.

const NAVY := Color("#17335f")
const SOFT := Color("#4d6a92")
const WARM := Color("#f0674a")
const WHITE := Color("#ffffff")
const ICON := {"settings": 0xe8b8, "help": 0xe887, "home": 0xe88a, "replay": 0xe042, "play": 0xe037, "sfx": 0xe050, "music": 0xe405, "haptics": 0xe62d, "move": 0xe55f, "hat": 0xf19e,
	"lock": 0xe897, "heart": 0xe87d, "star": 0xe838, "timer": 0xe425, "heart_o": 0xe87e, "party": 0xea65, "world": 0xe80b, "scan": 0xe9fe, "check": 0xe5ca, "lang": 0xe8e2, "hand": 0xe913}

class Item:
	var id: String
	var node: Node3D
	var mat: ShaderMaterial
	var size: Vector2
	var round_ := 0.0
	var on := true
	var hot := 0.0
	var model: Node3D
	var rest := Vector3.ZERO
	var spin := 0.4

var items: Array[Item] = []
var hover := ""
var content: Node3D
var _meshes := {}
var _t := 0.0
var _open := 0.0
var _pops: Array = []
var _info := ""

func _ready() -> void:
	content = Node3D.new(); add_child(content)

func clear() -> void:
	items.clear(); hover = ""; _open = 0.0; _pops = []; _info = ""; hud_num = null
	for c in content.get_children(): content.remove_child(c); c.queue_free()

# --- pieces ------------------------------------------------------------------

static func pane(parent: Node, size: Vector2, at: Vector3, style := 0, radius := 0.03, shadow := false, prio := 10) -> ShaderMaterial:
	if shadow: pane(parent, size + Vector2(0.06, 0.06), at + Vector3(0, -0.012, -0.004), 4, radius, false, prio - 1)
	var m := MeshInstance3D.new(); var q := QuadMesh.new(); q.size = size; m.mesh = q; m.position = at
	var s := ShaderMaterial.new(); s.shader = load("res://shaders/card.gdshader"); s.render_priority = prio
	s.set_shader_parameter("size", size); s.set_shader_parameter("radius", minf(radius, minf(size.x, size.y) * 0.5)); s.set_shader_parameter("style", style)
	m.material_override = s; parent.add_child(m); return s

## align: -1 start edge, 0 centre, 1 end edge (already mirrored by the caller's x).
static func write(parent: Node, text: String, at: Vector3, height: float, col := NAVY, align := 0, wrap := 0.0, heavy := false) -> Label3D:
	var l := Label3D.new()
	l.font = Models.font(800 if heavy else 600); l.font_size = 64; l.pixel_size = height / 64.0; l.outline_size = 0; l.modulate = col
	l.text = text; l.position = at; l.double_sided = false; l.render_priority = 14; l.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	if align != 0: l.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT if align * Lang.dir() < 0.0 else HORIZONTAL_ALIGNMENT_RIGHT
	if wrap > 0.0:
		l.width = wrap / l.pixel_size; l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	parent.add_child(l); return l

static func fit(text: String, height: float, room: float, heavy := false) -> float:
	return minf(height, room / maxf(0.01, Models.font(800 if heavy else 600).get_string_size(text, 0, -1, 64).x / 64.0))

static func icon(parent: Node, name_: String, at: Vector3, height: float, col := NAVY) -> Label3D:
	var l := Label3D.new(); l.font = Models.icons(); l.font_size = 64; l.pixel_size = height / 64.0; l.outline_size = 0; l.modulate = col
	l.text = String.chr(ICON[name_]); l.position = at; l.double_sided = false; l.render_priority = 14; parent.add_child(l); return l

func _item(id: String, at: Vector3, size: Vector2, on := true) -> Item:
	var it := Item.new(); it.id = id; it.size = size; it.on = on; it.rest = at
	it.node = Node3D.new(); it.node.position = at; content.add_child(it.node); items.append(it); return it

func pill(id: String, label: String, ic: String, at: Vector2, size: Vector2, style := 1) -> Item:
	var it := _item(id, Vector3(at.x, at.y, 0.010), size, style != 3)
	it.mat = pane(it.node, size, Vector3.ZERO, style, size.y * 0.5, style == 2, 12)
	var col := WHITE if style == 2 else (Color("#8a99ad") if style == 3 else NAVY)
	var h := size.y * 0.46
	var w: float = Models.font(600).get_string_size(label, 0, -1, 64).x / 64.0 * h
	var gap := h * 1.35 if ic != "" else 0.0
	var fit := minf(1.0, (size.x - size.y * 0.7) / (w + gap))
	h *= fit; w *= fit; gap *= fit
	if ic != "":
		var g := icon(it.node, ic, Vector3(-Lang.dir() * (w * 0.5 + gap * 0.5 - h * 0.02), 0, 0.004), h * 1.15, col)
		if ic == "play" and Lang.ar(): g.rotation.z = PI        # forwards is leftwards in Arabic
	write(it.node, label, Vector3(Lang.dir() * gap * 0.5, 0.0, 0.004), h, col)
	return it

func disc(id: String, label: String, ic: String, at: Vector2, r := 0.027, glyph := "") -> Item:
	var it := _item(id, Vector3(at.x, at.y, 0.010), Vector2(r * 2.3, r * 2.0 + 0.022))
	it.mat = pane(it.node, Vector2(r, r) * 2.0, Vector3.ZERO, 1, r, false, 12)
	if glyph != "": write(it.node, glyph, Vector3(0, 0, 0.004), r * 0.86, NAVY, 0, 0.0, true)
	else: icon(it.node, ic, Vector3(0, 0, 0.004), r * 1.12)
	if label != "": write(it.node, label, Vector3(0, -r - 0.013, 0.004), fit(label, 0.0152, 0.072), NAVY)
	return it

func _mesh(key: String, make: Callable) -> ArrayMesh:
	if not _meshes.has(key): _meshes[key] = make.call()
	return _meshes[key]

func model(parent: Node, mesh: Mesh, at: Vector3, scale_: float, dim := 0.0, tint := Color.WHITE, frost := 0.0) -> Node3D:
	var hold := Node3D.new(); hold.position = at; parent.add_child(hold)
	var m := MeshInstance3D.new(); m.mesh = mesh; m.scale = Vector3.ONE * scale_; hold.add_child(m)
	var s := ShaderMaterial.new(); s.shader = load("res://shaders/mini.gdshader"); s.set_shader_parameter("dim", dim); s.set_shader_parameter("tint", Vector3(tint.r, tint.g, tint.b)); s.set_shader_parameter("frost", frost); s.set_shader_parameter("lit", 1.4)
	m.material_override = s; return hold

func tile(id: String, label: String, sub: String, at: Vector3, size: Vector2, mesh: Mesh, scale_: float, drop := 0.0, warm := false, yaw := 0.0) -> Item:
	var it := _item(id, at, size); it.node.rotation.y = yaw
	it.mat = pane(it.node, size, Vector3.ZERO, 0, 0.026, true)
	pane(it.node, Vector2(size.x - 0.018, size.y * 0.60), Vector3(0, size.y * 0.165, 0.002), 2 if warm else 5, 0.018, false, 11)
	it.model = model(it.node, mesh, Vector3(0, size.y * 0.165 - drop, 0.030), scale_)
	var h := minf(0.0225, (size.x - 0.02) / maxf(0.01, Models.font(800).get_string_size(label, 0, -1, 64).x / 64.0))
	write(it.node, label, Vector3(0, -size.y * 0.262, 0.004), h, NAVY, 0, 0.0, true)
	write(it.node, sub, Vector3(0, -size.y * 0.395, 0.004), 0.0155, SOFT)
	return it

# --- screens -----------------------------------------------------------------

func home(lit: bool, best: int) -> void:
	clear()
	var d := Lang.dir()
	tile("adventure", Lang.t("المغامرة"), Lang.t("سبعة عوالم"), Vector3(-d * 0.243, 0.0, 0.040), Vector2(0.170, 0.205), _mesh("islet2", Models.planet.bind(2)), 0.00158, 0.004, true, d * 0.20)
	tile("night", Lang.t("ليلة ٢٠٢٧"), Lang.t("٢٦ نجمة"), Vector3(-d * 0.078, 0, 0.006), Vector2(0.142, 0.190), _mesh("27", Models.text.bind("27", 90.0, 22.0, "#ffe9a8", "#e08a2c", 800, 0.0, 0.10)), 0.00075, 0.036, false, d * 0.07)
	tile("free", Lang.t("تزلّج حر"), Lang.t("بلا خسارة"), Vector3(d * 0.074, 0, 0.006), Vector2(0.142, 0.190), _mesh("skate", Models.skate), 0.0021, 0.033, false, -d * 0.07)
	tile("challenge", Lang.t("تحدي ٢٠٢٧"), Lang.f("أفضل %s", [best]), Vector3(d * 0.225, 0, 0.030), Vector2(0.142, 0.190), _mesh("star", Models.star), 0.0036, 0.0, false, -d * 0.18)
	var row := [["style", "مظهري", "hat"], ["settings", "الإعدادات", "settings"], ["help", "التحكم", "help"], ["lang", "", ""]]
	if lit: row.insert(0, ["show", "الاحتفال", "party"])
	var w := row.size() * 0.078 + 0.03
	pane(content, Vector2(w, 0.098), Vector3(0, -0.166, 0.02), 0, 0.034, true)
	for i in row.size():
		var x := -d * (row.size() - 1) * 0.039 + d * i * 0.078
		var it := disc(row[i][0], Lang.t(row[i][1]) if row[i][1] != "" else Lang.t("English"), row[i][2], Vector2(x, -0.155), 0.0255, ("En" if Lang.ar() else "ع") if row[i][0] == "lang" else "")
		it.rest.z = 0.028; it.node.position.z = 0.028

## Header, optional drawing, one warm action and a row of round buttons.
func dialog(title: String, sub: String, main: Array, discs: Array, stars := -1) -> void:
	clear()
	var d := Lang.dir()
	var w := maxf(0.36, discs.size() * 0.088 + 0.05)
	var h := 0.070 + (0.034 if sub != "" else 0.0) + 0.070 + 0.092 + (0.085 if stars >= 0 else 0.0)
	pane(content, Vector2(w, h), Vector3.ZERO, 0, 0.036, true)
	var y := h * 0.5 - 0.040
	if stars >= 0:
		for k in 3:
			var s := model(content, _mesh("star", Models.star), Vector3((k - 1) * d * 0.082, y - 0.018 + (0.012 if k == 1 else 0.0), 0.022), 0.0031 if k == 1 else 0.0026, 0.0 if k < stars else 0.8)
			s.scale = Vector3.ZERO; _pops.append([s, 0.25 + k * 0.22, k < stars])
		y -= 0.085
	var th := minf(0.034, (w - 0.05) / maxf(0.01, Models.font(800).get_string_size(title, 0, -1, 64).x / 64.0))
	write(content, title, Vector3(0, y, 0.006), th, NAVY, 0, 0.0, true); y -= 0.034
	if sub != "": write(content, sub, Vector3(0, y - 0.004, 0.006), 0.0195, SOFT); y -= 0.034
	pill(main[0], Lang.t(main[1]), main[2], Vector2(0, y - 0.030), Vector2(w - 0.07, 0.054), 2); y -= 0.070
	for i in discs.size():
		disc(discs[i][0], Lang.t(discs[i][1]), discs[i][2], Vector2(-d * (discs.size() - 1) * 0.044 + d * i * 0.088, y - 0.032), 0.0255)

func settings() -> void:
	clear()
	var d := Lang.dir(); var w := 0.42; var h := 0.438
	pane(content, Vector2(w, h), Vector3.ZERO, 0, 0.036, true)
	write(content, Lang.t("الإعدادات"), Vector3(0, h * 0.5 - 0.040, 0.006), 0.034, NAVY, 0, 0.0, true)
	var y := h * 0.5 - 0.098
	for r in [["music", "الموسيقى"], ["sfx", "المؤثرات"], ["haptics", "الاهتزاز"]]:
		var it := _item(r[0], Vector3(0, y, 0.008), Vector2(w - 0.05, 0.050))
		it.mat = pane(it.node, it.size, Vector3.ZERO, 1, 0.018, false, 12)
		icon(it.node, r[0], Vector3(-d * (w * 0.5 - 0.052), 0, 0.004), 0.025); write(it.node, Lang.t(r[1]), Vector3(-d * (w * 0.5 - 0.078), 0, 0.004), 0.0225, NAVY, -1)
		var on: bool = SaveData.d[r[0]]
		pane(it.node, Vector2(0.058, 0.030), Vector3(d * (w * 0.5 - 0.064), 0, 0.002), 2 if on else 3, 0.015, false, 13)
		pane(it.node, Vector2(0.0235, 0.0235), Vector3(d * (w * 0.5 - 0.064 + (0.0138 if on else -0.0138)), 0, 0.004), 0, 0.012, false, 14)
		y -= 0.057
	pill("lang", Lang.t("اللغة") + ":  " + Lang.t("English"), "lang", Vector2(0, y), Vector2(w - 0.05, 0.050)); y -= 0.057
	pill("move", Lang.t("غيّر المكان"), "move", Vector2(-d * 0.095, y), Vector2(0.18, 0.050)); pill("scan", Lang.t("امسح الغرفة"), "scan", Vector2(d * 0.095, y), Vector2(0.18, 0.050)); y -= 0.058
	pill("back", Lang.t("تم"), "check", Vector2(0, y), Vector2(0.20, 0.050), 2)

func controls() -> void:
	clear()
	var d := Lang.dir(); var w := 0.50; var h := 0.440
	pane(content, Vector2(w, h), Vector3.ZERO, 0, 0.036, true)
	write(content, Lang.t("التحكم"), Vector3(0, h * 0.5 - 0.040, 0.006), 0.034, NAVY, 0, 0.0, true)
	var y := h * 0.5 - 0.094
	for r in [["العصا", "توجيه المتزلج"], ["الزناد", "أشّر على الجليد فيتبعك"], ["A / X", "قفز"], ["القبضة", "انقل العالم إلى سطح آخر"], ["القبضتان", "تكبير وتصغير وتدوير"], ["☰", "استراحة وقائمة"]]:
		_key_row(content, r[0], r[1], Vector3(0, y, 0.006), w); y -= 0.047
	pill("back", Lang.t("تم"), "check", Vector2(0, y - 0.006), Vector2(0.20, 0.050), 2)

func _key_row(parent: Node, key: String, text: String, at: Vector3, w: float) -> void:
	var d := Lang.dir()
	var x := -d * (w * 0.5 - 0.088)
	pane(parent, Vector2(0.126, 0.037), at + Vector3(x, 0, 0), 5, 0.013, false, 12)
	if key == "☰":
		for k in 3: pane(parent, Vector2(0.022, 0.0032), at + Vector3(x, (k - 1) * 0.0068, 0.003), 0, 0.0016, false, 13)
	else: write(parent, Lang.t(key), at + Vector3(x, 0, 0.004), 0.0195, WHITE, 0, 0.0, true)
	write(parent, Lang.t(text), at + Vector3(-d * (w * 0.5 - 0.168), 0, 0.004), fit(Lang.t(text), 0.0195, w - 0.195), NAVY, -1)

## A hero with the bird that flies along, standing in front of a tile.
func _duo(it: Item, who: String, at: Vector3, k: float) -> void:
	var st: Array = Worlds.suit(SaveData.d.skin, who)
	var hold := Node3D.new(); hold.position = at; it.node.add_child(hold); it.model = hold; it.spin = 0.35
	for e in [[who, Vector3.ZERO, 1.0, 0.0], [Skater.CAST[who], Vector3(-Lang.dir() * 15.0, 34.0, 6.0), 0.50, 0.25]]:
		var m := MeshInstance3D.new(); m.mesh = _mesh("still_" + e[0], Puppet.still.bind(e[0]))
		m.transform = Transform3D(Basis(Vector3.UP, -PI / 2 + e[3]) * Basis.from_scale(Vector3.ONE * k * e[2]), e[1] * k)
		var s := ShaderMaterial.new(); s.shader = load("res://shaders/hero_still.gdshader")
		var a := Worlds.lin(st[1]); var b := Worlds.lin(st[2]); s.set_shader_parameter("coat", Vector3(a.r, a.g, a.b)); s.set_shader_parameter("scarf", Vector3(b.r, b.g, b.b))
		m.material_override = s; hold.add_child(m)

## First meeting: who carries the spark?
func pick() -> void:
	clear()
	var d := Lang.dir()
	pane(content, Vector2(0.56, 0.400), Vector3.ZERO, 0, 0.036, true)
	write(content, Lang.t("اختر بطلك"), Vector3(0, 0.160, 0.006), 0.036, NAVY, 0, 0.0, true)
	for i in 2:
		var who: String = ["girl", "boy"][i]
		var it := _item("hero_" + who, Vector3(-d * 0.131 + d * i * 0.262, -0.010, 0.010), Vector2(0.248, 0.272))
		it.mat = pane(it.node, it.size, Vector3.ZERO, 1, 0.026, false, 12); pane(it.node, Vector2(0.232, 0.208), Vector3(0, 0.024, 0.002), 5 if i else 2, 0.020, false, 13)
		_duo(it, who, Vector3(0, -0.068, 0.045), 0.0036)
		write(it.node, Lang.t(["البنت والبومة", "الولد والصقر"][i]), Vector3(0, -0.109, 0.004), 0.0225, NAVY, 0, 0.0, true)
	write(content, Lang.t("تقدر تغيّره من مظهري"), Vector3(0, -0.172, 0.006), 0.0175, SOFT)

func look() -> void:
	clear()
	var d := Lang.dir(); var w := 0.70; var h := 0.455
	pane(content, Vector2(w, h), Vector3.ZERO, 0, 0.036, true)
	write(content, Lang.t("لون المتزلج وأثره"), Vector3(0, h * 0.5 - 0.038, 0.006), 0.031, NAVY, 0, 0.0, true)
	write(content, Lang.f("جمعت %s نجمة", [SaveData.d.stars]), Vector3(0, h * 0.5 - 0.071, 0.006), 0.0185, SOFT)
	for i in 2:
		var who: String = ["girl", "boy"][i]
		var mine: bool = SaveData.d.hero == who
		var it := _item("hero_" + who, Vector3(-d * 0.244, 0.066 - i * 0.145, 0.008), Vector2(0.184, 0.136))
		it.mat = pane(it.node, it.size, Vector3.ZERO, 2 if mine else 1, 0.022, false, 12)
		_duo(it, who, Vector3(d * 0.042, -0.060, 0.034), 0.00245)
		write(it.node, Lang.t(["البنت", "الولد"][i]), Vector3(-d * 0.047, -0.020, 0.004), 0.0235, WHITE if mine else NAVY, 0, 0.0, true)
		write(it.node, Lang.t(["مع البومة", "مع الصقر"][i]), Vector3(-d * 0.047, -0.044, 0.004), fit(Lang.t(["مع البومة", "مع الصقر"][i]), 0.0145, 0.078), WHITE if mine else SOFT)
	for i in 6:
		var s: Array = Worlds.suit(i)
		var open: bool = SaveData.d.stars >= s[3]
		var mine: bool = SaveData.d.skin == i
		var size := Vector2(0.144, 0.136)
		var it := _item("suit%d" % i, Vector3(-d * 0.062 + d * (i % 3) * 0.153, 0.066 - (i / 3) * 0.145, 0.008), size, open)
		it.mat = pane(it.node, size, Vector3.ZERO, 2 if mine else (1 if open else 3), 0.022, false, 12)
		it.model = model(it.node, _mesh("hat", Models.hat), Vector3(0, 0.010, 0.030), 0.0022, 0.0 if open else 0.75, Worlds.lin(s[1])); it.spin = 0.7
		write(it.node, Lang.t(s[0]) if open else Lang.f("%s نجمة", [s[3]]), Vector3(0, -0.033, 0.004), 0.0185, WHITE if mine else (NAVY if open else SOFT), 0, 0.0, true)
		write(it.node, Lang.t(s[4]), Vector3(0, -0.054, 0.004), 0.0138, WHITE if mine else SOFT)
	pill("back", Lang.t("تم"), "check", Vector2(0, -h * 0.5 + 0.036), Vector2(0.20, 0.048), 2)

## Seven little worlds on an arc; free = every world open, no medals.
func orbit(free := false) -> void:
	clear()
	var d := Lang.dir()
	for i in 7:
		var x := -d * 0.345 + d * i * 0.115
		var at := Vector3(x, 0.100 - 0.05 * cos(x * 5.0) + (0.045 if i % 2 else 0.0), 0.02 + 0.10 * (1.0 - cos(x * 2.2)))
		var open: bool = free or i < SaveData.d.unlocked
		var it := _item(("free_%d" if free else "stage%d") % i, at, Vector2.ZERO, open); it.round_ = 0.052; it.spin = 0.25
		it.model = model(it.node, _mesh("islet%d" % i, Models.planet.bind(i)), Vector3.ZERO, 0.00132, 0.0 if open else 0.6)
		if not free:
			for k in 3:
				var st := model(it.node, _mesh("star", Models.star), Vector3(d * (k - 1) * 0.021, -0.053 - (0.004 if k == 1 else 0.0), 0.02), 0.00088, 0.0 if k < int(SaveData.d.medals[i]) else 0.9)
				st.rotation.y = 0.2
	var p := Node3D.new(); p.name = "Info"; p.position = Vector3(0, -0.130, 0.02); content.add_child(p)
	pane(p, Vector2(0.56, 0.122), Vector3.ZERO, 0, 0.034, true)
	write(p, "", Vector3(0, 0.026, 0.006), 0.031, NAVY, 0, 0.0, true).name = "N"
	write(p, "", Vector3(0, -0.018, 0.006), 0.0195, SOFT, 0, 0.53).name = "T"
	p.set_meta("free", free); _describe("")
	pill("home", Lang.t("رجوع"), "home", Vector2(0, -0.226), Vector2(0.19, 0.050))

func _describe(id: String) -> void:
	var p := content.get_node_or_null("Info")
	if p == null: return
	var free: bool = p.get_meta("free")
	var a := Lang.t("تجوّل في أي عالم" if free else "رحلة الشرارة"); var b := Lang.t("بلا وقت ولا خسارة • ارسم حلقات لتزهر" if free else "كل عالم تحدٍّ مختلف • ثلاث نجوم للأسرع")
	if id.begins_with("stage") or id.begins_with("free_"):
		var w: Dictionary = Worlds.LIST[int(id.substr(5))]
		a = Lang.t(w.name) + ("" if free else " • " + Lang.t(w.goal))
		if not free: b = Lang.t(w.tip)
	p.get_node("N").pixel_size = fit(a, 0.031, 0.51, true) / 64.0
	p.get_node("N").text = a; p.get_node("T").text = b

## Shown while the player chooses a surface.
func guide(mode_: String) -> void:
	if _info == mode_: return
	clear(); _info = mode_
	if mode_ == "busy":
		pane(content, Vector2(0.50, 0.09), Vector3.ZERO, 0, 0.034, true); write(content, Lang.t("امسح غرفتك ثم ارجع للعبة"), Vector3(0, 0, 0.006), 0.025, NAVY, 0, 0.0, true); return
	var n := 3 if mode_ == "scan" else 2
	var h := 0.085 + n * 0.048
	pane(content, Vector2(0.52, h), Vector3.ZERO, 0, 0.036, true)
	write(content, Lang.t("ثبّت عالمك"), Vector3(0, h * 0.5 - 0.038, 0.006), 0.034, NAVY, 0, 0.0, true)
	var y := h * 0.5 - 0.088
	for r in [["الزناد", "وجّه على الطاولة أو الأرض"], ["A / X", "أو ضع اليد فوق أي سطح"], ["B / Y", "لم أجد طاولاتك • امسح الغرفة"]].slice(0, n):
		_key_row(content, r[0], r[1], Vector3(0, y, 0.006), 0.52); y -= 0.048

# --- pointing ------------------------------------------------------------------

## Ray in global space; returns {id, at, k} for the nearest item.
func hit(from: Vector3, dir: Vector3) -> Dictionary:
	if not visible or _open < 0.6: return {}
	var best := {}
	for it in items:
		var x := content.global_transform * Transform3D(it.node.basis.orthonormalized(), it.rest)
		var inv := x.affine_inverse()
		var o := inv * from; var d := inv.basis * dir
		var k := -1.0
		if it.round_ > 0.0:
			k = -o.dot(d) / d.length_squared()
			if k < 0.0 or (o + d * k).length() > it.round_: continue
		else:
			if absf(d.z) < 1e-5: continue
			k = -o.z / d.z
			var q := o + d * k
			if k < 0.0 or absf(q.x) > it.size.x * 0.5 or absf(q.y) > it.size.y * 0.5: continue
		if best.is_empty() or k < best.k: best = {"id": it.id if it.on else "", "k": k, "at": x * (o + d * k)}
	return best

func update(dt: float) -> void:
	_t += dt; _open = minf(1.0, _open + dt * 3.6)
	var u := _open - 1.0
	var e := 1.0 + 2.2 * u * u * u + 1.2 * u * u
	content.scale = Vector3.ONE * maxf(0.01, e)
	var i := 0
	for it in items:
		it.hot = lerpf(it.hot, 1.0 if it.id == hover and hover != "" else 0.0, 1.0 - exp(-dt * 14.0))
		var lift := 0.014 * it.hot + 0.0016 * sin(_t * 1.5 + i * 0.9) * (1.0 if it.model else 0.0)
		it.node.position = it.rest + it.node.basis.orthonormalized().z * lift
		if it.round_ > 0.0:
			it.node.scale = Vector3.ONE * (1.0 + 0.24 * it.hot)
			(it.model.get_child(0) as Node3D).basis = Basis(Vector3.RIGHT, 0.34) * Basis(Vector3.UP, _t * (it.spin + it.hot * 0.9) + i * 1.1) * Basis.from_scale(Vector3.ONE * 0.00132)
		else:
			if it.mat: it.mat.set_shader_parameter("hot", it.hot)
			if it.model:
				it.model.rotation = Vector3(0.20, sin(_t * it.spin * 1.6 + i) * (0.38 + 0.2 * it.hot), 0); it.model.scale = Vector3.ONE * (1.0 + 0.13 * it.hot)
		i += 1
	for p in _pops:
		p[1] -= dt
		if p[1] < 0.0:
			var a := minf(1.0, -p[1] * 2.6); var v := a - 1.0
			p[0].scale = Vector3.ONE * maxf(0.01, 1.0 + 2.9 * v * v * v + 1.9 * v * v); p[0].rotation.y = (1.0 - a) * 7.0 + sin(_t * 1.6) * (0.3 if p[2] else 0.0)

func point(id: String) -> void:
	if id == hover: return
	hover = id; _describe(id)

# --- the line above the world -----------------------------------------------------
var hud_num: Label3D
var hud_mid: Label3D
var hud_msg: Label3D
var hud_hearts: Array[Label3D] = []
var hud_bar: MeshInstance3D
var hud_mark: Label3D
var hud_clock: Label3D
func hud() -> void:
	clear()
	var d := Lang.dir()
	pane(content, Vector2(0.56, 0.118), Vector3.ZERO, 0, 0.040, true)
	hud_mark = icon(content, "star", Vector3(-d * 0.240, 0.022, 0.006), 0.034, Color("#ffae35"))
	hud_num = write(content, "", Vector3(-d * 0.214, 0.022, 0.006), 0.031, NAVY, -1, 0.0, true)
	hud_clock = icon(content, "timer", Vector3(-d * 0.034, 0.022, 0.006), 0.026, SOFT); hud_mid = write(content, "", Vector3(-d * 0.013, 0.022, 0.006), 0.025, NAVY, -1, 0.0, true)
	hud_hearts = []
	for i in 3: hud_hearts.append(icon(content, "heart", Vector3(d * (0.238 - (2 - i) * 0.036), 0.022, 0.006), 0.031, WARM))
	hud_msg = write(content, "", Vector3(0, -0.0165, 0.006), 0.0215, NAVY)
	pane(content, Vector2(0.50, 0.009), Vector3(0, -0.0435, 0.004), 1, 0.0045, false, 12)
	hud_bar = MeshInstance3D.new(); var q := QuadMesh.new(); q.size = Vector2(0.5, 0.009); hud_bar.mesh = q
	hud_bar.position = Vector3(0, -0.0435, 0.006)
	var s := ShaderMaterial.new(); s.shader = load("res://shaders/card.gdshader"); s.render_priority = 13; s.set_shader_parameter("style", 2); s.set_shader_parameter("radius", 0.0045); hud_bar.material_override = s; content.add_child(hud_bar)

func set_hud(num_: String, clock_: String, hearts: int, msg: String, fill: float) -> void:
	if hud_num == null: return
	if hud_num.text != num_: hud_num.text = num_
	hud_mark.visible = num_ != ""
	if hud_mid.text != clock_: hud_mid.text = clock_
	hud_clock.visible = clock_ != ""
	for i in 3:
		hud_hearts[i].visible = hearts >= 0
		hud_hearts[i].modulate = WARM if i < hearts else Color("#b9c9dc")
	if hud_msg.text != msg:
		hud_msg.text = msg
		var w: float = Models.font(600).get_string_size(msg, 0, -1, 64).x / 64.0
		hud_msg.pixel_size = minf(0.0225, 0.51 / maxf(w, 0.01)) / 64.0
	var b := maxf(0.009, clampf(fill, 0.0, 1.0) * 0.5)
	hud_bar.visible = fill > 0.005; (hud_bar.mesh as QuadMesh).size.x = b; hud_bar.position.x = -Lang.dir() * (0.25 - b * 0.5)
	(hud_bar.material_override as ShaderMaterial).set_shader_parameter("size", Vector2(b, 0.009))
