class_name Models
extends RefCounted
## The cast and scenery, built in code as small painted-toy meshes.
## COLOR = paint, UV = (tint weight, glow when lit), UV2 = (sway, spin).

var v := PackedVector3Array()
var n := PackedVector3Array()
var c := PackedColorArray()
var uv := PackedVector2Array()
var uv2 := PackedVector2Array()
var idx := PackedInt32Array()
var xf := Transform3D.IDENTITY
var paint := Color.WHITE
var tint := 0.0
var glow := 0.0
var sway := 0.0
var spin := 0.0

func ink(hex: String, t := 0.0, g := 0.0) -> Models:
	paint = Color.html(hex).srgb_to_linear(); tint = t; glow = g
	return self

func at(x: float, y: float, z: float, yaw := 0.0, pitch := 0.0, roll := 0.0) -> Models:
	xf = Transform3D(Basis.from_euler(Vector3(pitch, yaw, roll)), Vector3(x, y, z))
	return self

func _vert(p: Vector3, nn: Vector3) -> int:
	v.append(xf * p); n.append((xf.basis * nn).normalized()); c.append(paint)
	uv.append(Vector2(tint, glow)); uv2.append(Vector2(sway, spin))
	return v.size() - 1

## Front faces are clockwise in Godot; orient every triangle by its normal.
func _tri(a: int, b: int, d: int) -> void:
	var f := (v[b] - v[a]).cross(v[d] - v[a])
	if f.dot(n[a] + n[b] + n[d]) > 0.0: idx.append_array([a, d, b])
	else: idx.append_array([a, b, d])

## profile: Vector2(radius, y) from bottom to top, smooth around and along.
func lathe(profile: Array, seg := 14, wobble := 0.0) -> Models:
	var base := v.size()
	var m := profile.size()
	for i in m:
		var a: Vector2 = profile[maxi(i - 1, 0)]
		var b: Vector2 = profile[mini(i + 1, m - 1)]
		var t := (b - a).normalized()
		for j in seg + 1:
			var f := TAU * j / seg
			var w := 1.0 + wobble * sin(f * 5.0 + 0.7) + wobble * 0.6 * sin(f * 3.0)
			var r: float = profile[i].x * w
			_vert(Vector3(cos(f) * r, profile[i].y, sin(f) * r), Vector3(cos(f) * t.y, -t.x, sin(f) * t.y) + Vector3.UP * 0.001)
	for i in m - 1:
		for j in seg:
			var a := base + i * (seg + 1) + j
			_tri(a, a + seg + 1, a + 1); _tri(a + 1, a + seg + 1, a + seg + 2)
	return self

func blob(r: Vector3, seg := 12, rings := 8) -> Models:
	var keep := xf
	var prof := []
	for i in rings + 1:
		var a := -PI / 2 + PI * i / rings
		prof.append(Vector2(maxf(cos(a), 0.0), sin(a)))
	var base := v.size()
	xf = Transform3D.IDENTITY
	lathe(prof, seg)
	xf = keep
	for i in range(base, v.size()):
		var p := v[i]
		v[i] = xf * (p * r); n[i] = (xf.basis * (p / r)).normalized()
	return self

## Box with a soft bevel: eight rounded corners faked with averaged normals.
func box(s: Vector3, soft := 0.35) -> Models:
	var h := s * 0.5
	for ax in 3:
		for sgn in [-1.0, 1.0]:
			var nn := Vector3.ZERO; nn[ax] = sgn
			var u := (ax + 1) % 3
			var w := (ax + 2) % 3
			var ids := []
			for k in [[-1, -1], [1, -1], [1, 1], [-1, 1]]:
				var p := nn * h[ax]
				p[u] = k[0] * h[u]; p[w] = k[1] * h[w]
				ids.append(_vert(p, (nn + (p / h) * soft * 0.5).normalized()))
			_tri(ids[0], ids[1], ids[2]); _tri(ids[0], ids[2], ids[3])
	return self

## Extruded polygon in XY, centred on z.
func slab(pts: PackedVector2Array, depth: float) -> Models:
	var tris := Geometry2D.triangulate_polygon(pts)
	for s in [-1.0, 1.0]:
		var ids := []
		for p in pts: ids.append(_vert(Vector3(p.x, p.y, s * depth * 0.5), Vector3(0, 0, s)))
		for i in range(0, tris.size(), 3): _tri(ids[tris[i]], ids[tris[i + 1]], ids[tris[i + 2]])
	var ccw := 1.0 if Geometry2D.is_polygon_clockwise(pts) else -1.0
	for i in pts.size():
		var a := pts[i]; var b := pts[(i + 1) % pts.size()]
		var e := (b - a).normalized()
		var nn := Vector3(-e.y, e.x, 0) * ccw
		var q := [_vert(Vector3(a.x, a.y, -depth / 2), nn), _vert(Vector3(b.x, b.y, -depth / 2), nn), _vert(Vector3(b.x, b.y, depth / 2), nn), _vert(Vector3(a.x, a.y, depth / 2), nn)]
		_tri(q[0], q[1], q[2]); _tri(q[0], q[2], q[3])
	return self

## Faceted gem standing on y=0.
func shard(r: float, h: float, sides := 6) -> Models:
	var ring := [[r * 0.72, 0.0], [r, h * 0.55], [0.0, h]]
	for i in 2:
		for j in sides:
			var a := TAU * j / sides; var b := TAU * (j + 1) / sides
			var p := [Vector3(cos(a) * ring[i][0], ring[i][1], sin(a) * ring[i][0]), Vector3(cos(b) * ring[i][0], ring[i][1], sin(b) * ring[i][0]), Vector3(cos(b) * ring[i + 1][0], ring[i + 1][1], sin(b) * ring[i + 1][0]), Vector3(cos(a) * ring[i + 1][0], ring[i + 1][1], sin(a) * ring[i + 1][0])]
			var nn: Vector3 = (p[1] - p[0]).cross(p[2] - p[0]).normalized()
			if nn.dot(p[0] + p[1]) < 0.0: nn = -nn
			var q := []
			for x in p: q.append(_vert(x, nn))
			_tri(q[0], q[1], q[2]); _tri(q[0], q[2], q[3])
	return self

func torus(R: float, r: float, seg := 28, side := 8) -> Models:
	var base := v.size()
	for i in seg + 1:
		var a := TAU * i / seg
		for j in side + 1:
			var b := TAU * j / side
			var nn := Vector3(cos(a) * cos(b), sin(a) * cos(b), sin(b))
			_vert(Vector3(cos(a), sin(a), 0) * R + nn * r, nn)
	for i in seg:
		for j in side:
			var a := base + i * (side + 1) + j
			_tri(a, a + side + 1, a + 1); _tri(a + 1, a + side + 1, a + side + 2)
	return self

func mesh() -> ArrayMesh:
	var arr := []; arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = v; arr[Mesh.ARRAY_NORMAL] = n; arr[Mesh.ARRAY_COLOR] = c
	arr[Mesh.ARRAY_TEX_UV] = uv; arr[Mesh.ARRAY_TEX_UV2] = uv2; arr[Mesh.ARRAY_INDEX] = idx
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return out

# --- the cast -------------------------------------------------------------

static func pine() -> ArrayMesh:
	var m := Models.new()
	m.ink("#6b4338").lathe([Vector2(3.0, 0), Vector2(2.2, 10)], 7)
	m.sway = 1.0
	for i in 4:
		var y := 7.0 + i * 9.0
		var r := 15.5 - i * 3.2
		m.ink("#ffffff", 1.0).lathe([Vector2(r * 0.4, y + 1.0), Vector2(r, y - 1.5), Vector2(r * 0.94, y + 0.8), Vector2(r * 0.52, y + 7.5), Vector2(r * 0.12, y + 14.0)], 11, 0.07)
		m.ink("#f6fbff").lathe([Vector2(r * 0.86, y + 2.1), Vector2(r * 0.80, y + 4.2), Vector2(r * 0.50, y + 9.0), Vector2(0.0, y + 15.6)], 11, 0.10)
	return m.mesh()

static func round_tree() -> ArrayMesh:
	var m := Models.new()
	m.ink("#6b4338").lathe([Vector2(2.8, 0), Vector2(1.8, 9), Vector2(1.6, 18)], 7)
	m.sway = 1.0
	m.ink("#ffffff", 1.0).at(0, 25, 0).blob(Vector3(12, 11, 12))
	m.at(-8, 19, 3).blob(Vector3(7.5, 7, 7.5), 10, 6); m.at(8, 20, -3).blob(Vector3(8, 7, 8), 10, 6); m.at(2, 18, 8).blob(Vector3(6.5, 6, 6.5), 10, 6)
	m.ink("#fffafa").at(0, 30.5, 0).blob(Vector3(9.6, 6.4, 9.6)); m.at(-8, 22.4, 3).blob(Vector3(5.8, 4.4, 5.8), 9, 6); m.at(8, 23.4, -3).blob(Vector3(6.2, 4.4, 6.2), 9, 6)
	return m.mesh()

static func house() -> ArrayMesh:
	var m := Models.new()
	m.ink("#f7e7d4").at(0, 11, 0).box(Vector3(30, 22, 24))
	m.ink("#ffffff", 1.0).at(0, 2, 0).box(Vector3(32, 4, 26))
	for x in [-14.6, 14.6]:
		for z in [-11.6, 11.6]: m.ink("#ffffff", 1.0).at(x, 11, z).box(Vector3(2.6, 22, 2.6))
	m.ink("#f7e7d4").at(0, 0, 0).slab(PackedVector2Array([Vector2(-15, 22), Vector2(15, 22), Vector2(0, 38)]), 23.0)
	for s in [-1.0, 1.0]:
		m.ink("#ffffff", 1.0).at(s * 9.4, 30.0, 0, 0, 0, -s * 0.82).box(Vector3(26, 2.4, 29))
		m.ink("#fafdff").at(s * 9.0, 32.2, 0, 0, 0, -s * 0.82).box(Vector3(24.5, 3.6, 30.5), 0.9)
	m.ink("#fafdff").at(0, 40.4, 0, 0, PI / 2).lathe([Vector2(0, -15.4), Vector2(2.6, -15.0), Vector2(3.2, 0), Vector2(2.6, 15.0), Vector2(0, 15.4)], 9)
	m.ink("#8b5a4b").at(8.5, 38, -5).box(Vector3(5, 14, 5)); m.ink("#fafdff").at(8.5, 45.6, -5).blob(Vector3(4, 2, 4), 8, 5)
	m.ink("#6d4030").at(0, 7, 12.2).box(Vector3(8, 14, 1)); m.ink("#ffd66a", 0, 0.5).at(2.4, 7, 13).blob(Vector3(0.9, 0.9, 0.9), 6, 4)
	for p in [Vector3(-9.3, 12.5, 12.2), Vector3(9.3, 12.5, 12.2), Vector3(0, 28.5, 11.8)]:
		m.ink("#6d4030").at(p.x, p.y, p.z).box(Vector3(7.4, 8.0, 0.8)); m.ink("#ffc765", 0, 1.0).at(p.x, p.y, p.z + 0.5).box(Vector3(5.8, 6.4, 0.8))
		m.ink("#6d4030").at(p.x, p.y, p.z + 1.0).box(Vector3(0.8, 6.4, 0.3)); m.at(p.x, p.y, p.z + 1.0).box(Vector3(5.8, 0.8, 0.3))
	for s in [-1.0, 1.0]:
		m.ink("#ffc765", 0, 1.0).at(s * 15.2, 12.5, 0).box(Vector3(0.8, 7, 7)); m.ink("#6d4030").at(s * 15.6, 12.5, 0).box(Vector3(0.4, 7, 0.9))
	return m.mesh()

static func beacon() -> ArrayMesh:
	var m := Models.new()
	for i in 5:
		var y := i * 13.0
		m.ink("#fff6e6" if i % 2 else "#ffffff", 0.0 if i % 2 else 1.0).lathe([Vector2(14.0 - i * 1.5, y), Vector2(12.6 - i * 1.5, y + 13)], 16)
	m.ink("#24424a").lathe([Vector2(6, 65), Vector2(11, 65), Vector2(11, 68), Vector2(5, 68)], 16)
	m.ink("#ffd877", 0, 1.3).lathe([Vector2(5.4, 68), Vector2(5.4, 78)], 12)
	for i in 6: m.ink("#24424a").at(cos(TAU * i / 6) * 6.6, 73, sin(TAU * i / 6) * 6.6).box(Vector3(1, 11, 1))
	m.ink("#ffffff", 1.0).at(0, 0, 0).lathe([Vector2(10, 78), Vector2(8, 82), Vector2(1, 92)], 16)
	m.ink("#fafdff").lathe([Vector2(8.6, 81.6), Vector2(6.4, 86), Vector2(0, 93.5)], 16)
	return m.mesh()

static func mill() -> ArrayMesh:
	var m := Models.new()
	m.ink("#f7e7d4").lathe([Vector2(15, 0), Vector2(10.5, 34), Vector2(10, 38)], 10)
	m.ink("#ffffff", 1.0).lathe([Vector2(12.5, 37), Vector2(11, 42), Vector2(0, 53)], 10); m.ink("#fafdff").lathe([Vector2(10.6, 42.4), Vector2(7, 47.5), Vector2(0, 54.6)], 10)
	m.ink("#ffc765", 0, 1.0).at(0, 20, 12.2).box(Vector3(5.5, 7, 1)); m.ink("#6d4030").at(0, 6, 14).box(Vector3(7, 12, 1))
	m.spin = 1.0
	for k in 4:
		var a := PI / 2 * k
		m.ink("#6d4030").at(cos(a) * 15, 38 + sin(a) * 15, 14.5, 0, 0, a).box(Vector3(30, 1.5, 1.2))
		m.ink("#fff3d6").at(cos(a) * 18 - sin(a) * 3.6, 38 + sin(a) * 18 + cos(a) * 3.6, 14.3, 0, 0, a).box(Vector3(22, 6.4, 0.6))
	m.ink("#a4473a").at(0, 38, 14.5).blob(Vector3(2.8, 2.8, 2.8), 8, 6)
	return m.mesh()

static func crystal() -> ArrayMesh:
	var m := Models.new()
	m.ink("#ffffff", 1.0, 0.28)
	m.at(0, -2, 0, 0.2, 0.0, 0.05).shard(8.5, 50); m.at(-9, -2, 3, 0.5, 0.1, 0.42).shard(5.5, 31); m.at(9, -2, 1, 0.9, -0.1, -0.38).shard(6, 36)
	m.at(1, -2, 9, 0.1, 0.45, 0.0).shard(4.4, 22); m.at(-3, -2, -8, 0.8, -0.4, 0.1).shard(5, 27)
	m.ink("#f4f8ff").at(0, 0, 0).lathe([Vector2(17, -1), Vector2(13, 2.6), Vector2(0, 4.4)], 12, 0.1)
	return m.mesh()

static func cloud() -> ArrayMesh:
	var m := Models.new()
	m.ink("#ffffff", 0.35)
	for p in [[0, 11, 0, 15], [-14, 7, 2, 10], [14, 8, -2, 11], [5, 7, 10, 9], [-6, 8, -10, 10], [22, 5, 3, 6], [-22, 5, -1, 6]]:
		m.at(p[0], p[1], p[2]).blob(Vector3(p[3], p[3] * 0.78, p[3]), 11, 7)
	return m.mesh()

static func mound() -> ArrayMesh:
	var m := Models.new()
	m.ink("#ffffff", 1.0).lathe([Vector2(46, -1.0), Vector2(44.5, 2.2), Vector2(38, 5.0), Vector2(22, 7.0), Vector2(0, 7.8)], 26, 0.045)
	return m.mesh()

static func star() -> ArrayMesh:
	var m := Models.new()
	var ring := []
	for i in 10: ring.append(Vector2.from_angle(PI / 2 + TAU * i / 10) * (10.5 if i % 2 == 0 else 5.2))
	m.ink("#ffc62e", 1.0, 0.16)
	for s in [-1.0, 1.0]:
		for i in 10:
			var a: Vector2 = ring[i]; var b: Vector2 = ring[(i + 1) % 10]
			var p := [Vector3(0, 0, s * 4.2), Vector3(a.x, a.y, s * 0.8), Vector3(b.x, b.y, s * 0.8)]
			var nn: Vector3 = (p[1] - p[0]).cross(p[2] - p[0]).normalized()
			if nn.z * s < 0.0: nn = -nn
			m._tri(m._vert(p[0], nn), m._vert(p[1], nn), m._vert(p[2], nn))
	for i in 10:
		var a: Vector2 = ring[i]; var b: Vector2 = ring[(i + 1) % 10]
		var nn := Vector3(a.x + b.x, a.y + b.y, 0).normalized()
		var q := [m._vert(Vector3(a.x, a.y, -0.8), nn), m._vert(Vector3(b.x, b.y, -0.8), nn), m._vert(Vector3(b.x, b.y, 0.8), nn), m._vert(Vector3(a.x, a.y, 0.8), nn)]
		m._tri(q[0], q[1], q[2]); m._tri(q[0], q[2], q[3])
	return m.mesh()

static func gift() -> ArrayMesh:
	var m := Models.new()
	m.ink("#f33c62").at(0, 0, 0).box(Vector3(20, 16, 20), 0.5); m.ink("#ff6a86").at(0, 9, 0).box(Vector3(22, 5, 22), 0.5)
	m.ink("#ffe07a", 0, 0.15).at(0, 1.2, 0).box(Vector3(4, 21, 22.6)); m.at(0, 1.2, 0).box(Vector3(22.6, 21, 4))
	m.at(-4.4, 14.5, 0, 0, 0, 0.5).blob(Vector3(5.2, 3, 2.6), 9, 6); m.at(4.4, 14.5, 0, 0, 0, -0.5).blob(Vector3(5.2, 3, 2.6), 9, 6); m.at(0, 13, 0).blob(Vector3(2, 2, 2), 8, 5)
	return m.mesh()

static func hole() -> ArrayMesh:
	var m := Models.new()
	m.ink("#0a1230").lathe([Vector2(17.5, 0.5), Vector2(0, 0.55)], 18, 0.06)
	m.ink("#ff5a4d", 0, 0.35).lathe([Vector2(21.5, 0.3), Vector2(20.5, 1.6), Vector2(17.2, 1.5), Vector2(16.6, 0.4)], 18, 0.06)
	for i in 9:
		var a := TAU * i / 9 + 0.2
		m.ink("#e9f8ff").at(cos(a) * 20.5, 0, sin(a) * 20.5, -a, 0.0, -0.75).shard(2.6, 7.5 + (i % 3) * 2.2, 4)
	return m.mesh()

static func warning() -> ArrayMesh:
	var m := Models.new()
	for i in 10:
		var a := TAU * i / 10
		m.ink("#ff4a3a", 0, 0.5).at(cos(a) * 21, 0.9, sin(a) * 21, -a + PI / 2).box(Vector3(8, 1.2, 2.4))
	m.at(0, 15, 0).lathe([Vector2(1.4, -4), Vector2(2.8, 6), Vector2(0, 8)], 8); m.at(0, 7, 0).blob(Vector3(2, 2, 2), 8, 5)
	return m.mesh()

static func gate() -> ArrayMesh:
	var m := Models.new()
	for s in [-1.0, 1.0]:
		for i in 6: m.ink("#ffffff", 1.0 if i % 2 == 0 else 0.0, 0.12 if i % 2 == 0 else 0.0).at(s * 22, i * 7.0, 0).lathe([Vector2(2.1, 0), Vector2(2.1, 7)], 8)
		m.ink("#ffe07a", 0, 1.2).at(s * 22, 45, 0).blob(Vector3(4, 4, 4), 10, 7)
		m.ink("#fafdff").at(s * 22, 0, 0).lathe([Vector2(7, -0.5), Vector2(5, 2.5), Vector2(0, 4)], 10)
	for i in 9:
		var f := (i + 1) / 10.0
		m.ink("#ffffff", 1.0, 0.5).at(lerpf(-22, 22, f), 42 - sin(f * PI) * 9, 0, 0, 0, PI).shard(2.8, 6.5, 4)
	return m.mesh()

static func hoop() -> ArrayMesh:
	var m := Models.new()
	m.ink("#ffffff", 1.0, 0.7).torus(19, 2.1)
	for i in 8:
		var a := TAU * i / 8
		m.ink("#fff8d8", 0, 1.0).at(cos(a) * 19, sin(a) * 19, 0).blob(Vector3(3, 3, 3), 8, 5)
	return m.mesh()

static func bud() -> ArrayMesh:
	var m := Models.new()
	m.ink("#3f8f6b").lathe([Vector2(1.1, 0), Vector2(0.9, 8)], 6); m.at(3, 3, 0, 0, 0, 0.5).blob(Vector3(3.6, 1, 1.8), 8, 5)
	m.ink("#ffffff", 1.0, 0.1).at(0, 0, 0).lathe([Vector2(0.8, 7), Vector2(3.8, 10.5), Vector2(3.2, 15), Vector2(0, 19)], 9)
	return m.mesh()

static func flower() -> ArrayMesh:
	var m := Models.new()
	m.sway = 1.0
	m.ink("#3f8f6b").lathe([Vector2(0.8, 0), Vector2(0.6, 8)], 5); m.at(2.6, 2.4, 0, 0, 0, 0.5).blob(Vector3(3.2, 0.9, 1.6), 7, 4)
	for i in 6:
		var a := TAU * i / 6
		m.ink("#ffffff", 1.0, 0.08).at(cos(a) * 4.1, 9.4, sin(a) * 4.1, -a, 0, 0.42).blob(Vector3(3.7, 1.0, 2.3), 8, 5)
	m.ink("#ffcf3f", 0, 0.5).at(0, 9.8, 0).blob(Vector3(2.5, 1.9, 2.5), 8, 5)
	return m.mesh()

static func fox() -> ArrayMesh:        # faces +x
	var m := Models.new()
	m.ink("#f0682f").at(0, 11, 0, 0, 0, 0.06).blob(Vector3(12, 6.6, 6), 14, 9); m.ink("#fff2d8").at(6, 9, 0).blob(Vector3(5.4, 4.8, 4.6))
	for x in [-7.0, 7.0]:
		for z in [-3.2, 3.2]: m.ink("#46303a").at(x, 0, z).lathe([Vector2(1.9, 0), Vector2(1.6, 4), Vector2(2.2, 9)], 7)
	m.ink("#f0682f").at(13, 18, 0).blob(Vector3(7, 6.2, 6.6), 14, 9); m.ink("#fff2d8").at(18.5, 16, 0).blob(Vector3(4.8, 2.9, 3.3)); m.at(13.5, 15.6, 0).blob(Vector3(6.2, 4, 6))
	m.ink("#2a1a22").at(23, 16.7, 0).blob(Vector3(1.4, 1.2, 1.3), 8, 5)
	for z in [-1.0, 1.0]:
		m.ink("#2a1a22").at(18.6, 19.6, z * 3.3).blob(Vector3(0.9, 1.4, 0.9), 8, 5)
		m.ink("#f0682f").at(11, 21, z * 4, 0, z * 0.28, 0.1).lathe([Vector2(2.9, 0), Vector2(2.0, 5), Vector2(0, 9.5)], 6); m.ink("#46303a").at(11.6, 25.6, z * 5.1, 0, z * 0.28, 0.1).lathe([Vector2(1.5, 0), Vector2(0, 4.8)], 6)
	m.ink("#f0682f").at(-16, 15, 0, 0, 0, -0.62).blob(Vector3(11, 4.8, 4.8), 12, 8); m.ink("#fff2d8").at(-23, 20, 0, 0, 0, -0.62).blob(Vector3(5, 3.9, 3.9))
	m.ink("#35c6b0").at(8.6, 14, 0, 0, 0, 0.5).lathe([Vector2(5.4, -1.3), Vector2(6, 0), Vector2(5.4, 1.3)], 12)
	return m.mesh()

static func snowball() -> ArrayMesh:
	var m := Models.new()
	m.ink("#f6fbff").blob(Vector3(13, 13, 13), 14, 10)
	for i in 11:
		var d := Vector3(sin(i * 2.4) * cos(i * 1.1), sin(i * 1.1), cos(i * 2.4) * cos(i * 1.1)) * 11.6
		m.ink("#cfe4f4" if i % 3 else "#8fb3cf").at(d.x, d.y, d.z).blob(Vector3.ONE * (2.6 + i % 4 * 0.7), 7, 5)
	return m.mesh()

static func lantern() -> ArrayMesh:
	var m := Models.new()
	m.ink("#2b3550").lathe([Vector2(3, 0), Vector2(1.3, 3), Vector2(1, 26)], 7); m.at(4, 26, 0).box(Vector3(10, 1.4, 1.4))
	m.ink("#ffffff", 1.0).at(8.6, 23.4, 0).lathe([Vector2(1, -1), Vector2(4, 0), Vector2(0.6, 2.6)], 8); m.ink("#ffcf6a", 0, 1.5).at(8.6, 18.6, 0).blob(Vector3(3.4, 4.2, 3.4), 9, 7)
	return m.mesh()

static func balloon() -> ArrayMesh:
	var m := Models.new()
	for i in 12:
		m.ink("#ffffff" if i % 2 else "#ffe8b8", 1.0 if i % 2 else 0.0, 0.10)
		var base := m.v.size()
		for a in 9:
			var y := lerpf(-27.0, 27.0, a / 8.0)
			var r: float = [5.0, 11.5, 18.0, 23.0, 25.5, 25.0, 21.0, 13.0, 0.0][a]
			for j in 3:
				var f := TAU * (i + j / 2.0) / 12
				m._vert(Vector3(cos(f) * r, y + 26, sin(f) * r), Vector3(cos(f), (a - 4) * 0.28, sin(f)))
		for a in 8:
			for j in 2:
				var q := base + a * 3 + j
				m._tri(q, q + 3, q + 1); m._tri(q + 1, q + 3, q + 4)
	m.ink("#b8713f").at(0, -19, 0).lathe([Vector2(0, -5), Vector2(6, -5), Vector2(7.2, 4), Vector2(6, 4), Vector2(5, -3)], 10)
	m.ink("#ffd06a", 0, 2.0).at(0, -8, 0).blob(Vector3(1.8, 3, 1.8), 7, 5)
	for i in 4: m.ink("#6d4030").at(cos(PI / 4 + i * PI / 2) * 5.4, -8, sin(PI / 4 + i * PI / 2) * 5.4).box(Vector3(0.6, 15, 0.6))
	return m.mesh()

static func planet(i: int) -> ArrayMesh:     # selectable floating islet, ~36 wide
	var th := Worlds.theme(i)
	var m := Models.new()
	m.ink(th.dark).lathe([Vector2(0, -27), Vector2(5, -23), Vector2(12, -15), Vector2(22, -8), Vector2(30, -3), Vector2(33, 1)], 18, 0.09)
	m.ink(th.snow).lathe([Vector2(31, -4), Vector2(35.5, -0.5), Vector2(35, 3.2), Vector2(30, 5.4), Vector2(21.5, 5.0)], 22, 0.03)
	m.ink(th.ice[0], 0, 0.06).lathe([Vector2(22.5, 4.9), Vector2(14, 6.0), Vector2(0, 6.6)], 22)
	for k in 9:
		var a := TAU * k / 9.0 + 0.35
		var q := 0.52 - 0.17 * sin(a)
		var spot := Transform3D(Basis(Vector3.UP, a * 2.0).scaled(Vector3.ONE * q), Vector3(cos(a) * 27.5, 4.6, sin(a) * 27.5))
		var go := func(y: float) -> Models: m.xf = spot * Transform3D(Basis.IDENTITY, Vector3(0, y, 0)); return m
		if i == 4 or (i == 6 and k % 2 == 0):
			m.ink([th.accent, th.bloom, th.main][k % 3], 0, 0.25); go.call(-2).shard(9, 50 - k % 3 * 9)
		elif i == 2 and k % 2 == 0:
			m.ink("#f7e7d4"); go.call(11).box(Vector3(26, 22, 22)); m.ink("#ffc765", 0, 1.0); go.call(11).box(Vector3(12, 9, 23)); m.ink(th.main); go.call(21).lathe([Vector2(21, 0), Vector2(0, 19)], 4); m.ink(th.snow); go.call(25).lathe([Vector2(16, 0), Vector2(0, 17)], 4)
		elif i == 5:
			m.ink("#ffffff"); go.call(7).blob(Vector3(21, 15, 17), 10, 7)
		elif i == 3 and k == 7:
			for j in 4: m.ink("#f65337" if j % 2 == 0 else "#fff6e6"); go.call(j * 15).lathe([Vector2(13 - j * 1.6, 0), Vector2(11.4 - j * 1.6, 15)], 10)
			m.ink("#ffd877", 0, 1.3); go.call(65).blob(Vector3(7, 7, 7), 8, 6)
		elif i == 0 and k % 2 == 0:
			m.ink("#6b4338"); go.call(0).lathe([Vector2(3, 0), Vector2(2, 18)], 6); m.ink(th.accent); go.call(27).blob(Vector3(15, 14, 15), 10, 7); m.ink(th.snow); go.call(34).blob(Vector3(11, 7.5, 11), 9, 6)
		else:
			m.ink(th.main); go.call(0).lathe([Vector2(15, 7), Vector2(7, 20), Vector2(13, 20), Vector2(5, 33), Vector2(9, 33), Vector2(0, 48)], 9); m.ink(th.snow); go.call(1.6).lathe([Vector2(8, 34.5), Vector2(0, 49)], 9); go.call(1.6).lathe([Vector2(11.6, 21.6), Vector2(5, 32)], 9)
	return m.mesh()

static func hat() -> ArrayMesh:          # the skater's bobble hat, tinted per suit
	var m := Models.new()
	m.ink("#ffffff", 1.0).at(0, 0, 0).lathe([Vector2(11.5, -6), Vector2(12.2, 0), Vector2(10.6, 6), Vector2(6.4, 10.4), Vector2(0, 12.4)], 20)
	m.ink("#fff1dc").at(0, -5.5, 0).torus_flat(11.4, 3.5)
	m.ink("#ffcb4c", 0, 0.08).at(0, 15.2, 0).blob(Vector3(5, 5, 5))
	return m.mesh()

func torus_flat(R: float, r: float) -> Models:
	xf = xf * Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3.ZERO); return torus(R, r, 26, 9)

static func skate() -> ArrayMesh:
	var m := Models.new()
	m.ink("#f0553a").at(-5, 15, 0).lathe([Vector2(6.6, -9), Vector2(6.2, 0), Vector2(6.9, 9)], 16); m.at(-5, 6.5, 0).blob(Vector3(7.2, 6.4, 6.4)); m.at(4, 4.6, 0).blob(Vector3(10.6, 5.2, 5.9), 16, 10)
	m.ink("#fff4e4").at(-5, 24, 0).torus_flat(6.3, 2.9); m.ink("#21406e").at(-0.5, -0.4, 0).box(Vector3(24, 2.0, 7.6), 0.6)
	for x in [-8.0, 6.5]: m.ink("#9fb9d2").at(x, -4, 0).box(Vector3(2.2, 6, 1.6))
	m.ink("#e6f6ff", 0, 0.05).at(0, 0, 0).slab(PackedVector2Array([Vector2(-15, -7), Vector2(14, -7), Vector2(18, -3.6), Vector2(19.6, -4.4), Vector2(16, -9.6), Vector2(-15, -9.6)]), 1.5)
	for i in 4: m.ink("#fff4e4").at(1.2 - i * 0.7, 9.6 + i * 3.4, 0, 0, 0, -0.25).box(Vector3(2.0, 1.2, 9.2 - i * 0.2), 0.6)
	return m.mesh()

static func owl_body() -> ArrayMesh:          # faces +x
	var m := Models.new()
	m.ink("#cfe6ff").blob(Vector3(9.5, 6.2, 6.0), 14, 9); m.ink("#fffaf1").at(3.5, -1.6, 0).blob(Vector3(6.2, 4.6, 4.6))
	m.at(6.4, 4.2, 0).blob(Vector3(6.4, 6.6, 7.2), 14, 10)
	for z in [-1.0, 1.0]:
		m.ink("#dfefff").at(10.6, 4.8, z * 3.0).blob(Vector3(1.8, 3.2, 3.0), 10, 7); m.ink("#ffc744", 0, 0.35).at(11.6, 5.0, z * 3.0).blob(Vector3(1.3, 2.1, 2.0), 10, 7); m.ink("#14223a").at(12.5, 5.1, z * 2.9).blob(Vector3(0.7, 1.2, 1.15), 8, 6)
		m.ink("#aecdea").at(4.6, 9.4, z * 4.6, 0, z * 0.5, 0.35).lathe([Vector2(1.8, 0), Vector2(0, 5.2)], 6)
	m.ink("#f09a2e").at(12.6, 2.8, 0, 0, 0, -2.0).lathe([Vector2(1.4, 0), Vector2(0, 3.8)], 6)
	for i in range(-2, 3): m.ink("#d6eaff" if i % 2 else "#a9c8e6").at(-12, 0.4, i * 2.2, -i * 0.16).blob(Vector3(6.4, 0.9, 1.7), 8, 5)
	return m.mesh()

static func owl_wings() -> ArrayMesh:
	var m := Models.new()
	for s in [-1.0, 1.0]:
		for layer in 3:
			for j in 7:
				var f := j / 6.0
				var ln := 25.0 - 6.0 * layer - 9.0 * f
				var a: float = s * (PI / 2 - 0.30 + f * 0.95)
				var root := Vector3(4.0 - j * 1.5, 1.0 + layer * 0.9, s * 3.0)
				var d := Vector3(cos(a), 0, sin(a))
				var p := root + d * ln * 0.5
				m.ink([["#8fb2d2", "#d8e5f6"], ["#cfe4fa", "#e6f2ff"], ["#fff7e3", "#fffdf6"]][layer][j % 2])
				m.at(p.x, p.y, p.z, -a).blob(Vector3(ln * 0.55, 0.55, 2.5 - layer * 0.2), 8, 5)
	return m.mesh()

static var _fonts := {}
static func _sdf(path: String) -> FontFile:
	if not _fonts.has(path):
		var f: FontFile = load(path)
		f.multichannel_signed_distance_field = true; f.msdf_pixel_range = 16; f.msdf_size = 64; f.generate_mipmaps = true
		_fonts[path] = f
	return _fonts[path]
static func font(weight := 600) -> Font: return _sdf("res://assets/fonts/Alexandria-%d.ttf" % (800 if weight >= 700 else 600))
static func icons() -> Font: return _sdf("res://assets/fonts/Icons.otf")

## Solid lettering; same vertex layout as the scenery.
static func text(s: String, size: float, depth: float, front: String, side: String, weight := 700, t := 0.0, g := 0.0) -> ArrayMesh:
	var tm := TextMesh.new()
	tm.font = load("res://assets/fonts/Alexandria-800.ttf"); tm.font_size = 64; tm.text = s; tm.pixel_size = size / 64.0; tm.depth = depth; tm.curve_step = 1.2
	tm.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	var out := ArrayMesh.new()
	for k in tm.get_surface_count():
		var a := tm.surface_get_arrays(k)
		var nn: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
		var vs: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var low := tm.get_aabb().position.y
		for i in vs.size(): vs[i].y -= low
		var col := PackedColorArray(); var u := PackedVector2Array(); var u2 := PackedVector2Array()
		var cf := Color.html(front).srgb_to_linear(); var cs := Color.html(side).srgb_to_linear()
		for q in nn:
			var is_front := q.z > 0.7
			col.append(cf if is_front else cs); u.append(Vector2(t, g if is_front else g * 0.3)); u2.append(Vector2.ZERO)
		var arr := []; arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = vs; arr[Mesh.ARRAY_NORMAL] = nn; arr[Mesh.ARRAY_COLOR] = col
		arr[Mesh.ARRAY_TEX_UV] = u; arr[Mesh.ARRAY_TEX_UV2] = u2; arr[Mesh.ARRAY_INDEX] = a[Mesh.ARRAY_INDEX]
		out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return out
