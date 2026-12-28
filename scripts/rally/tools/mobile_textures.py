"""Resize auxiliary maps only. Base paint, decals and head textures are untouched."""
import sys
from pathlib import Path
from PIL import Image

src, out = map(Path, sys.argv[1:])
for p in sorted(src.glob('*/exterior_*.avif')):
    key = p.stem.split('_')[1]
    side = 512 if key.startswith('prt') else 1024 if key in ('fill', 'orm') else 0
    if not side:
        continue
    with Image.open(p) as image:
        if image.width <= side:
            continue
        scaled = image.resize((side, side), Image.Resampling.LANCZOS)
        scaled.save(out / p.relative_to(src), quality=65, speed=7, subsampling='4:4:4')
for raw in out.glob('*/normal.rgb'):
    image = Image.frombytes('RGB', (1024,1024), raw.read_bytes())
    image.save(raw.with_name('exterior_nrm.avif'), quality=80, subsampling='4:4:4', speed=7)
    raw.unlink()
