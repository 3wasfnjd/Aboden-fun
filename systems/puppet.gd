class_name Puppet
extends Node3D
## One sculpted character: its skeleton, its full mesh and the lighter twin
## that is used for the reflection. Poses are written in model space.

var skel: Skeleton3D
var mesh: MeshInstance3D
var twin: MeshInstance3D
var id := {}
var rest: Array[Transform3D] = []
var pose: Array[Transform3D] = []
var _touched: Array[bool] = []

static func _find(n: Node, kind: String) -> Node:
	if n.is_class(kind): return n
	for c in n.get_children():
		var r := _find(c, kind)
		if r: return r
	return null

## The bare mesh, for menu tiles.
static func still(who: String) -> Mesh:
	var s: Node = load("res://assets/models/%s.glb" % who).instantiate()
	var m: Mesh = (_find(s, "MeshInstance3D") as MeshInstance3D).mesh
	s.free(); return m

static func make(parent: Node, who: String, with_twin := true) -> Puppet:
	var p := Puppet.new(); parent.add_child(p)
	var s: Node = load("res://assets/models/%s.glb" % who).instantiate(); p.add_child(s)
	p.skel = _find(s, "Skeleton3D"); p.mesh = _find(s, "MeshInstance3D")
	p._dress(p.mesh, "hero", 0)
	if with_twin:
		var t: Node = load("res://assets/models/%s_low.glb" % who).instantiate()
		var tm := _find(t, "MeshInstance3D") as MeshInstance3D
		p.twin = MeshInstance3D.new(); p.twin.mesh = tm.mesh; p.twin.skin = tm.skin; p.skel.add_child(p.twin); p.twin.skeleton = NodePath("..")
		t.free(); p._dress(p.twin, "hero_mirror", 2)
	for i in p.skel.get_bone_count():
		p.id[p.skel.get_bone_name(i)] = i; p.rest.append(p.skel.get_bone_global_rest(i)); p.pose.append(p.rest[i]); p._touched.append(false)
	return p

func _dress(m: MeshInstance3D, shader: String, prio: int) -> void:
	var s := ShaderMaterial.new(); s.shader = load("res://shaders/%s.gdshader" % shader); s.render_priority = prio
	m.material_override = s; m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; m.custom_aabb = AABB(Vector3.ONE * -700, Vector3.ONE * 1400); m.lod_bias = 64.0

func param(k: String, v: Variant) -> void:
	for m in [mesh, twin]:
		if m: (m.material_override as ShaderMaterial).set_shader_parameter(k, v)

func has(b: String) -> bool: return id.has(b)
func begin() -> void: _touched.fill(false)
## Where a bone would be if it only followed its parent.
func follow(b: String) -> Transform3D:
	var i: int = id[b]; var q := skel.get_bone_parent(i)
	return (pose[q] * rest[q].affine_inverse() if q >= 0 else Transform3D.IDENTITY) * rest[i]
func put(b: String, t: Transform3D) -> void:
	pose[id[b]] = t; _touched[id[b]] = true
## Turn a bone on top of its parent's motion.
func turn(b: String, r: Basis, shift := Vector3.ZERO) -> void:
	var t := follow(b); put(b, Transform3D(t.basis * r, t.origin + t.basis * shift))
func finish() -> void:
	for i in pose.size():
		var q := skel.get_bone_parent(i)
		if not _touched[i]: pose[i] = (pose[q] * rest[q].affine_inverse() if q >= 0 else Transform3D.IDENTITY) * rest[i]
		skel.set_bone_pose(i, (pose[q].affine_inverse() if q >= 0 else Transform3D.IDENTITY) * pose[i])

## Two-link limb: aims `a` then `b` so the joint after them lands on `goal`.
func limb(a: String, b: String, end: String, goal: Vector3, pole: Vector3) -> void:
	var ra := rest[id[a]].origin; var rb := rest[id[b]].origin; var re := rest[id[end]].origin
	var root := follow(a).origin
	var l1 := ra.distance_to(rb); var l2 := rb.distance_to(re)
	var v := goal - root
	var d := clampf(v.length(), absf(l1 - l2) + 0.05, l1 + l2 - 0.03)
	var n := v.normalized(); var k := (l1 * l1 - l2 * l2 + d * d) / (2.0 * d)
	var side := (pole - n * n.dot(pole)).normalized()
	var mid := root + n * k + side * sqrt(maxf(0.0, l1 * l1 - k * k))
	var tip := root + n * d
	put(a, Transform3D(Basis(Quaternion((rb - ra).normalized(), (mid - root).normalized())), root))
	put(b, Transform3D(Basis(Quaternion((re - rb).normalized(), (tip - mid).normalized())), mid))
	pose[id[end]].origin = tip

## A hanging chain of points with weight and drag, kept in world units.
class Chain:
	var p: Array[Vector3] = []
	var v: Array[Vector3] = []
	var bones: Array[String] = []
	var length: Array[float] = []
	func _init(names: Array[String], lengths: Array[float]) -> void:
		bones = names; length = lengths
	func step(dt: float, root: Vector3, rest_dir: Callable, stiff: float, drag: float, push: Vector3) -> void:
		if p.size() != bones.size() or p[0].distance_to(root) > 60.0:
			p.clear(); v.clear()
			var q := root
			for i in bones.size(): q += rest_dir.call(i) * length[i]; p.append(q); v.append(Vector3.ZERO)
		var a := root
		var h := minf(dt, 0.033)
		for i in bones.size():
			var want: Vector3 = a + rest_dir.call(i) * length[i]
			v[i] += ((want - p[i]) * stiff + push) * h
			v[i] *= exp(-drag * h)
			var q := p[i] + v[i] * h
			q = a + (q - a).normalized() * length[i]
			if h > 0.0: v[i] = v[i].lerp((q - p[i]) / h, 0.5)
			p[i] = q; a = q
