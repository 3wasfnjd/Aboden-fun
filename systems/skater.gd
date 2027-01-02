class_name Skater
extends Node3D
## The traveller and the bird that came along: the girl with her owl, or the
## boy with his falcon. Everything is posed from the sim each frame: skating
## strides, leaning into turns, jumps, blinks, and cloth and hair that lag.

const SIZE := 1.06
const CAST := {"girl": "owl", "boy": "falcon"}
var who := ""
var hero: Puppet
var bird: Puppet
var yaw := 0.0
var owl_pos := Vector3(-30, 62, 0)      # the companion, whichever it is
var owl_yaw := 0.0
var lean := 0.0
var trick := -9.0                      # when the bird last swooped for a closed loop
var _hop := 0.0
var _vy := 0.0
var _look := 0.0
var _blink := 2.0
var _flap := 0.0
var _power := 1.0
var _bank := 0.0
var _last := Vector3.ZERO
var _last_bird := Vector3.ZERO
var _phase := 0.0
var _scarf: Puppet.Chain
var _tail: Puppet.Chain
var _braids: Array = []
var _pom := Vector3.ZERO
var _pom_v := Vector3.ZERO

func cast(name_: String) -> void:
	if not CAST.has(name_): name_ = "girl"
	if who == name_: return
	who = name_
	for p in [hero, bird]: if p: p.queue_free()
	hero = Puppet.make(self, who); bird = Puppet.make(self, CAST[who], true)
	_scarf = Puppet.Chain.new(["scarf1", "scarf2", "scarf3", "scarf4", "scarf5"] as Array[String], [3.7, 3.7, 3.7, 3.7, 3.7] as Array[float])
	_tail = Puppet.Chain.new(["tail1", "tail2", "tail3"] as Array[String], [3.6, 3.6, 3.6] as Array[float])
	_braids = []
	if hero.has("braidL1"):
		for s in ["L", "R"]: _braids.append(Puppet.Chain.new(["braid%s1" % s, "braid%s2" % s, "braid%s3" % s] as Array[String], [4.3, 4.6, 5.4] as Array[float]))

static func _rx(a: float) -> Basis: return Basis(Vector3.RIGHT, a)
static func _ry(a: float) -> Basis: return Basis(Vector3.UP, a)
## Nose down is positive: characters face +x.
static func _rz(a: float) -> Basis: return Basis(Vector3.BACK, -a)

func pose(sim: Sim, dt: float, _gift := false) -> void:
	cast(SaveData.d.get("hero", "girl") if SaveData.d.get("hero", "") != "" else "girl")
	var st: Array = Worlds.suit(SaveData.d.skin, who)
	var a := Worlds.lin(st[1]); var b := Worlds.lin(st[2])
	hero.param("coat", Vector3(a.r, a.g, a.b)); hero.param("scarf", Vector3(b.r, b.g, b.b))
	var want := -sim.theta
	var diff := wrapf(want - yaw, -PI, PI)
	if absf(diff) > 2.6: yaw = want
	yaw += wrapf(want - yaw, -PI, PI) * (1.0 - exp(-dt * 18.0))
	lean = lerpf(lean, clampf(diff * 1.6 + sim.turn * signf(diff) * 0.35, -0.5, 0.5), 1.0 - exp(-dt * 9.0))
	_vy = (sim.hop - _hop) / dt if dt > 0.0005 else _vy; _hop = sim.hop
	var cheer := 1.0 if sim.mode == Sim.Mode.FIRE or (sim.mode == Sim.Mode.OVER and sim.won) else 0.0
	var sad := 1.0 if sim.mode == Sim.Mode.OVER and not sim.won else 0.0
	var still := 1.0 if sim.mode == Sim.Mode.OVER else 0.0
	var air := clampf(sim.hop / 22.0, 0.0, 1.0)
	var spin := 0.0
	if sim.hop > 0.5: spin = smoothstep(0.0, 1.0, clampf((sim.age - sim.last_jump) / sim._hop_params().y, 0, 1)) * TAU    # a full turn in the air
	var stretch := clampf(_vy * 0.0009, -0.10, 0.12)
	var root := Transform3D(_ry(yaw + spin) * _rx(-lean * 0.8), Vector3(sim.pos.x, sim.hop, sim.pos.y))
	root.basis = root.basis * Basis.from_scale(Vector3(1.0 - stretch * 0.5, 1.0 + stretch, 1.0 - stretch * 0.5) * SIZE)
	hero.transform = root
	_stride(sim, dt, air, cheer, sad, still)
	_cloth(sim, dt, root, air, still)
	hero.finish()
	_fly(sim, dt, cheer)
	for p in [hero, bird]: p.param("ground", sim.pos)
	visible = not (sim.playing() and sim.age < sim.invincible and sim.hp < 3 and sim.mode != Sim.Mode.ENDLESS and fmod(sim.age, 0.22) < 0.07)

func _stride(sim: Sim, dt: float, air: float, cheer: float, sad: float, still: float) -> void:
	var go := (1.0 - air) * (1.0 - still)
	_phase += dt * (8.4 - sim.turn * 3.0)
	var w := sin(_phase)
	var step := w * go * (1.0 - 0.55 * sim.turn)
	var tuck := maxf(absf(lean) * 1.6, sim.turn * 0.9) * go
	var h := hero
	h.begin()
	var bounce := cheer * absf(sin(sim.t * 7.0)) * 1.4
	var drop := 0.9 + 0.35 * cos(_phase * 2.0) * go + tuck * 1.5 + sad * 0.5 - still * (1.0 - sad) * 0.4
	h.put("root", h.rest[h.id.root])
	h.turn("hips", _ry(-step * 0.16) * _rx(step * 0.07) * _rz(0.10 * go + 0.12 * tuck), Vector3(-0.3 * go, -drop + bounce, -step * 0.9))
	h.turn("chest", _ry(step * 0.30) * _rx(-step * 0.10) * _rz(0.10 * go + 0.16 * tuck + 0.28 * sad - 0.10 * cheer - 0.08 * air))
	# the head looks where the skater is heading, and is never quite still
	_look = lerpf(_look, clampf(lean * 1.3, -0.55, 0.55), 1.0 - exp(-dt * 6.0))
	h.turn("head", _ry(_look - step * 0.10 + 0.05 * sin(sim.t * 0.7)) * _rx(lean * 0.55 + 0.04 * sin(sim.t * 1.1)) * _rz(-0.16 * go - 0.20 * tuck + 0.30 * sad - 0.22 * cheer))
	_blink -= dt
	if _blink < -0.13: _blink = 1.6 + fmod(sim.t * 7.31, 2.6)
	var lid := 1.0 - 0.92 * (1.0 - absf(_blink + 0.065) / 0.065) if _blink < 0.0 else 1.0
	if cheer > 0.0: lid = minf(lid, 0.78)
	h.turn("eyes", Basis.from_scale(Vector3(1, clampf(lid, 0.08, 1.0), 1)))
	for s in [-1.0, 1.0]:
		var n: String = "L" if s < 0.0 else "R"
		# skating: one leg glides under the body while the other pushes out and back
		var push := maxf(0.0, -s * step)
		var lift := maxf(0.0, -s * cos(_phase)) * go * (1.0 - 0.6 * sim.turn) * 1.3
		var ankle := Vector3(0.7 - push * 5.6, 3.6 + lift, s * (2.5 + push * 4.0))
		ankle += Vector3(signf(lean) * s * 1.7 * tuck, 0, 0)
		ankle = ankle.lerp(Vector3(-1.2 if s > 0.0 else 1.5, 6.0 if s > 0.0 else 4.6, s * 1.5), air)
		ankle.y += bounce * 0.5
		h.limb("leg" + n, "shin" + n, "foot" + n, ankle, Vector3(1.0, 0.0, s * 0.18))
		h.put("foot" + n, Transform3D(_ry(-s * (0.14 + push * 0.55)) * _rz(push * 0.42 + lift * 0.10 + air * 0.42), h.pose[h.id["foot" + n]].origin))
		# arms swing against the legs; spread to balance a turn, fold in for the spin
		var hand := Vector3(1.8 + 5.2 * s * step, 17.2 + absf(step) * 1.7 + 2.2 * tuck, s * (9.4 - absf(step) * 0.9 + tuck * 1.3))
		hand = hand.lerp(Vector3(4.6, 20.6, s * 2.6), air * (1.0 - cheer))
		hand = hand.lerp(Vector3(0.6, 33.5 + 1.4 * sin(sim.t * 9.0 + s), s * (9.4 + sin(sim.t * 9.0) * 0.8)), cheer)
		hand = hand.lerp(Vector3(2.2, 15.4, s * 7.2), sad)
		hand.y += bounce
		h.limb("arm" + n, "fore" + n, "hand" + n, hand, Vector3(-1.0, -0.7, s * 0.5))
		var fore: Transform3D = h.pose[h.id["fore" + n]]
		h.put("hand" + n, Transform3D(fore.basis * _rx(-s * 0.25 * cheer * sin(sim.t * 9.0)), h.pose[h.id["hand" + n]].origin))

func _cloth(sim: Sim, dt: float, root: Transform3D, air: float, still: float) -> void:
	var inv := root.affine_inverse()
	var back := -root.basis.x.normalized(); var side := root.basis.z.normalized()
	var flow := (1.0 - still) * 0.9
	var t := sim.t
	# scarf: streams behind, ripples travelling down its length
	for e in [[_scarf, 0.0, "scarf1"], [_tail, 1.9, "tail1"]]:
		var c: Puppet.Chain = e[0]; var ph: float = e[1]
		var anchor: Vector3 = root * hero.follow(e[2]).origin
		c.step(dt, anchor, func(i: int) -> Vector3:
			var d := back * (0.25 + flow) + Vector3.DOWN * (0.34 + 0.9 * still + 0.05 * i + (0.25 if ph > 0.0 else 0.0))
			d += (Vector3.UP * sin(t * 9.0 - i * 1.15 + ph) * 0.22 + side * sin(t * 6.3 - i * 0.95 + ph) * 0.26) * (0.4 + flow) * (0.5 + 0.2 * i)
			return d.normalized(), 260.0, 9.0, Vector3.DOWN * 20.0)
		var q := anchor
		for i in c.bones.size():
			var l0 := inv * q; var l1 := inv * c.p[i]
			var x := (l0 - l1).normalized(); var z := x.cross(Vector3.UP).normalized()
			hero.put(c.bones[i], Transform3D(Basis(x, z.cross(x), z), l0))
			q = c.p[i]
	for k in _braids.size():
		var c: Puppet.Chain = _braids[k]; var s := -1.0 if k == 0 else 1.0
		var hb := (root.basis * hero.pose[hero.id.head].basis).orthonormalized()
		var anchor: Vector3 = root * hero.follow(c.bones[0]).origin
		c.step(dt, anchor, func(i: int) -> Vector3:
			return (Vector3.DOWN * 1.0 + hb.z * s * (0.42 - 0.14 * i) + back * flow * (0.34 + 0.16 * i) + hb.x * 0.10).normalized(), 150.0, 6.0, Vector3.DOWN * 60.0)
		var q := anchor
		for i in 3:
			var l0 := inv * q; var l1 := inv * c.p[i]
			var r0 := hero.rest[hero.id[c.bones[i]]].origin
			var r1 := hero.rest[hero.id[c.bones[i + 1]]].origin if i < 2 else r0 + Vector3(0, -5.0, s * 1.0)
			hero.put(c.bones[i], Transform3D(Basis(Quaternion((r1 - r0).normalized(), (l1 - l0).normalized())), l0)); q = c.p[i]
	# pompom on a spring
	var head := root * hero.pose[hero.id.head]
	var acc := (head.origin - _last) / dt if dt > 0.0005 else Vector3.ZERO
	_last = head.origin
	if acc.length() < 900.0 and dt > 0.0005:
		_pom_v += (-_pom * 190.0 - acc * 1.2) * dt; _pom_v *= exp(-5.0 * dt); _pom = (_pom + _pom_v * dt).limit_length(1.5)
	hero.turn("pom", Basis.IDENTITY, (head.basis.orthonormalized().inverse() * _pom).limit_length(1.4))

func swoop(t: float) -> void: trick = t

func _fly(sim: Sim, dt: float, cheer: float) -> void:
	var falcon := who == "boy"
	var fw := Vector3(cos(yaw), 0, -sin(yaw)); var side := Vector3(sin(yaw), 0, cos(yaw))
	var t := sim.t
	var me := Vector3(sim.pos.x, 0, sim.pos.y)
	var goal: Vector3
	if falcon:   # ranges wider and higher, on long glides
		goal = me - fw * (20.0 + 20.0 * sin(t * 0.55)) + side * 34.0 * sin(t * 0.80) + Vector3.UP * (64.0 + sim.hop * 0.4 + 9.0 * sin(t * 1.1))
	else:
		goal = me - fw * (27.0 + 5.0 * sin(t * 0.8)) + side * 16.0 * sin(t * 0.9) + Vector3.UP * (57.0 + sim.hop * 0.5 + 4.0 * sin(t * 2.1))
	var k := t - trick
	var fast := 4.5
	if (k >= 0.0 and k < 1.5) or cheer > 0.0:       # a lap of honour round the skater
		var a := (k if cheer == 0.0 else t) * (TAU / 1.5 if cheer == 0.0 else 2.6) + yaw
		var e := 1.0 if cheer > 0.0 else sin(PI * k / 1.5)
		goal = goal.lerp(me + Vector3(cos(a) * 30.0, 34.0 + 12.0 * sin(a * 0.5) + sim.hop, -sin(a) * 30.0), e); fast = 9.0
	if goal.distance_to(owl_pos) > 300.0: owl_pos = goal; _last_bird = goal
	owl_pos = owl_pos.lerp(goal, 1.0 - exp(-dt * fast))
	var v := (owl_pos - _last_bird) / dt if dt > 0.0005 else fw
	_last_bird = owl_pos
	var heading := atan2(-v.z, v.x) if Vector2(v.x, v.z).length() > 12.0 else yaw
	var turn_ := wrapf(heading - owl_yaw, -PI, PI)
	owl_yaw += turn_ * (1.0 - exp(-dt * 5.5))
	_bank = lerpf(_bank, clampf(-turn_ * 1.5, -0.95, 0.95), 1.0 - exp(-dt * 5.0))
	# flap when climbing or catching up, glide otherwise
	var need := clampf(0.25 + v.y * 0.02 + (v.length() - 120.0) * 0.004 + 0.55 * sin(t * (0.9 if falcon else 1.4)), 0.12 if falcon else 0.38, 1.0)
	_power = lerpf(_power, need, 1.0 - exp(-dt * 4.0))
	_flap += dt * (15.0 if falcon else 11.0) * (0.55 + 0.45 * _power)
	var pitch := clampf(-v.y * 0.006, -0.5, 0.7)
	var b := bird
	b.transform = Transform3D(_ry(owl_yaw) * _rx(_bank) * _rz(pitch - 0.10) * Basis.from_scale(Vector3.ONE * (0.58 if falcon else 0.60)), owl_pos + Vector3.UP * sin(_flap - 0.6) * 1.6 * _power)
	b.begin(); b.put("root", b.rest[b.id.root]); b.turn("body", Basis.IDENTITY)
	var beat := sin(_flap) * _power; var lag := sin(_flap - 0.95) * _power
	for s in [-1.0, 1.0]:
		var n: String = "L" if s < 0.0 else "R"
		b.turn("wing" + n, _rx(-s * (0.14 + 0.62 * beat)) * _ry(s * (0.06 + 0.14 * lag * (1.0 if falcon else 0.6)) + s * clampf(pitch, 0.0, 0.7) * 0.5))
		b.turn("tip" + n, _rx(-s * (0.02 + 0.66 * lag)) * _ry(s * clampf(pitch, 0.0, 0.7) * 0.8))
	b.turn("fan", _rz(0.10 * beat - pitch * 0.5) * _rx(_bank * -0.5))
	b.turn("head", _rx(-_bank * 0.8) * _rz(-pitch * 0.8) * _ry(0.35 * sin(t * 0.6) * (1.0 - _power) if not falcon else 0.18 * sin(t * 0.9)))
	b.finish()
