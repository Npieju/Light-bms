"""楽譜 (tools/midi/*.mid, tools/render_ly.py で Mutopia の LilyPond ソースから作ったもの) から曲を組み立て、
演奏の表情を付ける。収録曲の一覧は songs.py。

音は楽譜どおり。曲ごとの指定 (区間・テンポ・パートの役割と楽器・ペダル) の意味は songs.py に書いてある。

表情 (楽譜の強弱が足りないところを、演奏でよく使われる規則で補う):
  強弱  楽譜の強弱 × 声部 (旋律 > 内声・バス > 伴奏) × 拍 (小節の頭を強く、裏拍を弱く)
        × 旋律の上下 (高い音ほど強く) × 音域の流れ (高い音域の部分ほど強く)
        × フレーズの抑揚 (区切りから区切りまでの間で、山に向かって膨らみ、終わりで引く) → 7 段階のキー音
  テンポ  曲の終わりの 2 小節でだんだん遅く (rit.)。フレーズの区切り (旋律の長い音・休み・区間のつなぎ目)
        の手前で少しだけ遅く
  長さ  楽譜のスタッカートなどは LilyPond の articulate で長さに反映済み。ピアノはペダル (楽譜の記号か、
        次のバスまで) で響かせる
"""
from fractions import Fraction as F
from statistics import median
import bisect, math, re

import mido

from keysounds import PIANO_LAYERS  # ピアノのキー音の強さの段 (音量の比)

from paths import MIDI as MIDI_DIR  # 楽譜から作った演奏用の MIDI (tools/midi/)
PRIO = {'mel': 0, 'bass': 1, 'mel2': 2, 'acc': 3}
VOICE_GAIN = {'mel': 1.0, 'mel2': 0.85, 'bass': 0.88, 'acc': 0.72}
# キー音の強さの段階 (相対音量、約 2.5dB 刻み)。0=pp … 3=mf … 6=ff


def read_midi(path):
    m = mido.MidiFile(path)
    tpb = m.ticks_per_beat
    notes, pedal, tempo = [], [], []
    for ti, tr in enumerate(m.tracks):
        t, on = 0, {}
        for x in tr:
            t += x.time
            if x.type == 'set_tempo':
                tempo.append((F(t, tpb), round(mido.tempo2bpm(x.tempo), 2)))
            if x.type == 'note_on' and x.velocity > 0:
                on.setdefault((x.channel, x.note), []).append((t, x.velocity))
            elif x.type in ('note_off', 'note_on'):
                st = on.get((x.channel, x.note))
                if st:
                    s, v = st.pop(0)
                    notes.append((F(s, tpb), F(max(t - s, 1), tpb), x.note, ti, v))
            elif x.type == 'control_change' and x.control == 64:
                pedal.append((F(t, tpb), x.value >= 64))
    pedal.sort()
    return notes, pedal, sorted(set(tempo))


class MidiSong:
    def __init__(self, id, title, artist, sub, segs, tempo, tracks, meas, pick=0, pedal='none',
                 charts='NHA', take=None, source='', gain=1.0):
        self.__dict__.update(id=id, title=title, artist=artist, sub=sub, meas=F(meas), pick=F(pick),
                             charts=charts, take=take or {}, source=source, gain=gain)
        self.tracks = tracks
        raw, rawped, midtempo = read_midi(MIDI_DIR / f'{id}.mid')
        if segs is None:  # 全曲 (最後の音の終わりを小節の区切りまで伸ばす)
            last = max(q + d for q, d, m, ti, v in raw if ti in tracks)
            n = -(-(last - F(pick)) // F(meas))
            segs = [(0, F(pick) + n * F(meas))]
        segs = [(F(s[0]), F(s[1]), F(s[2]) if len(s) > 2 else F(meas)) for s in segs]
        if tempo == 'midi':  # 楽譜に書かれたテンポの変化をそのまま使う
            tempo = midtempo or [(0, 120)]
        tempo = sorted((F(t[0]), t[1], t[2] if len(t) > 2 else None) for t in tempo)
        if pedal == 'auto':  # 楽譜にペダル記号があればそれを、無ければ次のバスまで響かせる
            pedal = 'midi' if rawped else 'harm'

        # ---- 区間をつなぐ (小節の区切りも区間ごとの拍子で作る)
        ev, off, tmp, bars, ped = [], F(0), [], [], []
        for si, (a, b, ms) in enumerate(segs):
            last = si == len(segs) - 1
            cur = [t for t in tempo if t[0] <= a][-1]
            tmp.append((off, cur[1], cur[2]))
            tmp += [(q - a + off, v, r) for q, v, r in tempo if a < q < b]
            x = off + (self.pick if si == 0 else 0)
            if si == 0 and self.pick:
                bars.append(F(0))
            while x < off + (b - a):
                bars.append(x); x += ms
            for q, d, m, ti, v in raw:
                if a <= q < b and ti in tracks:
                    ev.append(dict(q=q - a + off, d=d if last else min(d, b - q), m=m, tr=ti, vel=v))
            # ペダル: 区間の頭で踏んでいたかを引き継ぎ、区間の終わりで離す
            down = False
            for q, dn in rawped:
                if q <= a:
                    down = dn
            ped.append((off, down))
            ped += [(q - a + off, dn) for q, dn in rawped if a < q < b]
            ped.append((off + b - a, False))
            off += b - a
        self.length = off
        self.bars = bars
        # テンポ (ramp は次の指定まで 1 拍ごとに少しずつ変える)
        base = []
        for i, (q, v, r) in enumerate(tmp):
            nq = tmp[i + 1][0] if i + 1 < len(tmp) else off
            if r is None or nq <= q:
                base.append((q, v))
            else:
                n = int(nq - q)
                base += [(q + k, v + (r - v) * k / n) for k in range(n)]
        self.base_tempo = base

        # ---- 声部
        # X: 旋律を受け持つ楽器 (オーケストラ)。その瞬間に X のトラックで一番強い音 (同じなら高い音) を旋律にする
        pool = {}
        for e in ev:
            if tracks[e['tr']][0] == 'X':
                e['i'] = tracks[e['tr']][1]
                pool.setdefault(e['q'], []).append(e)
        for q, g in pool.items():
            top = max(g, key=lambda e: (e['vel'], e['m']))
            for e in g:
                e['v'] = 'mel' if e is top else 'mel2'
        groups = {}
        for e in ev:
            if tracks[e['tr']][0] != 'X':
                groups.setdefault((e['tr'], e['q']), []).append(e)
        for (ti, q), g in groups.items():
            role, inst = tracks[ti]
            g.sort(key=lambda e: e['m'])
            for i, e in enumerate(g):
                e['i'] = inst
                e['v'] = {'R': 'mel' if i == len(g) - 1 else 'mel2', 'L': 'bass' if i == 0 else 'acc',
                          'M': 'mel2', 'P': 'bass'}.get(role, 'acc')
        best = {}
        for e in ev:  # ユニゾンの重複は優先度の高い声部だけ残す
            k = (e['q'], e['m'])
            if k not in best or PRIO[e['v']] < PRIO[best[k]['v']]:
                best[k] = e
        self.ev = sorted(best.values(), key=lambda e: (e['q'], e['m']))
        self._ornaments()

        self.cad = self._cadences()
        self.phr = self._phrases()
        self._dynamics()
        self.tempo = self._tempo()
        self._sustain(pedal, ped)
        self.bpm = round(self.tempo[0][1], 2)

    # ------------------------------------------------------------ 装飾音
    def sec_per_beat(self, q):
        v = self.base_tempo[0][1]
        for bq, bv in self.base_tempo:
            if bq > q:
                break
            v = bv
        return 60 / v

    def _ornaments(self):
        """LilyPond の articulate はトリルを 64 分音符などで演奏に変えるので、速い曲では 1 秒に 30〜80 回の
        入れ替わりになり、楽器の音に聞こえない (弦は特に)。トリルは 1 秒 12 回以下の細かさに直す。
        前打音や分散和音 (次の音の 45ms 未満前に鳴る音) は音は残し、譜面では叩かない音にする"""
        by = {}
        for e in self.ev:
            by.setdefault(e['tr'], []).append(e)
        out = []
        for tr, ns in by.items():
            ns.sort(key=lambda e: (e['q'], e['m']))
            i = 0
            while i < len(ns):
                j = i
                while (j + 1 < len(ns) and 0 < ns[j + 1]['q'] - ns[j]['q'] <= F(1, 12)
                       and ns[j + 1]['m'] != ns[j]['m'] and abs(ns[j + 1]['m'] - ns[j]['m']) <= 2
                       and (j == i or ns[j + 1]['m'] == ns[j - 1]['m'])):
                    j += 1
                if j - i + 1 >= 4:  # トリル: 細かさを直して並べ直す
                    a, b = ns[i]['q'], ns[j]['q'] + ns[j]['d']
                    spb = self.sec_per_beat(a)
                    step = next(x for x in (F(1, 8), F(1, 6), F(1, 4), F(1, 3), F(1, 2), F(1))
                                if x * spb >= 1 / 12)
                    k, q = 0, a
                    while q + step <= b + F(1, 1000):
                        out.append(dict(ns[i + (k % 2)], q=q, d=step))
                        q += step; k += 1
                    if k == 0:
                        out.append(dict(ns[i], d=b - a))
                    i = j + 1
                    continue
                out.append(ns[i]); i += 1
        # 前打音・分散和音: 同じトラックで、次の別の音より 45ms 未満前に鳴る音は譜面に使わない
        by = {}
        for e in out:
            by.setdefault(e['tr'], []).append(e)
        for tr, ns in by.items():
            ons = sorted({e['q'] for e in ns})
            nxt = {a: b for a, b in zip(ons, ons[1:])}
            for e in ns:
                b = nxt.get(e['q'])
                if b is not None and (b - e['q']) * self.sec_per_beat(e['q']) < 0.045:
                    e['orn'] = True
        self.ev = sorted(out, key=lambda e: (e['q'], e['m']))

    # ------------------------------------------------------------ 強弱
    def bar_of(self, q):
        lo, hi = 0, len(self.bars) - 1
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if self.bars[mid] <= q:
                lo = mid
            else:
                hi = mid - 1
        return lo

    def _cadences(self):
        """フレーズの区切り: 旋律の長い音 (前の速い音より長い) / 全体の休み / 区間のつなぎ目"""
        ev = self.ev
        mel = [e for e in ev if e['v'] == 'mel']
        ioi = [b['q'] - a['q'] for a, b in zip(mel, mel[1:]) if b['q'] > a['q']]
        mi = median(ioi) if ioi else F(1)
        cad = set()
        for i, e in enumerate(mel[3:], 3):
            if e['d'] >= max(F(3, 2), mi * 3) and all(mel[k]['d'] < e['d'] / 2 for k in range(i - 3, i)):
                cad.add(e['q'] + e['d'])
        ons = sorted({e['q'] for e in ev})
        for a, b in zip(ons, ons[1:]):
            if b - a >= 2:
                cad.add(b)
        out, last = [], F(0)
        for c in sorted(cad):  # 2 小節未満の区切りはまとめる
            if c - last >= self.meas * 2:
                out.append(c); last = c
        return out

    def _phrases(self):
        """強弱の抑揚に使うフレーズの区切り。楽譜から見つけた区切りの間が長すぎるときは、
        4 小節 (速い 2 拍子と 3/8 拍子は 8 小節) ごとに区切る (テンポには使わない)"""
        plen = self.meas * (4 if self.meas >= 3 else 8)
        pts = [F(0)] + self.cad + [self.length]
        out = []
        for a, b in zip(pts, pts[1:]):
            x = a
            while b - x > plen * 3 / 2:
                x = self.bars[min(len(self.bars) - 1, self.bar_of(x + plen))]
                if x <= a or b - x < plen / 2:
                    break
                out.append(x)
            if b < self.length:
                out.append(b)
        res = []
        for x in sorted(set(out)):  # 2 拍未満しか離れていない区切りはまとめる
            if x >= 2 and self.length - x >= 2 and (not res or x - res[-1] >= 2):
                res.append(x)
        return res

    def _dynamics(self):
        ev = self.ev
        vels = [e['vel'] for e in ev]
        flat = len(set(vels)) == 1
        med = median(vels)
        mel = [e for e in ev if e['v'] == 'mel']
        gmean = sum(e['m'] for e in mel) / max(1, len(mel))
        mq = [e['q'] for e in mel]
        def local_mean(q, w):
            i, j = bisect.bisect_left(mq, q - w), bisect.bisect_right(mq, q + w)
            seg = mel[i:j]
            return sum(e['m'] for e in seg) / len(seg) if seg else gmean
        for e in ev:
            dyn = 0.6 if flat else min(1.0, max(0.25, 0.6 * e['vel'] / med))
            bi = self.bar_of(e['q'])
            b0 = self.bars[bi]
            blen = (self.bars[bi + 1] if bi + 1 < len(self.bars) else self.length) - b0
            pos = e['q'] - b0
            beat = F(3, 2) if blen == F(3, 2) else F(1)  # 3/8 拍子は 1 小節 1 拍
            if pos == 0:
                met = 1.1
            elif pos % beat == 0:
                met = 1.03 if blen == 4 and pos == 2 else 1.0
            elif pos % (beat / 2) == 0:
                met = 0.94
            else:
                met = 0.9
            span = blen * 2
            con = 1.0
            if e['v'] == 'mel':
                con = min(1.18, max(0.85, 1 + 0.018 * (e['m'] - local_mean(e['q'], span))))
            reg = min(1.15, max(0.87, 1 + 0.01 * (local_mean(e['q'], span * 2) - gmean)))
            # フレーズの抑揚: 区切りの間を 0〜1 として、6 割あたりを山にする
            k = bisect.bisect_right(self.phr, e['q'])
            p0 = self.phr[k - 1] if k > 0 else F(0)
            p1 = self.phr[k] if k < len(self.phr) else self.length
            x = float((e['q'] - p0) / max(F(1), p1 - p0))
            arc = 0.86 + 0.26 * (x / 0.6 if x < 0.6 else (1 - x) / 0.4)
            lv = dyn * VOICE_GAIN[e['v']] * met * con * reg * arc * self.gain  # gain: 楽器が多く重なって大きすぎる曲を下げる
            e['lay'] = min(range(len(PIANO_LAYERS)), key=lambda k: abs(math.log(PIANO_LAYERS[k] / lv)))

    # ------------------------------------------------------------ テンポ
    def _tempo(self):
        ev, end = self.ev, self.length
        base = self.base_tempo
        def bpm_at(q):
            v = base[0][1]
            for bq, bv in base:
                if bq > q:
                    break
                v = bv
            return v
        fac = {}  # 拍 (整数の 4 分音符位置) → 遅くする割合
        # 曲の終わり: 最後の 2 小節でだんだん遅く
        last_on = max(e['q'] for e in ev)
        lastbar = self.bar_of(last_on)
        start = self.bars[max(0, lastbar - 2)]
        n = max(1, int(last_on - start))
        for k in range(n + 1):
            fac[int(start) + k] = 1 - 0.3 * (k / n) ** 1.5
        # フレーズの区切りの手前 1 拍を少しだけ遅く
        for c in self.cad:
            if c < start and int(c) - 1 >= 0:
                fac[int(c) - 1] = min(fac.get(int(c) - 1, 1), 0.92)
        out = []
        for q in range(int(end) + 1):
            v = round(bpm_at(q) * fac.get(q, 1.0), 2)
            if not out or out[-1][1] != v:
                out.append((F(q), v))
        # 拍の途中で変わる元のテンポ指定も残す
        for bq, bv in base:
            if bq != int(bq):
                out.append((bq, round(bv * fac.get(int(bq), 1.0), 2)))
        return sorted(out)

    # ------------------------------------------------------------ 音の長さ (ピアノのペダル)
    def _sustain(self, mode, ped):
        ev = self.ev
        if mode == 'midi':
            ups = [q for q, dn in ped if not dn]
            downs = sorted(ped)
            import bisect
            pq = [q for q, _ in downs]
            for e in ev:
                end = e['q'] + e['d']
                i = bisect.bisect_right(pq, end) - 1
                if i >= 0 and downs[i][1]:  # 離した時にペダルが踏まれていれば、次に離すまで響く
                    nxt = [u for u in ups if u > end]
                    if nxt:
                        end = max(end, nxt[0])
                e['sd'] = end - e['q']
        elif mode == 'harm':
            bass = sorted({e['q'] for e in ev if e['v'] == 'bass'})
            import bisect
            for e in ev:
                i = bisect.bisect_right(bass, e['q'])
                nxt = bass[i] if i < len(bass) else self.length
                e['sd'] = max(e['d'], nxt - e['q'])
        else:
            for e in ev:
                e['sd'] = e['d']


def S(*a, **k):
    return MidiSong(*a, **k)


# ---------------------------------------------------------------- 自動で曲を組み立てる (曲を増やすとき用)
# GM の楽器番号 → キー音の楽器
def gm_inst(prog):
    if prog is None or prog < 16: return 'pf'
    if 16 <= prog < 24: return 'og'
    if 24 <= prog < 32: return 'gt'
    if prog == 46: return 'hp'
    if 52 <= prog <= 54: return 'vo'
    if prog in (40, 44): return 'vn'
    if prog == 41: return 'va'
    if prog == 42: return 'vc'
    if prog == 43: return 'cb'
    if 45 <= prog < 56: return 'st'
    if prog in (56, 59): return 'tp'
    if prog in (57, 58): return 'tb'
    if 60 <= prog < 64: return 'hr'
    if prog in (68, 69): return 'ob'
    if prog == 70: return 'bn'
    if prog == 71: return 'cl'
    if 72 <= prog < 80: return 'fl'
    if prog == 47: return 'ti'
    return 'pf'


# 楽譜の段の名前 (MIDI のトラック名の ':' より前) から、ピアノ・オルガンのどちらの手の段かを決める。
# LilyPond の楽譜では、段に up / down、upper / lower、RH / LH、right / left、dessus / gauche (仏)、md / mg (仏)、pedal などと名前を付けることが多い
LEFT_STAFF = re.compile(r'down|lower|left|^lh|gauche|^mg$|pedal', re.I)
RIGHT_STAFF = re.compile(r'up|right|^rh|dessus|^md$', re.I)


def staff_hand(name):
    """トラック名 → 'L' (左手の段・ペダル) / 'R' (右手の段) / None (名前から分からない)"""
    staff = name.split(':')[0]
    if LEFT_STAFF.search(staff):
        return 'L'
    if RIGHT_STAFF.search(staff):
        return 'R'
    return None


def auto_tracks(path):
    """トラックの役割と楽器を決める: ピアノ 2 段は右手/左手、オルガンはペダル鍵盤、
    アンサンブルは一番低いトラックをバス、ほかは旋律の候補 (X)。
    ピアノ・オルガンで段が 3 つ以上に分かれていて (右手 2 声・左手 2 声など)、どのトラックも名前で手が分かるときは、
    手は名前で決める: 右手の段のいちばん高いトラックが旋律 (R)、ほかの右手は内声 (M)、左手の段はどれもバスと伴奏 (L)、
    オルガンのペダルはペダル (P)。名前で分からないときは高さの順で決める (いちばん高いトラックが R、いちばん低いトラックが L)"""
    m = mido.MidiFile(path)
    info = {}
    for ti, tr in enumerate(m.tracks):
        ns = [x for x in tr if x.type == 'note_on' and x.velocity > 0 and x.channel != 9]
        if len(ns) < 5:
            continue
        prog = next((x.program for x in tr if x.type == 'program_change'), None)
        name = next((x.name for x in tr if x.type == 'track_name'), '')
        info[ti] = (gm_inst(prog), sum(x.note for x in ns) / len(ns), staff_hand(name), name)
    order = sorted(info, key=lambda t: info[t][1])  # 低い順
    insts = {v[0] for v in info.values()}
    if len(order) == 1:
        return {order[0]: ('R', info[order[0]][0])}
    if insts <= {'pf', 'og'} and len(order) <= 4:
        hands = {t: info[t][2] for t in order}
        if len(order) >= 3 and None not in hands.values() and {'L', 'R'} <= set(hands.values()):
            right = [t for t in order if hands[t] == 'R']
            organ_pedal = insts == {'og'} and len(order) >= 3
            roles = {}
            for t in order:
                if hands[t] == 'R':
                    roles[t] = 'R' if t == right[-1] else 'M'
                else:
                    roles[t] = 'P' if organ_pedal and re.search('pedal', info[t][3], re.I) else 'L'
            return {t: (roles[t], info[t][0]) for t in order}
        roles = {order[-1]: 'R', order[0]: 'P' if insts == {'og'} and len(order) >= 3 else 'L'}
        return {t: (roles.get(t, 'M'), info[t][0]) for t in order}
    out = {}
    for t in order:
        inst = info[t][0]
        out[t] = ('L' if t == order[0] else 'A' if inst == 'ti' else 'X', inst)
    return out


def detect_pick(raw, meas):
    """弱起 (アウフタクト) の長さを推定: 小節の頭に長い音・低い音が来るずらし方を選ぶ"""
    scores = []
    k = F(0)
    while k < meas:
        sc = 0
        for q, d, m, ti, v in raw[:600]:
            if (q - k) % meas == 0:
                sc += float(min(d, F(4))) + (1 if m < 55 else 0)
        scores.append((k, sc))
        k += F(1, 4)
    top = max(sc for k, sc in scores)
    # 同じくらいの点なら短いずらし方 (6/8・12/8 の小節の中ほどの強拍と取り違えないように)
    return next(k for k, sc in scores if sc >= top * 0.8)


def auto_segs(raw, meas, pick, tpts, target=120, tail=True):
    """繰り返し (前と同じ 8 小節以上の並び) を省き、まだ長ければ頭とおしまいを残して中を切る"""
    end = max(q + d for q, d, m, ti, v in raw)
    bars = [F(0)] + ([pick] if pick else [])
    while bars[-1] < end:
        bars.append(bars[-1] + meas)
    n = len(bars) - 1
    sig = [[] for _ in range(n)]
    for q, d, m, ti, v in raw:
        i = bisect.bisect_right(bars, q) - 1
        if 0 <= i < n:
            sig[i].append((q - bars[i], m))
    sig = [tuple(sorted(x)) for x in sig]
    first = {}
    src = []
    for i, x in enumerate(sig):
        src.append(first.setdefault(x, i) if x else i)
    drop = set()
    i = 0
    while i < n - 4:  # 最後の 4 小節は残す
        if src[i] < i and sig[i]:
            j = i
            while j + 1 < n - 4 and src[j + 1] == src[j] + 1 and src[j + 1] < j + 1:
                j += 1
            if j - i + 1 >= 8:  # フレーズ単位 (8 小節以上) の繰り返しだけ省く (細切れにしない)
                drop.update(range(i, j + 1))
            i = j + 1
        else:
            i += 1
    keep = [i for i in range(n) if i not in drop]
    runs, cur = [], []
    for i in keep:  # 4 小節未満の切れ端は (最後の部分を除いて) 省く
        if cur and i != cur[-1] + 1:
            runs.append(cur); cur = []
        cur.append(i)
    runs.append(cur)
    keep = [i for k, r in enumerate(runs) if len(r) >= 4 or k == len(runs) - 1 for i in r]
    tq = [q for q, v in tpts]
    bpm_at = lambda q: tpts[max(0, bisect.bisect_right(tq, q) - 1)][1]
    sec = lambda idx: sum(float(bars[i + 1] - bars[i]) * 60 / bpm_at(bars[i]) for i in idx)
    if sec(keep) > target * 1.08 and not tail:
        # 何楽章もつながった楽譜: 頭 (最初の楽章) だけを target まで
        head = []
        for k in range(0, len(keep), 4):
            if head and sec(head + keep[k:k + 4]) > target:
                break
            head += keep[k:k + 4]
        keep = head
    if sec(keep) > target * 1.08:
        # 頭: 4 小節単位で target の 75% まで、おしまい: 4 小節単位で残り
        head, tail = [], []
        for k in range(0, len(keep), 4):
            if sec(head + keep[k:k + 4]) > target * 0.72:
                break
            head += keep[k:k + 4]
        rest = keep[len(head):]
        for k in range(len(rest), 0, -4):
            part = rest[max(0, k - 4):k]
            if sec(head + tail + part) > target * 1.05 and tail:
                break
            tail = part + tail
        keep = head + tail
    segs, a = [], None
    for x, i in enumerate(keep):
        if a is None:
            a = i
        if x + 1 == len(keep) or keep[x + 1] != i + 1:
            segs.append((bars[a], bars[i + 1])); a = None
    return segs


def A(id, title, artist, sub='', tempo=None, target=120, tracks=None, meas=None, pick=None, segs=None,
      pedal='auto', charts='NHA', extra='nhpq', take=None, source='', start=0, tail=True, gain=1.0, voice=None):
    """start: ここ (4 分音符いくつ目) より前を使わない (長い序奏を省くとき)。tail=False: おしまいをつながず頭だけ (何楽章もある楽譜)"""
    path = MIDI_DIR / f'{id}.mid'
    mf = mido.MidiFile(path)
    ts = next((x for tr in mf.tracks for x in tr if x.type == 'time_signature'), None)
    if meas is None:
        meas = F(ts.numerator * 4, ts.denominator) if ts else F(4)
    tracks = tracks or auto_tracks(path)
    raw, _, midtempo = read_midi(path)
    raw = [r for r in raw if r[3] in tracks]
    # 歌の旋律 (声のトラックのうち一番高いもの) は旋律を聞かせる楽器で弾く。合唱の音色 (vo) はほかの声部だけ。
    # 楽器は音域で選ぶ (高い声はフルート、低い声はチェロ、ほかはヴァイオリン)。voice で指定もできる
    vo = [t for t, r in tracks.items() if r[1] == 'vo']
    if vo:
        avg = {t: sum(r[2] for r in raw if r[3] == t) / max(1, sum(1 for r in raw if r[3] == t)) for t in vo}
        top = max(vo, key=avg.get)
        inst = voice or ('fl' if avg[top] >= 75 else 'vc' if avg[top] < 58 else 'vn')
        tracks = {**tracks, top: (tracks[top][0], inst)}
        name = {'fl': 'フルート', 'vc': 'チェロ', 'vn': 'ヴァイオリン', 'tp': 'トランペット', 'ob': 'オーボエ', 'cl': 'クラリネット'}[inst]
        if len(vo) > 1:
            note = f'（旋律は{name}、ほかの声部は合唱の音色）'
            sub = re.sub(r'（歌は声の音色）|（合唱）', note, sub) if re.search(r'（歌は声の音色）|（合唱）', sub) else sub + note
        else:
            sub = re.sub(r'（歌の旋律は声の音色）', f'（歌の旋律は{name}）', sub) if '声の音色' in sub else sub + f'（歌の旋律は{name}）'
    if tempo is None:
        tempo = 'midi' if any(v != 60 for q, v in midtempo) else 100
    tpts = (midtempo or [(F(0), 120)]) if tempo == 'midi' else (
        [(F(0), tempo)] if isinstance(tempo, (int, float)) else [(F(q), v) for q, v, *_ in tempo])
    st = F(start)
    if st:
        raw = [(q - st, d, m, ti, v) for q, d, m, ti, v in raw if q >= st]
        tpts = [(max(F(0), F(q) - st), v) for q, v in tpts if F(q) <= st][-1:] + [(F(q) - st, v) for q, v in tpts if F(q) > st]
    if pick is None:
        pick = detect_pick(raw, F(meas))
    if segs is None:
        segs = [(a + st, b + st) for a, b in auto_segs(raw, F(meas), F(pick), sorted(tpts), target, tail)]
    pick = (F(pick) + st) % F(meas)  # 小節線の位置は曲の頭から数える
    if isinstance(tempo, (int, float)):
        tempo = [(0, tempo)]
    song = MidiSong(id, title, artist, sub, segs=segs, tempo=tempo, tracks=tracks, meas=meas, pick=pick,
                    pedal=pedal, charts=charts, take=take, source=source, gain=gain)
    song.extra = extra  # 4KEY・9KEY で作る難易度
    return song
