// BMS パーサ (tools/make_catalog.js もここの parseBMS を使う)。
export {decodeText, parseBMS, hash, stats, baseBpm, beatToTime};

const KEYMAP = {16: 0, 11: 1, 12: 2, 13: 3, 14: 4, 15: 5, 18: 6, 19: 7};
// PMS (9KEY): 1〜5 列 = 11〜15、6〜9 列 = 22〜25。ロングノーツは 51〜55, 62〜65
const PMSMAP = {11: 1, 12: 2, 13: 3, 14: 4, 15: 5, 22: 6, 23: 7, 24: 8, 25: 9};
function decodeText(buf) {
  try {
    return new TextDecoder('utf-8', {fatal: true}).decode(buf);
  } catch (e) {
    return new TextDecoder('shift_jis').decode(buf);
  }
}
/* 譜面のテキストを読む。pms は PMS (9KEY) の譜面か。返すもの:
   H (ヘッダ)、notes (ノーツ: 拍 b・秒 t・列 l・キー音 v、ロングノーツは終わりの拍 e・秒 et)、bgm (自動で鳴る音)、
   segs (テンポの区間)、ms (小節の頭の拍)、keys (鍵数)、scr (スクラッチがあるか) */
function parseBMS(text, pms) {
  const {H, raw} = readLines(text);
  const {len, ms} = measures(raw);
  const objs = objects(raw, len, ms);
  const segs = tempoSegments(objs, H);
  const dp = !pms && H.player == 3; // 14KEY (DP, #PLAYER 3)
  const {notes, bgm} = placeNotes(objs, H.lnobj, pms ? pmsLane : dp ? dpLane : bmsLane);
  const b2t = beatToTime(segs);
  for (const n of notes) {
    n.t = b2t(n.b);
    n.et = n.e != null && n.e > n.b ? b2t(n.e) : null;
    if (n.et == null) n.e = null;
  }
  for (const n of bgm) n.t = b2t(n.b);
  notes.sort((a, c) => a.t - c.t);
  bgm.sort((a, c) => a.t - c.t);
  return {H, notes, bgm, segs, ms, keys: pms ? 9 : dp ? 14 : keyCount(notes), scr: notes.some(n => n.l == 0)};
}
// 行を読む: ヘッダ (#TITLE など) を H に、小節のデータ (#mmmcc:…) を raw に。#RANDOM / #IF で選ばれなかった行は飛ばす
function readLines(text) {
  const H = {
    wav: {},
    bpmx: {},
    stopx: {},
    title: '',
    sub: '',
    artist: '',
    bpm: 130,
    level: '',
    rank: 2,
    total: 0,
    lnobj: '',
    diff: 0,
  };
  const raw = [],
    rnd = [],
    ifs = [];
  for (let line of text.split(/\r?\n/)) {
    line = line.trim();
    if (line[0] != '#') continue;
    const up = line.toUpperCase();
    let m;
    if ((m = /^#RANDOM\s+(\d+)/.exec(up))) {
      rnd.push(1 + Math.floor(Math.random() * +m[1]));
      continue;
    }
    if ((m = /^#IF\s+(\d+)/.exec(up))) {
      ifs.push(rnd[rnd.length - 1] == +m[1]);
      continue;
    }
    if (/^#ENDIF/.test(up)) {
      ifs.pop();
      continue;
    }
    if (/^#ENDRANDOM/.test(up)) {
      rnd.pop();
      continue;
    }
    if (ifs.includes(false)) continue;
    if ((m = /^#(\d{3})([0-9A-Z]{2}):(.*)$/.exec(up))) {
      raw.push({m: +m[1], ch: m[2], s: m[3].replace(/\s/g, '')});
      continue;
    }
    if (!(m = /^#([A-Z0-9]+)[ \t]+(.*)$/i.exec(line))) continue;
    const k = m[1].toUpperCase(),
      v = m[2].trim();
    if (/^WAV[0-9A-Z]{2}$/.test(k)) H.wav[k.slice(3)] = v;
    else if (/^BPM[0-9A-Z]{2}$/.test(k)) H.bpmx[k.slice(3)] = +v;
    else if (/^STOP[0-9A-Z]{2}$/.test(k)) H.stopx[k.slice(4)] = +v;
    else if (k == 'BPM') H.bpm = +v || 130;
    else if (k == 'TITLE') H.title = v;
    else if (k == 'SUBTITLE') H.sub = v;
    else if (k == 'ARTIST') H.artist = v;
    else if (k == 'PLAYLEVEL') H.level = v;
    else if (k == 'RANK') H.rank = +v;
    else if (k == 'TOTAL') H.total = +v;
    else if (k == 'LNOBJ') H.lnobj = v.toUpperCase();
    else if (k == 'DIFFICULTY') H.diff = +v;
    else if (k == 'PLAYER') H.player = +v;
  }
  return {H, raw};
}
// 小節の長さ (チャンネル 02、4 拍に対する倍率) と、各小節の頭の拍 ms[小節]
function measures(raw) {
  const len = [];
  let maxM = 0;
  for (const r of raw) {
    maxM = Math.max(maxM, r.m);
    if (r.ch == '02') len[r.m] = parseFloat(r.s) || 1;
  }
  const ms = [0];
  for (let i = 0; i <= maxM + 1; i++) ms[i + 1] = ms[i] + 4 * (len[i] || 1);
  return {len, ms};
}
// 小節のデータを 1 つずつの物 {拍 b, チャンネル ch, 値 v} にほどいて、拍の順に並べる
function objects(raw, len, ms) {
  const objs = [];
  for (const r of raw) {
    if (r.ch == '02') continue;
    const n = r.s.length >> 1;
    for (let i = 0; i < n; i++) {
      const v = r.s.substr(2 * i, 2);
      if (v != '00') objs.push({b: ms[r.m] + (4 * (len[r.m] || 1) * i) / n, ch: r.ch, v});
    }
  }
  return objs.sort((a, c) => a.b - c.b);
}
/* テンポの区間 [{拍 b, 秒 t, bpm}]。テンポの変化 (03: 16 進の BPM、08: #BPMxx) と一時停止 (09: #STOPxx、48 分の 1 小節単位)。
   一時停止は bpm 0 の区間として入れる。同じ拍ではテンポの変化を先に */
function tempoSegments(objs, H) {
  const pts = [];
  for (const o of objs) {
    if (o.ch == '03') {
      const x = parseInt(o.v, 16);
      if (x > 0) pts.push({b: o.b, k: 0, v: x});
    } else if (o.ch == '08') {
      const x = H.bpmx[o.v];
      if (x > 0) pts.push({b: o.b, k: 0, v: x});
    } else if (o.ch == '09') {
      const x = H.stopx[o.v];
      if (x > 0) pts.push({b: o.b, k: 1, v: x});
    }
  }
  pts.sort((a, c) => a.b - c.b || a.k - c.k);
  const segs = [{b: 0, t: 0, bpm: H.bpm}];
  let cur = segs[0];
  for (const p of pts) {
    const t = cur.t + ((p.b - cur.b) * 60) / cur.bpm;
    if (p.k == 0) segs.push((cur = {b: p.b, t, bpm: p.v}));
    else {
      const bpm = cur.bpm;
      segs.push({b: p.b, t, bpm: 0});
      segs.push((cur = {b: p.b, t: t + ((p.v / 48) * 60) / bpm, bpm}));
    }
  }
  return segs;
}
// 拍 → 秒 (一時停止の拍にあるノーツは、止まる前の時刻)
const beatToTime = segs => b => {
  let s = segs[0];
  for (const g of segs) {
    if (g.b > b) break;
    if (g.b < b || s.b < b) s = g;
  }
  return s.bpm ? s.t + ((b - s.b) * 60) / s.bpm : s.t;
};
/* チャンネルの意味: ['bgm'] (自動で鳴る音)、['tap', 列] (ふつうのノーツ)、['ln', 列] (ロングノーツの端)、null (使わない) */
// BMS: 1P 側 11〜19 (16 はスクラッチで 0 列)、ロングノーツ 51〜59。2P 側 (21〜29) は自動で鳴る音
function bmsLane(c) {
  const l = KEYMAP['1' + c[1]];
  if (c == '01' || (c[0] == '2' && l != null)) return ['bgm'];
  if (c[0] == '1' && l != null) return ['tap', l];
  if (c[0] == '5' && l != null) return ['ln', l];
  return null;
}
// 14KEY (DP): 2P 側 (21〜25・28・29、ロングノーツ 61〜69) を 8〜14 列に。2P のスクラッチ (26) は自動で鳴る音
function dpLane(c) {
  const l = KEYMAP['1' + c[1]];
  if (l && c[0] == '2') return ['tap', l + 7];
  if (l && c[0] == '6') return ['ln', l + 7];
  return bmsLane(c);
}
// PMS: PMSMAP の 9 列。ロングノーツは 51〜55・62〜65
function pmsLane(c) {
  if (c == '01') return ['bgm'];
  const l = PMSMAP[c[0] == '5' ? '1' + c[1] : c[0] == '6' ? '2' + c[1] : c];
  if (l == null) return null;
  return c[0] == '1' || c[0] == '2' ? ['tap', l] : ['ln', l];
}
/* 物をノーツと自動で鳴る音に分ける。ロングノーツは 2 通りの書き方:
   ロングノーツのチャンネルに始めと終わりを交互に置く (ln) か、#LNOBJ の値で直前のノーツを終わらせる (tap) */
function placeNotes(objs, lnobj, laneOf) {
  const notes = [],
    bgm = [],
    lnOpen = {}, // 列ごとの、始まって終わっていないロングノーツ
    last = {}; // 列ごとの、直前のノーツ (#LNOBJ で終わらせるもの)
  for (const o of objs) {
    const r = laneOf(o.ch);
    if (!r) continue;
    const [kind, l] = r;
    if (kind == 'bgm') bgm.push({b: o.b, v: o.v});
    else if (kind == 'tap') {
      if (lnobj && o.v == lnobj) {
        const p = last[l];
        if (p && p.e == null) p.e = o.b;
        continue;
      }
      const n = {b: o.b, l, v: o.v};
      notes.push(n);
      last[l] = n;
    } else if (lnOpen[l]) {
      lnOpen[l].e = o.b;
      lnOpen[l] = null;
    } else {
      const n = {b: o.b, l, v: o.v, e: null};
      notes.push(n);
      lnOpen[l] = n;
    }
  }
  return {notes, bgm};
}
// 使っている列から鍵数を決める: 6・7 列があれば 7KEY、5 列があるか鍵盤の列がなければ 5KEY、ほかは 4KEY
function keyCount(notes) {
  if (notes.some(n => n.l >= 6)) return 7;
  if (notes.some(n => n.l == 5) || !notes.some(n => n.l >= 1)) return 5;
  return 4;
}
const hash = s => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};
/* 流れる速さ (ハイスピード) の基準にする BPM。which:
   'start' 最初の BPM (#BPM)、'main' いちばん多くのノーツが置かれている BPM、'end' 最後のノーツのときの BPM。
   テンポが途中で変わる曲で、どこを基準の速さにするかを選ぶ (BMS のプレイヤーで「メイン BPM」と呼ぶもの)。一度数えたら譜面に覚えておく */
function baseBpm(c, which) {
  if (!c._bpm) {
    const segs = c.segs.filter(s => s.bpm > 0), // 一時停止の区間は除く
      count = new Map(); // BPM → その BPM のときに置かれているノーツの数
    const bpmAt = t => {
      let bpm = c.H.bpm;
      for (const s of segs) {
        if (s.t > t) break;
        bpm = s.bpm;
      }
      return bpm;
    };
    let main = c.H.bpm,
      most = 0;
    for (const n of c.notes) {
      const bpm = bpmAt(n.t),
        k = (count.get(bpm) || 0) + 1;
      count.set(bpm, k);
      if (k > most) {
        main = bpm;
        most = k;
      }
    }
    const last = c.notes.reduce((m, x) => Math.max(m, x.t), 0);
    c._bpm = {start: c.H.bpm, main, end: bpmAt(last)};
  }
  return c._bpm[which] || c._bpm.start;
}
// 譜面の統計 (ノーツ数・長さ・密度・最大の密度・BPM の幅・TOTAL)。選曲画面と目録 (tools/make_catalog.js) で同じものを使う
function stats(c) {
  if (c._st) return c._st;
  const ns = c.notes,
    n = ns.length,
    end = Math.max(
      1,
      ns.reduce((m, x) => Math.max(m, x.et ?? x.t), 0),
    ),
    B = 48,
    bins = new Array(B).fill(0);
  for (const x of ns) bins[Math.min(B - 1, Math.floor((x.t / end) * B))]++;
  let pk = 0;
  for (let i = 0, j = 0; i < n; i++) {
    while (ns[i].t - ns[j].t >= 1) j++;
    pk = Math.max(pk, i - j + 1);
  }
  const bp = c.segs.map(s => s.bpm).filter(b => b > 0),
    lo = Math.round(Math.min(...bp)),
    hi = Math.round(Math.max(...bp));
  return (c._st = {
    n,
    end,
    bins,
    bmax: Math.max(1, ...bins),
    peak: pk,
    avg: n / end,
    ln: ns.filter(x => x.e != null).length,
    bpm: lo == hi ? String(lo) : lo + '–' + hi,
    total: c.H.total > 0 ? c.H.total : Math.round(Math.max(160, (7.605 * n) / (0.01 * n + 6.5))),
  });
}
