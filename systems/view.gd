class_name View
extends Node3D
## Draws the sim: one hill of ice and snow, its scenery, trails, bursts and
## the New Year show. Everything lives in world units under this node.

const CURVE := 0.00040
const EDGE := 285.0
const YEAR := 104.0             # height of the carved year
const SKIRT := 49.0            # drop from the hilltop to the surface

var sim: Sim
var skater: Skater
var pools := {}
var ice: MeshInstance3D
var trail: Pool
var curtain: Pool
var _dist := 0.0
var _dir := Vector2.RIGHT
var sparks: Pool               # bent over the hill
var sky: Pool                  # free in the air: fireworks
var halos: Pool
var shades: Pool
var snow: Pool
var paper: Pool
var aurora: MeshInstance3D
var digits: Array[MeshInstance3D] = []
var seven: MeshInstance3D
var counter: MeshInstance3D
var counts: Array[ArrayMesh] = []
var balloons: Array[MeshInstance3D] = []
var labels: Array[Label3D] = []
var label_t: Array[float] = []
var flowers: Array = []        # {p, t, tint, s}
var grow := 0.0
var growing := 1.0
var swap := Callable()
var gift_hat := false
var _seen := -1
var _trail_n := 0
var _trail_last := Vector2.ZERO
var _trail_ids := {}
var _rocket := 0.0
var _rocket_i := 0
var _pending: Array = []
var _eaten: Array = []
var _rng := RandomNumberGenerator.new()
var _theme_i := -2
var _c := {"a": Color.BLACK, "b": Color.BLACK, "s": Color.WHITE, "g": Color.WHITE}
signal boom(at: Vector3)

const KINDS := {"pine": 130, "round_tree": 70, "house": 40, "beacon": 26, "mill": 20, "crystal": 90, "cloud": 40, "mound": 60, "star": 170,
	"gift": 4, "hole": 24, "warning": 8, "gate": 20, "hoop": 16, "bud": 20, "flower": 420, "fox": 2, "snowball": 4, "lantern": 30}

func _ready() -> void:
	for k in KINDS:
		pools[k] = Pool.make(self, Callable(Models, k).call(), "prop", KINDS[k], {"rough": 0.25 if k in ["crystal", "star", "hoop"] else 0.7})
	ice = MeshInstance3D.new()
	ice.mesh = _disc()
	var m := ShaderMaterial.new(); m.shader = load("res://shaders/ice.gdshader")
	m.set_shader_parameter("ice_tex", load("res://assets/tex/ice.png"))
	ice.material_override = m; ice.custom_aabb = AABB(Vector3(-300, -80, -300), Vector3(600, 120, 600))
	add_child(ice)
	var quad := _quad()
	shades = Pool.make(self, quad, "glow", 180); (shades.material_override as ShaderMaterial).render_priority = 1
	trail = Pool.make(self, quad, "trail", 760); (trail.material_override as ShaderMaterial).render_priority = 1
	curtain = Pool.make(self, quad, "curtain", 1); curtain.multimesh = trail.multimesh; (curtain.material_override as ShaderMaterial).render_priority = 3
	for p in [trail, curtain]: p.param("ice_tex", load("res://assets/tex/ice.png"))
	halos = Pool.make(self, quad, "glow", 240); (halos.material_override as ShaderMaterial).render_priority = 4
	sparks = Pool.make(self, quad, "spark", 900); (sparks.material_override as ShaderMaterial).render_priority = 5
	sky = Pool.make(self, quad, "spark", 1700, {"bent": false}); (sky.material_override as ShaderMaterial).render_priority = 5
	snow = Pool.make(self, quad, "flakes", 200); paper = Pool.make(self, quad, "flakes", 420, {"paper": 1.0, "amount": 0.0, "box": Vector3(420, 430, 420)})
	var cols := ["#ffca35", "#ff4b68", "#18e5ce", "#ff8cea", "#ffffff", "#b68cff", "#ff8a37", "#4ad2ff"]
	for p in [snow, paper]:
		for i in p.multimesh.instance_count:
			p.multimesh.set_instance_transform(i, Transform3D.IDENTITY)
			p.multimesh.set_instance_custom_data(i, Color(_rng.randf(), _rng.randf(), _rng.randf(), _rng.randf()))
			p.multimesh.set_instance_color(i, Worlds.lin(cols[i % 8]))
		p.multimesh.visible_instance_count = p.multimesh.instance_count
		(p.material_override as ShaderMaterial).render_priority = 6
	aurora = MeshInstance3D.new(); aurora.mesh = _curtain()
	var am := ShaderMaterial.new(); am.shader = load("res://shaders/aurora.gdshader"); am.render_priority = -1
	aurora.material_override = am; aurora.custom_aabb = AABB(Vector3(-500, 0, -600), Vector3(1000, 500, 700)); add_child(aurora)
	for i in 4:
		var d := _mini(Models.text("2026"[i], YEAR, 20, "#8fd6fb", "#2f86c0", 700, 0.0, 0.07)); digits.append(d)
	seven = _mini(Models.text("7", YEAR, 20, "#ffc94f", "#d9791c", 700, 0.0, 0.20))
	for d in digits + [seven]:
		var dm := d.material_override as ShaderMaterial; dm.set_shader_parameter("frost", 1.0); dm.set_shader_parameter("tall", d.mesh.get_aabb().size.y)
	for i in 10: counts.append(Models.text(str(i + 1), 150, 26, "#ffe08a", "#d07f22", 700, 0.0, 0.22))
	counter = _mini(counts[9]); counter.visible = false
	for i in 2:
		var b := _mini(Models.balloon()); balloons.append(b)
		(b.material_override as ShaderMaterial).set_shader_parameter("tint", Worlds.lin("#40c4b6" if i else "#fc5f50"))
		(b.material_override as ShaderMaterial).set_shader_parameter("lit", 0.8)
	for i in 6:
		var l := Label3D.new()
		l.font = Models.font(800); l.font_size = 64; l.pixel_size = 0.22; l.outline_size = 16; l.outline_modulate = Color("#14304fff"); l.modulate = Color("#fff1b8")
		l.billboard = BaseMaterial3D.BILLBOARD_ENABLED; l.visible = false; l.no_depth_test = true; l.render_priority = 9; l.outline_render_priority = 8
		add_child(l); labels.append(l); label_t.append(-9.0)
	skater = Skater.new(); add_child(skater)

func _mini(mesh: Mesh) -> MeshInstance3D:
	var n := MeshInstance3D.new(); n.mesh = mesh
	var m := ShaderMaterial.new(); m.shader = load("res://shaders/mini.gdshader"); n.material_override = m
	add_child(n); return n

func _quad() -> ArrayMesh:
	var a := []; a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = PackedVector3Array([Vector3(-1, 0, -1), Vector3(1, 0, -1), Vector3(1, 0, 1), Vector3(-1, 0, 1)])
	a[Mesh.ARRAY_NORMAL] = PackedVector3Array([Vector3.UP, Vector3.UP, Vector3.UP, Vector3.UP])
	a[Mesh.ARRAY_INDEX] = PackedInt32Array([0, 1, 2, 0, 2, 3])
	var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); return m

func _disc() -> ArrayMesh:
	var vs := PackedVector3Array([Vector3.ZERO]); var ix := PackedInt32Array()
	var radii := []
	for i in range(1, 15): radii.append(i * 13.5)
	for r in [196, 201, 206, 212, 220, 230, 238, 246, 254, 261, 268, 275, 281, 285]: radii.append(r)
	var S := 160
	for r in radii:
		for j in S: vs.append(Vector3(cos(TAU * j / S) * r, 0, sin(TAU * j / S) * r))
	for j in S: ix.append_array([0, 1 + j, 1 + (j + 1) % S])
	for i in radii.size() - 1:
		for j in S:
			var a := 1 + i * S + j; var b := 1 + i * S + (j + 1) % S
			ix.append_array([a, a + S, b, b, a + S, b + S])
	var nn := PackedVector3Array(); nn.resize(vs.size()); nn.fill(Vector3.UP)
	var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = vs; a[Mesh.ARRAY_NORMAL] = nn; a[Mesh.ARRAY_INDEX] = ix
	var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); return m

func _curtain() -> ArrayMesh:
	var vs := PackedVector3Array(); var us := PackedVector2Array(); var nn := PackedVector3Array(); var ix := PackedInt32Array()
	for i in 41:
		var f := i / 40.0
		var a := lerpf(-2.75, -0.39, f)
		for k in 2:
			vs.append(Vector3(cos(a) * 395, 120 + k * 210, sin(a) * 330)); us.append(Vector2(f, k)); nn.append(Vector3.UP)
		if i: ix.append_array([i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1])
	var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = vs; a[Mesh.ARRAY_NORMAL] = nn; a[Mesh.ARRAY_TEX_UV] = us; a[Mesh.ARRAY_INDEX] = ix
	var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); return m

static func bent(p: Vector3) -> Vector3:
	return Vector3(p.x, p.y - CURVE * (p.x * p.x + p.z * p.z), p.z)

## Ray (in this node's space) against the hill; returns a flat position or null.
func pick(from: Vector3, dir: Vector3) -> Variant:
	var a := CURVE * (dir.x * dir.x + dir.z * dir.z)
	var b := dir.y + 2.0 * CURVE * (from.x * dir.x + from.z * dir.z)
	var c := from.y + CURVE * (from.x * from.x + from.z * from.z)
	var k := -1.0
	if absf(a) < 1e-9: k = -c / b if absf(b) > 1e-9 else -1.0
	else:
		var q := b * b - 4.0 * a * c
		if q < 0.0: return null
		for r in [(-b - sqrt(q)) / (2.0 * a), (-b + sqrt(q)) / (2.0 * a)]:
			if r > 0.0 and (k < 0.0 or r < k): k = r
	if k <= 0.0: return null
	var p := from + dir * k
	return Vector2(p.x, p.z) if Vector2(p.x, p.z).length() < EDGE + 30.0 else null

# --- changing worlds -------------------------------------------------------

## Folds the current world into the hill, runs `what`, and grows the next one.
func change(what: Callable) -> void:
	if swap.is_valid(): swap = what; return
	if grow < 0.06: what.call(); _fresh(); growing = 1.0
	else: swap = what; growing = -1.0

func _fresh() -> void:
	trail.wipe(); pools.flower.wipe(); _trail_ids.clear(); _trail_n = 0; flowers = []; _seen = -1; _theme_i = -2; gift_hat = false; _eaten = []
	for q in [trail, curtain]: q.param("closed_at", -9.0); q.param("loop", Vector3(-99, -98, -99))
	_pending = []; _rocket = 0.0; paper.param("amount", 0.0)

func update(dt: float) -> void:
	grow = clampf(grow + dt * growing * (1.1 if growing > 0 else 2.8), 0.0, 1.0)
	if growing < 0.0 and grow <= 0.0:
		var w := swap; swap = Callable(); growing = 1.0
		if w.is_valid(): w.call()
		_fresh()
	var flat := not sim.bounded()
	var rs := RenderingServer
	var gx := Projection(global_transform)
	rs.global_shader_parameter_set("g_dome", gx); rs.global_shader_parameter_set("g_dome_inv", Projection(global_transform.affine_inverse()))
	rs.global_shader_parameter_set("g_scroll", sim.cam); rs.global_shader_parameter_set("g_now", sim.t)
	rs.global_shader_parameter_set("g_vis", 268.0 if flat else 420.0); rs.global_shader_parameter_set("g_grow", grow)
	var fire := sim.mode == Sim.Mode.FIRE
	var spark_w := 1.0 if sim.region in [-1, 6] else 0.55
	if fire: spark_w = 1.5 + 0.5 * sin(sim.t * 9.0)
	rs.global_shader_parameter_set("g_spark", Vector4(sim.pos.x, 22.0 + sim.hop, sim.pos.y, spark_w))
	_theme(dt)
	if _seen != sim.version:
		_seen = sim.version
		_layout()
	_moving()
	_trail()
	_show(dt)
	skater.pose(sim, dt, gift_hat)
	for i in labels.size():
		var a := sim.t - label_t[i]
		if labels[i].visible:
			labels[i].position.y += dt * 30.0
			labels[i].modulate.a = clampf((1.1 - a) * 3.0, 0, 1); labels[i].outline_modulate.a = labels[i].modulate.a
			if a > 1.1: labels[i].visible = false

func _theme(dt: float) -> void:
	var th := Worlds.theme(sim.region)
	var k := 1.0 if _theme_i == -2 else 1.0 - exp(-dt * 1.8)
	_theme_i = sim.region
	_c.a = _c.a.lerp(Worlds.lin(th.ice[0]), k); _c.b = _c.b.lerp(Worlds.lin(th.ice[1]), k); _c.s = _c.s.lerp(Worlds.lin(th.snow), k); _c.g = _c.g.lerp(Worlds.lin(th.accent), k)
	var m := ice.material_override as ShaderMaterial
	for p in [["ice_a", _c.a], ["ice_b", _c.b], ["snow", _c.s], ["aurora", _c.g.lerp(Color(0.2, 0.9, 0.7), 0.5)]]:
		m.set_shader_parameter(p[0], Vector3(p[1].r, p[1].g, p[1].b))
	m.set_shader_parameter("terrace", 1.0 if sim.region == -1 else 0.0)
	m.set_shader_parameter("rink", Sim.RINK + 9.0 if sim.bounded() else 0.0)
	var am := aurora.material_override as ShaderMaterial
	var g: Color = _c.g.lerp(Color(0.1, 0.85, 0.6), 0.6)
	am.set_shader_parameter("tint", Vector3(g.r, g.g, g.b)); am.set_shader_parameter("power", 1.0 if sim.region in [-1, 6] else 0.55)

func _shade(p: Vector2, r: float, a := 0.34, birth := -99.0, death := 1e6) -> void:
	_blob(shades, Vector3(p.x, 0.5, p.y), r, Color(0.02, 0.05, 0.14, a), true, 0.0, birth, death)

func _blob(pool: Pool, p: Vector3, r: float, col: Color, flat_ := false, twinkle := 0.0, birth := -99.0, death := 1e6) -> void:
	if pool.count >= pool.multimesh.instance_count: return
	pool.multimesh.set_instance_transform(pool.count, Transform3D(Basis(Vector3(r, birth, death), Vector3(twinkle, 1.0 if flat_ else 0.0, 0), Vector3.ZERO), p))
	pool.multimesh.set_instance_color(pool.count, col); pool.count += 1

func _halo(p: Vector3, r: float, hex: String, a := 0.5, twinkle := 0.08, birth := -99.0, death := 1e6) -> void:
	var c := Worlds.lin(hex); c.a = a
	_blob(halos, p, r, c, false, twinkle, birth, death)

var _static_shades := 0
var _static_halos := 0

func _layout() -> void:
	for k in pools: if k != "flower": pools[k].begin()
	shades.begin(); halos.begin()
	_rim()
	for o in sim.rocks: _island(o)
	for o in sim.holes:
		if o.key != "": pools.hole.prop(Vector3(o.p.x, 0, o.p.y), 1.12, o.p.x)
	for o in sim.stars:
		var gone: float = o.get("taken", 1e6) if o.ready > sim.age else 1e6
		if gone < sim.t - 1.0: continue
		pools.star.prop(Vector3(o.p.x, 15, o.p.y), 1.05, 0, Color.WHITE, 2.0, o.phase, 1.0, -99.0, gone)
		_shade(o.p, 9, 0.3, -99.0, gone); _halo(Vector3(o.p.x, 16, o.p.y), 22, "#ffc94a", 0.34, 0.1, -99.0, gone)
	for g in sim.gifts:
		pools.gift.prop(Vector3(g.p.x, 13, g.p.y), 1.0, 0, Color.WHITE, 2.0, 0.0, 1.0); _shade(g.p, 17); _halo(Vector3(g.p.x, 14, g.p.y), 38, "#ffaf28", 0.5)
	_goals()
	for k in pools: if k != "flower": pools[k].finish()
	_static_shades = shades.count; _static_halos = halos.count
	_bases = {}
	for k in ["gate", "hole", "warning", "star", "snowball", "fox"]: _bases[k] = pools[k].count

var _bases := {}

func _house(p: Vector2, s: float, yaw: float, tint: Color, lit: float) -> void:
	pools.house.prop(Vector3(p.x, 0, p.y), s, yaw, tint, 0.0, 0.0, lit)
	_shade(p, 27 * s, 0.4)
	if lit > 0.0:
		_halo(Vector3(p.x, 13 * s, p.y) + Vector3(sin(yaw), 0, cos(yaw)) * 15 * s, 24 * s, "#ffae46", 0.42)
		_blob(shades, Vector3(p.x + sin(yaw) * 23 * s, 0.6, p.y + cos(yaw) * 23 * s), 26 * s, Color(1.0, 0.45, 0.10, 0.32), true)

func _tree(kind: String, p: Vector2, s: float, yaw: float, tint: Color, lit := 0.0) -> void:
	pools[kind].prop(Vector3(p.x, 0, p.y), s, yaw, tint, 1.0, yaw * 3.0, lit); _shade(p, 15 * s, 0.34)

## Scenery in the snow around a closed rink.
func _rim() -> void:
	if not sim.bounded(): return
	var r := RandomNumberGenerator.new(); r.seed = 76 + sim.region * 11
	var th := Worlds.theme(sim.region)
	var main := Worlds.lin(th.main); var acc := Worlds.lin(th.accent); var bloom := Worlds.lin(th.bloom); var dark := Worlds.lin(th.dark)
	var n := 46
	for i in n:
		var a := PI / 2 + TAU * (i + 0.5) / n + r.randf_range(-0.03, 0.03)
		var near := maxf(0.0, sin(a))             # keep the player's side low and open
		var back := maxf(0.0, -sin(a))
		if sim.region == -1 and absf(wrapf(a + PI / 2, -PI, PI)) < 0.80: continue   # the year stands here, alone
		var p := Vector2.from_angle(a) * (224.0 + (i % 3) * 11.0 + r.randf() * 5.0)
		var s := (0.62 + r.randf() * 0.35 + back * 0.42) * (1.0 - near * 0.42)
		var face := atan2(-p.x, -p.y)
		match sim.region:
			-1:
				var on := 1.0 if sim.mode != Sim.Mode.NIGHT or (i * 11) % 26 < sim.got else 0.0
				if i % 4 == 0: _house(p, s * 0.98, face, [Worlds.lin("#d9523a"), Worlds.lin("#2f7d86"), Worlds.lin("#e0913c")][(i / 4) % 3], on)
				else:
					_tree("pine", p, s * 1.05, i * 1.7, main)
					if on > 0.0: _halo(Vector3(p.x, 30 * s, p.y), 15 * s, "#ffcf66", 0.55, 0.25)
			0: _tree("round_tree" if i % 3 else "pine", p, s * 1.1, i * 1.3, [acc, Worlds.lin("#ffb7c9"), main][i % 3])
			1: _tree("pine", p, s * (1.15 + back * 0.3), i * 1.3, main.lerp(dark, r.randf()))
			2:
				if i % 3 == 0: _house(p, s * 0.9, face, main.lerp(bloom, r.randf() * 0.6), 1.0)
				elif i % 3 == 1:
					pools.lantern.prop(Vector3(p.x, 0, p.y), s * 1.3, face - PI / 2, dark, 1.0, i, 1.0); _halo(Vector3(p.x, 24 * s, p.y), 17 * s, "#ffb74e", 0.5)
				else: _tree("pine", p, s, i * 1.3, Worlds.lin("#4b8a77"))
			3:
				if i % 12 == 5: pools.beacon.prop(Vector3(p.x, 0, p.y), s * 1.05, 0, Worlds.lin("#f65337"), 0, 0, 1.0); _shade(p, 20 * s); _halo(Vector3(p.x, 73 * s, p.y), 34 * s, "#ffd25e", 0.5, 0.3)
				elif i % 8 == 1: pools.mill.prop(Vector3(p.x, 0, p.y), s * 1.05, face, Worlds.lin("#e5754e"), 3.0, i, 1.0, -99.0, 1e6, 38.0); _shade(p, 20 * s)
				else: _tree("pine", p, s, i * 1.3, main)
			4: _crystal(p, s * (0.9 + back * 0.5), i, [main, acc, bloom][i % 3])
			5:
				pools.cloud.prop(Vector3(p.x, -2, p.y), s * 1.15, i * 1.1, bloom.lerp(Color.WHITE, 0.55), 0, 0); _shade(p, 22 * s, 0.2)
				if i % 4 == 0: _tree("round_tree", p * 0.96, s * 0.85, i, acc)
			6:
				if i % 2: _crystal(p, s * (0.85 + back * 0.6), i, [acc, bloom, main][i % 3])
				else: _tree("pine", p, s, i * 1.3, main)

func _snow(k := 1.0) -> Color:
	var s := Worlds.lin(Worlds.theme(sim.region).snow) * k; s.a = 1.0
	return s

func _crystal(p: Vector2, s: float, i: int, tint: Color, death := 1e6) -> void:
	pools.crystal.prop(Vector3(p.x, 0, p.y), s, i * 1.37, tint, 0.0, 0.0, 0.6, -99.0, death); _shade(p, 18 * s, 0.34, -99.0, death)
	var c := tint; c.a = 0.26
	_blob(halos, Vector3(p.x, 24 * s, p.y), 34 * s, c, false, 0.05, -99.0, death)

func _island(o: Dictionary) -> void:
	if o.kind < 0: return
	var z := sim.region
	var th := Worlds.theme(z)
	var s: float = o.size
	var p: Vector2 = o.p
	var main := Worlds.lin(th.main); var acc := Worlds.lin(th.accent); var bloom := Worlds.lin(th.bloom)
	pools.mound.prop(Vector3(p.x, 0, p.y), s, p.x, _snow()); _shade(p, 56 * s, 0.3)
	var gem := z == 4 or z == 6
	var k: int = o.kind
	if z == 5: k = 1
	elif z == 2: k = 1 if k % 2 else 2
	elif gem or z == 1: k = 4
	elif z == 3: k = 0 if k % 2 else 3
	var tree := func(x: float, y: float, q: float, j: int) -> void:
		var at := p + Vector2(x, y) * s
		if gem: _crystal(at, q * s * 0.85, j, [main, acc, bloom][j % 3])
		else: _tree("round_tree" if z in [0, 5] and j % 2 == 0 else "pine", at, q * s, j * 1.9 + p.x, acc if z in [0, 5] and j % 2 == 0 else main)
	tree.call(27, -15, 0.95, 0); tree.call(-27, -13, 0.8, 1); tree.call(-30, 9, 0.55, 2)
	match k:
		0: pools.beacon.prop(Vector3(p.x, 4 * s, p.y), 0.8 * s, 0, Worlds.lin("#f65337"), 0, 0, 1.0); _halo(Vector3(p.x, 62 * s, p.y), 34 * s, "#ffd25e", 0.5, 0.3)
		1: pools.house.prop(Vector3(p.x, 4 * s, p.y), s, 0.35, Worlds.lin("#d9523a") if z != 5 else Worlds.lin("#b24a86"), 0, 0, 1.0); _halo(Vector3(p.x + 5 * s, 17 * s, p.y + 17 * s), 26 * s, "#ffae46", 0.45)
		2: pools.mill.prop(Vector3(p.x, 4 * s, p.y), 1.05 * s, 0.3, Worlds.lin("#e5754e"), 3.0, p.x, 1.0, -99.0, 1e6, 38.0)
		_: tree.call(-4, 2, 1.45, 3); tree.call(15, 11, 0.85, 4)

func _goals() -> void:
	if sim.mode != Sim.Mode.ADVENTURE and sim.mode != Sim.Mode.OVER: return
	var th := Worlds.theme(sim.region)
	for i in sim.props.size():
		var o: Dictionary = sim.props[i]
		var p: Vector2 = o.p
		match sim.region:
			0:
				if o.done == 0.0: pools.bud.prop(Vector3(p.x, 0, p.y), 1.0, i, Worlds.lin(["#ff7fa0", "#ffb25e", "#c98bff"][i % 3]), 1.0, o.phase, 1.0); _shade(p, 7)
			2:
				_house(p, 0.74, atan2(-p.x, -p.y), [Worlds.lin(th.main), Worlds.lin("#3d8f92"), Worlds.lin("#e5a53c")][i % 3], 1.0 if o.done > 0.0 else 0.0)
				if o.done > 0.0: _halo(Vector3(p.x, 18, p.y), 46, "#ffb04a", 0.36, 0.1, o.done)
			4:
				_crystal(p, 0.95, i, Worlds.lin(th.accent if i % 2 else th.bloom), o.done if o.done > 0.0 else 1e6)
			5:
				if o.done == 0.0 or sim.t - o.done < 1.0:
					pools.hoop.prop(Vector3(p.x, 48, p.y), 1.0, 0, Worlds.lin(th.accent if i % 2 else th.bloom), 2.0, o.phase, 1.0, -99.0, o.done if o.done > 0.0 else 1e6)
					_shade(p, 18, 0.3, -99.0, o.done if o.done > 0.0 else 1e6); _halo(Vector3(p.x, 48, p.y), 40, th.accent, 0.24, 0.1, -99.0, o.done if o.done > 0.0 else 1e6)

func _from(k: String) -> Pool:
	var p: Pool = pools[k]; p.count = _bases.get(k, 0); return p

## Things that move or change every frame are re-written after the static part.
func _moving() -> void:
	shades.count = _static_shades; halos.count = _static_halos
	var hp := sim.pos
	_shade(hp, 15.0 - sim.hop * 0.06, 0.5 - sim.hop * 0.003)
	_shade(Vector2(skater.owl_pos.x, skater.owl_pos.z), 13, 0.2)
	_halo(Vector3(hp.x, 24 + sim.hop, hp.y), 46, "#ffb348", 0.30 if sim.region in [-1, 6] else 0.14, 0.06)
	if sim.playing() and sim.age < sim.invincible: _halo(Vector3(hp.x, 24 + sim.hop, hp.y), 44, "#5fe6ff", 0.42, 0.1)
	var hole := _from("hole"); var warn := _from("warning")
	for o in sim.holes:
		if o.key != "": continue
		var a: float = sim.age - o.born
		var end: float = sim.t + (o.end - sim.age) if o.end > sim.age else sim.t - 9.0
		if a < 0.9: warn.prop(Vector3(o.p.x, 0, o.p.y), 1.0 + 0.1 * sin(sim.t * 15.0), sim.t * 2.0, Color.WHITE, 0, 0, 1.0)
		else: hole.prop(Vector3(o.p.x, 0, o.p.y), 1.12, o.p.x, Color.WHITE, 0, 0, 1.0, sim.t - (a - 0.9), end - 0.3)
	hole.finish(); warn.finish()
	var live := sim.mode == Sim.Mode.ADVENTURE or sim.mode == Sim.Mode.OVER
	if live and sim.region == 3:
		var g := _from("gate")
		for i in range(sim.got, mini(sim.got + 3, sim.props.size())):
			var o: Dictionary = sim.props[i]
			var next: bool = i == sim.got
			g.prop(Vector3(o.p.x, 0, o.p.y), 1.0 if next else 0.72, -Vector2(o.dir).angle() + PI / 2, Worlds.lin("#ff9a3c") if next else Worlds.lin("#5f86a8"), 0, 0, 1.0 if next else 0.0)
			if next: _halo(Vector3(o.p.x, 26, o.p.y), 48 + 5 * sin(sim.t * 5.0), "#ffb04a", 0.32); _blob(shades, Vector3(o.p.x, 0.6, o.p.y), 32, Color(1, 0.55, 0.15, 0.5), true)
		g.finish()
		if _rng.randf() < 0.35:
			var at := Vector2.from_angle(_rng.randf() * TAU) * _rng.randf() * 190.0
			var c := sim.current(at) * 2.0
			sparks.push(Vector3(c.x, 0, c.y), Vector3(sim.t, 0.9, 0.9), Vector3(0, 0, 0.16), Vector3(at.x, 1.4, at.y), Color(0.85, 1, 1, 0.75))
	if live and not sim.fox.is_empty():
		var f := _from("fox")
		var run: float = absf(sin(sim.t * 11.0)) * 7.0 * sim.fox.v
		f.prop(Vector3(sim.fox.p.x, 0, sim.fox.p.y), 1.12, -sim.fox.a + (sin(sim.t * 24.0) * 0.5 if sim.age < sim.fox.caught else 0.0), Color.WHITE, 0, 0, 0, -99, 1e6, run, 0.0)
		_shade(sim.fox.p, 16); f.finish()
	elif _bases.get("fox", 0) == 0: pools.fox.multimesh.visible_instance_count = 0
	if live and sim.region == 4:
		var b := _from("snowball")
		for o in sim.balls:
			b.prop(Vector3(o.p.x, 13, o.p.y), 1.15, -o.a, Color.WHITE, 3.0, 0.0, 0, sim.t - (sim.age - o.born)); _shade(o.p, 18, 0.45)
			if _rng.randf() < 0.5: burst(o.p, Color(0.95, 0.98, 1.0), 1, 30.0, 2.0)
		b.finish()
	if live and not sim.dark.is_empty():
		var d: Vector2 = sim.dark.p
		var calm: float = clampf((sim.dark.stun - sim.age) * 0.8, 0.0, 1.0)
		_blob(halos, Vector3(d.x, 18, d.y), 44.0 + 4.0 * sin(sim.t * 5.0), Color(0.50, 0.10, 0.95, 0.75 * (1.0 - calm * 0.6)))
		for i in 9:
			var a := sim.t * (1.6 + i * 0.11) + i * 2.1
			var rr := (9.0 + 5.0 * sin(sim.t * 2.3 + i)) * (1.0 - calm * 0.5)
			_blob(halos, Vector3(d.x + cos(a) * rr, 17 + 7 * sin(a * 1.3 + i), d.y + sin(a) * rr), 19 - i * 0.6, Color(0.035, 0.012, 0.085, 0.92), false, 0.1)
		for s in [-1.0, 1.0]:
			var look := (hp - d).normalized()
			_blob(halos, Vector3(d.x + look.x * 11 - look.y * s * 5, 21, d.y + look.y * 11 + look.x * s * 5), 8.0 * (1.0 - calm), Color(1.0, 0.16, 0.42, 1.0))
		_blob(shades, Vector3(d.x, 0.55, d.y), 36, Color(0.02, 0.0, 0.07, 0.8), true)
	shades.finish(); halos.finish()

const LOOKS := [["#ff7a1f", "#ff2e3d", 17.0], ["#3fe6c0", "#bffcff", 14.0], ["#ff8fcb", "#d9a2ff", 17.0], ["#ffc22e", "#ff8f3a", 19.0], ["#22e6d0", "#7a5cff", 30.0], ["#ff4f9a", "#46d4ff", 17.0]]

func _trail() -> void:
	if not sim.tp.size(): return
	var show := sim.mode in [Sim.Mode.HOME, Sim.Mode.COUNT, Sim.Mode.FIRE]
	var st: int = 3 if show else SaveData.d.skin
	var a := Color(LOOKS[st][0]); var b := Color(LOOKS[st][1])
	for p in [trail, curtain]:
		p.param("style", st); p.param("col_a", Vector3(a.r, a.g, a.b)); p.param("col_b", Vector3(b.r, b.g, b.b))
	curtain.param("tall", LOOKS[st][2])
	var p := sim.tp[sim.tp.size() - 1]
	if p == _trail_last: return
	var was := _trail_last; _trail_last = p
	if was.distance_to(p) > 30.0 or sim.ta[sim.tp.size() - 1]: _dir = Vector2.from_angle(sim.theta); return
	var d := p - was; var n := d.normalized()
	var hue := 1.0 if sim.mode == Sim.Mode.ENDLESS and sim.age < sim.rainbow else -1.0
	_dist += d.length()
	var i := trail.push(Vector3(n.x, n.y, d.length() * 0.5), Vector3(sim.t, hue, clampf((sim.combo - 1) / 4.0, 0, 1)), Vector3(_dist - d.length() * 0.5, _dir.x, _dir.y), Vector3((p.x + was.x) / 2, 0, (p.y + was.y) / 2), Color.WHITE)
	_dir = n
	_trail_ids[i] = p
	# ice shavings thrown outwards in a turn
	if sim.turn > 0.25 or _rng.randf() < 0.2:
		var side := Vector2.from_angle(sim.theta + PI / 2 * (1 if _rng.randf() < 0.5 else -1)) * 28.0 * (0.4 + sim.turn)
		sparks.push(Vector3(side.x, 26.0 * (0.4 + sim.turn), side.y), Vector3(sim.t, 0.5, 1.5), Vector3(0.5, 60, 0), Vector3(p.x, 1, p.y), Color(0.92, 0.98, 1, 0.9))
	_motes(st, p - n * 6.0, a, b, hue >= 0.0)

## What each trail leaves drifting in the air behind it.
func _motes(st: int, p: Vector2, a: Color, b: Color, rainbow: bool) -> void:
	var r := func(x: float) -> float: return _rng.randf_range(-x, x)
	var c := a.lerp(b, _rng.randf())
	if rainbow: c = Color.from_hsv(fmod(sim.t * 0.4 + _rng.randf() * 0.15, 1.0), 0.75, 1.0)
	var o := Vector3(p.x + r.call(4.0), 2.0 + _rng.randf() * 8.0, p.y + r.call(4.0))
	match st:
		0: if _rng.randf() < 0.75: sparks.push(Vector3(r.call(12), 22 + _rng.randf() * 26, r.call(12)), Vector3(sim.t, 0.6 + _rng.randf() * 0.7, 1.0 + _rng.randf()), Vector3(0.8, -6, 0.05), o, Color(1, 0.55 + _rng.randf() * 0.3, 0.2))
		1: if _rng.randf() < 0.5: sparks.push(Vector3(r.call(9), 14 + _rng.randf() * 10, r.call(9)), Vector3(sim.t, 1.1, 2.3), Vector3(1.0, 7, -1), o, Color(0.8, 1, 1))
		2: if _rng.randf() < 0.8: sparks.push(Vector3(r.call(26), 26 + _rng.randf() * 18, r.call(26)), Vector3(sim.t, 1.6, 3.4), Vector3(1.6, 6, 0.045), o, c.lerp(Color.WHITE, _rng.randf() * 0.5))
		3: if _rng.randf() < 0.75: sparks.push(Vector3(r.call(8), 10 + _rng.randf() * 18, r.call(8)), Vector3(sim.t, 1.0 + _rng.randf() * 0.7, 2.0 + _rng.randf() * 1.6), Vector3(1.0, 2, -1), o, Color(1, 0.88, 0.5))
		4: if _rng.randf() < 0.4: sparks.push(Vector3(r.call(6), 20, r.call(6)), Vector3(sim.t, 1.5, 1.5), Vector3(0.6, -3, 0), o, c)
		5: if _rng.randf() < 0.45: sparks.push(Vector3(r.call(110), 20 + _rng.randf() * 60, r.call(110)), Vector3(sim.t, 0.28, 1.3), Vector3(2.0, 0, 0.05), o, Color(1, 0.8, 1) if _rng.randf() < 0.5 else c)

## The loop that just closed lights up from its first step to its last.
func close_trail(steps := 0) -> void:
	skater.swoop(sim.t)
	for p in [trail, curtain]:
		p.param("closed_at", sim.t)
		if steps > 1 and steps <= sim.tt.size(): p.param("loop", Vector3(sim.tt[sim.tt.size() - steps] - 0.01, sim.t + 0.03, sim.t))

func eat(at: Vector2) -> void:
	for i in _trail_ids:
		if at.distance_to(_trail_ids[i]) < 5.0: trail.multimesh.set_instance_transform(i, Transform3D(Basis(Vector3.ZERO, Vector3(-99, 0, 0), Vector3.ZERO), Vector3.ZERO))
	burst(at, Color(0.3, 0.1, 0.6), 1, 24, 2.4)

func burst(at: Vector2, col: Color, n := 14, speed := 70.0, size := 2.2, h := 8.0) -> void:
	for i in n:
		var a := _rng.randf() * TAU; var s := speed * (0.35 + _rng.randf())
		sparks.push(Vector3(cos(a) * s, s * (0.5 + _rng.randf() * 0.9), sin(a) * s), Vector3(sim.t, 0.45 + _rng.randf() * 0.5, size * (0.6 + _rng.randf() * 0.8)), Vector3(1.0, 95, 0.03), Vector3(at.x, h, at.y), col)

func label(text: String, at: Vector2) -> void:
	for i in labels.size():
		if not labels[i].visible or i == labels.size() - 1:
			labels[i].text = text; labels[i].visible = true; label_t[i] = sim.t
			var q := at - sim.cam
			labels[i].position = bent(Vector3(q.x, 52, q.y)); return

## The inside of a closed loop blossoms.
func meadow(pts: PackedVector2Array) -> void:
	var lo := pts[0]; var hi := pts[0]
	for p in pts: lo = lo.min(p); hi = hi.max(p)
	var th := Worlds.theme(sim.region)
	var cols := [Worlds.lin(th.bloom), Color(1, 1, 1), Worlds.lin(th.accent)]
	var gap := maxf(11.0, sqrt((hi.x - lo.x) * (hi.y - lo.y) / 70.0))
	var x := lo.x
	while x < hi.x:
		var y := lo.y
		while y < hi.y:
			var p := Vector2(x + _rng.randf_range(-0.4, 0.4) * gap, y + _rng.randf_range(-0.4, 0.4) * gap)
			if Geometry2D.is_point_in_polygon(p, pts) and sim._free_spot(p, 3.0):
				flowers.append({"p": p, "t": sim.t + p.distance_to(sim.pos) * 0.006, "c": cols[_rng.randi() % 3], "s": _rng.randf_range(0.45, 0.85)})
			y += gap
		x += gap
	while flowers.size() > 420: flowers.pop_front()
	var f: Pool = pools.flower
	f.begin()
	for o in flowers: f.prop(Vector3(o.p.x, 0, o.p.y), o.s, o.p.x, o.c, 1.0, o.p.y, 0.6, o.t)
	f.finish()

# --- New Year --------------------------------------------------------------

func _show(dt: float) -> void:
	var m := sim.mode
	var night := sim.region == -1
	var g := clampf(grow * 2.4 - 1.2, 0.0, 1.0); g = g * g * (3.0 - 2.0 * g)
	var broke := m == Sim.Mode.FIRE
	for i in 4:
		var d := digits[i]
		d.visible = night and g > 0.01 and not (i == 3 and broke and sim.phase_t > 0.12)
		var wob := 0.0
		if m == Sim.Mode.COUNT and i == 3: wob = sin(sim.t * 40.0) * 0.012 * sim.phase_t
		d.transform = year_spot(i) * Transform3D(Basis(Vector3.BACK, wob) * Basis.from_scale(Vector3(1, g, 1)), Vector3.ZERO)
		(d.material_override as ShaderMaterial).set_shader_parameter("lit", 1.0 + 5.0 * clampf(float(sim.got) / 26.0, 0, 1) * (0.6 + 0.4 * sin(sim.t * 2.0 + i)) if m == Sim.Mode.NIGHT else (6.0 if broke else 1.6))
	seven.visible = night and broke and sim.phase_t > 0.25
	if seven.visible:
		var k := clampf((sim.phase_t - 0.25) * 2.2, 0, 1)
		k = 1.0 + 2.4 * pow(k - 1.0, 3) + 1.4 * pow(k - 1.0, 2)
		seven.transform = year_spot(3) * Transform3D(Basis.from_scale(Vector3.ONE * maxf(k, 0.01)), Vector3.ZERO)
		(seven.material_override as ShaderMaterial).set_shader_parameter("lit", 3.5 + 1.5 * sin(sim.t * 6.0))
	counter.visible = m == Sim.Mode.COUNT
	if counter.visible:
		var f := fposmod(sim.phase_t, 1.0)
		counter.mesh = counts[clampi(sim.digit - 1, 0, 9)]
		counter.transform = Transform3D(Basis(Vector3.UP, sin(sim.t * 1.4) * 0.16) * Basis.from_scale(Vector3.ONE * (0.72 + 0.45 * pow(1.0 - f, 4) + 0.02 * sim.phase_t)), Vector3(0, 46 + 4 * sin(sim.t * 2), 0))
	for i in 2:
		var s := 1.0 if i else -1.0
		balloons[i].visible = (m in [Sim.Mode.HOME, Sim.Mode.FIRE, Sim.Mode.COUNT] or sim.region == 5) and g > 0.01
		balloons[i].transform = Transform3D(Basis(Vector3.UP, sim.t * 0.2 * s).scaled(Vector3.ONE * (1.05 + i * 0.2) * g), Vector3(s * (262 + 8 * sin(sim.t * 0.5)), 150 + i * 46 + 9 * sin(sim.t * 0.9 + i * 2), -60 + 24 * cos(sim.t * 0.33 + i)))
	var party := m == Sim.Mode.FIRE or (m == Sim.Mode.ENDLESS and (sim.phase_t < 2.6 or (sim.goal_met and sim.rainbow - sim.age > 8.0)))
	paper.visible = party; paper.param("amount", 1.0 if party else 0.0)
	if (party or m == Sim.Mode.HOME) and grow > 0.9:
		_rocket -= dt
		if _rocket <= 0.0:
			var show := m == Sim.Mode.FIRE
			_rocket = (0.36 if sim.phase_t > 10.0 else 0.62) if show else (3.4 if m == Sim.Mode.HOME else 1.0)
			_launch(show)
			if show and (_rocket_i % 3 == 0 or sim.phase_t > 10.0): _launch(show)
	for s in _pending.duplicate():
		if sim.t >= s.t:
			_pending.erase(s); _shell(s)

func _launch(show: bool) -> void:
	_rocket_i += 1
	var a := _rocket_i * 2.4
	var r := 120.0 + 120.0 * _rng.randf()
	var at := Vector3(cos(a) * r, _rng.randf_range(300, 520) if show else 330.0, sin(a) * r * 0.7 - 70.0)
	var col := Worlds.lin(["#ff527c", "#ffc338", "#53e9ff", "#cb82ff", "#ff8843", "#30f5ba"][_rocket_i % 6])
	var from := Vector3(at.x * 1.1, -20, at.z * 1.1)
	var fl := 0.62
	sky.push((at - from) / fl, Vector3(sim.t, fl, 3.6), Vector3(0, 0, 0.13), from, Color(1, 0.72, 0.3, 1))
	_pending.append({"t": sim.t + fl, "p": at, "c": col, "k": _rocket_i % 4, "s": 1.0 if show else 0.62})

func _shell(s: Dictionary) -> void:
	var n := 96 if s.s > 0.9 else 46
	var c2 := Worlds.lin("#fff0b0")
	for i in n:
		var y := 1.0 - 2.0 * (i + 0.5) / n
		var a := i * 2.39996
		var d := Vector3(cos(a) * sqrt(1 - y * y), y, sin(a) * sqrt(1 - y * y))
		var sp: float = 330.0 * s.s * _rng.randf_range(0.9, 1.08)
		var life := 1.7
		var grav := 26.0
		match s.k:
			1: d = Vector3(cos(a), sin(a) * 0.25, sin(a)).normalized(); sp *= 1.1      # ring
			2: grav = 62.0; life = 2.3; sp *= 0.82                                       # willow
			3: sp *= 0.55 if i % 2 else 1.1                                              # double
		sky.push(d * sp, Vector3(sim.t, life * _rng.randf_range(0.8, 1.1), 2.7), Vector3(2.65, grav, 0.11 if s.k != 2 else 0.2), s.p, c2 if (s.k == 3 and i % 2) or s.k == 2 and i % 3 == 0 else s.c)
	boom.emit(s.p)

## The four numerals stand on a raised snow step, following the shore and
## facing the ice, with their feet buried in the drift.
static func year_spot(i: int) -> Transform3D:
	var a := -PI / 2 + (i - 1.5) * 0.292
	var p := Vector2.from_angle(a) * 231.0
	return Transform3D(Basis(Vector3.UP, atan2(-p.x, -p.y)), bent(Vector3(p.x, 9.0, p.y)))

func shatter_six() -> void:
	for i in 70:
		sky.push(Vector3(_rng.randf_range(-130, 130), _rng.randf_range(20, 210), _rng.randf_range(-40, 170)), Vector3(sim.t + 0.1, 1.5, _rng.randf_range(2, 6)), Vector3(0.4, 130, 0.0),
			year_spot(3) * Vector3(_rng.randf_range(-26, 26), _rng.randf_range(8, 78), 8), Color(0.85, 0.97, 1.0, 1) if i % 3 else Color(1, 0.75, 0.3, 1))
