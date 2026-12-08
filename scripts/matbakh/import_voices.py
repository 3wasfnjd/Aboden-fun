"""Matbakh: import recorded voice lines (zip from studio.html) into the game.
Usage: python3 import_voices.py matbakh-voices.zip
Trims silence, removes low rumble, evens loudness, writes MP3 + manifest.json."""
import json, os, subprocess, sys, tempfile, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GAME = os.path.join(ROOT, 'public', 'games', 'matbakh', 'audio')
OUT = os.path.join(GAME, 'voice')
valid = {l['id'] for g in json.load(open(os.path.join(GAME, 'lines.json'), encoding='utf-8'))['groups'] for l in g['lines']}
os.makedirs(OUT, exist_ok=True)

FILTER = ('highpass=f=90,afftdn=nf=-30,'
          'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,areverse,'
          'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.08,areverse,'
          'acompressor=threshold=-24dB:ratio=4:attack=4:release=70:makeup=2,loudnorm=I=-11:TP=-0.8:LRA=6,volume=5dB,alimiter=limit=0.94:attack=3:release=60')

done = []
with tempfile.TemporaryDirectory() as tmp:
    zipfile.ZipFile(sys.argv[1]).extractall(tmp)
    for name in sorted(os.listdir(tmp)):
        lid, _ = os.path.splitext(name)
        if lid not in valid:
            print('skip', name); continue
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(tmp, name), '-af', FILTER, '-ac', '1',
                        '-ar', '44100', '-codec:a', 'libmp3lame', '-q:a', '3', '-map_metadata', '-1', '-fflags', '+bitexact',
                        os.path.join(OUT, lid + '.mp3')], check=True)
        done.append(lid)

have = sorted(f[:-4] for f in os.listdir(OUT) if f.endswith('.mp3') and f[:-4] in valid)
json.dump({'lines': have}, open(os.path.join(OUT, 'manifest.json'), 'w'), ensure_ascii=False)
print(f'imported {len(done)}; game now has {len(have)}/{len(valid)} lines')
