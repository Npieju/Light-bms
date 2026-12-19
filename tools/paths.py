"""ファイルの置き場所の決まり (ツールはここから場所を得る)。

bms/<曲id>/<曲id>_<種類>.bms|bme|pms   譜面。ファイル名はゲームの中で譜面の key (記録・選曲・評価に使う) なので変えない
bms/keys/<楽器>/<キー音>.flac          キー音 (全曲で共通)。楽器はピアノが pf、ほかは名前の頭 2 文字 (vn, vc, fl …)
data/                                  ゲームが読むデータ (catalog.json, folders.json, index.json, bgm.json)
tools/ly/<曲>/、tools/midi/<曲id>.mid  元の楽譜と、そこから作った演奏用の MIDI

譜面の #WAV は譜面のフォルダからの相対パス (../keys/<楽器>/<キー音>.flac)。
"""
from pathlib import Path

import keysounds

ROOT = Path(__file__).resolve().parent.parent
BMS = ROOT / 'bms'
KEYS = BMS / 'keys'
DATA = ROOT / 'data'
LY = ROOT / 'tools' / 'ly'  # 元の楽譜 (Mutopia の LilyPond ソース) と、曲ごとの楽譜の場所 (sources.json)
MIDI = ROOT / 'tools' / 'midi'  # 楽譜から作った演奏用の MIDI (render_ly.py が作り、midi_songs.py が読む)


def chart_path(song, chart):
    """曲 id と譜面のファイル名 → 譜面のファイルの場所"""
    return BMS / song / chart


def key_inst(name):
    """キー音の名前 (拡張子なし) → 楽器のフォルダ名 (名前の決まりは keysounds.py)"""
    return keysounds.parse(name)['inst']


def key_path(name):
    """キー音の名前 (拡張子なし) → FLAC の場所"""
    return KEYS / key_inst(name) / f'{name}.flac'


def key_ref(name):
    """キー音の名前 (拡張子なし) → 譜面の #WAV に書く相対パス"""
    return f'../keys/{key_inst(name)}/{name}.flac'


def key_name(ref):
    """#WAV に書かれたパス → キー音の名前 (拡張子なし)"""
    return ref.replace('\\', '/').rsplit('/', 1)[-1].rsplit('.', 1)[0]


def all_charts():
    """いまある譜面のファイル (bms/<曲id>/ の .bms .bme .pms)。曲 id は置き場所のフォルダ名 (p.parent.name)"""
    return sorted(p for p in BMS.glob('*/*') if p.suffix in ('.bms', '.bme', '.pms') and p.parent.name != 'keys')
