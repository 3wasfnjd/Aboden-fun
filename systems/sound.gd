class_name Sound
extends Node3D
## Music plays flat; every effect comes from its spot on the little world.

var music: Array[AudioStreamPlayer] = []
var glide: AudioStreamPlayer3D
var voices: Array[AudioStreamPlayer3D] = []
var ui_voice: AudioStreamPlayer
var bank := {}
var _v := 0
var _track := -1

func _ready() -> void:
	for n in ["night", "worlds", "party"]:
		var p := AudioStreamPlayer.new()
		var s: AudioStreamMP3 = load("res://assets/audio/%s.mp3" % n).duplicate(); s.loop = true
		p.stream = s; p.volume_db = -60.0; add_child(p); music.append(p)
	glide = AudioStreamPlayer3D.new()
	var g: AudioStreamMP3 = load("res://assets/audio/skate.mp3").duplicate(); g.loop = true
	glide.stream = g; glide.unit_size = 1.2; glide.volume_db = -60.0; add_child(glide)
	for i in 14:
		var v := AudioStreamPlayer3D.new(); v.unit_size = 1.6; v.max_db = 2.0; v.attenuation_filter_cutoff_hz = 20500; add_child(v); voices.append(v)
	ui_voice = AudioStreamPlayer.new(); add_child(ui_voice)
	for f in ["star", "loop", "bloom", "lantern", "gate", "jump", "land", "hit", "crack", "shatter", "smash", "dark", "fox", "gift", "count", "tick", "ui", "world", "win", "lose", "boom0", "boom1", "boom2", "rocket", "place"]:
		bank[f] = load("res://assets/audio/%s.wav" % f)

func play(n: String, at: Vector3, db := 0.0, pitch := 1.0) -> void:
	if not SaveData.d.sfx: return
	var v := voices[_v]; _v = (_v + 1) % voices.size()
	v.stream = bank[n]; v.global_position = at; v.volume_db = db; v.pitch_scale = pitch; v.play()

func click() -> void:
	if SaveData.d.sfx: ui_voice.stream = bank.ui; ui_voice.volume_db = -6; ui_voice.play()

func update(dt: float, sim: Sim, hero: Vector3, active: bool) -> void:
	var want := 0
	match sim.mode:
		Sim.Mode.FIRE: want = 2
		Sim.Mode.ENDLESS: want = 2 if sim.phase_t < 40.0 else (1 if sim.region >= 3 else 0)
		Sim.Mode.FREE, Sim.Mode.ADVENTURE, Sim.Mode.OVER: want = 1 if sim.region % 2 == 0 and sim.region >= 0 else 0
	if want != _track:
		_track = want
		if sim.mode == Sim.Mode.FIRE or not music[want].playing: music[want].play()
	music[0].pitch_scale = 1.0 + 0.021 * sim.phase_t if sim.mode == Sim.Mode.COUNT else 1.0
	for i in 3:
		var on: bool = i == want and SaveData.d.music
		var goal := (-9.0 if active else -19.0) if on else -60.0
		music[i].volume_db = move_toward(music[i].volume_db, goal, dt * (70.0 if on else 45.0))
		if music[i].volume_db <= -59.0 and music[i].playing and i != want: music[i].stop()
	var sliding: bool = active and sim.mode != Sim.Mode.OVER and sim.hop < 2.0 and SaveData.d.sfx
	if not glide.playing: glide.play()
	glide.global_position = hero
	glide.volume_db = lerpf(glide.volume_db, -15.0 + sim.turn * 9.0 if sliding else -60.0, minf(1.0, dt * (12.0 if sliding else 20.0)))
	glide.pitch_scale = 0.95 + sim.turn * 0.25
