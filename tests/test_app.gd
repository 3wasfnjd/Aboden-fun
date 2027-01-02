extends SceneTree
## Runs the whole game with two simulated controllers: placing, pointing at
## menu buttons, stick steering, jumping, carrying and resizing the world.
var app: Node3D
var hands := []
var fails := 0
var shots := false
func check(ok: bool, what: String) -> void:
	print("ok   " if ok else "FAIL ", what)
	if not ok: fails += 1
func frames(n: int) -> void:
	for i in n: await process_frame
func snap(n: String) -> void:
	if not shots: return
	await frames(6); await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png("/tmp/shots/app_%s.png" % n); print("shot ", n)
func pose(h: int, from: Vector3, to: Vector3) -> void:
	var t := Transform3D(Basis.looking_at(to - from, Vector3.UP), from)
	for p in ["aim", "grip"]: hands[h].set_pose(p, t, Vector3.ZERO, Vector3.ZERO, XRPose.XR_TRACKING_CONFIDENCE_HIGH)
func tap(h: int, what: String) -> void:
	hands[h].set_input(what, 1.0 if what in ["trigger", "grip"] else true); await frames(3)
	hands[h].set_input(what, 0.0 if what in ["trigger", "grip"] else false); await frames(3)
func item(id: String) -> Vector3:
	for it in app.board.items: if it.id == id: return app.board.content.to_global(it.node.position)
	return Vector3.INF
func click(id: String) -> bool:
	await frames(50)
	var p := item(id)
	if p == Vector3.INF: print("   no button ", id, " have ", app.board.items.map(func(i): return i.id)); return false
	pose(1, Vector3(0.2, 1.05, 0.75), p); await frames(3)
	var seen: bool = app.board.hover == id
	await tap(1, "trigger"); await frames(4); return seen
func play_until(f: Callable, steer: Callable, secs := 60.0) -> bool:
	var end: float = app.sim.age + secs
	while not f.call() and app.sim.age < end:
		if app.sim.playing() and app.at == app.At.PLAY: steer.call()
		await process_frame
	return f.call()
func stick(a: float) -> void: hands[0].set_input("thumbstick", Vector2(cos(a), -sin(a)))

func _initialize() -> void:
	SaveData.path = "user://apptest.json"
	if FileAccess.file_exists(SaveData.path): DirAccess.remove_absolute(ProjectSettings.globalize_path(SaveData.path))
	shots = OS.get_cmdline_user_args().has("--shots")
	await process_frame
	for i in 2:
		var t := XRControllerTracker.new(); t.type = XRServer.TRACKER_CONTROLLER
		t.name = ["left_hand", "right_hand"][i]; t.hand = [XRPositionalTracker.TRACKER_HAND_LEFT, XRPositionalTracker.TRACKER_HAND_RIGHT][i]
		XRServer.add_tracker(t); hands.append(t)
	app = load("res://scenes/main.tscn").instantiate(); root.add_child(app)
	if shots:
		var table := MeshInstance3D.new(); var bm := BoxMesh.new(); bm.size = Vector3(1.5, 0.05, 0.95); table.mesh = bm; var sm := StandardMaterial3D.new(); sm.shading_mode = 0; sm.albedo_color = Color("#6b4a33"); table.material_override = sm; table.position = Vector3(0, 0.675, -0.1); app.add_child(table)
	# a table as the headset would describe it: box anchor with its local z up
	var anchor := Transform3D(Basis(Vector3.RIGHT, -PI / 2), Vector3(0, 0.7, -0.1))
	var f := Surfaces.from_box(anchor, AABB(Vector3(-0.75, -0.475, -0.7), Vector3(1.5, 0.95, 0.7)))
	check(absf(f.xf.origin.y - 0.7) < 0.001 and f.half.is_equal_approx(Vector2(0.75, 0.475)), "table top height and size from a scanned box")
	app.surfaces.found = [f, {"xf": Transform3D.IDENTITY, "half": Vector2(50, 50), "kind": "floor"}]
	check(Surfaces.cast(app.surfaces.found, Vector3(0, 1.2, 0.8), Vector3(0, -0.5, -0.9), 0.0).kind == "table", "ray finds the table before the floor")
	check(Surfaces.cast(app.surfaces.found, Vector3(0, 1.2, 0.8), Vector3(0.9, -0.5, 0.3), 0.0).kind == "floor", "ray beside the table finds the floor")
	pose(0, Vector3(-0.25, 1.0, 0.8), Vector3(-0.25, 1.0, 2)); pose(1, Vector3(0.2, 1.05, 0.75), Vector3(0, 0.7, -0.1))
	await frames(40); check(app.at == app.At.PLACE and app.ring.visible, "ring shows where the world will stand"); await snap("place")
	await tap(1, "trigger")
	check(app.at == app.At.HOME and absf(app.hill.global_position.y - 0.7) < 0.01, "trigger pins the world on the table"); check(app.size < 0.0021 and app.size > 0.0012, "world is sized to the table")
	await frames(150); await snap("home")
	check(await click("hero_boy") and SaveData.d.hero == "boy" and app.board.items[0].id == "adventure", "first choice of hero leads home"); await frames(30); await snap("boyhome")
	check(app.view.skater.who == "boy" and app.view.skater.bird.has("fan"), "the boy skates with his falcon")
	check(await click("adventure") and app.board.items.size() == 8, "pointing and trigger opens the seven worlds")
	await frames(40); pose(1, Vector3(0.2, 1.05, 0.75), item("stage0")); await frames(30); await snap("orbit")
	check(app.board.hit(app.aims[1].global_position, (item("stage3") - app.aims[1].global_position).normalized()).get("id", "x") == "", "locked world cannot be chosen")
	await click("stage0")
	await play_until(func(): return app.sim.playing() and app.view.grow >= 1.0, func(): pass, 20)
	check(app.sim.stage == 0 and app.hud.visible, "first world opens with its line of guidance")
	# stick is relative to where the player looks: push right = skater goes right
	hands[0].set_input("thumbstick", Vector2(1, 0)); await frames(20)
	check(cos(app.sim.theta) > 0.95, "stick right skates right"); hands[0].set_input("thumbstick", Vector2(0, 1)); await frames(40)
	check(sin(app.sim.theta) < -0.9, "stick up skates away"); await tap(1, "ax_button"); check(app.sim.hop > 2.0, "A jumps")
	hands[0].set_input("thumbstick", Vector2.ZERO)
	pose(1, Vector3(0.2, 1.05, 0.75), app._spot(Vector2(-60, 40), 0)); hands[1].set_input("trigger", 1.0)
	var near := 999.0
	for i in 150: await process_frame; near = minf(near, app.sim.pos.distance_to(Vector2(-60, 40)))
	hands[1].set_input("trigger", 0.0); check(near < 24.0, "holding the trigger leads the skater to the pointed spot (%.0f)" % near)
	# drive real loops round the buds
	var s: Sim = app.sim
	var won := await play_until(func(): return s.mode == Sim.Mode.OVER, func():
		var c = null
		for o in s.props: if o.done == 0.0 and (c == null or o.p.distance_to(s.pos) < c.distance_to(s.pos)): c = o.p
		if c == null: return
		var m := Vector2.ZERO; var k := 0
		for o in s.props: if o.p.distance_to(c) < 32.0: m += o.p; k += 1
		m /= k; var a := (s.pos - m).angle()
		stick(a + PI / 2 + clampf((s.pos.distance_to(m) - 36.0) / 36.0, -1, 1) * 1.3)
		if shots and s.got == 9 and not shown.has("bloom"): shown.bloom = 1; root.get_texture().get_image().save_png("/tmp/shots/app_play.png"), 150)
	hands[0].set_input("thumbstick", Vector2.ZERO); await frames(20)
	check(won and s.won and app.at == app.At.RESULT, "blooming every bud wins the first world"); await frames(50); await snap("win")
	check(SaveData.d.unlocked == 2 and SaveData.d.medals[0] > 0, "second world unlocked and medal saved")
	await click("next"); await play_until(func(): return s.stage == 1 and s.playing(), func(): pass, 20); check(s.stage == 1, "next world follows")
	await frames(90); await tap(0, "menu_button"); check(app.at == app.At.PAUSE, "menu button pauses"); var a0 := s.age; await frames(30); check(s.age == a0, "nothing moves while paused"); await snap("pause")
	await click("settings"); await frames(40); await snap("settings"); await click("sfx"); check(not SaveData.d.sfx, "sound effects switch"); await click("sfx"); await click("back"); check(app.at == app.At.PAUSE, "settings return to the pause menu")
	await click("settings"); await click("lang"); check(not Lang.ar() and Lang.t("العالم التالي") == "Next world" and app.at == app.At.PAUSE, "language switches in place"); await click("lang"); check(Lang.ar(), "and back to Arabic"); await click("back")
	await click("resume"); check(app.at == app.At.PLAY, "resume"); app._away(); check(app.at == app.At.PAUSE, "leaving the headset pauses")
	# carry with one grip to the floor, then resize with both
	pose(1, Vector3(0.2, 1.1, 0.7), Vector3(1.9, 0, 0.5)); hands[1].set_input("grip", 1.0); await frames(60); hands[1].set_input("grip", 0.0); await frames(4)
	check(app.hill.global_position.distance_to(Vector3(1.9, 0, 0.5)) < 0.1, "one grip carries the world to the floor")
	var z0: float = app.size
	pose(0, Vector3(-0.1, 1, 0.5), Vector3(0, 1, 0)); pose(1, Vector3(0.1, 1, 0.5), Vector3(0, 1, 0)); hands[0].set_input("grip", 1.0); hands[1].set_input("grip", 1.0); await frames(4)
	pose(0, Vector3(-0.16, 1, 0.5), Vector3(0, 1, 0)); pose(1, Vector3(0.16, 1, 0.5), Vector3(0, 1, 0)); await frames(4); hands[0].set_input("grip", 0.0); hands[1].set_input("grip", 0.0); await frames(4)
	check(absf(app.size / z0 - 1.6) < 0.05, "two grips resize the world"); app.size = z0; app.settle(Vector3(0, 0.7, -0.1), z0)
	pose(0, Vector3(-0.25, 1.0, 0.8), Vector3(-0.25, 1.0, 2)); app.go_home(); await frames(60)
	for id in ["help", "back", "style", "back", "free", "free_2"]:
		check(await click(id), "button " + id)
		if id in ["help", "style"]: await frames(40); await snap(id)
		if id == "style":
			await click("hero_girl"); await frames(40)
			check(SaveData.d.hero == "girl" and app.view.skater.who == "girl" and app.view.skater.hero.has("braidL1"), "switching to the girl and her owl")
	await frames(200); check(s.mode == Sim.Mode.FREE and s.region == 2, "free skate in the lantern village"); app.pause(); await click("home"); await frames(90)
	await click("night"); await frames(200); await snap("night"); s.got = 25; for o in s.stars: o.ready = INF
	s.stars[0].ready = 0.0; s.stars[0].p = s.pos + Vector2.from_angle(s.theta) * 20.0
	check(await play_until(func(): return s.mode == Sim.Mode.COUNT, func(): pass, 5), "last star starts the countdown"); check(SaveData.d.lit, "celebration unlocked for replay")
	check(await play_until(func(): return s.mode == Sim.Mode.FIRE, func(): pass, 14), "countdown reaches the celebration"); await frames(200); await snap("fire")
	app.pause(); await click("skip"); await play_until(func(): return s.playing() and s.age > 4.0, func(): pass, 20); check(s.mode == Sim.Mode.ENDLESS, "2027 challenge"); await snap("endless")
	s.hp = 1; s.invincible = 0; s.hurt(); await frames(60); check(app.at == app.At.RESULT, "losing shows the result"); await snap("over"); await click("again"); await frames(120); check(s.mode == Sim.Mode.ENDLESS and s.hp == 3, "play again")
	print("FAILS=", fails); quit(1 if fails else 0)
var shown := {}
