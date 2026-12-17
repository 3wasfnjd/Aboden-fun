"""ينقل الصور المختارة للعبة: python3 finalize.py raw_dir choices.json game_dir
choices.json: {"id": "a1"} (الصورة a واللقطة 1) أو null للحذف
"""
import json, os, sys, html
from PIL import Image
raw, choices, game = sys.argv[1], json.load(open(sys.argv[2], encoding='utf-8')), sys.argv[3]
meta = json.load(open(os.path.join(raw, 'meta.json'), encoding='utf-8'))
os.makedirs(os.path.join(game, 'img'), exist_ok=True); os.makedirs(os.path.join(game, 'data'), exist_ok=True)
AR_FIX = {'ruler': 'متر قياس', 'crayons': 'أقلام ملونة', 'candy': 'مصاصة', 'mushroomwild': 'فطر بري'}
GRP = {'mushroom': 'mush', 'mushroomwild': 'mush', 'egg': 'egg', 'eggcarton': 'egg', 'clock': 'clock', 'watch': 'clock', 'bee': 'bee', 'honey': 'bee'}
CAT = {'food': 'أكل', 'animals': 'حيوانات', 'home': 'أشياء', 'nature': 'طبيعة'}
items, credits = [], []
for iid, k in choices.items():
    if k is None or iid not in meta: continue
    m = meta[iid]; L, ci = k[0], k[1]
    o = next(x for x in m['opts'] if x['key'] == L)
    full = Image.open(os.path.join(raw, iid, f'full_{L}.webp')).convert('RGB')
    if full.width > 1280: full = full.resize((1280, round(full.height * 1280 / full.width)), Image.LANCZOS)
    full.save(os.path.join(game, 'img', f'{iid}.webp'), quality=78, method=6)
    c = Image.open(os.path.join(raw, iid, f'{L}{ci}.webp')).convert('RGB').resize((560, 560), Image.LANCZOS)
    c.save(os.path.join(game, 'img', f'{iid}_m.webp'), quality=82, method=6)
    it = {'id': iid, 'ar': AR_FIX.get(iid, m['ar']), 'cat': m['cat']}
    if iid in GRP: it['grp'] = GRP[iid]
    items.append(it)
    credits.append((AR_FIX.get(iid, m['ar']), o['title'], o['page'], o['artist'] or 'غير معروف', o['license']))
json.dump({'items': items}, open(os.path.join(game, 'data', 'items.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
rows = '\n'.join(f'<tr><td>{html.escape(a)}</td><td><a href="{html.escape(p)}" rel="noopener">{html.escape(t.replace("File:", ""))}</a></td><td>{html.escape(ar)}</td><td>{html.escape(l)}</td></tr>'
                 for a, t, p, ar, l in sorted(credits))
open(os.path.join(game, 'credits.html'), 'w', encoding='utf-8').write(f'''<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>حقوق الصور — وش هذا؟</title>
<link rel="stylesheet" href="../shared/fonts.css"><style>body{{font-family:'Baloo Bhaijaan 2',sans-serif;background:#f6efdf;color:#2b2118;padding:20px;max-width:1000px;margin:auto}}h1{{font-family:Lalezar;font-weight:400}}table{{width:100%;border-collapse:collapse;font-size:14px}}td{{border-bottom:1px solid #d9c9a8;padding:6px;vertical-align:top}}td:nth-child(2){{direction:ltr;text-align:left;word-break:break-all}}a{{color:#a3200f}}</style></head><body>
<h1>حقوق الصور</h1><p>صور «وش هذا؟» من ويكيميديا كومنز، كل صورة برخصتها وباسم مصوّرها. لقطات المايكرو مقصوصة من نفس الصور ومصغّرة.</p>
<table><tr><th>الصورة</th><th>الملف الأصلي</th><th>المصوّر</th><th>الرخصة</th></tr>
{rows}
</table><p><a href="./">رجوع للعبة</a></p></body></html>''')
print(len(items), 'items')
