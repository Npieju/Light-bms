// 描画。
import {$, cv, cx, bg, S} from './core.js';
import {V, SK, IMG} from './words.js';
import {lvl} from './library.js';
import {subOf} from './menu.js';
import {vis} from './settings.js';
import {KLAB, G, vtime, t2b, tick} from './game.js';
export {W, HY, wOf, GAP, layout, paintBg, resetHud, frame};

// 画面の寸法 (layout で決める): キャンバスの幅・高さ・画素の倍率、判定線の高さ、鍵盤の高さ、レーン全体の左端と幅
let W = 0,
  H = 0,
  dpr = 1,
  HY = 0,
  KH = 0,
  AX = 0,
  AW = 0;
function rr(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  cx.beginPath();
  cx.moveTo(x + r, y);
  cx.arcTo(x + w, y, x + w, y + h, r);
  cx.arcTo(x + w, y + h, x, y + h, r);
  cx.arcTo(x, y + h, x, y, r);
  cx.arcTo(x, y, x + w, y, r);
  cx.closePath();
}
// 白鍵と黒鍵は交互 (4KEY は ド・ド#・レ・レ# と同じ 白・黒・白・黒。5KEY は さらに ミ)
const isW = l => (G.ch && G.ch.keys == 14 && l > 7 ? l - 7 : l) % 2; // 14KEY は左右それぞれ 白・黒・白…
const ltype = l => (l == 0 ? 's' : isW(l) ? 'w' : 'b');
const wOf = l => (l == 0 ? S.sw : isW(l) ? S.ww : S.bw);
let GAP = 0;
function layout() {
  W = cv.clientWidth;
  H = cv.clientHeight;
  if (!W || !H || !G.ch) return;
  dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = (W * dpr) | 0;
  cv.height = (H * dpr) | 0;
  // 14KEY は左右の 7 鍵 (7 と 8 はどちらも白鍵) を隣り合わせのまま、間に細い隙間を入れて分ける
  const L = G.lanes,
    mid = G.ch.keys == 14 ? Math.max(6, S.ww * 0.16) : 0,
    tot = L.reduce((s, l) => s + wOf(l), 0) + S.gap * (L.length - 1) + mid,
    k = Math.min(1, (W - 4) / tot);
  GAP = S.gap * k;
  AW = tot * k;
  AX = ((W - AW) * S.pos) / 100;
  let x = AX;
  for (const l of L) {
    G.lw[l] = wOf(l) * k;
    G.lx[l] = x;
    x += G.lw[l] + GAP + (mid && l == 7 ? mid * k : 0);
  }
  KH = Math.max(30, (H * S.kh) / 100);
  HY = H - KH - ((H - KH) * S.lift) / 100;
  paintBg();
}
// レーンの区切りの位置 (隣り合うレーンの間の中央)。14KEY の左右の境目は別に描く
const sepXs = () =>
  G.lanes.slice(1).map((l, i) => {
    const p = G.lanes[i];
    return {
      x: (G.lx[p] + G.lw[p] + G.lx[l]) / 2,
      half: G.ch && G.ch.keys == 14 && p == 7,
      l0: G.lx[p] + G.lw[p],
      l1: G.lx[l],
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
    b.fillRect(x, 0, Math.min(fw, x1 - x), H);
  }
  const ex = edge == 'r' ? x1 - 40 : x0,
    sg = b.createLinearGradient(ex, 0, ex + 40, 0);
  sg.addColorStop(edge == 'r' ? 1 : 0, 'rgba(10,2,5,.85)');
  sg.addColorStop(edge == 'r' ? 0 : 1, 'rgba(10,2,5,0)');
  b.fillStyle = sg;
  b.fillRect(ex, 0, 40, H);
  const vg = b.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.45)');
  b.fillStyle = vg;
  b.fillRect(x0, 0, x1 - x0, H);
}
/* 楽譜スキンのプレイ画面: 譜面台に開いた楽譜のページ (レーンの外は五線)、レーンは上に置いた白い譜面の紙、
   下はピアノ。鍵盤はレーンの外まで続き (弾けない鍵は暗く)、鍵盤の上は黒塗りに金の線 */
function paintScore(b) {
  const pat = n => {
    const i = IMG[n];
    return i && i.complete && i.naturalWidth ? b.createPattern(i, 'repeat') : null;
  };
  const ink = a => `rgba(31,27,22,${a})`,
    ky = H - KH,
    sx0 = AX - 6,
    sx1 = AX + AW + 6;
  b.fillStyle = pat('parch') || '#efe4cc';
  b.fillRect(0, 0, W, H);
  // 画面の端の焼け
  for (const [x0, x1] of [
    [0, 70],
    [W, W - 70],
  ]) {
    const g = b.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, 'rgba(122,82,38,.34)');
    g.addColorStop(1, 'rgba(122,82,38,0)');
    b.fillStyle = g;
    b.fillRect(Math.min(x0, x1), 0, 70, H);
  }
  // レーンの外の五線と小節線
  const step = Math.max(84, Math.min(124, (ky - 110) / 5));
  for (const [l, r] of [
    [22, sx0 - 40],
    [sx1 + 40, W - 22],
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
  // レーン: 白い譜面の紙をページの上に置く (影)
  b.save();
  b.shadowColor = 'rgba(60,38,12,.4)';
  b.shadowBlur = 22;
  b.fillStyle = '#fbf7ec';
  b.fillRect(sx0, 0, sx1 - sx0, HY);
  b.restore();
  const pp = pat('parch');
  if (pp) {
    b.globalAlpha = 0.32;
    b.fillStyle = pp;
    b.fillRect(sx0, 0, sx1 - sx0, HY);
    b.globalAlpha = 1;
  }
  // レーンは明るい紙のまま (ノーツは影で浮かせる)。「レーンの暗さ」は初期値より上げると少しずつ暗く
  b.fillStyle = `rgba(60,44,22,${(Math.max(0, S.dim - 55) / 45) * 0.2})`;
  b.fillRect(AX, 0, AW, HY);
  for (const l of G.lanes) {
    const t = ltype(l);
    if (t == 'w') continue;
    b.fillStyle = t == 'b' ? 'rgba(31,27,22,.06)' : 'rgba(150,50,36,.08)';
    b.fillRect(G.lx[l], 0, G.lw[l], HY);
  }
  // 区切り線。14KEY の左右の境目は楽譜の複縦線 (細い線 2 本) と、その間を少し沈める
  for (const s of sepXs()) {
    if (!s.half) {
      b.fillStyle = ink(0.34);
      b.fillRect(s.x - 0.6, 0, 1.2, HY);
      continue;
    }
    b.fillStyle = ink(0.13);
    b.fillRect(s.l0, 0, s.l1 - s.l0, HY);
    b.fillStyle = ink(0.62);
    b.fillRect(s.l0 - 0.7, 0, 1.4, HY);
    b.fillRect(s.l1 - 0.7, 0, 1.4, HY);
  }
  // 紙の縁の二重線
  b.fillStyle = ink(0.6);
  b.fillRect(sx0, 0, 1.3, HY);
  b.fillRect(sx1 - 1.3, 0, 1.3, HY);
  b.fillStyle = ink(0.25);
  b.fillRect(sx0 + 3, 0, 0.8, HY);
  b.fillRect(sx1 - 3.8, 0, 0.8, HY);
  // ピアノ: 黒塗りの台と、レーンの外まで続く鍵盤 (弾けない鍵は暗く)
  b.fillStyle = '#16120f';
  b.fillRect(0, ky - 10, W, H - ky + 10);
  const wk = Math.max(24, Math.min(46, (AW / Math.max(1, G.lanes.length)) * 0.95)),
    blk = new Set([0, 1, 3, 4, 5]);
  b.save();
  b.beginPath();
  b.rect(0, ky, sx0 - 4, KH);
  b.rect(sx1 + 4, ky, W - sx1 - 4, KH);
  b.clip();
  const x0 = sx0 - 4 - wk * Math.ceil((sx0 - 4) / wk);
  for (let i = 0, x = x0; x < W; i++, x += wk) {
    const g = b.createLinearGradient(0, ky, 0, H);
    g.addColorStop(0, '#e7dec8');
    g.addColorStop(1, '#d6c9ab');
    b.fillStyle = g;
    b.fillRect(x + 1, ky, wk - 2, KH);
    b.fillStyle = 'rgba(120,96,60,.35)';
    b.fillRect(x + 1, H - 8, wk - 2, 8);
  }
  for (let i = 0, x = x0; x < W; i++, x += wk)
    if (blk.has(((i % 7) + 7) % 7)) {
      const g = b.createLinearGradient(0, ky, 0, ky + KH * 0.6);
      g.addColorStop(0, '#2b2520');
      g.addColorStop(1, '#0f0c0a');
      b.fillStyle = g;
      b.fillRect(x + wk * 0.68, ky, wk * 0.64, KH * 0.6);
      b.fillStyle = 'rgba(255,255,255,.1)';
      b.fillRect(x + wk * 0.68 + 2, ky + KH * 0.6 - 5, wk * 0.64 - 4, 2);
    }
  b.fillStyle = 'rgba(22,18,15,.72)';
  b.fillRect(0, ky, W, KH);
  b.restore();
  // 鍵盤の上の金の線 (レーンの外)
  b.fillStyle = 'rgba(200,166,92,.4)';
  b.fillRect(0, ky - 10, sx0, 1);
  b.fillRect(sx1, ky - 10, W - sx1, 1);
  if (H - KH > HY + 1) {
    b.fillStyle = '#16120f';
    b.fillRect(sx0, HY, sx1 - sx0, H - KH - HY);
  }
}
function paintBg() {
  bg.width = (W * dpr) | 0;
  bg.height = (H * dpr) | 0;
  const b = bg.getContext('2d');
  b.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (SK.deco == 'score') {
    paintScore(b);
    return;
  }
  let g = b.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, SK.bg[0]);
  g.addColorStop(1, SK.bg[1]);
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);
  if (SK.side == 'curtain') {
    curtain(b, 0, AX - 2, 'r');
    curtain(b, AX + AW + 2, W, 'l');
  } else {
    b.fillStyle = SK.sep;
    b.fillRect(AX - 1, 0, 1, H);
    b.fillRect(AX + AW, 0, 1, H);
  }
  const dm = S.dim / 100;
  b.fillStyle = `rgba(${SK.field},${dm * 0.8})`;
  b.fillRect(AX, 0, AW, HY);
  for (const l of G.lanes) {
    const t = ltype(l);
    if (t == 'w') continue;
    b.fillStyle = t == 'b' ? SK.lane.b : SK.lane.s;
    b.fillRect(G.lx[l], 0, G.lw[l], HY);
  }
  if (SK.glow) {
    const r = b.createRadialGradient(W / 2, -H * 0.15, 10, W / 2, -H * 0.15, H * 1.05);
    r.addColorStop(0, `rgba(${SK.glow},.16)`);
    r.addColorStop(0.6, `rgba(${SK.glow},.04)`);
    r.addColorStop(1, `rgba(${SK.glow},0)`);
    b.fillStyle = r;
    b.fillRect(0, 0, W, H);
  }
  b.fillStyle = SK.sep;
  for (const s of sepXs()) {
    if (s.half) {
      b.fillRect(s.l0 - 0.5, 0, 1, HY);
      b.fillRect(s.l1 - 0.5, 0, 1, HY);
    } else b.fillRect(s.x - 0.5, 0, 1, HY);
  }
  b.fillStyle = SK.base;
  b.fillRect(AX - 6, HY, AW + 12, H - HY);
  if (H - KH > HY + 1) {
    b.fillStyle = SK.gapc;
    b.fillRect(AX, HY + 4, AW, H - KH - HY - 4);
    b.fillStyle = SK.gapl;
    b.fillRect(AX, H - KH - 2, AW, 1);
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
    return cx.createPattern(c, 'repeat');
  })());
// ノーツは下に影を落として、明るい紙から浮かせる
function noteAt(t, x, y, w, nh) {
  cx.save();
  cx.shadowColor = 'rgba(45,28,10,.55)';
  cx.shadowBlur = 6;
  cx.shadowOffsetY = 3;
  cx.drawImage(noteSprite(t, w, nh), x - 1, y - nh - 1, w + 2, nh + 2);
  cx.restore();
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
  cx.font = `${w} ${px}px ${j ? SK.jfont : SK.font}`;
  if ('fontStretch' in cx) cx.fontStretch = j ? SK.stretch : 'normal';
};
function draw() {
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.drawImage(bg, 0, 0, W, H);
  const sv = vtime(),
    cb = t2b(sv),
    cst = S.scroll == 'const',
    vsec = 2.4 / S.hs;
  const vb = (G.ch.H.bpm / 60) * vsec,
    ppb = HY / vb,
    pps = HY / vsec;
  const yOf = (b, t) => (cst ? HY - (t - sv) * pps : HY - (b - cb) * ppb);
  if (S.beam)
    for (const l of G.lanes) {
      const f = G.fl[l],
        h = G.held[l];
      if (f > 0.02 || h) {
        const a = Math.max(f * 0.42, h ? 0.2 : 0),
          g = cx.createLinearGradient(0, HY, 0, HY * 0.35);
        g.addColorStop(0, `rgba(${SK.beam},${a})`);
        g.addColorStop(1, `rgba(${SK.beam},0)`);
        cx.fillStyle = g;
        cx.fillRect(G.lx[l], HY * 0.35, G.lw[l], HY * 0.65);
      }
    }
  for (const l of G.lanes) G.fl[l] *= 0.86;
  if (SK.deco) {
    // 楽譜スキン: 拍の線 (薄く) と小節線 (濃く、紙の縁まで) をノーツと一緒に流す
    const barLine = y => {
      cx.fillStyle = 'rgba(31,27,22,.5)';
      cx.fillRect(AX - 6, y - 1, AW + 12, 2);
    };
    const sg = G.ch.segs,
      ms = G.ch.ms,
      b2t = b => {
        let s = sg[0];
        for (const g of sg) {
          if (g.b > b) break;
          s = g;
        }
        return s.bpm ? s.t + ((b - s.b) * 60) / s.bpm : s.t;
      };
    const bars = new Set();
    if (ms) for (const m of ms) if (m >= cb - 1 && m <= cb + vb + 1) bars.add(Math.round(m * 1000));
    for (let bb = Math.ceil(cb); bb <= cb + vb + 1; bb++) {
      const y = yOf(bb, cst ? b2t(bb) : 0);
      if (y < 0 || y > HY) continue;
      const bar = ms ? bars.has(bb * 1000) : bb % 4 == 0;
      if (bar) barLine(y);
      else {
        cx.fillStyle = 'rgba(31,27,22,.07)';
        cx.fillRect(AX, y, AW, 1);
      }
    }
    if (ms)
      for (const k of bars) {
        const m = k / 1000;
        if (Number.isInteger(m)) continue;
        const y = yOf(m, cst ? b2t(m) : 0);
        if (y > 0 && y < HY) barLine(y);
      }
  }
  const ns = G.notes,
    nh = S.nh,
    nr = SK.nr;
  while (G.dh < ns.length && ns[G.dh].done && (ns[G.dh].et ?? ns[G.dh].t) < sv - 1) G.dh++;
  for (let i = G.dh; i < ns.length; i++) {
    const n = ns[i];
    if (cst ? n.t > sv + vsec + 0.5 : n.b > cb + vb + 0.5) break;
    if (n.done) continue;
    const t = ltype(n.l),
      x = G.lx[n.l] + 2,
      w = G.lw[n.l] - 4;
    let y = n.hold ? HY : yOf(n.b, n.t);
    if (SK.deco) {
      // 楽譜スキン: 鍵の頭の形のノーツに音符の玉。ロングノーツは細い帯の両側にインクの線
      if (n.e != null) {
        const ye = Math.max(-20, yOf(n.e, n.et)),
          bx = x + w * 0.22,
          bw = w * 0.56,
          bh = y - ye;
        // 帯: 白鍵は象牙より一段濃い色に細い横線、黒鍵は黒檀。両側は太いインクの線 (押さえている間は金)
        cx.fillStyle = t == 'w' ? '#e6d8b6' : NC[t].body;
        cx.fillRect(bx, ye, bw, bh);
        if (t == 'w') {
          cx.fillStyle = LNHATCH();
          cx.fillRect(bx, ye, bw, bh);
        }
        cx.fillStyle = n.hold ? '#c9a24f' : t == 'b' ? '#000' : 'rgba(31,27,22,.85)';
        cx.fillRect(bx, ye, 2, bh);
        cx.fillRect(bx + bw - 2, ye, 2, bh);
        noteAt(t, x, ye, w, nh);
      }
      if (y > -nh) noteAt(t, x, y, w, nh);
      continue;
    }
    cx.fillStyle = SK.note[t];
    if (n.e != null) {
      const ye = Math.max(-20, yOf(n.e, n.et));
      cx.globalAlpha = n.hold ? 0.75 : 0.42;
      cx.fillRect(x + w * 0.12, ye, w * 0.76, y - ye);
      cx.globalAlpha = 1;
      rr(x, ye - nh, w, nh, Math.min(nr, nh / 3));
      cx.fill();
    }
    if (y > -nh) {
      rr(x, y - nh, w, nh, Math.min(nr, nh / 3));
      cx.fill();
      if (nh > 8) {
        cx.fillStyle = 'rgba(0,0,0,.2)';
        cx.fillRect(x + 3, y - 3, w - 6, 2);
      }
    }
  }
  // SUDDEN+
  if (S.sud > 0) {
    const sh = (HY * S.sud) / 100;
    cx.fillStyle = SK.sud;
    cx.fillRect(AX, 0, AW, sh);
    cx.fillStyle = SK.sudl;
    cx.fillRect(AX, sh - 2, AW, 2);
    cx.fillStyle = SK.tx2;
    font(700, 13);
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(`HS ${S.hs.toFixed(2)}　${vis().toFixed(2)} 秒`, AX + AW / 2, Math.max(70, sh - 16));
  }
  cx.fillStyle = SK.jg;
  cx.fillRect(AX, HY - 8, AW, 8);
  cx.fillStyle = SK.jl;
  cx.fillRect(AX, HY - 3, AW, 3);
  if (SK.deco) {
    cx.fillStyle = 'rgba(200,166,92,.95)';
    cx.fillRect(AX, HY - 6, AW, 2);
  }
  // 鍵盤
  const lab = KLAB[G.ch.keys],
    ky = H - KH,
    kr = SK.kr;
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  for (const l of G.lanes) {
    const t = ltype(l),
      x = G.lx[l],
      w = G.lw[l],
      dn = G.held[l] || G.fl[l] > 0.6,
      o = dn ? 4 : 0;
    if (t == 's') {
      const [sb, so, son, sl] = SK.sc;
      cx.fillStyle = sb;
      cx.fillRect(x, ky, w, KH);
      const r = Math.min(w * 0.42, KH * 0.38),
        ccx = x + w / 2,
        ccy = ky + KH * 0.48,
        ang = sv * 3;
      cx.fillStyle = dn ? son : so;
      cx.beginPath();
      cx.arc(ccx, ccy, r, 0, 7);
      cx.fill();
      cx.strokeStyle = sl;
      cx.lineWidth = 2;
      cx.beginPath();
      cx.arc(ccx, ccy, r * 0.92, 0, 7);
      cx.stroke();
      cx.beginPath();
      cx.moveTo(ccx, ccy);
      cx.lineTo(ccx + Math.cos(ang) * r * 0.8, ccy + Math.sin(ang) * r * 0.8);
      cx.stroke();
    } else {
      const g = cx.createLinearGradient(0, ky, 0, H),
        c = t == 'w' ? (dn ? SK.kwd : SK.kw) : dn ? SK.kbd : SK.kb;
      g.addColorStop(0, c[0]);
      g.addColorStop(1, c[1]);
      cx.fillStyle = g;
      if (kr) {
        rr(x + 1, ky + o, w - 2, KH + 10, kr);
        cx.fill();
      } else cx.fillRect(x + 1, ky + o, w - 2, KH);
      cx.fillStyle = t == 'w' ? SK.kl[0] : SK.kl[1];
      cx.fillRect(x + 4, ky + o + 2, w - 8, kr ? 3 : 1);
      if (SK.deco) {
        if (t == 'w') {
          cx.fillStyle = 'rgba(120,96,60,.3)';
          cx.fillRect(x + 1, H - 9, w - 2, 9);
        } else {
          cx.fillStyle = 'rgba(255,255,255,.12)';
          cx.fillRect(x + 3, H - 12, w - 6, 2);
        }
        cx.fillStyle = 'rgba(0,0,0,.18)';
        cx.fillRect(x + w - 2, ky + o, 1, KH);
      }
    }
    if (S.klab) {
      cx.fillStyle = t == 'w' ? SK.klab[0] : SK.klab[1];
      font(700, 13);
      cx.fillText(lab[l], x + w / 2, H - Math.min(KH * 0.22, 22));
    }
  }
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const p = G.parts[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.16;
    p.a -= 0.024;
    if (p.a <= 0) {
      G.parts.splice(i, 1);
      continue;
    }
    cx.globalAlpha = p.a;
    cx.fillStyle = p.c;
    cx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  cx.globalAlpha = 1;
  const mx = AX + AW / 2,
    jy = (HY * S.jy) / 100;
  if (G.jd) {
    const age = (performance.now() - G.jd.t) / 1000;
    if (age < 0.7) {
      cx.globalAlpha = Math.min(1, (0.7 - age) * 4);
      const j = G.jd.j;
      cx.fillStyle = j == 0 ? SK.pg[((performance.now() / 60) | 0) % 2] : SK.jc[j];
      font(800, Math.max(16, Math.min(30, AW * 0.085)) * (SK.stretch == 'condensed' ? 1.25 : 1), 1);
      const jt = (V.judgeDraw || V.judge)[j] + (j <= 2 && G.jd.c > 1 ? '  ' + G.jd.c : '');
      if (j == 0 && SK.deco) {
        // 楽譜スキン: ♢JUST も見た目はふつうの JUST と同じインクの文字。違いは控えめに 2 つだけ:
        //  当たった直後に金の光が文字を 1 度だけ横切り、文字の上に小さな金のひし形 (♢) が浮かんで消える
        cx.fillStyle = SK.jc[1];
        cx.fillText(jt, mx, jy);
        const fs = Math.max(16, Math.min(30, AW * 0.085)),
          tw = cx.measureText(jt).width,
          p = Math.min(1, age / 0.38),
          bx = mx - tw * 0.7 + p * tw * 1.4,
          bw = Math.max(12, fs * 0.7);
        if (p < 1) {
          const g = cx.createLinearGradient(bx - bw, 0, bx + bw, 0);
          g.addColorStop(0, 'rgba(214,172,78,0)');
          g.addColorStop(0.5, 'rgba(214,172,78,1)');
          g.addColorStop(1, 'rgba(214,172,78,0)');
          cx.fillStyle = g;
          cx.fillText(jt, mx, jy);
        }
        const ds = fs * 0.16 * (0.7 + 0.3 * Math.min(1, age / 0.15)),
          dy = jy - fs * 0.95;
        cx.save();
        cx.translate(mx, dy);
        cx.rotate(Math.PI / 4);
        cx.strokeStyle = 'rgba(184,145,58,.95)';
        cx.lineWidth = 1.3;
        cx.strokeRect(-ds, -ds, ds * 2, ds * 2);
        cx.restore();
      } else {
        // 縁取りのあるスキンでは、いちばん良い判定を白い文字にインクの縁取りで描く
        if (j == 0 && SK.pgStroke) {
          cx.lineJoin = 'round';
          cx.lineWidth = 3;
          cx.strokeStyle = SK.pgStroke;
          cx.strokeText(jt, mx, jy);
        }
        cx.fillText(jt, mx, jy);
      }
      if (G.jd.f && S.fs) {
        font(700, 14);
        cx.fillStyle = G.jd.f == 'FAST' ? SK.fast : SK.slow;
        cx.fillText(G.jd.f == 'FAST' ? V.fast : V.slow, mx, jy + 28);
      }
      cx.globalAlpha = 1;
    }
  }
  if (G.toast && performance.now() - G.toast.t < 1200) {
    cx.fillStyle = SK.toast;
    rr(mx - 110, HY * 0.3 - 22, 220, 44, SK.nr ? 22 : 0);
    cx.fill();
    cx.fillStyle = SK.tx;
    font(700, 15);
    cx.fillText(G.toast.s, mx, HY * 0.3);
  }
  if (G.mode != 'menu' && G.mode != 'result' && sv < (G.notes[0]?.t ?? 0) - 0.4) {
    cx.fillStyle = SK.tx;
    font(800, Math.max(18, Math.min(30, AW * 0.075)), 1);
    cx.fillText(G.ch.H.title, mx, HY * 0.4);
    cx.fillStyle = SK.tx2;
    font(700, 15);
    cx.fillText(subOf(G.ch) + '  ' + (G.mode == 'auto' ? V.t.autoJ : lvl(G.ch)), mx, HY * 0.4 + 34);
  }
}
let lastEx = -1,
  lastG = -1,
  lastP = -1; // HUD に最後に書いた値 (変わったときだけ書き換える)
function resetHud() {
  lastEx = lastG = lastP = -1;
}
function frame() {
  requestAnimationFrame(frame);
  if (!G.ch) return;
  if (!W) layout();
  if (!W) return;
  if (!G.paused && G.mode != 'result') tick();
  if (G.mode == 'play' || G.mode == 'auto') {
    if (G.ex != lastEx) {
      lastEx = G.ex;
      $('ex').textContent = G.ex;
    }
    const pr = Math.max(0, Math.min(1, vtime() / G.endT));
    if (Math.abs(pr - lastP) > 0.0015) {
      lastP = pr;
      $('hprog').style.transform = `scaleX(${pr})`;
    }
    const g = Math.floor(G.gauge);
    if (g != lastG) {
      lastG = g;
      $('gp').textContent = S.gauge == 'normal' ? `${g}%` : `${V.gauge[S.gauge]} ${g}%`;
      $('gv').style.width = g + '%';
      $('gv').className = G.gt.hard || g >= G.gt.clear ? 'ok' : '';
    }
  }
  // 縦画面の選曲中はキャンバスが画面の後ろに隠れるので描かない
  if (!(G.mode == 'menu' && !$('menu').hidden && cv.parentNode === $('app'))) draw();
}
