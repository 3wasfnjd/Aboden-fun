class_name Skater
extends Node3D
## The traveller and the snow owl. Posed every frame from the sim: two-link
## legs and arms, leaning into turns, scarf and owl trailing behind.

var body: Pool
var mirror: Pool
var owl: MultiMeshInstance3D
var wings: Pool
var owl_body: Pool
var yaw := 0.0
var owl_pos := Vector3(-30, 62, 0)
var owl_yaw := 0.0
var lean := 0.0
var squash := 0.0
var _hop := 0.0
var _vy := 0.0
var _scarf: Array[Vector3] = []
const SIZE := 1.15

func _ready() -> void:
	var s := Models.new(); s.blob(Vector3.ONE, 14, 10)
	var ball := s.mesh()
	body = Pool.make(self, ball, "part", 48)
	mirror = Pool.make(self, ball, "part_mirror", 1)
	mirror.multimesh = body.multimesh
	(mirror.material_override as ShaderMaterial).render_priority = 2
	owl_body = Pool.make(self, Models.owl_body(), "part", 1)
	wings = Pool.make(self, Models.owl_wings(), "part", 1)

func _joint(root: Vector3, goal: Vector3, pole: Vector3, l1: float, l2: float) -> Array:
	var delta := goal - root
	var d := clampf(delta.length(), absf(l1 - l2) + 0.01, l1 + l2 - 0.01)
	var dir := delta.normalized()
	var k := (l1 * l1 - l2 * l2 + d * d) / (2.0 * d)
	var bend := (pole - dir * dir.dot(pole)).normalized()
	return [root + dir * k + bend * sqrt(maxf(0.0, l1 * l1 - k * k)), root + dir * d]

func _span(a: Vector3, b: Vector3, w: float, col: Color, glow := 0.0, thin := 1.0) -> void:
	var d := b - a
	var ln := d.length()
	if ln < 0.01: return
	var y := d / ln
	var x := y.cross(Vector3.UP if absf(y.y) < 0.95 else Vector3.RIGHT).normalized()
	body.part(Transform3D(Basis(x * w, y * (ln * 0.5 + w * 0.45), x.cross(y) * w * thin), (a + b) * 0.5), col, 0.7, 0.0, glow)

func pose(sim: Sim, dt: float, gift_hat := false) -> void:
	var st: Array = Worlds.SUITS[SaveData.d.skin]
	var coat := Worlds.lin(st[1]); var scarf := Worlds.lin(st[2])
	var ink := Worlds.lin("#182c42"); var fur := Worlds.lin("#fff1dc"); var skin := Worlds.lin("#f0a878"); var gold := Worlds.lin("#ffcb4c")
	var want := -sim.theta
	var diff := wrapf(want - yaw, -PI, PI)
	if absf(diff) > 2.6: yaw = want
	yaw += diff * (1.0 - exp(-dt * 18.0))
	lean = lerpf(lean, clampf(diff * 1.6 + sim.turn * signf(diff) * 0.35, -0.5, 0.5), 1.0 - exp(-dt * 9.0))
	_vy = (sim.hop - _hop) / maxf(dt, 0.001); _hop = sim.hop
	var stretch := clampf(_vy * 0.0011, -0.14, 0.16)
	var root := Transform3D(Basis(Vector3.UP, yaw) * Basis(Vector3.RIGHT, -lean * 0.75), Vector3(sim.pos.x, sim.hop, sim.pos.y))
	root.basis = root.basis * Basis.from_scale(Vector3(1.0 - stretch * 0.5, 1.0 + stretch, 1.0 - stretch * 0.5) * SIZE)
	var at := func(x: float, y: float, z: float) -> Vector3: return root * Vector3(x, y, z)
	var b := root.basis
	var fw := b.x.normalized()
	var air := clampf(sim.hop / 25.0, 0.0, 1.0)
	var idle := 1.0 if sim.mode == Sim.Mode.OVER else 0.0
	var step := sin(sim.t * 11.0) * (1.0 - air) * (1.0 - idle)
	var hip := 14.6 + 0.5 * cos(sim.t * 22.0) * (1.0 - air) - absf(lean) * 3.0
	body.begin()
	var put := func(p: Vector3, r: Vector3, col: Color, rough := 0.62, metal := 0.0, glow := 0.0) -> void:
		body.part(Transform3D(b * Basis.from_scale(r), p), col, rough, metal, glow)
	for s in [-1.0, 1.0]:
		var push := maxf(0.0, -s * step)
		var foot: Vector3 = at.call(-push * 6.5 + 1.0 - air * 4.0 * (1.0 if s > 0 else -0.4), 2.2 + push * 1.5 + air * (4.0 if s > 0 else 1.0), s * (3.0 + push * 4.2))
		var j := _joint(at.call(-0.5, hip, s * 2.3), foot + Vector3.UP * 1.2, fw + Vector3.UP * 0.2, 7.8 * SIZE, 7.6 * SIZE)
		_span(at.call(-0.5, hip, s * 2.3), j[0], 2.5, Worlds.lin("#244f66")); _span(j[0], j[1], 2.15, Worlds.lin("#244f66"))
		put.call(foot + fw * 0.8, Vector3(4.5, 2.0, 2.0), fur, 0.35); put.call(foot + Vector3.UP * 1.6, Vector3(2.6, 2.3, 2.3), ink)
		put.call(foot + fw * 0.6 - b.y * 1.9, Vector3(5.8, 0.5, 0.55), Worlds.lin("#cfeeff"), 0.1, 0.9, 0.2)
		var sh: Vector3 = at.call(2.0, hip + 9.4, s * 4.0)
		var cheer := 1.0 if sim.mode == Sim.Mode.FIRE or (sim.mode == Sim.Mode.OVER and sim.won) else 0.0
		var hand: Vector3 = at.call(2.0 + 5.5 * s * step, hip + 5.0 + absf(step) * 2.0 + 8.0 * air + cheer * (15.0 + 2.0 * sin(sim.t * 9.0 + s)), s * (12.0 - 4.0 * cheer))
		var e := _joint(sh, hand, -b.x - Vector3.UP * 0.6, 6.4 * SIZE, 6.2 * SIZE)
		_span(sh, e[0], 2.5, coat); _span(e[0], e[1], 2.2, coat); put.call(e[1], Vector3(2.5, 2.4, 2.3), fur)
	put.call(at.call(1.0, hip + 5.6, 0), Vector3(5.6, 7.8, 6.1), coat, 0.75, 0, 0.04)
	put.call(at.call(0.4, hip + 0.6, 0), Vector3(6.3, 2.5, 6.6), fur, 0.9)
	put.call(at.call(1.6, hip + 12.0, 0), Vector3(5.6, 2.3, 5.8), scarf, 0.7, 0, 0.12)
	# scarf: each link chases the previous one, so it whips through turns
	var a: Vector3 = at.call(-2.6, hip + 12.4, 1.4)
	if _scarf.size() != 5: _scarf.assign([a, a, a, a, a])
	var vel := Vector3.ZERO
	for i in 5:
		var tip := a - fw * 4.6 + Vector3(0, 1.6 * sin(sim.t * 9.0 - i) - 0.5 * i - 1.0, 0) + b.z.normalized() * sin(sim.t * 6.5 - i * 0.9) * 1.1
		_scarf[i] = _scarf[i].lerp(tip, 1.0 - exp(-dt * (26.0 - i * 3.0)))
		if _scarf[i].distance_to(a) > 14.0: _scarf[i] = tip
		var q := a + (_scarf[i] - a).limit_length(5.6)
		_span(a, q, 2.1 - i * 0.1, scarf if i < 4 else gold, 0.14, 0.55)
		a = q
	var hx := 2.6
	put.call(at.call(hx, hip + 19.5, 0), Vector3(7.4, 7.3, 7.7), skin, 0.65)
	put.call(at.call(hx - 0.9, hip + 22.6, 0), Vector3(8.3, 6.3, 8.3), Worlds.lin("#d62798") if gift_hat else coat, 0.75, 0, 0.04)
	put.call(at.call(hx - 0.5, hip + 21.2, 0), Vector3(8.5, 2.2, 8.6), fur, 0.9)
	put.call(at.call(hx - 2.6, hip + 30.2, 0), Vector3(3.3, 3.3, 3.3), gold, 0.7, 0, 0.35)
	put.call(at.call(hx + 6.3, hip + 18.8, 0), Vector3(2.0, 2.6, 6.0), ink, 0.12, 0.7)
	for s in [-1.0, 1.0]:
		put.call(at.call(hx + 7.6, hip + 19.1, 2.7 * s), Vector3(0.9, 1.7, 2.1), Worlds.lin("#65e8ff"), 0.08, 0.6, 0.45)
		put.call(at.call(hx + 6.4, hip + 15.4, 3.4 * s), Vector3(1.0, 1.0, 1.5), Worlds.lin("#ff8f7c"), 0.8)
		put.call(at.call(hx - 0.4, hip + 19.4, 7.9 * s), Vector3(2.5, 3.1, 1.6), fur, 0.9)
	body.finish()
	# owl: glides behind and above, overshooting a little
	var goal := Vector3(sim.pos.x, 0, sim.pos.y) - fw * (30.0 + 5.0 * sin(sim.t * 0.8)) + b.z.normalized() * 15.0 * sin(sim.t * 0.9) + Vector3.UP * (58.0 + sim.hop * 0.5 + 5.0 * sin(sim.t * 2.1))
	if goal.distance_to(owl_pos) > 300.0: owl_pos = goal
	owl_pos = owl_pos.lerp(goal, 1.0 - exp(-dt * 4.5))
	owl_yaw = lerp_angle(owl_yaw, yaw, 1.0 - exp(-dt * 4.0))
	var ob := Transform3D(Basis(Vector3.UP, owl_yaw) * Basis(Vector3.RIGHT, -wrapf(yaw - owl_yaw, -PI, PI) * 0.6) * Basis.from_scale(Vector3.ONE * 0.66), owl_pos)
	owl_body.begin(); owl_body.part(ob, Color.WHITE, 0.75, 0, 0.10); owl_body.finish()
	wings.begin(); wings.part(ob, Color.WHITE, 0.8, 0, 0.10); wings.finish()
	var beat := sin(sim.t * 7.5)
	wings.param("flap", 0.16 + 0.55 * beat * (0.35 + 0.65 * (0.5 + 0.5 * sin(sim.t * 0.7))))
	for p in [body, mirror, owl_body, wings]: p.param("ground", sim.pos)
	visible = not (sim.playing() and sim.age < sim.invincible and sim.hp < 3 and sim.mode != Sim.Mode.ENDLESS and fmod(sim.age, 0.22) < 0.07)
