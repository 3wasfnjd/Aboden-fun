extends SceneTree
## Desktop look-check: renders chosen moments to PNG. Not a headset capture.
func _initialize() -> void:
	SaveData.path = "user://shot.json"; SaveData.ensure()
	var what := OS.get_cmdline_user_args()
	await process_frame
	var root_ := Node3D.new(); root.add_child(root_)
	var env := WorldEnvironment.new(); env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_COLOR; env.environment.background_color = Color("#8d8377"); root_.add_child(env)
	var table := MeshInstance3D.new(); var bm := BoxMesh.new(); bm.size = Vector3(1.9, 0.05, 1.3); table.mesh = bm
	var sm := StandardMaterial3D.new(); sm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; sm.albedo_color = Color("#6b4a33"); table.material_override = sm; table.position.y = 0.695; root_.add_child(table)
	var view := View.new(); root_.add_child(view)
	var sim := Sim.new(5); view.sim = sim
	var s := 0.0021
	view.transform = Transform3D(Basis.from_scale(Vector3.ONE * s), Vector3(0, 0.72 + View.SKIRT * s, 0))
	var cam := Camera3D.new(); root_.add_child(cam); cam.fov = 48
	sim.event.connect(func(k, at, d):
		if k == "ringed": view.meadow(d); view.close_trail(d.size())
		if k == "fire": view.shatter_six()
		if k == "star": view.burst(at, Color(1, 0.7, 0.15)))
	if what.has("orbit"):
		var b := Board.new(); root_.add_child(b); SaveData.d.unlocked = 5; SaveData.d.medals = [3, 2, 3, 1, 0, 0, 0]; b.orbit(); b.position = Vector3(0, 1.3, 0.2); b.point("stage2")
		view.visible = false; cam.look_at_from_position(Vector3(0, 1.28, 1.02), Vector3(0, 1.28, 0))
		for l in ["ar", "en"]:
			SaveData.d.lang = l
			for m in ["pick", "home", "orbit", "look", "settings", "controls", "win", "hud", "guide"]:
				match m:
					"pick": b.pick(); b.point("hero_boy")
					"home": b.home(true, 1480); b.point("night")
					"orbit": b.orbit(); b.point("stage2")
					"look": b.look(); b.point("suit1")
					"settings": b.settings()
					"controls": b.controls()
					"win": b.dialog(Lang.f("أضأت %s", [Lang.t("قرية الفوانيس")]), Lang.f("%s ثانية", [41]), ["next", "العالم التالي", "play"], [["again", "أعدها", "replay"], ["adventure", "العوالم", "world"], ["home", "الرئيسية", "home"]], 2)
					"hud": b.hud(); b.set_hud(Lang.num("12 / 18"), Lang.num(34), 2, Lang.t("استدرج كرة الثلج نحو البلّور • اقفز فوقها"), 0.62)
					"guide": b.guide("scan")
				for i in 110: b.update(1.0 / 60)
				for i in 4: await process_frame
				await RenderingServer.frame_post_draw
				root.get_texture().get_image().save_png("/tmp/shots/ui_%s_%s.png" % [m, l])
			b.guide("busy")
		quit(); return
	for w in what:
		var eye := Vector3(0, 1.5, 1.05); var look := Vector3(0, 0.84, -0.03)
		SaveData.d.skin = 0; sim.start_home(); view._fresh(); view.grow = 1.0
		var secs := 3.0
		var steer := func(i): return
		if w.begins_with("stage"):
			var k := int(w.substr(5)); sim.start_stage(k); secs = 4.5
			steer = func(i): sim.wish = -PI / 2 + i * 0.011; if i % 150 == 149: sim.jump()
		elif w == "night": sim.start_night(); steer = func(i): sim.wish = i * 0.022; secs = 7.0
		elif w == "count": sim.start_night(); sim.got = 26; sim.start_count(); secs = 6.3
		elif w == "fire": sim.start_fire(); secs = 4.1; eye = Vector3(0, 1.45, 1.75); look = Vector3(0, 1.25, 0)
		elif w.begins_with("endless"): sim.start_endless(); sim.region = int(w.substr(7)); secs = 7.0; steer = func(i): sim.wish = -0.9 + sin(i * 0.006) * 2.4
		elif w.begins_with("trail"):
			SaveData.d.skin = int(w.substr(5)); sim.start_free([1, 4, 0, 2, 3, 6][SaveData.d.skin]); sim.stars = []; sim.rocks = []; secs = 5.2; steer = func(i): sim.combo = 3; sim.wish = -0.4 + i * 0.022 if i < 285 else -0.4 + 285 * 0.022 + (i - 285) * 0.004
			eye = Vector3(0.12, 1.22, 0.62); look = Vector3(0, 0.84, 0.02)
		elif w.begins_with("hero"):      # heroG_run, heroB_jump ...
			SaveData.d.hero = "girl" if w[4] == "G" else "boy"; SaveData.d.skin = 0
			sim.start_night(); sim.stars = []; secs = 2.05; steer = func(i): sim.wish = -0.3 + i * (0.030 if w.ends_with("turn") else 0.004)
			if w.ends_with("jump"): steer = func(i): sim.wish = -0.3 + i * 0.004; if i == 103: sim.jump()
			if w.ends_with("win"): steer = func(i): sim.wish = -0.3; if i == 20: sim.won = true; sim.mode = Sim.Mode.OVER
		elif w == "close": sim.start_night(); secs = 1.6; steer = func(i): sim.wish = -0.5 + i * 0.03
		for i in int(secs * 60):
			steer.call(i); sim.tick(1.0 / 60); view.update(1.0 / 60)
			if i % 40 == 0: await process_frame
		if w == "icon":
			env.environment.background_color = Color("#0d2a52"); table.visible = false
			for d in view.digits: d.visible = false
			var c2 := view.transform * View.bent(Vector3(sim.pos.x, 27, sim.pos.y)); look = c2; eye = c2 + Vector3(0.10, 0.075, 0.24).rotated(Vector3.UP, view.skater.yaw + PI / 2 - 0.5)
		if w.begins_with("hero"):
			var c3 := view.transform * View.bent(Vector3(sim.pos.x, 34 + sim.hop, sim.pos.y)); look = c3
			var ang: float = view.skater.yaw + {"run": 0.75, "turn": 1.0, "jump": 0.6, "win": 0.35, "back": 2.5}[w.get_slice("_", 1)]
			eye = c3 + Vector3(cos(ang), 0.30, -sin(ang)) * 0.26
		if w == "close":
			var c := view.transform * View.bent(Vector3(sim.pos.x, 24, sim.pos.y)); look = c; eye = c + Vector3(0.16, 0.10, 0.22)
		cam.look_at_from_position(eye, look)
		view.update(0.0001)
		for i in 3: await process_frame
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png("/tmp/shots/%s.png" % w)
		print("shot ", w, " draws=", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), " tris=", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))
	quit()
