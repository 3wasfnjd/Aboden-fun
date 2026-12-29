"""وصف كل سيارة: مكان الكفرات بعد التوجيه، ومواد الموديل (لون خطي، خشونة، معدن، طلاء لامع، داخل السيارة؟)."""
import numpy as np
P = (.60, .585, .54); PAINT = (P, .40, 0, 1, 0); CHROME = ((.56, .57, .58), .16, 1, 0, 0); SATIN = ((.42, .43, .44), .34, 1, 0, 0); RUBBER = ((.020, .020, .021), .84, 0, 0, 0); PLASTIC = ((.022, .022, .023), .60, 0, 0, 0); GLOSS = ((.010, .010, .011), .16, 0, 1, 0); ORANGE = ((.72, .20, .02), .22, 0, 1, 0); RED = ((.36, .010, .010), .18, 0, 1, 0); CLEAR = ((.55, .56, .58), .15, .5, 1, 0); IRON = ((.05, .05, .052), .6, .3, 0, 0)
inn = lambda c, r=.7: (c, r, 0, 0, 1); BEIGE, DARK = (.30, .235, .165), (.045, .043, .042); step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def scan(hue):
    """الموديلات المصورة: نفصل الدهان عن الزجاج والكروم والبلاستيك من لون الصورة ومكانها."""
    def f(c, raw, p, n, wheel):
        hi, lo = raw.max(1), raw.min(1); sat = (hi - lo) / (hi + 1e-3); lum = raw @ np.array([.3, .59, .11]); paint, glass = hue(raw, lum, sat, p, n, wheel); red = step(.45, .65, sat) * (raw[:, 0] > raw[:, 1] * 1.6); rough = np.where(wheel, .62, .56) * (1 - paint) + .40 * paint; rough = rough * (1 - glass) + .06 * glass; rough = rough * (1 - red * .6); coat = np.clip(paint + glass + red * .8, 0, 1); d = np.linalg.norm(c, axis=1); base = np.array(P)
        # الدهان: نشيل لونه الأصلي ونبقي ظلاله حتى تتغير الألوان من الورشة
        ref = np.median(lum[paint > .8]) if (paint > .8).any() else .5; shade = np.clip((lum / ref) ** 1.4, .35, 1.12)[:, None]; col = c * (1 - paint[:, None]) + base * shade * paint[:, None]; col = col * (1 - glass[:, None]) + np.array([.010, .012, .014]) * glass[:, None]; metal = np.where(wheel & (lum > .38), .6, 0) * (1 - paint); return col, rough, metal, coat, paint
    return f
def gmc(raw, lum, sat, p, n, wheel):
    beige = step(.10, .16, raw[:, 0] - raw[:, 2]) * step(.32, .42, lum) * step(.62, .50, sat) * (~wheel); up = p[:, 2] > 1.28; glass = step(.02, .06, raw[:, 2] - raw[:, 0]) * up * (p[:, 1] < 1.35) * (p[:, 1] > -.75) * (np.abs(n[:, 2]) < .93); return beige * (1 - glass), glass * 1.0
def sierra(raw, lum, sat, p, n, wheel):
    '''جمس سييرا الجديد: دهانه أفتح وزجاجه أزرق'''
    b = raw[:, 2] - raw[:, 0]; glass = step(.0, .035, b) * step(1.20, 1.26, p[:, 2]) * (p[:, 1] < 1.15) * (p[:, 1] > -.86) * (np.abs(p[:, 0]) < 1.04) * ((p[:, 1] > -.30) | (p[:, 2] > 1.56)) * (np.abs(n[:, 2]) < .95) * step(.80, .72, lum); beige = step(.05, .10, -b) * step(.24, .36, lum) * step(.62, .50, sat) * (~wheel); return beige * (1 - glass), glass * 1.0
def split_sierra(L, W):
    '''الأنوار من لونها ومكانها في موديل بمادة وحدة'''
    from PIL import Image
    T = np.asarray(Image.open(f'{W}/tex.png')).astype(float) / 255; out = []
    for name, mat, p, n, uv, t in L:
        c = uv[t].mean(1) % 1; q = T[(c[:, 1] * (T.shape[0] - 1)).astype(int), (c[:, 0] * (T.shape[1] - 1)).astype(int)]; r, g, b = q.T; a = p[t].mean(1) * 5.2; x, y, h = np.abs(a[:, 0]), a[:, 2] - .207, a[:, 1]; m = np.full(len(t), 'gmc', object)
        m[(r > .34) & (r > g * 1.7) & (r > b * 1.6) & (y < -2.05) & (x > .72) & (h > .75)] = 'tail'; m[(y > 1.93) & (x > .62) & (h > .80) & (h < 1.32) & (b > .50) & (b >= r - .03)] = 'head'
        for k in np.unique(m): out.append((name, k, p, n, uv, t[m == k]))
    return out
# ---- هايلكس غمارة: الموديل بدون صور، وكل قطعة لها اسم
def hilux09(name, mat, p):
    n = name.replace('DesireFX.COM_', ''); n = n.split('__0')[0]; x = p[:, 2]; hi = x.max()
    if mat == 'Material_3': return 'paint'
    if n.startswith('plate'): return 'drop'
    if mat == 'silver' or n.startswith('Object1'): return 'rim'
    if n in ('gum11', 'gum335', 'gum336', 'gum337'): return 'tyre'
    if n.startswith('d glass'): return 'windows'
    if n.startswith('glass02'): return 'lens'
    if n.startswith(('red l', 'r glass')): return 'tail'
    if n.startswith('orange'): return 'amber'
    if n.startswith(('int', 'door', 'dash', 'stwheel')) or mat in ('dash', 'door', 'stwheel'): return 'dash' if 'int' not in n[:3] else 'seat'
    if n == 'chrome' and len(p) and x.min() > 1350 and hi < 1434.5: return 'head'
    if n.startswith(('chrome', 'o glass', 'glass', 'body')): return 'chrome'
    if n in ('gum06', 'gum01', 'gum03', 'gum'): return 'black'
    return 'black'
# ---- هايلكس ٨٣: صورة وحدة للسيارة كلها. الزجاج من الشفافية، والأنوار من مكانها في الصورة
def split83(L, W):
    from PIL import Image
    T = np.asarray(Image.open(f'{W}/t0.png').convert('RGBA')).astype(float); out = []
    for name, mat, p, n, uv, t in L:
        c = uv[t].mean(1) % 1; near = np.stack([uv[t][:, k] % 1 * .7 + c * .3 for k in range(3)] + [c], 1); q = T[(near[..., 1] * 1023).astype(int), (near[..., 0] * 1023).astype(int)]; al, rgb = q[..., 3].mean(1), q[..., :3].mean(1); X, Y = c[:, 0] * 1024, c[:, 1] * 1024; m = np.full(len(t), 'trim', object)
        if name.startswith('in'): m[:] = 'gear'
        pos = p[t].mean(1); red = (rgb[:, 0] > 105) & (rgb[:, 0] > rgb[:, 1] * 1.5); m[(al > 120) & (al < 225) & (rgb.max(1) - rgb.min(1) < 14)] = 'windows'; m[al < 60] = 'drop'
        m[red & (pos[:, 2] < pos[:, 2].min() + 5) & (((X > 800) & (X < 845) & (Y > 190) & (Y < 225)) | ((X > 884) & (X < 918) & (Y > 145) & (Y < 190)))] = 'tail'; m[(X < 30) & (((Y > 168) & (Y < 197)) | ((Y > 308) & (Y < 336)))] = 'head'
        for k in np.unique(m): out.append((name, k, p, n, uv, t[m == k]))
    return out
def paint83(raw, lum, sat, p, n, wheel):
    olive = step(.24, .30, sat) * step(.14, .20, raw[:, 1] - raw[:, 2]) * step(.30, .38, lum) * step(.08, .05, raw[:, 0] - raw[:, 1]); return olive * (~wheel), np.zeros(len(raw))
def hilux83(c, raw, p, n, wheel):
    col, rough, metal, coat, paint = scan(paint83)(c, raw, p, n, wheel); hi, lo = raw.max(1), raw.min(1); olive = wheel & ((hi - lo) / (hi + 1e-3) > .24) & (raw[:, 1] - raw[:, 2] > .12); col = np.where(olive[:, None], np.array([.62, .61, .58]), col); return col, np.where(olive, .35, rough), np.where(olive, .0, metal), np.where(olive, .6, coat), paint
# ---- لاندكروزر ربع LJ70: كل قطعة باسمها. الاستبنة ورا تبقى مع الهيكل، والداخلية من الشاص
def lj70(name, mat, p):
    if name.startswith(('number_plate', 'back_numberplate.001', 'Plane.004', 'mirror_')) and 'mirror' not in name: return 'drop'
    if name.startswith('ami'): return 'drop'          # شبك فيه ١٩٠ ألف مثلث: مكانه GRILLE
    if name.startswith('Text'): return 'letters'
    if name.startswith('mirror'): return 'mirror'
    if name.startswith(('rim01.006', 'rim01.008')): return 'tyre'
    if name.startswith(('rim01.005', 'rim01.007')): return 'rim'
    if name.startswith(('body.001_', 'side_front_glass', 'back.002_')): return 'windows'
    if mat == 'Material.001': return 'paint'
    if name.startswith('head_light.001'): return 'head'
    if name.startswith('back_light_Material_back_A'): return 'tail'
    if name.startswith('back_light_Material_back_B') or mat == 'Material.004': return 'clear'
    if mat in ('Material_back_A', 'Material.005'): return 'red'
    if mat == 'Material.006': return 'amber'
    if mat == 'Material.003': return 'iron'
    if mat in ('None.003', 'Material.010') or name.startswith('rim01.00'): return 'chrome'
    return 'black'
GRILLE = tuple(((-.394, 1.672, z), (-.394, 1.672, z + .0045), (.394, 1.672, z + .0045), (.394, 1.672, z), (0, 1, 0), 'bars') for z in np.arange(.866, 1.10, .0155)) + tuple(((x, 1.674, .860), (x, 1.674, 1.104), (x + .0045, 1.674, 1.104), (x + .0045, 1.674, .860), (0, 1, 0), 'bars') for x in np.arange(-.390, .392, .0205))
CARS = {
 'lj70': dict(chart=1400, shell=((('paint', 'black'), (-1, -1.98, 1.2), (1, .5, 1.96)), (('black',), (-1, -1.80, .45), (1, -.45, 1.05))), named=lj70, mid=9.68 * .01634, axle=70.71 * .01634, half=47.8 * .01634, r=26.53 * .01634, wide=.20, scale=.01634, drop=('drop',), glass=('windows',), lamps={'tail': 'tail', 'head': 'head'}, split=.45, body=('paint',), tyres=('tyre',), loss=1.4, wheelLoss=1.4,
  fine=('chrome',), cabin=(-.54, -.09, -.80),   # cabin.npz: قطع كاملة من مقصورة الشاص
  slabs=(((-.80, -1.84, .60), (.80, -1.84, .60), (.80, .42, .60), (-.80, .42, .60), (0, 0, 1)), ((-.80, .43, .60), (.80, .43, .60), (.80, .43, 1.26), (-.80, .43, 1.26), (0, -1, 0)), ((-.79, -1.80, .60), (-.79, -.62, .60), (-.79, -.62, 1.26), (-.79, -1.80, 1.26), (1, 0, 0)), ((.79, -.62, .60), (.79, -1.80, .60), (.79, -1.80, 1.26), (.79, -.62, 1.26), (-1, 0, 0)), ((-.795, -.62, .60), (-.795, -1.80, .60), (-.795, -1.80, 1.26), (-.795, -.62, 1.26), (-1, 0, 0)), ((.795, -1.80, .60), (.795, -.62, .60), (.795, -.62, 1.26), (.795, -1.80, 1.26), (1, 0, 0)), ((-.76, -1.70, 1.862), (-.76, -.10, 1.862), (.76, -.10, 1.862), (.76, -1.70, 1.862), (0, 0, -1))) + GRILLE,
  mat={'bars': ((.045, .045, .047), .45, 0, 0, 0), 'paint': PAINT, 'rim': ((.34, .34, .345), .30, .85, 0, 0), 'tyre': RUBBER, 'black': PLASTIC, 'chrome': CHROME, 'iron': IRON, 'tail': RED, 'red': RED, 'amber': ORANGE, 'clear': CLEAR, 'head': CLEAR, 'letters': ((.62, .62, .60), .4, 0, .3, 0), 'mirror': ((.6, .6, .6), .04, 1, 0, 0), 'plastic_int': inn(DARK), 'interior_fifth': inn(BEIGE, .85), 'interior_sixth': inn(DARK), 'interior_third': inn(BEIGE, .62), 'wood': inn((.10, .045, .02), .35), 'material': inn((.3, .02, .02)), 'blue': inn((.05, .07, .15)), 'white': inn((.5, .5, .5)), 'liner': inn((.09, .075, .055), .9)}),
 'j79': dict(slabs=(((-.75, -.56, .856), (.75, -.56, .856), (.75, .34, .856), (-.75, .34, .856), (0, 0, 1)), ((-.75, .34, .856), (.75, .34, .856), (.75, .52, .662), (-.75, .52, .662), (0, .4, .9)), ((-.75, .52, .662), (.75, .52, .662), (.75, .98, .72), (-.75, .98, .72), (0, -.1, 1)), ((-.75, .975, .66), (.75, .975, .66), (.75, .975, 1.30), (-.75, .975, 1.30), (0, -1, 0)), ((.76, -.525, .80), (-.76, -.525, .80), (-.76, -.525, 1.34), (.76, -.525, 1.34), (0, 1, 0)), ((-.765, -.53, .62), (-.765, .98, .62), (-.765, .98, 1.16), (-.765, -.53, 1.16), (1, 0, 0)), ((.765, .98, .62), (.765, -.53, .62), (.765, -.53, 1.16), (.765, .98, 1.16), (-1, 0, 0))), tread=(('Gravel_Tyre_Wall', 'Gravel_Tyre_Tread', 'Gravel_Tyre_Wall2', 'Gravel_Tyre_Tread2'), .215, .405, 1.03), loss=2.0, mid=.256, axle=1.601, half=.772, r=.405, wide=.19, scale=1, skip=('interior_wheel_',), drop=(), glass=('windowglass',), panes=('windows_clear', 'door_l_window_glass', 'door_r_window_glass', 'headlight_glass_clear', 'bumper_f_glass', 'taillight_glass_clear'), lampNodes={'headlight_reflector': 'head', 'taillight_glass_red': 'tail'}, split=.45, body=('carpaint', 'carpaint_second'), tyres=('tyre', 'Gravel_Tyre_Wall', 'Gravel_Tyre_Tread', 'Gravel_Tyre_Wall2', 'Gravel_Tyre_Tread2'),
  mat={'liner': inn((.075, .062, .045), .9), 'carpaint': PAINT, 'carpaint_second': PAINT, 'metal_int': ((.030, .030, .031), .5, 0, .15, 0), 'chrome': CHROME, 'black_gloss': ((.016, .016, .017), .42, 0, .2, 0), 'orangeglass': ORANGE, 'black': PLASTIC, 'clearglass': CLEAR, 'plastic_int': inn(DARK), 'interior_fifth': inn(BEIGE, .85), 'mirror': ((.6, .6, .6), .04, 1, 0, 0), 'diamont1': ORANGE, 'redglass': RED, 'red_toyota': ((.42, .43, .44), .3, .9, 0, 0), 'interior_sixth': inn(DARK), 'interior_third': inn(BEIGE, .62), 'wood': inn((.10, .045, .02), .35), 'material': inn((.3, .02, .02)), 'blue': inn((.05, .07, .15)), 'white': inn((.5, .5, .5)), 'rim_blur': SATIN, 'material_22': ((.40, .41, .42), .38, .85, 0, 0), 'brakedisk': IRON, 'Gravel_Tyre_Wall': RUBBER, 'Gravel_Tyre_Tread': RUBBER, 'Gravel_Tyre_Wall2': RUBBER, 'Gravel_Tyre_Tread2': RUBBER}),
 'lexus': dict(chart=1400, rearOff=('5__25', '6__26', '7__27', 'material_36'), mid=.112, axle=1.418, half=.835, r=.418, wide=.20, scale=5.10 / 9.963, glass=('glass', 'windows'), drop=('4__04___Default',), still=('material', 'roll'), lamps={'LED_light': 'head', 'red_glass': 'tail', 'red_light': 'tail'}, split=.45, body=('paint', 'car_paint', '4__54', '5__55', '6__56', 'black_001'), tyres=('Material_006', 'Material_007', 'Material_008', 'tire', 'Tire_black', 'Material_003', 'Material_004', 'Material_005'), loss=1.3,
  mat={**{k: PAINT for k in ('paint', 'car_paint', '4__54', '5__55', '6__56', 'black_001')}, 'black': GLOSS, **{k: RUBBER for k in ('Material_006', 'Material_007', 'Material_008', 'tire', 'Tire_black', 'Material_003', 'Material_004', 'Material_005')}, **{k: CHROME for k in ('chrome', 'chrome_001', 'grille', 'logo', 'logo_001', 'shine', 'Material_001', 'plate', 'reflex')}, **{k: SATIN for k in ('8__68', 'disc', 'Material_012', '6__66', '5__65', 'Material_016', 'Material_014', 'Material_010', 'Stand', 'iron')}, **{k: ((.10, .10, .105), .30, .9, 0, 0) for k in ('Material_009', 'Material_013', 'Material_011', 'Material_015')}, 'roll': IRON, 'material': RED, '7__27': inn(DARK), 'interior': inn((.12, .035, .018), .55), 'black_38': PLASTIC, '6__26': PLASTIC, '5__25': PLASTIC, '3__23': PLASTIC, '2__12': PLASTIC, '2__42': PLASTIC, 'Material_002': PLASTIC, 'back': PLASTIC, 'material_36': PLASTIC, 'material_40': PLASTIC, 'material_5': CLEAR, 'red_light': RED, 'red_glass': RED, 'material_54': RED, 'material_56': RED, 'LED_light': CLEAR, '3__orange': ORANGE, 'mirror': ((.6, .6, .6), .04, 1, 0, 0)}),
 'landcruiser': dict(tread=(('Material__1388',), .285, .41, 1.02), mid=.115, axle=1.428, half=.81, r=.41, wide=.20, scale=1, glass=('windows', 'Material__1498'), drop=('tinted_window', 'material'), lamps={'Material__1410': 'tail', 'Material__1437': 'head'}, split=.6, body=('body',), tyres=('tyre', 'Material__1390'), mat={'tyre': RUBBER, 'body': PAINT, 'Material__1388': PLASTIC, 'Material__1390': RUBBER, 'Material__1389': SATIN, 'Color_001': CHROME, 'Material__1399': CHROME, 'Material__1408': CLEAR, 'Material__1428': SATIN, 'Material__1436': SATIN, 'Material__1437': CLEAR, 'Material__1434': PLASTIC, 'Material__1435': CLEAR, 'Material__1438': SATIN, 'Material__1440': GLOSS, 'Material__1410': RED, 'Material__1458': SATIN, 'Material__1460': RED, 'Material__1398': CHROME, 'Material__1415': PLASTIC, 'Material__1409': RED, 'Material__1400': RED, 'Material__1567': RED, 'Material__1411': CHROME, 'Material__1404': SATIN, 'Material__1405': PLASTIC, 'Material__1402': CHROME, 'Material__1412': ORANGE, 'Material__1393': CHROME, 'Material__1572': GLOSS}),
 'hilux09': dict(turn=[[0, 0, 1], [0, -1, 0], [1, 0, 0]], named=hilux09, mid=(930.75 - 889) * .004514, axle=683.5 / 2 * .004514, half=165.5 * .004514, r=.364, wide=.20, scale=.004514, drop=('drop',), glass=('windows', 'lens'), lamps={'tail': 'tail', 'head': 'head'}, split=.45, body=('paint',), tyres=('tyre',), loss=1.3,
  mat={'paint': PAINT, 'rim': ((.50, .50, .50), .38, .55, 0, 0), 'tyre': RUBBER, 'black': PLASTIC, 'chrome': CHROME, 'tail': RED, 'amber': ORANGE, 'head': CLEAR, 'dash': inn(DARK), 'seat': inn((.13, .125, .12), .85)}),
 'hilux83': dict(split_by=split83, mid=.32, axle=1.435, half=.885, r=.365, wide=.24, scale=1, cut=1.06, loose=True, drop=('drop',), glass=('windows',), lamps={'tail': 'tail', 'head': 'head'}, split=.3, body=(), texture=hilux83, wheels=('hilux09', 1.22), flat=('rim', 'tyre', 'black', 'chrome'), tyres=('tyre',), mat={'rim': ((.60, .59, .56), .36, .15, .4, 0), 'tyre': RUBBER, 'black': PLASTIC, 'chrome': CHROME, 'trim': (P, .5, 0, 0, 0), 'gear': (P, .5, 0, 0, 0), 'tail': RED, 'head': CLEAR}, loss=1.3),
 'gmc': dict(split_by=split_sierra, mid=.207, axle=1.527, half=.979, r=.473, wide=.25, scale=5.2, cut=1.05, fine=('gmc',), loose=True, glass=(), lamps={'tail': 'tail', 'head': 'head'}, split=0, body=(), texture=scan(sierra), mat={'gmc': (P, .5, 0, 0, 0), 'tail': RED, 'head': CLEAR}, loss=1.5),
}
