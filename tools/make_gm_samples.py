#!/usr/bin/env python3
"""tools/samples.txt のうちピアノ以外のキー音 (名前の決まりは keysounds.py) を
GM サウンドフォントで鳴らして作る。要 fluidsynth と FluidR3_GM.sf2 (MIT ライセンス)。
使い方: python3 tools/make_gm_samples.py [--sf2 サウンドフォント] [--out-dir 書き出す先 (既定 bms/keys)]

全部の音を 1 本の MIDI に並べてまとめて鳴らし、音ごとに切り出す。
"""
import argparse
import subprocess
import tempfile
import wave
from pathlib import Path

import mido
import numpy as np

from keysounds import GM_LENGTHS, parse  # キー音の決まり
from paths import KEYS, ROOT  # キー音の置き場所 (bms/keys/<楽器>/)
SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'  # 既定のサウンドフォント (--sf2 で替えられる)
RATE = 24000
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

VEL = [58, 84, 112]  # 強さ 0=p 1=mf 2=f (GM 音源は強さで音色も変わる)
TPS = 960  # MIDI の 1 秒あたりの tick (1 拍 = 0.5 秒、480 tick/拍)


def make_midi(names):
    """全部の音を 1 本の MIDI に間をあけて並べる。返す値: (MIDI, [(名前, 鳴り始めの秒, 切り出す長さ, 楽器), …])"""
    mid = mido.MidiFile(ticks_per_beat=480)
    tr = mido.MidiTrack()
    mid.tracks.append(tr)
    tr.append(mido.MetaMessage('set_tempo', tempo=500000))  # 1 拍 = 0.5 秒 → 960 tick/秒
    for code, ch in CHANNEL.items():
        tr.append(mido.Message('program_change', channel=ch, program=INST[code][0], time=0))
        tr.append(mido.Message('control_change', channel=ch, control=7, value=110, time=0))
        tr.append(mido.Message('control_change', channel=ch, control=91, value=0, time=0))
        tr.append(mido.Message('control_change', channel=ch, control=93, value=0, time=0))
    plan, t, now = [], 0.5, 0
    for n in names:
        k = parse(n)
        code, m, v = k['inst'], k['midi'], k['layer']
        ch, hold = CHANNEL[code], GM_LENGTHS[k['length']]
        on, off = round(t * TPS), round((t + hold) * TPS)
        tr.append(mido.Message('program_change', channel=ch, program=INST[code][0], time=on - now))
        now = on
        tr.append(mido.Message('note_on', channel=ch, note=m, velocity=VEL[v], time=on - now))
        tr.append(mido.Message('note_off', channel=ch, note=m, velocity=0, time=off - on))
        now = off
        # 余韻は短い音ほど短く (速いパッセージで前の音が次の音に長くかぶらないように)
        plan.append((n, on / TPS, hold + min(INST[code][2], max(0.04, hold * 0.5)), code))
        t += hold + GAP
    return mid, plan


def render(mid, sf2):
    """MIDI をサウンドフォントで鳴らす。返す値: モノラルの音 (-1〜1)"""
    with tempfile.TemporaryDirectory() as d:
        mp, wp = Path(d) / 'all.mid', Path(d) / 'all.wav'
        mid.save(mp)
        subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.6', '-r', str(RATE),
                        '-F', str(wp), sf2, str(mp)], check=True)
        with wave.open(str(wp)) as w:
            assert w.getframerate() == RATE and w.getsampwidth() == 2
            a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32)
            return a.reshape(-1, w.getnchannels()).mean(axis=1) / 32768


def is_short(name):
    return parse(name)['length'] == 'e'


def gains(a, plan):
    """楽器ごとの音量 (GAIN) と、ごく短い音 (e) の音量の上げ方 (EGAIN)"""
    rms = {}
    for n, st, ln, code in plan:
        if is_short(n):  # 音量の基準はふつうの長さの音で測る (ごく短い音は 0.3 秒のうちに消えるので入れない)
            continue
        x = a[int(st * RATE): int((st + 0.3) * RATE)]
        rms.setdefault(code, []).append(float(np.sqrt((x ** 2).mean())) + 1e-6)
    gain = {c: g if g is not None else TARGET / float(np.median(rms[c])) for c, (_, g, _) in INST.items() if c in rms}
    # ごく短い音 (e) は弓や息の立ち上がりの途中で切れて弱くなるので、同じ楽器のふつうの音の鳴り始めた後
    # (0.1〜0.3 秒) の大きさにそろえる (速いパッセージの音が小さく遠くならないように)
    egain = {}
    for c in gain:
        on = [float(np.sqrt((a[int((st + .1) * RATE):int((st + .3) * RATE)] ** 2).mean())) for n, st, ln, cd in plan if cd == c and not is_short(n)]
        sh = [float(np.sqrt((a[int(st * RATE):int((st + .09) * RATE)] ** 2).mean())) + 1e-6 for n, st, ln, cd in plan if cd == c and is_short(n)]
        egain[c] = min(3.0, max(1.0, float(np.median(on)) / float(np.median(sh)))) if on and sh else 1.0
    return gain, egain


def write_samples(a, plan, gain, egain, out_dir):
    """音を切り出して FLAC に書く (out_dir/<楽器>/<名前>.flac)。返す値: 一番大きい振幅"""
    peak = 0
    for n, st, ln, code in plan:
        s = a[int(st * RATE): int((st + ln) * RATE)] * gain[code] * (egain[code] if is_short(n) else 1)
        # 弦やオルガンは立ち上がりが遅いので、音量が出始める手前から使う (叩いた瞬間に鳴るように)
        head = np.convolve(np.abs(s[:int(0.4 * RATE)]), np.ones(48) / 48, 'same')
        cut = max(0, int(np.argmax(head > 0.15 * head.max())) - int(0.006 * RATE))
        s = s[cut:].copy()
        fade = min(len(s), int(min(0.08, ln * 0.4) * RATE))
        s[len(s) - fade:] *= np.linspace(1, 0, fade)
        fi = int(0.005 * RATE)  # 切り口でプチッと鳴らないよう 5ms かけて立ち上げる
        s[:fi] *= np.linspace(0, 1, fi) ** 2
        peak = max(peak, float(np.abs(s).max()))
        pcm = (np.clip(s, -1, 1) * 32767).astype(np.int16).tobytes()
        dest = out_dir / code / f'{n}.flac'
        dest.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                        '-c:a', 'flac', '-compression_level', '8', str(dest)], input=pcm, check=True)
    return peak


def main():
    ap = argparse.ArgumentParser(description='ピアノ以外のキー音を GM サウンドフォントで作る (tools/samples.txt のもの)')
    ap.add_argument('--sf2', default=SF2, help=f'サウンドフォント (既定 {SF2})')
    ap.add_argument('--out-dir', type=Path, default=KEYS, help='書き出す先 (既定 bms/keys)')
    a = ap.parse_args()
    names = [n for n in (ROOT / 'tools' / 'samples.txt').read_text().split() if parse(n)['inst'] != 'pf']
    mid, plan = make_midi(names)
    sound = render(mid, a.sf2)
    gain, egain = gains(sound, plan)
    print('e gain', {c: round(g, 2) for c, g in egain.items() if g > 1})
    print({c: round(g, 2) for c, g in gain.items()})
    peak = write_samples(sound, plan, gain, egain, a.out_dir)
    print(len(plan), 'samples, peak', round(peak, 3))


if __name__ == '__main__':
    main()
