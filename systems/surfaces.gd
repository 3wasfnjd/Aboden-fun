class_name Surfaces
extends Node
## Finds the real tables and floor (from the headset's saved room setup) and
## pins the little world to the room with a spatial anchor. Every feature is
## optional: with no permission or no room data, the floor and hand-placing
## on any height still work.

signal anchored(node: Node3D)
signal scanned(tables: int)

const PERMISSION := "com.oculus.permission.USE_SCENE"
var scene_mgr: Node
var anchor_mgr: Node
var found: Array = []          # {xf, half: Vector2, kind}
var nodes: Array = []
var asked := false
var allowed := false
var capturing := false
var has_room := false
var _want := false
var _pins := 0

func start(origin: Node3D) -> void:
	add_to_group("room_scan")
	if not ClassDB.class_exists("OpenXRFbSceneManager") or not OS.has_feature("android"): return
	scene_mgr = ClassDB.instantiate("OpenXRFbSceneManager")
	scene_mgr.set("auto_create", false); scene_mgr.set("default_scene", load("res://scenes/room_anchor.tscn"))
	scene_mgr.connect("openxr_fb_scene_data_missing", func(): scanned.emit(0))
	scene_mgr.connect("openxr_fb_scene_capture_completed", _on_capture)
	origin.add_child(scene_mgr)
	anchor_mgr = ClassDB.instantiate("OpenXRFbSpatialAnchorManager")
	anchor_mgr.set("scene", load("res://scenes/anchor.tscn"))
	anchor_mgr.connect("openxr_fb_spatial_anchor_tracked", _on_tracked)
	origin.add_child(anchor_mgr)
	get_tree().on_request_permissions_result.connect(_on_permission)

## Called once the session runs: reads the room the headset already knows.
func look() -> void:
	if scene_mgr == null or asked: return
	asked = true
	if OS.request_permission(PERMISSION): _on_permission(PERMISSION, true)

func _on_permission(p: String, ok: bool) -> void:
	if p != PERMISSION or allowed: return
	allowed = ok
	if ok: scene_mgr.call_deferred("create_scene_anchors")
	if ok and _want: _want = false; scan()

## Opens the headset's own Space Setup. Only ever started by the player.
func scan() -> void:
	if scene_mgr == null: scanned.emit(-1); return
	if not allowed:
		_want = true; asked = true
		if OS.request_permission(PERMISSION): _on_permission(PERMISSION, true)
		return
	if scene_mgr.call("is_scene_capture_supported"):
		capturing = true; scene_mgr.call("request_scene_capture", "")
	else: scanned.emit(-1)

func _on_capture(_ok: bool) -> void:
	capturing = false
	if scene_mgr.call("are_scene_anchors_created"): scene_mgr.call("remove_scene_anchors")
	nodes.clear(); found.clear()
	scene_mgr.call("create_scene_anchors")

func anchor_ready(n: Node3D) -> void:
	nodes.append(n)
	refresh.call_deferred()

func refresh() -> void:
	found.clear()
	nodes = nodes.filter(func(n): return is_instance_valid(n))
	for n in nodes:
		var k: String = n.kind()
		var t: Transform3D = n.global_transform
		if k == "floor": has_room = true; found.append({"xf": Transform3D(Basis.IDENTITY, t.origin), "half": Vector2(50, 50), "kind": "floor"}); continue
		if k != "furniture": continue
		if n.has_box: found.append(from_box(t, n.box))
		elif n.has_rect:
			var r: Rect2 = n.rect
			found.append(from_box(t, AABB(Vector3(r.position.x, r.position.y, 0), Vector3(r.size.x, r.size.y, 0))))
	scanned.emit(found.filter(func(f): return f.kind == "table").size())

## The level top face of a scanned box, whichever way its axes point.
static func from_box(t: Transform3D, b: AABB) -> Dictionary:
	var up := 0
	for i in 3: if absf(t.basis[i].normalized().y) > absf(t.basis[up].normalized().y): up = i
	var c := t * b.get_center()
	var top := c.y + absf(t.basis[up].y) * b.size[up] * 0.5
	var ax := (up + 1) % 3; var az := (up + 2) % 3
	var x := t.basis[ax]; x.y = 0.0; x = x.normalized()
	return {"xf": Transform3D(Basis(x, Vector3.UP, x.cross(Vector3.UP)), Vector3(c.x, top, c.z)), "half": Vector2(b.size[ax], b.size[az]) * 0.5, "kind": "table"}

## Nearest level surface along a ray: {at, kind, half, xf}. Falls back to the
## tracked floor, then to the height the world already stands on.
static func cast(list: Array, from: Vector3, dir: Vector3, fallback_y: float) -> Dictionary:
	var best := {}
	var has_floor := false
	for f in list:
		if f.kind == "floor": has_floor = true
		if dir.y > -0.02: continue
		var k: float = (f.xf.origin.y - from.y) / dir.y
		if k <= 0.0 or k > 6.0: continue
		var p := from + dir * k
		var q: Vector3 = f.xf.affine_inverse() * p
		if absf(q.x) > f.half.x + 0.06 or absf(q.z) > f.half.y + 0.06: continue
		if best.is_empty() or k < best.k: best = {"at": p, "k": k, "kind": f.kind, "half": f.half, "xf": f.xf}
	if best.is_empty() and dir.y < -0.02:
		var y := fallback_y if fallback_y < from.y - 0.05 else 0.0
		var k := (y - from.y) / dir.y
		if k > 0.0 and k < 6.0: best = {"at": from + dir * k, "k": k, "kind": "floor" if y < 0.15 else "level", "half": Vector2(50, 50), "xf": Transform3D(Basis.IDENTITY, Vector3(0, y, 0))}
	return best

func pin(xf: Transform3D) -> void:
	if anchor_mgr == null: return
	_pins += 1
	for u in anchor_mgr.call("get_anchor_uuids"): anchor_mgr.call("untrack_anchor", u)
	anchor_mgr.call("create_anchor", xf, {"pin": _pins})

## Brings back last session's spot if the headset still recognises the room.
func recall() -> bool:
	if anchor_mgr == null or SaveData.d.anchor == "": return false
	anchor_mgr.call("load_anchor", StringName(SaveData.d.anchor), {"pin": 0}, 0)
	return true

func _on_tracked(node: Object, entity: Object, is_new: bool) -> void:
	if is_new:
		if int(entity.call("get_custom_data").get("pin", 0)) != _pins: return
		SaveData.d.anchor = str(entity.call("get_uuid")); SaveData.store()
		entity.call("save_to_storage", 0)
	elif _pins > 0: return
	anchored.emit(node as Node3D)
