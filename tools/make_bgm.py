#!/usr/bin/env python3
"""選曲画面の BGM: E. サティ「ジムノペディ 第1番」(1888, パブリックドメイン) の音符データを作る。

原典にもとづく楽譜から、音の高さと長さだけを 1 小節ずつ書き起こしたもの。
出力: data/bgm.json  {"title", "bpm", "beats", "notes": [[拍, MIDI ノート番号, 長さ(拍), 強さ(0-1)], ...]}
プレイヤーは収録曲と同じピアノのキー音 (bms/keys/pf/p*.flac) で鳴らす。

    python3 tools/make_bgm.py
"""
import json, os, re

BPM = 66          # Lent et douloureux (遅く、悲しげに)
BEATS = 3         # 3/4

# 音名 → MIDI。"F#4" "C=5" (= はナチュラル。調号 D dur の F#/C# を打ち消す) "Bb3"
KEY = {'F': 1, 'C': 1}  # 調号: F と C にシャープ
def midi(name):
    m = re.fullmatch(r'([A-G])([#b=]?)(-?\d)', name)
    letter, acc, octv = m.group(1), m.group(2), int(m.group(3))
    base = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[letter]
    shift = {'#': 1, 'b': -1, '=': 0}.get(acc, KEY.get(letter, 0))
    return (octv + 1) * 12 + base + shift

# よく出る左手の型: 1 拍目にバス (付点 2 分)、2 拍目から和音 (2 分)
G = ('G2', 'B3 D4 F4')      # Gmaj7
Dm = ('D2', 'A3 C4 F4')     # Dmaj7

# 1 小節 = (左手バス, 左手和音, 右手)。右手は "音:拍数" を空白区切り、"r" は休符、"~" は前の小節からのタイ。
# 和音とバスの音名は調号どおり (F→F#, C→C#)。ナチュラルは "=" を付ける。
FIRST = [
    # 1-4 前奏
    (*G, 'r:3'), (*Dm, 'r:3'), (*G, 'r:3'), (*Dm, 'r:3'),
    # 5-8
    (*G, 'r:1 F5:1 A5:1'), (*Dm, 'G5:1 F5:1 C5:1'), (*G, 'B4:1 C5:1 D5:1'), (*Dm, 'A4:3'),
    # 9-12 (f) F#4 を 4 小節のばす
    (*G, 'F4:3'), (*Dm, '~F4:3'), (*G, '~F4:3'), (*Dm, '~F4:3'),
    # 13-17
    (*G, 'r:1 F5:1 A5:1'), (*Dm, 'G5:1 F5:1 C5:1'), (*G, 'B4:1 C5:1 D5:1'), (*Dm, 'A4:3'),
    ('F2', 'A3 C4 F4', 'C5:3'),
    # 18-21
    ('B1', 'B3 D4 F4', 'F5:3'),
    ('E2', 'G3 B3', 'E4:3'), ('E2', 'B3 D4 G4', '~E4:3'), ('D2', 'F=3 A3 D4', '~E4:3'),
    # 22-25 (p)
    ('A1', 'A3 C=4 E4', 'A4:1 B4:1 C=5:1'), ('D2', 'G3 B3 E4', 'E5:1 D5:1 B4:1'),
    ('D2', 'D3 G3 B3 E4', 'D5:1 C=5:1 B4:1'), ('D2', 'C=3 E3 A3 D4', 'D5:3'),
    # 26-29
    ('D2', 'C=3 F3 A3 D4', '~D5:2 D5:1'), ('D2', 'A3 C=4 F=4', 'E5:1 F=5:1 G5:1'),
    ('D2', 'A3 C=4 E4', 'A5:1 C=5:1 D5:1'), ('D2', 'D3 G3 B3 E4', 'E5:1 D5:1 B4:1'),
    # 30-34
    ('D2', 'C=3 E3 A3 D4', 'D5:3'), ('D2', 'C=3 F3 A3 D4', '~D5:2 D5:1'),
    ('E2', 'B3 E4 G4', 'G5:3'), ('F2', 'A3 C4 F4', 'F5:3'), ('B1', 'B3 D4 F4', 'B4:1 A4:1 B4:1'),
    # 35-36
    ('E2', 'C4 E4 A4', 'C5:1 D5:1 E5:1'), ('E2', 'A3 C4 F4 A4', 'C5:1 D5:1 E5:1'),
]
SECOND = [
    # 40-55: 前半の 1-16 と同じ
    *FIRST[:16],
    # 56-70: 前半の 17-31 と同じ
    *FIRST[16:31],
    # 71-75
    ('E2', 'B3 E4 G4', 'G5:3'), ('E2', 'A3 D4 F=4 A4', 'F=5:3'),
    ('E2', 'A3 C=4 F=4', 'B4:1 C=5:1 F=5:1'), ('E2', 'C=4 E4 A4', 'E5:1 D5:1 C=5:1'),
    ('E2', 'A3 C=4 F=4 A4', 'E5:1 D5:1 C=5:1'),
]

notes = []          # [拍, MIDI, 長さ, 強さ, 役割]  役割: b=バス c=和音 m=旋律
def add(beat, name, dur, vel, role):
    notes.append([round(beat, 3), midi(name), dur, vel, role])

def put_bars(bars, start_bar, held):
    """held: タイでつながっている右手の音 {'name','start'} を受け渡す"""
    for i, (bass, chord, rh) in enumerate(bars):
        b0 = (start_bar + i - 1) * BEATS
        add(b0, bass, 3, .50, 'b')
        for n in chord.split():
            add(b0 + 1, n, 2, .30, 'c')
        t = b0
        for tok in rh.split():
            name, d = tok.split(':'); d = float(d)
            if name == 'r':
                t += d; continue
            if name.startswith('~'):        # タイ: 前の音をのばす
                notes[held['i']][2] += d
            else:
                add(t, name, d, .62, 'm')
                held['i'] = len(notes) - 1
            t += d
    return held

def ending(bar, flat_f):
    """37-39 / 76-78: 2 声の終わり方。flat_f=True で F ナチュラル (後半は D moll で閉じる)"""
    b0 = (bar - 1) * BEATS
    f = 'F=4' if flat_f else 'F4'
    add(b0, 'E2', 3, .48, 'b'); add(b0, f, 3, .58, 'm')
    add(b0 + 1, 'B2', 1, .32, 'b'); add(b0 + 1, 'A3', 1, .28, 'c'); add(b0 + 1, 'D4', 1, .28, 'c')
    add(b0 + 2, 'E3', 1, .32, 'b'); add(b0 + 2, 'B3', 1, .28, 'c'); add(b0 + 2, 'D4', 1, .28, 'c'); add(b0 + 2, 'G4', 1, .30, 'c')
    b1 = b0 + 3      # A2 G3 | C4 E4 A4 C5 (C ナチュラル)
    for n in ['A2', 'G3']: add(b1, n, 3, .40, 'b')
    for n in ['C=4', 'E4', 'A4', 'C=5']: add(b1, n, 3, .34, 'c')
    b2 = b1 + 3      # D2 A2 D3 | D4 F4 A4 D5
    for n in ['D2', 'A2', 'D3']: add(b2, n, 4.5, .40, 'b')
    for n in ['D4', f, 'A4', 'D5']: add(b2, n, 4.5, .36, 'c')

held = {}
put_bars(FIRST, 1, held)
ending(37, False)
put_bars(SECOND, 40, held)
ending(76, True)
notes.sort(key=lambda n: (n[0], n[1]))

# キー音の割り当て: bms/keys/pf/ にあるピアノのキー音 (p<強さ0-6><長さa-d><MIDI>.flac) のうち、長く響くもの (c, d) から、
# 全部の音を ±1 半音以内で鳴らせる最小に近い組を選ぶ (ずれは再生速度で合わせる)。読み込むファイルを減らすため
bmsdir = os.path.join(os.path.dirname(__file__), '..', 'bms', 'keys', 'pf')
avail = sorted((m.group(1), int(m.group(2))) for f in os.listdir(bmsdir)
               for m in [re.fullmatch(r'p(\d[cd])(\d+)\.flac', f)] if m)
# 役割ごとに使ってよいキー音 (強さと長さ) を、好ましい順に。ジムノペディは静かな曲なので弱めの音を選ぶ
PREF = {'b': ['2d', '3d', '1d', '4d', '2c', '3c'], 'c': ['1d', '2d', '3d', '1c', '2c', '3c'],
        'm': ['3d', '4d', '2d', '5d', '3c', '4c']}
need = sorted({(n[4], n[1]) for n in notes})
def ok(cand, nd):
    return cand[0] in PREF[nd[0]] and abs(cand[1] - nd[1]) <= 1
chosen, left = [], set(need)
while left:
    best = max(avail, key=lambda c: (sum(1 for nd in left if ok(c, nd)), -sum(PREF[nd[0]].index(c[0]) for nd in left if ok(c, nd))))
    cov = {nd for nd in left if ok(best, nd)}
    if not cov: raise SystemExit(f'no sample for {sorted(left)[:5]}')
    chosen.append(best); left -= cov
chosen.sort(key=lambda c: (c[1], c[0]))
def pick(nd):
    return min((c for c in chosen if ok(c, nd)), key=lambda c: (abs(c[1] - nd[1]), PREF[nd[0]].index(c[0])))
samples = [f'../keys/pf/p{p}{m}.flac' for p, m in chosen]  # 譜面の #WAV と同じ書き方 (bms/<曲id>/ からの相対)
out_notes = []
for b, m, d, v, role in notes:
    c = pick((role, m))
    out_notes.append([b, d, v, chosen.index(c), m - c[1]])   # [拍, 長さ, 強さ, キー音, 半音のずれ]

out = {
    'title': 'Gymnopédie No.1', 'composer': 'Erik Satie (1888)',
    'bpm': BPM, 'beats': BEATS, 'length': 78 * BEATS + 3,   # 最後の和音の余韻のあと先頭に戻る
    'samples': samples, 'notes': out_notes,
}
path = os.path.join(os.path.dirname(__file__), '..', 'data', 'bgm.json')
with open(path, 'w') as f:
    json.dump(out, f, separators=(',', ':'))
lo = min(n[1] for n in notes); hi = max(n[1] for n in notes)
size = sum(os.path.getsize(os.path.join(bmsdir, os.path.basename(s))) for s in samples)
print(f'{len(notes)} notes, MIDI {lo}-{hi}, {out["length"] * 60 / BPM:.0f} s, {len(samples)} samples ({size/1e6:.1f} MB) -> {os.path.relpath(path)}')
