// ゲーム: 判定・ゲージ・スコア。
import {$, esc, store, S, bests} from './core.js';
import {GT} from './rules.js';
import {V, SK} from './words.js';
import {ac, snd, hush, bgmUpdate, sfx} from './audio.js';
import {subOf, showRate} from './menu.js';
import {HY, layout} from './render.js';
export {CODES, KLAB, G, setup, vtime, t2b, press, release, tick};

const WIN = [0.035, 0.075, 0.13, 0.2],
  RANKS = [0.6, 0.8, 1, 1.25];
const LAMPN = ['', 'FAILED', 'ASSIST CLEAR', 'EASY CLEAR', 'CLEAR', 'HARD CLEAR', 'EX HARD CLEAR', 'FULL COMBO'];
// 14KEY は IIDX のダブルプレーと同じ並び (1P: Z S X D C F V、2P: M K , L . ; /)
const CODES = {
  14: {
    KeyZ: 1,
    KeyS: 2,
    KeyX: 3,
    KeyD: 4,
    KeyC: 5,
    KeyF: 6,
    KeyV: 7,
    KeyM: 8,
    KeyK: 9,
    Comma: 10,
    KeyL: 11,
    Period: 12,
    Semicolon: 13,
    Slash: 14,
  },
  9: {KeyA: 1, KeyS: 2, KeyD: 3, KeyF: 4, Space: 5, KeyJ: 6, KeyK: 7, KeyL: 8, Semicolon: 9},
  4: {KeyD: 1, KeyF: 2, KeyJ: 3, KeyK: 4, KeyA: 0, KeyS: 0, ShiftLeft: 0, ShiftRight: 0},
  7: {KeyS: 1, KeyD: 2, KeyF: 3, Space: 4, KeyJ: 5, KeyK: 6, KeyL: 7, KeyA: 0, ShiftLeft: 0, ShiftRight: 0},
  5: {KeyD: 1, KeyF: 2, Space: 3, KeyJ: 4, KeyK: 5, KeyA: 0, KeyS: 0, ShiftLeft: 0, ShiftRight: 0},
};
const KLAB = {
  14: ['', 'Z', 'S', 'X', 'D', 'C', 'F', 'V', 'M', 'K', ',', 'L', '.', ';', '/'],
  9: ['', 'A', 'S', 'D', 'F', 'SPC', 'J', 'K', 'L', ';'],
  4: ['A', 'D', 'F', 'J', 'K'],
  7: ['A', 'S', 'D', 'F', 'SPC', 'J', 'K', 'L'],
  5: ['A', 'D', 'F', 'SPC', 'J', 'K'],
};
const G = {
  mode: 'menu',
  ch: null,
  notes: [],
  bgm: [],
  lanes: [],
  lx: {},
  lw: {},
  q: {},
  qi: {},
  held: {},
  holdN: {},
  fl: {},
  lastV: {},
  buf: {},
  parts: [],
  jd: null,
  toast: null,
  start: 0,
  lat: 0,
  bi: 0,
  ai: 0,
  endT: 0,
  cnt: [0, 0, 0, 0, 0],
  fast: 0,
  slow: 0,
  ex: 0,
  combo: 0,
  max: 0,
  gauge: 20,
  inc: 1,
  win: WIN,
  paused: false,
  auto: true,
  silent: true,
  dh: 0,
  gt: GT.normal,
  failed: false,
};
const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function arrange(c, showSc) {
  const K = c.keys,
    ks = Array.from({length: K}, (_, i) => i + 1);
  let map = ks;
  if (S.rand == 'mirror') map = ks.slice().reverse();
  else if (S.rand == 'random') map = shuffle(ks.slice());
  else if (S.rand == 'rran') {
    const s = 1 + ((Math.random() * (K - 1)) | 0);
    map = ks.map(l => ((l - 1 + s) % K) + 1);
    if (Math.random() < 0.5) map.reverse();
  }
  const out = c.notes
    .filter(n => n.l != 0 || showSc)
    .map(n => ({...n, l: n.l == 0 ? 0 : map[n.l - 1], done: 0, hold: 0, j: -1}));
  if (S.rand == 'sran') {
    const busy = {},
      last = {};
    for (const n of out) {
      if (n.l == 0) continue;
      const free = ks.filter(l => (busy[l] ?? -9) < n.t - 1e-6);
      const okL = free.filter(l => n.t - (last[l] ?? -9) > 0.12);
      const pool = okL.length ? okL : free.length ? free : ks;
      n.l = pool[(Math.random() * pool.length) | 0];
      busy[n.l] = n.et ?? n.t;
      last[n.l] = n.t;
    }
  }
  return out;
}
function setup(c, mode) {
  const showSc = c.scr && !S.asc;
  G.ch = c;
  G.mode = mode;
  G.auto = mode != 'play';
  G.silent = mode == 'menu';
  G.paused = false;
  G.failed = false;
  const ks = Array.from({length: c.keys}, (_, i) => i + 1);
  G.lanes = showSc ? (S.side == 'R' ? [...ks, 0] : [0, ...ks]) : ks;
  G.notes = arrange(c, showSc);
  G.bgm = c.bgm
    .concat(showSc ? [] : c.notes.filter(n => n.l == 0))
    .slice()
    .sort((a, b) => a.t - b.t);
  G.q = {};
  G.qi = {};
  G.held = {};
  G.holdN = {};
  G.fl = {};
  G.lastV = {};
  for (const l of G.lanes) {
    G.q[l] = G.notes.filter(n => n.l == l);
    G.qi[l] = 0;
    G.fl[l] = 0;
    G.lastV[l] = G.q[l][0]?.v;
  }
  const n = G.notes.length;
  G.inc = (c.H.total > 0 ? c.H.total : Math.max(160, (7.605 * n) / (0.01 * n + 6.5))) / Math.max(1, n);
  G.win = WIN.map(w => w * (RANKS[c.H.rank] ?? 1));
  G.gt = GT[S.gauge] || GT.normal;
  Object.assign(G, {
    cnt: [0, 0, 0, 0, 0],
    fast: 0,
    slow: 0,
    ex: 0,
    combo: 0,
    max: 0,
    gauge: G.gt.init,
    parts: [],
    jd: null,
    toast: null,
    bi: 0,
    ai: 0,
    dh: 0,
  });
  const lastN = G.notes.reduce((m, x) => Math.max(m, x.et ?? x.t), 0),
    lastB = G.bgm.length ? G.bgm[G.bgm.length - 1].t : 0;
  G.endT = Math.max(lastN + 1.5, lastB + 1);
  G.lead = Math.max(1.5, 2.4 - (G.notes[0]?.t || 0));
  // メニュー背景 (と表示の調整) のデモは前奏を飛ばして、最初のノーツの少し手前から流す
  G.start =
    mode == 'menu' ? performance.now() / 1000 - Math.max(0, (G.notes[0]?.t || 0) - 1.2) : ac.currentTime + G.lead;
  G.lat = mode == 'menu' ? 0 : (ac.outputLatency || 0) + (ac.baseLatency || 0);
  $('hud').hidden = mode == 'menu';
  $('ht').textContent =
    (c.H.title || '') +
    ' ' +
    subOf(c) +
    (mode == 'auto' ? `（${V.t.autoJ}）` : S.rand != 'off' ? '  ' + V.rand[S.rand] : '');
  $('gm').hidden = !!G.gt.hard;
  $('gm').style.left = (G.gt.clear || 0) + '%';
  layout();
}
const rawT = () => (G.mode == 'menu' ? performance.now() / 1000 : ac.currentTime);
const vtime = () => rawT() - G.start - G.lat;
function t2b(t) {
  const sg = G.ch.segs;
  let s = sg[0];
  for (const g of sg) {
    if (g.t > t) break;
    s = g;
  }
  return s.bpm ? s.b + ((t - s.t) * s.bpm) / 60 : s.b;
}

function count(j, d, l) {
  G.cnt[j]++;
  G.ex += j == 0 ? 2 : j == 1 ? 1 : 0;
  if (j <= 2) {
    G.combo++;
    G.max = Math.max(G.max, G.combo);
  } else G.combo = 0;
  const gt = G.gt;
  if (gt.hard) {
    let x =
      j <= 1 ? 0.16 : j == 2 ? 0 : gt.hard == 2 ? (j == 3 ? -12 : -20) : (j == 3 ? -6 : -10) * (G.gauge < 30 ? 0.6 : 1);
    G.gauge = Math.min(100, Math.max(0, G.gauge + x));
    if (G.gauge <= 0 && G.mode == 'play') {
      G.failed = true;
      finish();
    }
  } else {
    let x = [G.inc, G.inc, G.inc / 2, -2, -6][j];
    x *= x < 0 ? gt.d : gt.g;
    G.gauge = Math.min(100, Math.max(2, G.gauge + x));
  }
  if (j >= 1 && j <= 3) {
    if (d < 0) G.fast++;
    else G.slow++;
  }
  G.jd = {j, t: performance.now(), f: j >= 1 && j <= 3 ? (d < 0 ? 'FAST' : 'SLOW') : '', c: G.combo};
  if (j <= 2 && l != null && G.lx[l] != null) {
    G.fl[l] = 1;
    const x = G.lx[l] + G.lw[l] / 2;
    for (let k = 0; k < (j ? 6 : 12); k++)
      G.parts.push({
        x: x + (Math.random() - 0.5) * G.lw[l] * 0.6,
        y: HY,
        vx: (Math.random() - 0.5) * 4,
        vy: -Math.random() * 5 - 1.5,
        a: 1,
        c: j ? SK.part[1] : SK.part[0],
      });
  }
}
function judgeHead(n, d) {
  const a = Math.abs(d),
    w = G.win,
    j = a <= w[0] ? 0 : a <= w[1] ? 1 : a <= w[2] ? 2 : 3;
  n.j = j;
  if (n.et != null && j <= 2) {
    n.hold = 1;
    G.holdN[n.l] = n;
  } else n.done = 1;
  count(j, d, n.l);
}
function endLN(n, ok) {
  n.hold = 0;
  n.done = 1;
  G.holdN[n.l] = null;
  if (ok) {
    G.fl[n.l] = 1;
    return;
  }
  G.cnt[n.j]--;
  G.ex -= n.j == 0 ? 2 : n.j == 1 ? 1 : 0;
  G.combo = 0;
  count(3, 0, null);
}
function nextIn(l) {
  const q = G.q[l];
  while (q[G.qi[l]] && q[G.qi[l]].done) G.qi[l]++;
  return q[G.qi[l]];
}
function press(l, tap) {
  G.held[l] = 1;
  G.fl[l] = Math.max(G.fl[l], 0.7);
  if (G.mode != 'play' || G.paused) return;
  const ts = tap - G.start - G.lat - S.off / 1000,
    n = nextIn(l);
  if (n && !n.hold && Math.abs(ts - n.t) <= G.win[3]) {
    snd(n.v, ac.currentTime);
    G.lastV[l] = n.v;
    judgeHead(n, ts - n.t);
  } else if (!(n && n.hold)) {
    const v = n && n.t - ts < 1 ? n.v : G.lastV[l] || n?.v;
    if (v) snd(v, ac.currentTime);
  }
}
function release(l, tap) {
  G.held[l] = 0;
  const n = G.holdN[l];
  if (!n || G.mode != 'play') return;
  endLN(n, tap - G.start - G.lat - S.off / 1000 >= n.et - G.win[2]);
}
function tick() {
  const sv = vtime(),
    sj = sv - (G.mode == 'play' ? S.off / 1000 : 0);
  if (!G.silent) {
    const ahead = ac.currentTime + 0.15;
    while (G.bi < G.bgm.length && G.start + G.bgm[G.bi].t < ahead) {
      const e = G.bgm[G.bi++],
        w = G.start + e.t;
      if (w > ac.currentTime - 0.05) snd(e.v, Math.max(w, ac.currentTime));
    }
    if (G.auto)
      while (G.ai < G.notes.length && G.start + G.notes[G.ai].t < ahead) {
        const n = G.notes[G.ai++];
        snd(n.v, Math.max(G.start + n.t, ac.currentTime));
      }
  }
  for (const l of G.lanes) {
    let n;
    while ((n = nextIn(l))) {
      if (G.mode == 'result') return;
      if (n.hold) {
        if (sv >= n.et) {
          endLN(n, true);
          if (G.auto) G.held[l] = 0;
          continue;
        }
        break;
      }
      if (G.auto && sv >= n.t) {
        judgeHead(n, 0);
        G.held[l] = n.hold ? 1 : 0;
        if (!n.hold) G.fl[l] = 1;
        continue;
      }
      if (!G.auto && sj - n.t > G.win[3]) {
        n.done = 1;
        n.j = 4;
        count(4, 0, null);
        continue;
      }
      break;
    }
  }
  if (G.mode != 'result' && sv > G.endT) {
    if (G.mode == 'menu') setup(G.ch, 'menu');
    else finish();
  }
}
function finish() {
  const c = G.ch,
    n = G.notes.length,
    demo = G.mode == 'auto';
  hush();
  const rate = n ? G.ex / (n * 2) : 0,
    lv = ['F', 'E', 'D', 'C', 'B', 'A', 'AA', 'AAA'][Math.max(0, Math.min(7, Math.floor(rate * 9) - 1))];
  const fc = !G.failed && G.cnt[3] + G.cnt[4] == 0 && G.cnt.reduce((a, b) => a + b, 0) == n;
  const clear = !G.failed && (G.gt.hard ? G.gauge > 0 : G.gauge >= G.gt.clear);
  const lamp = fc ? 7 : clear ? G.gt.lamp : 1;
  let nb = false;
  if (!demo) {
    const b = bests[c.key] || {ex: 0, lamp: 0};
    if (G.ex > b.ex || lamp > b.lamp) {
      bests[c.key] = {ex: Math.max(G.ex, b.ex), lamp: Math.max(lamp, b.lamp)};
      nb = G.ex > b.ex;
      store.set('best3', bests);
    }
  }
  G.mode = 'result';
  $('rt').textContent = `${c.H.title} ${subOf(c)}${demo ? `（${V.t.autoJ}）` : ''}`;
  $('rk').textContent = V.grade ? lv : (rate * 100).toFixed(1) + '%';
  $('rl').textContent = V.r.en ? '' : V.lamp[lamp] + (G.failed ? '（途中で終了）' : '');
  $('rs').textContent = G.ex;
  $('rr').textContent = `${V.r.en ? 'SCORE' : V.t.ex} / ${n * 2}` + (V.grade ? `（${(rate * 100).toFixed(1)}%）` : '');
  $('rn').hidden = !nb;
  $('bars').innerHTML = V.judge
    .map(
      (x, i) =>
        `<div class="bar"><span>${x}</span><i><span style="width:${n ? ((G.cnt[i] / n) * 100).toFixed(1) : 0}%;background:${(SK.jbar || SK.jc)[i]}"></span></i><b>${G.cnt[i]}</b></div>`,
    )
    .join('');
  $('mc').innerHTML =
    `最大コンボ <b>${G.max}</b> / ${n}　${V.fast} <b>${G.fast}</b>　${V.slow} <b>${G.slow}</b>　${S.gauge == 'normal' ? '' : `${V.gauge[S.gauge]} <b>${Math.floor(G.gauge)}%</b>`}${S.rand != 'off' ? '　' + V.rand[S.rand] : ''}`;
  showRate('rate', c);
  $('hud').hidden = true;
  $('res').hidden = false;
  bgmUpdate();
  // クリアかどうかを、はんこで大きく。数字を数え上げてから押す (動きを減らす設定なら、すぐに出す)
  const kind = demo ? 'demo' : fc ? 'fc' : clear ? 'ok' : 'ng',
    rs = $('res'),
    stp = $('rstamp'),
    still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const word = kind == 'ng' && G.failed ? V.stamp.fail : V.stamp[kind] || '';
  // 文字を 1 字ずつの span にする (FAILED... の点を 1 つずつ出すため)
  $('rst').innerHTML = demo ? '' : [...word].map((ch, i) => `<span style="--i:${i}">${esc(ch)}</span>`).join('');
  $('rss').textContent = '';
  rs.dataset.kind = kind;
  stp.className = 'stamp ' + kind;
  stp.hidden = true;
  $('rn').hidden = true;
  const rkT = $('rk').textContent,
    rsT = G.ex;
  if (!still) {
    const t0 = performance.now(),
      D = 900,
      ease = x => 1 - Math.pow(1 - x, 3);
    const step = () => {
      if (rs.hidden) return;
      const e = ease(Math.min(1, (performance.now() - t0) / D));
      if (!V.grade) $('rk').textContent = (rate * 100 * e).toFixed(1) + '%';
      $('rs').textContent = Math.round(rsT * e);
      if (e < 1) requestAnimationFrame(step);
      else {
        $('rk').textContent = rkT;
        $('rs').textContent = rsT;
      }
    };
    step();
  }
  clearTimeout(finish.tm);
  finish.tm = setTimeout(
    () => {
      if (rs.hidden || G.mode != 'result') return;
      stp.hidden = demo;
      void stp.offsetWidth;
      if (!still) stp.classList.add('in');
      if (!demo) sfx('stamp', kind);
      $('rn').hidden = !nb;
    },
    still ? 0 : 950,
  );
}
