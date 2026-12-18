#!/usr/bin/env python3
"""tools/samples.txt に並んだピアノのキー音 (p<強さ0-6><長さa-d><MIDI番号>) を Salamander Grand Piano の音から作る。
使い方: python3 tools/make_samples.py <salamander mp3 のフォルダ>

強さ: 0=pp … 3=mf … 6=ff (約 2.5dB 刻み)。弱いほど音量を下げ、高音をこもらせる (ピアノは弱く弾くと柔らかい音になる)
長さ: a=0.35 秒 b=1.0 秒 c=2.2 秒 で鍵盤を離したように止める (ダンパー)。d は自然に減衰するまで
"""
import re, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
from paths import key_path  # キー音の置き場所 (bms/keys/<楽器>/)
src = Path(sys.argv[1])
NAMES = {0: 'C', 3: 'Ds', 6: 'Fs', 9: 'A'}
have = {}
for o in range(0, 9):
    for pc, n in NAMES.items():
        f = src / f'{n}{o}.mp3'
        if f.exists():
            have[12 * (o + 1) + pc] = f
GAIN = [0.3, 0.37, 0.45, 0.55, 0.67, 0.8, 0.95]  # midi_songs.LAYERS と同じ
LOWPASS = [2000, 2600, 3400, 4500, 6000, 8500, None]
LEN = {'a': 0.35, 'b': 1.0, 'c': 2.2}
for name in (ROOT / 'tools' / 'samples.txt').read_text().split():
    m = re.match(r'^p(\d)([a-d])(\d+)$', name)
    if not m:
        continue  # ピアノ以外は make_gm_samples.py
    lay, cls, t = int(m.group(1)), m.group(2), int(m.group(3))
    s = min(have, key=lambda k: abs(k - t))
    r = 2 ** ((t - s) / 12)
    natural = max(1.5, min(3.2, 3.6 - (t - 40) * 0.04))
    dur, fade = (min(LEN[cls], natural), 0.12) if cls in LEN else (natural, 0.5)
    af = (f'silenceremove=start_periods=1:start_threshold=-55dB,asetrate={44100 * r:.3f},aresample=24000,'
          f'atrim=0:{dur + fade:.2f},afade=t=out:st={dur:.2f}:d={fade:.2f},volume={GAIN[lay] * 1.1:.3f}')
    if LOWPASS[lay]:
        af += f',lowpass=f={LOWPASS[lay]}'
    key_path(name).parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(have[s]), '-af', af, '-ac', '1', '-c:a', 'flac', '-compression_level', '8',
                    str(key_path(name))], check=True)
print('ok')
