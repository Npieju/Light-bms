// 画面遷移。
import {$, settings, saveS} from './core.js';
import {vocab} from './words.js';
import {ac, ensureAC, hush, pauseAudio, resumeAudio, bgmUpdate, sfx} from './audio.js';
import {cur} from './library.js';
import {full, showRate, renderMenu, placeCanvas, omFollow, omResolve} from './menu.js';
import {openSet} from './settings.js';
import {game, setup, vtime, fitTiming} from './game.js';
import {practice, practicing, openPractice, closePractice, setPractice, practiceBars} from './practice.js';
import {laneKeys, keyName} from './keymap.js';
import {layout, resetHud} from './render.js';
export {attract, start, endTrial, renderPause, pause, resume, initScreens};

let edited = false, // 一時停止の画面で練習の中身を変えた (つづけるのではなく、区間のはじめから)
  lastMode = 'play',
  lastTrial = null; // 試し弾きの譜面 (はじめからやり直すときも試し弾きのまま)
function attract() {
  const c = cur();
  if (!c || game.mode != 'menu') return;
  if (c.lazy) {
    full(c)
      .then(() => {
        if (cur() === c && game.mode == 'menu') setup(c, 'menu');
      })
      .catch(() => {
        if (cur() === c && game.mode == 'menu') renderMenu(); // 読めなかった知らせを出す
      });
    return;
  }
  setup(c, 'menu');
}
let starting = false; // 読み込みの途中 (もう一度押されても始めない)
/* プレイを始める。mode: 'play' / 'auto' (おてほん)。
   trial: 試し弾きの譜面 (キーコンフィグから。選んでいる曲は変えず、結果・記録・プレイ回数・おまかせ選曲のレベルに残さない) */
async function start(mode, trial = null) {
  if (!trial && !starting && !$('menu').hidden) omResolve(); // 選曲画面でおまかせ選曲を選んでいたら、ここで譜面を決める
  const c = trial || cur();
  if (!c || starting) return;
  closePractice();
  starting = true;
  try {
    if (c.lazy) await full(c);
  } catch (e) {
    starting = false;
    renderMenu(); // 譜面を読めなかった: 選んだ行の下に知らせを出す
    return;
  }
  if (mode == 'play' && !trial) omFollow(c);
  lastTrial = trial;
  try {
    await loadAndPlay(c, mode, !!trial);
  } finally {
    starting = false;
  }
}
// キー音を読んで (読み込みの画面を出す)、プレイを始める
async function loadAndPlay(c, mode, trial) {
  ensureAC();
  ac.resume();
  lastMode = mode;
  hush();
  if (game.mode == 'menu') sfx('play');
  $('menu').hidden = $('res').hidden = $('pause').hidden = $('set').hidden = true;
  $('load').hidden = false;
  placeCanvas();
  bgmUpdate();
  const ids = [...new Set([...c.notes, ...c.bgm].map(n => n.v))].filter(v => c.H.wav[v]);
  let done = 0,
    miss = 0;
  const buf = {};
  const show = () => {
    $('lb').style.width = (ids.length ? (done / ids.length) * 100 : 100) + '%';
    $('lt').textContent = `${done} / ${ids.length}`;
  };
  show();
  let i = 0;
  await Promise.all(
    Array.from({length: 6}, async () => {
      while (i < ids.length) {
        const v = ids[i++];
        const b = await c.get(c.H.wav[v]);
        if (b) buf[v] = b;
        else miss++;
        done++;
        show();
      }
    }),
  );
  game.buf = buf;
  $('load').hidden = true;
  resetHud();
  setup(c, mode, trial);
  if (miss) $('ht').textContent += `（音声 ${miss} 個なし）`;
}
// 練習を、区間のはじめから始める (同じ譜面を遊んでいる途中なので、キー音は読み終わっている)
function runPractice() {
  lastMode = 'play';
  edited = false;
  hush();
  $('pause').hidden = true;
  ac.resume();
  setup(game.src, 'play');
}
// 一時停止の「練習」: 練習の中身を選ぶ表示にする。練習しているときは「通して弾く」: 練習をやめて、曲のはじめから
function togglePractice() {
  if (game.trial) return;
  if (!practicing(game.src)) {
    openPractice(game.src, vtime());
    edited = true;
  } else {
    closePractice();
    edited = false;
    if (game.practice) return $('retry').click();
  }
  sfx('tap');
  renderPause();
}
// 試し弾きの終わり (曲の終わり・一時停止から戻る): 結果は出さず、設定の「キー」へ戻る
function endTrial() {
  hush();
  $('res').hidden = $('pause').hidden = $('hud').hidden = $('load').hidden = true;
  if (ac && ac.state != 'running') ac.resume();
  game.mode = 'menu';
  game.trial = false;
  openSet('keys');
  attract();
  bgmUpdate();
}
function toMenu() {
  if (game.trial) {
    endTrial();
    return;
  }
  hush();
  closePractice();
  $('res').hidden = $('pause').hidden = $('hud').hidden = $('load').hidden = true;
  $('menu').hidden = false;
  if (ac && ac.state != 'running') ac.resume();
  game.mode = 'menu';
  sfx('back');
  const m = $('menu');
  m.classList.remove('back');
  void m.offsetWidth;
  m.classList.add('back');
  renderMenu();
  attract();
  bgmUpdate();
}
function renderPauseKeys() {
  const m = game.ch ? laneKeys(game.ch.keys) : {};
  const lanes = game.lanes
    .map(l => (m[l] && m[l].length ? `<kbd>${[...new Set(m[l].map(keyName))].join('/')}</kbd>` : ''))
    .join('');
  $('pkeys').innerHTML =
    `弾く ${lanes}<br><kbd>↑</kbd><kbd>↓</kbd> ${vocab.t.hs}　<kbd>←</kbd><kbd>→</kbd> ${vocab.t.sud}　<kbd>ESC</kbd> 一時停止`;
}
function renderPause() {
  showRate('prate', game.ch);
  const pr = practicing(game.src);
  $('prac').hidden = !!game.trial;
  $('pracn').textContent = pr ? '通して弾く' : '練習';
  showResume();
  $('pq').innerHTML =
    [
      ['hs', 'ハイスピード', 0.25, 0.5, 10, v => v.toFixed(2)],
      ['sud', 'SUDDEN+', 5, 0, 80, v => v + '%'],
      ['lift', 'LIFT', 5, 0, 50, v => v + '%'],
    ]
      .slice(0, pr ? 1 : 3)
      .map(
        ([id, n, st, lo, hi, f]) =>
          `<div class="o t"><span>${n}　<b>${f(settings[id])}</b></span><div class="btns"><button class="btn sm" data-p="${id}" data-d="${-st}" data-lo="${lo}" data-hi="${hi}" aria-label="${n}を下げる">−</button><button class="btn sm" data-p="${id}" data-d="${st}" data-lo="${lo}" data-hi="${hi}" aria-label="${n}を上げる">＋</button></div></div>`,
      )
      .join('') + (pr ? practiceHTML() : '');
}
// 続きからなら「つづける」と「はじめから」、練習の中身を変えたあとは区間のはじめからしか始められないので「はじめる」だけ
function showResume() {
  const anew = edited && practicing(game.src);
  $('resumen').textContent = anew ? 'はじめる' : 'つづける';
  $('retry').hidden = anew;
}
// 練習の中身: テンポ、区間 (はじめとおわりの小節)、弾く手 (14KEY だけ)
const barsText = () => `${practice.from + 1} – ${practice.to} 小節`;
function practiceHTML() {
  const n = practiceBars(game.src),
    range = (id, lo, hi, name) =>
      `<input type="range" data-pr="${id}" min="${lo}" max="${hi}" step="1" value="${practice[id]}" aria-label="${name}の小節">`;
  return (
    `<div class="o t"><span>テンポ　<b>${practice.tempo}%</b></span><div class="btns"><button class="btn sm" data-pt="-10" aria-label="テンポを下げる">−</button><button class="btn sm" data-pt="10" aria-label="テンポを上げる">＋</button></div></div>` +
    `<div class="o"><div><span>区間</span><b id="pbars">${barsText()}</b></div>${range('from', 0, n - 1, 'はじめ')}${range('to', 1, n, 'おわり')}</div>` +
    (game.src.keys != 14
      ? ''
      : `<div class="o"><div><span>弾く手</span></div><div class="seg">${[
          ['both', '両手'],
          ['left', '左手'],
          ['right', '右手'],
        ]
          .map(([k, s]) => `<button data-ph="${k}" aria-pressed="${practice.hand == k}">${s}</button>`)
          .join('')}</div></div>`)
  );
}
// 練習の中身を変えた: 次に「はじめる」を押すと、区間のはじめから
function changePractice(o) {
  setPractice(o);
  edited = true;
}

function pause() {
  if (game.paused || !(game.mode == 'play' || game.mode == 'auto')) return;
  game.paused = true;
  pauseAudio();
  renderPause();
  renderPauseKeys();
  $('pause').hidden = false;
  $('resume').focus();
}
function resume() {
  if (edited && practicing(game.src)) return runPractice();
  game.paused = false;
  $('pause').hidden = true;
  resumeAudio();
}

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initScreens() {
  $('pq').addEventListener('click', e => {
    const pb = e.target.closest('[data-pt], [data-ph]');
    if (pb) {
      if (pb.dataset.ph) changePractice({hand: pb.dataset.ph});
      else changePractice({tempo: Math.min(150, Math.max(30, practice.tempo + +pb.dataset.pt))});
      sfx('tap');
      renderPause();
      return;
    }
    const b = e.target.closest('[data-p]');
    if (!b) return;
    const id = b.dataset.p;
    settings[id] = Math.min(
      +b.dataset.hi,
      Math.max(+b.dataset.lo, Math.round((settings[id] + +b.dataset.d) * 100) / 100),
    );
    saveS();
    layout();
    renderPause();
  });
  // 区間のつまみ: 動かしているあいだは作り直さず、数字ともう一方のつまみだけを合わせる
  $('pq').addEventListener('input', e => {
    const id = e.target.dataset.pr;
    if (!id) return;
    changePractice({[id]: +e.target.value});
    for (const r of $('pq').querySelectorAll('[data-pr]')) r.value = practice[r.dataset.pr];
    $('pbars').textContent = barsText();
    showResume();
  });
  $('prac').onclick = togglePractice;
  $('rta').onclick = fitTiming;
  $('play').onclick = () => start('play');
  $('autob').onclick = () => start('auto');
  $('pz').onclick = pause;
  $('resume').onclick = resume;
  $('retry').onclick = () => {
    if (practicing(game.src)) return runPractice();
    ac.resume();
    start(lastMode, lastTrial);
  };
  $('quit').onclick = toMenu;
  $('back').onclick = toMenu;
  $('again').onclick = () => start(lastMode);
}
