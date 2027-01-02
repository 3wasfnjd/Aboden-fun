class_name Sim
extends RefCounted
## All rules, no rendering. Units match the web game (the skater is ~40 high,
## a rink is ~400 across). pos is a Vector2: x = right, y = towards the player.

signal event(kind: String, at: Vector2, data: Variant)

enum Mode { HOME, NIGHT, COUNT, FIRE, ENDLESS, FREE, ADVENTURE, OVER }

const RINK := 196.0
const CELL := 230.0
const REACH := 262.0      # how far the scrolling world is visible
const TRAIL_LIFE := 15.0

var mode: int = Mode.HOME
var t := 0.0              # ever-increasing clock (never reset: shaders use it)
var phase_t := 0.0
var age := 0.0
var pos := Vector2.ZERO
var cam := Vector2.ZERO
var theta := -PI / 2
var turn := 0.0
var hop := 0.0
var last_jump := -9.0
var hp := 3
var score := 0
var combo := 0
var combo_end := 0.0
var invincible := 0.0
var laps := 0
var got := 0              # stars / goals collected in this stage
var need := 26
var region := -1          # theme index, -1 = New Year night
var world_n := 0
var charge := 0.0
var goal_met := false
var rainbow := 0.0
var digit := 10
var won := false
var stage := -1           # adventure index, -1 otherwise
var kind: int = Mode.HOME # what was started (survives Mode.OVER)
var medal := 0
var time_left := 0.0
var next_hole := 7.0
var next_gift := 6.0
var launch := Vector2.ZERO
var shift := 0.0

var wish = null           # float angle or null
var target = null         # Vector2 or null
var target_end := 0.0

# trail: parallel arrays, oldest first
var tp := PackedVector2Array()
var tt := PackedFloat32Array()
var ta := PackedByteArray()
var closed_at := -9.0

var stars: Array = []     # {p, ready, key, phase}
var rocks: Array = []     # {p, size, kind, key, r}
var holes: Array = []     # {p, born, end, key}
var gifts: Array = []
var blooms: Array = []    # recent loops: {pts, t}
var props: Array = []     # stage goals: buds, houses, gates, crystals, rings
var fox := {}
var balls: Array = []
var dark := {}
var next_ball := 3.0
var cells := {}
var version := 0          # bumped when the static layout changes
var _rng := RandomNumberGenerator.new()
var _pop_tick := 0

func _init(seed_value := 0) -> void:
	if seed_value:
		_rng.seed = seed_value
	else:
		_rng.randomize()

func bounded() -> bool:
	return not (kind == Mode.ENDLESS or kind == Mode.FREE)

func playing() -> bool:
	return mode in [Mode.NIGHT, Mode.ENDLESS, Mode.FREE, Mode.ADVENTURE]

func _clear() -> void:
	phase_t = 0.0; age = 0.0; pos = Vector2.ZERO; cam = Vector2.ZERO; theta = -0.94
	turn = 0.0; hop = 0.0; last_jump = -9.0; hp = 3; score = 0; combo = 0; combo_end = 0.0
	invincible = 0.0; laps = 0; got = 0; charge = 0.0; goal_met = false; rainbow = 0.0
	won = false; stage = -1; medal = 0; time_left = 0.0; next_hole = 7.0; next_gift = 6.0; world_n = 0
	wish = null; target = null; closed_at = -9.0
	tp.clear(); tt.clear(); ta.clear()
	stars = []; rocks = []; holes = []; gifts = []; blooms = []; props = []; fox = {}; balls = []; dark = {}; cells = {}
	next_ball = 3.0
	version += 1

func start_home() -> void:
	_clear(); mode = Mode.HOME; kind = mode; region = -1

func start_night() -> void:
	_clear(); mode = Mode.NIGHT; kind = mode; region = -1; need = 26
	for i in 26:
		var k := i % 13
		var f := TAU * k / 13.0 + (0.05 if i < 13 else 0.27)
		var r := 0.84 if i < 13 else (0.56 if k % 2 else 0.36)
		stars.append({"p": Vector2.from_angle(f) * RINK * r, "ready": 0.0, "key": "", "phase": float(i)})
	pos = Vector2(RINK * 0.7, RINK * 0.42); theta = -PI / 2

func start_count() -> void:
	mode = Mode.COUNT; phase_t = 0.0; stars = []; blooms = []; launch = pos
	shift = atan2(pos.y, pos.x); digit = 10; wish = null; target = null; hop = 0.0; version += 1
	event.emit("count", pos, digit)

func start_fire() -> void:
	if mode != Mode.COUNT:
		_clear(); region = -1; launch = Vector2(120, 0); shift = 0.0; pos = launch
	mode = Mode.FIRE; kind = Mode.NIGHT; phase_t = 0.0
	event.emit("fire", pos, null)

func start_endless() -> void:
	_clear(); mode = Mode.ENDLESS; kind = mode; region = 0
	invincible = 2.6; rainbow = 9.0
	_seed_world()

func start_free(r: int) -> void:
	_clear(); mode = Mode.FREE; kind = mode; region = r
	_seed_world()

func _seed_world() -> void:
	for a in [[-129, -94, 0], [134, 62, 1], [-87, 184, 2], [5, -209, 4]]:
		rocks.append({"p": Vector2(a[0], a[1]), "kind": a[2], "size": 0.81, "key": "seed", "r": 38.0})
	for i in range(1, 5):
		stars.append({"p": Vector2(39 * i, -53 * i), "ready": 0.0, "key": "seed", "phase": float(i)})
	_populate()

func _rock(p: Vector2, size: float, kind: int) -> void:
	rocks.append({"p": p, "size": size, "kind": kind, "key": "stage", "r": 46.0 * size})

func start_stage(i: int) -> void:
	_clear(); mode = Mode.ADVENTURE; kind = mode; stage = i; region = i; need = Worlds.LIST[i].need; time_left = Worlds.LIST[i].time
	pos = Vector2(0, RINK * 0.72); theta = -PI / 2
	invincible = 1.5
	match i:
		0:
			for c in [Vector2(-115, -20), Vector2(112, -25), Vector2(0, 18), Vector2(62, -128), Vector2(-62, -128), Vector2(-50, 118)]:
				for j in 3:
					props.append({"p": c + Vector2.from_angle(TAU * j / 3.0 + 0.5) * 15.0, "done": 0.0, "phase": float(j)})
			_rock(Vector2(108, 82), 0.55, 3); _rock(Vector2(0, -78), 0.5, 4)
		1:
			for p in [Vector2(-90, -60), Vector2(85, -85), Vector2(100, 55), Vector2(-70, 80)]:
				_rock(p, 0.5, 3)
			fox = {"p": Vector2(0, -80), "a": 0.0, "caught": 0.0, "v": 0.0}
		2:
			for j in 8:
				var a := TAU * j / 8.0 + 0.3
				var p := Vector2.from_angle(a) * (132.0 if j % 2 else 86.0)
				props.append({"p": p, "done": 0.0, "phase": a})
				rocks.append({"p": p, "size": 0.5, "kind": -1, "key": "stage", "r": 19.0})
		3:
			for j in 18:
				var f := j / 17.0
				var a := -2.3 + f * TAU * 2.3
				var r := 150.0 - 95.0 * absf(sin(f * PI * 1.5)) * 0.8
				props.append({"p": Vector2.from_angle(a) * r, "done": 0.0, "phase": a, "dir": Vector2.from_angle(a + PI / 2)})
		4:
			for j in 6:
				var p := Vector2.from_angle(TAU * j / 6.0 + 0.5) * (135.0 if j % 2 else 82.0)
				props.append({"p": p, "done": 0.0, "phase": float(j)})
				rocks.append({"p": p, "size": 0.4, "kind": -1, "key": "c%d" % j, "r": 15.0})
		5:
			for j in 14:
				var p := Vector2.from_angle(j * 2.4 + 0.7) * (48.0 + 9.4 * j)
				props.append({"p": p, "done": 0.0, "phase": float(j)})
			for p in [Vector2(70, 20), Vector2(-60, -30), Vector2(0, 80), Vector2(-20, -130)]:
				holes.append({"p": p, "born": -9.0, "end": INF, "key": "stage"})
		6:
			for p in [Vector2(-100, -50), Vector2(105, -40), Vector2(0, 95)]:
				_rock(p, 0.45, 4)
			dark = {"p": Vector2(0, -130), "stun": 2.0, "hits": 0, "v": Vector2.ZERO}
	# a handful of bonus stars in every world
	for j in 9:
		var p := Vector2.from_angle(j * TAU / 9.0 + 0.2) * (165.0 if j % 2 else 62.0)
		if _free_spot(p, 30.0):
			stars.append({"p": p, "ready": 0.0, "key": "stage", "phase": float(j)})

func _free_spot(p: Vector2, gap: float) -> bool:
	for o in rocks:
		if o.p.distance_to(p) < o.r + gap: return false
	for o in holes:
		if o.p.distance_to(p) < gap + 22.0: return false
	return true

## Same hashing idea as the web version: a cell always holds the same things.
func _populate() -> void:
	var g := (pos / CELL).floor()
	var changed := false
	for y in range(int(g.y) - 2, int(g.y) + 3):
		for x in range(int(g.x) - 2, int(g.x) + 3):
			var key := "%d,%d" % [x, y]
			if cells.has(key): continue
			changed = true
			var r := RandomNumberGenerator.new()
			r.seed = hash(Vector3i(x, y, 96437861))
			var p := Vector2((x + 0.21 + r.randf() * 0.58) * CELL, (y + 0.24 + r.randf() * 0.52) * CELL)
			cells[key] = Vector2i(x, y)
			if p.length() < 245.0: continue
			var a := r.randf()
			if a < [0.32, 0.52, 0.43, 0.25, 0.41, 0.35, 0.35][region]:
				var size := 0.65 + r.randf() * 0.5
				rocks.append({"p": p, "size": size, "kind": r.randi() % 5, "key": key, "r": 46.0 * size})
			elif mode != Mode.FREE and a > 0.91 - minf(0.13, world_n * 0.024):
				holes.append({"p": p, "born": age - 2.0, "end": age + 30.0, "key": key})
			else:
				var n := 3 if r.randf() < 0.49 else 1
				var f := r.randf() * TAU
				for i in n:
					stars.append({"p": p + Vector2.from_angle(f + TAU * i / n) * 38.0, "ready": 0.0, "key": key, "phase": f + i})
	for key in cells.keys():
		var c: Vector2i = cells[key]
		if absi(c.x - int(g.x)) > 3 or absi(c.y - int(g.y)) > 3:
			cells.erase(key); changed = true
	var keep := func(o) -> bool: return cells.has(o.key) or (o.key == "seed" and o.p.distance_to(pos) < 500.0)
	if changed:
		stars = stars.filter(keep); rocks = rocks.filter(keep); version += 1
	var n := holes.size()
	holes = holes.filter(func(o): return o.end > age and (cells.has(o.key) or (o.key == "" and o.p.distance_to(pos) < 600.0)))
	if holes.size() != n: version += 1

func jump() -> bool:
	if not playing() or age - last_jump < 1.1: return false
	last_jump = age
	event.emit("jump", pos, null)
	return true

func steer_to(p: Vector2) -> void:
	target = p; target_end = age + 3.4; wish = null

func tick(dt: float) -> void:
	t += dt; age += dt; phase_t += dt
	match mode:
		Mode.HOME:
			var f := 0.4 - t * 0.88
			var r := 128.0 * (0.9 + 0.1 * cos(0.19 * t))
			var n := Vector2.from_angle(f) * r
			theta = (n - pos).angle() if n.distance_to(pos) > 0.01 else theta
			if n.distance_to(pos) > 60.0: tp.clear(); tt.clear(); ta.clear()
			pos = n
			_mark()
		Mode.COUNT, Mode.FIRE:
			_festival(dt)
		Mode.OVER:
			turn = move_toward(turn, 0.0, dt)
		_:
			_play(dt)

func _festival(_dt: float) -> void:
	if mode == Mode.COUNT:
		var n := ceili(10.0 - phase_t)
		if n != digit and n > 0:
			digit = n
			event.emit("count", pos, n)
		if phase_t >= 10.0:
			start_fire()
	var v := phase_t if mode == Mode.COUNT else 10.0 + phase_t
	var f := shift - 1.04 * v - 0.034 * minf(10.0, v) ** 2
	var goal := Vector2.from_angle(f) * 138.0
	var next := launch.lerp(goal, clampf(v / 0.85, 0.0, 1.0))
	if next.distance_to(pos) > 0.01: theta = (next - pos).angle()
	pos = next
	_mark()

func _hop_params() -> Vector2:   # height, airtime
	return Vector2(74, 1.04) if region == 5 else Vector2(49, 0.72)

func _play(dt: float) -> void:
	var hp0 := _hop_params()
	var old := hop
	hop = hp0.x * sin(PI * clampf((age - last_jump) / hp0.y, 0.0, 1.0))
	if old > 1.0 and hop <= 1.0: event.emit("land", pos, null)
	var aim := theta
	if wish != null: aim = wish
	elif target != null:
		if pos.distance_to(target) < 14.0 or age > target_end: target = null
		else: aim = (target - pos).angle()
	var da := wrapf(aim - theta, -PI, PI)
	turn = lerpf(turn, clampf(absf(da), 0.0, 1.0), minf(1.0, dt * 9.0))
	theta = wrapf(theta + clampf(da, -dt * 7.6, dt * 7.6), -PI, PI)
	var speed := 158.0
	match mode:
		Mode.NIGHT: speed = 150.0
		Mode.FREE: speed = 152.0
		Mode.ENDLESS: speed = 158.0 + mini(world_n, 10) * 7.0
		Mode.ADVENTURE: speed = 148.0
	speed *= 1.0 - 0.19 * turn
	if region == 3 and not bounded(): speed *= 1.18
	pos += Vector2.from_angle(theta) * speed * dt
	if mode == Mode.ADVENTURE and region == 3:
		pos += current(pos) * dt
	if bounded() and pos.length() > RINK:
		pos = pos.normalized() * RINK
		var n := pos.angle()
		var into := cos(n - theta)
		if into > 0.0:           # glide along the snow bank instead of bouncing
			theta = wrapf(n + (1.62 if sin(theta - n) >= 0.0 else -1.62), -PI, PI); target = null
			if into > 0.55: event.emit("bump", pos, null)
	for o in rocks:
		var d: Vector2 = pos - o.p
		var b: float = o.r + 5.0
		var r := d.length()
		if r < b and r > 0.01:
			pos = o.p + d * b / r
			var f := wrapf(theta - d.angle(), -PI, PI)
			if cos(f) < 0.0:
				theta = d.angle() + (signf(sin(f)) if sin(f) != 0.0 else 1.0) * 1.48
				target = null
	_stars(dt)
	_mark()
	if age > combo_end and combo: combo = 0; event.emit("hud", pos, null)
	if not playing(): return
	if mode == Mode.ADVENTURE: _stage(dt)
	elif mode == Mode.ENDLESS: _endless(dt)
	if not playing(): return
	for o in holes:
		if hop < 8.0 and age > invincible and age > o.born + 0.86 and o.end > age and pos.distance_to(o.p) < 21.0:
			if mode != Mode.ADVENTURE: o.end = age; version += 1
			hurt()
			break
	if not bounded():
		cam = cam.lerp(pos + Vector2.from_angle(theta) * 34.0, minf(1.0, dt * 6.0))
		_pop_tick += 1
		if _pop_tick % 12 == 0: _populate()

func current(p: Vector2) -> Vector2:
	return Vector2(46.0 * sin(age * 0.5), 26.0 * cos(age * 0.37 + p.x * 0.01))

func hurt() -> void:
	if age < invincible or mode == Mode.FREE: return
	hp -= 1; invincible = age + 2.75; combo = 0
	event.emit("hit", pos, hp)
	if hp <= 0: _finish(false)

func _finish(ok: bool) -> void:
	won = ok
	if mode == Mode.ADVENTURE and ok:
		var par: Array = Worlds.LIST[region].par
		medal = 1 + int(age <= par[1]) + int(age <= par[0])
	mode = Mode.OVER
	event.emit("win" if ok else "over", pos, medal)

func _goal(at: Vector2, kind: String, n := 1) -> void:
	got += n; score += 100 * n
	event.emit(kind, at, got)
	if got >= need: _finish(true)

func _stage(dt: float) -> void:
	if time_left > 0.0:
		var was := ceili(time_left)
		time_left = maxf(0.0, time_left - dt)
		if time_left <= 10.0 and ceili(time_left) != was: event.emit("tick", pos, ceili(time_left))
		if time_left <= 0.0: _finish(false); return
	match region:
		1:
			fox.v = lerpf(fox.v, 0.0 if age < fox.caught else 1.0, dt * 4.0)
			var away: Vector2 = fox.p - pos
			var d := away.length()
			var dir := away.normalized() * clampf(130.0 / maxf(d, 20.0), 0.0, 2.2)
			dir += Vector2.from_angle(age * 1.3 + sin(age * 0.7) * 2.0) * 0.8
			if fox.p.length() > RINK * 0.62: dir -= fox.p.normalized() * 2.2 * (fox.p.length() / RINK)
			for o in rocks:
				var q: Vector2 = fox.p - o.p
				if q.length() < o.r + 26.0: dir += q.normalized() * 1.6
			fox.a = lerp_angle(fox.a, dir.angle(), minf(1.0, dt * 5.0))
			fox.p += Vector2.from_angle(fox.a) * (66.0 + 13.0 * got) * fox.v * dt
			if fox.p.length() > RINK * 0.94: fox.p = fox.p.normalized() * RINK * 0.94
			for o in rocks:
				var q: Vector2 = fox.p - o.p
				if q.length() < o.r + 8.0: fox.p = o.p + q.normalized() * (o.r + 8.0)
		3:
			var g: Dictionary = props[got]
			if pos.distance_to(g.p) < 21.0:
				g.done = t; _goal(g.p, "gate")
		4:
			if age > next_ball and balls.size() < 1 + int(got >= 2) + int(got >= 4):
				var a := _rng.randf() * TAU
				if absf(wrapf(a - pos.angle(), -PI, PI)) < 0.9: a += PI
				balls.append({"p": Vector2.from_angle(a) * RINK, "a": a + PI, "born": age, "roll": 0.0})
				next_ball = age + 3.2
				event.emit("ball", Vector2.from_angle(a) * RINK, null)
			for b in balls:
				var grow: float = clampf((age - b.born) / 1.0, 0.0, 1.0)
				var want: float = (pos - b.p).angle()
				b.a += clampf(wrapf(want - b.a, -PI, PI), -dt * 1.25, dt * 1.25)
				var v: float = (112.0 + 5.0 * got) * grow
				b.p += Vector2.from_angle(b.a) * v * dt
				b.roll += v * dt / 13.0
				if hop < 20.0 and pos.distance_to(b.p) < 18.0 and grow >= 1.0:
					if age > invincible: b.dead = true; event.emit("smash", b.p, null)
					hurt()
					if not playing(): return
				for i in props.size():
					var c: Dictionary = props[i]
					if c.done == 0.0 and c.p.distance_to(b.p) < 25.0 and not b.has("dead"):
						c.done = t; b.dead = true
						rocks = rocks.filter(func(o): return o.key != "c%d" % i)
						version += 1
						_goal(c.p, "shatter")
						if not playing(): return
				if age - b.born > 2.0 and b.p.length() > RINK + 8.0: b.dead = true; event.emit("smash", b.p, null)
			balls = balls.filter(func(b): return not b.has("dead"))
		5:
			if hop > 26.0:
				for g in props:
					if g.done == 0.0 and pos.distance_to(g.p) < 21.0:
						g.done = t; _goal(g.p, "ring")
						if not playing(): return
		6:
			if age < dark.stun: return
			var want := (pos - Vector2(dark.p)).normalized()
			want += Vector2.from_angle(age * 1.7) * 0.55
			dark.v = Vector2(dark.v).lerp(want.normalized() * (62.0 + 15.0 * dark.hits), dt * 2.2)
			dark.p += dark.v * dt
			if hop < 16.0 and pos.distance_to(dark.p) < 20.0 and age > invincible:
				hurt()
				if not playing(): return
				dark.stun = age + 1.0
			# it eats only the older part of the trail: a quick loop can still close
			for i in tp.size():
				if tt[i] > t - 2.6: break
				if not ta[i] and tp[i].distance_to(dark.p) < 17.0:
					ta[i] = 1; event.emit("eat", tp[i], i)

func _endless(dt: float) -> void:
	if age >= next_gift:
		var p := pos + Vector2.from_angle(theta) * 149.0
		if _free_spot(p, 26.0): gifts.append({"p": p}); next_gift = age + 13.0; version += 1
		else: next_gift = age + 0.6
	for g in gifts.duplicate():
		if pos.distance_to(g.p) < 24.0:
			gifts.erase(g); version += 1
			hp = mini(3, hp + 1); rainbow = age + 12.0; invincible = age + 6.0
			event.emit("gift", g.p, null)
		elif pos.distance_to(g.p) > 740.0: gifts.erase(g); version += 1
	if age > next_hole:
		var p := pos + Vector2.from_angle(theta + _rng.randf_range(-0.145, 0.145)) * 158.0 * 1.44
		if _free_spot(p, 46.0):
			holes.append({"p": p, "born": age, "end": age + 9.0, "key": ""}); version += 1
			event.emit("crack", p, null)
		next_hole = age + maxf(2.8, 6.0 - world_n * 0.37)
	charge += dt * 0.34
	if charge >= 18.0:
		world_n += 1; charge = maxf(0.0, charge - 18.0); region = (region + 1) % 7
		event.emit("world", pos, region)

func _stars(dt: float) -> void:
	for o in stars:
		if o.ready > age: continue
		var r := pos.distance_to(o.p)
		if region == 4 and not bounded() and r < 68.0:
			o.p = o.p.lerp(pos, minf(1.0, dt * 6.0)); version += 1
		if r < 18.0: _reward([o], false)

func _reward(arr: Array, ring: bool) -> void:
	if mode == Mode.NIGHT:
		for o in arr:
			if o.ready > age: continue
			o.ready = INF; o.taken = t; got += 1
			event.emit("star", o.p, {"n": got, "combo": got % 10, "pts": 0})
		if ring and arr.size(): laps += 1; event.emit("loop", pos, arr.size())
		version += 1
		if got == 13: event.emit("half", pos, null)
		if got >= 26: start_count()
		return
	var n := arr.size()
	if n:
		combo = clampi(combo + 1, 1, 5); combo_end = age + 3.0
		var pts := n * combo * (30 if ring else 10) * (2 if region == 2 and not bounded() else 1)
		score += pts; charge += n * (2 if ring else 1)
		for o in arr:
			o.ready = INF if bounded() else age + 11.0
			o.taken = t
			event.emit("star", o.p, {"n": n, "combo": combo, "pts": pts if o == arr[0] else 0})
		version += 1
		if mode == Mode.ENDLESS and score >= 2027 and not goal_met:
			goal_met = true; rainbow = age + 15.0; event.emit("goal", pos, null)
	if ring:
		laps += 1; charge += 0.6
		if n >= 3 and hp < 3 and mode != Mode.FREE:
			hp += 1; event.emit("heal", pos, hp)
		event.emit("loop", pos, n)

func _mark() -> void:
	var last := tp.size() - 1
	if last >= 0 and tp[last].distance_to(pos) < 4.0: return
	tp.append(pos); tt.append(t); ta.append(1 if hop > 4.0 else 0)
	var cut := 0
	while cut < tt.size() and tt[cut] < t - TRAIL_LIFE: cut += 1
	if cut > 24:
		tp = tp.slice(cut); tt = tt.slice(cut); ta = ta.slice(cut)
	if not playing() or hop > 4.0: return
	var n := tp.size()
	for i in range(n - 2, -1, -1):
		if tt[i] <= closed_at or tt[i] < t - TRAIL_LIFE: break
		if ta[i] == 1 and mode == Mode.ADVENTURE and region == 6 and t - tt[i] > 2.6: break   # eaten: the loop is cut here
		if t - tt[i] < 0.6 or ta[i] == 1 or tp[i].distance_squared_to(pos) > 110.0: continue
		var pts := tp.slice(i)
		var area := 0.0
		for j in pts.size():
			var a := pts[j]; var b := pts[(j + 1) % pts.size()]
			area += a.x * b.y - b.x * a.y
		if absf(area) < 2600.0: continue
		closed_at = t
		_loop(pts)
		break

func _loop(pts: PackedVector2Array) -> void:
	blooms.append({"pts": pts, "t": t})
	if blooms.size() > 8: blooms.pop_front()
	event.emit("ringed", pos, pts)
	var inside := stars.filter(func(o): return o.ready <= age and Geometry2D.is_point_in_polygon(o.p, pts))
	_reward(inside, true)
	if mode != Mode.ADVENTURE: return
	match region:
		0, 2:
			for o in props:
				if o.done == 0.0 and Geometry2D.is_point_in_polygon(o.p, pts):
					o.done = t
					_goal(o.p, "bloom" if region == 0 else "lantern")
					if not playing(): return
		1:
			if age > fox.caught and Geometry2D.is_point_in_polygon(fox.p, pts):
				fox.caught = age + 1.6; _goal(fox.p, "fox")
		6:
			if age > dark.stun and Geometry2D.is_point_in_polygon(dark.p, pts):
				dark.hits += 1; dark.stun = age + 2.2
				_goal(dark.p, "dark")
				dark.p = (-pos).limit_length(RINK * 0.7)
