#!/usr/bin/env python3
"""tools/samples.txt に並んだピアノのキー音 (p<強さ0-6><長さa-d><MIDI番号>) を Salamander Grand Piano の音から作る。
使い方: python3 tools/make_samples.py <Salamander の mp3 のフォルダ>

強さ: 0=pp … 3=mf … 6=ff (約 2.5dB 刻み)。弱いほど音量を下げ、高音をこもらせる (ピアノは弱く弾くと柔らかい音になる)
長さ: a=0.35 秒 b=1.0 秒 c=2.2 秒 で鍵盤を離したように止める (ダンパー)。d は自然に減衰するまで
"""
import argparse
import subprocess
from pathlib import Path

from keysounds import PIANO_LAYERS, PIANO_LENGTHS, parse  # キー音の決まり
from paths import ROOT, key_path  # キー音の置き場所 (bms/keys/<楽器>/)

NAMES = {0: 'C', 3: 'Ds', 6: 'Fs', 9: 'A'}  # Salamander の録音がある音 (各オクターブの C・D#・F#・A)
LOWPASS = [2000, 2600, 3400, 4500, 6000, 8500, None]  # 強さの段ごとの高音のこもらせ方 (弱いほど柔らかい音)


def recordings(src):
    """Salamander の mp3 → {MIDI 番号: ファイル}"""
    have = {}
    for o in range(0, 9):
        for pc, n in NAMES.items():
            f = src / f'{n}{o}.mp3'
            if f.exists():
                have[12 * (o + 1) + pc] = f
    return have


def make(name, have):
    """ピアノのキー音を 1 つ作る: 一番近い録音の高さをずらし、長さで止め、強さの段で音量と音色を変える"""
    k = parse(name)
    lay, cls, t = k['layer'], k['length'], k['midi']
    s = min(have, key=lambda k: abs(k - t))
    r = 2 ** ((t - s) / 12)
    natural = max(1.5, min(3.2, 3.6 - (t - 40) * 0.04))
    dur, fade = (min(PIANO_LENGTHS[cls], natural), 0.12) if cls in PIANO_LENGTHS else (natural, 0.5)
    af = (f'silenceremove=start_periods=1:start_threshold=-55dB,asetrate={44100 * r:.3f},aresample=24000,'
          f'atrim=0:{dur + fade:.2f},afade=t=out:st={dur:.2f}:d={fade:.2f},volume={PIANO_LAYERS[lay] * 1.1:.3f}')
    if LOWPASS[lay]:
        af += f',lowpass=f={LOWPASS[lay]}'
    key_path(name).parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(have[s]), '-af', af, '-ac', '1', '-c:a', 'flac', '-compression_level', '8',
                    str(key_path(name))], check=True)


def main():
    ap = argparse.ArgumentParser(description='ピアノのキー音を Salamander Grand Piano の録音から作る (tools/samples.txt のもの)')
    ap.add_argument('src', type=Path, help='Salamander の mp3 のフォルダ')
    a = ap.parse_args()
    have = recordings(a.src)
    for name in (ROOT / 'tools' / 'samples.txt').read_text().split():
        if parse(name)['inst'] == 'pf':  # ピアノ以外は make_gm_samples.py
            make(name, have)
    print('ok')


if __name__ == '__main__':
    main()
