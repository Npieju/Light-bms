// 画面遷移。
import {$, settings, saveS} from './core.js';
import {vocab} from './words.js';
import {ac, ensureAC, hush, bgmUpdate, sfx} from './audio.js';
import {cur} from './library.js';
import {full, showRate, renderMenu, placeCanvas, omFollow, omResolve} from './menu.js';
import {openSet} from './settings.js';
import {game, setup, fitTiming} from './game.js';
import {laneKeys, keyName} from './keymap.js';
import {layout, resetHud} from './render.js';
export {attract, start, endTrial, renderPause, pause, resume, initScreens};

let lastMode = 'play',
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
  $('pq').innerHTML = [
    ['hs', 'ハイスピード', 0.25, 0.5, 10, v => v.toFixed(2)],
    ['sud', 'SUDDEN+', 5, 0, 80, v => v + '%'],
    ['lift', 'LIFT', 5, 0, 50, v => v + '%'],
  ]
    .map(
      ([id, n, st, lo, hi, f]) =>
        `<div class="o t"><span>${n}　<b>${f(settings[id])}</b></span><div class="btns"><button class="btn sm" data-p="${id}" data-d="${-st}" data-lo="${lo}" data-hi="${hi}" aria-label="${n}を下げる">−</button><button class="btn sm" data-p="${id}" data-d="${st}" data-lo="${lo}" data-hi="${hi}" aria-label="${n}を上げる">＋</button></div></div>`,
    )
    .join('');
}

function pause() {
  if (game.paused || !(game.mode == 'play' || game.mode == 'auto')) return;
  game.paused = true;
  ac.suspend();
  renderPause();
  renderPauseKeys();
  $('pause').hidden = false;
  $('resume').focus();
}
function resume() {
  game.paused = false;
  $('pause').hidden = true;
  ac.resume();
}

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initScreens() {
  $('pq').addEventListener('click', e => {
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
  $('rta').onclick = fitTiming;
  $('play').onclick = () => start('play');
  $('autob').onclick = () => start('auto');
  $('pz').onclick = pause;
  $('resume').onclick = resume;
  $('retry').onclick = () => {
    ac.resume();
    start(lastMode, lastTrial);
  };
  $('quit').onclick = toMenu;
  $('back').onclick = toMenu;
  $('again').onclick = () => start(lastMode);
}
