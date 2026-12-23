// 入力。
import {$, canvas, settings, saveS} from './core.js';
import {ac, bgmUpdate} from './audio.js';
import {charts} from './library.js';
import {moveSong, moveDiff, openFind, closeFind, markFav} from './menu.js';
import {
  vis,
  OPTS,
  setKey,
  openSet,
  closeSet,
  ADJ,
  ai,
  closeAdj,
  setAdj,
  closeIntro,
  openHelp,
  closeHelp,
  keyCapture,
  keysChanged,
} from './settings.js';
import {game, press, release, fitTiming} from './game.js';
import {keyLaneOf} from './keymap.js';
import {startMidi} from './midi.js';
import {GAP, layout} from './render.js';
import {start, pause, resume} from './screens.js';
export {fitTitles, midiKey, initInput};

const tapTime = e => (ac ? ac.currentTime - Math.max(0, Math.min(0.1, (performance.now() - e.timeStamp) / 1000)) : 0);
const laneAt = x => {
  for (const l of game.lanes) if (x >= game.lx[l] - GAP / 2 && x < game.lx[l] + game.lw[l] + GAP / 2) return l;
  return null;
};
const ptr = new Map(), // 触れている指 (pointerId) → レーン
  keysDown = new Map(); // 押しているキー (code) → レーン
// 指かキーを離す。同じレーンを押している指やキーがほかに残っていれば、レーンは押したまま (ロングノーツが切れないように)
function letGo(from, id, e) {
  const l = from.get(id);
  if (l == null) return;
  from.delete(id);
  if (game.mode == 'play' && ![...ptr.values(), ...keysDown.values()].includes(l)) release(l, tapTime(e));
}
const up = e => letGo(ptr, e.pointerId, e);

const keyLane = e => {
  if (!game.ch) return null;
  const l = keyLaneOf(game.ch.keys, e.code);
  return l != null && game.lanes.includes(l) ? l : null;
};
const nudge = (id, d, lo, hi) => {
  settings[id] = Math.min(hi, Math.max(lo, Math.round((settings[id] + d) * 100) / 100));
  saveS();
  layout();
  game.toast = {
    s: id == 'hs' ? `HS ${settings.hs.toFixed(2)}　${vis().toFixed(2)} 秒` : `SUDDEN+ ${settings.sud}%`,
    t: performance.now(),
  };
};

const ro = new ResizeObserver(() => layout());
// 選んだ曲の曲名は省略しない: 長いときは文字を小さくして 2 行に収め、それでも入らなければ行を増やす
function fitText(el, minPx, maxLines) {
  if (!el || !el.isConnected) return;
  el.style.fontSize = '';
  const max = parseFloat(getComputedStyle(el).fontSize);
  const lines = () => {
    const cs = getComputedStyle(el),
      lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25;
    return Math.round(el.getBoundingClientRect().height / lh);
  };
  // 折り返し方 wrap で maxLines 行に収まる、いちばん大きな文字の大きさ
  const best = wrap => {
    el.style.overflowWrap = wrap;
    let fs = max;
    el.style.fontSize = fs + 'px';
    const bad = () => lines() > maxLines || (wrap == 'normal' && el.scrollWidth > el.clientWidth + 1);
    for (let i = 0; i < 40 && fs > minPx && bad(); i++) {
      fs = Math.max(minPx, fs - 1);
      el.style.fontSize = fs + 'px';
    }
    return {fs, ok: !bad()};
  };
  // 言葉 (空白で区切ったまとまり) の途中で折り返さないほうを優先する。ただしそのために 2 割以上小さくなるなら、途中で折り返して大きく出す
  const keep = best('normal'),
    any = best('anywhere'),
    k = keep.ok && keep.fs >= any.fs * 0.8 ? keep : any;
  el.style.overflowWrap = k === keep ? 'normal' : 'anywhere';
  el.style.fontSize = k.fs + 'px';
}
function fitTitles() {
  fitText($('songs').querySelector('.sr.on .tt b'), 13, 2);
  fitText($('dtt'), 20, 2);
}

/* キーを押したとき。いちばん手前に出ている画面がキーを受け取る:
   起動時の遊び方 → (文字の入力中は何もしない) → 遊び方 → 結果 → 一時停止 → プレイ中の Esc → 調整のパネル → 設定 → 選曲画面 → プレイ */
function onKeyDown(e) {
  const playing = game.mode == 'play' || game.mode == 'auto',
    menu = game.mode == 'menu';
  if (!$('intro').hidden) return introKey(e);
  if (e.target.tagName == 'INPUT' && e.target.type == 'text') return; // 名前の入力中はゲームのキーにしない
  if (!$('help').hidden) return helpKey(e);
  if (!$('res').hidden) return resultKey(e);
  if (game.paused && !$('pause').hidden) return pauseKey(e);
  if ((e.code == 'Escape' || e.code == 'KeyP') && playing) return game.paused ? resume() : pause();
  if (menu && !$('adj').hidden) return adjustKey(e);
  if (menu && !$('set').hidden && keyCapture(e)) return; // キーのタブでキーを待っているとき
  if (menu && !$('set').hidden) return settingsKey(e);
  if (menu && !$('menu').hidden && !e.altKey && !e.ctrlKey && !e.metaKey && charts.length) return menuKey(e);
  if (playing && !game.paused && speedKey(e)) return;
  if (game.mode == 'play' && !game.paused) laneKey(e);
}
// 起動時の遊び方: どのキーでも閉じる
function introKey(e) {
  e.preventDefault();
  closeIntro();
}
// 遊び方: Esc (H) で閉じる
function helpKey(e) {
  if (e.code == 'Escape' || e.code == 'KeyH') {
    e.preventDefault();
    closeHelp();
  }
}
// 結果画面: Enter (R) でもう一度、Esc (Q) で曲選択、T で判定タイミングを合わせる。鍵盤のキーで裏のボタンが押されないようにほかは止める
function resultKey(e) {
  const k = e.code;
  e.preventDefault();
  if (e.repeat) return;
  if (k == 'Enter' || k == 'NumpadEnter' || k == 'KeyR') $('again').click();
  else if (k == 'Escape' || k == 'KeyQ' || k == 'Backspace') $('back').click();
  else if (k == 'KeyT') fitTiming();
}
// 一時停止: Esc (P) でつづける、R ではじめから、T で練習、Q で曲選択、↑↓ で選んで Enter。鍵盤のキー (Space など) でボタンが押されないように止める
function pauseKey(e) {
  const k = e.code;
  if (k == 'Enter' || k == 'NumpadEnter' || k == 'Tab') return;
  if ((k == 'ArrowLeft' || k == 'ArrowRight') && e.target.type == 'range') return; // 練習の区間のつまみ
  e.preventDefault();
  if (e.repeat) return;
  if (k == 'Escape' || k == 'KeyP') resume();
  else if (k == 'KeyR') $('retry').click();
  else if (k == 'KeyT') $('prac').click();
  else if (k == 'KeyQ') $('quit').click();
  else if (k == 'ArrowUp' || k == 'ArrowDown') {
    const bs = [$('resume'), $('retry'), $('prac'), $('quit')].filter(b => !b.hidden),
      i = bs.indexOf(document.activeElement);
    bs[i < 0 ? 0 : (i + (k == 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus();
  }
}
// 画面を見ながら調整: ←→ で値、↑↓ で項目、Esc で閉じる
function adjustKey(e) {
  const k = e.code;
  if (k == 'Escape') return closeAdj();
  if (k == 'ArrowLeft' || k == 'ArrowRight') {
    e.preventDefault();
    const o = OPTS.find(x => x.id == ADJ[ai]),
      d = k == 'ArrowRight' ? 1 : -1;
    if (o.tog) setAdj(d > 0);
    else if (o.seg) {
      const ks = o.seg.map(x => String(x[0])),
        i = ks.indexOf(String(settings[o.id]));
      setAdj(ks[Math.min(ks.length - 1, Math.max(0, i + d))]);
    } else setAdj(settings[o.id] + d * o.step);
  } else if (k == 'ArrowUp' || k == 'ArrowDown') {
    e.preventDefault();
    $(k == 'ArrowDown' ? 'anext' : 'aprev').click();
  }
}
// 設定: Esc (S) で閉じる。ほかのキーは設定の画面の中の移動 (setKey)
function settingsKey(e) {
  if (e.code == 'Escape' || (e.code == 'KeyS' && !e.repeat)) return closeSet();
  if (setKey(e)) {
    e.preventDefault();
    $('set').classList.add('kbd');
  }
}
/* 選曲画面: ↑↓ で曲、←→ で難易度、Enter で演奏、A でオート、
   0 / 4 / 5 / 7 / 9 でキー数 (0 はすべて)、Q W E R で下段のオプション、F で曲を探す (Esc でやめる)、B でしおり、S で設定、H で遊び方 */
function menuKey(e) {
  const k = e.code,
    ae = document.activeElement,
    onSel = ae && ae.matches && ae.matches('.sr.on .rm');
  if (ae && ae.tagName == 'SELECT' && /^Arrow/.test(k)) return; // 選択肢 (フォルダ・おまかせ選曲のレベル) の中の移動
  if (k == 'ArrowDown' || k == 'ArrowUp') {
    moveSong(k == 'ArrowDown' ? 1 : -1);
    e.preventDefault();
  } else if (k == 'ArrowRight' || k == 'ArrowLeft') {
    moveDiff(k == 'ArrowRight' ? 1 : -1);
    e.preventDefault();
  } else if ((k == 'Enter' || k == 'NumpadEnter') && (onSel || !(ae && ae.closest && ae.closest('button,a,input')))) {
    // ボタンなどにフォーカスがあるときの Enter は、そのボタンのもの (選んでいる曲の行は除く)
    e.preventDefault();
    start('play');
  } else if (k == 'KeyA' && !e.repeat) start('auto');
  else if (/^(?:Digit|Numpad)[04579]$/.test(k)) {
    const n = k.slice(-1),
      b = $('kf').querySelector(`[data-kf="${n == '0' ? 'all' : n}"]`);
    if (b) {
      e.preventDefault();
      b.click();
    }
  } else if (MENU_OPTS[k]) {
    e.preventDefault();
    if (!e.repeat) document.querySelector(`.opt[data-o="${MENU_OPTS[k]}"]`).click();
  } else if (k == 'KeyF' && !e.repeat) {
    e.preventDefault();
    openFind();
  } else if (k == 'Escape') closeFind();
  else if (k == 'KeyB' && !e.repeat) {
    e.preventDefault();
    markFav();
  } else if (k == 'KeyS' && !e.repeat) {
    e.preventDefault();
    openSet();
  } else if (k == 'KeyH' && !e.repeat) {
    e.preventDefault();
    openHelp();
  }
}
const MENU_OPTS = {KeyQ: 'rand', KeyW: 'gauge', KeyE: 'hs', KeyR: 'set'}; // 選曲画面の下段のオプション
// プレイ中: ↑↓ で流れる速さ (HS)、←→ で SUDDEN+。押したら true
function speedKey(e) {
  const n = SPEED_KEYS[e.code];
  if (!n) return false;
  nudge(...n);
  e.preventDefault();
  return true;
}
const SPEED_KEYS = {
  ArrowUp: ['hs', 0.25, 0.5, 10],
  ArrowDown: ['hs', -0.25, 0.5, 10],
  ArrowRight: ['sud', 5, 0, 80],
  ArrowLeft: ['sud', -5, 0, 80],
};
// プレイ中: 鍵盤のキー
function laneKey(e) {
  const l = keyLane(e);
  if (l == null) return;
  e.preventDefault();
  if (e.repeat) return;
  keysDown.set(e.code, l);
  press(l, tapTime(e));
}

// MIDI キーボードの鍵: キーの割り当てを待っていればそのキーとして、プレイ中なら鍵盤のキーとして扱う (ほかの画面では使わない)
function midiKey(code, down, timeStamp) {
  const e = {code, timeStamp, repeat: false, preventDefault() {}};
  if (!down) letGo(keysDown, code, e);
  else if (game.mode == 'play' && !game.paused) laneKey(e);
  else if (game.mode == 'menu' && !$('set').hidden) keyCapture(e);
}

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initInput() {
  if (settings.midi) startMidi(keysChanged);
  canvas.addEventListener('pointerdown', e => {
    if (game.mode != 'play' || game.paused) return;
    e.preventDefault();
    const l = laneAt(e.clientX - canvas.getBoundingClientRect().left);
    if (l == null) return;
    ptr.set(e.pointerId, l);
    press(l, tapTime(e));
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, up);
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', e => letGo(keysDown, e.code, e));
  // ほかの窓に移ると、離したことが伝わらない。押しているキーは全部離したことにする
  addEventListener('blur', e => {
    for (const code of [...keysDown.keys()]) letGo(keysDown, code, e);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    bgmUpdate();
  });
  ro.observe(canvas);
  {
    let fr = 0;
    addEventListener('resize', () => {
      cancelAnimationFrame(fr);
      fr = requestAnimationFrame(fitTitles);
    });
  }
  if (document.fonts) document.fonts.ready.then(fitTitles);
}
