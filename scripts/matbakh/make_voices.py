"""Matbakh: render voice lines with edge-tts (runs in GitHub Actions).
Writes OUT_DIR/<id>.mp3 and OUT_DIR/manifest.json. Never fails the build:
lines that cannot be rendered are simply left out of the manifest."""
import asyncio, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
cfg = json.load(open(os.path.join(HERE, 'lines.json'), encoding='utf-8'))


async def render(edge_tts, lid, who, text):
    v = cfg['voices'][who]
    raw = os.path.join(OUT, lid + '.raw.mp3')
    dst = os.path.join(OUT, lid + '.mp3')
    for attempt in range(3):
        try:
            await edge_tts.Communicate(text, v['voice'], rate=v['rate'], pitch=v['pitch']).save(raw)
            # trim silence, light compression, strip metadata
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af',
                            'silenceremove=start_periods=1:start_threshold=-45dB,areverse,'
                            'silenceremove=start_periods=1:start_threshold=-45dB,areverse,'
                            'acompressor=threshold=-18dB:ratio=3,loudnorm=I=-16:TP=-1.5',
                            '-ar', '44100', '-codec:a', 'libmp3lame', '-q:a', '4',
                            '-map_metadata', '-1', '-fflags', '+bitexact', dst], check=True)
            os.remove(raw)
            return True
        except Exception as e:  # noqa
            print('retry', lid, e)
            await asyncio.sleep(2 + attempt * 3)
    return False


async def main():
    try:
        import edge_tts
    except Exception as e:
        print('edge-tts unavailable:', e)
        return
    ok = []
    for lid, who, text in cfg['lines']:
        dst = os.path.join(OUT, lid + '.mp3')
        if os.path.exists(dst) and os.path.getsize(dst) > 1000:
            ok.append(lid); continue
        if await render(edge_tts, lid, who, text):
            ok.append(lid)
    json.dump({'lines': ok}, open(os.path.join(OUT, 'manifest.json'), 'w'), ensure_ascii=False)
    print(f'voices: {len(ok)}/{len(cfg["lines"])}')

asyncio.run(main())
