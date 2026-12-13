#!/usr/bin/env python3
"""tools/samples.txt のうちピアノ以外のキー音 (vn/st/vc/og + MIDI番号 + 長さ a〜f) を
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
DUR = [0.15, 0.3, 0.6, 1.2, 2.4, 4.8]       # gen_charts.py と同じ
# 楽器: (GM プログラム, 音量, 余韻の秒数)
INST = {'vn': (40, 2.3, 0.35), 'st': (48, 1.0, 0.4), 'vc': (42, 2.2, 0.35), 'og': (19, 0.95, 0.2)}
GAP = 1.5

names = [n for n in (ROOT / 'tools' / 'samples.txt').read_text().split() if re.match(r'^[a-z]{2}\d+[a-f]$', n)]
mid = mido.MidiFile(ticks_per_beat=480)
tr = mido.MidiTrack()
mid.tracks.append(tr)
tr.append(mido.MetaMessage('set_tempo', tempo=500000))  # 1 拍 = 0.5 秒 → 960 tick/秒
for ch, code in enumerate(INST):
    tr.append(mido.Message('program_change', channel=ch, program=INST[code][0], time=0))
    tr.append(mido.Message('control_change', channel=ch, control=7, value=110, time=0))
    tr.append(mido.Message('control_change', channel=ch, control=91, value=0, time=0))
    tr.append(mido.Message('control_change', channel=ch, control=93, value=0, time=0))
tps = 960
plan, t, now = [], 0.5, 0
for n in names:
    code, m, k = re.match(r'^([a-z]{2})(\d+)([a-f])$', n).groups()
    ch, hold = list(INST).index(code), DUR['abcdef'.index(k)]
    on, off = round(t * tps), round((t + hold) * tps)
    tr.append(mido.Message('note_on', channel=ch, note=int(m), velocity=100, time=on - now))
    tr.append(mido.Message('note_off', channel=ch, note=int(m), velocity=0, time=off - on))
    now = off
    plan.append((n, on / tps, hold + INST[code][2], INST[code][1]))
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
peak = 0
for n, st, ln, gain in plan:
    s = a[int(st * RATE): int((st + ln) * RATE)] * gain
    # 弦やオルガンは立ち上がりが遅いので、音量が出始める手前から使う (叩いた瞬間に鳴るように)
    head = np.convolve(np.abs(s[:int(0.4 * RATE)]), np.ones(48) / 48, 'same')
    cut = max(0, int(np.argmax(head > 0.3 * head.max())) - int(0.004 * RATE))
    s = s[cut:].copy()
    fade = min(len(s), int(0.08 * RATE))
    s[len(s) - fade:] *= np.linspace(1, 0, fade)
    s[:32] *= np.linspace(0, 1, 32)
    peak = max(peak, float(np.abs(s).max()))
    with wave.open(str(ROOT / 'bms' / f'{n}.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes((np.clip(s, -1, 1) * 32767).astype(np.int16).tobytes())
print(len(plan), 'samples, peak', round(peak, 3))
