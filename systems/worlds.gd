class_name Worlds
## The seven worlds of the web game, each with its own adventure.
## Colours keep the web palettes: ice light, ice deep, prop dark, prop bright,
## accent, bloom.

const LIST := [
	{"name": "بحيرة الورد", "ice": ["#f3b9c6", "#b95f86"], "dark": "#0d625c", "main": "#49a697", "accent": "#ff8f9f", "bloom": "#ffac74", "snow": "#fff3ee",
		"goal": "أزهِر البراعم", "tip": "ارسم بأثرك حلقة حول البراعم لتتفتح", "need": 18, "time": 0.0, "par": [45.0, 75.0]},
	{"name": "غابة السرو", "ice": ["#8ed7cb", "#2f7f86"], "dark": "#155650", "main": "#297b65", "accent": "#f0bc69", "bloom": "#d9f8b3", "snow": "#f1fff8",
		"goal": "حاصر الثعلب", "tip": "أغلق حلقة حول الثعلب أربع مرات", "need": 4, "time": 0.0, "par": [40.0, 80.0]},
	{"name": "قرية الفوانيس", "ice": ["#f0b98c", "#9c5560"], "dark": "#923f42", "main": "#de644a", "accent": "#a5e3e3", "bloom": "#f6b251", "snow": "#fff5e2",
		"goal": "أشعل البيوت", "tip": "لفّ حول كل بيت قبل أن ينتهي الوقت", "need": 8, "time": 80.0, "par": [38.0, 55.0]},
	{"name": "نهر الفيروز", "ice": ["#81c6de", "#215f96"], "dark": "#215174", "main": "#397da2", "accent": "#ffb281", "bloom": "#d3ffe0", "snow": "#eefbff",
		"goal": "اعبر البوابات", "tip": "البوابة المضيئة أولًا • انتبه للتيار", "need": 18, "time": 90.0, "par": [45.0, 65.0]},
	{"name": "وادي البلّور", "ice": ["#a996dc", "#4a3a92"], "dark": "#433885", "main": "#7260b8", "accent": "#72f8f1", "bloom": "#ed98ce", "snow": "#efeaff",
		"goal": "حطّم البلّور", "tip": "استدرج كرة الثلج نحو البلّور • اقفز فوقها", "need": 6, "time": 0.0, "par": [60.0, 100.0]},
	{"name": "جزر الغيم", "ice": ["#f7b9b0", "#a2557e"], "dark": "#794166", "main": "#cf6280", "accent": "#fff498", "bloom": "#89ddf9", "snow": "#fff4f1",
		"goal": "اقفز داخل الحلقات", "tip": "الحلقات معلّقة • لا تصلها إلا بالقفز", "need": 14, "time": 80.0, "par": [38.0, 58.0]},
	{"name": "مدار النجوم", "ice": ["#4d72b4", "#1b2a60"], "dark": "#152644", "main": "#4a5f96", "accent": "#36d9bd", "bloom": "#b6a3ff", "snow": "#b9c9f2",
		"goal": "حاصر العتمة", "tip": "العتمة تأكل أثرك • طوّقها خمس مرات", "need": 5, "time": 0.0, "par": [60.0, 110.0]},
]
## The New Year village: midnight ice, warm windows.
const NIGHT := {"name": "ليلة ٢٠٢٧", "ice": ["#4f9cc4", "#123a5e"], "dark": "#155650", "main": "#2f8a78", "accent": "#ffd365", "bloom": "#ffc559", "snow": "#eaf6ff"}

const SUITS := [
	["المرجان", "#f54e2a", "#ffbf49", 0, "أثر الجمر"], ["النعناع", "#008376", "#52ffcd", 12, "أثر الصقيع"], ["التوت", "#8935bb", "#ed87ed", 35, "أثر الزهور"],
	["العسل", "#f29318", "#fff157", 70, "أثر النجوم"], ["الشفق", "#275cec", "#00ecff", 120, "أثر الشفق"], ["الليل", "#34506e", "#f36c86", 190, "أثر البرق"]]

static func theme(i: int) -> Dictionary:
	return NIGHT if i < 0 else LIST[i]

static func lin(hex: String) -> Color:
	return Color.html(hex).srgb_to_linear()

## The boy starts in blue, so his aurora suit leans violet instead.
const BOY := {0: ["الأزرق", "#2468e0", "#27d3e6"], 4: ["الشفق", "#6a3fdc", "#2ce8bd"]}
static func suit(i: int, who := "") -> Array:
	if who == "": who = SaveData.d.hero
	var s: Array = SUITS[i].duplicate()
	if who == "boy" and BOY.has(i): for k in 3: s[k] = BOY[i][k]
	return s
