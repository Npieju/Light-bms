#!/usr/bin/env python3
"""楽譜スキンの紙のテクスチャを作る (img/*.webp)。

  parch.webp   羊皮紙。継ぎ目なく並べられるタイル。ページ・ヘッダー・パネルの地
  fiber.webp   ほぼ白の紙の繊維。乗算で重ね、付箋やボタンの色の上に紙の質感を足す
  edge-l.webp  左ページの枠に重ねる: 縁の焼けと、角の折れ・しわ (透過。ページ全体に引き伸ばす)
  crease-br    曲のリストの紙の終わり (右下) の角の折れ (透過)。始まりの角は曲名にかかるので折らない
  deckle-t/b   曲のリストの上端・下端のちぎれた縁の形 (svg。CSS の mask に使う)
  deckle-rim-* その縁に描く、白く毛羽立った紙の断面 (svg)
  stains.webp  しみと点、左右の縁の焼け (透過)。縦に継ぎ目なく並べられるので、リストと一緒にスクロールさせる
  cover.webp   本の表紙の革。継ぎ目なく並べられるタイル。見開きの外側に見える
  marker.webp  選んだ行に引く蛍光ペンの筆跡 (透過)

乱数の種を固定しているので、何度実行しても同じ画像になる。
使い方: python3 tools/make_paper.py
"""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img')


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255


def spectral(h, w, beta, rng, fmin=0.0, fmax=1e9):
    """1/f^beta のノイズ。FFT で作るので上下左右がつながる (タイルにできる)。0..1 に正規化"""
    white = rng.standard_normal((h, w))
    fy = np.fft.fftfreq(h)[:, None] * h
    fx = np.fft.fftfreq(w)[None, :] * w
    r = np.sqrt(fx * fx + fy * fy)
    filt = np.where((r > fmin) & (r < fmax), 1 / np.maximum(r, 1e-9) ** beta, 0)
    n = np.real(np.fft.ifft2(np.fft.fft2(white) * filt))
    lo, hi = np.percentile(n, (0.5, 99.5))
    return np.clip((n - lo) / (hi - lo), 0, 1)


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fibers(w, h, rng, count, dark, light, alpha, tile=True, lmin=6, lmax=42):
    """細く曲がった繊維を描く。tile なら端を回り込ませる"""
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    offs = [(ox, oy) for ox in (-w, 0, w) for oy in (-h, 0, h)] if tile else [(0, 0)]
    for _ in range(count):
        x, y = rng.uniform(0, w), rng.uniform(0, h)
        ln = rng.uniform(lmin, lmax)
        a0 = rng.uniform(0, math.pi)
        bend = rng.normal(0, .7)
        pts = []
        for i in range(9):
            t = i / 8
            ang = a0 + bend * t
            pts.append((x + math.cos(ang) * ln * t, y + math.sin(ang) * ln * t))
        col = dark if rng.random() < .62 else light
        a = int(rng.uniform(*alpha))
        for ox, oy in offs:
            d.line([(px + ox, py + oy) for px, py in pts], fill=(*col, a), width=1)
    return img.filter(ImageFilter.GaussianBlur(.45))


def over(rgb, a, col, la):
    """rgb,a (ストレート) の上に 色 col・不透明度 la を重ねる。col は (3,) か (h,w,3)"""
    la = np.clip(la, 0, 1)[..., None]
    out_a = la + a[..., None] * (1 - la)
    out = (col * la + rgb * a[..., None] * (1 - la)) / np.maximum(out_a, 1e-6)
    return out, out_a[..., 0]


def save(name, arr, alpha=None, q=82):
    arr = np.clip(arr * 255 + .5, 0, 255).astype(np.uint8)
    if alpha is not None:
        a = np.clip(alpha * 255 + .5, 0, 255).astype(np.uint8)
        im = Image.fromarray(np.dstack([arr, a]), 'RGBA')
    else:
        im = Image.fromarray(arr, 'RGB')
    p = os.path.join(OUT, name)
    im.save(p, 'WEBP', quality=q, method=6, alpha_quality=80)
    print(f'{name:12s} {im.size[0]}x{im.size[1]}  {os.path.getsize(p) // 1024} KB')


def parchment(n=768, seed=11):
    rng = np.random.default_rng(seed)
    light, mid, dark = hexrgb('#f5ecd6'), hexrgb('#ebdcb9'), hexrgb('#dcc596')
    lowf = spectral(n, n, 2.4, rng, fmax=24)        # 大きなむら
    midf = spectral(n, n, 1.6, rng, 4, 90)           # 雲のようなむら
    blot = smooth(spectral(n, n, 2.3, rng, 2, 24), .5, 1)  # ところどころ濃いしみ
    m = .55 * lowf + .45 * midf
    col = light + (mid - light) * smooth(m, .25, .95)[..., None]
    col = col + (dark - col) * (blot * .3)[..., None]
    fine = spectral(n, n, .35, rng, 60)              # 紙の目
    col = col * (1 + (fine[..., None] - .5) * .045)
    rgb, a = col, np.ones((n, n))
    fib = np.asarray(fibers(n, n, rng, 2200, (130, 100, 60), (255, 250, 236), (10, 32)), float) / 255
    rgb, a = over(rgb, a, fib[..., :3], fib[..., 3])
    # 細かな茶色の点 (フォクシング)
    spots = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(spots)
    for _ in range(70):
        x, y, r = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(.6, 2.6)
        v = int(rng.uniform(40, 130))
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                d.ellipse([x + ox - r, y + oy - r, x + ox + r, y + oy + r], fill=v)
    sp = np.asarray(spots.filter(ImageFilter.GaussianBlur(.9)), float) / 255
    rgb, a = over(rgb, a, hexrgb('#8a5a28'), sp * .7)
    save('parch.webp', rgb, q=80)


def fiber_tile(n=512, seed=5):
    rng = np.random.default_rng(seed)
    m = spectral(n, n, 1.8, rng, 2, 80)
    fine = spectral(n, n, .3, rng, 60)
    v = 1 - .07 * smooth(m, .3, 1) - .035 * fine
    rgb = np.repeat(v[..., None], 3, 2) * hexrgb('#fffdf8')
    fib = np.asarray(fibers(n, n, rng, 1500, (150, 140, 120), (255, 255, 255), (16, 50)), float) / 255
    rgb, _ = over(rgb, np.ones((n, n)), fib[..., :3], fib[..., 3])
    save('fiber.webp', rgb, q=78)


def crease(h, w, rng, p0, p1, strength=1.0, side=1):
    """折り目: p0→p1 (x,y) の線。細い影と、その横の白い光、片側のゆるい陰"""
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    (x0, y0), (x1, y1) = p0, p1
    L = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / L, (y1 - y0) / L
    t = ((xx - x0) * ux + (yy - y0) * uy) / L                # 線にそった位置 0..1
    knots = rng.normal(0, 1, 7)
    wob = np.interp(np.clip(t, 0, 1), np.linspace(0, 1, 7), knots) * L * .012
    dist = (xx - x0) * -uy + (yy - y0) * ux - wob            # 線からの符号つき距離
    gk = rng.random(10)
    g = np.clip(.55 + .6 * np.interp(np.clip(t, 0, 1), np.linspace(0, 1, 10), gk), 0, 1)
    g = g * smooth(t, -.02, .06) * smooth(1 - t, -.02, .06)  # 線の両端は消えていく
    dark = np.exp(-(dist / .9) ** 2) * .42 * g * strength
    light = np.exp(-((dist - 1.8 * side) / 1.3) ** 2) * .55 * g * strength
    shade = np.where(dist * -side > 0, np.exp(-np.abs(dist) / 30) * .1 * strength, 0) * g
    return dark, light, shade


def edges(name, w=1000, h=1200, seed=1, corners=(('bl', 150),), mirror=False):
    """ページの枠に固定する層: 縁の焼けと、角の折れ・しわ (しみは入れない。しみは stains.webp)"""
    rng = np.random.default_rng(seed)
    rgb = np.zeros((h, w, 3))
    a = np.zeros((h, w))
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    n1 = spectral(h, w, 1.7, rng, 3, 40)
    d = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]) + (n1 - .5) * 44
    d = np.maximum(d, 0)
    burn = .55 * np.exp(-d / 70) + .35 * np.exp(-d / 10)
    rgb, a = over(rgb, a, hexrgb('#7a5226'), burn * .62)
    # 角の折れ: 角を斜めに折って戻した跡。大きい折れの内側に小さい折れをもう 1 本
    for c, size in corners:
        for k, sz in enumerate((size, size * rng.uniform(.45, .6))):
            sz = sz * rng.uniform(.9, 1.1)
            ex, ey = sz * rng.uniform(.85, 1.15), sz * rng.uniform(.85, 1.15)
            cx = 0 if c[1] == 'l' else w
            cy = 0 if c[0] == 't' else h
            sx = 1 if c[1] == 'l' else -1
            sy = 1 if c[0] == 't' else -1
            p0 = (cx + sx * ex * 1.08, cy - sy * ey * .08)        # 少し外にはみ出させて端まで届かせる
            p1 = (cx - sx * ex * .08, cy + sy * ey * 1.08)
            dk, lt, sh = crease(h, w, rng, p0, p1, .95 if k == 0 else .7, rng.choice([-1, 1]))
            rgb, a = over(rgb, a, hexrgb('#4a3418'), sh)
            rgb, a = over(rgb, a, hexrgb('#4a3418'), dk)
            rgb, a = over(rgb, a, hexrgb('#fffaf0'), lt)
            # 折った三角の部分は少しすれて明るい
            inside = smooth(-((xx - cx) * sx / ex + (yy - cy) * sy / ey - 1), -.02, .05)
            rgb, a = over(rgb, a, hexrgb('#fff8e6'), inside * (.1 if k == 0 else .06))
    # 角のまわりの細かなしわ
    wr = Image.new('LA', (w, h), (0, 0))
    dw = ImageDraw.Draw(wr)
    for _ in range(14):
        cx, cy = (rng.choice([.04, .96]) * w + rng.normal(0, 25), rng.choice([.03, .97]) * h + rng.normal(0, 25))
        ang, ln = rng.uniform(0, math.pi), rng.uniform(20, 70)
        x2, y2 = cx + math.cos(ang) * ln, cy + math.sin(ang) * ln
        dw.line([(cx, cy), (x2, y2)], fill=(0, int(rng.uniform(40, 90))), width=1)
        dw.line([(cx + 1.5, cy + 1.5), (x2 + 1.5, y2 + 1.5)], fill=(255, int(rng.uniform(50, 110))), width=1)
    wrr = np.asarray(wr.filter(ImageFilter.GaussianBlur(.6)), float) / 255
    wcol = np.where(wrr[..., :1] > .5, hexrgb('#fffaf0'), hexrgb('#4a3418'))
    rgb, a = over(rgb, a, wcol, wrr[..., 1])
    if mirror:
        rgb, a = rgb[:, ::-1], a[:, ::-1]
    save(name, rgb, a, q=72)


def stains(name='stains.webp', w=1000, h=1600, seed=4, count=5):
    """紙に付いたしみと点。縦に継ぎ目なく並べられる (リストと一緒にスクロールさせる)"""
    rng = np.random.default_rng(seed)
    rgb = np.zeros((h, w, 3))
    a = np.zeros((h, w))
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    blot = smooth(spectral(h, w, 2.2, rng, 1, 20), .55, 1)  # FFT のノイズなので上下がつながる
    rgb, a = over(rgb, a, hexrgb('#b08540'), blot * .13)
    # 左右の縁の焼け (紙と一緒にスクロールするので、ここに入れる。ノイズは上下がつながる)
    n1 = spectral(h, w, 1.7, rng, 3, 40)
    d = np.maximum(np.minimum(xx, w - 1 - xx) + (n1 - .5) * 44, 0)
    rgb, a = over(rgb, a, hexrgb('#7a5226'), (.55 * np.exp(-d / 70) + .35 * np.exp(-d / 10)) * .62)
    for _ in range(count):
        cx, cy = rng.uniform(.12, .88) * w, rng.uniform(0, 1) * h
        R = rng.uniform(40, 120)
        dy = (yy - cy + h / 2) % h - h / 2                     # 上下で回り込む
        ang = np.arctan2(dy, xx - cx)
        wob = sum(rng.normal(0, .045 / k) * np.cos(k * ang + rng.uniform(0, 6.3)) for k in range(1, 6))
        vary = .35 + .65 * (.5 + .5 * np.cos(ang - rng.uniform(0, 6.3)))
        r = np.hypot(xx - cx, dy) / (R * (1 + wob))
        fill = smooth(1 - r, 0, .4) * rng.uniform(.04, .08)
        rim = np.exp(-((r - 1) / .03) ** 2) * rng.uniform(.12, .2) * vary
        rim += np.exp(-((r - .93) / .08) ** 2) * .04 * vary
        rgb, a = over(rgb, a, hexrgb('#9a6a2c'), fill + rim)
    spots = Image.new('L', (w, h), 0)
    dr = ImageDraw.Draw(spots)
    for _ in range(110):
        x, y, rr = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(.8, 3.2)
        v = int(rng.uniform(50, 160))
        for oy in (-h, 0, h):
            dr.ellipse([x - rr, y + oy - rr, x + rr, y + oy + rr], fill=v)
    sp = np.asarray(spots.filter(ImageFilter.GaussianBlur(1.1)), float) / 255
    rgb, a = over(rgb, a, hexrgb('#8a5a28'), sp * .55)
    save(name, rgb, a, q=72)


def corner(name, c, seed, n=320, size=200):
    """曲のリスト (スクロールする紙) の角に置く折れの跡"""
    rng = np.random.default_rng(seed)
    rgb = np.zeros((n, n, 3))
    a = np.zeros((n, n))
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    cx = 0 if c[1] == 'l' else n
    cy = 0 if c[0] == 't' else n
    sx = 1 if c[1] == 'l' else -1
    sy = 1 if c[0] == 't' else -1
    for k, sz in enumerate((size, size * .55)):
        p0 = (cx + sx * sz * 1.08, cy - sy * sz * .08)
        p1 = (cx - sx * sz * .08, cy + sy * sz * 1.08)
        dk, lt, sh = crease(n, n, rng, p0, p1, .95 if k == 0 else .7, 1)
        rgb, a = over(rgb, a, hexrgb('#4a3418'), sh)
        rgb, a = over(rgb, a, hexrgb('#4a3418'), dk)
        rgb, a = over(rgb, a, hexrgb('#fffaf0'), lt)
        inside = smooth(-((xx - cx) * sx / sz + (yy - cy) * sy / sz - 1), -.02, .05)
        rgb, a = over(rgb, a, hexrgb('#fff8e6'), inside * (.1 if k == 0 else .06))
    save(name, rgb, a, q=75)


def deckle_masks(seed=7):
    """リストの上端・下端の、ちぎれた紙の縁の形 (CSS の mask に使う。黒い部分が紙の外)"""
    rng = np.random.default_rng(seed)
    # ゆるいうねり + 細かなほつれ + ときどき小さな欠け
    xs = np.arange(0, 601, 2.0)
    wave = np.interp(xs, np.linspace(0, 600, 40), rng.normal(0, 1, 40))
    wave = np.convolve(wave, np.ones(9) / 9, 'same')
    ys = 4.6 + 1.3 * wave + rng.normal(0, .35, len(xs))
    for _ in range(9):
        c, wdt = rng.uniform(20, 580), rng.uniform(4, 12)
        ys += rng.uniform(1.2, 2.8) * np.exp(-((xs - c) / wdt) ** 2)
    ys = np.clip(ys, 1.5, 10)
    pts = list(zip(xs.tolist(), ys.tolist()))
    line = 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts)
    for suf, flip in (('t', False), ('b', True)):
        tr = ' transform="matrix(1 0 0 -1 0 16)"' if flip else ''
        d = f'M0 0H600V{pts[-1][1]:.1f}' + ''.join(f'L{x:.1f} {y:.1f}' for x, y in reversed(pts)) + 'Z'
        head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 16" preserveAspectRatio="none">'
        # 形: 紙の外 + 縁の線の太さぶん (縁のほつれを紙の側にも描けるように)
        mask = (head + f'<g{tr}><path d="{d}"/><path d="{line}" fill="none" stroke="#000" stroke-width="2.6" '
                'stroke-linejoin="round" vector-effect="non-scaling-stroke"/></g></svg>\n')
        # 縁: ちぎれて白く毛羽立った紙の断面
        rim = (head + f'<g{tr} fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"><path d="{line}" stroke="#fbf4e2" '
               'stroke-width="1.8" vector-effect="non-scaling-stroke"/><path d="{line}" stroke="#b39466" stroke-opacity=".5" '
               'stroke-width=".6" transform="translate(0 -1.1)" vector-effect="non-scaling-stroke"/></g></svg>\n')
        open(os.path.join(OUT, f'deckle-{suf}.svg'), 'w').write(mask)
        open(os.path.join(OUT, f'deckle-rim-{suf}.svg'), 'w').write(rim)
        print(f'deckle-{suf}.svg, deckle-rim-{suf}.svg')


def cover(n=512, seed=3, cell=8):
    """表紙の革: 細かい粒 (ボロノイ) を高さとして左上から照らす"""
    rng = np.random.default_rng(seed)
    g = n // cell
    jit = rng.random((g, g, 2))                       # 格子ごとに 1 点
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    cy, cx = (yy // cell).astype(int), (xx // cell).astype(int)
    best = np.full((n, n), 1e9)
    second = np.full((n, n), 1e9)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            u, v = cy + dy, cx + dx                   # 端は反対側の点を使うのでタイルになる
            py = (u + jit[u % g, v % g, 0]) * cell
            px = (v + jit[u % g, v % g, 1]) * cell
            dd = np.hypot(yy - py, xx - px)
            second = np.where(dd < best, best, np.minimum(second, dd))
            best = np.minimum(best, dd)
    height = smooth(second - best, 0, cell * .55)    # 粒の境目が溝になる
    gy, gx = np.gradient(height)
    light = np.clip(.5 - (gx + gy) * 2.2, 0, 1)
    low = spectral(n, n, 2.2, rng, 1, 16)
    base = hexrgb('#5a2a20') * (.82 + .3 * low[..., None])
    rgb = base * (.72 + .5 * light[..., None]) * (.86 + .14 * height[..., None])
    rgb = rgb * (1 + (spectral(n, n, .3, rng, 80)[..., None] - .5) * .08)
    save('cover.webp', rgb, q=80)


def marker(w=720, h=140, seed=8):
    """蛍光ペン: 横に流れる筋、ぎざぎざの両端、縁にたまるインク"""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    t = np.linspace(0, 1, w)
    top = 10 + 5 * np.interp(t, np.linspace(0, 1, 7), rng.normal(0, 1, 7))
    bot = h - 10 + 5 * np.interp(t, np.linspace(0, 1, 7), rng.normal(0, 1, 7))
    inside = smooth(yy - top[None, :], -2, 3) * smooth(bot[None, :] - yy, -2, 3)
    left = 14 + 12 * np.interp(yy[:, 0] / h, np.linspace(0, 1, 6), rng.random(6))
    right = w - 10 - 16 * np.interp(yy[:, 0] / h, np.linspace(0, 1, 6), rng.random(6))
    ends = smooth(xx - left[:, None], -3, 10) * smooth(right[:, None] - xx, -3, 14)
    streak = np.repeat(np.asarray(Image.fromarray((spectral(h, 64, 1.0, rng) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), float) / 255, 1, 1)
    edge = np.exp(-((yy - top[None, :]) / 4) ** 2) + np.exp(-((yy - bot[None, :]) / 4) ** 2)
    alpha = inside * ends * (.36 + .16 * streak + .22 * edge)
    col = hexrgb('#f2cf3c') * (1 - .08 * edge[..., None])
    save('marker.webp', np.broadcast_to(col, (h, w, 3)), alpha, q=80)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    parchment()
    fiber_tile()
    edges('edge-l.webp', seed=1, corners=(('bl', 160), ('tl', 90)))
    corner('crease-br.webp', 'br', seed=6)
    deckle_masks()
    stains()
    cover()
    marker()
