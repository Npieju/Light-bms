#!/usr/bin/env python3
"""ピアノ・フォール収録曲の BMS 譜面を生成する。

出力: bms/*_5.bms (5KEY NORMAL), bms/*_7.bme (7KEY HYPER), bms/*_7a.bme (7KEY ANOTHER), bms/index.json, tools/samples.txt
キー音は f<midi>.wav (メロディ), m<midi>.wav (左手), p<midi>.wav (伴奏和音) を参照する。
"""
import json, re, sys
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


def seq(s, role):
    t, out = F(0), []
    for tok in s.split():
        n, d = tok.split(':')
        d = frac(d)
        if n != 'r':
            out.append(dict(b=t, m=midi(n), d=d, role=role))
        t += d
    return out


CH = {'C': (48, 4, 7), 'F': (41, 4, 7), 'G': (43, 4, 7), 'D': (50, 4, 7), 'A': (45, 4, 7),
      'Bm': (47, 3, 7), 'F#m': (42, 3, 7)}


def chords(s, sp):
    out, t = [], F(0)
    sp = F(sp)
    for c in s.split():
        r, a, b = CH[c]
        out.append(dict(b=t, m=r, d=sp, role='bass'))
        hs = [F(1), F(2)] if sp == 3 else [sp / 2]
        for h in hs:
            for m in (r + 12 + a, r + 12 + b):
                out.append(dict(b=t + h, m=m, d=sp - h, role='chord'))
        t += sp
    return out


tw1 = 'C5:1 C5:1 G5:1 G5:1 A5:1 A5:1 G5:2 F5:1 F5:1 E5:1 E5:1 D5:1 D5:1 C5:2'
tw2 = 'G5:1 G5:1 F5:1 F5:1 E5:1 E5:1 D5:2'
odA = 'E5:1 E5:1 F5:1 G5:1 G5:1 F5:1 E5:1 D5:1 C5:1 C5:1 D5:1 E5:1'
od1, od2 = odA + ' E5:1.5 D5:.5 D5:2', odA + ' D5:1.5 C5:.5 C5:2'
od3 = 'D5:1 D5:1 E5:1 C5:1 D5:1 E5:.5 F5:.5 E5:1 C5:1 D5:1 E5:.5 F5:.5 E5:1 D5:1 C5:1 D5:1 G4:2'
cn3 = 'D5:.5 F#5:.5 A5:.5 G5:.5 F#5:.5 D5:.5 F#5:.5 E5:.5 D5:.5 B4:.5 D5:.5 A5:.5 G5:.5 B5:.5 A5:.5 G5:.5'
mn = ('D5:1 G4:.5 A4:.5 B4:.5 C5:.5 D5:1 G4:1 G4:1 E5:1 C5:.5 D5:.5 E5:.5 F#5:.5 G5:1 G4:1 G4:1 '
      'C5:1 D5:.5 C5:.5 B4:.5 A4:.5 B4:1 C5:.5 B4:.5 A4:.5 G4:.5')
elA = ('E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1 r:.5 C4:.5 E4:.5 A4:.5 B4:1 r:.5 E4:.5 G#4:.5 B4:.5 '
       'C5:1 r:.5 E4:.5 E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1 r:.5 C4:.5 E4:.5 A4:.5 '
       'B4:1 r:.5 E4:.5 C5:.5 B4:.5')
la, le = 'A2:.5 E3:.5 A3:.5 r:1.5', 'E2:.5 E3:.5 G#3:.5 r:1.5'
elB = f'r:3 {la} {le} {la} r:3 {la} {le}'

# abpm: ANOTHER だけ別テンポにするとき
# unit: 曲データ1拍あたりの4分音符数, meas: 1小節の4分音符数, pick: 弱起(曲データの拍)
SONGS = [
    dict(id='twinkle', title='きらきら星', artist='W.A.モーツァルト', sub='「きらきら星変奏曲」主題', bpm=100, unit=1, meas=4, pick=0,
         lv=(1, 3, 6), ev=seq(f'{tw1} {tw2} {tw2} {tw1}', 'mel') +
         chords('C C F C F C G C  C G C G C G C G  C C F C F C G C', 2)),
    dict(id='joy', title='歓喜の歌', artist='L.v.ベートーヴェン', sub='交響曲第9番より', bpm=116, unit=1, meas=4, pick=0,
         lv=(2, 4, 8), ev=seq(f'{od1} {od2} {od3} {od2}', 'mel') +
         chords('C C G G C C G G  C C G G C C G C  G C G C G C C G  C C G G C C G C', 2)),
    dict(id='canon', title='カノン', artist='J.パッヘルベル', sub='', bpm=72, unit=1, meas=4, pick=0,
         lv=(2, 5, 9), ev=seq('r:8 F#5:1 E5:1 D5:1 C#5:1 B4:1 A4:1 B4:1 C#5:1 D5:1 C#5:1 B4:1 A4:1 G4:1 F#4:1 G4:1 E4:1 '
                           f'{cn3} {cn3} D5:4', 'mel') + chords('D A Bm F#m G D G A ' * 5 + 'D', 1)),
    dict(id='menuet', title='メヌエット ト長調', artist='C.ペツォールト', sub='伝 J.S.バッハ', bpm=126, unit=1, meas=3, pick=0,
         lv=(4, 6, 9), ev=seq(f'{mn} F#4:1 G4:.5 A4:.5 B4:.5 G4:.5 A4:3 {mn} A4:1 B4:.5 A4:.5 G4:.5 F#4:.5 G4:3', 'mel') +
         chords('G G C G C G D D G G C G C G D G', 3)),
    dict(id='elise', title='エリーゼのために', artist='L.v.ベートーヴェン', sub='', bpm=60, abpm=78, unit=F(1, 2), meas=F(3, 2), pick=1,
         lv=(4, 7, 10), ev=seq(f'E5:.5 D#5:.5 {elA} A4:1 r:1 E5:.5 D#5:.5 {elA} A4:3', 'mel') +
         seq(f'r:1 {elB} {la} {elB} {la}', 'bass')),
]

KEYCH = {1: '11', 2: '12', 3: '13', 4: '14', 5: '15', 6: '18', 7: '19'}
LNCH = {k: '5' + v[1] for k, v in KEYCH.items()}
B36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'


def b36(i):
    return B36[i // 36] + B36[i % 36]


def lanes(pitches, n):
    u = sorted(set(pitches))
    def f(m):
        i = u.index(m)
        if len(u) <= n:
            return round(i * (n - 1) / max(1, len(u) - 1))
        return i * n // len(u)
    return f


def lcm(a, b):
    return a * b // gcd(a, b)


def build(song, keys):
    unit, meas, lead = F(song['unit']), F(song['meas']), F(4)
    pick = F(song['pick']) * unit
    ev = [dict(e, q=lead + e['b'] * unit, dq=e['d'] * unit) for e in song['ev']]
    mel = [e for e in ev if e['role'] == 'mel']
    mf = lanes([e['m'] for e in mel], 5)
    objs = []  # (q, channel, sample)
    if keys == 5:
        for e in mel:
            lane = 1 + mf(e['m'])
            objs.append(e | dict(ch=lane, samp=f"f{e['m']}"))
        for e in ev:
            if e['role'] != 'mel':
                objs.append(e | dict(ch=None, samp=('m' if e['role'] == 'bass' else 'p') + str(e['m'])))
    elif keys == 'A':
        # ANOTHER: 伴奏も含めて全部の音を叩く。音の高さ順に7列へ並べ、同時押しは列をずらす
        allf = lanes([e['m'] for e in ev], 7)
        busy = {l: F(-1) for l in range(1, 8)}
        groups = {}
        for e in ev:
            groups.setdefault(e['q'], []).append(e)
        for q in sorted(groups):
            prev = 0
            for e in sorted(groups[q], key=lambda e: e['m']):
                ln = 1 + allf(e['m'])
                lane = max(ln, prev + 1)
                while lane <= 7 and busy[lane] >= q:
                    lane += 1
                samp = {'mel': 'f', 'bass': 'm', 'chord': 'p'}[e['role']] + str(e['m'])
                if lane > 7:
                    objs.append(e | dict(ch=None, samp=samp))
                    continue
                prev = lane
                busy[lane] = q + (e['dq'] if e['role'] == 'mel' and e['dq'] >= 2 else 0)
                objs.append(e | dict(ch=lane, samp=samp))
    else:
        bass = [e for e in ev if e['role'] == 'bass']
        bf = lanes([e['m'] for e in bass], 2)
        for e in mel:
            objs.append(e | dict(ch=3 + mf(e['m']), samp=f"f{e['m']}"))
        for e in bass:
            objs.append(e | dict(ch=1 + bf(e['m']), samp=f"m{e['m']}"))
        for e in ev:
            if e['role'] == 'chord':
                objs.append(e | dict(ch=None, samp=f"p{e['m']}"))
    # 小節境界
    total_q = max(o['q'] + o['dq'] for o in objs) + 4
    bounds = [F(0), lead]
    if pick:
        bounds.append(lead + pick)
    while bounds[-1] < total_q:
        bounds.append(bounds[-1] + meas)
    def where(q):
        for i in range(len(bounds) - 1):
            if bounds[i] <= q < bounds[i + 1]:
                return i, (q - bounds[i]) / (bounds[i + 1] - bounds[i])
        raise ValueError(q)
    samples = sorted({o['samp'] for o in objs}, key=lambda s: (s[0], int(s[1:])))
    wid = {s: b36(i + 1) for i, s in enumerate(samples)}
    rows = {}  # (measure, channel) -> list of lists of (pos, id)
    def put(q, ch, s):
        mi, pos = where(q)
        layers = rows.setdefault((mi, ch), [[]])
        for L in layers:
            if all(p != pos for p, _ in L):
                L.append((pos, s)); return
        layers.append([(pos, s)])
    notes = 0
    for o in objs:
        if o['ch'] is None:
            put(o['q'], '01', wid[o['samp']])
            continue
        notes += 1
        if o['role'] == 'mel' and o['dq'] >= 2:
            gap = min(F(1, 2), o['dq'] / 4)
            put(o['q'], LNCH[o['ch']], wid[o['samp']])
            put(o['q'] + o['dq'] - gap, LNCH[o['ch']], wid[o['samp']])
        else:
            put(o['q'], KEYCH[o['ch']], wid[o['samp']])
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
    diff = {5: 'NORMAL', 7: 'HYPER', 'A': 'ANOTHER'}[keys]
    kn = 5 if keys == 5 else 7
    li = {5: 0, 7: 1, 'A': 2}[keys]
    total = max(260, round(7.605 * notes / (0.01 * notes + 6.5)))
    head = [
        '*---------------------- HEADER FIELD', '#PLAYER 1', '#GENRE CLASSIC',
        f"#TITLE {song['title']}", f"#SUBTITLE [{kn}KEY {diff}]", f"#ARTIST {song['artist']}",
        f"#SUBARTIST {song['sub']}" if song['sub'] else '#SUBARTIST',
        f"#BPM {song.get('abpm', song['bpm']) if keys == 'A' else song['bpm']}", f"#PLAYLEVEL {song['lv'][li]}",
        f"#DIFFICULTY {li + 2}", f"#RANK {2 if keys == 'A' else 3}", f'#TOTAL {total}', '#LNTYPE 1', '',
    ] + [f'#WAV{wid[s]} {s}.wav' for s in samples] + ['', '*---------------------- MAIN DATA FIELD', '']
    name = {5: f"{song['id']}_5.bms", 7: f"{song['id']}_7.bme", 'A': f"{song['id']}_7a.bme"}[keys]
    (OUT / name).write_bytes(('\r\n'.join(head + lines) + '\r\n').encode('cp932'))
    return name, samples, notes


def main():
    OUT.mkdir(exist_ok=True)
    index, need = [], set()
    for s in SONGS:
        for k in (5, 7, 'A'):
            name, samples, notes = build(s, k)
            index.append(name)
            need |= set(samples)
            print(name, notes, 'notes', len(samples), 'sounds')
    (OUT / 'index.json').write_text(json.dumps(index, ensure_ascii=False))
    (ROOT / 'tools' / 'samples.txt').write_text('\n'.join(sorted(need)) + '\n')
    print(len(need), 'samples total')


if __name__ == '__main__':
    main()
