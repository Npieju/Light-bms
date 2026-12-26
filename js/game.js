// ゲーム: 判定・ゲージ・スコア。
import {$, esc, store, settings, bests, saveS} from './core.js';
import {GT} from './rules.js';
import {vocab, skin} from './words.js';
import {ac, snd, hush, bgmUpdate, sfx} from './audio.js';
import {subOf, showRate} from './menu.js';
import {judgeY, layout} from './render.js';
import {countPlay} from './plays.js';
import {endTrial} from './screens.js';
import {practicing, practiceChart} from './practice.js';
export {game, setup, vtime, t2b, press, release, tick, fitTiming};

const WIN = [0.035, 0.075, 0.13, 0.2],
  RANKS = [0.6, 0.8, 1, 1.25];
// 鍵盤のキーの割り当ては keymap.js
const game = {
  mode: 'menu',
  ch: null,
  src: null,
  practice: false,
  loops: 0,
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
  ds: [],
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
  if (settings.rand == 'mirror') map = ks.slice().reverse();
  else if (settings.rand == 'random') map = shuffle(ks.slice());
  else if (settings.rand == 'rran') {
    const s = 1 + ((Math.random() * (K - 1)) | 0);
    map = ks.map(l => ((l - 1 + s) % K) + 1);
    if (Math.random() < 0.5) map.reverse();
  }
  const out = c.notes
    .filter(n => n.l != 0 || showSc)
    .map(n => ({...n, l: n.l == 0 ? 0 : map[n.l - 1], done: 0, hold: 0, j: -1}));
  if (settings.rand == 'sran') {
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
/* trial: 試し弾き (キーコンフィグから。結果は出さず、記録もプレイ回数も残さない)。
   譜面 c の練習を選んでいたら (practice.js)、選んだ区間とテンポの譜面に作り直して始める */
function setup(c, mode, trial = false) {
  game.src = c;
  game.practice = mode == 'play' && !trial && practicing(c);
  game.loops = 0;
  if (game.practice) c = practiceChart(c);
  const showSc = c.scr && !settings.asc;
  game.ch = c;
  game.mode = mode;
  game.trial = trial;
  game.auto = mode != 'play';
  game.silent = mode == 'menu';
  game.paused = false;
  game.failed = false;
  const ks = Array.from({length: c.keys}, (_, i) => i + 1);
  game.lanes = showSc ? (settings.side == 'R' ? [...ks, 0] : [0, ...ks]) : ks;
  game.notes = arrange(c, showSc);
  game.bgm = c.bgm
    .concat(showSc ? [] : c.notes.filter(n => n.l == 0))
    .slice()
    .sort((a, b) => a.t - b.t);
  game.q = {};
  game.qi = {};
  game.held = {};
  game.holdN = {};
  game.fl = {};
  game.lastV = {};
  for (const l of game.lanes) {
    game.q[l] = game.notes.filter(n => n.l == l);
    game.qi[l] = 0;
    game.fl[l] = 0;
    game.lastV[l] = game.q[l][0]?.v;
  }
  const n = game.notes.length;
  game.inc = (c.H.total > 0 ? c.H.total : Math.max(160, (7.605 * n) / (0.01 * n + 6.5))) / Math.max(1, n);
  game.win = WIN.map(w => w * (RANKS[c.H.rank] ?? 1));
  game.gt = GT[settings.gauge] || GT.normal;
  Object.assign(game, {
    cnt: [0, 0, 0, 0, 0],
    fast: 0,
    slow: 0,
    ds: [],
    ex: 0,
    combo: 0,
    max: 0,
    gauge: game.gt.init,
    parts: [],
    jd: null,
    toast: null,
    bi: 0,
    ai: 0,
    dh: 0,
  });
  const lastN = game.notes.reduce((m, x) => Math.max(m, x.et ?? x.t), 0),
    lastB = game.bgm.length ? game.bgm[game.bgm.length - 1].t : 0;
  game.endT = game.practice ? Math.max(lastN + 0.5, c.range[1]) : Math.max(lastN + 1.5, lastB + 1);
  game.lead = game.practice ? 1.8 - c.range[0] : Math.max(1.5, 2.4 - (game.notes[0]?.t || 0)); // 練習は区間の少し手前から
  // メニュー背景 (と表示の調整) のデモは前奏を飛ばして、最初のノーツの少し手前から流す
  game.start =
    mode == 'menu' ? performance.now() / 1000 - Math.max(0, (game.notes[0]?.t || 0) - 1.2) : ac.currentTime + game.lead;
  $('hud').hidden = mode == 'menu';
  $('ht').textContent =
    (c.H.title || '') +
    ' ' +
    subOf(c) +
    (mode == 'auto' ? `（${vocab.t.autoJ}）` : settings.rand != 'off' ? '  ' + vocab.rand[settings.rand] : '') +
    (game.practice ? '（練習）' : '');
  $('gm').hidden = !!game.gt.hard;
  $('gm').style.left = (game.gt.clear || 0) + '%';
  layout();
}
const rawT = () => (game.mode == 'menu' ? performance.now() / 1000 : ac.currentTime);
/* ゲームの時計 (秒、曲の頭が 0)。背景音とおてほんの音はこの時計で予約する。
   音が出るまでの遅れ (出力の遅れ。Bluetooth のイヤホンでは 0.2〜0.3 秒) で画面や判定をずらすことはしない:
   ずらすと背景音と画面は合うが、画面に合わせて叩いたキー音が、背景音よりその分だけ遅れて鳴る (キー音で曲を作るゲームでは
   背景音とキー音がそろうことを優先する)。遅れの値は音を鳴らし始めた直後には 0 と読めるので、読み込みの具合でずれたりずれなかったりもした。
   判定のずれは設定の「判定タイミング」(settings.off) で合わせる */
const vtime = () => rawT() - game.start;
function t2b(t) {
  const sg = game.ch.segs;
  let s = sg[0];
  for (const g of sg) {
    if (g.t > t) break;
    s = g;
  }
  return s.bpm ? s.b + ((t - s.t) * s.bpm) / 60 : s.b;
}

// 早い・遅いの数を k (1 / -1) だけ変える。d: ずれ (秒。早いと負)。いちばん良い判定と MISS は数えない
function countSide(j, d, k) {
  if (j < 1 || j > 3) return;
  if (d < 0) game.fast += k;
  else game.slow += k;
}
// 判定を 1 つ数える。j: 判定 (0〜4)、d: ずれ (秒。早いと負)、l: 光らせるレーン (なければ null)
function count(j, d, l) {
  game.cnt[j]++;
  game.ex += j == 0 ? 2 : j == 1 ? 1 : 0;
  if (j <= 2) {
    game.combo++;
    game.max = Math.max(game.max, game.combo);
  } else game.combo = 0;
  const gt = game.gt;
  if (gt.hard) {
    let x =
      j <= 1
        ? 0.16
        : j == 2
          ? 0
          : gt.hard == 2
            ? j == 3
              ? -12
              : -20
            : (j == 3 ? -6 : -10) * (game.gauge < 30 ? 0.6 : 1);
    game.gauge = Math.min(100, Math.max(0, game.gauge + x));
    if (game.gauge <= 0 && game.mode == 'play' && !game.practice) {
      game.failed = true;
      finish();
    }
  } else {
    let x = [game.inc, game.inc, game.inc / 2, -2, -6][j];
    x *= x < 0 ? gt.d : gt.g;
    game.gauge = Math.min(100, Math.max(2, game.gauge + x));
  }
  countSide(j, d, 1);
  game.jd = {j, t: performance.now(), f: j >= 1 && j <= 3 ? (d < 0 ? 'FAST' : 'SLOW') : '', c: game.combo};
  if (j <= 2 && l != null && game.lx[l] != null) {
    game.fl[l] = 1;
    const x = game.lx[l] + game.lw[l] / 2;
    for (let k = 0; k < (j ? 6 : 12); k++)
      game.parts.push({
        x: x + (Math.random() - 0.5) * game.lw[l] * 0.6,
        y: judgeY,
        vx: (Math.random() - 0.5) * 4,
        vy: -Math.random() * 5 - 1.5,
        a: 1,
        c: j ? skin.part[1] : skin.part[0],
      });
  }
}
function judgeHead(n, d) {
  const a = Math.abs(d),
    w = game.win,
    j = a <= w[0] ? 0 : a <= w[1] ? 1 : a <= w[2] ? 2 : 3;
  n.j = j;
  n.d = d;
  game.ds.push(d);
  if (n.et != null && j <= 2) {
    n.hold = 1;
    game.holdN[n.l] = n;
  } else n.done = 1;
  count(j, d, n.l);
}
/* ロングノーツの終わり。ok: 終わりまで押していた。途中で離したら、頭の判定を取り消して NEAR にする。
   d: 離した時刻の、終わりとのずれ (秒。早く離すので負 = FAST) */
function endLN(n, ok, d = 0) {
  n.hold = 0;
  n.done = 1;
  game.holdN[n.l] = null;
  if (ok) {
    game.fl[n.l] = 1;
    return;
  }
  game.cnt[n.j]--;
  game.ex -= n.j == 0 ? 2 : n.j == 1 ? 1 : 0;
  countSide(n.j, n.d, -1);
  game.combo = 0;
  count(3, d, null);
}
function nextIn(l) {
  const q = game.q[l];
  while (q[game.qi[l]] && q[game.qi[l]].done) game.qi[l]++;
  return q[game.qi[l]];
}
function press(l, tap) {
  game.held[l] = 1;
  game.fl[l] = Math.max(game.fl[l], 0.7);
  if (game.mode != 'play' || game.paused) return;
  const ts = tap - game.start - settings.off / 1000,
    n = nextIn(l);
  if (n && !n.hold && Math.abs(ts - n.t) <= game.win[3]) {
    snd(n.v, ac.currentTime);
    game.lastV[l] = n.v;
    judgeHead(n, ts - n.t);
  } else if (!(n && n.hold)) {
    const v = n && n.t - ts < 1 ? n.v : game.lastV[l] || n?.v;
    if (v) snd(v, ac.currentTime);
  }
}
function release(l, tap) {
  game.held[l] = 0;
  const n = game.holdN[l];
  if (!n || game.mode != 'play') return;
  const d = tap - game.start - settings.off / 1000 - n.et;
  endLN(n, d >= -game.win[2], d);
}
function tick() {
  const sv = vtime(),
    sj = sv - (game.mode == 'play' ? settings.off / 1000 : 0);
  if (!game.silent) {
    const ahead = ac.currentTime + 0.15;
    while (game.bi < game.bgm.length && game.start + game.bgm[game.bi].t < ahead) {
      const e = game.bgm[game.bi++],
        w = game.start + e.t;
      if (w > ac.currentTime - 0.05) snd(e.v, Math.max(w, ac.currentTime));
    }
    if (game.auto)
      while (game.ai < game.notes.length && game.start + game.notes[game.ai].t < ahead) {
        const n = game.notes[game.ai++];
        snd(n.v, Math.max(game.start + n.t, ac.currentTime));
      }
  }
  for (const l of game.lanes) {
    let n;
    while ((n = nextIn(l))) {
      if (game.mode == 'result') return;
      if (n.hold) {
        if (sv >= n.et) {
          endLN(n, true);
          if (game.auto) game.held[l] = 0;
          continue;
        }
        break;
      }
      if (game.auto && sv >= n.t) {
        judgeHead(n, 0);
        game.held[l] = n.hold ? 1 : 0;
        if (!n.hold) game.fl[l] = 1;
        continue;
      }
      if (!game.auto && sj - n.t > game.win[3]) {
        n.done = 1;
        n.j = 4;
        count(4, 0, null);
        continue;
      }
      break;
    }
  }
  if (game.mode != 'result' && sv > game.endT) {
    if (game.mode == 'menu') setup(game.ch, 'menu');
    else if (game.practice) nextLoop();
    else finish();
  }
}
// 練習: 区間の終わりまで来たら、今の回の正確さを短く出して、もう一度はじめから
function nextLoop() {
  const n = game.notes.length,
    s = n ? ((game.ex / (n * 2)) * 100).toFixed(1) + '%' : '',
    loops = game.loops + 1;
  setup(game.src, 'play');
  game.loops = loops;
  if (s) game.toast = {s, t: performance.now()};
}
// 曲の終わり (または途中で終了): 結果を数え、自己ベストを残し、結果画面を出す
function finish() {
  if (game.trial) {
    endTrial(); // 試し弾きは結果を出さずに、キーの設定へ戻る
    return;
  }
  const c = game.ch,
    demo = game.mode == 'auto',
    r = resultOf();
  hush();
  const nb = !demo && saveBest(c.key, game.ex, r.lamp);
  if (!demo) countPlay(c); // スコアが記録されたので、曲のプレイ回数を 1 足す
  game.mode = 'result';
  showResult(c, r, demo);
  showTiming(demo);
  showRate('rate', c);
  $('hud').hidden = true;
  $('res').hidden = false;
  bgmUpdate();
  revealResult(r, demo, nb);
}
/* 結果の数字: n (ノーツ数)、rate (EX スコアの割合)、grade (F〜AAA)、
   fc (BAD・POOR なしで全部を叩いた)、clear (ゲージの条件を満たした)、lamp (記録のランプ: 7 = フルコンボ、1 = 失敗) */
function resultOf() {
  const n = game.notes.length,
    rate = n ? game.ex / (n * 2) : 0,
    grade = ['F', 'E', 'D', 'C', 'B', 'A', 'AA', 'AAA'][Math.max(0, Math.min(7, Math.floor(rate * 9) - 1))],
    fc = !game.failed && game.cnt[3] + game.cnt[4] == 0 && game.cnt.reduce((a, b) => a + b, 0) == n,
    clear = !game.failed && (game.gt.hard ? game.gauge > 0 : game.gauge >= game.gt.clear),
    lamp = fc ? 7 : clear ? game.gt.lamp : 1;
  return {n, rate, grade, fc, clear, lamp};
}
// 自己ベスト (スコアとランプはそれぞれの最高) を保存する。スコアを更新したら true
function saveBest(key, ex, lamp) {
  const b = bests[key] || {ex: 0, lamp: 0};
  if (ex <= b.ex && lamp <= b.lamp) return false;
  bests[key] = {ex: Math.max(ex, b.ex), lamp: Math.max(lamp, b.lamp)};
  store.set('best3', bests);
  return ex > b.ex;
}
// 結果画面の文字: 曲名、ランク (楽譜スキンは割合)、ランプ、スコア、判定の内訳、最大コンボなど
function showResult(c, {n, rate, grade, lamp}, demo) {
  $('rt').textContent = `${c.H.title} ${subOf(c)}${demo ? `（${vocab.t.autoJ}）` : ''}`;
  $('rk').textContent = vocab.grade ? grade : (rate * 100).toFixed(1) + '%';
  $('rl').textContent = vocab.r.en ? '' : vocab.lamp[lamp] + (game.failed ? '（途中で終了）' : '');
  $('rs').textContent = game.ex;
  $('rr').textContent =
    `${vocab.r.en ? 'SCORE' : vocab.t.ex} / ${n * 2}` + (vocab.grade ? `（${(rate * 100).toFixed(1)}%）` : '');
  $('bars').innerHTML = vocab.judge
    .map(
      (x, i) =>
        `<div class="bar"><span>${x}</span><i><span style="width:${n ? ((game.cnt[i] / n) * 100).toFixed(1) : 0}%;background:${(skin.jbar || skin.jc)[i]}"></span></i><b>${game.cnt[i]}</b></div>`,
    )
    .join('');
  $('mc').innerHTML =
    `最大コンボ <b>${game.max}</b> / ${n}　${vocab.fast} <b>${game.fast}</b>　${vocab.slow} <b>${game.slow}</b>　${settings.gauge == 'normal' ? '' : `${vocab.gauge[settings.gauge]} <b>${Math.floor(game.gauge)}%</b>`}${settings.rand != 'off' ? '　' + vocab.rand[settings.rand] : ''}`;
}
// 叩いた時刻のずれの真ん中 (ミリ秒。遅いと正)。叩いた数が少なくて分からないときは 0
function timingShift() {
  if (game.ds.length < 20) return 0;
  const a = [...game.ds].sort((x, y) => x - y);
  return Math.round(a[a.length >> 1] * 1000);
}
// 結果画面: ずれが 5 ミリ秒以上あるときだけ、その値と、判定タイミングを合わせるボタンを出す
function showTiming(demo) {
  const ms = demo ? 0 : timingShift();
  $('rtm').hidden = Math.abs(ms) < 5;
  $('rtv').innerHTML = `ずれ ${ms < 0 ? vocab.fast : vocab.slow} <b>${Math.abs(ms)} ms</b>`;
  $('rta').hidden = false;
}
// 判定タイミング (settings.off) をずれのぶんだけ動かし、新しい値を出す
function fitTiming() {
  if ($('rtm').hidden || $('rta').hidden) return;
  settings.off = Math.max(-200, Math.min(200, settings.off + timingShift()));
  saveS();
  sfx('tap');
  $('rtv').innerHTML = `判定タイミング <b>${settings.off > 0 ? '+' : ''}${settings.off} ms</b>`;
  $('rta').hidden = true;
}
let stampTimer = 0;
/* クリアかどうかを、はんこで大きく。数字を数え上げてから押す (動きを減らす設定なら、すぐに出す)。
   自己ベストの印 (#rn) も、はんこと一緒に出す */
function revealResult({rate, fc, clear}, demo, nb) {
  const kind = demo ? 'demo' : fc ? 'fc' : clear ? 'ok' : 'ng',
    rs = $('res'),
    stp = $('rstamp'),
    still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const word = kind == 'ng' && game.failed ? vocab.stamp.fail : vocab.stamp[kind] || '';
  // 文字を 1 字ずつの span にする (FAILED... の点を 1 つずつ出すため)
  $('rst').innerHTML = demo ? '' : [...word].map((ch, i) => `<span style="--i:${i}">${esc(ch)}</span>`).join('');
  $('rss').textContent = '';
  rs.dataset.kind = kind;
  stp.className = 'stamp ' + kind;
  stp.hidden = true;
  $('rn').hidden = true;
  if (!still) countUp(rate);
  clearTimeout(stampTimer);
  stampTimer = setTimeout(
    () => {
      if (rs.hidden || game.mode != 'result') return;
      stp.hidden = demo;
      void stp.offsetWidth; // はんこのアニメーションを最初から
      if (!still) stp.classList.add('in');
      if (!demo) sfx('stamp', kind);
      $('rn').hidden = !nb;
    },
    still ? 0 : 950,
  );
}
// スコア (楽譜スキンでは割合も) を 0 から 0.9 秒で数え上げる
function countUp(rate) {
  const rs = $('res'),
    rkT = $('rk').textContent,
    rsT = game.ex,
    t0 = performance.now(),
    D = 900,
    ease = x => 1 - Math.pow(1 - x, 3);
  const step = () => {
    if (rs.hidden) return;
    const e = ease(Math.min(1, (performance.now() - t0) / D));
    if (!vocab.grade) $('rk').textContent = (rate * 100 * e).toFixed(1) + '%';
    $('rs').textContent = Math.round(rsT * e);
    if (e < 1) requestAnimationFrame(step);
    else {
      $('rk').textContent = rkT;
      $('rs').textContent = rsT;
    }
  };
  step();
}
