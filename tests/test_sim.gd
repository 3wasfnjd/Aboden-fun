extends SceneTree
## Plays every mode headlessly with a simple bot and checks the rules.
var fails := 0
func check(ok: bool, what: String) -> void:
	print("ok   " if ok else "FAIL ", what)
	if not ok: fails += 1

func circle(s: Sim, c: Vector2, r: float, secs := 4.0) -> void:
	# approach the ring, then drive round it
	var a := (s.pos - c).angle()
	var end := s.age + secs
	while s.age < end and s.playing():
		a = (s.pos - c).angle()
		var d := s.pos.distance_to(c)
		s.wish = a + PI / 2 + clampf((d - r) / r, -1.0, 1.0) * 1.3
		s.tick(1.0 / 72)

func goto(s: Sim, p: Vector2, secs := 4.0, near := 16.0) -> void:
	var end := s.age + secs
	while s.age < end and s.playing() and s.pos.distance_to(p) > near:
		s.wish = (p - s.pos).angle(); s.tick(1.0 / 72)

func _initialize() -> void:
	SaveData.path = "user://test.json"; SaveData.ensure()
	var s := Sim.new(7)
	var seen := {}
	s.event.connect(func(k, _a, _d): seen[k] = seen.get(k, 0) + 1)
	s.start_night()
	var guard := 0
	while s.mode == Sim.Mode.NIGHT and guard < 200:
		guard += 1
		var best = null
		for o in s.stars:
			if o.ready <= s.age and (best == null or o.p.distance_to(s.pos) < best.distance_to(s.pos)): best = o.p
		if best: goto(s, best, 3.0, 14.0)
		s.tick(0.014)
	check(s.mode == Sim.Mode.COUNT and s.got == 26, "26 stars start the countdown (%.0f s)" % s.age)
	for i in 72 * 11: s.tick(1.0 / 72)
	check(s.mode == Sim.Mode.FIRE and seen.get("count", 0) == 10, "10 to 1 then celebration")
	s.start_endless(); seen.clear()
	for i in 72 * 40:
		s.wish = sin(i * 0.004) * 3.0
		if i % 90 == 0: s.jump()
		s.tick(1.0 / 72)
		if s.mode == Sim.Mode.OVER: break
	check(s.cells.size() <= 49 and s.rocks.size() < 60 and s.stars.size() < 160, "endless world stays bounded")
	s.start_free(2); s.score = 0
	for i in 72 * 90: s.wish = i * 0.002; s.tick(1.0 / 72)
	check(s.hp == 3 and s.mode == Sim.Mode.FREE, "free skating cannot be lost")
	s.start_endless(); s.score = 2020
	s.stars = [{"p": s.pos, "ready": 0.0, "key": "seed", "phase": 0.0}]; s.tick(0.01)
	check(s.goal_met, "2027 points goal")
	# bot-beat every adventure
	for st in 7:
		var ok := false
		var took := 0.0
		for attempt in 4:
			s.start_stage(st)
			var g := 0
			while s.playing() and s.age < 240.0 and g < 4000:
				g += 1
				match st:
					0, 2:
						var c = null
						for o in s.props:
							if o.done == 0.0 and (c == null or o.p.distance_to(s.pos) < c.distance_to(s.pos)): c = o.p
						if st == 0:
							var m := Vector2.ZERO; var k := 0
							for o in s.props:
								if o.p.distance_to(c) < 32.0: m += o.p; k += 1
							circle(s, m / k, 36.0, 3.2)
						else: circle(s, c, 34.0, 3.0)
					1: 
						s.wish = (s.pos - s.fox.p).angle() + PI / 2 + clampf((s.pos.distance_to(s.fox.p) - 40.0) / 30.0, -1.0, 1.0) * 1.2
						s.tick(1.0 / 72)
					3: s.wish = (s.props[s.got].p - s.pos).angle(); s.tick(1.0 / 72)
					4:
						# keep a crystal between us and the ball
						var c = null
						for o in s.props:
							if o.done == 0.0: c = o.p; break
						var goal: Vector2 = c * 0.3
						if s.balls.size():
							var b: Vector2 = s.balls[0].p
							goal = c + (c - b).normalized() * 50.0
							if s.pos.distance_to(b) < 48.0: s.jump()
							if (c - s.pos).length() < 34.0: goal = s.pos + (s.pos - c).orthogonal()
						s.wish = (goal - s.pos).angle(); s.tick(1.0 / 72)
					5:
						var c = null
						for o in s.props:
							if o.done == 0.0 and (c == null or o.p.distance_to(s.pos) < c.distance_to(s.pos)): c = o.p
						s.wish = (c - s.pos).angle()
						if s.pos.distance_to(c) < 62.0: s.jump()
						for h in s.holes:
							if h.p.distance_to(s.pos) < 46.0: s.jump()
						s.tick(1.0 / 72)
					6:
						s.wish = (s.pos - s.dark.p).angle() + PI / 2 + clampf((s.pos.distance_to(s.dark.p) - 46.0) / 30.0, -1.0, 1.0) * 1.2
						s.tick(1.0 / 72)
			if s.won: ok = true; took = s.age; break
		check(ok, "stage %d is winnable (%.0f s, medal %d)" % [st + 1, took, s.medal])
	s.start_stage(2)
	for i in 72 * 85: s.wish = 0.0; s.tick(1.0 / 72)
	check(s.mode == Sim.Mode.OVER and not s.won, "timer runs out")
	SaveData.d.medals[3] = 2; SaveData.store(); SaveData.ensure()
	check(int(SaveData.d.medals[3]) == 2 and SaveData.d.best == 0, "progress survives a restart")
	print("FAILS=", fails); quit(1 if fails else 0)
