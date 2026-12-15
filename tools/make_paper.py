#!/usr/bin/env python3
"""楽譜スキンの紙のテクスチャを作る (img/*.webp)。

  parch.webp   羊皮紙。継ぎ目なく並べられるタイル。ページ・ヘッダー・パネルの地
  fiber.webp   ほぼ白の紙の繊維。乗算で重ね、付箋やボタンの色の上に紙の質感を足す
  aged-l.webp  左ページに重ねる経年: 縁の焼け、しみ、折り目 (透過。ページ全体に引き伸ばす)
  aged-r.webp  右ページ用。しみと折り目の位置を変えてある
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


def crease(h, w, rng, along, pos, wob, strength, dark_side=1):
    """折り目: 細い影と、その横の白い光、片側のゆるい陰。along='x' なら横向きの線"""
    L = w if along == 'x' else h
    t = np.arange(L, dtype=float)
    path = pos + wob * (np.interp(t, np.linspace(0, L, 9), rng.normal(0, 1, 9)))
    path += np.convolve(rng.normal(0, .5, L), np.ones(9) / 9, 'same')
    gap = np.clip(.55 + .6 * np.interp(t, np.linspace(0, L, 14), rng.random(14)), 0, 1)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    if along == 'x':
        dist = yy - path[None, :]
        g = gap[None, :]
    else:
        dist = xx - path[:, None]
        g = gap[:, None]
    dark = np.exp(-(dist / .9) ** 2) * .42 * g * strength
    light = np.exp(-((dist - 1.8 * dark_side) / 1.3) ** 2) * .55 * g * strength
    shade = np.where(dist * -dark_side > 0, np.exp(-np.abs(dist) / 46) * .09 * strength, 0)
    return dark, light, shade


def aged(name, w=1000, h=1200, seed=1, folds=(('x', .37), ('y', .58)), stains=3, mirror=False):
    rng = np.random.default_rng(seed)
    rgb = np.zeros((h, w, 3))
    a = np.zeros((h, w))
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    # 縁の焼け: 端からの距離をノイズで揺らす
    n1 = spectral(h, w, 1.7, rng, 3, 40)
    d = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]) + (n1 - .5) * 44
    d = np.maximum(d, 0)
    burn = .55 * np.exp(-d / 70) + .35 * np.exp(-d / 10)
    rgb, a = over(rgb, a, hexrgb('#7a5226'), burn * .62)
    # 大きな変色
    blot = smooth(spectral(h, w, 2.2, rng, 1, 20), .55, 1)
    rgb, a = over(rgb, a, hexrgb('#b08540'), blot * .13)
    # しみ (輪じみ)
    for _ in range(stains):
        cx, cy = rng.uniform(.12, .88) * w, rng.uniform(.1, .9) * h
        R = rng.uniform(40, 120)
        ang = np.arctan2(yy - cy, xx - cx)
        wob = sum(rng.normal(0, .045 / k) * np.cos(k * ang + rng.uniform(0, 6.3)) for k in range(1, 6))
        vary = .35 + .65 * (.5 + .5 * np.cos(ang - rng.uniform(0, 6.3)))  # 輪の濃さを場所で変える
        r = np.hypot(xx - cx, yy - cy) / (R * (1 + wob))
        fill = smooth(1 - r, 0, .4) * rng.uniform(.04, .08)
        rim = np.exp(-((r - 1) / .03) ** 2) * rng.uniform(.12, .2) * vary
        rim += np.exp(-((r - .93) / .08) ** 2) * .04 * vary
        rgb, a = over(rgb, a, hexrgb('#9a6a2c'), fill + rim)
    # 小さな点
    spots = Image.new('L', (w, h), 0)
    dr = ImageDraw.Draw(spots)
    for _ in range(90):
        x, y, rr = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(.8, 3.2)
        dr.ellipse([x - rr, y - rr, x + rr, y + rr], fill=int(rng.uniform(50, 160)))
    sp = np.asarray(spots.filter(ImageFilter.GaussianBlur(1.1)), float) / 255
    rgb, a = over(rgb, a, hexrgb('#8a5a28'), sp * .55)
    # 折り目 (ページを畳んだ跡) と細かなしわ
    for along, p in folds:
        dk, lt, sh = crease(h, w, rng, along, p * (h if along == 'x' else w), 6, 1, rng.choice([-1, 1]))
        rgb, a = over(rgb, a, hexrgb('#4a3418'), sh)
        rgb, a = over(rgb, a, hexrgb('#4a3418'), dk)
        rgb, a = over(rgb, a, hexrgb('#fffaf0'), lt)
    wr = Image.new('LA', (w, h), (0, 0))
    dw = ImageDraw.Draw(wr)
    for _ in range(16):
        cx, cy = (rng.choice([.06, .94]) * w + rng.normal(0, 40), rng.choice([.05, .95]) * h + rng.normal(0, 40))
        ang, ln = rng.uniform(0, math.pi), rng.uniform(30, 120)
        x2, y2 = cx + math.cos(ang) * ln, cy + math.sin(ang) * ln
        dw.line([(cx, cy), (x2, y2)], fill=(0, int(rng.uniform(40, 90))), width=1)
        dw.line([(cx + 1.5, cy + 1.5), (x2 + 1.5, y2 + 1.5)], fill=(255, int(rng.uniform(50, 110))), width=1)
    wrr = np.asarray(wr.filter(ImageFilter.GaussianBlur(.6)), float) / 255
    wcol = np.where(wrr[..., :1] > .5, hexrgb('#fffaf0'), hexrgb('#4a3418'))
    rgb, a = over(rgb, a, wcol, wrr[..., 1])
    if mirror:
        rgb, a = rgb[:, ::-1], a[:, ::-1]
    save(name, rgb, a, q=72)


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
    aged('aged-l.webp', seed=1, folds=(('x', .36),), stains=2)
    aged('aged-r.webp', seed=2, folds=(('x', .62), ('y', .5)), stains=3, mirror=True)
    cover()
    marker()
