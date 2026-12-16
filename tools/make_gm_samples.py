#!/usr/bin/env python3
"""tools/samples.txt のうちピアノ以外のキー音 (vn/st/vc/og/gt など + MIDI番号 + 長さ a〜d) を
GM サウンドフォントで鳴らして作る。要 fluidsynth と FluidR3_GM.sf2 (MIT ライセンス)。
使い方: python3 tools/make_gm_samples.py [sf2 のパス]

全部の音を 1 本の MIDI に並べてまとめて鳴らし、音ごとに切り出す。
"""
import re, subprocess, sys, tempfile, wave
from pathlib import Path

import mido
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SF2 = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/sounds/sf2/FluidR3_GM.sf2'
RATE = 24000
DUR = [0.25, 0.8, 2.4, 4.8]       # gen_charts.py と同じ
# 楽器: (GM プログラム, 音量, 余韻の秒数)。音量が None の楽器は、ほかと同じくらいの大きさ (鳴り始め 0.3 秒の
# 実効値がこの値) になるよう自動で合わせる
INST = {'vn': (40, 2.3, 0.35), 'st': (48, 1.0, 0.4), 'vc': (42, 2.2, 0.35), 'og': (19, 0.95, 0.2),
        'va': (41, None, 0.35), 'cb': (43, None, 0.35), 'fl': (73, None, 0.3), 'ob': (68, None, 0.3),
        'cl': (71, None, 0.3), 'bn': (70, None, 0.3), 'hr': (60, None, 0.4), 'tp': (56, None, 0.3),
        'tb': (57, None, 0.35), 'ti': (47, None, 0.8), 'gt': (24, None, 0.6), 'hp': (46, None, 0.8),
        'vo': (52, None, 0.4)}
TARGET = 0.055
# 楽器ごとのチャンネル (16 を超えたら使い回す。音は 1 つずつ鳴らすので、鳴らす直前に音色を切り替える)。10 チャンネル目は打楽器なので飛ばす
CHANNEL = {code: (i % 15) + (1 if i % 15 >= 9 else 0) for i, code in enumerate(INST)}
GAP = 1.5

names = [n for n in (ROOT / 'tools' / 'samples.txt').read_text().split() if re.match(r'^[a-z]{2}\d+[a-d]\d$', n)]
VEL = [58, 84, 112]  # 強さ 0=p 1=mf 2=f (GM 音源は強さで音色も変わる)
mid = mido.MidiFile(ticks_per_beat=480)
tr = mido.MidiTrack()
mid.tracks.append(tr)
tr.append(mido.MetaMessage('set_tempo', tempo=500000))  # 1 拍 = 0.5 秒 → 960 tick/秒
for code, ch in CHANNEL.items():
    tr.append(mido.Message('program_change', channel=ch, program=INST[code][0], time=0))
    tr.append(mido.Message('control_change', channel=ch, control=7, value=110, time=0))
    tr.append(mido.Message('control_change', channel=ch, control=91, value=0, time=0))
    tr.append(mido.Message('control_change', channel=ch, control=93, value=0, time=0))
tps = 960
plan, t, now = [], 0.5, 0
for n in names:
    code, m, k, v = re.match(r'^([a-z]{2})(\d+)([a-d])(\d)$', n).groups()
    ch, hold = CHANNEL[code], DUR['abcd'.index(k)]
    on, off = round(t * tps), round((t + hold) * tps)
    tr.append(mido.Message('program_change', channel=ch, program=INST[code][0], time=on - now))
    now = on
    tr.append(mido.Message('note_on', channel=ch, note=int(m), velocity=VEL[int(v)], time=on - now))
    tr.append(mido.Message('note_off', channel=ch, note=int(m), velocity=0, time=off - on))
    now = off
    plan.append((n, on / tps, hold + INST[code][2], code))
    t += hold + GAP
with tempfile.TemporaryDirectory() as d:
    mp, wp = Path(d) / 'all.mid', Path(d) / 'all.wav'
    mid.save(mp)
    subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.6', '-r', str(RATE),
                    '-F', str(wp), SF2, str(mp)], check=True)
    with wave.open(str(wp)) as w:
        assert w.getframerate() == RATE and w.getsampwidth() == 2
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32)
        a = a.reshape(-1, w.getnchannels()).mean(axis=1) / 32768
rms = {}
for n, st, ln, code in plan:
    x = a[int(st * RATE): int((st + 0.3) * RATE)]
    rms.setdefault(code, []).append(float(np.sqrt((x ** 2).mean())) + 1e-6)
GAIN = {c: g if g is not None else TARGET / float(np.median(rms[c])) for c, (_, g, _) in INST.items() if c in rms}
print({c: round(g, 2) for c, g in GAIN.items()})
peak = 0
for n, st, ln, code in plan:
    s = a[int(st * RATE): int((st + ln) * RATE)] * GAIN[code]
    # 弦やオルガンは立ち上がりが遅いので、音量が出始める手前から使う (叩いた瞬間に鳴るように)
    head = np.convolve(np.abs(s[:int(0.4 * RATE)]), np.ones(48) / 48, 'same')
    cut = max(0, int(np.argmax(head > 0.15 * head.max())) - int(0.006 * RATE))
    s = s[cut:].copy()
    fade = min(len(s), int(0.08 * RATE))
    s[len(s) - fade:] *= np.linspace(1, 0, fade)
    fi = int(0.005 * RATE)  # 切り口でプチッと鳴らないよう 5ms かけて立ち上げる
    s[:fi] *= np.linspace(0, 1, fi) ** 2
    peak = max(peak, float(np.abs(s).max()))
    pcm = (np.clip(s, -1, 1) * 32767).astype(np.int16).tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                    '-c:a', 'flac', '-compression_level', '8', str(ROOT / 'bms' / f'{n}.flac')], input=pcm, check=True)
print(len(plan), 'samples, peak', round(peak, 3))
