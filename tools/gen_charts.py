#!/usr/bin/env python3
"""LightKeys 収録曲の BMS 譜面を生成する。

曲ごとに 1 つの編曲 (右手メロディ / 右手ハモり / 左手バス / 左手伴奏) を作り、
難易度ごとに「どの音を自分で叩くか」だけを変える (叩かない音は BGM として自動で鳴る)。

  NORMAL  (5KEY) : メロディ (速すぎる音は間引いて BGM へ)
  HYPER   (7KEY) : メロディ全部 + 左手のバス
  ANOTHER (7KEY) : 全部の音

レーン配置はビームサーチで決める。音の高さに沿った位置、旋律の上下とレーンの左右の一致、
速い同一レーン連打 (縦連) の回避、ロングノーツ中のレーン占有を評価する。

出力: bms/<id>_5.bms, _7.bme, _7a.bme, _7i.bme (INSANE: 7KEY+スクラッチ, 一部の曲のみ), bms/index.json, tools/samples.txt
キー音: f<midi>.wav (メロディ) h<midi>.wav (ハモり) m<midi>.wav (バス) a<midi>.wav (伴奏)
"""
import json, re
from fractions import Fraction as F
from math import gcd
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'bms'
NM = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi(n):
    m = re.fullmatch(r'([A-G])(#|b)?(\d)', n)
    return 12 * (int(m[3]) + 1) + NM[m[1]] + (1 if m[2] == '#' else -1 if m[2] == 'b' else 0)


def frac(s):
    return F(('0' + s) if s.startswith('.') else s)


def skel(s, scale=1):
    """'C5:1 r:.5 D5:.5' -> [(拍, midi|None, 長さ)], 合計長"""
    t, out = F(0), []
    for tok in s.split():
        n, d = tok.split(':')
        d = frac(d) * scale
        out.append((t, None if n == 'r' else midi(n), d))
        t += d
    return out, t


# ---------------------------------------------------------------- 和音と音階
CH = {'C': (48, 4), 'F': (41, 4), 'G': (43, 4), 'D': (50, 4), 'A': (45, 4), 'E': (40, 4),
      'Bm': (47, 3), 'F#m': (42, 3), 'Em': (40, 3), 'Am': (45, 3), 'Dm': (50, 3), 'F#': (42, 4)}
SCALES = {'C': [0, 2, 4, 5, 7, 9, 11], 'G': [7, 9, 11, 0, 2, 4, 6], 'D': [2, 4, 6, 7, 9, 11, 1],
          'Am': [9, 11, 0, 2, 4, 5, 8], 'Bm': [11, 1, 2, 4, 6, 7, 9]}


def step(m, k, key):
    """音階上で k 度動かす (音階外の音は近い音階音から数える)"""
    sc = sorted(SCALES[key])
    octv, pc = divmod(m, 12)
    idx = min(range(7), key=lambda i: (abs(sc[i] - pc), sc[i] > pc))
    i = idx + k
    return (octv + i // 7) * 12 + sc[i % 7] + (m - (octv * 12 + sc[idx]))


# ---------------------------------------------------------------- 右手の書き方
def rh(sk, style, key, t0):
    out = []
    def add(t, m, d, v='mel'):
        out.append(dict(q=t0 + t, m=m, d=d, v=v))
    for t, m, d in sk:
        if m is None:
            continue
        if style in ('plain', 'thirds', 'octave'):
            add(t, m, d)
            if style == 'thirds':
                add(t, step(m, -2, key), d, 'mel2')
            if style == 'octave':
                add(t, m - 12, d, 'mel2')
        elif style == 'neighbor8':
            if d == 1:
                add(t, m, F(1, 2)); add(t + F(1, 2), step(m, 1, key), F(1, 2))
            elif d == 2:
                for i, k in enumerate((0, -2, -4, -2)):
                    add(t + F(i, 2), step(m, k, key), F(1, 2))
            elif d == F(3, 2):
                add(t, m, 1); add(t + 1, step(m, 1, key), F(1, 2))
            else:
                add(t, m, d)
        elif style == 'turn16':
            if d >= 1:
                for i, k in enumerate((0, -1, 1, 0)):
                    add(t + F(i, 4), step(m, k, key), F(1, 4))
                for i in range(int((d - 1) * 2)):
                    add(t + 1 + F(i, 2), step(m, (-2, -4)[i % 2], key), F(1, 2))
            else:
                add(t, m, d)
        else:
            raise ValueError(style)
    return out


# ---------------------------------------------------------------- 左手の書き方
def lh(chords, span, style, t0):
    out, t = [], F(0)
    span = F(span)
    def add(q, m, d, v):
        out.append(dict(q=t0 + q, m=m, d=d, v=v))
    for c in chords.split():
        r, i3 = CH[c]
        if style == 'block':
            add(t, r, span, 'bass')
            for m in (r + 12 + i3, r + 19):
                add(t + span / 2, m, span / 2, 'acc')
        elif style == 'bassq':
            add(t, r, span, 'bass')
        elif style == 'waltz':
            add(t, r, 1, 'bass')
            for k in (1, 2):
                for m in (r + 12 + i3, r + 19):
                    add(t + k, m, 1, 'acc')
        elif style == 'alberti':
            for i in range(int(span * 2)):
                m = (r, r + 7, r + i3 + 12 if r < 45 else r + i3, r + 7)[i % 4]
                add(t + F(i, 2), m, F(1, 2), 'bass' if i % 4 == 0 else 'acc')
        elif style == 'march':
            for i in range(int(span)):
                if i % 2 == 0:
                    add(t + i, r, 1, 'bass')
                else:
                    for m in (r + 12 + i3, r + 19):
                        add(t + i, m, 1, 'acc')
        elif style == 'broken3':
            for i, m in enumerate((r, r + 7, r + 12, r + 12 + i3, r + 12, r + 7)):
                add(t + F(i, 2), m, F(1, 2), 'bass' if i == 0 else 'acc')
        elif style in ('pedal', 'pedal8'):
            k = 1 if style == 'pedal' else F(1, 2)
            for i in range(int(span / k)):
                add(t + i * k, r if i % 2 == 0 else r + 7, k, 'bass' if i % 2 == 0 else 'acc')
        elif style == 'none':
            pass
        elif style == 'arp8':
            for i in range(int(span * 2)):
                add(t + F(i, 2), (r, r + 7, r + 12, r + 7)[i % 4], F(1, 2), 'bass' if i == 0 else 'acc')
        else:
            raise ValueError(style)
        t += span
    return out, t


class Song:
    def __init__(self, id, title, artist, sub, bpm, meas, key, pick=F(0), charts='NHA', take=None):
        self.__dict__.update(id=id, title=title, artist=artist, sub=sub, bpm=bpm, meas=F(meas), key=key, pick=F(pick),
                             charts=charts, take=take or {})
        self.ev, self.t, self.tempo = [], F(0), [(F(0), bpm)]

    def section(self, melody, chords, span, rstyle='plain', lstyle='block', oct=0, tr=0):
        sk, n = skel(melody)
        sk = [(t, None if m is None else m + 12 * oct + tr, d) for t, m, d in sk]
        self.ev += rh(sk, rstyle, self.key, self.t)
        l, n2 = lh(chords, span, lstyle, self.t)
        assert n2 == n, (self.id, melody[:20], n, n2)
        self.ev += l
        self.t += n

    def raw(self, rhs, lhs, scale=F(1, 2)):
        """右手と左手をそのまま書く (エリーゼ用、長さは8分音符=1)"""
        a, n = skel(rhs, scale)
        self.ev += [dict(q=self.t + t, m=m, d=d, v='mel') for t, m, d in a if m is not None]
        b, n2 = skel(lhs, scale)
        assert n2 == n, (rhs[:20], n, n2)
        first = True
        for t, m, d in b:
            if m is None:
                first = True
                continue
            self.ev.append(dict(q=self.t + t, m=m, d=d, v='bass' if first else 'acc'))
            first = False
        self.t += n

    def chord_end(self, mel, low, bass, beats=4):
        self.ev.append(dict(q=self.t, m=midi(mel), d=F(beats), v='mel'))
        for n in low:
            self.ev.append(dict(q=self.t, m=midi(n), d=F(beats), v='mel2'))
        self.ev.append(dict(q=self.t, m=midi(bass), d=F(beats), v='bass'))
        self.ev.append(dict(q=self.t, m=midi(bass) + 12, d=F(beats), v='acc'))
        self.t += beats

    def bpm_at(self, bpm, back=0):
        self.tempo.append((self.t - back, bpm))


# ---------------------------------------------------------------- 曲
def twinkle():
    s = Song('twinkle', 'きらきら星', 'W.A.モーツァルト', '「きらきら星変奏曲」主題による（編曲）', 112, 4, 'C')
    a = 'C5:1 C5:1 G5:1 G5:1 A5:1 A5:1 G5:2 F5:1 F5:1 E5:1 E5:1 D5:1 D5:1 C5:2'
    b = 'G5:1 G5:1 F5:1 F5:1 E5:1 E5:1 D5:2'
    mel, ch = f'{a} {b} {b} {a}', 'C C F C F C G C  C G C G C G C G  C C F C F C G C'
    s.section('r:8', 'C C G G', 2, lstyle='alberti')
    s.section(mel, ch, 2, 'plain', 'block')
    s.section(mel, ch, 2, 'neighbor8', 'block')
    s.section(mel, ch, 2, 'plain', 'alberti', oct=1)
    s.section(mel, ch, 2, 'turn16', 'march')
    s.section(mel, ch, 2, 'thirds', 'alberti')
    s.bpm_at(100, back=4); s.bpm_at(84, back=2)
    s.chord_end('C5', ['E4', 'G4'], 'C2')
    return s


def joy():
    s = Song('joy', '歓喜の歌', 'L.v.ベートーヴェン', '交響曲第9番より（編曲）', 116, 4, 'C')
    A = 'E5:1 E5:1 F5:1 G5:1 G5:1 F5:1 E5:1 D5:1 C5:1 C5:1 D5:1 E5:1'
    l1, l2 = A + ' E5:1.5 D5:.5 D5:2', A + ' D5:1.5 C5:.5 C5:2'
    l3 = 'D5:1 D5:1 E5:1 C5:1 D5:1 E5:.5 F5:.5 E5:1 C5:1 D5:1 E5:.5 F5:.5 E5:1 D5:1 C5:1 D5:1 G4:2'
    mel = f'{l1} {l2} {l3} {l2}'
    ch = 'C C G G C C G G  C C G G C C G C  G C G C G C C G  C C G G C C G C'
    s.section('r:8', 'C C G G', 2, lstyle='march')
    s.section(mel, ch, 2, 'plain', 'block')
    s.section(mel, ch, 2, 'plain', 'alberti')
    s.section(mel, ch, 2, 'thirds', 'march')
    s.bpm_at(132)
    s.section(mel, ch, 2, 'neighbor8', 'alberti')
    s.section(f'{l3} {l2}', 'G C G C G C C G  C C G G C C G C', 2, 'octave', 'march')
    s.bpm_at(116, back=2)
    s.chord_end('C6', ['E5', 'G5', 'C5'], 'C2')
    return s


def canon():
    s = Song('canon', 'カノン', 'J.パッヘルベル', '（編曲）', 80, 4, 'D')
    g = 'D A Bm F#m G D G A'
    v1 = 'F#5:1 E5:1 D5:1 C#5:1 B4:1 A4:1 B4:1 C#5:1'
    v2 = 'D5:1 C#5:1 B4:1 A4:1 G4:1 F#4:1 G4:1 E4:1'
    v3 = 'D5:.5 F#5:.5 A5:.5 G5:.5 F#5:.5 D5:.5 F#5:.5 E5:.5 D5:.5 B4:.5 D5:.5 A5:.5 G5:.5 B5:.5 A5:.5 G5:.5'
    s.section('r:8', g, 1, lstyle='bassq')
    s.section('r:8', g, 1, lstyle='block')
    s.section(v1, g, 1, 'plain', 'block')
    s.section(v2, g, 1, 'plain', 'block')
    s.section(v3, g, 1, 'plain', 'block')
    s.section(v2, g, 1, 'neighbor8', 'arp8')
    s.section(v1, g, 1, 'neighbor8', 'arp8')
    s.section(v3, g, 1, 'plain', 'arp8', oct=1)
    s.section(v2, g, 1, 'turn16', 'block')
    s.section(v1, g, 1, 'turn16', 'arp8')
    s.section(v3, g, 1, 'thirds', 'arp8')
    s.section(v1, g, 1, 'octave', 'block')
    s.section(v2, g, 1, 'thirds', 'bassq')
    s.bpm_at(70, back=4); s.bpm_at(60, back=2)
    s.chord_end('D5', ['F#4', 'A4'], 'D2')
    return s


def menuet():
    s = Song('menuet', 'メヌエット ト長調', 'C.ペツォールト', '伝 J.S.バッハ（編曲）', 126, 3, 'G')
    mn = ('D5:1 G4:.5 A4:.5 B4:.5 C5:.5 D5:1 G4:1 G4:1 E5:1 C5:.5 D5:.5 E5:.5 F#5:.5 G5:1 G4:1 G4:1 '
          'C5:1 D5:.5 C5:.5 B4:.5 A4:.5 B4:1 C5:.5 B4:.5 A4:.5 G4:.5')
    A = f'{mn} F#4:1 G4:.5 A4:.5 B4:.5 G4:.5 A4:3 {mn} A4:1 B4:.5 A4:.5 G4:.5 F#4:.5 G4:3'
    cA = 'G G C G C G D D G G C G C G D G'
    B = ('B5:1 G5:.5 A5:.5 B5:.5 G5:.5 A5:1 D5:.5 E5:.5 F#5:.5 D5:.5 G5:1 E5:.5 F#5:.5 G5:.5 D5:.5 '
         'C#5:1 B4:.5 C#5:.5 A4:1 A4:.5 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:.5 G5:1 F#5:1 E5:1 F#5:1 A4:1 C#5:1 D5:3 '
         'D5:1 G4:.5 F#4:.5 G4:1 E5:1 G4:.5 F#4:.5 G4:1 D5:1 C5:1 B4:1 A4:.5 G4:.5 F#4:.5 G4:.5 A4:1 '
         'D4:.5 E4:.5 F#4:.5 G4:.5 A4:.5 B4:.5 C5:1 B4:1 A4:1 B4:.5 D5:.5 G4:1 F#4:1 G4:3')
    cB = 'G D Em A D A A D G C G D G Am D G'
    s.section(A, cA, 3, 'plain', 'waltz')
    s.section(A, cA, 3, 'plain', 'broken3')
    s.section(B, cB, 3, 'plain', 'waltz')
    s.section(B, cB, 3, 'thirds', 'broken3')
    s.section(A, cA, 3, 'thirds', 'broken3')
    s.bpm_at(110, back=6); s.bpm_at(92, back=3)
    return s


def elise():
    s = Song('elise', 'エリーゼのために', 'L.v.ベートーヴェン', '', 66, F(3, 2), 'Am', pick=F(1, 2))
    a = ('E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1 r:.5 C4:.5 E4:.5 A4:.5 B4:1 r:.5 E4:.5 G#4:.5 B4:.5 '
         'C5:1 r:.5 E4:.5 E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1 r:.5 C4:.5 E4:.5 A4:.5 '
         'B4:1 r:.5 E4:.5 C5:.5 B4:.5')
    la, le, rr = 'A2:.5 E3:.5 A3:.5 r:1.5', 'E2:.5 E3:.5 G#3:.5 r:1.5', 'r:3'
    al = f'{rr} {la} {le} {la} {rr} {la} {le}'
    b = ('E5:1.5 G4:.5 F5:.5 E5:.5 D5:1.5 F4:.5 E5:.5 D5:.5 C5:1.5 E4:.5 D5:.5 C5:.5 '
         'B4:1 r:.5 E4:.5 E5:.5 r:.5 r:.5 E5:.5 E6:.5 r:.5 r:.5 D#5:.5 E5:.5 r:.5 r:.5 D#5:.5 E5:.5 D#5:.5')
    bl = 'C3:.5 G3:.5 C4:.5 r:1.5 G2:.5 G3:.5 B3:.5 r:1.5 A2:.5 E3:.5 A3:.5 r:1.5 E2:.5 E3:.5 r:2 r:3 r:3'
    end1, end2 = 'A4:1 r:1 E5:.5 D#5:.5', 'A4:1 r:.5 B4:.5 C5:.5 D5:.5'
    s.raw('E5:.5 D#5:.5', 'r:1')
    s.raw(a, al); s.raw(end1, la)
    s.raw(a, al); s.raw(end2, la)
    s.raw(b, bl); s.raw(a, al); s.raw(end2, la)
    s.raw(b, bl); s.raw(a, al)
    s.bpm_at(58, back=F(3, 2)); s.bpm_at(48, back=F(1, 2))
    s.raw('A4:3', la)
    return s


def prelude():
    s = Song('prelude', '平均律クラヴィーア曲集 第1巻 前奏曲 ハ長調', 'J.S.バッハ', 'BWV 846', 72, 4, 'C',
             take={'N': {'mel': 0.38}})
    bars = ['C4 E4 G4 C5 E5', 'C4 D4 A4 D5 F5', 'B3 D4 G4 D5 F5', 'C4 E4 G4 C5 E5', 'C4 E4 A4 E5 A5',
            'C4 D4 F#4 A4 D5', 'B3 D4 G4 D5 G5', 'B3 C4 E4 G4 C5', 'A3 C4 E4 G4 C5', 'D3 A3 D4 F#4 C5',
            'G3 B3 D4 G4 B4', 'G3 A#3 E4 G4 C#5', 'F3 A3 D4 A4 D5', 'F3 G#3 D4 F4 B4', 'E3 G3 C4 G4 C5',
            'E3 F3 A3 C4 F4', 'D3 F3 A3 C4 F4', 'G2 D3 G3 B3 F4', 'C3 E3 G3 C4 E4', 'C3 G3 A#3 C4 E4',
            'F2 F3 A3 C4 E4', 'F#2 C3 A3 C4 D#4', 'G#2 F3 B3 C4 D4', 'G2 F3 G3 B3 D4', 'G2 E3 G3 C4 E4',
            'G2 D3 G3 C4 F4', 'G2 D3 G3 B3 F4', 'G2 D#3 A3 C4 F#4', 'G2 E3 G3 C4 G4', 'G2 D3 G3 C4 F4',
            'G2 D3 G3 B3 F4', 'C2 C3 G3 A#3 E4', 'C2 C3 F3 A3 F4', 'C2 B2 G3 D4 F4']
    for i, b in enumerate(bars):
        if i == len(bars) - 2:
            s.bpm_at(62)
        n = [midi(x) for x in b.split()]
        for h in (0, 2):
            q = s.t + h
            s.ev.append(dict(q=q, m=n[0], d=F(2), v='bass'))
            s.ev.append(dict(q=q + F(1, 4), m=n[1], d=F(7, 4), v='acc'))
            for k, m in enumerate([n[2], n[3], n[4], n[2], n[3], n[4]]):
                s.ev.append(dict(q=q + F(k + 2, 4), m=m, d=F(1, 4), v='mel'))
        s.t += 4
    s.bpm_at(54)
    s.chord_end('C5', ['E4', 'G4'], 'C2')
    return s


def mountain():
    s = Song('mountain', '山の魔王の宮殿にて', 'E.グリーグ', '「ペール・ギュント」より（編曲）', 100, 4, 'Bm', charts='NHAI',
             take={'A': {'mel': 0.1, 'mel2': 0.1, 'bass': 0.1}})
    t1 = ('B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 '
          'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2')
    t2 = ('F#4:.5 G#4:.5 A#4:.5 B4:.5 C#5:.5 A#4:.5 C#5:1 C5:.5 G#4:.5 C5:1 B4:.5 G4:.5 B4:1 '
          'F#4:.5 G#4:.5 A#4:.5 B4:.5 C#5:.5 A#4:.5 C#5:.5 F#5:.5 E5:.5 C#5:.5 A#4:.5 C#5:.5 E5:2')
    th, ch = f'{t1} {t2}', 'Bm F# Bm F# F# F# F# F#'
    plan = [(100, 0, 'plain', 'pedal'), (116, 0, 'thirds', 'pedal'), (132, 1, 'plain', 'pedal8'),
            (150, 1, 'octave', 'pedal8'), (170, 1, 'thirds', 'pedal8'), (192, 1, 'octave', 'pedal8')]
    for bpm, o, r, l in plan:
        if bpm != 100:
            s.bpm_at(bpm)
        s.section(th, ch, 4, r, l, oct=o)
    s.chord_end('B4', ['F#4', 'D4'], 'B1', beats=4)
    return s


def bumblebee():
    s = Song('bumblebee', '熊蜂の飛行', 'N.リムスキー＝コルサコフ', '「サルタン皇帝の物語」より（編曲）', 150, 4, 'Am',
             charts='NHAI', take={'H': {'mel': 0.19, 'bass': 0.21}, 'A': {'mel': 0.05, 'bass': 0.1},
                                  'I': {'mel': 0.05, 'mel2': 0.19, 'bass': 0.1, 'acc': 0.05}})
    q = lambda notes: ' '.join(n + ':.25' for n in notes.split())
    i1 = q('E6 D#6 D6 C#6 D6 C#6 C6 B5 C6 B5 A#5 A5 G#5 G5 F#5 F5')
    i2 = q('E5 D#5 D5 C#5 D5 C#5 C5 B4 C5 B4 A#4 A4 G#4 G4 F#4 F4')
    M, N = q('A4 G#4 G4 F#4 F4 A#4 A4 G#4'), q('A4 G#4 G4 F#4 F4 F#4 G4 G#4')
    U = q('A4 A#4 B4 C5 C#5 C5 B4 A#4')
    A = f'{M} {N} {M} {N} {U} {U} {M} {N}'
    s.section(f'{i1} {i2}', 'Am Am', 4, 'octave', 'none')
    s.section(A, 'Am Am Am Am', 4, 'plain', 'pedal')
    s.section(A, 'Am Am Am Am', 4, 'octave', 'pedal')
    s.section(A, 'Dm Dm Dm Dm', 4, 'plain', 'pedal', tr=5)
    s.section(A, 'Am Am Am Am', 4, 'plain', 'pedal8')
    s.section(f'{i1} {i2}', 'Am Am', 4, 'octave', 'none')
    s.section(A, 'Am Am Am Am', 4, 'octave', 'pedal8', oct=1)
    s.section(A, 'Dm Dm Dm Dm', 4, 'octave', 'pedal8', tr=5)
    s.section(A, 'Dm Dm Dm Dm', 4, 'plain', 'pedal8', tr=5)
    s.section(A, 'Am Am Am Am', 4, 'octave', 'pedal8')
    s.chord_end('A5', ['E5', 'C5', 'A4'], 'A2', beats=2)
    return s


SONGS = [twinkle(), joy(), canon(), menuet(), elise(), prelude(), mountain(), bumblebee()]
# 高速クラシック (Mutopia Project の MIDI から。音は楽譜どおり)
import midi_songs
MIDI_TAKE = {'N': {'mel': 0.2}, 'H': {'mel': 0.12, 'bass': (0.25, 1)},
             'A': {'mel': 0.06, 'mel2': 0.15, 'bass': 0.12}}
for _s in midi_songs.SONGS:
    _s.take = {**MIDI_TAKE, **_s.take}
SONGS += midi_songs.SONGS


# ---------------------------------------------------------------- 時間
def tmap(tempo):
    pts = sorted(tempo)
    def b2t(q):
        t, pb, bpm = 0.0, F(0), pts[0][1]
        for b, v in pts[1:]:
            if b > q:
                break
            t += float(b - pb) * 60 / bpm
            pb, bpm = b, v
        return t + float(q - pb) * 60 / bpm
    return b2t


# ---------------------------------------------------------------- 譜面化
LAYER = {'mel': 'f', 'mel2': 'h', 'bass': 'm', 'acc': 'a'}
PRIO = {'mel': 0, 'bass': 1, 'mel2': 2, 'acc': 3}
DIFFS = {
    'N': dict(keys=5, name='NORMAL', diff=2, rank=3, take={'mel': 0.21}, rng={'mel': (1, 5), 'bass': (1, 5)}),
    'H': dict(keys=7, name='HYPER', diff=3, rank=3, take={'mel': 0.1, 'bass': 0.21},
              rng={'mel': (3, 7), 'bass': (1, 2)}),
    'A': dict(keys=7, name='ANOTHER', diff=4, rank=2, take={'mel': 0.1, 'mel2': 0.1, 'bass': 0.1, 'acc': 0.1},
              rng={'mel': (1, 7), 'mel2': (1, 7), 'bass': (1, 7), 'acc': (1, 7)}),
    # 4KEY (スマホ向け): メロディを 4 列に。HYPER は拍の頭のバスも叩く
    'n': dict(keys=4, name='NORMAL', diff=2, rank=3, take={'mel': 0.25}, rng={'mel': (1, 4), 'bass': (1, 4)}),
    'h': dict(keys=4, name='HYPER', diff=3, rank=3, take={'mel': 0.12, 'bass': (0.4, 1)},
              rng={'mel': (1, 4), 'bass': (1, 4)}),
    # 9KEY (PMS, ポップン型): 全部の音を音の高さ順に 9 列へ (鍵盤のように左が低く右が高い)
    'p': dict(keys=9, name='HYPER', diff=3, rank=3, take={'mel': 0.1, 'bass': 0.21},
              rng={'mel': (1, 9), 'bass': (1, 9)}),
    'q': dict(keys=9, name='ANOTHER', diff=4, rank=2, take={'mel': 0.1, 'mel2': 0.1, 'bass': 0.1, 'acc': 0.1},
              rng={'mel': (1, 9), 'mel2': (1, 9), 'bass': (1, 9), 'acc': (1, 9)}),
    'I': dict(keys=7, name='INSANE', diff=5, rank=2, take={'mel': 0.05, 'mel2': 0.05, 'bass': 0.1, 'acc': 0.05},
              rng={'mel': (1, 7), 'mel2': (1, 7), 'bass': (0, 0), 'acc': (1, 7)}),
}


def pick_playable(ev, b2t, take):
    last = {}
    for e in sorted(ev, key=lambda e: (e['q'], -e['m'])):
        e['t'] = b2t(e['q'])
        thr = take.get(e['v'])
        e['play'] = False
        if thr is None:
            continue
        if isinstance(thr, tuple):  # (最小間隔, 拍の格子): 格子上の音だけ叩く
            thr, grid = thr
            if (e['q'] - 4) % grid:
                continue
        lt = last.get(e['v'], -9)
        if lt != e['t'] and e['t'] - lt < thr - 1e-6:
            continue
        e['play'] = True
        last[e['v']] = e['t']


def assign(notes, rng, beam=48):
    """notes: 叩く音。各音に lane (None なら BGM) を付ける"""
    groups = {}
    for n in notes:
        groups.setdefault(n['q'], []).append(n)
    ideal = {}
    for v in rng:
        ps = sorted(n['m'] for n in notes if rng.get(n['v']) == rng[v])
        if ps:
            lo, hi = ps[len(ps) // 20], ps[-1 - len(ps) // 20]
            ideal[v] = (lo, max(hi, lo + 1))
    def ideal_lane(n):
        a, b = rng[n['v']]
        lo, hi = ideal[n['v']]
        return a + min(1, max(0, (n['m'] - lo) / (hi - lo))) * (b - a)
    # 状態: (cost, 各レーン最終時刻, 各レーン最終音, LN 占有終了, 声部ごとの直前 (音,レーン,時刻), 履歴)
    states = [(0.0, (-9.0,) * 10, (None,) * 10, (-9.0,) * 10, {}, None)]
    for q in sorted(groups):
        g = sorted(groups[q], key=lambda n: (rng[n['v']][0], n['m']))
        t = g[0]['t']
        new = []
        for cost, lt, lm, busy, vl, hist in states:
            def rec(i, used, prevl, acc):
                if i == len(g):
                    yield acc
                    return
                n = g[i]
                a, b = rng[n['v']]
                lo = max(a, prevl[1] + 1) if prevl and prevl[0] == (a, b) else a
                for l in range(lo, b + 1):
                    if l not in used and busy[l] <= t - 1e-6:
                        yield from rec(i + 1, used | {l}, ((a, b), l), acc + [(n, l)])
                yield from rec(i + 1, used, prevl, acc + [(n, None)])
            for opt in rec(0, frozenset(), None, []):
                c = cost
                lt2, lm2, busy2, vl2 = list(lt), list(lm), list(busy), dict(vl)
                for n, l in opt:
                    if l is None:
                        c += 40 + 10 * (3 - PRIO[n['v']])
                        continue
                    c += 0.35 * (l - ideal_lane(n)) ** 2
                    gap = t - lt[l]
                    if gap < 0.16:
                        c += 200
                    elif gap < 0.33:
                        c += 18 if lm[l] != n['m'] else 6
                    elif gap < 0.5 and lm[l] != n['m']:
                        c += 5
                    pv = vl.get(n['v'])
                    if pv and t - pv[2] < 1.6:
                        dp, dl = n['m'] - pv[0], l - pv[1]
                        if dp > 0 and dl <= 0 or dp < 0 and dl >= 0:
                            c += 5
                        elif dp == 0 and dl != 0:
                            c += 1.5
                        if abs(dl) > 3:
                            c += (abs(dl) - 3) * 1.5
                    lt2[l], lm2[l] = t, n['m']
                    if n['ln']:
                        busy2[l] = n['et_ln'] + 0.08
                    if n['v'] not in vl2 or vl2[n['v']][2] < t or n['m'] > vl2[n['v']][0]:
                        vl2[n['v']] = (n['m'], l, t)
                new.append((c, tuple(lt2), tuple(lm2), tuple(busy2), vl2,
                            (hist, tuple((id(n), l) for n, l in opt))))
        new.sort(key=lambda s: s[0])
        states = new[:beam]
    byid = {id(n): n for n in notes}
    h = states[0][-1]
    while h:
        h, opt = h
        for nid, l in opt:
            byid[nid]['lane'] = l


KEYCH = {0: '16', 1: '11', 2: '12', 3: '13', 4: '14', 5: '15', 6: '18', 7: '19'}
LNCH = {k: '5' + v[1] for k, v in KEYCH.items()}
B36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
b36 = lambda i: B36[i // 36] + B36[i % 36]
lcm = lambda a, b: a * b // gcd(a, b)
FILE = {'N': '_5.bms', 'H': '_7.bme', 'A': '_7a.bme', 'I': '_7i.bme', 'n': '_4.bms', 'h': '_4h.bms',
        'p': '_9.pms', 'q': '_9a.pms'}
# 9KEY は 7KEY の HYPER / ANOTHER と同じ音を叩く (曲ごとの指定もそのまま使う)
TAKE_ALIAS = {'p': 'H', 'q': 'A'}
# PMS のチャンネル: 1〜5 列 = 11〜15、6〜9 列 = 22〜25 (ロングノーツは 51〜55, 62〜65)
PMSCH = {1: '11', 2: '12', 3: '13', 4: '14', 5: '15', 6: '22', 7: '23', 8: '24', 9: '25'}
PMSLN = {k: ('5' if v[0] == '1' else '6') + v[1] for k, v in PMSCH.items()}


# ピアノ以外の楽器 (GM 音源で作る) は音の長さで 6 段階のキー音を作る
DUR = [0.25, 0.8, 2.4, 4.8]
INST_ORDER = ['f', 'h', 'm', 'a', 'vn', 'st', 'vc', 'og']


def samp_name(e, b2t):
    i = e.get('i', 'pf')
    if i == 'pf':
        return LAYER[e['v']] + str(e['m'])
    sec = b2t(e['q'] + e['d']) - b2t(e['q'])
    k = next((k for k, L in enumerate(DUR) if sec <= L * 1.15), len(DUR) - 1)
    return f"{i}{e['m']}{'abcd'[k]}"


def samp_key(s):
    m = re.match(r'([a-z]+?)(\d+)([a-f]?)$', s)
    return INST_ORDER.index(m.group(1)), int(m.group(2)), m.group(3)


def build(song, dk):
    D = DIFFS[dk]
    lead = F(4)
    ev = [dict(e, q=e['q'] + lead) for e in song.ev]
    tempo = [(b + lead if b > 0 else b, v) for b, v in song.tempo]
    b2t = tmap(tempo)
    take = song.take.get(dk) or song.take.get(TAKE_ALIAS.get(dk)) or D['take']
    pick_playable(ev, b2t, take)
    play = sorted((e for e in ev if e['play']), key=lambda e: e['t'])
    for e in play:
        e['ln'] = e['v'] in ('mel', 'mel2') and e['d'] >= 2
        if e['ln']:
            e['gap'] = min(F(1, 2), e['d'] / 4)
            e['et_ln'] = b2t(e['q'] + e['d'] - e['gap'])
    assign(play, D['rng'])
    for e in ev:
        e['samp'] = samp_name(e, b2t)
        if not e['play']:
            e['lane'] = None
    total_q = max(e['q'] + e['d'] for e in ev) + 2
    bounds = [F(0), lead]
    if song.pick:
        bounds.append(lead + song.pick)
    while bounds[-1] < total_q:
        bounds.append(bounds[-1] + song.meas)
    def where(q):
        for i in range(len(bounds) - 1):
            if bounds[i] <= q < bounds[i + 1]:
                return i, (q - bounds[i]) / (bounds[i + 1] - bounds[i])
        raise ValueError(q)
    samples = sorted({e['samp'] for e in ev}, key=samp_key)
    wid = {s: b36(i + 1) for i, s in enumerate(samples)}
    rows = {}
    def put(q, ch, s):
        mi, pos = where(q)
        layers = rows.setdefault((mi, ch), [[]])
        for L in layers:
            if all(p != pos for p, _ in L):
                L.append((pos, s)); return
        assert ch in ('01', '08'), (song.id, dk, q, ch)
        layers.append([(pos, s)])
    notes = 0
    for e in ev:
        if e['lane'] is None:
            put(e['q'], '01', wid[e['samp']])
        else:
            notes += 1
            kc, lc = (PMSCH, PMSLN) if D['keys'] == 9 else (KEYCH, LNCH)
            if e['ln']:
                put(e['q'], lc[e['lane']], wid[e['samp']])
                put(e['q'] + e['d'] - e['gap'], lc[e['lane']], wid[e['samp']])
            else:
                put(e['q'], kc[e['lane']], wid[e['samp']])
    bpmdef = {}
    for b, v in tempo[1:]:
        put(b, '08', bpmdef.setdefault(v, b36(len(bpmdef) + 1)))
    lines = []
    for i in range(1, len(bounds) - 1):
        ln = bounds[i + 1] - bounds[i]
        if ln != 4:
            lines.append(f'#{i:03d}02:{float(ln / 4):g}')
    for (mi, ch) in sorted(rows):
        for L in rows[(mi, ch)]:
            res = 1
            for p, _ in L:
                res = lcm(res, p.denominator)
            cells = ['00'] * res
            for p, s in L:
                cells[int(p * res)] = s
            lines.append(f'#{mi:03d}{ch}:' + ''.join(cells))
    ts = sorted(e['t'] for e in ev if e['lane'] is not None)
    dur = ts[-1] - ts[0]
    peak = max(sum(1 for x in ts if s0 <= x < s0 + 4) for s0 in ts) / 4
    raw = notes / dur * 1.1 + peak * 0.25
    # INSANE は ★ 表記 (☆12 の上が ★1)
    level = max(1, round(raw - 11)) if dk == 'I' else max(1, min(12, round(raw)))
    total = max(260, round(7.605 * notes / (0.01 * notes + 6.5)))
    head = [
        '*---------------------- HEADER FIELD', '#PLAYER 1', '#GENRE CLASSIC',
        f'#TITLE {song.title}', f"#SUBTITLE [{D['keys']}KEY {D['name']}]", f'#ARTIST {song.artist}',
        f'#SUBARTIST {song.sub}' if song.sub else '#SUBARTIST',
        f'#BPM {song.bpm}', f'#PLAYLEVEL {level}', f"#DIFFICULTY {D['diff']}", f"#RANK {D['rank']}",
        f'#TOTAL {total}', '#LNTYPE 1', '',
    ] + [f'#BPM{k} {v}' for v, k in bpmdef.items()] + [f'#WAV{wid[s]} {s}.wav' for s in samples] + [
        '', '*---------------------- MAIN DATA FIELD', '']
    name = song.id + FILE[dk]
    (OUT / name).write_bytes(('\r\n'.join(head + lines) + '\r\n').encode('cp932'))
    # 検査: 同じレーンに違う音が速く続く箇所 (縦連トリル)
    last, jacks, rep = {}, 0, 0
    for e in sorted((e for e in ev if e['lane'] is not None), key=lambda e: e['t']):
        p = last.get(e['lane'])
        if p and e['t'] - p['t'] < 0.25:
            if p['m'] != e['m']:
                jacks += 1
            else:
                rep += 1
        last[e['lane']] = e
    dropped = sum(1 for e in play if e['lane'] is None)
    end_t = b2t(total_q)
    print(f'{name:16s} {int(end_t // 60)}:{int(end_t % 60):02d}  notes {notes:4d}  ☆{level:<2d} '
          f'違う音の縦連 {jacks}  同音連打 {rep}  BGM落ち {dropped}  音 {len(samples)}')
    return name, samples


def main():
    OUT.mkdir(exist_ok=True)
    for f in list(OUT.glob('*.bms')) + list(OUT.glob('*.bme')) + list(OUT.glob('*.pms')):
        f.unlink()
    index, need = [], set()
    for s in SONGS:
        for dk in s.charts + 'nhpq':
            name, samples = build(s, dk)
            index.append(name)
            need |= set(samples)
    (OUT / 'index.json').write_text(json.dumps(index, ensure_ascii=False))
    (ROOT / 'tools' / 'samples.txt').write_text('\n'.join(sorted(need)) + '\n')
    print(len(need), 'samples total')


if __name__ == '__main__':
    main()
