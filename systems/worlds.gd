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
	["المرجان", "#f54e2a", "#ffbf49", 0], ["النعناع", "#008376", "#52ffcd", 12], ["التوت", "#8935bb", "#ed87ed", 35],
	["العسل", "#f29318", "#fff157", 70], ["الشفق", "#275cec", "#00ecff", 120], ["الليل", "#34506e", "#f36c86", 190]]

static func theme(i: int) -> Dictionary:
	return NIGHT if i < 0 else LIST[i]

static func lin(hex: String) -> Color:
	return Color.html(hex).srgb_to_linear()

## Digits shown to the player use Arabic-Indic numerals.
static func num(v) -> String:
	var out := ""
	for ch in str(v):
		out += String.chr(0x0660 + ch.to_int()) if ch >= "0" and ch <= "9" else ch
	return out
