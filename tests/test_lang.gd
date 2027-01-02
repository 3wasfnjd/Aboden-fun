extends SceneTree
## Every Arabic string in the game has an English twin with the same blanks.
func _initialize() -> void:
	var bad := 0; var n := 0
	var re := RegEx.create_from_string("\"((?:[^\"\\\\]|\\\\.)*[\\x{0621}-\\x{064A}](?:[^\"\\\\]|\\\\.)*)\"")
	for f in DirAccess.get_files_at("res://systems"):
		if not f.ends_with(".gd") or f == "lang.gd": continue
		for line in FileAccess.get_file_as_string("res://systems/" + f).split("\n"):
			for m in re.search_all(line.get_slice("\t#", 0)):
				var s := m.get_string(1)
				if s == "ع": continue
				n += 1
				if not Lang.EN.has(s): bad += 1; print("MISSING ", f, ": ", s)
	for k in Lang.EN:
		if k.count("%s") != Lang.EN[k].count("%s"): bad += 1; print("BLANKS ", k)
	print("strings=", n, " FAILS=", bad); quit(1 if bad or n < 80 else 0)
