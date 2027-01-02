class_name SaveData
## Small persistent profile. A broken or missing file simply means defaults.

const PATH := "user://madar.json"
static var d := {}
static var path := PATH

static func ensure() -> void:
	d = {"best": 0, "stars": 0, "skin": 0, "lit": false, "music": true, "sfx": true, "haptics": true, "unlocked": 1, "medals": [0, 0, 0, 0, 0, 0, 0], "scale": 0.0, "anchor": "", "right": true, "lang": "ar", "hero": ""}
	if FileAccess.file_exists(path):
		var p = JSON.parse_string(FileAccess.get_file_as_string(path))
		if p is Dictionary:
			for k in d:
				if p.has(k) and (typeof(p[k]) == typeof(d[k]) or (p[k] is float and (d[k] is int or d[k] is float))):
					d[k] = int(p[k]) if d[k] is int else p[k]
	if d.medals.size() != 7:
		d.medals = [0, 0, 0, 0, 0, 0, 0]
	d.skin = clampi(d.skin, 0, 5)
	d.unlocked = clampi(d.unlocked, 1, 7)

static func store() -> void:
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(d))
