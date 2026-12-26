// 音: キー音の読み込みと再生、選曲画面の BGM と操作の効果音。
import {$, keyURL, fetchBuffer, fetchJSON, settings} from './core.js';
import {game} from './game.js';
export {ac, ensureAC, getBuf, snd, hush, pauseAudio, resumeAudio, buses, bgmUpdate, sfx, unlockAudio, initAudio};

let ac = null,
  mst = null,
  song = null; // 譜面のキー音 (叩いた音・背景音・おてほん) をまとめる音量。止めるときはここを絞る
function ensureAC() {
  if (ac) return ac;
  const C = window.AudioContext || window.webkitAudioContext;
  try {
    ac = new C({latencyHint: 'interactive'});
  } catch (e) {
    ac = new C();
  }
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -8;
  comp.ratio.value = 4;
  comp.connect(ac.destination);
  mst = ac.createGain();
  mst.gain.value = 0.9;
  mst.connect(comp);
  song = newSongBus();
  return ac;
}
const decode = ab =>
  new Promise((res, rej) => {
    const p = ac.decodeAudioData(ab, res, rej);
    if (p && p.then) p.then(res, rej);
  });
const abuf = new Map();
// キー音を読んで、鳴らせる形にする (一度読んだものは覚えておく)。読めなかったときは覚えず、次に要るときにもう一度読む
function getBuf(key, fetcher) {
  if (!abuf.has(key))
    abuf.set(
      key,
      fetcher()
        .then(ab => (ab ? decode(ab) : null))
        .catch(() => null)
        .then(buf => {
          if (!buf) abuf.delete(key);
          return buf;
        }),
    );
  return abuf.get(key);
}
const liveSrc = {};
const newSongBus = () => {
  const g = ac.createGain();
  g.connect(mst);
  return g;
};
/* 音をいきなり止めると、波形の途中で切れて「ぶつっ」と鳴り、止めた瞬間の音の切れ端が機械的なノイズとして
   残ることがある。止めるときは、まず FADE 秒で音量を 0 まで絞ってから止める */
const FADE = 0.03;
function fadeOut(g) {
  const t = ac.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.linearRampToValueAtTime(0, t + FADE);
}
function snd(v, when) {
  const b = game.buf[v];
  if (!b || !ac) return;
  const p = liveSrc[v];
  if (p) {
    try {
      p.g.gain.setTargetAtTime(0, Math.max(when, p.at), 0.012);
      p.s.stop(Math.max(when, p.at) + 0.08);
    } catch (e) {}
  }
  const s = ac.createBufferSource(),
    g = ac.createGain();
  s.buffer = b;
  s.connect(g);
  g.connect(song);
  s.start(when);
  liveSrc[v] = {s, g, at: when};
}
let suspendTimer = 0; // 一時停止で、絞り終わってから音の時計を止める予約
// 譜面の音を全部止める (曲の終わり・やめたとき・始め直すとき)。絞ってから止め、これから鳴らす音は新しいまとめ役へ
function hush() {
  if (!ac) return;
  clearTimeout(suspendTimer); // 一時停止の直後に始め直したときは、時計を止めない
  const old = song,
    srcs = Object.values(liveSrc);
  song = newSongBus();
  for (const k in liveSrc) delete liveSrc[k];
  fadeOut(old);
  for (const p of srcs)
    try {
      p.s.stop(Math.max(ac.currentTime, p.at) + FADE + 0.01);
    } catch (e) {}
  setTimeout(() => old.disconnect(), (FADE + 0.2) * 1000);
}
// 一時停止: 譜面の音を絞ってから音の時計を止める (いきなり止めると、止めた瞬間の音が残ってノイズになる)
function pauseAudio() {
  if (!ac) return;
  fadeOut(song);
  // 音の時計は少しずつまとめて進むので、タイマーで時間を決め打ちせず、時計が絞り終わりを過ぎたのを見てから止める
  const end = ac.currentTime + FADE + 0.02;
  clearTimeout(suspendTimer);
  const wait = () => {
    if (ac.currentTime >= end) ac.suspend();
    else suspendTimer = setTimeout(wait, 10);
  };
  suspendTimer = setTimeout(wait, FADE * 1000);
}
// 再開: 音の時計を動かしてから、譜面の音を 0 から戻す
function resumeAudio() {
  if (!ac) return;
  clearTimeout(suspendTimer);
  const g = song;
  ac.resume().then(() => {
    if (g != song) return; // そのあいだに始め直した
    const t = ac.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(1, t + FADE);
  });
}

/* ================= 選曲画面の BGM と操作の効果音 =================
   BGM: サティ「ジムノペディ 第1番」を、収録曲と同じピアノのキー音で鳴らす (音符は data/bgm.json、作り方は tools/make_bgm.py)。
   選曲画面にいるあいだだけ流し、演奏を始めるとフェードアウトする。ブラウザの決まりで、最初に画面に触れてから鳴る。
   効果音: 「チッ」という軽いクリック、パネルはページをめくる音、演奏開始はピアノの和音。 */
let bgmBus = null,
  sfxBus = null,
  BG = null,
  bgmOn = false,
  bgmT0 = 0,
  bgmI = 0,
  bgmTimer = null;
const bgmSrc = new Set();
function buses() {
  if (!ac || bgmBus) return;
  bgmBus = ac.createGain();
  bgmBus.gain.value = 0;
  bgmBus.connect(mst);
  sfxBus = ac.createGain();
  sfxBus.gain.value = 0.55;
  sfxBus.connect(mst);
}
async function bgmLoad() {
  if (BG) return BG;
  const d = await fetchJSON('data/bgm.json');
  d.bufs = await Promise.all(d.samples.map(n => getBuf('b:' + n, () => fetchBuffer(keyURL(n)))));
  return (BG = d);
}
const wantBgm = () => settings.bgm && game.mode == 'menu' && !document.hidden && $('load').hidden;
let bgmBusy = false;
async function bgmUpdate() {
  if (!ac || bgmBusy) return;
  buses();
  const now = ac.currentTime,
    gn = bgmBus.gain;
  if (wantBgm() && !bgmOn) {
    bgmBusy = true;
    const d = await bgmLoad().catch(() => null);
    bgmBusy = false;
    if (!d || !wantBgm() || bgmOn) return;
    bgmOn = true;
    const t = ac.currentTime;
    gn.cancelScheduledValues(t);
    gn.setValueAtTime(0, t);
    gn.linearRampToValueAtTime(0.5, t + 2);
    bgmT0 = t + 0.2;
    bgmI = 0;
    clearInterval(bgmTimer);
    bgmTimer = setInterval(bgmTick, 150);
    bgmTick();
  } else if (!wantBgm() && bgmOn) {
    bgmOn = false;
    clearInterval(bgmTimer);
    gn.cancelScheduledValues(now);
    gn.setValueAtTime(gn.value, now);
    gn.linearRampToValueAtTime(0, now + 0.7);
    const old = [...bgmSrc];
    bgmSrc.clear();
    setTimeout(() => {
      for (const x of old)
        try {
          x.stop();
        } catch (e) {}
    }, 800);
  }
}
function bgmTick() {
  const d = BG,
    spb = 60 / d.bpm,
    ahead = ac.currentTime + 0.6;
  for (;;) {
    if (bgmI >= d.notes.length) {
      bgmT0 += d.length * spb;
      bgmI = 0;
    }
    const [beat, dur, vel, si, semi] = d.notes[bgmI],
      t = bgmT0 + beat * spb;
    if (t > ahead) break;
    bgmI++;
    const b = d.bufs[si];
    if (!b || t < ac.currentTime - 0.05) continue;
    const src = ac.createBufferSource(),
      g = ac.createGain(),
      len = dur * spb + 0.5;
    src.buffer = b;
    src.playbackRate.value = Math.pow(2, semi / 12);
    g.gain.setValueAtTime(vel, t);
    g.gain.setTargetAtTime(0, t + len, 0.3);
    src.connect(g);
    g.connect(bgmBus);
    src.start(t);
    src.stop(t + len + 1.5);
    bgmSrc.add(src);
    src.onended = () => bgmSrc.delete(src);
  }
}
// 効果音: 電子音ではなく、紙と木のような軽い音。ノイズを帯域で削って作る
//  click … 「チッ」という短いクリック (選曲・難易度・ボタン)
//  page … ページをめくる「サッ」(パネルを開く・閉じる)
//  弾く … ピアノの和音 (BGM 用に読み込んだキー音を使う。まだなければクリック)
let NOISE = null;
function noise() {
  if (NOISE) return NOISE;
  const n = (ac.sampleRate * 0.5) | 0,
    b = ac.createBuffer(1, n, ac.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return (NOISE = b);
}
function click(t, vol = 0.5, freq = 3400, len = 0.016) {
  const s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = noise();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 1.6;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f);
  f.connect(g);
  g.connect(sfxBus);
  s.start(t, Math.random() * 0.4);
  s.stop(t + len + 0.01);
}
function page(t, up) {
  const s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain(),
    len = 0.2;
  s.buffer = noise();
  f.type = 'bandpass';
  f.Q.value = 0.8;
  f.frequency.setValueAtTime(up ? 900 : 2600, t);
  f.frequency.exponentialRampToValueAtTime(up ? 2800 : 1000, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.22, t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f);
  f.connect(g);
  g.connect(sfxBus);
  s.start(t, Math.random() * 0.25);
  s.stop(t + len + 0.02);
}
function pianoChord(t) {
  if (!BG || !BG.bufs.some(Boolean)) return click(t, 0.4, 2600);
  const smp = BG.samples.map((n, i) => ({m: +n.match(/(\d+)\.\w+$/)[1], b: BG.bufs[i]})).filter(x => x.b);
  [62, 66, 69, 74].forEach((m, i) => {
    const x = smp.reduce((a, c) => (Math.abs(c.m - m) < Math.abs(a.m - m) ? c : a)),
      src = ac.createBufferSource(),
      g = ac.createGain();
    src.buffer = x.b;
    src.playbackRate.value = Math.pow(2, (m - x.m) / 12);
    g.gain.value = 0.32;
    src.connect(g);
    g.connect(sfxBus);
    src.start(t + i * 0.03);
    src.stop(t + 2.5);
  });
}
const SFX = {
  move: () => click(ac.currentTime, 0.5, 3600),
  diff: () => {
    const t = ac.currentTime;
    click(t, 0.42, 3100);
    click(t + 0.075, 0.38, 3800);
  },
  tap: () => click(ac.currentTime, 0.38, 2700),
  open: () => page(ac.currentTime, true),
  close: () => page(ac.currentTime, false),
  play: () => pianoChord(ac.currentTime),
  back: () => click(ac.currentTime, 0.36, 2300, 0.022),
  stamp: k => {
    const t = ac.currentTime;
    if (k == 'ok' || k == 'fc') pianoChord(t);
    else click(t, 0.45, 480, 0.07);
  },
};
function sfx(name, arg) {
  if (!settings.sfx || !ac) return;
  buses();
  try {
    SFX[name](arg);
  } catch (e) {}
}

function unlockAudio() {
  ensureAC();
  if (ac.state != 'running' && !(game && game.paused)) ac.resume();
  buses();
  bgmUpdate();
}

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initAudio() {
  // 最初の操作で音を使えるようにする (ブラウザは触れる前の自動再生を許さない)
  // iPhone の Safari は消音スイッチが入っていると Web Audio を鳴らさない。音楽の再生として扱ってもらい、消音でも鳴らす (Safari 16.4 以降)
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch (e) {}
  addEventListener('pointerdown', unlockAudio, {capture: true});
  addEventListener('keydown', unlockAudio, {capture: true});
}
