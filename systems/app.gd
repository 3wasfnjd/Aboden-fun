extends Node3D
## MADAR for Meta Quest 3: mixed reality start-up, hands, menus and flow.
## The studio logo appears once, as the headset's own launch splash.

enum At { PLACE, HOME, PLAY, PAUSE, RESULT }

var xr: OpenXRInterface
var origin: XROrigin3D
var head: XRCamera3D
var grips: Array[XRController3D] = []
var aims: Array[XRController3D] = []
var hill: Node3D                 # where the world stands (on the surface)
var view: View
var sim: Sim
var sound: Sound
var surfaces: Surfaces
var board: Board
var hud: Board
var title: Node3D
var greet: Label3D
var ring: MeshInstance3D
var hint: Label3D
var beams: Array[MeshInstance3D] = []
var dots: Array[MeshInstance3D] = []

var at := At.PLACE
var size := 0.0021               # metres per world unit
var anchor: Node3D
var anchor_off := Transform3D.IDENTITY
var toast := ""
var toast_end := 0.0
var clock := 0.0
var carrying := -1
var carry_yaw := 0.0
var level_y := 0.0
var placed := false
var spot := {}
var trig := [false, false]
var was_grip := [false, false]
var two := {}
var steering := -1
var preview := false
var failed := false
var ready_xr := false
var back_to := "home"
var _wait := 0.0
var _hand := 1

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	SaveData.ensure()
	preview = OS.get_cmdline_user_args().has("--preview")
	get_viewport().transparent_bg = true
	origin = XROrigin3D.new(); add_child(origin)
	head = XRCamera3D.new(); head.near = 0.03; head.far = 30.0; origin.add_child(head)
	var we := WorldEnvironment.new(); var env := Environment.new()
	env.background_mode = Environment.BG_COLOR; env.background_color = Color(0, 0, 0, 0); env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	we.environment = env; add_child(we)
	for i in 2:
		for pose in ["grip", "aim"]:
			var c := XRController3D.new(); c.tracker = &"left_hand" if i == 0 else &"right_hand"; c.pose = pose; origin.add_child(c)
			if pose == "grip": grips.append(c); c.button_pressed.connect(press.bind(i))
			else: aims.append(c)
	hill = Node3D.new(); add_child(hill)
	sim = Sim.new(); sim.event.connect(_on_event)
	view = View.new(); view.sim = sim; hill.add_child(view); view.boom.connect(func(p): sound.play("boom%d" % (randi() % 3), view.to_global(p), 1.0, randf_range(0.9, 1.15)); sound.play("rocket", view.to_global(p * Vector3(1, 0.2, 1)), -12.0))
	sound = Sound.new(); add_child(sound)
	board = Board.new(); add_child(board); hud = Board.new(); add_child(hud); hud.hud()
	_build_title(); _build_pointers()
	surfaces = Surfaces.new(); add_child(surfaces); surfaces.start(origin)
	surfaces.anchored.connect(_on_anchor); surfaces.scanned.connect(_on_scanned)
	sim.start_home()
	xr = XRServer.find_interface("OpenXR") as OpenXRInterface
	if preview:
		env.background_color = Color("#8d8377"); get_viewport().transparent_bg = false; ready_xr = true
		head.position = Vector3(0, 1.45, 0.95); head.rotation_degrees = Vector3(-24, 0, 0); head.fov = 62
	else:
		if xr == null or (not xr.is_initialized() and not xr.initialize()): _stop("تعذّر تشغيل الواقع المختلط. أعد فتح اللعبة من النظارة."); return
		get_viewport().use_xr = true
		if not xr.get_supported_environment_blend_modes().has(XRInterface.XR_ENV_BLEND_MODE_ALPHA_BLEND): _stop("اللعبة تحتاج رؤية الغرفة."); return
		xr.environment_blend_mode = XRInterface.XR_ENV_BLEND_MODE_ALPHA_BLEND
		xr.session_begun.connect(_on_session); xr.session_focussed.connect(func(): ready_xr = true)
		xr.session_visible.connect(_away); xr.session_stopping.connect(_away); xr.pose_recentered.connect(_recentred)
	enter_place(true)

func _stop(msg: String) -> void:
	failed = true; push_error(msg)
	hill.visible = false; hint.text = msg; hint.visible = true; hint.position = Vector3(0, 1.4, -1.2)

func _on_session() -> void:
	Engine.physics_ticks_per_second = 72
	var rates: Array = xr.get_available_display_refresh_rates()
	if rates.has(90.0) or rates.has(90): xr.display_refresh_rate = 90.0
	xr.render_target_size_multiplier = 1.0
	if "foveation_level" in xr: xr.foveation_level = 1; xr.foveation_dynamic = true

func _notification(what: int) -> void:
	if what in [NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_APPLICATION_PAUSED]: _away()

func _away() -> void:
	SaveData.store()
	if at == At.PLAY: pause()

func _recentred() -> void:
	if anchor == null or not is_instance_valid(anchor):
		if placed: enter_place(false)

# --- building bits --------------------------------------------------------

func _build_title() -> void:
	title = Node3D.new(); add_child(title)
	for p in [["آخر لفّة", 0.125, 0.0, "#fff4d6", "#c9793a"], ["مَدار", 0.062, 0.145, "#ffd983", "#a8602f"]]:
		var m := MeshInstance3D.new(); m.mesh = Models.text(p[0], p[1], 0.02, p[3], p[4], 700, 0.0, 0.06); m.position.y = p[2]
		var s := ShaderMaterial.new(); s.shader = load("res://shaders/mini.gdshader"); m.material_override = s; title.add_child(m)

func _flat(col: Color, prio := 12) -> StandardMaterial3D:
	var m := StandardMaterial3D.new(); m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; m.albedo_color = col; m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; m.render_priority = prio; return m

func _build_pointers() -> void:
	for i in 2:
		var b := MeshInstance3D.new(); var c := CylinderMesh.new(); c.top_radius = 0.0006; c.bottom_radius = 0.0022; c.height = 1.0; c.radial_segments = 6; c.rings = 1; b.mesh = c
		b.material_override = _flat(Color(1.0, 0.88, 0.55, 0.75)); add_child(b); beams.append(b)
		var d := MeshInstance3D.new(); var s := SphereMesh.new(); s.radius = 0.0065; s.height = 0.013; s.radial_segments = 12; s.rings = 6; d.mesh = s; d.material_override = _flat(Color("#ffe6a6"), 14); add_child(d); dots.append(d)
		var wand := MeshInstance3D.new(); var w := CapsuleMesh.new(); w.radius = 0.013; w.height = 0.10; wand.mesh = w; wand.rotation_degrees.x = -90; wand.position.z = 0.02
		wand.material_override = _flat(Color("#21406e")); grips[i].add_child(wand)
	ring = MeshInstance3D.new(); var t := TorusMesh.new(); t.inner_radius = 0.985; t.outer_radius = 1.015; t.rings = 72; t.ring_segments = 6; ring.mesh = t; ring.material_override = _flat(Color("#9fe7ff")); add_child(ring)
	hint = Label3D.new(); hint.font = Models.font(); hint.font_size = 72; hint.pixel_size = 0.00042; hint.outline_size = 20; hint.outline_modulate = Color("#0a1c3d"); hint.modulate = Color("#fff4d6"); hint.line_spacing = 10; add_child(hint)
	greet = hint.duplicate(); greet.pixel_size = 0.00072; greet.modulate = Color("#ffdf86"); greet.text = "أهلًا بالعام الجديد\nكل نهاية تترك أثرًا\nوكل بداية تنتظر خطوتك"; greet.visible = false; add_child(greet)

# --- placing the world -----------------------------------------------------

func enter_place(first: bool) -> void:
	at = At.PLACE; board.clear(); hud.visible = false; carrying = -1; _wait = 0.0
	if first: placed = false; hill.visible = false; surfaces.recall()

func _place_tick(dt: float) -> void:
	_wait += dt
	if not ready_xr: hint.visible = false; ring.visible = false; return
	if _wait > 0.4: surfaces.look()
	spot = _aim_surface(_hand)
	if spot.is_empty(): spot = _aim_surface(1 - _hand)
	var f := -head.global_basis.z; f.y = 0; f = f.normalized() if f.length() > 0.01 else Vector3.FORWARD
	hint.visible = true
	hint.text = "ثبّت عالمك\nوجّه اليد على الطاولة أو الأرض واضغط الزناد\nأو ضع اليد فوق أي سطح واضغط A"
	if surfaces.capturing: hint.text = "امسح غرفتك ثم ارجع للعبة"
	elif surfaces.allowed and not surfaces.has_room and _wait > 4.0: hint.text += "\nلم أجد طاولات محفوظة • اضغط B لمسح الغرفة"
	hint.global_position = hint.global_position.lerp(head.global_position + f * 1.25 + Vector3.UP * 0.02, minf(1.0, dt * 4.0) if _wait > 0.6 else 1.0)
	_face(hint, head.global_position)
	ring.visible = not spot.is_empty()
	if ring.visible:
		var s := _fit(spot)
		ring.global_transform = Transform3D(Basis.from_scale(Vector3(s * View.EDGE, 0.05 + s * 20, s * View.EDGE) * (1.0 + 0.015 * sin(clock * 5.0))), spot.at + Vector3.UP * 0.004)

func _fit(s: Dictionary) -> float:
	if placed: return size
	if SaveData.d.scale > 0.0 and s.kind != "floor": return SaveData.d.scale
	match s.kind:
		"floor": return 0.0032
		"table": return clampf(minf(s.half.x, s.half.y) * 1.06 / View.EDGE, 0.00125, 0.0026)
	return 0.0019

func _aim_surface(h: int) -> Dictionary:
	var c := aims[h]
	if not preview and not c.get_has_tracking_data(): return {}
	return Surfaces.cast(surfaces.found, c.global_position, -c.global_basis.z, level_y)

## Put the world down facing the player.
func settle(p: Vector3, s: float, yaw := INF) -> void:
	var to := head.global_position - p
	if yaw == INF: yaw = atan2(to.x, to.z)
	size = clampf(s, 0.0009, 0.0060); level_y = p.y
	anchor = null
	hill.global_transform = Transform3D(Basis(Vector3.UP, yaw), p); hill.visible = true
	sound.play("place", p); _buzz(0, 0.5, 0.1); _buzz(1, 0.5, 0.1)
	surfaces.pin(hill.global_transform)
	var first := not placed
	placed = true; hint.visible = false; ring.visible = false
	if first: view.grow = 0.0; view._fresh(); go_home()
	elif at == At.PLACE: go_home()

func _on_anchor(n: Node3D) -> void:
	anchor = n
	if not placed:
		# same room as last time: the world is already where it was left
		size = SaveData.d.scale if SaveData.d.scale > 0.0 else size
		hill.global_transform = n.global_transform; level_y = n.global_position.y
		anchor_off = Transform3D.IDENTITY; hill.visible = true; placed = true
		hint.visible = false; ring.visible = false; view.grow = 0.0; view._fresh(); go_home()
	else: anchor_off = n.global_transform.affine_inverse() * hill.global_transform

func _on_scanned(_n: int) -> void:
	pass

# --- flow --------------------------------------------------------------------

func _num(v) -> String: return Worlds.num(v)

func say(text: String, secs := 3.0) -> void:
	toast = text; toast_end = clock + secs

func go_home() -> void:
	at = At.HOME
	if sim.mode != Sim.Mode.HOME: view.change(sim.start_home)
	_home_menu()

func _home_menu() -> void:
	back_to = "home"
	var rows := [[["adventure", "المغامرة", "gold"]], [["night", "ليلة ٢٠٢٧"], ["free", "تزلّج حر"]]]
	rows.append([["show", "الاحتفال"], ["challenge", "تحدي ٢٠٢٧"]] if SaveData.d.lit else [["challenge", "تحدي ٢٠٢٧"]])
	rows.append([["style", "مظهري"], ["settings", "الإعدادات"], ["help", "التحكم"]])
	board.menu("", "", rows)

func begin(what: Callable) -> void:
	at = At.PLAY; board.clear(); hud.hud(); toast_end = 0.0; view.change(what)

func play_stage(i: int) -> void:
	begin(func(): sim.start_stage(i); say(Worlds.LIST[i].tip, 6.0))

func pause() -> void:
	if at != At.PLAY: return
	at = At.PAUSE; steering = -1; back_to = "pause"
	var skip := [["skip", "ابدأ التحدي"]] if sim.mode in [Sim.Mode.COUNT, Sim.Mode.FIRE] else [["again", "من البداية"]]
	board.menu("استراحة", "", [[["resume", "متابعة", "gold"]], skip + [["home", "الرئيسية"]], [["settings", "الإعدادات"], ["help", "التحكم"]]])

func act(id: String) -> void:
	sound.click()
	if id.begins_with("stage"): play_stage(int(id.substr(5))); return
	if id.begins_with("suit"):
		SaveData.d.skin = int(id.substr(4)); SaveData.store(); _style(); return
	if id.begins_with("free_"): var r := int(id.substr(5)); begin(func(): sim.start_free(r); say("تجوّل بلا خسارة • ارسم حلقات لتزهر", 5.0)); return
	match id:
		"adventure": board.orbit()
		"night": begin(func(): sim.start_night(); say("اجمع ٢٦ نجمة لتضيء القرية", 5.0))
		"challenge", "skip": begin(func(): sim.start_endless(); say("اجمع ٢٠٢٧ نقطة • احذر الشقوق", 5.0))
		"show": begin(sim.start_fire)
		"free": board.menu("اختر عالم التجوّل", "", [[["free_0", "بحيرة الورد"], ["free_1", "غابة السرو"]], [["free_2", "الفوانيس"], ["free_3", "نهر الفيروز"]], [["free_4", "وادي البلّور"], ["free_5", "جزر الغيم"]], [["free_6", "مدار النجوم"], ["home", "رجوع"]]])
		"home": go_home()
		"resume": at = At.PLAY; board.clear()
		"again": _again()
		"next": play_stage(mini(sim.region + 1, 6))
		"finale": begin(func(): sim.start_night(); sim.got = 26; sim.start_count())
		"style": _style()
		"settings": _settings()
		"help": board.menu("التحكم", "العصا: توجيه المتزلج\nالزناد مع التأشير على الجليد: يتبع إشارتك\nA أو X: قفز\nالقبضة: احمل العالم وضعه على سطح آخر\nالقبضتان معًا: تكبير وتصغير وتدوير\nزر القائمة: استراحة", [[["back", "رجوع"]]], 0.225)
		"music", "sfx", "haptics": SaveData.d[id] = not SaveData.d[id]; SaveData.store(); _settings()
		"move": board.clear(); enter_place(false)
		"scan": board.clear(); enter_place(false); surfaces.scan()
		"back":
			if back_to == "home": _home_menu()
			elif back_to == "pause": at = At.PLAY; pause()

func _again() -> void:
	match sim.kind:
		Sim.Mode.ADVENTURE: play_stage(sim.stage)
		Sim.Mode.NIGHT: act("night")
		Sim.Mode.FREE: act("free_%d" % sim.region)
		_: act("challenge")

func _onoff(k: String, n: String) -> Array:
	return [k, n + (": مفعّل" if SaveData.d[k] else ": مغلق"), "button" if SaveData.d[k] else "button"]

func _settings() -> void:
	board.menu("الإعدادات", "", [[_onoff("music", "الموسيقى")], [_onoff("sfx", "المؤثرات")], [_onoff("haptics", "الاهتزاز")], [["move", "غيّر المكان"], ["scan", "امسح الغرفة"]], [["back", "رجوع"]]])

func _style() -> void:
	var rows := []
	for j in [0, 3]:
		var row := []
		for i in range(j, j + 3):
			var s: Array = Worlds.SUITS[i]
			var open: bool = SaveData.d.stars >= s[3]
			row.append(["suit%d" % i, s[0] if open else "★ " + _num(s[3]), "off" if not open else ("gold" if SaveData.d.skin == i else "button")])
		rows.append(row)
	rows.append([["back", "تم"]])
	board.menu("لون المتزلج والأثر", "جمعت " + _num(SaveData.d.stars) + " نجمة", rows, 0.045)

func _result() -> void:
	at = At.RESULT; steering = -1; back_to = "home"
	if sim.stage >= 0:
		if sim.won:
			var last := sim.region == 6
			SaveData.d.medals[sim.region] = maxi(int(SaveData.d.medals[sim.region]), sim.medal)
			SaveData.d.unlocked = maxi(SaveData.d.unlocked, mini(7, sim.region + 2)); SaveData.store()
			var stars := "★".repeat(sim.medal) + "☆".repeat(3 - sim.medal)
			board.menu("أضأت " + Worlds.LIST[sim.region].name + "!", stars + "   •   " + _num(int(sim.age)) + " ثانية", [[["finale", "أيقظ العام الجديد", "gold"]] if last else [["next", "العالم التالي", "gold"]], [["again", "أعدها"], ["adventure", "العوالم"], ["home", "الرئيسية"]]], 0.05)
		else:
			board.menu("انتهى الوقت" if sim.hp > 0 else "انطفأت الشرارة", "وصلت إلى " + _num(sim.got) + " من " + _num(sim.need), [[["again", "حاول من جديد", "gold"]], [["adventure", "العوالم"], ["home", "الرئيسية"]]], 0.045)
	else:
		var record: bool = sim.score > SaveData.d.best
		SaveData.d.best = maxi(SaveData.d.best, sim.score); SaveData.store()
		board.menu("رقم قياسي!" if record else "انتهت الرحلة", _num(sim.score) + " نقطة   •   أفضل نتيجة " + _num(SaveData.d.best), [[["again", "مرة ثانية", "gold"]], [["home", "الرئيسية"]]], 0.045)

# --- things that happen on the ice ------------------------------------------

func _spot(p: Vector2, h := 15.0) -> Vector3:
	var q := p - sim.cam
	return view.to_global(View.bent(Vector3(q.x, h, q.y)))

func _on_event(kind: String, p: Vector2, data: Variant) -> void:
	var g := _spot(p)
	match kind:
		"star":
			view.burst(p, Color(1.0, 0.68, 0.12), 12)
			sound.play("star", g, -4.0, 1.0 + 0.07 * int(data.combo) * (1.0 if sim.mode != Sim.Mode.NIGHT else 0.5))
			if data.pts: view.label("+" + _num(data.pts), p)
			if sim.mode != Sim.Mode.FREE: SaveData.d.stars += 1
			_buzz_all(0.25, 0.04)
		"ringed": view.meadow(data); view.close_trail()
		"loop": sound.play("loop", g, -3.0, 1.0); _buzz_all(0.5, 0.12); if int(data) >= 2: say("حلقة ×٣   •   " + _num(data) + " ★", 1.8)
		"jump": sound.play("jump", g, -6.0); view.burst(p, Color(0.95, 0.98, 1), 9, 50, 2.0, 2.0)
		"land": sound.play("land", g, -5.0); view.burst(p, Color(0.95, 0.98, 1), 12, 60, 2.2, 2.0); _buzz_all(0.3, 0.05)
		"bump": sound.play("land", g, -12.0, 1.3)
		"half": say("نصف القرية أضاء!", 2.0)
		"count":
			if data == 10: say("الشرارة الأخيرة في طريقها إلى ٢٠٢٧", 9.0); SaveData.d.lit = true; SaveData.store()
			sound.play("count", view.to_global(Vector3(0, 60, 0)), 0.0, 1.0 + 0.045 * (10 - int(data))); _buzz_all(0.3, 0.06)
		"fire": view.shatter_six(); sound.play("shatter", view.to_global(Vector3(110, 40, -230)), 2.0); sound.play("world", g); _buzz_all(1.0, 0.5)
		"goal": sound.play("win", g); say("★   حققت هدف ٢٠٢٧   ★", 5.0); _buzz_all(0.9, 0.4)
		"gift": view.gift_hat = true; view.burst(p, Color(1, 0.6, 0.12), 26, 95, 2.8); sound.play("gift", g); say("هديتك: أثر قوس قزح وحماية", 2.5)
		"crack": sound.play("crack", g, -3.0); if sim.age < 9.0: say("اقفز فوق الشقوق الحمراء", 3.0)
		"heal": say("استعدت قلبًا ♥", 2.0)
		"hit": sound.play("hit", g, 1.0); view.burst(p, Color(1, 0.25, 0.12), 20, 80); _buzz_all(0.9, 0.25); if sim.hp > 0 and sim.mode == Sim.Mode.ENDLESS: say("أحط ٣ نجوم بحلقة لاستعادة قلب", 2.5)
		"world": sound.play("world", g); say(Worlds.LIST[int(data)].name, 3.0)
		"bloom": sound.play("bloom", g, -3.0, 1.0 + 0.03 * int(data)); view.burst(p, Worlds.lin("#ff9fc0"), 10)
		"fox": sound.play("fox", g); sound.play("loop", g, -4.0); view.burst(p, Color(1, 0.45, 0.12), 24, 90); say("أمسكته! " + _num(data) + " من " + _num(sim.need), 1.8)
		"lantern": sound.play("lantern", g); view.burst(p, Color(1, 0.6, 0.15), 20, 80)
		"gate": sound.play("gate", g, -2.0, 1.0 + 0.03 * int(data)); view.burst(p, Color(1, 0.6, 0.2), 12); _buzz_all(0.4, 0.06)
		"ring": sound.play("gate", g, 0.0, 1.0 + 0.05 * int(data)); view.burst(p, Color(1, 0.9, 0.4), 22, 90, 2.4, 45); _buzz_all(0.5, 0.08)
		"ball": sound.play("crack", g, -6.0, 0.8); if sim.got == 0: say("كرة ثلج! خلّها تصطدم بالبلّور", 3.0)
		"smash": sound.play("smash", g); view.burst(p, Color(0.95, 0.98, 1), 22, 90, 3.0)
		"shatter": sound.play("shatter", g, 2.0); sound.play("smash", g, -4.0); view.burst(p, Color(0.45, 0.95, 0.95), 34, 110, 3.0, 20); _buzz_all(0.7, 0.15)
		"dark": sound.play("dark", g, 2.0); sound.play("loop", g, -4.0); view.burst(p, Color(0.6, 0.3, 1.0), 34, 110, 3.0); _buzz_all(0.8, 0.2); say("العتمة تضعف! " + _num(data) + " من " + _num(sim.need), 2.0)
		"eat": if randi() % 4 == 0: sound.play("dark", g, -18.0, 1.7)
		"tick": sound.play("tick", g, -2.0, 1.0 + (0.3 if int(data) <= 3 else 0.0))
		"win":
			sound.play("win", g, 1.0)
			for i in 4: view.burst(p, [Color(1, 0.7, 0.2), Color(1, 0.3, 0.45), Color(0.3, 0.9, 1)][i % 3], 20, 130, 3.0)
			_result.call_deferred()
		"over": sound.play("lose", g); _result.call_deferred()

func _buzz(h: int, amp: float, secs: float) -> void:
	if SaveData.d.haptics and not preview: grips[h].trigger_haptic_pulse("haptic", 0.0, amp, secs, 0.0)
func _buzz_all(amp: float, secs: float) -> void:
	_buzz(0, amp, secs); _buzz(1, amp, secs)

# --- hands ---------------------------------------------------------------------

func press(button: String, h: int) -> void:
	if failed: return
	_hand = h
	match button:
		"ax_button":
			if at == At.PLACE and ready_xr: settle(grips[h].global_position - Vector3.UP * 0.03, _fit({"kind": "level", "half": Vector2.ONE}))
			elif at == At.PLAY: sim.jump()
		"by_button":
			if at == At.PLACE: surfaces.scan()
			elif at == At.PLAY: sim.jump()
		"menu_button":
			if at == At.PLAY: pause()
			elif at == At.PAUSE: act("resume")

func _trigger(h: int, down: bool) -> void:
	if not down:
		if steering == h: steering = -1; sim.target = null
		return
	_hand = h
	var ray := aims[h]
	if at == At.PLACE:
		var s := _aim_surface(h)
		if not s.is_empty(): settle(s.at, _fit(s))
		return
	if at != At.PLAY:
		var r := board.hit(ray.global_position, -ray.global_basis.z)
		if r.get("id", "") != "": _buzz(h, 0.4, 0.04); act(r.id)
		return
	steering = h

func _hands(dt: float) -> void:
	var hover := ""
	for h in 2:
		var ray := aims[h]
		var live: bool = ray.get_has_tracking_data() and ready_xr
		var tv := grips[h].get_float("trigger")
		if trig[h] and tv < 0.35: trig[h] = false; _trigger(h, false)
		elif not trig[h] and tv > 0.6: trig[h] = true; _trigger(h, true)
		var from := ray.global_position; var dir := -ray.global_basis.z
		var end: Variant = null
		if live and at == At.PLACE:
			var s := _aim_surface(h)
			if not s.is_empty() and h == _hand: end = s.at
		elif live and at != At.PLAY:
			var r := board.hit(from, dir)
			if not r.is_empty(): end = r.at; hover = r.id if r.id != "" else hover
		elif live and at == At.PLAY and (steering == h or (h == _hand and absf(grips[h].get_vector2("thumbstick").length()) < 0.2 and steering == -1)):
			var inv := view.global_transform.affine_inverse()
			var p: Variant = view.pick(inv * from, (inv.basis * dir).normalized())
			if p != null:
				end = view.to_global(View.bent(Vector3(p.x, 2, p.y)))
				if steering == h: sim.steer_to(p + sim.cam)
		beams[h].visible = end != null and carrying != h; dots[h].visible = beams[h].visible
		if beams[h].visible:
			var d: Vector3 = end - from
			if d.length() > 0.02:
				var y := d.normalized(); var x := y.cross(Vector3.UP if absf(y.y) < 0.95 else Vector3.RIGHT).normalized()
				beams[h].global_transform = Transform3D(Basis(x, d, x.cross(y)), from + d * 0.5)
			dots[h].global_position = end
	if hover != board.hover:
		board.hover = hover
		if hover != "": _buzz(_hand, 0.12, 0.02)
	if at == At.PLAY: _steer()
	_carry(dt)

func _steer() -> void:
	var v := Vector2.ZERO
	for h in 2:
		if carrying == h: continue
		var s := grips[h].get_vector2("thumbstick")
		if s.length() > v.length(): v = s
	if v.length() < 0.28:
		sim.wish = null
		return
	# "up" on the stick is always away from the player's eyes
	var f := -head.global_basis.z; f.y = 0
	if f.length() < 0.05: f = -head.global_basis.y; f.y = 0
	f = f.normalized()
	var w := f * v.y + f.cross(Vector3.UP).normalized() * v.x
	var l := hill.global_basis.inverse() * w
	sim.wish = Vector2(l.x, l.z).angle(); sim.target = null; steering = -1

## One grip carries the world from surface to surface; two grips size and turn it.
func _carry(_dt: float) -> void:
	if not placed or at == At.PLACE or not ready_xr: return
	var g := [grips[0].get_float("grip") > 0.6, grips[1].get_float("grip") > 0.6]
	if g[0] and g[1]:
		var a := grips[0].global_position; var b := grips[1].global_position
		var d := Vector2(b.x - a.x, b.z - a.z); var span := a.distance_to(b)
		if two.is_empty(): two = {"span": maxf(span, 0.05), "size": size, "ang": d.angle(), "basis": hill.global_basis}; carrying = 2; anchor = null
		size = clampf(two.size * span / two.span, 0.0009, 0.0060)
		if d.length() > 0.05: hill.global_basis = Basis(Vector3.UP, -wrapf(d.angle() - two.ang, -PI, PI)) * two.basis
		return
	if carrying == 2:
		two = {}; carrying = -1; was_grip = g; SaveData.d.scale = size; SaveData.store(); surfaces.pin(hill.global_transform); return
	for h in 2:
		if g[h] and not was_grip[h] and carrying == -1: carrying = h; anchor = null; spot = {}; _buzz(h, 0.3, 0.05)
		elif not g[h] and carrying == h:
			carrying = -1; ring.visible = false; surfaces.pin(hill.global_transform); sound.play("place", hill.global_position, -6.0); _buzz(h, 0.5, 0.08)
		was_grip[h] = g[h]
	if carrying in [0, 1]:
		var s := _aim_surface(carrying)
		if not s.is_empty():
			hill.global_position = hill.global_position.lerp(s.at, 0.25); level_y = hill.global_position.y if s.kind != "table" else s.at.y
			ring.visible = true; ring.global_transform = Transform3D(Basis.from_scale(Vector3(size * View.EDGE * 1.03, 0.1, size * View.EDGE * 1.03)), hill.global_position + Vector3.UP * 0.004)

# --- frame -------------------------------------------------------------------------

func _face(n: Node3D, eye: Vector3) -> void:
	var d := eye - n.global_position
	if Vector2(d.x, d.z).length() < 0.05: return
	n.global_basis = Basis(Vector3.UP, atan2(d.x, d.z)) * Basis(Vector3.RIGHT, -clampf(atan2(d.y, Vector2(d.x, d.z).length()), -0.6, 0.6))

func _process(dt: float) -> void:
	if failed: return
	dt = minf(dt, 0.1); clock += dt
	if at == At.PLACE: _place_tick(dt)
	_hands(dt)
	if placed:
		if anchor != null and is_instance_valid(anchor) and carrying == -1: hill.global_transform = (anchor.global_transform * anchor_off).orthonormalized()
		view.transform = Transform3D(Basis.from_scale(Vector3.ONE * size), Vector3.UP * View.SKIRT * size * smoothstep(0.0, 0.5, view.grow))
	var run := at in [At.HOME, At.PLAY, At.RESULT] or (at == At.PLACE and placed)
	if run and hill.visible:
		var left := dt
		while left > 0.0:
			var q := minf(left, 0.0139)
			if view.swap.is_valid() or (view.grow < 0.75 and sim.playing()): sim.t += q     # wait for the world to unfold
			else: sim.tick(q)
			left -= q
	if hill.visible: view.update(dt if run else 0.0)
	sound.update(dt, sim, _spot(sim.pos, 5.0) if hill.visible else Vector3.ZERO, at == At.PLAY)
	_boards(dt)

func _boards(dt: float) -> void:
	var eye := head.global_position
	var menu := at in [At.HOME, At.PAUSE, At.RESULT]
	board.visible = menu and placed; hud.visible = at == At.PLAY and placed and not view.swap.is_valid() and sim.mode != Sim.Mode.FIRE
	greet.visible = at == At.PLAY and placed and sim.mode == Sim.Mode.FIRE and sim.phase_t > 1.0
	title.visible = at == At.HOME and placed and board.items.size() > 0 and board.items[0].id == "adventure"
	var top := size * 62.0 + 0.10
	if board.visible:
		board.global_position = hill.to_global(Vector3(0, top + 0.20, -70.0 * size)); _face(board, eye)
	if title.visible:
		title.global_position = board.global_position + Vector3.UP * (0.19 + 0.006 * sin(clock * 1.4)); _face(title, eye)
	if hud.visible:
		hud.global_position = hill.to_global(Vector3(0, top + size * 95.0 + 0.03, -(View.EDGE - 20.0) * size)); _face(hud, eye)
		_hud_text()
	if greet.visible:
		greet.modulate.a = clampf(minf(sim.phase_t - 1.0, 14.0 - sim.phase_t) * 1.5, 0.0, 1.0); greet.outline_modulate.a = greet.modulate.a
		greet.global_position = hill.to_global(Vector3(0, top + size * 95.0 + 0.12, -(View.EDGE - 20.0) * size)); _face(greet, eye)
	board.update(dt); hud.update(dt)

func _hud_text() -> void:
	var hearts := "♥".repeat(maxi(sim.hp, 0)) + "♡".repeat(3 - maxi(sim.hp, 0))
	var mid := toast if clock < toast_end else ""
	match sim.mode:
		Sim.Mode.NIGHT: hud.set_hud("★ " + _num(sim.got) + " / " + _num(26), "٢٠٢٦", mid if mid else "أنر القرية", sim.got / 26.0)
		Sim.Mode.COUNT, Sim.Mode.FIRE: hud.set_hud("٢٠٢٧", "", mid, 0.0)
		Sim.Mode.ENDLESS: hud.set_hud("★ " + _num(sim.score), hearts, mid if mid else ((("×" + _num(sim.combo) + " متتالية") if sim.combo > 1 else Worlds.LIST[sim.region].name + (" • ✓ ٢٠٢٧" if sim.goal_met else " • باقي " + _num(maxi(0, 2027 - sim.score))))), sim.charge / 18.0)
		Sim.Mode.FREE: hud.set_hud("★ " + _num(sim.score), "حر", mid if mid else Worlds.LIST[sim.region].name, 0.0)
		Sim.Mode.ADVENTURE:
			var w: Dictionary = Worlds.LIST[sim.region]
			hud.set_hud(_num(sim.got) + " / " + _num(sim.need), hearts, mid if mid else w.goal + (" • " + _num(ceili(sim.time_left)) + " ث" if w.time > 0.0 else " • " + _num(int(sim.age)) + " ث"), float(sim.got) / sim.need)
