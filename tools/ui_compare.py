#!/usr/bin/env python3
"""tools/ui_snapshots.js で書き出した 2 組 (前と後) を比べる。
使い方: python3 tools/ui_compare.py <前のフォルダ> <後のフォルダ>
- 写真 (<場面>.png): 画素の違い (10 画素以下は揺れとして数えない)。違う写真は 差分_<名前>.png を後のフォルダに書く
- 計算済みスタイル (<場面>.styles.json.gz): 要素ごと・項目ごとの違い (写真に写らない違いも拾う)
.nocompare.png (プレイ中など時間で変わるもの) は比べない。全部同じなら終了コード 0"""
import gzip
import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageChops

NUM = re.compile(r'-?\d+(?:\.\d+)?(?:e-?\d+)?')


def same_value(u, v):
    """同じ値か。数値の差が 0.05 以下なら同じとみなす (文字の幅は描くたびに 0.02px ほど揺れ、
    曲の進み具合などは実際の時間でわずかにずれるため。色・大きさなどを実際に変えると、もっと大きな差になる)"""
    if u == v:
        return True
    if u is None or v is None or NUM.sub('#', u) != NUM.sub('#', v):
        return False
    return all(abs(float(x) - float(y)) <= 0.05 for x, y in zip(NUM.findall(u), NUM.findall(v)))


def main():
    a, b = Path(sys.argv[1]), Path(sys.argv[2])
    bad = 0

    for f in sorted(a.glob('*.png')):
        if f.name.endswith('.nocompare.png') or f.name.startswith('差分_'):
            continue
        g = b / f.name
        if not g.exists():
            print(f'{f.name}: 後の写真がない')
            bad += 1
            continue
        x, y = Image.open(f).convert('RGB'), Image.open(g).convert('RGB')
        if x.size != y.size:
            print(f'{f.name}: 大きさが違う {x.size} → {y.size}')
            bad += 1
            continue
        d = ImageChops.difference(x, y)
        box = d.getbbox()
        mask = d.convert('L').point(lambda v: 255 if v > 24 else 0)  # 少しの違い (24/255 以下) は数えない
        n = mask.histogram()[255] if box else 0
        if n > 10:  # 10 画素以下は文字の縁や進み具合の線の揺れ (細かい違いは計算済みスタイルの比較で拾う)
            bad += 1
            print(f'{f.name}: {n} 画素が違う (範囲 {box})')
            mask.save(b / f'差分_{f.name}')

    for f in sorted(a.glob('*.styles.json.gz')):
        g = b / f.name
        scene = f.name.replace('.styles.json.gz', '')
        if not g.exists():
            print(f'{scene}: 後のスタイルがない')
            bad += 1
            continue
        x, y = json.loads(gzip.open(f).read()), json.loads(gzip.open(g).read())
        diffs = []
        for el in sorted(set(x) | set(y)):
            if el.startswith('html:0>head:'):  # <head> の中 (CSS を読む <link> など) は画面に出ないので比べない
                continue
            if el not in x or el not in y:
                diffs.append(f'  {el}: {"後に無い" if el not in y else "前に無い"}')
                continue
            for prop in sorted(set(x[el]) | set(y[el])):
                if not same_value(x[el].get(prop), y[el].get(prop)):
                    diffs.append(f'  {el} {prop}: {x[el].get(prop)!r} → {y[el].get(prop)!r}')
        if diffs:
            bad += 1
            print(f'{scene}: スタイルの違い {len(diffs)} 件')
            print('\n'.join(diffs[:12]) + ('\n  …' if len(diffs) > 12 else ''))

    n_png = len([f for f in a.glob('*.png') if not f.name.endswith('.nocompare.png') and not f.name.startswith('差分_')])
    n_sty = len(list(a.glob('*.styles.json.gz')))
    print(f'写真 {n_png} 枚・スタイル {n_sty} 場面を比べた:', '全部同じ' if not bad else f'{bad} 件違う')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
