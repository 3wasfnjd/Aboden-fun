class_name Pool
extends MultiMeshInstance3D
## A batch of identical things drawn in one call. Packs per-instance values
## into the matrix the way prop.gdshader / glow / spark / trail expect.

var count := 0
var cursor := 0

static func make(parent: Node, mesh: Mesh, shader: String, size: int, params := {}) -> Pool:
	var p := Pool.new()
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_colors = true; mm.use_custom_data = true
	mm.mesh = mesh; mm.instance_count = size; mm.visible_instance_count = 0
	p.multimesh = mm
	var mat := ShaderMaterial.new()
	mat.shader = load("res://shaders/%s.gdshader" % shader)
	for k in params: mat.set_shader_parameter(k, params[k])
	p.material_override = mat
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.custom_aabb = AABB(Vector3(-700, -200, -700), Vector3(1400, 1600, 1400))
	parent.add_child(p)
	return p

func param(k: String, val: Variant) -> void:
	(material_override as ShaderMaterial).set_shader_parameter(k, val)

func begin() -> void: count = 0
func finish() -> void: multimesh.visible_instance_count = count

func prop(p: Vector3, scale_ := 1.0, yaw := 0.0, tint := Color.WHITE, motion := 0.0, phase := 0.0, lit := 0.0, birth := -99.0, death := 1e6, lift := 0.0, squash := 0.0) -> void:
	if count >= multimesh.instance_count: return
	multimesh.set_instance_transform(count, Transform3D(Basis(Vector3(scale_, yaw, birth), Vector3(motion, phase, lit), Vector3(death, lift, squash)), p))
	multimesh.set_instance_custom_data(count, tint); multimesh.set_instance_color(count, Color.WHITE)
	count += 1

func part(t: Transform3D, col: Color, rough := 0.6, metal := 0.0, glow := 0.0) -> void:
	if count >= multimesh.instance_count: return
	multimesh.set_instance_transform(count, t); multimesh.set_instance_color(count, col)
	multimesh.set_instance_custom_data(count, Color(rough, metal, glow, 1))
	count += 1

## Ring-buffer write for short-lived or trailing instances.
func push(x: Vector3, y: Vector3, z: Vector3, o: Vector3, col: Color) -> int:
	var i := cursor
	cursor = (cursor + 1) % multimesh.instance_count
	multimesh.visible_instance_count = maxi(multimesh.visible_instance_count, i + 1)
	multimesh.set_instance_transform(i, Transform3D(Basis(x, y, z), o)); multimesh.set_instance_color(i, col)
	multimesh.set_instance_custom_data(i, Color.WHITE)
	return i

func wipe() -> void:
	cursor = 0; count = 0; multimesh.visible_instance_count = 0
