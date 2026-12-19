"""キー音の決まり (名前の付け方、強さと長さの段)。譜面を作る道具とキー音を作る道具が、ここから同じ値を読む。

名前:
  ピアノ       p<強さ 0-6><長さ a-d><MIDI 番号>          例 p4c60  (Salamander Grand Piano から作る: make_samples.py)
  ほかの楽器   <楽器 2 文字><MIDI 番号><長さ a-e><強さ 0-2>  例 vn72b1 (GM 音源から作る: make_gm_samples.py)
楽器の 2 文字は songs.py の説明を参照。置き場所は paths.py (bms/keys/<楽器>/<名前>.flac)。
"""
import re

# ピアノの強さ: 7 段 (pp … ff)。値は音量の比 (譜面の強さに一番近い段を選び、その音量でキー音を作る)
PIANO_LAYERS = [0.3, 0.37, 0.45, 0.55, 0.67, 0.8, 0.95]
# ピアノの長さ: 鍵盤を離したように止める秒数。d は自然に減衰するまで
PIANO_LENGTHS = {'a': 0.35, 'b': 1.0, 'c': 2.2}
# ほかの楽器の長さ: 秒数。e はごく短い音 (単音楽器の速いパッセージ)
GM_LENGTHS = {'a': 0.25, 'b': 0.8, 'c': 2.4, 'd': 4.8, 'e': 0.09}
GM_SHORT = 0.16  # 単音楽器で、次の音までがこれ以下なら e (ごく短い音) にする
# ほかの楽器の強さ: 3 段 (0=p 1=mf 2=f)。ピアノの 7 段からの対応
GM_LAYER_OF_PIANO_LAYER = (0, 0, 1, 1, 1, 2, 2)
# 一度に 1 音しか出せない楽器: 次の音が始まる前にキー音が鳴り終わるよう、次の音までの間隔で長さを選ぶ
# (速いパッセージで前の音の余韻が次々に重なって濁らないように)
MONO = {'vn', 'va', 'vc', 'cb', 'fl', 'ob', 'cl', 'bn', 'hr', 'tp', 'tb', 'vo'}
# 楽器の並び (キー音の一覧を並べる順)
INSTRUMENTS = ['pf', 'vn', 'va', 'vc', 'cb', 'st', 'og', 'fl', 'ob', 'cl', 'bn', 'hr', 'tp', 'tb', 'ti', 'gt', 'hp', 'vo']

PIANO_NAME = re.compile(r'p(\d)([a-d])(\d+)$')
GM_NAME = re.compile(r'([a-z]{2})(\d+)([a-e])(\d)$')


def piano_name(layer, length, midi):
    return f'p{layer}{length}{midi}'


def gm_name(inst, midi, length, layer):
    return f'{inst}{midi}{length}{layer}'


def parse(name):
    """キー音の名前 → {inst, midi, length, layer} (ピアノの inst は 'pf')"""
    m = PIANO_NAME.match(name)
    if m:
        return {'inst': 'pf', 'midi': int(m.group(3)), 'length': m.group(2), 'layer': int(m.group(1))}
    m = GM_NAME.match(name)
    if m:
        return {'inst': m.group(1), 'midi': int(m.group(2)), 'length': m.group(3), 'layer': int(m.group(4))}
    raise ValueError(f'キー音の名前ではない: {name}')
