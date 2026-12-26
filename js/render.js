// 描画。
import {$, canvas, ctx, bgCanvas, settings} from './core.js';
import {vocab, skin, IMG} from './words.js';
import {lvl} from './library.js';
import {subOf} from './menu.js';
import {vis} from './settings.js';
import {game, vtime, t2b, tick} from './game.js';
import {laneLabel} from './keymap.js';
import {baseBpm} from './bms.js';
export {viewW, judgeY, wOf, GAP, layout, paintBg, resetHud, frame};

// 画面の寸法 (layout で決める): キャンバスの幅・高さ・画素の倍率、判定線の高さ、鍵盤の高さ、レーン全体の左端と幅
let viewW = 0,
  viewH = 0,
  dpr = 1,
  judgeY = 0,
  keyboardH = 0,
  lanesX = 0,
  lanesW = 0;
function rr(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
// 白鍵と黒鍵は交互 (4KEY は ド・ド#・レ・レ# と同じ 白・黒・白・黒。5KEY は さらに ミ)
const isW = l => (game.ch && game.ch.keys == 14 && l > 7 ? l - 7 : l) % 2; // 14KEY は左右それぞれ 白・黒・白…
const ltype = l => (l == 0 ? 's' : isW(l) ? 'w' : 'b');
// レーンの幅。4KEY は白鍵・黒鍵とも同じ幅 (settings.ww4)
const wOf = l =>
  l == 0 ? settings.sw : game.ch && game.ch.keys == 4 ? settings.ww4 : isW(l) ? settings.ww : settings.bw;
let GAP = 0;
function layout() {
  viewW = canvas.clientWidth;
  viewH = canvas.clientHeight;
  if (!viewW || !viewH || !game.ch) return;
  dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = (viewW * dpr) | 0;
  canvas.height = (viewH * dpr) | 0;
  // 14KEY は左右の 7 鍵 (7 と 8 はどちらも白鍵) を隣り合わせのまま、間に細い隙間を入れて分ける
  const L = game.lanes,
    mid = game.ch.keys == 14 ? Math.max(6, settings.ww * 0.16) : 0,
    tot = L.reduce((s, l) => s + wOf(l), 0) + settings.gap * (L.length - 1) + mid,
    k = Math.min(1, (viewW - 4) / tot);
  GAP = settings.gap * k;
  lanesW = tot * k;
  lanesX = ((viewW - lanesW) * settings.pos) / 100;
  let x = lanesX;
  for (const l of L) {
    game.lw[l] = wOf(l) * k;
    game.lx[l] = x;
    x += game.lw[l] + GAP + (mid && l == 7 ? mid * k : 0);
  }
  keyboardH = Math.max(30, (viewH * settings.kh) / 100);
  judgeY = viewH - keyboardH - ((viewH - keyboardH) * settings.lift) / 100;
  paintBg();
}
// レーンの区切りの位置 (隣り合うレーンの間の中央)。14KEY の左右の境目は別に描く
const sepXs = () =>
  game.lanes.slice(1).map((l, i) => {
    const p = game.lanes[i];
    return {
      x: (game.lx[p] + game.lw[p] + game.lx[l]) / 2,
      half: game.ch && game.ch.keys == 14 && p == 7,
      l0: game.lx[p] + game.lw[p],
      l1: game.lx[l],
    };
  });
function curtain(b, x0, x1, edge) {
  if (x1 - x0 < 4) return;
  const fw = 30;
  for (let x = x0; x < x1; x += fw) {
    const cg = b.createLinearGradient(x, 0, x + fw, 0);
    cg.addColorStop(0, '#3d0b19');
    cg.addColorStop(0.45, '#8a1f37');
    cg.addColorStop(0.6, '#6e182c');
    cg.addColorStop(1, '#2e0812');
    b.fillStyle = cg;
    b.fillRect(x, 0, Math.min(fw, x1 - x), viewH);
  }
  const ex = edge == 'r' ? x1 - 40 : x0,
    sg = b.createLinearGradient(ex, 0, ex + 40, 0);
  sg.addColorStop(edge == 'r' ? 1 : 0, 'rgba(10,2,5,.85)');
  sg.addColorStop(edge == 'r' ? 0 : 1, 'rgba(10,2,5,0)');
  b.fillStyle = sg;
  b.fillRect(ex, 0, 40, viewH);
  const vg = b.createLinearGradient(0, 0, 0, viewH);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.45)');
  b.fillStyle = vg;
  b.fillRect(x0, 0, x1 - x0, viewH);
}
/* 楽譜スキンのプレイ画面: 譜面台に開いた楽譜のページ (レーンの外は五線)、レーンは上に置いた白い譜面の紙、
   下はピアノ。鍵盤はレーンの外まで続き (弾けない鍵は暗く)、鍵盤の上は黒塗りに金の線 */
function paintScore(b) {
  const sx0 = lanesX - 6, // 譜面の紙の左右の端 (レーンより少し広い)
    sx1 = lanesX + lanesW + 6;
  paintScorePage(b, sx0, sx1);
  paintScorePaper(b, sx0, sx1);
  paintScorePiano(b, sx0, sx1);
}
const scoreInk = a => `rgba(31,27,22,${a})`;
// 読み込めていればテクスチャの模様 (まだなら null)
const scorePattern = (b, n) => {
  const i = IMG[n];
  return i && i.complete && i.naturalWidth ? b.createPattern(i, 'repeat') : null;
};
// 楽譜のページ: 紙の地、画面の端の焼け、レーンの外の五線と小節線
function paintScorePage(b, sx0, sx1) {
  const ink = scoreInk,
    ky = viewH - keyboardH;
  b.fillStyle = scorePattern(b, 'parch') || '#efe4cc';
  b.fillRect(0, 0, viewW, viewH);
  // 画面の端の焼け
  for (const [x0, x1] of [
    [0, 70],
    [viewW, viewW - 70],
  ]) {
    const g = b.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, 'rgba(122,82,38,.34)');
    g.addColorStop(1, 'rgba(122,82,38,0)');
    b.fillStyle = g;
    b.fillRect(Math.min(x0, x1), 0, 70, viewH);
  }
  // レーンの外の五線と小節線
  const step = Math.max(84, Math.min(124, (ky - 110) / 5));
  for (const [l, r] of [
    [22, sx0 - 40],
    [sx1 + 40, viewW - 22],
  ]) {
    if (r - l < 80) continue;
    for (let y = 96; y + 32 < ky - 28; y += step) {
      b.fillStyle = ink(0.15);
      for (let i = 0; i < 5; i++) b.fillRect(l, y + i * 8, r - l, 1);
      b.fillStyle = ink(0.2);
      b.fillRect(l, y, 1.4, 33);
      b.fillRect(r - 1.4, y, 1.4, 33);
      for (let x = l + (r - l) / 3; x < r - 20; x += (r - l) / 3) b.fillRect(x, y, 1, 33);
    }
  }
}
// レーン: ページの上に置いた白い譜面の紙。黒鍵とスクラッチの列は少し色を付け、区切り線と紙の縁を描く
function paintScorePaper(b, sx0, sx1) {
  const ink = scoreInk;
  b.save();
  b.shadowColor = 'rgba(60,38,12,.4)';
  b.shadowBlur = 22;
  b.fillStyle = '#fbf7ec';
  b.fillRect(sx0, 0, sx1 - sx0, judgeY);
  b.restore();
  const pp = scorePattern(b, 'parch');
  if (pp) {
    b.globalAlpha = 0.32;
    b.fillStyle = pp;
    b.fillRect(sx0, 0, sx1 - sx0, judgeY);
    b.globalAlpha = 1;
  }
  // レーンは明るい紙のまま (ノーツは影で浮かせる)。「レーンの暗さ」は初期値より上げると少しずつ暗く
  b.fillStyle = `rgba(60,44,22,${(Math.max(0, settings.dim - 55) / 45) * 0.2})`;
  b.fillRect(lanesX, 0, lanesW, judgeY);
  for (const l of game.lanes) {
    const t = ltype(l);
    if (t == 'w') continue;
    b.fillStyle = t == 'b' ? 'rgba(31,27,22,.06)' : 'rgba(150,50,36,.08)';
    b.fillRect(game.lx[l], 0, game.lw[l], judgeY);
  }
  // 区切り線。14KEY の左右の境目は楽譜の複縦線 (細い線 2 本) と、その間を少し沈める
  for (const s of sepXs()) {
    if (!s.half) {
      b.fillStyle = ink(0.34);
      b.fillRect(s.x - 0.6, 0, 1.2, judgeY);
      continue;
    }
    b.fillStyle = ink(0.13);
    b.fillRect(s.l0, 0, s.l1 - s.l0, judgeY);
    b.fillStyle = ink(0.62);
    b.fillRect(s.l0 - 0.7, 0, 1.4, judgeY);
    b.fillRect(s.l1 - 0.7, 0, 1.4, judgeY);
  }
  // 紙の縁の二重線
  b.fillStyle = ink(0.6);
  b.fillRect(sx0, 0, 1.3, judgeY);
  b.fillRect(sx1 - 1.3, 0, 1.3, judgeY);
  b.fillStyle = ink(0.25);
  b.fillRect(sx0 + 3, 0, 0.8, judgeY);
  b.fillRect(sx1 - 3.8, 0, 0.8, judgeY);
}
// ピアノ: 黒塗りの台と、レーンの外まで続く鍵盤 (弾けない鍵は暗く)。判定線と鍵盤の間の隙間も黒く
function paintScorePiano(b, sx0, sx1) {
  const ky = viewH - keyboardH;
  b.fillStyle = '#16120f';
  b.fillRect(0, ky - 10, viewW, viewH - ky + 10);
  const wk = Math.max(24, Math.min(46, (lanesW / Math.max(1, game.lanes.length)) * 0.95)),
    blk = new Set([0, 1, 3, 4, 5]);
  b.save();
  b.beginPath();
  b.rect(0, ky, sx0 - 4, keyboardH);
  b.rect(sx1 + 4, ky, viewW - sx1 - 4, keyboardH);
  b.clip();
  const x0 = sx0 - 4 - wk * Math.ceil((sx0 - 4) / wk);
  for (let x = x0; x < viewW; x += wk) {
    const g = b.createLinearGradient(0, ky, 0, viewH);
    g.addColorStop(0, '#e7dec8');
    g.addColorStop(1, '#d6c9ab');
    b.fillStyle = g;
    b.fillRect(x + 1, ky, wk - 2, keyboardH);
    b.fillStyle = 'rgba(120,96,60,.35)';
    b.fillRect(x + 1, viewH - 8, wk - 2, 8);
  }
  for (let i = 0, x = x0; x < viewW; i++, x += wk)
    if (blk.has(((i % 7) + 7) % 7)) {
      const g = b.createLinearGradient(0, ky, 0, ky + keyboardH * 0.6);
      g.addColorStop(0, '#2b2520');
      g.addColorStop(1, '#0f0c0a');
      b.fillStyle = g;
      b.fillRect(x + wk * 0.68, ky, wk * 0.64, keyboardH * 0.6);
      b.fillStyle = 'rgba(255,255,255,.1)';
      b.fillRect(x + wk * 0.68 + 2, ky + keyboardH * 0.6 - 5, wk * 0.64 - 4, 2);
    }
  b.fillStyle = 'rgba(22,18,15,.72)';
  b.fillRect(0, ky, viewW, keyboardH);
  b.restore();
  // 鍵盤の上の金の線 (レーンの外)
  b.fillStyle = 'rgba(200,166,92,.4)';
  b.fillRect(0, ky - 10, sx0, 1);
  b.fillRect(sx1, ky - 10, viewW - sx1, 1);
  if (viewH - keyboardH > judgeY + 1) {
    b.fillStyle = '#16120f';
    b.fillRect(sx0, judgeY, sx1 - sx0, viewH - keyboardH - judgeY);
  }
}
function paintBg() {
  bgCanvas.width = (viewW * dpr) | 0;
  bgCanvas.height = (viewH * dpr) | 0;
  const b = bgCanvas.getContext('2d');
  b.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (skin.deco == 'score') {
    paintScore(b);
    return;
  }
  let g = b.createLinearGradient(0, 0, 0, viewH);
  g.addColorStop(0, skin.bg[0]);
  g.addColorStop(1, skin.bg[1]);
  b.fillStyle = g;
  b.fillRect(0, 0, viewW, viewH);
  if (skin.side == 'curtain') {
    curtain(b, 0, lanesX - 2, 'r');
    curtain(b, lanesX + lanesW + 2, viewW, 'l');
  } else {
    b.fillStyle = skin.sep;
    b.fillRect(lanesX - 1, 0, 1, viewH);
    b.fillRect(lanesX + lanesW, 0, 1, viewH);
  }
  const dm = settings.dim / 100;
  b.fillStyle = `rgba(${skin.field},${dm * 0.8})`;
  b.fillRect(lanesX, 0, lanesW, judgeY);
  for (const l of game.lanes) {
    const t = ltype(l);
    if (t == 'w') continue;
    b.fillStyle = t == 'b' ? skin.lane.b : skin.lane.s;
    b.fillRect(game.lx[l], 0, game.lw[l], judgeY);
  }
  if (skin.glow) {
    const r = b.createRadialGradient(viewW / 2, -viewH * 0.15, 10, viewW / 2, -viewH * 0.15, viewH * 1.05);
    r.addColorStop(0, `rgba(${skin.glow},.16)`);
    r.addColorStop(0.6, `rgba(${skin.glow},.04)`);
    r.addColorStop(1, `rgba(${skin.glow},0)`);
    b.fillStyle = r;
    b.fillRect(0, 0, viewW, viewH);
  }
  b.fillStyle = skin.sep;
  for (const s of sepXs()) {
    if (s.half) {
      b.fillRect(s.l0 - 0.5, 0, 1, judgeY);
      b.fillRect(s.l1 - 0.5, 0, 1, judgeY);
    } else b.fillRect(s.x - 0.5, 0, 1, judgeY);
  }
  b.fillStyle = skin.base;
  b.fillRect(lanesX - 6, judgeY, lanesW + 12, viewH - judgeY);
  if (viewH - keyboardH > judgeY + 1) {
    b.fillStyle = skin.gapc;
    b.fillRect(lanesX, judgeY + 4, lanesW, viewH - keyboardH - judgeY - 4);
    b.fillStyle = skin.gapl;
    b.fillRect(lanesX, viewH - keyboardH - 2, lanesW, 1);
  }
}
/* 楽譜スキンのノーツ: 白鍵は象牙に黒い符頭、黒鍵は黒檀に金の符頭、スクラッチは朱に象牙の符頭。
   鍵の頭のように上に光・下に影の段、インクの縁取り。種類と大きさごとに 1 度だけ描いて使い回す */
const NC = {
  w: {top: '#fffdf6', bot: '#e9ddc0', line: '#1f1b16', head: '#1f1b16', hi: 'rgba(255,255,255,.95)', body: '#f6eedb'},
  b: {top: '#3d362f', bot: '#0e0b09', line: '#000', head: '#e0bd68', hi: 'rgba(255,255,255,.2)', body: '#2a2420'},
  s: {top: '#c64a3b', bot: '#8a281d', line: '#4f130c', head: '#fff4dc', hi: 'rgba(255,255,255,.25)', body: '#b23a2a'},
};
const NS = new Map();
// 白鍵のロングノーツの帯の細い横線 (版画のような手触り)
let lnh = null;
const LNHATCH = () =>
  lnh ||
  (lnh = (() => {
    const c = document.createElement('canvas');
    c.width = 8;
    c.height = 6;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(31,27,22,.13)';
    g.fillRect(0, 0, 8, 1);
    return ctx.createPattern(c, 'repeat');
  })());
// ノーツは下に影を落として、明るい紙から浮かせる
function noteAt(t, x, y, w, nh) {
  ctx.save();
  ctx.shadowColor = 'rgba(45,28,10,.55)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(noteSprite(t, w, nh), x - 1, y - nh - 1, w + 2, nh + 2);
  ctx.restore();
}
function noteSprite(t, w, h) {
  const k = t + '|' + Math.round(w) + '|' + h + '|' + dpr;
  let c = NS.get(k);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = Math.ceil((w + 2) * dpr);
  c.height = Math.ceil((h + 2) * dpr);
  const g = c.getContext('2d'),
    P = NC[t];
  g.scale(dpr, dpr);
  g.translate(1, 1);
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, P.top);
  gr.addColorStop(1, P.bot);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  g.fillStyle = P.hi;
  g.fillRect(1.5, 1.5, w - 3, 1);
  g.fillStyle = 'rgba(0,0,0,.22)';
  g.fillRect(1.5, h - 2.5, w - 3, 1);
  g.strokeStyle = P.line;
  g.lineWidth = 1.6;
  g.strokeRect(0.8, 0.8, w - 1.6, h - 1.6);
  const ry = Math.max(2.4, h * 0.28),
    rx = Math.min(w * 0.22, ry * 1.5);
  g.save();
  g.translate(w / 2, h / 2);
  g.rotate(-0.38);
  g.fillStyle = P.head;
  g.beginPath();
  g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  NS.set(k, c);
  if (NS.size > 48) NS.delete(NS.keys().next().value);
  return c;
}
const font = (w, px, j) => {
  ctx.font = `${w} ${px}px ${j ? skin.jfont : skin.font}`;
  if ('fontStretch' in ctx) ctx.fontStretch = j ? skin.stretch : 'normal';
};
const centerText = () => {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
};
// 1 コマを描く。下から順に: 背景 → 光の柱 → 拍の線 → ノーツ → SUDDEN+ → 判定線 → 鍵盤 → 火花 → 判定の文字 → 知らせ → 曲名
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(bgCanvas, 0, 0, viewW, viewH);
  const view = scrollView();
  if (settings.beam) drawBeams();
  for (const l of game.lanes) game.fl[l] *= 0.86; // 押したときの光は毎コマ少しずつ消える
  if (skin.deco) drawBeatLines(view);
  drawNotes(view);
  if (settings.sud > 0) drawSudden();
  drawJudgeLine();
  drawKeyboard(view.now);
  drawParticles();
  const mx = lanesX + lanesW / 2;
  if (game.jd) drawJudgement(mx);
  if (game.toast && performance.now() - game.toast.t < 1200) drawToast(mx);
  if (game.mode != 'menu' && game.mode != 'result' && !game.loops && view.now < (game.notes[0]?.t ?? 0) - 0.4)
    drawTitleCard(mx);
}
/* 今の時刻と、流れる速さ。yOf(拍, 秒) はその音符の今の高さ。
   スクロールは「拍に合わせる」(テンポが変わると速さも変わる) か、設定で「一定」(秒に合わせる) */
function scrollView() {
  const now = vtime(),
    nowBeat = t2b(now),
    constant = settings.scroll == 'const',
    secs = 2.4 / settings.hs, // 画面の上から判定線までにかかる秒数
    beats = (baseBpm(game.ch, settings.bpmBase) / 60) * secs, // 同じく拍数 (基準の BPM のとき。設定で最初・いちばん長い・最後から選ぶ)
    pxPerBeat = judgeY / beats,
    pxPerSec = judgeY / secs;
  const yOf = (b, t) => (constant ? judgeY - (t - now) * pxPerSec : judgeY - (b - nowBeat) * pxPerBeat);
  return {now, nowBeat, constant, secs, beats, yOf};
}
// 押しているレーン・押したばかりのレーンの光の柱
function drawBeams() {
  for (const l of game.lanes) {
    const f = game.fl[l],
      h = game.held[l];
    if (f > 0.02 || h) {
      const a = Math.max(f * 0.42, h ? 0.2 : 0),
        g = ctx.createLinearGradient(0, judgeY, 0, judgeY * 0.35);
      g.addColorStop(0, `rgba(${skin.beam},${a})`);
      g.addColorStop(1, `rgba(${skin.beam},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(game.lx[l], judgeY * 0.35, game.lw[l], judgeY * 0.65);
    }
  }
}
// 楽譜スキン: 拍の線 (薄く) と小節線 (濃く、紙の縁まで) をノーツと一緒に流す
function drawBeatLines({nowBeat, constant, beats, yOf}) {
  const barLine = y => {
    ctx.fillStyle = 'rgba(31,27,22,.5)';
    ctx.fillRect(lanesX - 6, y - 1, lanesW + 12, 2);
  };
  // 拍 → 秒 (スクロールが一定のときに使う)
  const sg = game.ch.segs,
    b2t = b => {
      let s = sg[0];
      for (const g of sg) {
        if (g.b > b) break;
        s = g;
      }
      return s.bpm ? s.t + ((b - s.b) * 60) / s.bpm : s.t;
    };
  // 小節の頭の拍 (譜面に小節の長さがあればそれで、なければ 4 拍ごと)。小数の拍は 1000 倍した整数で持つ
  const ms = game.ch.ms,
    bars = new Set();
  if (ms) for (const m of ms) if (m >= nowBeat - 1 && m <= nowBeat + beats + 1) bars.add(Math.round(m * 1000));
  for (let bb = Math.ceil(nowBeat); bb <= nowBeat + beats + 1; bb++) {
    const y = yOf(bb, constant ? b2t(bb) : 0);
    if (y < 0 || y > judgeY) continue;
    const bar = ms ? bars.has(bb * 1000) : bb % 4 == 0;
    if (bar) barLine(y);
    else {
      ctx.fillStyle = 'rgba(31,27,22,.07)';
      ctx.fillRect(lanesX, y, lanesW, 1);
    }
  }
  // 拍の途中にある小節線 (変拍子)
  if (ms)
    for (const k of bars) {
      const m = k / 1000;
      if (Number.isInteger(m)) continue;
      const y = yOf(m, constant ? b2t(m) : 0);
      if (y > 0 && y < judgeY) barLine(y);
    }
}
function drawNotes({now, nowBeat, constant, secs, beats, yOf}) {
  const ns = game.notes,
    nh = settings.nh;
  // game.dh: 描く必要のある最初のノーツ (済んで画面から消えたものは次のコマから飛ばす)
  while (game.dh < ns.length && ns[game.dh].done && (ns[game.dh].et ?? ns[game.dh].t) < now - 1) game.dh++;
  for (let i = game.dh; i < ns.length; i++) {
    const n = ns[i];
    if (constant ? n.t > now + secs + 0.5 : n.b > nowBeat + beats + 0.5) break; // ここから先は画面の上の外
    if (n.done) continue;
    const t = ltype(n.l),
      x = game.lx[n.l] + 2,
      w = game.lw[n.l] - 4,
      y = n.hold ? judgeY : yOf(n.b, n.t), // 押さえているロングノーツの頭は判定線に留める
      ye = n.e != null ? Math.max(-20, yOf(n.e, n.et)) : null; // ロングノーツの終わりの高さ
    if (skin.deco) drawScoreNote(n, t, x, y, ye, w, nh);
    else drawPlainNote(n, t, x, y, ye, w, nh);
  }
}
// 楽譜スキン: 鍵の頭の形のノーツに音符の玉。ロングノーツは細い帯の両側にインクの線
function drawScoreNote(n, t, x, y, ye, w, nh) {
  if (ye != null) {
    const bx = x + w * 0.22,
      bw = w * 0.56,
      bh = y - ye;
    // 帯: 白鍵は象牙より一段濃い色に細い横線、黒鍵は黒檀。両側は太いインクの線 (押さえている間は金)
    ctx.fillStyle = t == 'w' ? '#e6d8b6' : NC[t].body;
    ctx.fillRect(bx, ye, bw, bh);
    if (t == 'w') {
      ctx.fillStyle = LNHATCH();
      ctx.fillRect(bx, ye, bw, bh);
    }
    ctx.fillStyle = n.hold ? '#c9a24f' : t == 'b' ? '#000' : 'rgba(31,27,22,.85)';
    ctx.fillRect(bx, ye, 2, bh);
    ctx.fillRect(bx + bw - 2, ye, 2, bh);
    noteAt(t, x, ye, w, nh);
  }
  if (y > -nh) noteAt(t, x, y, w, nh);
}
// ほかのスキン: 角の丸い板。ロングノーツは半透明の帯と終わりの板
function drawPlainNote(n, t, x, y, ye, w, nh) {
  const r = Math.min(skin.nr, nh / 3);
  ctx.fillStyle = skin.note[t];
  if (ye != null) {
    ctx.globalAlpha = n.hold ? 0.75 : 0.42;
    ctx.fillRect(x + w * 0.12, ye, w * 0.76, y - ye);
    ctx.globalAlpha = 1;
    rr(x, ye - nh, w, nh, r);
    ctx.fill();
  }
  if (y > -nh) {
    rr(x, y - nh, w, nh, r);
    ctx.fill();
    if (nh > 8) {
      ctx.fillStyle = 'rgba(0,0,0,.2)';
      ctx.fillRect(x + 3, y - 3, w - 6, 2);
    }
  }
}
// SUDDEN+: レーンの上を覆う板と、緑の数字 (流れる速さと見える秒数)
function drawSudden() {
  const sh = (judgeY * settings.sud) / 100;
  ctx.fillStyle = skin.sud;
  ctx.fillRect(lanesX, 0, lanesW, sh);
  ctx.fillStyle = skin.sudl;
  ctx.fillRect(lanesX, sh - 2, lanesW, 2);
  ctx.fillStyle = skin.tx2;
  font(700, 13);
  centerText();
  ctx.fillText(`HS ${settings.hs.toFixed(2)}　${vis().toFixed(2)} 秒`, lanesX + lanesW / 2, Math.max(70, sh - 16));
}
function drawJudgeLine() {
  ctx.fillStyle = skin.jg;
  ctx.fillRect(lanesX, judgeY - 8, lanesW, 8);
  ctx.fillStyle = skin.jl;
  ctx.fillRect(lanesX, judgeY - 3, lanesW, 3);
  if (skin.deco) {
    ctx.fillStyle = 'rgba(200,166,92,.95)';
    ctx.fillRect(lanesX, judgeY - 6, lanesW, 2);
  }
}
// 鍵盤 (押している鍵は沈める) とキーの名前。now はスクラッチの回る角度に使う
function drawKeyboard(now) {
  const ky = viewH - keyboardH;
  centerText();
  for (const l of game.lanes) {
    const t = ltype(l),
      x = game.lx[l],
      w = game.lw[l],
      down = game.held[l] || game.fl[l] > 0.6;
    if (t == 's') drawTurntable(x, ky, w, down, now);
    else drawKey(t, x, ky, w, down);
    if (settings.klab) {
      ctx.fillStyle = t == 'w' ? skin.klab[0] : skin.klab[1];
      font(700, 13);
      ctx.fillText(laneLabel(game.ch.keys, l), x + w / 2, viewH - Math.min(keyboardH * 0.22, 22), w - 4);
    }
  }
}
// スクラッチ: 回る円盤
function drawTurntable(x, ky, w, down, now) {
  const [sb, so, son, sl] = skin.sc;
  ctx.fillStyle = sb;
  ctx.fillRect(x, ky, w, keyboardH);
  const r = Math.min(w * 0.42, keyboardH * 0.38),
    ccx = x + w / 2,
    ccy = ky + keyboardH * 0.48,
    ang = now * 3;
  ctx.fillStyle = down ? son : so;
  ctx.beginPath();
  ctx.arc(ccx, ccy, r, 0, 7);
  ctx.fill();
  ctx.strokeStyle = sl;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ccx, ccy, r * 0.92, 0, 7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ccx, ccy);
  ctx.lineTo(ccx + Math.cos(ang) * r * 0.8, ccy + Math.sin(ang) * r * 0.8);
  ctx.stroke();
}
// 白鍵・黒鍵 (t = 'w' / 'b')
function drawKey(t, x, ky, w, down) {
  const kr = skin.kr,
    o = down ? 4 : 0,
    g = ctx.createLinearGradient(0, ky, 0, viewH),
    c = t == 'w' ? (down ? skin.kwd : skin.kw) : down ? skin.kbd : skin.kb;
  g.addColorStop(0, c[0]);
  g.addColorStop(1, c[1]);
  ctx.fillStyle = g;
  if (kr) {
    rr(x + 1, ky + o, w - 2, keyboardH + 10, kr);
    ctx.fill();
  } else ctx.fillRect(x + 1, ky + o, w - 2, keyboardH);
  ctx.fillStyle = t == 'w' ? skin.kl[0] : skin.kl[1];
  ctx.fillRect(x + 4, ky + o + 2, w - 8, kr ? 3 : 1);
  if (skin.deco) {
    if (t == 'w') {
      ctx.fillStyle = 'rgba(120,96,60,.3)';
      ctx.fillRect(x + 1, viewH - 9, w - 2, 9);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.fillRect(x + 3, viewH - 12, w - 6, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fillRect(x + w - 2, ky + o, 1, keyboardH);
  }
}
// 当たったときの火花: 毎コマ動かして薄くし、消えたものは除く
function drawParticles() {
  for (let i = game.parts.length - 1; i >= 0; i--) {
    const p = game.parts[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.16;
    p.a -= 0.024;
    if (p.a <= 0) {
      game.parts.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = p.a;
    ctx.fillStyle = p.c;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}
// 判定の文字 (0.7 秒で消える) とコンボ数、FAST / SLOW。mx はレーンの中央
function drawJudgement(mx) {
  const age = (performance.now() - game.jd.t) / 1000;
  if (age >= 0.7) return;
  const jy = (judgeY * settings.jy) / 100,
    j = game.jd.j,
    fs = Math.max(16, Math.min(30, lanesW * 0.085)),
    jt = (vocab.judgeDraw || vocab.judge)[j] + (j <= 2 && game.jd.c > 1 ? '  ' + game.jd.c : '');
  centerText();
  ctx.globalAlpha = Math.min(1, (0.7 - age) * 4);
  ctx.fillStyle = j == 0 ? skin.pg[((performance.now() / 60) | 0) % 2] : skin.jc[j];
  font(800, fs * (skin.stretch == 'condensed' ? 1.25 : 1), 1);
  if (j == 0 && skin.deco) drawScoreJust(jt, mx, jy, fs, age);
  else {
    // 縁取りのあるスキンでは、いちばん良い判定を白い文字にインクの縁取りで描く
    if (j == 0 && skin.pgStroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = skin.pgStroke;
      ctx.strokeText(jt, mx, jy);
    }
    ctx.fillText(jt, mx, jy);
  }
  if (game.jd.f && settings.fs) {
    font(700, 14);
    ctx.fillStyle = game.jd.f == 'FAST' ? skin.fast : skin.slow;
    ctx.fillText(game.jd.f == 'FAST' ? vocab.fast : vocab.slow, mx, jy + 28);
  }
  ctx.globalAlpha = 1;
}
/* 楽譜スキン: ♢JUST も見た目はふつうの JUST と同じインクの文字。違いは控えめに 2 つだけ:
   当たった直後に金の光が文字を 1 度だけ横切り、文字の上に小さな金のひし形 (♢) が浮かんで消える */
function drawScoreJust(jt, mx, jy, fs, age) {
  ctx.fillStyle = skin.jc[1];
  ctx.fillText(jt, mx, jy);
  const tw = ctx.measureText(jt).width,
    p = Math.min(1, age / 0.38),
    bx = mx - tw * 0.7 + p * tw * 1.4,
    bw = Math.max(12, fs * 0.7);
  if (p < 1) {
    const g = ctx.createLinearGradient(bx - bw, 0, bx + bw, 0);
    g.addColorStop(0, 'rgba(214,172,78,0)');
    g.addColorStop(0.5, 'rgba(214,172,78,1)');
    g.addColorStop(1, 'rgba(214,172,78,0)');
    ctx.fillStyle = g;
    ctx.fillText(jt, mx, jy);
  }
  const ds = fs * 0.16 * (0.7 + 0.3 * Math.min(1, age / 0.15)),
    dy = jy - fs * 0.95;
  ctx.save();
  ctx.translate(mx, dy);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(184,145,58,.95)';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(-ds, -ds, ds * 2, ds * 2);
  ctx.restore();
}
// 短い知らせ (game.toast、1.2 秒)
function drawToast(mx) {
  ctx.fillStyle = skin.toast;
  rr(mx - 110, judgeY * 0.3 - 22, 220, 44, skin.nr ? 22 : 0);
  ctx.fill();
  ctx.fillStyle = skin.tx;
  font(700, 15);
  centerText();
  ctx.fillText(game.toast.s, mx, judgeY * 0.3);
}
// 最初のノーツが来るまでの、曲名と譜面の名前
function drawTitleCard(mx) {
  centerText();
  ctx.fillStyle = skin.tx;
  font(800, Math.max(18, Math.min(30, lanesW * 0.075)), 1);
  ctx.fillText(game.ch.H.title, mx, judgeY * 0.4);
  ctx.fillStyle = skin.tx2;
  font(700, 15);
  ctx.fillText(subOf(game.ch) + '  ' + (game.mode == 'auto' ? vocab.t.autoJ : lvl(game.ch)), mx, judgeY * 0.4 + 34);
}
let lastEx = -1,
  lastG = -1,
  lastP = -1; // HUD に最後に書いた値 (変わったときだけ書き換える)
function resetHud() {
  lastEx = lastG = lastP = -1;
}
function frame() {
  requestAnimationFrame(frame);
  if (!game.ch) return;
  if (!viewW) layout();
  if (!viewW) return;
  if (!game.paused && game.mode != 'result') tick();
  if (game.mode == 'play' || game.mode == 'auto') {
    if (game.ex != lastEx) {
      lastEx = game.ex;
      $('ex').textContent = game.ex;
    }
    const pr = Math.max(0, Math.min(1, vtime() / game.endT));
    if (Math.abs(pr - lastP) > 0.0015) {
      lastP = pr;
      $('hprog').style.transform = `scaleX(${pr})`;
    }
    const g = Math.floor(game.gauge);
    if (g != lastG) {
      lastG = g;
      $('gp').textContent = settings.gauge == 'normal' ? `${g}%` : `${vocab.gauge[settings.gauge]} ${g}%`;
      $('gv').style.width = g + '%';
      $('gv').className = game.gt.hard || g >= game.gt.clear ? 'ok' : '';
    }
  }
  // 縦画面の選曲中はキャンバスが画面の後ろに隠れるので描かない
  if (!(game.mode == 'menu' && !$('menu').hidden && canvas.parentNode === $('app'))) draw();
}
