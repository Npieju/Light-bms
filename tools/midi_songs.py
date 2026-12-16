"""楽譜 (tools/midi/*.mid, tools/render_ly.py で Mutopia の LilyPond ソースから作ったもの) から曲を組み立て、
演奏の表情を付ける。

音は楽譜どおり。曲ごとに決めるのは
  - 使う範囲 (segs: 4 分音符単位の区間。小節線で切ってつなぐ。3 つ目に拍子 (4 分音符いくつで 1 小節か) を書ける)
  - テンポ (tempo: 元の位置 → BPM。ramp を付けるとそこから次の指定までなめらかに変える)
  - トラックの役割と楽器 (tracks)
  - ペダル (pedal: 'midi' = 楽譜のペダル記号, 'harm' = 次のバスまで響かせる, 'none' = 書かれた長さ)
  - 難易度ごとに叩く声部 (take)

トラックの役割:
  R  旋律のトラック (同時に鳴る音の一番上 = mel、ほか = mel2)
  L  低音のトラック (一番下 = bass、ほか = acc)
  M  内声 (全部 mel2)
  A  伴奏 (全部 acc)
  P  ペダル鍵盤 (全部 bass)
  X  旋律を受け持つ楽器 (オーケストラ用)。X のトラック全体で、その瞬間に一番強い音を旋律、ほかを内声にする
楽器: pf = ピアノ (Salamander)、ほかは GM 音源で作るキー音
  vn = ヴァイオリン (ソロ)、va = ヴィオラ、vc = チェロ、cb = コントラバス、st = 弦楽合奏、og = パイプオルガン、
  fl = フルート、ob = オーボエ、cl = クラリネット、bn = ファゴット、hr = ホルン、tp = トランペット、tb = トロンボーン、
  ti = ティンパニ、gt = ギター、hp = ハープ、vo = 声（合唱の音色）
テンポ: tempo='midi' で楽譜に書かれたテンポの変化をそのまま使う。ペダル: pedal='auto' で楽譜にあれば楽譜、無ければ 'harm'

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
from pathlib import Path
from statistics import median
import bisect, math, re

import mido

MIDI_DIR = Path(__file__).resolve().parent / 'midi'
PRIO = {'mel': 0, 'bass': 1, 'mel2': 2, 'acc': 3}
VOICE_GAIN = {'mel': 1.0, 'mel2': 0.85, 'bass': 0.88, 'acc': 0.72}
# キー音の強さの段階 (相対音量、約 2.5dB 刻み)。0=pp … 3=mf … 6=ff
LAYERS = [0.3, 0.37, 0.45, 0.55, 0.67, 0.8, 0.95]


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
        import bisect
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
            e['lay'] = min(range(len(LAYERS)), key=lambda k: abs(math.log(LAYERS[k] / lv)))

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


def auto_tracks(path):
    """トラックの役割と楽器を決める: ピアノ 2 段は右手/左手、オルガンはペダル鍵盤、
    アンサンブルは一番低いトラックをバス、ほかは旋律の候補 (X)"""
    m = mido.MidiFile(path)
    info = {}
    for ti, tr in enumerate(m.tracks):
        ns = [x for x in tr if x.type == 'note_on' and x.velocity > 0 and x.channel != 9]
        if len(ns) < 5:
            continue
        prog = next((x.program for x in tr if x.type == 'program_change'), None)
        info[ti] = (gm_inst(prog), sum(x.note for x in ns) / len(ns))
    order = sorted(info, key=lambda t: info[t][1])  # 低い順
    insts = {v[0] for v in info.values()}
    if len(order) == 1:
        return {order[0]: ('R', info[order[0]][0])}
    if insts <= {'pf', 'og'} and len(order) <= 4:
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
    import bisect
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


PIANO = {1: ('R', 'pf'), 2: ('L', 'pf')}
STRINGS = {1: ('R', 'vn'), 2: ('A', 'st'), 3: ('A', 'st'), 4: ('A', 'st'), 5: ('L', 'vc')}
SONGS = [
    # ---------------- 穏やかな曲
    S('gymnopedie', 'ジムノペディ 第1番', 'E.サティ', '（前半）', segs=[(0, 117)], tempo=[(0, 70)], meas=3,
      tracks=PIANO, pedal='auto', source='Mutopia #37 (Evin Robertson) Public Domain'),
    S('clairdelune', '月の光', 'C.ドビュッシー', 'ベルガマスク組曲 L.75 より（中間部を省略）',
      segs=[(0, 117), (306, 324)], tempo=[(0, 60)], meas=F(9, 2), tracks=PIANO, pedal='auto',
      source='Mutopia #1778 (Keith OHara) Public Domain'),
    # 繰り返し記号が音符と別の声部に書かれていて展開されないので、区間で繰り返す
    # (1-5 1番かっこ 1-5 2番かっこ 8-19。後半の繰り返しは省く)
    S('air', 'G線上のアリア', 'J.S.バッハ', '管弦楽組曲第3番 BWV1068 より アリア（後半の繰り返しを省略）',
      segs=[(0, 24), (0, 20), (24, 76)], tempo=[(0, 54)], meas=4,
      tracks={1: ('R', 'vn'), 2: ('M', 'st'), 3: ('M', 'va'), 4: ('L', 'vc')},
      source='Mutopia #242 (jeff covey) CC BY-SA 3.0'),
    S('avemaria', 'アヴェ・マリア', 'C.グノー', 'J.S.バッハ 平均律 前奏曲 ハ長調による（ヴァイオリンとピアノ、2 節目を省略）',
      segs=[(0, 148), (280, 292)], tempo=[(0, 72)], meas=4,
      tracks={1: ('R', 'vn'), 2: ('M', 'pf'), 3: ('L', 'pf')}, pedal='harm',
      source='Mutopia #2167 (Yann Leprince) Public Domain'),
    # A → B → A → コーダ (2 回目の A と B を省く)
    S('nocturne', 'ノクターン 第2番', 'F.ショパン', '夜想曲 変ホ長調 Op.9-2（繰り返しを省略）',
      segs=[(0, F(49, 2)), (F(97, 2), F(193, 2)), (F(289, 2), F(445, 2))], tempo=[(0, 72)], meas=6, pick=F(1, 2),
      tracks=PIANO, pedal='auto', source='Mutopia #1590 (Renato Biolcati Rinaldi) CC BY-SA 3.0'),
    S('moonlight1', '月光 第1楽章', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第14番 嬰ハ短調 Op.27-2 第1楽章（中間を省略）',
      segs=[(0, 64), (236, 276)], tempo=[(0, 52)], meas=4, tracks=PIANO, pedal='auto',
      source='Mutopia #276 (Stewart Holmes) CC BY-SA 2.5'),
    S('twinkle', 'きらきら星変奏曲', 'W.A.モーツァルト', '「ああ、お母さん聞いて」による 12 の変奏曲 K.265 より（主題・第1・2・12変奏）',
      segs=[(368, 416), (0, 32), (36, 68), (576, 660, 3)],
      tempo=[(368, 96), (0, 100), (36, 100), (576, 150)], meas=2,
      tracks={k: ('R' if k % 2 else 'L', 'pf') for k in range(1, 27)}, pedal='none',
      source='Mutopia #2236 (Jeffrey Olson, ギター二重奏版) Public Domain'),
    S('joy', '歓喜の歌', 'L.v.ベートーヴェン', '交響曲第9番 第4楽章の主題（4 声の賛美歌版）',
      segs=[(0, 64)], tempo=[(0, 96)], meas=4, tracks=PIANO, pedal='harm',
      source='Mutopia #528 (Peter Chubb) Public Domain'),
    S('canon', 'カノン', 'J.パッヘルベル', '3 つのヴァイオリンと通奏低音のためのカノン ニ長調（後半を省略）',
      segs=[(0, 104), (216, 228)], tempo=[(0, 58)], meas=4,
      tracks={1: ('R', 'vn'), 2: ('M', 'st'), 3: ('M', 'st'), 4: ('L', 'vc')},
      source='Mutopia #2047 (Michael Fischer v. Mollard) CC BY 4.0'),
    S('menuet', 'メヌエット ト長調', 'C.ペツォールト', 'BWV Anh.114（アンナ・マクダレーナ・バッハの音楽帳）',
      segs=[(0, 192)], tempo=[(0, 126)], meas=3, tracks=PIANO, pedal='none',
      source='Mutopia #75 (Allen Garvin) Public Domain'),
    S('elise', 'エリーゼのために', 'L.v.ベートーヴェン', 'バガテル イ短調 WoO 59（繰り返しを省略）',
      # A・B → C → A → D → 最後の A (途中の A の繰り返しを省く)
      segs=[(0, 44), (65, F(199, 2)), (F(241, 2), 155), (176, F(375, 2))], tempo=[(0, 70)], meas=F(3, 2), pick=F(1, 2),
      pedal='harm', tracks=PIANO,
      source='Mutopia #931 (Stelios Samelis) Public Domain'),
    S('prelude', '平均律クラヴィーア曲集 第1巻 前奏曲 ハ長調', 'J.S.バッハ', 'BWV 846',
      segs=[(0, 140)], tempo=[(0, 66)], meas=4, tracks=PIANO, pedal='harm',
      source='Mutopia #5 (Tobias Erbsland) Public Domain'),
    S('mountain', '山の魔王の宮殿にて', 'E.グリーグ', '「ペール・ギュント」第1組曲 Op.46 より（ピアノ版、繰り返しを一部省略）',
      segs=[(0, 68), (100, 352)], tempo=[(0, 110, 184), (336, 184)], meas=4, tracks=PIANO, pedal='midi',
      source='Mutopia #1888 (Coyau) Public Domain'),
    S('turkish', 'トルコ行進曲', 'W.A.モーツァルト', 'ピアノ・ソナタ第11番 イ長調 K.331 第3楽章（繰り返しを省略）',
      segs=[(0, 17), (33, 65), (95, 145), (159, 193), (223, 257), (351, 432)], tempo=[(0, 132)], meas=2, pick=1,
      tracks=PIANO, pedal='none',
      source='Mutopia #108 (Rune Zedeler, Chris Sawer) Public Domain'),
    S('minute', '子犬のワルツ', 'F.ショパン', 'ワルツ 第6番 変ニ長調 Op.64-1',
      segs=[(0, 420)], tempo=[(0, 236)], meas=3, tracks=PIANO, pedal='midi',
      take={'H': {'mel': 0.12, 'bass': (0.3, 3)}, 'h': {'mel': 0.12, 'bass': (0.4, 3)}},
      source='Mutopia #483 (Magnus Lewis-Smith) Public Domain'),
    # 冒頭 1〜40 小節 → コーダ 119〜138 小節 (115〜118 小節は 37〜40 小節と同じなので自然につながる)
    S('fantaisie', '幻想即興曲', 'F.ショパン', '即興曲 第4番 嬰ハ短調 Op.66（中間部を省略）',
      segs=[(0, 160), (472, 552)], tempo=[(0, 160), (540, 112)], meas=4, tracks=PIANO, pedal='midi',
      source='Mutopia #1693 (Guy D. Lederfein) Public Domain'),
    S('revolution', '革命のエチュード', 'F.ショパン', '練習曲 ハ短調 Op.10-12',
      segs=[(0, 336)], tempo=[(0, 150)], meas=4, tracks=PIANO, pedal='harm',
      take={'N': {'mel': 0.25, 'bass': (0.3, 1)}, 'H': {'mel': 0.12, 'bass': (0.15, F(1, 2))},
            'n': {'mel': 0.3, 'bass': (0.4, 1)}, 'h': {'mel': 0.12, 'bass': (0.15, F(1, 2))}},
      source='Mutopia #743 (Roland Goretzki) Public Domain'),
    # 提示部 1〜64 小節 → 終結部 249〜264 小節 (252・253 小節は Adagio)
    S('moonlight', '月光 第3楽章', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第14番 嬰ハ短調 Op.27-2 第3楽章（展開部・再現部を省略）',
      segs=[(0, 256), (992, 1056)], tempo=[(0, 164), (1004, 60), (1012, 164)], meas=4, tracks=PIANO,
      pedal='midi', source='Mutopia #276 (Stewart Holmes) CC BY-SA 2.5'),
    S('winter', '四季「冬」第1楽章', 'A.ヴィヴァルディ', 'ヴァイオリン協奏曲 ヘ短調 RV297 Op.8-4 第1楽章',
      segs=[(0, 252)], tempo=[(0, 116)], meas=4, tracks=STRINGS,
      source='Mutopia #351 CC BY-SA 3.0'),
    S('summer', '四季「夏」第3楽章', 'A.ヴィヴァルディ', 'ヴァイオリン協奏曲 ト短調 RV315 Op.8-2 第3楽章（中間を省略）',
      segs=[(0, 180), (303, 390)], tempo=[(0, 150)], meas=3, tracks=STRINGS,
      source='Mutopia #336 CC BY-SA 3.0'),
    # 主題と第1〜5変奏 → 第11変奏とフィナーレ
    S('caprice24', 'カプリース第24番', 'N.パガニーニ', '24のカプリース Op.1 より（第6〜10変奏を省略）',
      segs=[(0, 192), (350, 410)], tempo=[(0, 112)], meas=2, tracks={1: ('R', 'vn')},
      source='Mutopia #2000 (Samuel Rummel) CC BY-SA 4.0'),
    # トッカータ部分 (フーガの手前まで)
    S('toccata', 'トッカータとフーガ ニ短調', 'J.S.バッハ', 'BWV 565 より トッカータ',
      segs=[(0, 120)], tempo=[(0, 58), (12, 84), (44, 76), (112, 56)], meas=4,
      tracks={1: ('R', 'og'), 2: ('M', 'og'), 3: ('P', 'og')},
      source='Mutopia #1780 Public Domain'),
    # ---------------- 新しく足した曲 (中くらい〜激しい)
    S('arabesque', 'アラベスク 第1番', 'C.ドビュッシー', '2 つのアラベスク L.66 より（中間部を省略）',
      segs=[(0, 152), (390, 426)], tempo=[(0, 84)], meas=4, tracks=PIANO, pedal='auto',
      source='Mutopia #1777 (Keith OHara) Public Domain'),
    S('invention', 'インヴェンション 第1番', 'J.S.バッハ', 'ハ長調 BWV 772', segs=None, tempo=[(0, 76)], meas=4,
      tracks=PIANO, pedal='none', source='Mutopia #40 (jeff covey) CC BY-SA 3.0'),
    S('danube', '美しく青きドナウ', 'J.シュトラウス2世', 'Op.314 より 主題（ピアノ版）', segs=[(0, 99)],
      tempo=[(0, 152)], meas=3, tracks=PIANO, pedal='auto',
      source='Mutopia #519 (Nikos Kouremenos) CC BY-SA 4.0'),
    S('nachtmusik', 'アイネ・クライネ・ナハトムジーク', 'W.A.モーツァルト', 'K.525 第1楽章（展開部・再現部を省略）',
      segs=[(0, 220), (696, 768)], tempo=[(0, 144)], meas=4,
      tracks={1: ('R', 'vn'), 2: ('M', 'vn'), 3: ('M', 'va'), 4: ('L', 'vc')},
      source='Mutopia #900 Public Domain'),
    S('entertainer', 'ジ・エンターテイナー', 'S.ジョプリン', '（前奏と A・A・B・B・A）', segs=[(0, 168)],
      tempo=[(0, 80)], meas=2, tracks=PIANO, pedal='none', source='Mutopia #263 (Chris Sawer) Public Domain'),
    S('mapleleaf', 'メイプル・リーフ・ラグ', 'S.ジョプリン', '（A A B A C D、繰り返しを省略）',
      segs=[(0, 96), (128, 192), (256, 288)], tempo=[(0, 100)], meas=2,
      tracks=PIANO, pedal='none', source='Mutopia #23 (Chris Sawer) Public Domain'),
    S('spring', '四季「春」第1楽章', 'A.ヴィヴァルディ', 'ヴァイオリン協奏曲 ホ長調 RV269 Op.8-1 第1楽章（中間を省略）',
      segs=[(0, 120), (232, 328)],
      tempo=[(0, 112)], meas=4, tracks=STRINGS, source='Mutopia #301 CC BY-SA 3.0'),
    S('wedding', '結婚行進曲', 'F.メンデルスゾーン', '「夏の夜の夢」Op.61 より（オルガン版、中間部を省略）',
      segs=[(0, 164), (700, 748)], tempo=[(0, 120)], meas=4,
      tracks={1: ('R', 'og'), 2: ('M', 'og'), 3: ('P', 'og')},
      source='Mutopia #2198 (Alexander Brock) CC BY-SA 4.0'),
    S('blackkey', '黒鍵のエチュード', 'F.ショパン', '練習曲 変ト長調 Op.10-5', segs=None, tempo='midi', meas=2,
      tracks=PIANO, pedal='auto', source='Mutopia #926 (Roland Goretzki) Public Domain'),
    S('prelude2', '平均律クラヴィーア曲集 第1巻 前奏曲 ハ短調', 'J.S.バッハ', 'BWV 847', segs=None, tempo='midi',
      meas=4, tracks=PIANO, pedal='none', source='Mutopia #550 (Davide Castellone) Public Domain'),
    S('fate', '運命', 'L.v.ベートーヴェン', '交響曲第5番 ハ短調 Op.67 第1楽章（提示部と終結部）',
      segs=[(0, 248), (1164, 1262)], tempo=[(0, 208)], meas=2,
      tracks={1: ('X', 'fl'), 2: ('X', 'ob'), 3: ('X', 'cl'), 4: ('A', 'bn'), 5: ('A', 'hr'), 6: ('A', 'hr'),
              7: ('A', 'ti'), 8: ('X', 'st'), 9: ('X', 'st'), 10: ('A', 'st'), 11: ('L', 'vc'), 12: ('A', 'cb')},
      source='Mutopia #941 (Stelios Samelis, Johannes Heinecke) Public Domain'),
    S('newworld', '新世界より 第4楽章', 'A.ドヴォルザーク', '交響曲第9番 ホ短調 Op.95 第4楽章（冒頭と終わり）',
      segs=[(0, 256), (1356, 1392)], tempo=[(0, 150)], meas=4,
      tracks={1: ('X', 'fl'), 2: ('X', 'ob'), 3: ('X', 'cl'), 4: ('A', 'bn'), 5: ('X', 'hr'), 6: ('A', 'hr'),
              7: ('X', 'tp'), 8: ('A', 'tb'), 9: ('A', 'ti'), 11: ('X', 'st'), 12: ('A', 'st'), 13: ('A', 'st'),
              14: ('L', 'vc'), 15: ('A', 'cb')},
      source='Mutopia #1793 (Keith OHara) CC BY-SA 3.0'),
]
# ---------------------------------------------------------------- 曲を 100 曲に増やしたときの分 (区間・弱起・トラックは自動)
AUTO = [
    A('gymnopedie3', 'ジムノペディ 第3番', 'E.サティ', '', tempo=66, extra='nhp', source='Mutopia #39 (Evin Robertson) Public Domain'),
    A('gnossienne', 'グノシエンヌ 第1番', 'E.サティ', '', tempo=63, extra='nhp', source='Mutopia #2035 (Knute Snortum) CC BY-SA 4.0'),
    A('goldberg', 'ゴルトベルク変奏曲 アリア', 'J.S.バッハ', 'BWV 988', tempo=62, extra='nhp', source='Mutopia #979 (JD Erickson) CC BY-SA 3.0'),
    A('traumerei', 'トロイメライ', 'R.シューマン', '「子供の情景」Op.15 より', tempo=76, extra='nhp', source='Mutopia #504 (Ying-Chun Liu) Public Domain'),
    A('consolation', 'コンソレーション 第3番', 'F.リスト', 'S.172', tempo=64, extra='nhp', source='Mutopia #1647 (Ryan Prince) CC BY 3.0'),
    A('sheep', '羊は安らかに草を食み', 'J.S.バッハ', 'カンタータ BWV 208 より', tempo=66, extra='nhp', source='Mutopia #1794 (Jeremy Visser) Public Domain'),
    A('wachetauf', '目覚めよと呼ぶ声あり', 'J.S.バッハ', 'コラール前奏曲 BWV 645（オルガン）', tempo=72, extra='nhp', source='Mutopia #601 (Bart Golsteijn) CC BY-SA 2.5'),
    A('newworld2', '家路（新世界より 第2楽章）', 'A.ドヴォルザーク', '交響曲第9番 ホ短調 Op.95 第2楽章', tempo='midi', extra='nhp', source='Mutopia #1793 (Keith OHara) CC BY-SA 3.0'),
    A('winter2', '四季「冬」第2楽章', 'A.ヴィヴァルディ', 'ヴァイオリン協奏曲 ヘ短調 RV297 第2楽章 Largo', tempo='midi', extra='nhp', source='Mutopia #351 CC BY-SA 3.0'),
    A('aase', 'オーセの死', 'E.グリーグ', '「ペール・ギュント」第1組曲 Op.46 より（弦楽）', tempo='midi', extra='nhp', source='Mutopia #247 (Deborah Lowrey) Public Domain'),
    A('nocturne721', 'ノクターン 第20番 ホ短調', 'F.ショパン', '夜想曲 Op.72-1（遺作）', tempo='midi', extra='nhp', source='Mutopia #509 (Benjamin D. Esham) CC BY-SA 4.0'),
    A('nocturne91', 'ノクターン 第1番', 'F.ショパン', '夜想曲 変ロ短調 Op.9-1', tempo=100, extra='nhp', source='Mutopia #582 (Benjamin D. Esham) CC BY-SA 2.5'),
    A('nocturne272', 'ノクターン 第8番', 'F.ショパン', '夜想曲 変ニ長調 Op.27-2', tempo='midi', extra='nhp', source='Mutopia #486 (Keith OHara) CC BY-SA 3.0'),
    A('venetian', 'ヴェネツィアの舟歌', 'F.メンデルスゾーン', '無言歌集 Op.19-6', tempo=76, extra='nhp', source='Mutopia #1679 (Ryan Prince) CC BY 3.0'),
    A('january', '1月「炉端にて」', 'P.チャイコフスキー', '「四季」Op.37a より', tempo='midi', extra='nhp', source='Mutopia #1171 (Till Rettig) Public Domain'),
    A('oldfrench', '古いフランスの歌', 'P.チャイコフスキー', '「子供のアルバム」Op.39 より', tempo='midi', extra='nhp', source='Mutopia #2080 (David McNamara) Public Domain'),
    A('imp903', '即興曲 変ト長調 Op.90-3', 'F.シューベルト', 'D.899 Op.90-3', tempo=110, extra='nhp', source='Mutopia #1193 (Ph. Raynaud) Public Domain'),
    A('arabesque2', 'アラベスク 第2番', 'C.ドビュッシー', '2 つのアラベスク L.66 より', tempo='midi', source='Mutopia #1994 (Knute Snortum) CC BY-SA 4.0'),
    A('moment3', '楽興の時 第3番', 'F.シューベルト', 'D.780 Op.94-3', tempo='midi', extra='nhp', source='Mutopia #1023 (Claude Chaudron) Public Domain'),
    A('brahms15', 'ワルツ 第15番', 'J.ブラームス', 'Op.39-15', tempo='midi', extra='nhp', source='Mutopia #794 (Brian D. Rude) Public Domain'),
    A('bethena', 'ベシーナ', 'S.ジョプリン', 'コンサート・ワルツ', tempo=132, extra='nhp', source='Mutopia #463 (Magnus Lewis-Smith) Public Domain'),
    A('k545a', 'ソナタ・ファシーレ 第1楽章', 'W.A.モーツァルト', 'ピアノ・ソナタ ハ長調 K.545 第1楽章', tempo='midi', source='Mutopia #998 (Alejandro Sierra) CC BY-SA 3.0'),
    A('k545c', 'ソナタ・ファシーレ 第3楽章', 'W.A.モーツァルト', 'ピアノ・ソナタ ハ長調 K.545 第3楽章', tempo=116, source='Mutopia #1027 (Alejandro Sierra) CC BY-SA 3.0'),
    A('clementi', 'ソナチネ 第1番 第1楽章', 'M.クレメンティ', 'Op.36-1', tempo='midi', source='Mutopia #804 (Brian D. Rude) Public Domain'),
    A('burgarabesque', 'アラベスク', 'J.F.F.ブルクミュラー', '25 の練習曲 Op.100 より', tempo='midi', source='Mutopia #203 (Bas Wassink) Public Domain'),
    A('styrienne', 'スティリエンヌ', 'J.F.F.ブルクミュラー', '25 の練習曲 Op.100 より', tempo='midi', source='Mutopia #225 (Bas Wassink) Public Domain'),
    A('musette', 'ミュゼット ニ長調', 'J.S.バッハ', 'BWV Anh.126（アンナ・マクダレーナ・バッハの音楽帳）', tempo='midi', source='Mutopia #79 (Allen Garvin) Public Domain'),
    A('invention4', 'インヴェンション 第4番', 'J.S.バッハ', 'ニ短調 BWV 775', tempo=104, source='Mutopia #67 (Allen Garvin) Public Domain'),
    A('invention8', 'インヴェンション 第8番', 'J.S.バッハ', 'ヘ長調 BWV 779', tempo=108, source='Mutopia #61 (Allen Garvin) Public Domain'),
    A('woodensoldiers', '木の兵隊の行進', 'P.チャイコフスキー', '「子供のアルバム」Op.39 より', tempo='midi', source='Mutopia #1806 (Anonymous) Public Domain'),
    A('napolitan', 'ナポリの踊り', 'P.チャイコフスキー', 'バレエ「白鳥の湖」より（ピアノ版）', tempo=104, source='Mutopia #896 (Laurence Sardain) Public Domain'),
    A('moonlight2', '月光 第2楽章', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第14番 嬰ハ短調 Op.27-2 第2楽章', tempo=168, source='Mutopia #276 (Stewart Holmes) CC BY-SA 2.5'),
    A('k397', '幻想曲 ニ短調', 'W.A.モーツァルト', 'K.397', tempo='midi', source='Mutopia #2034 (Andrés Necochea) Public Domain'),
    A('gavotte', 'ガヴォット', 'J.S.バッハ', '無伴奏ヴァイオリン・パルティータ第3番 BWV 1006 より ロンド形式のガヴォット', tempo=120, source='Mutopia #1471 (Hajo Dezelski) CC BY-SA 3.0'),
    A('prelude1006', 'プレリュード ホ長調', 'J.S.バッハ', 'BWV 1006a（無伴奏ヴァイオリン・パルティータ第3番のリュート版）', tempo=120, source='Mutopia #1476 (Hajo Dezelski) CC BY-SA 3.0'),
    A('scarlatti', 'ソナタ ニ長調', 'D.スカルラッティ', '', tempo='midi', source='Mutopia #2088 (Knute Snortum) CC BY-SA 4.0'),
    A('tambourin', 'タンブラン', 'J.P.ラモー', '', tempo=160, source='Mutopia #487 (Ludovic Sardain) Public Domain'),
    A('elite', 'エリート・シンコペーションズ', 'S.ジョプリン', '', tempo=92, source='Mutopia #1540 (Benjamin Bloomfield) Public Domain'),
    A('pineapple', 'パイナップル・ラグ', 'S.ジョプリン', '', tempo='midi', source='Mutopia #1899 (Coyau) Public Domain'),
    A('starsstripes', '星条旗よ永遠なれ', 'J.P.スーザ', '（ピアノ版）', tempo=232, source='Mutopia #626 (Benjamin Bloomfield) Public Domain'),
    A('libertybell', '自由の鐘', 'J.P.スーザ', '（ピアノ版）', tempo=180, source='Mutopia #625 (Benjamin Bloomfield) Public Domain'),
    A('thunder', '雷鳴と稲妻', 'J.シュトラウス2世', 'ポルカ Op.324（ピアノ版）', tempo=152, source='Mutopia #610 (Stan Sanderson) Public Domain'),
    A('anitra', 'アニトラの踊り', 'E.グリーグ', '「ペール・ギュント」第1組曲 Op.46 より（弦楽）', tempo=132, source='Mutopia #281 (Deborah Lowrey) Public Domain'),
    A('dwarfs', '小人の行進', 'E.グリーグ', '抒情小曲集 Op.54-3', tempo='midi', source='Mutopia #2014 (Anonymous) Public Domain'),
    A('troldhaugen', 'トロルドハウゲンの婚礼の日', 'E.グリーグ', '抒情小曲集 Op.65-6', tempo='midi', source='Mutopia #781 (David Whipple) Public Domain'),
    A('sym7', '交響曲第7番 第2楽章', 'L.v.ベートーヴェン', 'イ長調 Op.92 第2楽章 Allegretto', gain=0.77, tempo='midi', source='Mutopia #595 (Stelios Samelis) Public Domain'),
    A('brandenburg2', 'ブランデンブルク協奏曲第2番 第1楽章', 'J.S.バッハ', 'ヘ長調 BWV 1047', tempo=100, source='Mutopia #1680 (Andy Vaught) Public Domain'),
    A('summer1', '四季「夏」第1楽章', 'A.ヴィヴァルディ', 'ヴァイオリン協奏曲 ト短調 RV315 第1楽章', tempo='midi', source='Mutopia #336 CC BY-SA 3.0'),
    A('spring3', '四季「春」第3楽章', 'A.ヴィヴァルディ', 'ヴァイオリン協奏曲 ホ長調 RV269 第3楽章 田園舞曲', tempo=112, source='Mutopia #301 CC BY-SA 3.0'),
    A('autumn', '四季「秋」第1楽章', 'A.ヴィヴァルディ', 'ヴァイオリン協奏曲 ヘ長調 RV293 第1楽章', tempo='midi', source='Mutopia #350 CC BY-SA 3.0'),
    A('imp902', '即興曲 変ホ長調 Op.90-2', 'F.シューベルト', 'D.899 Op.90-2', tempo=168, source='Mutopia #1551 (Ph. Raynaud) Public Domain'),
    A('imp904', '即興曲 変イ長調 Op.90-4', 'F.シューベルト', 'D.899 Op.90-4', tempo=132, source='Mutopia #1552 (Ph. Raynaud) Public Domain'),
    A('imp1422', '即興曲 変イ長調 Op.142-2', 'F.シューベルト', 'D.935 Op.142-2', tempo='midi', extra='nhp', source='Mutopia #1195 (Ph. Raynaud) Public Domain'),
    A('mscherzo', 'スケルツォ ホ短調', 'F.メンデルスゾーン', 'Op.16-2', tempo=144, source='Mutopia #1653 (Andrew C. Norman) Public Domain'),
    A('sym25', '交響曲第25番 第1楽章', 'W.A.モーツァルト', 'ト短調 K.183 第1楽章', tempo='midi', source='Mutopia #1380 (Stelios Samelis) Public Domain'),
    A('k457', 'ピアノ・ソナタ ハ短調 第1楽章', 'W.A.モーツァルト', 'K.457 第1楽章', tempo='midi', source='Mutopia #356 (Will Oram) Public Domain'),
    A('sonata5', 'ピアノ・ソナタ第5番 第3楽章', 'L.v.ベートーヴェン', 'ハ短調 Op.10-1 第3楽章 Prestissimo', tempo='midi', source='Mutopia #779 (Stelios Samelis) Public Domain'),
    A('sonata25', 'ピアノ・ソナタ第25番 第1楽章', 'L.v.ベートーヴェン', 'ト長調 Op.79「かっこう」第1楽章', tempo='midi', source='Mutopia #955 (Stelios Samelis) Public Domain'),
    A('sonata1', 'ピアノ・ソナタ第1番 第4楽章', 'L.v.ベートーヴェン', 'ヘ短調 Op.2-1 第4楽章 Prestissimo', tempo='midi', source='Mutopia #1277 (Stelios Samelis) Public Domain'),
    A('tempest', 'テンペスト 第1楽章', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第17番 ニ短調 Op.31-2 第1楽章', tempo='midi', source='Mutopia #1509 (Stelios Samelis) Public Domain'),
    A('appassionata', '熱情 第3楽章', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第23番 ヘ短調 Op.57 第3楽章', tempo='midi', source='Mutopia #937 (Stelios Samelis) Public Domain'),
    A('winter3', '四季「冬」第3楽章', 'A.ヴィヴァルディ', 'ヴァイオリン協奏曲 ヘ短調 RV297 第3楽章', tempo='midi', source='Mutopia #351 CC BY-SA 3.0'),
    A('rachcsharp', '前奏曲 嬰ハ短調「鐘」', 'S.ラフマニノフ', 'Op.3-2', tempo='midi', source='Mutopia #2033 (Petro Kostandy) CC BY-SA 4.0'),
    A('rach235', '前奏曲 ト短調', 'S.ラフマニノフ', 'Op.23-5', tempo='midi', source='Mutopia #2001 (Joram Berger) CC BY-SA 4.0'),
    A('baldmountain', '禿山の一夜', 'M.ムソルグスキー', '（ピアノ版）', tempo='midi', source='Mutopia #1892 (Robert Clausecker) CC BY 3.0'),
]
# ---------------------------------------------------------------- 曲を 200 曲に増やしたときの分
AUTO2 = [
    A('gymnopedie2', 'ジムノペディ 第2番', 'E.サティ', '', tempo=66, extra='nhp', source='Mutopia #38 (Evin Robertson) Public Domain'),
    A('gnossienne2', 'グノシエンヌ 第2番', 'E.サティ', '', tempo=66, extra='nhp', source='Mutopia #2130 (Frédéric Duperray) CC BY-SA 4.0'),
    A('gnossienne3', 'グノシエンヌ 第3番', 'E.サティ', '', tempo=60, extra='nhp', source='Mutopia #2131 (Frédéric Duperray) CC BY-SA 4.0'),
    A('appassionata2', '熱情 第2楽章', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第23番 ヘ短調 Op.57 第2楽章', tempo=56, extra='nhp', source='Mutopia #288 (Andreas Scherer) Public Domain'),
    A('pathetique2', '悲愴 第2楽章', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第8番 ハ短調 Op.13 第2楽章', tempo='midi', extra='nhp', source='Mutopia #295 (Chris Sawer) Public Domain'),
    A('pathetique3', '悲愴 第3楽章', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第8番 ハ短調 Op.13 第3楽章', tempo='midi', source='Mutopia #296 (Chris Sawer) Public Domain'),
    A('sonata20a', 'ピアノ・ソナタ第20番 第1楽章', 'L.v.ベートーヴェン', 'ト長調 Op.49-2 第1楽章', tempo='midi', source='Mutopia #776 (Stelios Samelis) Public Domain'),
    A('sonata20b', 'ト調のメヌエット', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第20番 ト長調 Op.49-2 第2楽章', tempo='midi', extra='nhp', source='Mutopia #777 (Stelios Samelis) Public Domain'),
    A('sonata25c', 'ピアノ・ソナタ第25番 第3楽章', 'L.v.ベートーヴェン', 'ト長調 Op.79「かっこう」第3楽章', tempo='midi', source='Mutopia #957 (Stelios Samelis) Public Domain'),
    A('fate2', '交響曲第5番「運命」第2楽章', 'L.v.ベートーヴェン', 'ハ短調 Op.67 第2楽章', gain=0.78, tempo=46, extra='nhp', source='Mutopia #1437 (Stelios Samelis (adapted to v2.16 by Johannes Heinecke)) Public Domain'),
    A('romance2', 'ロマンス 第2番', 'L.v.ベートーヴェン', 'ヴァイオリンと管弦楽のためのロマンス ヘ長調 Op.50', tempo=58, extra='nhp', source='Mutopia #911 (Stelios Samelis) Public Domain'),
    A('romance1', 'ロマンス 第1番', 'L.v.ベートーヴェン', 'ヴァイオリンと管弦楽のためのロマンス ト長調 Op.40', gain=0.9, tempo=66, extra='nhp', source='Mutopia #944 (Stelios Samelis) Public Domain'),
    A('vconcerto3', 'ヴァイオリン協奏曲 ニ長調 第3楽章', 'L.v.ベートーヴェン', 'Op.61 第3楽章 ロンド', gain=0.64, tempo='midi', source='Mutopia #1165 (Stelios Samelis) Public Domain'),
    A('kreutzer', 'クロイツェル・ソナタ 第3楽章', 'L.v.ベートーヴェン', 'ヴァイオリン・ソナタ第9番 イ長調 Op.47 第3楽章', tempo=160, source='Mutopia #923 (Stelios Samelis) Public Domain'),
    A('sym7a', '交響曲第7番 第1楽章', 'L.v.ベートーヴェン', 'イ長調 Op.92 第1楽章（序奏を省略）', gain=0.4, tempo='midi', meas=3, start=248, source='Mutopia #891 (Stelios Samelis) Public Domain'),
    A('ragepenny', '失われた小銭への怒り', 'L.v.ベートーヴェン', 'ロンド・ア・カプリッチョ ト長調 Op.129', tempo='midi', source='Mutopia #498 (Magnus Lewis-Smith) Public Domain'),
    A('k331tema', 'ピアノ・ソナタ第11番 第1楽章 主題', 'W.A.モーツァルト', 'イ長調 K.331（トルコ行進曲付き）第1楽章', tempo=66, extra='nhp', source='Mutopia #614 (Stelios Samelis) Public Domain'),
    A('k331menuet', 'ピアノ・ソナタ第11番 第2楽章 メヌエット', 'W.A.モーツァルト', 'イ長調 K.331（トルコ行進曲付き）第2楽章', tempo='midi', source='Mutopia #613 (Stelios Samelis) Public Domain'),
    A('k545b', 'ソナタ・ファシーレ 第2楽章', 'W.A.モーツァルト', 'ピアノ・ソナタ ハ長調 K.545 第2楽章', tempo=66, extra='nhp', source='Mutopia #1007 (Alejandro Sierra) CC BY-SA 3.0'),
    A('clarinetquintet', 'クラリネット五重奏曲 第1楽章', 'W.A.モーツァルト', 'イ長調 K.581 第1楽章', gain=0.86, tempo='midi', source='Mutopia #337 (Maurizio Tomasi) Public Domain'),
    A('cprelude3', '前奏曲 第3番', 'F.ショパン', 'ト長調 Op.28-3', tempo=150, source='Mutopia #2159 (Knute Snortum) CC BY-SA 4.0'),
    A('cprelude4', '前奏曲 第4番', 'F.ショパン', 'ホ短調 Op.28-4', tempo='midi', extra='nhp', source='Mutopia #468 (Magnus Lewis-Smith) Public Domain'),
    A('cprelude7', '前奏曲 第7番', 'F.ショパン', 'イ長調 Op.28-7', tempo=80, extra='nhp', source='Mutopia #470 (Magnus Lewis-Smith) Public Domain'),
    A('raindrop', '雨だれの前奏曲', 'F.ショパン', '前奏曲 変ニ長調 Op.28-15', tempo='midi', extra='nhp', source='Mutopia #471 (Magnus Lewis-Smith) Public Domain'),
    A('cprelude16', '前奏曲 第16番', 'F.ショパン', '変ロ短調 Op.28-16', tempo='midi', source='Mutopia #2176 (Knute Snortum) CC BY-SA 4.0'),
    A('cprelude20', '前奏曲 第20番', 'F.ショパン', 'ハ短調 Op.28-20', tempo='midi', extra='nhp', source='Mutopia #472 (Magnus Lewis-Smith) Public Domain'),
    A('cprelude24', '前奏曲 第24番', 'F.ショパン', 'ニ短調 Op.28-24', tempo='midi', source='Mutopia #2221 (Knute Snortum) CC BY-SA 4.0'),
    A('aeolian', 'エオリアン・ハープ', 'F.ショパン', '練習曲 変イ長調 Op.25-1', tempo='midi', extra='nhp', source='Mutopia #489 (Roland Goretzki) Public Domain'),
    A('waltz692', 'ワルツ 第10番', 'F.ショパン', 'ロ短調 Op.69-2（遺作）', tempo='midi', extra='nhp', source='Mutopia #511 (Roland Goretzki) Public Domain'),
    A('ballade1', 'バラード 第1番', 'F.ショパン', 'ト短調 Op.23（中間を省略）', tempo='midi', source='Mutopia #1959 (Javier Ruiz-Alma) CC BY-SA 4.0'),
    A('rach232', '前奏曲 変ロ長調', 'S.ラフマニノフ', 'Op.23-2', tempo='midi', source='Mutopia #1960 (Abel Cheung) CC BY-SA 4.0'),
    A('rach236', '前奏曲 変ホ長調', 'S.ラフマニノフ', 'Op.23-6', tempo='midi', extra='nhp', source='Mutopia #1996 (Abel Cheung) CC BY-SA 4.0'),
    A('scriabin21', '練習曲 嬰ハ短調', 'A.スクリャービン', 'Op.2-1', tempo=60, extra='nhp', source='Mutopia #1029 (Guy D. Lederfein) Public Domain'),
    A('easywinners', 'ジ・イージー・ウィナーズ', 'S.ジョプリン', '', tempo=80, source='Mutopia #352 (Tom Harke) Public Domain'),
    A('solace', 'ソレース', 'S.ジョプリン', 'メキシカン・セレナーデ', tempo=72, extra='nhp', source='Mutopia #482 (Magnus Lewis-Smith) Public Domain'),
    A('searchlight', 'サーチライト・ラグ', 'S.ジョプリン', '', tempo=84, source='Mutopia #275 (Chris Sawer) Public Domain'),
    A('elcapitan', 'エル・カピタン', 'J.P.スーザ', '（ピアノ版）', tempo=[(0, 180), (204, 120)], source='Mutopia #600 (Benjamin Bloomfield) Public Domain'),
    A('washingtonpost', 'ワシントン・ポスト', 'J.P.スーザ', '（ピアノ版）', tempo='midi', source='Mutopia #1321 (Renato Biolcati Rinaldi) CC BY-SA 3.0'),
    A('haydn1a', 'ピアノ・ソナタ ト長調 第1楽章', 'F.J.ハイドン', 'Hob.XVI:27 第1楽章', tempo='midi', source='Mutopia #185 (Bas Wassink) Public Domain'),
    A('haydn1c', 'ピアノ・ソナタ ト長調 第3楽章', 'F.J.ハイドン', 'Hob.XVI:27 第3楽章', tempo='midi', source='Mutopia #187 (Bas Wassink) Public Domain'),
    A('haydn2c', 'ピアノ・ソナタ 変ホ長調 第3楽章', 'F.J.ハイドン', 'Hob.XVI:28 第3楽章', tempo='midi', source='Mutopia #212 (Bas Wassink) Public Domain'),
    A('fireworks', '王宮の花火の音楽より「歓喜」', 'G.F.ヘンデル', 'HWV 351 より', tempo='midi', source='Mutopia #1864 (Cyprien Lecourt) Public Domain'),
    A('hgavotte', 'ガヴォット ト長調', 'G.F.ヘンデル', 'HWV 491', tempo='midi', source='Mutopia #151 (Bas Wassink) Public Domain'),
    A('impertinence', 'インパーティネンス', 'G.F.ヘンデル', 'HWV 494', tempo='midi', source='Mutopia #154 (Bas Wassink) Public Domain'),
    A('scarlatti3', 'ソナタ ト長調 K.455', 'D.スカルラッティ', '', tempo='midi', source='Mutopia #2104 (Knute Snortum) CC BY-SA 4.0'),
    A('bachdouble', '2つのヴァイオリンのための協奏曲 第1楽章', 'J.S.バッハ', 'ニ短調 BWV 1043 第1楽章', tempo='midi', tracks={1: ('X', 'vn'), 2: ('X', 'vn'), 3: ('A', 'st'), 4: ('A', 'st'), 5: ('A', 'va'), 6: ('L', 'vc')}, source='Mutopia #3 (David Chan) Public Domain'),
    A('brandenburg5', 'ブランデンブルク協奏曲第5番 第3楽章', 'J.S.バッハ', 'ニ長調 BWV 1050 第3楽章', tempo='midi', source='Mutopia #548 (Joshua Koo) Public Domain'),
    A('italian', 'イタリア協奏曲 第1楽章', 'J.S.バッハ', 'ヘ長調 BWV 971 第1楽章', tempo=112, source='Mutopia #1826 (Boris Dušek and Jay Anderson) CC BY-SA 3.0'),
    A('cellosuite1', '無伴奏チェロ組曲第1番 プレリュード', 'J.S.バッハ', 'ト長調 BWV 1007', tempo='midi', extra='nhp', source='Mutopia #517 (Andreas Scherer) Public Domain'),
    A('impc', '即興曲 ハ短調 Op.90-1', 'F.シューベルト', 'D.899 Op.90-1', tempo='midi', extra='nhp', source='Mutopia #1192 (Ph. Raynaud) Public Domain'),
    A('imp1423', '即興曲 変ロ長調 Op.142-3', 'F.シューベルト', 'D.935 Op.142-3「ロザムンデ」の主題による変奏曲', tempo='midi', source='Mutopia #1721 (Simon Otten) Public Domain'),
    A('marchmil', '軍隊行進曲', 'F.シューベルト', '3 つの軍隊行進曲 D.733 より 第1番（ピアノ連弾）', tempo=132, source='Mutopia #1545 (Ph. Raynaud) Public Domain'),
    A('quartettsatz', '弦楽四重奏曲第12番「四重奏断章」', 'F.シューベルト', 'ハ短調 D.703', gain=0.56, tempo='midi', source='Mutopia #1196 (Ph. Raynaud) Public Domain'),
    A('octet', '弦楽八重奏曲 第1楽章', 'F.メンデルスゾーン', '変ホ長調 Op.20 第1楽章', tempo=116, tracks={1: ('R', 'vn'), 2: ('A', 'vn'), 3: ('A', 'vn'), 4: ('A', 'vn'), 5: ('A', 'va'), 6: ('A', 'va'), 7: ('A', 'vc'), 8: ('L', 'vc')}, source='Mutopia #612 (Alexander Klein) CC BY-SA 4.0'),
    A('tchvc', 'ヴァイオリン協奏曲 ニ長調 第1楽章', 'P.チャイコフスキー', 'Op.35 第1楽章', gain=0.58, tempo='midi', source='Mutopia #466 (Will Oram) Public Domain'),
    A('morningprayer', '朝の祈り', 'P.チャイコフスキー', '「子供のアルバム」Op.39 より', tempo='midi', extra='nhp', source='Mutopia #2032 (Rem Zolotykh) Public Domain'),
    A('wildrider', '勇ましい騎手', 'R.シューマン', '「子供のためのアルバム」Op.68 より', tempo=180, source='Mutopia #655 (Philippe Hézaine) CC BY-SA 2.5'),
    A('merrypeasant', '楽しき農夫', 'R.シューマン', '「子供のためのアルバム」Op.68 より', tempo=112, source='Mutopia #659 (Philippe Hézaine) CC BY-SA 2.5'),
    A('soldiers', '兵士の行進', 'R.シューマン', '「子供のためのアルバム」Op.68 より', tempo=116, source='Mutopia #650 (Philippe Hézaine) CC BY-SA 2.5'),
    A('melodie', 'メロディー', 'R.シューマン', '「子供のためのアルバム」Op.68 より', tempo=92, extra='nhp', source='Mutopia #647 (Philippe Hézaine) CC BY-SA 2.5'),
    A('haschemann', '鬼ごっこ', 'R.シューマン', '「子供の情景」Op.15 より', tempo=132, source='Mutopia #365 (Ying-Chun Liu) CC BY 3.0'),
    A('gluckes', '満足', 'R.シューマン', '「子供の情景」Op.15 より', tempo=76, extra='nhp', source='Mutopia #372 (Ying-Chun Liu) Public Domain'),
    A('intermezzo', '間奏曲 イ長調', 'J.ブラームス', '6 つの小品 Op.118-2', tempo=66, extra='nhp', source='Mutopia #535 (Aron Fay) Public Domain'),
    A('traviata', '「椿姫」前奏曲', 'G.ヴェルディ', '（ピアノ版）', tempo=52, extra='nhp', source='Mutopia #1213 (Alberto Corella) Public Domain'),
    A('brindisi', '乾杯の歌', 'G.ヴェルディ', '「椿姫」より（ピアノ版）', tempo=104, source='Mutopia #1215 (Alberto Corella) Public Domain'),
    A('entracte', '「カルメン」第2幕への間奏曲', 'G.ビゼー', 'アルカラの竜騎兵（ピアノ版）', tempo=112, source='Mutopia #649 (Alex O\'S) CC BY-SA 2.5'),
    A('field', 'ノクターン 第5番', 'J.フィールド', '変ロ長調 H.37', tempo=72, extra='nhp', source='Mutopia #2137 (Alex Schreiber) CC BY-SA 4.0'),
    A('promenade', 'プロムナード', 'M.ムソルグスキー', '「展覧会の絵」より', tempo='midi', extra='nhp', source='Mutopia #475 (Knute Snortum) CC BY-SA 4.0'),
    A('american', '弦楽四重奏曲「アメリカ」第1楽章', 'A.ドヴォルザーク', 'ヘ長調 Op.96 第1楽章', tempo='midi', tracks={1: ('R', 'vn'), 2: ('A', 'vn'), 3: ('A', 'va'), 4: ('L', 'vc')}, source='Mutopia #2211 (Sébastien Manen) Public Domain'),
    A('greensleeves', 'グリーンスリーヴス', 'イングランド民謡', '', tempo=108, extra='nhp', source='Mutopia #1265 (Ralf Axel Gehlert) Public Domain'),
    A('progres', '進歩', 'J.F.F.ブルクミュラー', '25 の練習曲 Op.100 より', tempo='midi', source='Mutopia #215 (Bas Wassink) Public Domain'),
    A('courant', '清い流れ', 'J.F.F.ブルクミュラー', '25 の練習曲 Op.100 より', tempo='midi', source='Mutopia #216 (Bas Wassink) Public Domain'),
    A('chasse', '狩', 'J.F.F.ブルクミュラー', '25 の練習曲 Op.100 より', tempo='midi', source='Mutopia #220 (Bas Wassink) Public Domain'),
    A('babillarde', 'おしゃべり', 'J.F.F.ブルクミュラー', '25 の練習曲 Op.100 より', tempo='midi', source='Mutopia #229 (Bas Wassink) Public Domain'),
    A('estro6', '「調和の霊感」第6番 第1楽章', 'A.ヴィヴァルディ', 'ヴァイオリン協奏曲 イ短調 Op.3-6 RV356 第1楽章', tempo=108, source='Mutopia #2048 (Felix Janda) Public Domain'),
    A('eroica', '交響曲第3番「英雄」第1楽章', 'L.v.ベートーヴェン', '変ホ長調 Op.55 第1楽章', gain=0.82, tempo='midi',
      tracks={1: ('X', 'fl'), 2: ('X', 'ob'), 3: ('X', 'cl'), 4: ('A', 'bn'), 5: ('A', 'hr'), 6: ('A', 'tp'), 7: ('A', 'ti'), 8: ('A', 'st'),
              9: ('X', 'vn'), 10: ('A', 'st'), 11: ('A', 'va'), 12: ('L', 'vc'), 13: ('A', 'cb')},
      source='Mutopia #1655 (Jay Anderson) CC BY-SA 3.0'),
    A('horn4', 'ホルン協奏曲第4番 第3楽章', 'W.A.モーツァルト', '変ホ長調 K.495 第3楽章 ロンド', tempo='midi', meas=3, start=1147,
      tracks={3: ('R', 'hr'), 1: ('A', 'ob'), 2: ('A', 'hr'), 4: ('L', 'st')}, source='Mutopia #1736 (Jay Anderson) CC BY-SA 3.0'),
    A('magnetic', 'マグネティック・ラグ', 'S.ジョプリン', '', tempo=100, source='Mutopia #441 (Kurt Holtrop) Public Domain'),
    A('originalrags', 'オリジナル・ラグズ', 'S.ジョプリン', '', tempo=80, source='Mutopia #345 (Tom Harke) Public Domain'),
    A('handsacross', '海を越えた握手', 'J.P.スーザ', '（ピアノ版）', tempo=240, source='Mutopia #609 (Benjamin Bloomfield) Public Domain'),
    A('sonata19b', 'ピアノ・ソナタ第19番 第2楽章', 'L.v.ベートーヴェン', 'ト短調 Op.49-1 第2楽章 ロンド', tempo='midi', source='Mutopia #913 (Stelios Samelis) Public Domain'),
    A('cprelude17', '前奏曲 第17番', 'F.ショパン', '変イ長調 Op.28-17', tempo='midi', extra='nhp', source='Mutopia #2190 (Knute Snortum) CC BY-SA 4.0'),
    A('sunrise', '弦楽四重奏曲「五度」第1楽章', 'F.J.ハイドン', 'ニ短調 Op.76-2 Hob.III:76 第1楽章', tempo='midi', tracks={1: ('R', 'vn'), 2: ('A', 'vn'), 3: ('A', 'va'), 4: ('L', 'vc')}, source='Mutopia #386 (Maurizio Tomasi) Public Domain'),
    A('wichtige', '重大な出来事', 'R.シューマン', '「子供の情景」Op.15 より', tempo='midi', source='Mutopia #374 (Ying-Chun Liu) CC BY 3.0'),
    A('february', '2月「謝肉祭」', 'P.チャイコフスキー', '「四季」Op.37a より', tempo=112, source='Mutopia #1398 (Till Rettig) Public Domain'),
    A('consolation4', 'コンソレーション 第4番', 'F.リスト', 'S.172', tempo=56, extra='nhp', source='Mutopia #1650 (Ryan Prince) CC BY 3.0'),
    A('polonaiseg', 'ポロネーズ ト短調', 'J.S.バッハ', 'BWV Anh.119（アンナ・マクダレーナ・バッハの音楽帳）', tempo=92, source='Mutopia #1016 (Steven McDougall) Public Domain'),
    A('k457c', 'ピアノ・ソナタ ハ短調 第3楽章', 'W.A.モーツァルト', 'K.457 第3楽章', tempo='midi', source='Mutopia #358 (Will Oram) Public Domain'),
    A('rach234', '前奏曲 ニ長調', 'S.ラフマニノフ', 'Op.23-4', tempo='midi', extra='nhp', source='Mutopia #1993 (Abel Cheung) CC BY-SA 4.0'),
    A('brahmswaltz10', 'ワルツ 第10番', 'J.ブラームス', 'Op.39-10', tempo='midi', source='Mutopia #2164 (John Mamoun) Public Domain'),
]

# ---------------------------------------------------------------- 有名な順 (英語版 Wikipedia の閲覧数) に 350 曲にしたときの分
AUTO3 = [
    A('hallelujah', 'ハレルヤ・コーラス', 'G.F.ヘンデル', 'オラトリオ「メサイア」HWV 56 より（管弦楽）', gain=0.77, tempo=96, source='Mutopia #459 (Joshua Koo) Public Domain'),
    A('schubertave', 'アヴェ・マリア', 'F.シューベルト', 'エレンの歌 第3番 D.839（歌の旋律は声の音色）', tempo=50, tracks={1: ('R', 'vo'), 2: ('M', 'pf'), 3: ('L', 'pf')}, extra='nhp', source='Mutopia #1054 (Ph. Raynaud) Public Domain'),
    A('marseillaise', 'ラ・マルセイエーズ', 'C.J.ルージェ・ド・リール', 'フランス国歌、チェンバロ伴奏', voice='tp', tempo='midi', source='Mutopia #1891 (Coyau) Public Domain'),
    A('miserere', 'ミゼレーレ', 'G.アレグリ', '（合唱）', tempo=100, extra='nhp', source='Mutopia #2158 (Jay Nelsestuen) CC BY-SA 4.0'),
    A('diesirae', '怒りの日', 'W.A.モーツァルト', 'レクイエム K.626 より', gain=0.85, tempo='midi', source='Mutopia #364 (Martin Norbäck) Public Domain'),
    A('sempreLibera', 'ああ、そはかの人か〜花から花へ', 'G.ヴェルディ', '「椿姫」第1幕より（ピアノ版）', tempo=100, source='Mutopia #1399 (Alberto Corella) Public Domain'),
    A('deutschlandlied', 'ドイツの歌', 'F.J.ハイドン', '皇帝讃歌の旋律、ドイツ国歌', tempo='midi', extra='nhp', source='Mutopia #638 (Klaus Rettinghaus) CC BY 4.0'),
    A('wtc6', '平均律クラヴィーア曲集 第1巻 前奏曲 ニ短調', 'J.S.バッハ', 'BWV 851', tempo='midi', source='Mutopia #538 (Davide Castellone) Public Domain'),
    A('goldberg30', 'ゴルトベルク変奏曲 第30変奏', 'J.S.バッハ', 'BWV 988 クオドリベット', tempo=66, extra='nhp', source='Mutopia #1422 (Hajo Dezelski) CC BY-SA 3.0'),
    A('wtc3', '平均律クラヴィーア曲集 第1巻 前奏曲 嬰ハ長調', 'J.S.バッハ', 'BWV 848', tempo='midi', source='Mutopia #561 (Davide Castellone) Public Domain'),
    A('funeral', '葬送行進曲', 'F.ショパン', 'ピアノ・ソナタ第2番 変ロ短調 Op.35 第3楽章', tempo=60, extra='nhp', source='Mutopia #1727 (Roland Goretzki) Public Domain'),
    A('swanee', '故郷の人々（スワニー河）', 'S.C.フォスター', '（ギター）', tempo=84, tracks={1: ('R', 'gt')}, extra='nhp', source='Mutopia #1641 (Louie van Bommel) CC BY-SA 3.0'),
    A('contrapunctus1', 'フーガの技法 コントラプンクトゥス1', 'J.S.バッハ', 'BWV 1080', tempo=100, tracks={1: ('R', 'pf'), 2: ('M', 'pf'), 3: ('M', 'pf'), 4: ('L', 'pf')}, source='Mutopia #693 (Pierre-Luc Gauthier) Public Domain'),
    A('brahmslullaby', '子守歌', 'J.ブラームス', 'Op.49-4（歌は声の音色）', tempo=92, tracks={1: ('R', 'vo'), 2: ('A', 'vo'), 3: ('A', 'vo'), 4: ('A', 'vo'), 5: ('A', 'pf'), 6: ('L', 'pf')}, extra='nhp', source='Mutopia #1037 (森 章吾) Public Domain'),
    A('chaconne', 'シャコンヌ', 'J.S.バッハ', '無伴奏ヴァイオリン・パルティータ第2番 BWV 1004 より', tempo=60, tracks={1: ('R', 'vn')}, source='Mutopia #1426 (Hajo Dezelski) CC BY-SA 3.0'),
    A('erlkonig', '魔王', 'F.シューベルト', 'D.328（歌の旋律は声の音色）', tempo=150, tracks={1: ('R', 'vo'), 2: ('M', 'pf'), 3: ('L', 'pf')}, source='Mutopia #1030 (Ph. Raynaud) Public Domain'),
    A('cellosuite3', '無伴奏チェロ組曲第3番 プレリュード', 'J.S.バッハ', 'ハ長調 BWV 1009', tempo='midi', source='Mutopia #890 (Stelios Samelis) Public Domain'),
    A('giselle', '「ジゼル」第1幕のパ・ド・ドゥ', 'A.アダン', 'バレエ「ジゼル」より（ピアノ版）', tempo='midi', source='Mutopia #897 (Laurence Sardain) Public Domain'),
    A('goldberg1', 'ゴルトベルク変奏曲 第1変奏', 'J.S.バッハ', 'BWV 988', tempo=100, source='Mutopia #980 (JD Erickson) CC BY-SA 3.0'),
    A('pavane', 'パヴァーヌ', 'G.フォーレ', 'Op.50（フルートとギター）', tempo=66, extra='nhp', source='Mutopia #2196 (Gabriel Hondet) CC BY-SA 4.0'),
    A('wtc10', '平均律クラヴィーア曲集 第1巻 前奏曲 ホ短調', 'J.S.バッハ', 'BWV 855', tempo='midi', source='Mutopia #545 (Davide Castellone) Public Domain'),
    A('fidelio', '「フィデリオ」序曲', 'L.v.ベートーヴェン', 'Op.72', tempo='midi', source='Mutopia #377 (Will Oram) Public Domain'),
    A('ricercar6', '6声のリチェルカーレ', 'J.S.バッハ', '「音楽の捧げもの」BWV 1079 より', tempo='midi', source='Mutopia #702 (Arnaud Gossart) Public Domain'),
    A('brandenburg1', 'ブランデンブルク協奏曲第1番 第1楽章', 'J.S.バッハ', 'ヘ長調 BWV 1046', gain=0.65, tempo='midi', source='Mutopia #1136 (Ben Stewart) CC BY 3.0'),
    A('quartet14', '弦楽四重奏曲第14番 より', 'L.v.ベートーヴェン', '嬰ハ短調 Op.131', tempo='midi', extra='nhp', source='Mutopia #594 (Will Oram) CC BY-SA 2.5'),
    A('aveverum', 'アヴェ・ヴェルム・コルプス', 'W.A.モーツァルト', 'K.618（合唱）', tempo=60, tracks={1: ('R', 'vo'), 4: ('L', 'vo')}, extra='nhp', source='Mutopia #1708 (Klaus Rettinghaus) CC BY 4.0'),
    A('forelle', 'ます', 'F.シューベルト', 'D.550（歌の旋律はクラリネット）', tempo='midi', source='Mutopia #502 (Maurizio Tomasi) Public Domain'),
    A('hardtimes', 'つらい時代はもう来ない', 'S.C.フォスター', '（歌とピアノ、旋律はヴァイオリン）', tempo='midi', extra='nhp', source='Mutopia #371 (Stan Sanderson) Public Domain'),
    A('wtc5', '平均律クラヴィーア曲集 第1巻 前奏曲 ニ長調', 'J.S.バッハ', 'BWV 850', tempo=84, source='Mutopia #1496 (Itay Perl) Public Domain'),
    A('cellosuite6', '無伴奏チェロ組曲第6番 プレリュード', 'J.S.バッハ', 'ニ長調 BWV 1012', tempo=108, source='Mutopia #1494 (Hajo Dezelski) CC BY-SA 3.0'),
    A('caprice1', 'カプリース第1番', 'N.パガニーニ', '24のカプリース Op.1 より', gain=0.85, tempo=66, source='Mutopia #995 (Andrew Buck) CC BY-SA 3.0'),
    A('dehvieni', '窓辺に出でよ', 'W.A.モーツァルト', '「ドン・ジョヴァンニ」K.527 より（マンドリンはギターの音色）', tempo='midi', extra='nhp', source='Mutopia #189 (Erik Sandberg) Public Domain'),
    A('pathetique1', '悲愴 第1楽章', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第8番 ハ短調 Op.13 第1楽章（序奏を省略）', tempo='midi', meas=4, start=40, source='Mutopia #299 (Chris Sawer) Public Domain'),
    A('traviatawaltz', '「椿姫」第1幕のワルツと二重唱', 'G.ヴェルディ', '（ピアノ版）', tempo=160, source='Mutopia #1216 (Alberto Corella) Public Domain'),
    A('pc3', 'ピアノ協奏曲第3番 第1楽章', 'L.v.ベートーヴェン', 'ハ短調 Op.37 第1楽章', gain=0.91, tempo='midi', source='Mutopia #899 (Stelios Samelis) Public Domain'),
    A('nocturne93', 'ノクターン 第3番', 'F.ショパン', '夜想曲 ロ長調 Op.9-3', tempo='midi', source='Mutopia #1955 (Glen Larsen) CC BY-SA 4.0'),
    A('ichgrolle', '恨みはしない', 'R.シューマン', '「詩人の恋」Op.48 より（歌の旋律は声の音色）', tempo=72, tracks={1: ('R', 'vo'), 2: ('M', 'pf'), 3: ('L', 'pf')}, extra='nhp', source='Mutopia #309 (Alexandre Benéteau) Public Domain'),
    A('allemande1004', 'アルマンド', 'J.S.バッハ', '無伴奏ヴァイオリン・パルティータ第2番 BWV 1004 より', tempo=66, tracks={1: ('R', 'vn')}, extra='nhp', source='Mutopia #1423 (Hajo Dezelski) CC BY-SA 3.0'),
    A('midsummer5', '「夏の夜の夢」間奏曲', 'F.メンデルスゾーン', 'Op.61 より', gain=0.71, tempo='midi', source='Mutopia #80 (Felix Braun) Public Domain'),
    A('french5', 'フランス組曲第5番 より', 'J.S.バッハ', 'ト長調 BWV 816', tempo=80, source='Mutopia #99 (Joel Mayes) Public Domain'),
    A('achichfuhl', 'ああ、私にはわかる', 'W.A.モーツァルト', '「魔笛」K.620 より パミーナのアリア', gain=0.9, tempo='midi', extra='nhp', source='Mutopia #252 (Deborah Lowrey) Public Domain'),
    A('zingarelle', 'ジプシー娘たちの合唱', 'G.ヴェルディ', '「椿姫」第2幕より（ピアノ版）', tempo=120, source='Mutopia #1512 (Alberto Corella) Public Domain'),
    A('partita2', 'パルティータ第2番 シンフォニア', 'J.S.バッハ', 'ハ短調 BWV 826', tempo='midi', source='Mutopia #602 (Carl Bolstad) Public Domain'),
    A('bvc1', 'ヴァイオリン協奏曲 ニ長調 第1楽章', 'L.v.ベートーヴェン', 'Op.61 第1楽章', gain=0.57, tempo='midi', source='Mutopia #990 (Stelios Samelis) Public Domain'),
    A('passacaglia', 'パッサカリアとフーガ ハ短調', 'J.S.バッハ', 'BWV 582', tempo=66, source='Mutopia #741 (Urs Metzger) Public Domain'),
    A('k331var1', 'ピアノ・ソナタ第11番 第1楽章 第1変奏', 'W.A.モーツァルト', 'イ長調 K.331（トルコ行進曲付き）', tempo=66, source='Mutopia #615 (Stelios Samelis) Public Domain'),
    A('ballade4', 'バラード 第4番', 'F.ショパン', 'ヘ短調 Op.52（中間を省略）', tempo=66, source='Mutopia #422 (Bruce J Keeler) Public Domain'),
    A('gretchen', '糸を紡ぐグレートヒェン', 'F.シューベルト', 'D.118（歌の旋律はクラリネット）', tempo='midi', source='Mutopia #503 (Maurizio Tomasi) Public Domain'),
    A('sicilienne', 'シシリエンヌ', 'G.フォーレ', 'Op.78（ギター）', tempo=75, tracks={1: ('R', 'gt')}, extra='nhp', source='Mutopia #636 (Federico Bruni) Public Domain'),
    A('gondellied306', 'ヴェネツィアの舟歌 Op.30-6', 'F.メンデルスゾーン', '無言歌集 より', tempo=78, extra='nhp', source='Mutopia #1741 (Ryan Prince) Public Domain'),
    A('english2', 'イギリス組曲第2番 ブーレ', 'J.S.バッハ', 'イ短調 BWV 807', tempo='midi', source='Mutopia #82 (Allen Garvin) Public Domain'),
    A('fuga1', '平均律クラヴィーア曲集 第1巻 フーガ ハ長調', 'J.S.バッハ', 'BWV 846', tempo='midi', extra='nhp', source='Mutopia #4 (Andreas Scherer) Public Domain'),
    A('heidenroslein', '野ばら', 'F.シューベルト', 'D.257（歌の旋律はオーボエ）', tempo=72, extra='nhp', source='Mutopia #1555 (Ph. Raynaud) Public Domain'),
    A('musicaljoke', '音楽の冗談 第1楽章', 'W.A.モーツァルト', 'K.522', tempo='midi', source='Mutopia #553 (Martin Willett) Public Domain'),
    A('turkishb', '6 つの変奏曲（トルコ行進曲の主題）', 'L.v.ベートーヴェン', 'Op.76', tempo=116, source='Mutopia #934 (Stelios Samelis) Public Domain'),
    A('caprice3', 'カプリース第3番', 'N.パガニーニ', '24のカプリース Op.1 より', tempo=60, source='Mutopia #1459 (Andrew Buck) CC BY-SA 3.0'),
    A('dissonance', '弦楽四重奏曲第19番「不協和音」第1楽章', 'W.A.モーツァルト', 'ハ長調 K.465 第1楽章', tempo=[(0, 48), (66, 132)], tail=False, source='Mutopia #279 (Maurizio Tomasi) Public Domain'),
    A('priests', '僧侶の行進', 'W.A.モーツァルト', '「魔笛」K.620 より', gain=0.85, tempo='midi', extra='nhp', source='Mutopia #260 (Deborah Lowrey) Public Domain'),
    A('bminormass', 'ロ短調ミサ より アリア', 'J.S.バッハ', 'BWV 232', tempo=72, extra='nhp', source='Mutopia #1462 (Jay Anderson) CC BY-SA 3.0'),
    A('andiemusik', '音楽に寄す', 'F.シューベルト', 'D.547（歌の旋律はクラリネット）', tempo='midi', extra='nhp', source='Mutopia #1001 (Ph. Raynaud) Public Domain'),
    A('kreutzer1', 'クロイツェル・ソナタ 第1楽章', 'L.v.ベートーヴェン', 'ヴァイオリン・ソナタ第9番 イ長調 Op.47 第1楽章（序奏を省略）', tempo='midi', meas=4, start=53, source='Mutopia #922 (Stelios Samelis) Public Domain'),
    A('bvc2', 'ヴァイオリン協奏曲 ニ長調 第2楽章', 'L.v.ベートーヴェン', 'Op.61 第2楽章', tempo='midi', extra='nhp', source='Mutopia #1021 (Stelios Samelis) Public Domain'),
    A('tempest2', 'テンペスト 第2楽章', 'L.v.ベートーヴェン', 'ピアノ・ソナタ第17番 ニ短調 Op.31-2 第2楽章', tempo='midi', extra='nhp', source='Mutopia #1510 (Stelios Samelis) Public Domain'),
    A('fledermaus', 'お客を招くのが好き', 'J.シュトラウス2世', '「こうもり」より オルロフスキーのアリア', tempo='midi', source='Mutopia #2178 (Adriane C. Fox) CC BY-SA 4.0'),
    A('sym25b', '交響曲第25番 第2楽章', 'W.A.モーツァルト', 'ト短調 K.183 第2楽章', tempo='midi', extra='nhp', source='Mutopia #1381 (Stelios Samelis) Public Domain'),
    A('widmung', '献呈', 'R.シューマン', '「ミルテの花」Op.25 より（歌の旋律は声の音色）', tempo='midi', tracks={1: ('R', 'vo'), 2: ('M', 'pf'), 3: ('L', 'pf')}, source='Mutopia #588 (Daniel Johnson) Public Domain'),
    A('carasposa', 'いとしい花嫁', 'G.F.ヘンデル', '「リナルド」HWV 7 より（歌の旋律はヴァイオリン）', tempo='midi', extra='nhp', source='Mutopia #1308 (Björn Sothmann) CC BY-SA 3.0'),
    A('razumovsky3', 'ラズモフスキー第3番 第2楽章', 'L.v.ベートーヴェン', '弦楽四重奏曲第9番 ハ長調 Op.59-3 第2楽章', tempo='midi', extra='nhp', source='Mutopia #1041 (Stelios Samelis) Public Domain'),
    A('volkslied', '無言歌「民謡」', 'F.メンデルスゾーン', 'Op.53-5', tempo='midi', source='Mutopia #592 (Stelios Samelis) Public Domain'),
    A('french3', 'フランス組曲第3番 より', 'J.S.バッハ', 'ロ短調 BWV 814', tempo='midi', source='Mutopia #100 (Knute Snortum and Joel Mayes) CC BY-SA 4.0'),
    A('prelude999', 'プレリュード ハ短調', 'J.S.バッハ', 'BWV 999（ギター）', tempo='midi', extra='nhp', source='Mutopia #60 (Jakob Bagterp) Public Domain'),
    A('deathmaiden', '死と乙女', 'F.シューベルト', 'D.531（歌の旋律は声の音色）', tempo=66, tracks={1: ('R', 'vo'), 2: ('M', 'pf'), 3: ('L', 'pf')}, extra='nhp', source='Mutopia #1544 (Ph. Raynaud) Public Domain'),
    A('partita1', 'パルティータ第1番 より', 'J.S.バッハ', '変ロ長調 BWV 825', tempo='midi', source='Mutopia #474 (Carl Bolstad) Public Domain'),
    A('sonata1a', 'ピアノ・ソナタ第1番 第1楽章', 'L.v.ベートーヴェン', 'ヘ短調 Op.2-1 第1楽章', tempo='midi', source='Mutopia #1211 (Stelios Samelis) Public Domain'),
    A('august', '8月「刈り入れ」', 'P.チャイコフスキー', '「四季」Op.37a より', tempo='midi', source='Mutopia #803 (Till Rettig) Public Domain'),
    A('bayadere', '「ラ・バヤデール」第2幕より', 'L.ミンクス', '（ピアノ版）', tempo='midi', extra='nhp', source='Mutopia #892 (Laurence Sardain) Public Domain'),
    A('gassenhauer', '街の歌 第1楽章', 'L.v.ベートーヴェン', 'ピアノ三重奏曲第4番 変ロ長調 Op.11 第1楽章', tempo='midi', source='Mutopia #1197 (Stelios Samelis) Public Domain'),
    A('caprice23', 'カプリース第23番', 'N.パガニーニ', '24のカプリース Op.1 より', gain=0.85, tempo='midi', source='Mutopia #1999 (Samuel Rummel) CC BY-SA 4.0'),
    A('sonata24b', 'ピアノ・ソナタ第24番「テレーゼ」第2楽章', 'L.v.ベートーヴェン', '嬰ヘ長調 Op.78 第2楽章', tempo='midi', source='Mutopia #1161 (Stelios Samelis) Public Domain'),
    A('bachvce', 'ヴァイオリン協奏曲 ホ長調 第1楽章', 'J.S.バッハ', 'BWV 1042', tempo='midi', tracks={1: ('X', 'vn'), 2: ('A', 'st'), 3: ('A', 'st'), 4: ('A', 'va'), 5: ('L', 'vc')}, source='Mutopia #29 (David Chan) Public Domain'),
    A('bourreeem', 'ブーレ ホ短調', 'J.S.バッハ', 'リュート組曲 BWV 996 より', tempo='midi', source='Mutopia #1743 (Rudy Matela) Public Domain'),
    A('chromatic', '半音階的幻想曲', 'J.S.バッハ', 'BWV 903', tempo=72, source='Mutopia #1603 (Greg Louis) Public Domain'),
    A('coldsong', '寒さの歌', 'H.パーセル', '「アーサー王」より（歌の旋律は声の音色）', tempo='midi', extra='nhp', source='Mutopia #2243 Public Domain'),
    A('kegelstatt', 'ケーゲルシュタット・トリオ 第1楽章', 'W.A.モーツァルト', '変ホ長調 K.498', tempo='midi', source='Mutopia #250 (Maurizio Tomasi) Public Domain'),
    A('godsave', '「ゴッド・セイヴ・ザ・キング」による変奏曲', 'L.v.ベートーヴェン', 'WoO 78', tempo='midi', source='Mutopia #1024 (Stelios Samelis) Public Domain'),
    A('cprelude6', '前奏曲 第6番', 'F.ショパン', 'ロ短調 Op.28-6', tempo='midi', extra='nhp', source='Mutopia #469 (Magnus Lewis-Smith) Public Domain'),
    A('scriabin11', '前奏曲 Op.11 より', 'A.スクリャービン', '24の前奏曲 Op.11', tempo=140, source='Mutopia #1779 (Keith OHara) Public Domain'),
    A('curiose', '不思議なお話', 'R.シューマン', '「子供の情景」Op.15 より', tempo=112, source='Mutopia #355 (Ying-Chun Liu) CC BY 3.0'),
    A('siciliano', 'シチリアーノ', 'J.S.バッハ', 'フルート・ソナタ 変ホ長調 BWV 1031 より（フルートとギター）', tempo=66, extra='nhp', source='Mutopia #1535 (Mike Blackstock) Public Domain'),
    A('horn1', 'ホルン協奏曲第1番 第1楽章', 'W.A.モーツァルト', 'ニ長調 K.412', tempo=120, tracks={1: ('X', 'hr'), 2: ('A', 'ob'), 3: ('A', 'ob'), 4: ('X', 'vn'), 5: ('A', 'vn'), 6: ('A', 'va'), 7: ('L', 'vc')}, source='Mutopia #918 (Jay Anderson) CC BY-SA 3.0'),
    A('cprelude1', '前奏曲 第1番', 'F.ショパン', 'ハ長調 Op.28-1', tempo='midi', source='Mutopia #411 (Donald Axel) CC BY-SA 4.0'),
    A('quartet4', '弦楽四重奏曲第4番 第1楽章', 'L.v.ベートーヴェン', 'ハ短調 Op.18-4', tempo=132, tail=False, source='Mutopia #790 (Stelios Samelis) Public Domain'),
    A('horntrio', 'ホルン三重奏曲 第1楽章', 'J.ブラームス', '変ホ長調 Op.40', tempo='midi', tail=False, extra='nhp', source='Mutopia #833 (Jay Anderson) Public Domain'),
    A('caprichoarabe', 'アラビア風奇想曲', 'F.タレガ', '（ギター）', tempo=72, tracks={1: ('R', 'gt')}, extra='nhp', source='Mutopia #1951 (Glen Larsen) CC BY-SA 4.0'),
    A('queennight', '夜の女王のアリア', 'W.A.モーツァルト', '「魔笛」K.620 より 復讐の炎は地獄のようにわが心に燃え（歌の旋律は声の音色）', gain=0.72, tempo='midi', tracks={1: ('X', 'fl'), 2: ('X', 'ob'), 3: ('A', 'bn'), 4: ('A', 'hr'), 5: ('A', 'tp'), 6: ('A', 'ti'), 7: ('X', 'vn'), 8: ('A', 'vn'), 9: ('A', 'va'), 10: ('A', 'vc'), 11: ('L', 'cb'), 12: ('X', 'vo')}, source='Mutopia #266 (Deborah Lowrey) Public Domain'),
    A('bittendes', 'おねだり', 'R.シューマン', '「子供の情景」Op.15 より', tempo=66, extra='nhp', source='Mutopia #366 (Ying-Chun Liu) CC BY 3.0'),
    A('minuetgm', 'メヌエット ト短調', 'C.ペツォールト', 'BWV Anh.115（アンナ・マクダレーナ・バッハの音楽帳）', tempo=120, source='Mutopia #76 (Allen Garvin) Public Domain'),
    A('cprelude8', '前奏曲 第8番', 'F.ショパン', '嬰ヘ短調 Op.28-8', tempo='midi', source='Mutopia #2166 (Knute Snortum) CC BY-SA 4.0'),
    A('aufdemwasser', '水の上で歌う', 'F.シューベルト', 'D.774（歌の旋律は声の音色）', tempo=90, tracks={1: ('X', 'vo'), 2: ('R', 'pf'), 3: ('L', 'pf')}, source='Mutopia #1052 (Ph. Raynaud) Public Domain'),
    A('sonata6b', 'ピアノ・ソナタ第6番 第2楽章', 'L.v.ベートーヴェン', 'ヘ長調 Op.10-2 第2楽章', tempo='midi', source='Mutopia #993 (Stelios Samelis) Public Domain'),
    A('preludio1006', 'プレリュード（ヴァイオリン）', 'J.S.バッハ', '無伴奏ヴァイオリン・パルティータ第3番 BWV 1006 より', tempo=126, tracks={1: ('R', 'vn')}, source='Mutopia #1469 (Hajo Dezelski) CC BY-SA 3.0'),
    A('consolation1', 'コンソレーション 第1番', 'F.リスト', 'S.172', tempo=72, extra='nhp', source='Mutopia #1654 (Ryan Prince) CC BY 3.0'),
    A('organsonata6', 'オルガン・ソナタ第6番 フィナーレ', 'F.メンデルスゾーン', 'Op.65-6（ピアノ譜）', tempo=90, extra='nhp', source='Mutopia #1383 (Pierre Pouillon) Public Domain'),
    A('cprelude10', '前奏曲 第10番', 'F.ショパン', '嬰ハ短調 Op.28-10', tempo='midi', source='Mutopia #2171 (Knute Snortum) CC BY-SA 4.0'),
    A('albumblatt', 'アルバムの綴り ホ短調', 'E.グリーグ', '抒情小曲集 Op.12-7', tempo='midi', source='Mutopia #2194 (Knute Snortum) CC BY-SA 4.0'),
    A('wiegenlied', '子守歌', 'F.シューベルト', 'D.498（歌の旋律は声の音色）', tempo=60, tracks={1: ('R', 'vo'), 5: ('A', 'pf'), 6: ('L', 'pf')}, extra='nhp', source='Mutopia #1040 (Shogo Mori) Public Domain'),
    A('horn2', 'ホルン協奏曲第2番 第1楽章', 'W.A.モーツァルト', '変ホ長調 K.417', tempo='midi', source='Mutopia #901 (Jay Anderson) Public Domain'),
    A('ansylvia', 'シルヴィアに', 'F.シューベルト', 'D.891（歌の旋律はフルート）', tempo='midi', extra='nhp', source='Mutopia #28 (Peter Chubb) Public Domain'),
    A('haffner', 'セレナード「ハフナー」より ロンド', 'W.A.モーツァルト', 'ニ長調 K.250', tempo='midi', source='Mutopia #1952 (Felix Janda) Public Domain'),
    A('minuetam', 'メヌエット イ短調', 'J.S.バッハ', 'BWV Anh.120（アンナ・マクダレーナ・バッハの音楽帳）', tempo='midi', extra='nhp', source='Mutopia #1612 (Steven McDougall) Public Domain'),
    A('k309', 'ピアノ・ソナタ第7番 第1楽章', 'W.A.モーツァルト', 'ハ長調 K.309', tempo='midi', source='Mutopia #1379 (Stelios Samelis) Public Domain'),
    A('cprelude22', '前奏曲 第22番', 'F.ショパン', 'ト短調 Op.28-22', tempo='midi', source='Mutopia #2214 (Knute Snortum) CC BY-SA 4.0'),
    A('vsonata7', 'ヴァイオリン・ソナタ第7番 第1楽章', 'L.v.ベートーヴェン', 'ハ短調 Op.30-2', tempo='midi', source='Mutopia #945 (Stelios Samelis) Public Domain'),
    A('sonata5a', 'ピアノ・ソナタ第5番 第1楽章', 'L.v.ベートーヴェン', 'ハ短調 Op.10-1 第1楽章', tempo='midi', source='Mutopia #778 (Stelios Samelis) Public Domain'),
    A('cprelude19', '前奏曲 第19番', 'F.ショパン', '変ホ長調 Op.28-19', tempo='midi', source='Mutopia #2192 (Knute Snortum) CC BY-SA 4.0'),
    A('romanticpieces', 'ロマンティックな小品 より', 'A.ドヴォルザーク', 'Op.75（ヴァイオリンとピアノ）', tempo=76, extra='nhp', source='Mutopia #1948 (Felix Janda) Public Domain'),
    A('lisztballade2', 'バラード 第2番', 'F.リスト', 'ロ短調 S.171', tempo='midi', tail=False, source='Mutopia #236 (Vassily Checkin) Public Domain'),
    A('gigue1006', 'ジーグ', 'J.S.バッハ', '無伴奏ヴァイオリン・パルティータ第3番 BWV 1006 より', tempo=150, tracks={1: ('R', 'vn')}, source='Mutopia #1475 (Hajo Dezelski) CC BY-SA 3.0'),
    A('huntquartet', '弦楽四重奏曲第17番「狩」第1楽章', 'W.A.モーツァルト', '変ロ長調 K.458', gain=0.82, tempo='midi', source='Mutopia #277 (Maurizio Tomasi) Public Domain'),
    A('fuga2', '平均律クラヴィーア曲集 第1巻 フーガ ハ短調', 'J.S.バッハ', 'BWV 847', tempo='midi', source='Mutopia #1941 (Urs Metzger) CC BY-SA 4.0'),
    A('nouvelle1', '3つの新しい練習曲 第1番', 'F.ショパン', 'ヘ短調', tempo='midi', source='Mutopia #1895 (Romain Behar) Public Domain'),
    A('imp1421', '即興曲 ヘ短調 Op.142-1', 'F.シューベルト', 'D.935 Op.142-1', tempo='midi', source='Mutopia #1194 (Ph. Raynaud) Public Domain'),
    A('ichliebedich', '君を愛す', 'E.グリーグ', 'Op.5-3（歌の旋律は声の音色）', tempo='midi', tracks={1: ('R', 'vo'), 2: ('M', 'pf'), 3: ('L', 'pf')}, extra='nhp', source='Mutopia #586 (Daniel Johnson) Public Domain'),
    A('romanze282', 'ロマンス 嬰ヘ長調', 'R.シューマン', '3つのロマンス Op.28-2', tempo=75, extra='nhp', source='Mutopia #314 (rune@zedeler.dk) Public Domain'),
    A('morceau', '演奏会用小品', 'C.サン＝サーンス', 'ホルンのための Op.94', tempo='midi', source='Mutopia #27 (Han-Wen Nienhuys) Public Domain'),
    A('enfantillages', '子供の音楽集', 'E.サティ', '（ピアノ）', tempo='midi', source='Mutopia #2132 (Frédéric Duperray) CC BY-SA 4.0'),
    A('toccata910', 'トッカータ 嬰ヘ短調', 'J.S.バッハ', 'BWV 910', tempo=72, source='Mutopia #1814 (Imre Polik) Public Domain'),
    A('prelude45', '前奏曲 嬰ハ短調 Op.45', 'F.ショパン', '', tempo=66, extra='nhp', source='Mutopia #1776 (Keith OHara) Public Domain'),
    A('k457b', 'ピアノ・ソナタ ハ短調 第2楽章', 'W.A.モーツァルト', 'K.457 第2楽章', tempo='midi', extra='nhp', source='Mutopia #357 (Will Oram) Public Domain'),
    A('bourree1006', 'ブーレ（ヴァイオリン）', 'J.S.バッハ', '無伴奏ヴァイオリン・パルティータ第3番 BWV 1006 より', tempo=160, tracks={1: ('R', 'vn')}, source='Mutopia #1474 (Hajo Dezelski) CC BY-SA 3.0'),
    A('mazurka331', 'マズルカ Op.33-1', 'F.ショパン', '嬰ト短調', tempo=112, extra='nhp', source='Mutopia #1682 (Ryan Prince) CC BY 3.0'),
    A('rimskyetude', '練習曲 Op.11-4', 'N.リムスキー＝コルサコフ', '', tempo=120, source='Mutopia #1600 (Thomas Amthor) CC BY-SA 3.0'),
    A('prelude544', '前奏曲とフーガ ロ短調', 'J.S.バッハ', 'BWV 544（オルガン）', tempo='midi', source='Mutopia #1624 (Urs Metzger) CC BY-SA 3.0'),
    A('mazurka61', 'マズルカ Op.6-1', 'F.ショパン', '嬰ヘ短調', tempo=132, source='Mutopia #1687 (Ryan Prince) CC BY 3.0'),
    A('etude109', '練習曲 Op.10-9', 'F.ショパン', 'ヘ短調', tempo='midi', source='Mutopia #484 (Roland Goretzki) Public Domain'),
    A('apresunreve', '夢のあとに', 'G.フォーレ', 'Op.7-1（歌の旋律は声の音色）', tempo=66, tracks={1: ('R', 'vo'), 2: ('M', 'pf'), 3: ('L', 'pf')}, extra='nhp', source='Mutopia #368 (Tak-Shing Chan) Public Domain'),
    A('fuga1001', 'フーガ（ヴァイオリン）', 'J.S.バッハ', '無伴奏ヴァイオリン・ソナタ第1番 BWV 1001 より', tempo=76, tracks={1: ('R', 'vn')}, source='Mutopia #1438 (Hajo Dezelski) CC BY-SA 3.0'),
    A('andantek315', 'フルートと管弦楽のためのアンダンテ', 'W.A.モーツァルト', 'ハ長調 K.315', gain=0.75, tempo='midi', extra='nhp', source='Mutopia #344 (Maurizio Tomasi) Public Domain'),
    A('kingcotton', 'キング・コットン', 'J.P.スーザ', '（ピアノ版）', tempo=180, source='Mutopia #634 (Benjamin Bloomfield) Public Domain'),
    A('jagerlied', '狩の歌', 'R.シューマン', '「子供のためのアルバム」Op.68 より', tempo=168, source='Mutopia #691 (Philippe Hézaine) CC BY-SA 3.0'),
    A('sonata25b', 'ピアノ・ソナタ第25番 第2楽章', 'L.v.ベートーヴェン', 'ト長調 Op.79「かっこう」第2楽章', tempo='midi', extra='nhp', source='Mutopia #956 (Stelios Samelis) Public Domain'),
    A('sonata19a', 'ピアノ・ソナタ第19番 第1楽章', 'L.v.ベートーヴェン', 'ト短調 Op.49-1 第1楽章', tempo='midi', extra='nhp', source='Mutopia #912 (Stelios Samelis) Public Domain'),
    A('hornquintet', 'ホルン五重奏曲 第1楽章', 'W.A.モーツァルト', '変ホ長調 K.407', tempo='midi', tail=False, source='Mutopia #1369 (Jay Anderson) CC BY-SA 3.0'),
    A('marinersong', 'イタリアの船乗りの歌', 'R.シューマン', '「子供のためのアルバム」Op.68 より', tempo='midi', source='Mutopia #688 (Philippe Hézaine) CC BY-SA 2.5'),
    A('invincible', '無敵の鷲', 'J.P.スーザ', '（ピアノ版）', tempo=180, source='Mutopia #624 (Benjamin Bloomfield) Public Domain'),
    A('sheherazade68', 'シェエラザード', 'R.シューマン', '「子供のためのアルバム」Op.68 より', tempo=66, extra='nhp', source='Mutopia #692 (Philippe Hézaine) CC BY-SA 2.5'),
    A('littleprelude1', '小前奏曲 ハ長調', 'J.S.バッハ', 'BWV 924', tempo=66, extra='nhp', source='Mutopia #978 (JD Erickson) CC BY-SA 3.0'),
    A('giguek574', '小さなジーグ', 'W.A.モーツァルト', 'ト長調 K.574', tempo='midi', source='Mutopia #239 (Maurizio Tomasi) Public Domain'),
    A('ssromance', 'ロマンス', 'C.サン＝サーンス', 'ホルンとピアノのための Op.36', tempo=72, extra='nhp', source='Mutopia #1055 (Jay Anderson) Public Domain'),
    A('ifyeloveme', 'もし汝らわれを愛さば', 'T.タリス', '（合唱）', tempo='midi', extra='nhp', source='Mutopia #412 (Stan Sanderson) Public Domain'),
    A('rach231', '前奏曲 嬰ヘ短調', 'S.ラフマニノフ', 'Op.23-1', tempo='midi', extra='nhp', source='Mutopia #1958 (Abel Cheung) CC BY-SA 4.0'),
    A('firstloss', '初めての悲しみ', 'R.シューマン', '「子供のためのアルバム」Op.68 より', tempo='midi', extra='nhp', source='Mutopia #676 (Philippe Hézaine) CC BY-SA 2.5'),
    A('scriabin16', '前奏曲 Op.16-1', 'A.スクリャービン', 'ロ長調', tempo='midi', extra='nhp', source='Mutopia #759 (Philippe Hézaine) CC BY-SA 2.5'),
    A('rach239', '前奏曲 変ホ短調', 'S.ラフマニノフ', 'Op.23-9', tempo='midi', source='Mutopia #2052 (Joram Berger) CC BY-SA 4.0'),
    A('fairest', 'いとも麗しき人', 'J.P.スーザ', '（吹奏楽）', gain=0.73, tempo=120, source='Mutopia #1643 (Garrett Fitzgerald) Public Domain'),
    A('horn3', 'ホルン協奏曲第3番 第3楽章', 'W.A.モーツァルト', '変ホ長調 K.447 第3楽章', tempo='midi', meas=3, start=1057, source='Mutopia #1735 (Jay Anderson) CC BY-SA 3.0'),
    A('berceusedolly', '子守歌', 'G.フォーレ', '組曲「ドリー」Op.56 より（フルートとギター）', tempo=76, extra='nhp', source='Mutopia #1536 (Mike Blackstock) Public Domain'),
    A('presto1001', 'プレスト（ヴァイオリン）', 'J.S.バッハ', '無伴奏ヴァイオリン・ソナタ第1番 BWV 1001 より', gain=0.85, tempo=150, tracks={1: ('R', 'vn')}, source='Mutopia #1439 (Hajo Dezelski) CC BY-SA 3.0'),
    A('peacherine', 'ピーチェリン・ラグ', 'S.ジョプリン', '', tempo=84, source='Mutopia #335 (Antonio Palamà) Public Domain'),
    A('brahmswaltz3', 'ワルツ 第3番', 'J.ブラームス', 'Op.39-3（ギター）', tempo=120, extra='nhp', source='Mutopia #264 (P. Bozzo) Public Domain'),
    A('menuettk2', 'メヌエット ヘ長調', 'W.A.モーツァルト', 'K.2', tempo=112, extra='nhp', source='Mutopia #1770 (Nicolas Morant) Public Domain'),
]

SONGS += AUTO + AUTO2 + AUTO3
# 選曲画面の並び (標準): 曲名のよみの順。番号は数の順 (第2番 < 第10番)、四季は春・夏・秋・冬の順
YOMI = {'air': 'じーせんじょうのありあ', 'clairdelune': 'つきのひかり', 'january': 'いちがつろばたにて',
        'february': 'にがつしゃにくさい', 'bachdouble': 'ふたつのゔぁいおりんのためのきょうそうきょく', 'octet': 'げんがくはちじゅうそうきょく',
        'diesirae': 'いかりのひ', 'sempreLibera': 'ああそはかのひとかはなからはなへ', 'ricercar6': 'ろくせいのりちぇるかーれ',
        'ichliebedich': 'きみをあいす', 'littleprelude1': 'しょうぜんそうきょくはちょうちょう', 'fairest': 'いともうるわしきひと',
        'caprichoarabe': 'あらびあふうきそうきょく', 'volkslied': 'むごんか「みんよう」', 'turkishb': 'むっつのへんそうきょく',
        'nouvelle1': 'みっつのあたらしいれんしゅうきょく', 'august': 'はちがつかりいれ'}  # よみを自動で作れない曲名


def sort_key(song):
    t = song.title
    for i, w in enumerate('春夏秋冬'):
        t = t.replace(f'「{w}」', f'「{i}」')
    t = t.replace('「', '').replace('」', '')  # かぎ括弧で始まる曲名も読みの順に
    try:
        import pykakasi
        y = YOMI.get(song.id) or ''.join(x['hira'] for x in pykakasi.kakasi().convert(t))
    except ImportError:  # pykakasi が無いときは曲名のまま
        y = t
    y = re.sub(r'\d+', lambda m: m.group(0).zfill(4), y)
    import unicodedata  # 濁点・半濁点は無視して比べる (か・が を同じ並びに)
    base = ''.join(c for c in unicodedata.normalize('NFD', y) if not unicodedata.combining(c))
    return base, y, song.artist


SONGS.sort(key=sort_key)
