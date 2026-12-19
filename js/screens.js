// 画面遷移。
import {$, S, saveS} from './core.js';
import {V} from './words.js';
import {ac, ensureAC, hush, bgmUpdate, sfx} from './audio.js';
import {cur} from './library.js';
import {full, showRate, renderMenu, placeCanvas} from './menu.js';
import {CODES, G, setup} from './game.js';
import {layout, resetHud} from './render.js';
export {attract, start, renderPause, pause, resume, initScreens};

let lastMode = 'play';
function attract() {
  const c = cur();
  if (!c || G.mode != 'menu') return;
  if (c.lazy) {
    full(c)
      .then(() => {
        if (cur() === c && G.mode == 'menu') setup(c, 'menu');
      })
      .catch(() => {});
    return;
  }
  setup(c, 'menu');
}
async function start(mode) {
  const c = cur();
  if (!c) return;
  if (c.lazy) {
    try {
      await full(c);
    } catch (e) {
      return;
    }
  }
  ensureAC();
  ac.resume();
  lastMode = mode;
  hush();
  if (G.mode == 'menu') sfx('play');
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
  G.buf = buf;
  $('load').hidden = true;
  resetHud();
  setup(c, mode);
  if (miss) $('ht').textContent += `（音声 ${miss} 個なし）`;
}
function toMenu() {
  hush();
  $('res').hidden = $('pause').hidden = $('hud').hidden = $('load').hidden = true;
  $('menu').hidden = false;
  if (ac && ac.state != 'running') ac.resume();
  G.mode = 'menu';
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
  const names = {Space: 'SPACE', Semicolon: ';', ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT'},
    m = G.ch ? CODES[G.ch.keys] : {},
    by = {};
  for (const [code, l] of Object.entries(m))
    if (G.lanes.includes(l)) (by[l] = by[l] || []).push(names[code] || code.replace(/^(Key|Digit)/, ''));
  const lanes = G.lanes.map(l => (by[l] ? `<kbd>${[...new Set(by[l])].join('/')}</kbd>` : '')).join('');
  $('pkeys').innerHTML =
    `弾く ${lanes}<br><kbd>↑</kbd><kbd>↓</kbd> ${V.t.hs}　<kbd>←</kbd><kbd>→</kbd> ${V.t.sud}　<kbd>ESC</kbd> 一時停止`;
}
function renderPause() {
  showRate('prate', G.ch);
  $('pq').innerHTML = [
    ['hs', 'ハイスピード', 0.25, 0.5, 10, v => v.toFixed(2)],
    ['sud', 'SUDDEN+', 5, 0, 80, v => v + '%'],
    ['lift', 'LIFT', 5, 0, 50, v => v + '%'],
  ]
    .map(
      ([id, n, st, lo, hi, f]) =>
        `<div class="o t"><span>${n}　<b>${f(S[id])}</b></span><div class="btns"><button class="btn sm" data-p="${id}" data-d="${-st}" data-lo="${lo}" data-hi="${hi}" aria-label="${n}を下げる">−</button><button class="btn sm" data-p="${id}" data-d="${st}" data-lo="${lo}" data-hi="${hi}" aria-label="${n}を上げる">＋</button></div></div>`,
    )
    .join('');
}

function pause() {
  if (G.paused || !(G.mode == 'play' || G.mode == 'auto')) return;
  G.paused = true;
  ac.suspend();
  renderPause();
  renderPauseKeys();
  $('pause').hidden = false;
  $('resume').focus();
}
function resume() {
  G.paused = false;
  $('pause').hidden = true;
  ac.resume();
}

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initScreens() {
  $('pq').addEventListener('click', e => {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    const id = b.dataset.p;
    S[id] = Math.min(+b.dataset.hi, Math.max(+b.dataset.lo, Math.round((S[id] + +b.dataset.d) * 100) / 100));
    saveS();
    layout();
    renderPause();
  });
  $('play').onclick = () => start('play');
  $('autob').onclick = () => start('auto');
  $('pz').onclick = pause;
  $('resume').onclick = resume;
  $('retry').onclick = () => {
    ac.resume();
    start(lastMode);
  };
  $('quit').onclick = toMenu;
  $('back').onclick = toMenu;
  $('again').onclick = () => start(lastMode);
}
