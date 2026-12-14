"""Mutopia Project の MIDI (tools/midi/*.mid) から曲を組み立てる。

音は楽譜どおり (MIDI の音をそのまま使う)。曲ごとに決めるのは
  - 使う範囲 (segs: 元の MIDI の 4 分音符単位の区間、小節線で切ってつなぐ)
  - テンポ (tempo: 元の位置 → BPM)
  - トラックの役割と楽器 (tracks)
  - 難易度ごとに叩く声部 (take)
だけ。

トラックの役割:
  R  旋律のトラック (同時に鳴る音の一番上 = mel、ほか = mel2)
  L  低音のトラック (一番下 = bass、ほか = acc)
  M  内声 (全部 mel2)
  A  伴奏 (全部 acc)
  P  ペダル (全部 bass)
楽器: pf = ピアノ (Salamander)、ほかは GM 音源で作るキー音
  vn = ヴァイオリン (ソロ)、st = 弦楽合奏、vc = チェロ、og = パイプオルガン
"""
from fractions import Fraction as F
from pathlib import Path

import mido

MIDI_DIR = Path(__file__).resolve().parent / 'midi'
PRIO = {'mel': 0, 'bass': 1, 'mel2': 2, 'acc': 3}


def read_notes(path):
    m = mido.MidiFile(path)
    tpb = m.ticks_per_beat
    out = []
    for ti, tr in enumerate(m.tracks):
        t, on = 0, {}
        for x in tr:
            t += x.time
            if x.type == 'note_on' and x.velocity > 0:
                on.setdefault((x.channel, x.note), []).append(t)
            elif x.type in ('note_off', 'note_on'):
                st = on.get((x.channel, x.note))
                if st:
                    s = st.pop(0)
                    out.append((F(s, tpb), F(max(t - s, 1), tpb), x.note, ti))
    return out


class MidiSong:
    def __init__(self, id, title, artist, sub, file, segs, tempo, tracks, meas, pick=0,
                 charts='NHA', take=None, source=''):
        self.__dict__.update(id=id, title=title, artist=artist, sub=sub, meas=F(meas), pick=F(pick),
                             charts=charts, take=take or {}, source=source)
        raw = read_notes(MIDI_DIR / file)
        # 区間をつなぐ
        ev, off, tmp = [], F(0), []
        tempo = sorted((F(q), b) for q, b in tempo)
        for a, b in segs:
            a, b = F(a), F(b)
            cur = [v for q, v in tempo if q <= a][-1]
            tmp.append((off, cur))
            tmp += [(q - a + off, v) for q, v in tempo if a < q < b]
            for q, d, m, ti in raw:
                if a <= q < b and ti in tracks:
                    last = b == F(segs[-1][1])
                    ev.append(dict(q=q - a + off, d=d if last else min(d, b - q), m=m, tr=ti))
            off += b - a
        self.length = off
        # 同じ時刻に同じ BPM が並ばないよう整理
        self.tempo = []
        for q, v in tmp:
            if self.tempo and self.tempo[-1][0] == q:
                self.tempo[-1] = (q, v)
            elif not self.tempo or self.tempo[-1][1] != v:
                self.tempo.append((q, v))
        self.bpm = self.tempo[0][1]
        # 声部を決める
        groups = {}
        for e in ev:
            groups.setdefault((e['tr'], e['q']), []).append(e)
        for (ti, q), g in groups.items():
            role, inst = tracks[ti]
            g.sort(key=lambda e: e['m'])
            for i, e in enumerate(g):
                e['i'] = inst
                if role == 'R':
                    e['v'] = 'mel' if i == len(g) - 1 else 'mel2'
                elif role == 'L':
                    e['v'] = 'bass' if i == 0 else 'acc'
                elif role == 'M':
                    e['v'] = 'mel2'
                elif role == 'P':
                    e['v'] = 'bass'
                else:
                    e['v'] = 'acc'
        # 同じ時刻・同じ高さの重複 (ユニゾン) は優先度の高い声部だけ残す
        best = {}
        for e in ev:
            k = (e['q'], e['m'])
            if k not in best or PRIO[e['v']] < PRIO[best[k]['v']]:
                best[k] = e
        self.ev = sorted(best.values(), key=lambda e: (e['q'], e['m']))


# 4 分音符単位の位置。小節番号は MIDI の頭から数えたもの
SONGS = [
    MidiSong('turkish', 'トルコ行進曲', 'W.A.モーツァルト', 'ピアノ・ソナタ第11番 イ長調 K.331 第3楽章',
             'turkish.mid', segs=[(0, 256)], tempo=[(0, 132)], meas=2, pick=1,
             tracks={1: ('R', 'pf'), 2: ('L', 'pf')},
             source='Mutopia #108 (Rune Zedeler, Chris Sawer) Public Domain'),
    MidiSong('minute', '子犬のワルツ', 'F.ショパン', 'ワルツ 第6番 変ニ長調 Op.64-1',
             'minute.mid', segs=[(0, 420)], tempo=[(0, 236)], meas=3,
             tracks={1: ('R', 'pf'), 2: ('L', 'pf')},
             take={'H': {'mel': 0.12, 'bass': (0.3, 3)}, 'h': {'mel': 0.12, 'bass': (0.4, 3)}},
             source='Mutopia #483 (Magnus Lewis-Smith) Public Domain'),
    # 冒頭 1〜40 小節 → コーダ 119〜138 小節 (115〜118 小節は 37〜40 小節と同じなので自然につながる)
    MidiSong('fantaisie', '幻想即興曲', 'F.ショパン', '即興曲 第4番 嬰ハ短調 Op.66（中間部を省略）',
             'fantaisie.mid', segs=[(0, 160), (472, 552)], tempo=[(0, 160), (540, 112)], meas=4,
             tracks={1: ('R', 'pf'), 2: ('L', 'pf')},
             source='Mutopia #1693 (Guy D. Lederfein) Public Domain'),
    MidiSong('revolution', '革命のエチュード', 'F.ショパン', '練習曲 ハ短調 Op.10-12',
             'revolutionary.mid', segs=[(0, 336)], tempo=[(0, 150)], meas=4,
             tracks={1: ('R', 'pf'), 2: ('L', 'pf')},
             take={'N': {'mel': 0.25, 'bass': (0.3, 1)}, 'H': {'mel': 0.12, 'bass': (0.15, F(1, 2))},
                   'n': {'mel': 0.3, 'bass': (0.4, 1)}, 'h': {'mel': 0.12, 'bass': (0.15, F(1, 2))}},
             source='Mutopia #743 (Roland Goretzki) Public Domain'),
    # 提示部 1〜64 小節 → 終結部 186〜201 小節
    MidiSong('moonlight', '月光 第3楽章', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第14番 嬰ハ短調 Op.27-2 第3楽章（展開部・再現部を省略）',
             'moonlight3.mid', segs=[(0, 256), (740, 804)], tempo=[(0, 164), (752, 60), (760, 164)], meas=4,
             tracks={1: ('R', 'pf'), 2: ('L', 'pf')},
             source='Mutopia #276 (Stewart Holmes) CC BY-SA 2.5'),
    MidiSong('winter', '四季「冬」第1楽章', 'A.ヴィヴァルディ', 'ヴァイオリン協奏曲 ヘ短調 RV297 Op.8-4 第1楽章',
             'winter1.mid', segs=[(0, 252)], tempo=[(0, 116)], meas=4,
             tracks={1: ('R', 'vn'), 2: ('A', 'st'), 3: ('A', 'st'), 4: ('A', 'st'), 5: ('L', 'vc')},
             source='Mutopia #351 CC BY-SA 3.0'),
    MidiSong('summer', '四季「夏」第3楽章', 'A.ヴィヴァルディ', 'ヴァイオリン協奏曲 ト短調 RV315 Op.8-2 第3楽章',
             'summer3.mid', segs=[(0, 390)], tempo=[(0, 150)], meas=3,
             tracks={1: ('R', 'vn'), 2: ('A', 'st'), 3: ('A', 'st'), 4: ('A', 'st'), 5: ('L', 'vc')},
             source='Mutopia #336 CC BY-SA 3.0'),
    # 主題と第1〜5変奏 → 第11変奏とフィナーレ
    MidiSong('caprice24', 'カプリース第24番', 'N.パガニーニ', '24のカプリース Op.1 より（第6〜10変奏を省略）',
             'caprice24.mid', segs=[(0, 192), (350, 410)], tempo=[(0, 112)], meas=2,
             tracks={1: ('R', 'vn')},
             source='Mutopia #2000 (Samuel Rummel) CC BY-SA 4.0'),
    # トッカータ部分 (フーガの手前まで)
    MidiSong('toccata', 'トッカータとフーガ ニ短調', 'J.S.バッハ', 'BWV 565 より トッカータ',
             'toccata.mid', segs=[(0, 120)], tempo=[(0, 58), (12, 84), (44, 76), (112, 56)], meas=4,
             tracks={1: ('R', 'og'), 2: ('M', 'og'), 3: ('P', 'og')},
             source='Mutopia #1780 Public Domain'),
]
