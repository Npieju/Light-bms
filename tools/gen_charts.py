#!/usr/bin/env python3
"""Klavierstück 収録曲の BMS 譜面を生成する。

曲は楽譜 (tools/midi/*.mid) の音をそのまま使い、midi_songs.py で演奏の表情 (強弱・テンポ・音の長さ) を付ける。
難易度ごとに「どの音を自分で叩くか」だけを変える (叩かない音は BGM として自動で鳴る)。

レーン配置はビームサーチで決める。音の高さに沿った位置、旋律の上下とレーンの左右の一致、
速い同一レーン連打 (縦連) の回避、ロングノーツ中のレーン占有を評価する。

出力: bms/<id>/<id>_4.bms, _4h.bms, _5.bms, _7.bme, _7a.bme, _9.pms, _9a.pms, _14.bme, _14a.bme, data/index.json, data/folders.json, data/catalog.json, tools/samples.txt
キー音 (FLAC, bms/keys/<楽器>/): p<強さ0-6><長さa-d><MIDI>.flac (ピアノ)、<楽器><MIDI><長さa-e><強さ0-2>.flac (ほかの楽器)。置き場所の決まりは paths.py
"""
import argparse, json, re, subprocess
from fractions import Fraction as F
from math import gcd

from paths import ROOT, BMS as OUT, DATA, chart_path, key_ref, key_name, all_charts, song_id
# 曲は楽譜 (Mutopia Project の LilyPond ソース) から作る。曲の定義と演奏の表情付けは midi_songs.py
import midi_songs
MIDI_TAKE = {'N': {'mel': 0.2}, 'H': {'mel': 0.12, 'bass': (0.25, 1)},
             'A': {'mel': 0.06, 'mel2': 0.15, 'bass': 0.12}}
SONGS = midi_songs.SONGS
for _s in SONGS:
    _s.take = {**MIDI_TAKE, **_s.take}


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
    # 14KEY (DP: 7 鍵を左右に 2 つ。スクラッチなし): ピアノのように左手 (バス・伴奏) を左の 7 列、右手 (旋律と内声) を右の 7 列に、
    # それぞれ音の高さ順 (左が低い) に置く。HYPER は左手を拍の頭のバスと間引いた伴奏に、ANOTHER はほぼ全部の音
    # 左右は楽譜の手で決める (左手が右手より高い音を弾く所も左のまま)。高低の決まりは片手の中で守る
    'd': dict(keys=14, name='HYPER', diff=3, rank=3, take={'mel': 0.1, 'mel2': 0.2, 'bass': (0.25, 1), 'acc': 0.5},
              rng={'mel': (8, 14), 'mel2': (8, 14), 'bass': (1, 7), 'acc': (1, 7)}),
    'D': dict(keys=14, name='ANOTHER', diff=4, rank=2, take={'mel': 0.06, 'mel2': 0.1, 'bass': 0.1, 'acc': 0.1},
              rng={'mel': (8, 14), 'mel2': (8, 14), 'bass': (1, 7), 'acc': (1, 7)}),
}


MAXCHORD = {4: 2, 5: 3, 7: 4, 9: 4, 14: 6}


def pick_playable(ev, b2t, take, maxchord=4):
    last = {}
    for e in sorted(ev, key=lambda e: (e['q'], -e['m'])):
        e['t'] = b2t(e['q'])
        thr = take.get(e['v'])
        e['play'] = False
        if thr is None or e.get('orn'):  # 前打音・分散和音は叩かない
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
    # 同時に叩く音は多くても maxchord 個まで (オーケストラの全合奏などで 6〜8 音の和音にしない)。
    # 旋律 > バス > 内声 > 伴奏 の順に、同じ声部なら外側の音 (高い/低い) を残す
    groups = {}
    for e in ev:
        if e['play']:
            groups.setdefault(e['q'], []).append(e)
    for g in groups.values():
        if len(g) > maxchord:
            g.sort(key=lambda e: (PRIO[e['v']], -e['m'] if e['v'] != 'bass' else e['m']))
            for e in g[maxchord:]:
                e['play'] = False


def assign(notes, rng, beam=48):
    """notes: 叩く音。各音に lane (None なら BGM) を付ける。rng: 声部ごとに置けるレーン。
    決まり: 同じレーンの範囲 (14KEY は片手) の中では、同時に叩く音は必ず左が低く右が高い順。
    すぐ前後の音とも高低と左右が逆にならないようにする (罰)。
    同じ音の連打は同じレーン (縦連) が自然なので、そのまま置く。違う音が同じレーンに速く続く (トリルの縦連) のは避ける"""
    pref = rng
    split = 7 if max(b for a, b in rng.values()) > 9 else None  # 14KEY の左右 (左手・右手) の境
    side = lambda l: l <= split if split else True
    groups = {}
    for n in notes:
        groups.setdefault(n['q'], []).append(n)
    ideal = {}
    for v in pref:
        ps = sorted(n['m'] for n in notes if pref.get(n['v']) == pref[v])
        if ps:
            lo, hi = ps[len(ps) // 20], ps[-1 - len(ps) // 20]
            ideal[v] = (lo, max(hi, lo + 1))
    def ideal_lane(n):
        a, b = pref[n['v']]
        lo, hi = ideal[n['v']]
        return a + min(1, max(0, (n['m'] - lo) / (hi - lo))) * (b - a)
    # 状態: (cost, 各レーン最終時刻, 各レーン最終音, LN 占有終了, 声部ごとの直前 (音,レーン,時刻), 履歴)
    states = [(0.0, (-9.0,) * 16, (None,) * 16, (-9.0,) * 16, {}, None)]
    for q in sorted(groups):
        g = sorted(groups[q], key=lambda n: (rng[n['v']][0], n['m']))  # 範囲ごとに低い音から: 前の音より右に置く
        t = g[0]['t']
        new = []
        for cost, lt, lm, busy, vl, hist in states:
            # 少し前に鳴ったレーン (同じ音の連打・高低の逆転を見る相手)
            recent = [(k, lm[k], t - lt[k]) for k in range(1, 15) if lm[k] is not None and t - lt[k] < 0.6]
            def rec(i, used, prevl, acc):
                if i == len(g):
                    yield acc
                    return
                n = g[i]
                a, b = rng[n['v']]
                lo = max(a, prevl[1] + 1) if prevl and prevl[0] == (a, b) else a
                for l in range(lo, b + 1):
                    if l not in used and busy[l] <= t - 1e-6:
                        if split and sum(1 for u in used if side(u) == side(l)) >= 4:
                            continue  # 片手で同時に叩くのは 4 つまで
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
                    if lm[l] == n['m']:
                        if gap < 0.09:
                            c += 200  # 同じ音でも、これより速い連打は叩けない
                    elif gap < 0.16:
                        c += 200  # 違う音が同じレーンに速く続く (トリルの縦連)
                    elif gap < 0.25:
                        c += 70
                    elif gap < 0.33:
                        c += 18
                    elif gap < 0.5:
                        c += 5
                    for k, km, kg in recent:
                        if k == l:
                            continue
                        if km == n['m']:
                            c += 30  # 少し前の同じ音と別のレーン (連打が散る)
                        elif kg < 0.2 and side(k) == side(l) and (k - l) * (km - n['m']) < 0:
                            c += 12 + 2 * min(6, abs(km - n['m']))  # すぐ前の音と高低・左右が逆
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


# 5・7KEY のチャンネル: 1〜5 列 = 11〜15、6・7 列 = 18・19 (ロングノーツは 5x。スクラッチ 16 は使わない)
KEYCH = {1: '11', 2: '12', 3: '13', 4: '14', 5: '15', 6: '18', 7: '19'}
LNCH = {k: '5' + v[1] for k, v in KEYCH.items()}
# 14KEY (DP): 1〜7 列 = 1P の 11〜15・18・19、8〜14 列 = 2P の 21〜25・28・29 (ロングノーツは 5x / 6x)
DPCH = {**KEYCH, **{k + 7: '2' + v[1] for k, v in KEYCH.items()}}
DPLN = {k: ('5' if v[0] == '1' else '6') + v[1] for k, v in DPCH.items()}
B36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
b36 = lambda i: B36[i // 36] + B36[i % 36]
lcm = lambda a, b: a * b // gcd(a, b)
FILE = {'N': '_5.bms', 'H': '_7.bme', 'A': '_7a.bme', 'n': '_4.bms', 'h': '_4h.bms',
        'p': '_9.pms', 'q': '_9a.pms', 'd': '_14.bme', 'D': '_14a.bme'}
# 9KEY は 7KEY の HYPER / ANOTHER と同じ音を叩く (曲ごとの指定もそのまま使う)
TAKE_ALIAS = {'p': 'H', 'q': 'A'}
# PMS のチャンネル: 1〜5 列 = 11〜15、6〜9 列 = 22〜25 (ロングノーツは 51〜55, 62〜65)
PMSCH = {1: '11', 2: '12', 3: '13', 4: '14', 5: '15', 6: '22', 7: '23', 8: '24', 9: '25'}
PMSLN = {k: ('5' if v[0] == '1' else '6') + v[1] for k, v in PMSCH.items()}


# ピアノ以外の楽器 (GM 音源で作る) は音の長さで 6 段階のキー音を作る
DUR = [0.25, 0.8, 2.4, 4.8, 0.09]  # a〜d、e はごく短い音 (単音楽器の速いパッセージ)
# 一度に 1 音しか出せない楽器: 次の音が始まる前にキー音が鳴り終わるよう、次の音までの間隔で長さを選ぶ
# (速いパッセージで前の音の余韻が次々に重なって濁らないように)
MONO = {'vn', 'va', 'vc', 'cb', 'fl', 'ob', 'cl', 'bn', 'hr', 'tp', 'tb', 'vo'}
INST_ORDER = ['p', 'vn', 'va', 'vc', 'cb', 'st', 'og', 'fl', 'ob', 'cl', 'bn', 'hr', 'tp', 'tb', 'ti', 'gt', 'hp', 'vo']


PDUR = [0.35, 1.0, 2.2]  # ピアノの長さの段階 (これより長いものは自然に減衰するまで)


def samp_name(e, b2t):
    i = e.get('i', 'pf')
    sec = b2t(e['q'] + e.get('sd', e['d'])) - b2t(e['q'])
    if i == 'pf':
        k = next((k for k, L in enumerate(PDUR) if sec <= L * 1.1), len(PDUR))
        return f"p{e['lay']}{'abcd'[k]}{e['m']}"
    if i in MONO and e.get('ioi'):
        sec = min(sec, e['ioi'])
    k = 4 if i in MONO and sec <= 0.16 else next((k for k, L in enumerate(DUR[:4]) if sec <= L * 1.15), 3)
    return f"{i}{e['m']}{'abcde'[k]}{(0, 0, 1, 1, 1, 2, 2)[e['lay']]}"


def samp_key(s):
    m = re.match(r'p(\d)([a-d])(\d+)$', s)
    if m:
        return 0, int(m.group(3)), m.group(2) + m.group(1)
    m = re.match(r'([a-z]{2})(\d+)([a-e])(\d)$', s)
    return INST_ORDER.index(m.group(1)), int(m.group(2)), m.group(3) + m.group(4)


def build(song, dk):
    D = DIFFS[dk]
    lead = F(4)
    ev = [dict(e, q=e['q'] + lead) for e in song.ev]
    tempo = [(b + lead if b > 0 else b, v) for b, v in song.tempo]
    b2t = tmap(tempo)
    take = song.take.get(dk) or song.take.get(TAKE_ALIAS.get(dk)) or D['take']
    pick_playable(ev, b2t, take, MAXCHORD[D['keys']])
    play = sorted((e for e in ev if e['play']), key=lambda e: e['t'])
    for e in play:
        e['ln'] = e['v'] in ('mel', 'mel2') and e['d'] >= 2
        if e['ln']:
            e['gap'] = min(F(1, 2), e['d'] / 4)
            e['et_ln'] = b2t(e['q'] + e['d'] - e['gap'])
    assign(play, D['rng'], beam=24 if D['keys'] == 14 else 48)
    # 同じトラックの次の音までの時間 (単音楽器のキー音の長さに使う)
    chord = {}  # トラックごとの、いま鳴り始めた音 (和音はまとめて)
    for e in sorted(ev, key=lambda e: (e['tr'], e['q'])):
        g = chord.get(e['tr'])
        if g and e['q'] > g[0]['q']:
            for p in g:
                p['ioi'] = b2t(e['q']) - b2t(p['q'])
            g = None
        chord[e['tr']] = (g or []) + [e]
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
            kc, lc = (PMSCH, PMSLN) if D['keys'] == 9 else (DPCH, DPLN) if D['keys'] == 14 else (KEYCH, LNCH)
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
    level = max(1, min(12, round(raw)))
    total = max(260, round(7.605 * notes / (0.01 * notes + 6.5)))
    head = [
        '*---------------------- HEADER FIELD', f'*RAWLEVEL {raw:.3f}', '#PLAYER 3' if D['keys'] == 14 else '#PLAYER 1', '#GENRE CLASSIC',
        f'#TITLE {song.title}', f"#SUBTITLE [{D['keys']}KEY {D['name']}]", f'#ARTIST {song.artist}',
        f'#SUBARTIST {song.sub}' if song.sub else '#SUBARTIST',
        f'#BPM {song.bpm}', f'#PLAYLEVEL {level}', f"#DIFFICULTY {D['diff']}", f"#RANK {D['rank']}",
        f'#TOTAL {total}', '#LNTYPE 1', '',
    ] + [f'#BPM{k} {v}' for v, k in bpmdef.items()] + [f'#WAV{wid[s]} {key_ref(s)}' for s in samples] + [
        '', '*---------------------- MAIN DATA FIELD', '']
    name = song.id + FILE[dk]
    chart_path(name).parent.mkdir(parents=True, exist_ok=True)
    chart_path(name).write_bytes(('\r\n'.join(head + lines) + '\r\n').encode('cp932'))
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
    # 検査: 同じ声部の同じ高さの音が続くのに (0.6 秒以内)、別のレーンに散った箇所 (同音連打は同じレーンが自然)
    scat, lastv = 0, {}
    for e in sorted((e for e in ev if e['lane'] is not None), key=lambda e: (e['t'], e['m'])):
        p = lastv.get((e['tr'], e['m']))
        if p and 1e-6 < e['t'] - p['t'] < 0.6 and p['lane'] != e['lane']:
            scat += 1
        lastv[(e['tr'], e['m'])] = e
    # 検査: 0.15 秒以内に叩く 2 音で、高い音が左のレーンにある (高低と左右が逆) 組の数
    inv = 0
    on = sorted((e for e in ev if e['lane'] is not None), key=lambda e: e['t'])
    for i, e in enumerate(on):
        for f in on[i + 1:]:
            if f['t'] - e['t'] > 0.15:
                break
            if D['keys'] == 14 and (e['lane'] <= 7) != (f['lane'] <= 7):
                continue  # 14KEY は左手・右手をまたぐ組は数えない (手の決まり)
            if (e['lane'] - f['lane']) * (e['m'] - f['m']) < 0 and abs(e['m'] - f['m']) >= 1:
                inv += 1
    dropped = sum(1 for e in play if e['lane'] is None)
    end_t = b2t(total_q)
    print(f'{name:16s} {int(end_t // 60)}:{int(end_t % 60):02d}  notes {notes:4d}  ☆{level:<2d} '
          f'違う音の縦連 {jacks}  同音連打 {rep}  同音の散らばり {scat}  高低の逆転 {inv}  BGM落ち {dropped}  音 {len(samples)}')
    return name, samples


FOLDER_I = 50   # フォルダ A-I: 判定 A の曲のうち有名なピアノ曲
FOLDER_II = 150  # フォルダ A-II: 判定 A の残りのうち有名な順に。A-III はその残り


def folders():
    """曲フォルダ (data/folders.json: 曲 id → フォルダ名の一覧) を tools/fame.json の有名さの点・分類・点検の判定から作る。
    判定 (grade: 曲ごとの実装の点検で、楽器の割り当て・音域・無音のキー音・半音のぶつかりなどから付けたもの) が
    A (破綻しにくい) の曲は A に入れ、A の中を有名な順に A-I (有名なピアノ曲 FOLDER_I 曲)・A-II (残りの FOLDER_II 曲)・A-III (その残り) に分ける。
    B は要確認、C は危うい曲"""
    fame = json.loads((ROOT / 'tools' / 'fame.json').read_text())
    # 隔離した曲 (fame.json の q: 再生がまともに聴けない) は Quarantine だけに入れる
    quar = [s.id for s in SONGS if fame[s.id].get('q')]
    ids = sorted((s.id for s in SONGS if s.id not in quar), key=lambda i: -fame[i]['score'])
    sub = {so.id: (so.sub, so.artist) for so in SONGS}
    a = [i for i in ids if fame[i].get('grade', 'A') == 'A']
    # A-I はピアノのために書かれた曲だけ (歌の曲、管弦楽やオペラのピアノ版、オルガン曲、民謡は入れない)
    one = [i for i in a if fame[i]['cat'] == 'Piano' and not fame[i].get('song') and not re.search('ピアノ版|オルガン', sub[i][0])
           and '民謡' not in sub[i][1]][:FOLDER_I]
    rest = [i for i in a if i not in one]
    fd = {i: ['A', 'A-I' if i in one else 'A-II' if rest.index(i) < FOLDER_II else 'A-III'] for i in a}
    fd.update({i: [fame[i]['grade']] for i in ids if i not in fd})
    fd.update({i: ['Quarantine'] for i in quar})
    (DATA / 'folders.json').write_text(json.dumps(fd, ensure_ascii=False))


def dks(s):
    """曲の譜面の種類: 5/7KEY (charts)、4/9KEY (extra)、14KEY (9KEY ANOTHER を作る曲は HYPER と ANOTHER、ほかは HYPER)"""
    ex = getattr(s, 'extra', 'nhpq')
    return s.charts + ex + ('dD' if 'q' in ex else 'd')


def main():
    ap = argparse.ArgumentParser(
        description='収録曲の譜面を作り、譜面の一覧 (data/index.json)・使うキー音 (tools/samples.txt)・フォルダ・目録を作り直す')
    what = ap.add_mutually_exclusive_group(required=True)
    what.add_argument('--songs', nargs='+', metavar='曲id', help='この曲の譜面を作り直す')
    what.add_argument('--all', action='store_true', help='全曲の譜面を作り直す (数時間かかる。--jobs で並べる)')
    what.add_argument('--index-only', action='store_true', help='譜面は作らず、一覧・フォルダ・目録だけ作り直す')
    ap.add_argument('--kinds', default=''.join(FILE), help=f'作る譜面の種類 (既定は全部: {"".join(FILE)}。例: dD で 14KEY だけ)')
    ap.add_argument('--jobs', type=int, default=1, help='並べて作る数 (CPU の数まで)')
    a = ap.parse_args()
    unknown = [k for k in a.kinds if k not in FILE]
    if unknown:
        ap.error(f'譜面の種類にないもの: {unknown}')
    known = {s.id: s for s in SONGS}
    if a.songs:
        missing = [i for i in a.songs if i not in known]
        if missing:
            ap.error(f'曲の定義 (midi_songs.py) にない曲: {missing}')
    targets = [] if a.index_only else [s for s in SONGS if a.all or s.id in a.songs]
    build_all(targets, a.kinds, a.jobs)
    remove_stale(known)
    write_index()


def _build_one(job):
    song_i, dk = job
    build(SONGS[song_i], dk)


def build_all(songs, kinds, jobs):
    """譜面を作る (前の譜面は上書きする)。作り直した曲の、もう作らない種類の譜面は消す"""
    pos = {s.id: i for i, s in enumerate(SONGS)}
    work = [(pos[s.id], dk) for s in songs for dk in dks(s) if dk in kinds]
    if jobs > 1:
        import multiprocessing
        with multiprocessing.Pool(jobs) as pool:
            for _ in pool.imap_unordered(_build_one, work):
                pass
    else:
        for job in work:
            _build_one(job)
    for s in songs:
        keep = {s.id + FILE[dk] for dk in dks(s)}
        for f in (OUT / s.id).glob('*'):
            if f.suffix in ('.bms', '.bme', '.pms') and f.name not in keep:
                f.unlink()


def remove_stale(known):
    """曲の定義から外した曲の譜面とフォルダを消す"""
    for f in all_charts():
        if song_id(f.name) not in known:
            f.unlink()
    for d in OUT.iterdir():
        if d.is_dir() and d.name != 'keys' and not any(d.iterdir()):
            d.rmdir()


def write_index():
    """いまある譜面から、譜面の一覧 (data/index.json: [{song, chart}])・使うキー音 (tools/samples.txt)・フォルダ・目録を作る"""
    DATA.mkdir(exist_ok=True)
    index, need, missing = [], set(), []
    for s in SONGS:
        for dk in dks(s):
            name = s.id + FILE[dk]
            if not chart_path(name).exists():
                missing.append(name)
                continue
            index.append({'song': s.id, 'chart': name})
            need |= {key_name(w) for w in re.findall(r'#WAV\w\w (\S+)', chart_path(name).read_bytes().decode('cp932'))}
    (DATA / 'index.json').write_text(json.dumps(index, ensure_ascii=False))
    (ROOT / 'tools' / 'samples.txt').write_text('\n'.join(sorted(need)) + '\n')
    print(len(index), 'charts,', len(need), 'samples total', f'(まだ無い譜面: {len(missing)})' if missing else '')
    folders()
    # 選曲画面用の目録 (起動時はこれだけを読む)
    subprocess.run(['node', str(ROOT / 'tools' / 'make_catalog.js')], check=True)


if __name__ == '__main__':
    main()
