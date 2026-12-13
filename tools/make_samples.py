#!/usr/bin/env python3
"""tools/samples.txt に並んだピアノのキー音 (f/h/m/a + MIDI番号) を Salamander Grand Piano の音から作る。
使い方: python3 tools/make_samples.py <salamander mp3 のフォルダ>
f=メロディ(フル), h=右手ハモり(やや弱め), m=左手バス(やや弱め), a=左手伴奏(弱く、こもらせる)
"""
import subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
src = Path(sys.argv[1])
NAMES = {0: 'C', 3: 'Ds', 6: 'Fs', 9: 'A'}
have = {}
for o in range(1, 8):
    for pc, n in NAMES.items():
        f = src / f'{n}{o}.mp3'
        if f.exists():
            have[12 * (o + 1) + pc] = f
LAYER = {'f': (1.0, None), 'h': (0.62, 6000), 'm': (0.62, 4000), 'a': (0.4, 3000)}
import re
for name in (ROOT / 'tools' / 'samples.txt').read_text().split():
    if not re.match(r'^[fhma]\d+$', name):
        continue  # ピアノ以外は make_gm_samples.py
    layer, t = name[0], int(name[1:])
    s = min(have, key=lambda k: abs(k - t))
    r = 2 ** ((t - s) / 12)
    dur = max(1.3, min(3.0, 3.0 - (t - 40) * 0.04))
    gain, lp = LAYER[layer]
    af = (f'silenceremove=start_periods=1:start_threshold=-55dB,asetrate={44100 * r:.3f},aresample=24000,'
          f'atrim=0:{dur:.2f},afade=t=out:st={dur - 0.45:.2f}:d=0.45,volume={gain}')
    if lp:
        af += f',lowpass=f={lp}'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(have[s]), '-af', af, '-ac', '1', '-c:a', 'pcm_s16le',
                    str(ROOT / 'bms' / f'{name}.wav')], check=True)
print('ok')
