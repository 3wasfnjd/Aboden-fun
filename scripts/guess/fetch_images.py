"""يجمع صور «وش هذا؟» من ويكيميديا كومنز ويقص منها لقطات مايكرو مرشّحة.
الاستخدام: python3 fetch_images.py items.tsv out_dir
"""
import json, os, sys, time, re, html, io, urllib.parse, urllib.request
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageFont

UA = 'AbodenGamesGuess/1.0 (https://github.com/3wasfnjd/Aboden-fun; game image picker)'
API = 'https://commons.wikimedia.org/w/api.php'
FULL_W = 1600
FETCH_W = 4000


def get(url, tries=4):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception as e:  # noqa
            err = e
            time.sleep(2 + 3 * k)
    raise err


def search(q, quality=True):
    s = f'filetype:bitmap {q}' + (' incategory:Quality_images' if quality else '')
    params = {
        'action': 'query', 'format': 'json', 'generator': 'search', 'gsrnamespace': '6', 'gsrsearch': s,
        'gsrlimit': '12', 'prop': 'imageinfo', 'iiprop': 'url|size|mime|extmetadata', 'iiurlwidth': str(FETCH_W),
    }
    d = json.loads(get(API + '?' + urllib.parse.urlencode(params)))
    pages = sorted((d.get('query') or {}).get('pages', {}).values(), key=lambda p: p.get('index', 99))
    out = []
    for p in pages:
        ii = (p.get('imageinfo') or [{}])[0]
        if ii.get('mime') not in ('image/jpeg', 'image/png'):
            continue
        w, h = ii.get('width', 0), ii.get('height', 0)
        if min(w, h) < 2000 or not (0.55 < w / max(1, h) < 2.0):
            continue
        md = ii.get('extmetadata', {})
        lic = (md.get('LicenseShortName') or {}).get('value', '')
        if not re.search(r'CC|Public domain|PD|GFDL|CC0', lic, re.I):
            continue
        artist = re.sub('<[^>]+>', '', html.unescape((md.get('Artist') or {}).get('value', ''))).strip()
        out.append({'title': p['title'], 'thumb': ii.get('thumburl') or ii['url'], 'page': ii.get('descriptionurl'),
                    'license': lic, 'artist': artist[:120], 'w': w, 'h': h})
    return out


def candidates(img, n=3):
    """لقطات مايكرو: مربعات فيها تفاصيل كثيرة وبعيدة عن الخلفية"""
    F = max(2, img.width // 800)
    g = np.asarray(img.convert('L').resize((img.width // F, img.height // F)), dtype=np.float32)
    rgb = np.asarray(img.resize((img.width // F, img.height // F)), dtype=np.float32)
    H, W = g.shape
    lap = np.abs(np.asarray(Image.fromarray(g.astype(np.uint8)).filter(ImageFilter.FIND_EDGES), dtype=np.float32))
    border = np.concatenate([rgb[:4].reshape(-1, 3), rgb[-4:].reshape(-1, 3), rgb[:, :4].reshape(-1, 3), rgb[:, -4:].reshape(-1, 3)])
    bg = np.median(border, 0)
    fg = np.clip(np.linalg.norm(rgb - bg, axis=2) / 60, 0, 1)
    out = []
    for frac in (0.14, 0.2, 0.28):
        s = int(min(H, W) * frac)
        best = []
        step = max(4, s // 6)
        for y in range(0, H - s, step):
            for x in range(0, W - s, step):
                win = lap[y:y + s, x:x + s]
                f = fg[y:y + s, x:x + s].mean()
                cx, cy = (x + s / 2) / W - .5, (y + s / 2) / H - .5
                centre = 1 - min(1, (cx * cx + cy * cy) * 2.2)
                score = (win.mean() + 0.6 * win.std()) * (0.25 + f) * (0.4 + centre)
                best.append((score, x, y, s))
        best.sort(reverse=True)
        for sc, x, y, s in best:
            if all(abs(x - o[0]) > s * 0.7 or abs(y - o[1]) > s * 0.7 for o in out):
                out.append((x, y, s)); break
        if len(out) >= n:
            break
    res = []
    for x, y, s in out[:n]:
        box = (x * F, y * F, (x + s) * F, (y + s) * F)
        res.append((img.crop(box).resize((640, 640), Image.LANCZOS), box))
    return res


def main():
    items = [l.rstrip('\n').split('\t') for l in open(sys.argv[1], encoding='utf-8') if l.strip()]
    out = sys.argv[2]; os.makedirs(out, exist_ok=True)
    only = set(sys.argv[3].split(',')) if len(sys.argv) > 3 and sys.argv[3] else None
    meta_all = {}
    mf = os.path.join(out, 'meta.json')
    if os.path.exists(mf):
        meta_all = json.load(open(mf, encoding='utf-8'))
    for cat, iid, ar, q in items:
        if only and iid not in only:
            continue
        if not only and iid in meta_all:
            continue
        try:
            res = search(q) or search(q, quality=False)
            if not res:
                print('NONE', iid, flush=True); continue
            pick = res[0]
            img = Image.open(io.BytesIO(get(pick['thumb']))).convert('RGB')
            d = os.path.join(out, iid); os.makedirs(d, exist_ok=True)
            full = img.resize((FULL_W, round(img.height * FULL_W / img.width)), Image.LANCZOS) if img.width > FULL_W else img
            full.save(os.path.join(d, 'full.webp'), quality=80, method=5)
            boxes = []
            for k, (c, box) in enumerate(candidates(img)):
                c.save(os.path.join(d, f'c{k}.webp'), quality=84, method=5); boxes.append(box)
            meta_all[iid] = {'cat': cat, 'ar': ar, 'q': q, **{k: pick[k] for k in ('title', 'page', 'license', 'artist')}, 'boxes': boxes, 'src_w': img.width, 'src_h': img.height,
                             'alts': [r['title'] for r in res[1:4]]}
            print('ok', iid, pick['title'], flush=True)
        except Exception as e:  # noqa
            print('ERR', iid, e, flush=True)
        time.sleep(0.6)
        json.dump(meta_all, open(mf, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    sheets(out, meta_all)


def sheets(out, meta_all):
    ids = sorted(meta_all)
    font = None
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',):
        if os.path.exists(f): font = ImageFont.truetype(f, 22)
    per = 8
    for si in range(0, len(ids), per):
        rows = ids[si:si + per]
        sheet = Image.new('RGB', (360 + 3 * 250 + 40, len(rows) * 260 + 10), (30, 30, 30))
        dr = ImageDraw.Draw(sheet)
        for r, iid in enumerate(rows):
            d = os.path.join(out, iid); y = 10 + r * 260
            try:
                f = Image.open(os.path.join(d, 'full.webp')); f.thumbnail((340, 240)); sheet.paste(f, (10, y))
                for k in range(3):
                    p = os.path.join(d, f'c{k}.webp')
                    if os.path.exists(p):
                        c = Image.open(p).resize((240, 240)); sheet.paste(c, (360 + k * 250, y))
                        dr.text((366 + k * 250, y + 4), str(k), fill=(255, 255, 0), font=font)
            except Exception:  # noqa
                pass
            dr.text((14, y + 4), iid, fill=(255, 80, 80), font=font)
        sheet.save(os.path.join(out, f'sheet_{si // per:02d}.jpg'), quality=80)


if __name__ == '__main__':
    main()
