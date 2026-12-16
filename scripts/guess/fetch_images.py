"""يجمع صور «وش هذا؟» من ويكيميديا كومنز ويقص منها لقطات مايكرو مرشّحة.
الاستخدام: python3 fetch_images.py items.tsv out_dir
"""
import json, os, sys, time, re, html, io, urllib.parse, urllib.request
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageFont

UA = 'AbodenGamesGuess/1.0 (https://github.com/3wasfnjd/Aboden-fun; game image picker)'
API = 'https://commons.wikimedia.org/w/api.php'
FULL_W = 1600
FETCH_W = 2560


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
        'gsrlimit': '20', 'prop': 'imageinfo', 'iiprop': 'url|size|mime|extmetadata', 'iiurlwidth': str(FETCH_W),
    }
    for k in range(4):
        d = json.loads(get(API + '?' + urllib.parse.urlencode(params)))
        if 'error' not in d and (d.get('query') or not quality or k >= 1):
            break
        time.sleep(6 + 6 * k)
    if 'error' in d:
        print('APIERR', q, d['error'].get('code'), file=sys.stderr, flush=True)
    pages = sorted((d.get('query') or {}).get('pages', {}).values(), key=lambda p: p.get('index', 99))
    out = []
    for p in pages:
        ii = (p.get('imageinfo') or [{}])[0]
        if ii.get('mime') not in ('image/jpeg', 'image/png'):
            continue
        w, h = ii.get('width', 0), ii.get('height', 0)
        if min(w, h) < 1500 or not (0.55 < w / max(1, h) < 2.0):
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
    mf = os.path.join(out, 'meta.json')
    meta_all = json.load(open(mf, encoding='utf-8')) if os.path.exists(mf) else {}
    log = open(os.path.join(out, 'log.txt'), 'a', encoding='utf-8')
    for cat, iid, ar, q in items:
        if only and iid not in only: continue
        if not only and iid in meta_all: continue
        try:
            res, seen = [], set()
            for r in search(q) + search(q, quality=False):
                if r['title'] not in seen: seen.add(r['title']); res.append(r)
            if not res:
                print('NONE', iid, file=log, flush=True); continue
            d = os.path.join(out, iid); os.makedirs(d, exist_ok=True)
            opts = []
            for oi, pick in enumerate(res[:3]):
                L = 'abc'[oi]
                try:
                    img = Image.open(io.BytesIO(get(pick['thumb']))).convert('RGB')
                except Exception as e:  # noqa
                    print('DLERR', iid, pick['title'], e, file=log, flush=True); continue
                full = img.resize((FULL_W, round(img.height * FULL_W / img.width)), Image.LANCZOS) if img.width > FULL_W else img
                full.save(os.path.join(d, f'full_{L}.webp'), quality=80, method=4)
                boxes = []
                for k, (c, box) in enumerate(candidates(img, 2)):
                    c.save(os.path.join(d, f'{L}{k}.webp'), quality=84, method=4); boxes.append(box)
                opts.append({'key': L, **{k: pick[k] for k in ('title', 'page', 'license', 'artist')}, 'boxes': boxes, 'src_w': img.width, 'src_h': img.height})
                time.sleep(0.4)
            if opts:
                meta_all[iid] = {'cat': cat, 'ar': ar, 'q': q, 'opts': opts}
            print('ok', iid, len(opts), file=log, flush=True)
        except Exception as e:  # noqa
            print('ERR', iid, repr(e), file=log, flush=True)
        time.sleep(2.5)
        json.dump(meta_all, open(mf, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    sheets(out, meta_all)


def sheets(out, meta_all):
    ids = sorted(meta_all)
    font = None
    f = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    if os.path.exists(f): font = ImageFont.truetype(f, 20)
    per = 6
    for si in range(0, len(ids), per):
        rows = ids[si:si + per]
        sheet = Image.new('RGB', (3 * (230 + 2 * 170 + 30), len(rows) * 190 + 10), (30, 30, 30))
        dr = ImageDraw.Draw(sheet)
        for r, iid in enumerate(rows):
            d = os.path.join(out, iid); y = 10 + r * 190
            for oi, o in enumerate(meta_all[iid]['opts']):
                L = o['key']; x = 10 + oi * (230 + 2 * 170 + 30)
                try:
                    fimg = Image.open(os.path.join(d, f'full_{L}.webp')); fimg.thumbnail((220, 170)); sheet.paste(fimg, (x, y))
                    for k in range(2):
                        pth = os.path.join(d, f'{L}{k}.webp')
                        if os.path.exists(pth):
                            sheet.paste(Image.open(pth).resize((165, 165)), (x + 230 + k * 170, y))
                            dr.text((x + 234 + k * 170, y + 2), f'{L}{k}', fill=(255, 255, 0), font=font)
                except Exception:  # noqa
                    pass
            dr.text((14, y + 2), iid, fill=(255, 70, 70), font=font)
        sheet.save(os.path.join(out, f'sheet_{si // per:02d}.jpg'), quality=78)


if __name__ == '__main__':
    main()
