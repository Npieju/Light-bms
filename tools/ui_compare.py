#!/usr/bin/env python3
"""tools/ui_snapshots.js で撮った 2 組の写真を比べる (作り替えの前後で見た目が変わっていないか)。
使い方: python3 tools/ui_compare.py <前のフォルダ> <後のフォルダ>
.nocompare.png (プレイ中など時間で変わるもの) は比べない。違う写真は 差分_<名前>.png を後のフォルダに書く"""
import sys
from pathlib import Path
from PIL import Image, ImageChops

a, b = Path(sys.argv[1]), Path(sys.argv[2])
bad = 0
for f in sorted(a.glob('*.png')):
    if f.name.endswith('.nocompare.png') or f.name.startswith('差分_'):
        continue
    g = b / f.name
    if not g.exists():
        print(f'{f.name}: 後の写真がない'); bad += 1; continue
    x, y = Image.open(f).convert('RGB'), Image.open(g).convert('RGB')
    if x.size != y.size:
        print(f'{f.name}: 大きさが違う {x.size} → {y.size}'); bad += 1; continue
    d = ImageChops.difference(x, y)
    box = d.getbbox()
    mask = d.convert('L').point(lambda v: 255 if v > 24 else 0)  # 少しの違い (24/255 以下) は数えない
    n = mask.histogram()[255] if box else 0
    if n:
        bad += 1
        print(f'{f.name}: {n} 画素が違う (範囲 {box})')
        mask.save(b / f'差分_{f.name}')
    else:
        print(f'{f.name}: 同じ')
sys.exit(1 if bad else 0)
