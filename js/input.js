// 入力。
import {$, canvas, settings, saveS} from './core.js';
import {ac, bgmUpdate} from './audio.js';
import {charts} from './library.js';
import {moveSong, moveDiff} from './menu.js';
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
} from './settings.js';
import {CODES, game, press, release} from './game.js';
import {GAP, layout} from './render.js';
import {start, pause, resume} from './screens.js';
export {fitTitles, initInput};

const tapTime = e => (ac ? ac.currentTime - Math.max(0, Math.min(0.1, (performance.now() - e.timeStamp) / 1000)) : 0);
const laneAt = x => {
  for (const l of game.lanes) if (x >= game.lx[l] - GAP / 2 && x < game.lx[l] + game.lw[l] + GAP / 2) return l;
  return null;
};
const ptr = new Map();

const up = e => {
  const l = ptr.get(e.pointerId);
  if (l != null) {
    ptr.delete(e.pointerId);
    if (![...ptr.values()].includes(l)) release(l, tapTime(e));
  }
};

const keyLane = e => {
  if (!game.ch) return null;
  const l = CODES[game.ch.keys][e.code];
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

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initInput() {
  canvas.addEventListener('pointerdown', e => {
    if (game.mode != 'play' || game.paused) return;
    e.preventDefault();
    const l = laneAt(e.clientX - canvas.getBoundingClientRect().left);
    if (l == null) return;
    ptr.set(e.pointerId, l);
    press(l, tapTime(e));
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, up);
  addEventListener('keydown', e => {
    if (!$('intro').hidden) {
      e.preventDefault();
      closeIntro();
      return;
    }
    if (e.target.tagName == 'INPUT' && e.target.type == 'text') return; // 名前の入力中はゲームのキーにしない
    if (!$('help').hidden) {
      if (e.code == 'Escape' || e.code == 'KeyH') {
        e.preventDefault();
        closeHelp();
      }
      return;
    }
    // 結果画面: Enter (R) でもう一度、Esc (Q) で曲選択。鍵盤のキーで裏のボタンが押されないようにほかは止める
    if (!$('res').hidden) {
      const k = e.code;
      e.preventDefault();
      if (e.repeat) return;
      if (k == 'Enter' || k == 'NumpadEnter' || k == 'KeyR') $('again').click();
      else if (k == 'Escape' || k == 'KeyQ' || k == 'Backspace') $('back').click();
      return;
    }
    // 一時停止: Esc (P) でつづける、R ではじめから、Q で曲選択、↑↓ で選んで Enter。鍵盤のキー (Space など) でボタンが押されないように止める
    if (game.paused && !$('pause').hidden) {
      const k = e.code;
      if (k == 'Enter' || k == 'NumpadEnter' || k == 'Tab') return;
      e.preventDefault();
      if (e.repeat) return;
      if (k == 'Escape' || k == 'KeyP') resume();
      else if (k == 'KeyR') $('retry').click();
      else if (k == 'KeyQ') $('quit').click();
      else if (k == 'ArrowUp' || k == 'ArrowDown') {
        const bs = [$('resume'), $('retry'), $('quit')],
          i = bs.indexOf(document.activeElement);
        bs[i < 0 ? 0 : (i + (k == 'ArrowDown' ? 1 : 2)) % 3].focus();
      }
      return;
    }
    if ((e.code == 'Escape' || e.code == 'KeyP') && (game.mode == 'play' || game.mode == 'auto')) {
      game.paused ? resume() : pause();
      return;
    }
    if (game.mode == 'menu' && e.code == 'Escape' && !$('adj').hidden) {
      closeAdj();
      return;
    }
    // 画面を見ながら調整: ←→ で値、↑↓ で項目
    if (game.mode == 'menu' && !$('adj').hidden) {
      const k = e.code,
        o = OPTS.find(x => x.id == ADJ[ai]);
      if (k == 'ArrowLeft' || k == 'ArrowRight') {
        e.preventDefault();
        const d = k == 'ArrowRight' ? 1 : -1;
        if (o.tog) setAdj(d > 0);
        else if (o.seg) {
          const ks = o.seg.map(x => String(x[0])),
            i = ks.indexOf(String(settings[o.id]));
          setAdj(ks[Math.min(ks.length - 1, Math.max(0, i + d))]);
        } else setAdj(settings[o.id] + d * o.step);
        return;
      }
      if (k == 'ArrowUp' || k == 'ArrowDown') {
        e.preventDefault();
        $(k == 'ArrowDown' ? 'anext' : 'aprev').click();
        return;
      }
      return;
    }
    if (game.mode == 'menu' && (e.code == 'Escape' || (e.code == 'KeyS' && !e.repeat)) && !$('set').hidden) {
      closeSet();
      return;
    }
    if (game.mode == 'menu' && !$('set').hidden) {
      if (setKey(e)) {
        e.preventDefault();
        $('set').classList.add('kbd');
      }
      return;
    }
    // 選曲画面: ↑↓ で曲、←→ で難易度、Enter で演奏、A でオート
    if (game.mode == 'menu' && !$('menu').hidden && !e.altKey && !e.ctrlKey && !e.metaKey && charts.length) {
      const k = e.code,
        ae = document.activeElement,
        onSel = ae && ae.matches && ae.matches('.sr.on .rm');
      if (k == 'ArrowDown' || k == 'ArrowUp') {
        moveSong(k == 'ArrowDown' ? 1 : -1);
        e.preventDefault();
        return;
      }
      if (k == 'ArrowRight' || k == 'ArrowLeft') {
        moveDiff(k == 'ArrowRight' ? 1 : -1);
        e.preventDefault();
        return;
      }
      if ((k == 'Enter' || k == 'NumpadEnter') && (onSel || !(ae && ae.closest && ae.closest('button,a,input')))) {
        e.preventDefault();
        start('play');
        return;
      }
      if (k == 'KeyA' && !e.repeat) {
        start('auto');
        return;
      }
      // 0 / 4 / 5 / 7 / 9 でキー数 (0 はすべて)、Q W E R で下段のオプション、S で設定、H で遊び方
      const dg = /^(?:Digit|Numpad)([04579])$/.exec(k);
      if (dg) {
        const b = $('kf').querySelector(`[data-kf="${dg[1] == '0' ? 'all' : dg[1]}"]`);
        if (b) {
          e.preventDefault();
          b.click();
        }
        return;
      }
      const po = {KeyQ: 'rand', KeyW: 'gauge', KeyE: 'hs', KeyR: 'set'}[k];
      if (po) {
        e.preventDefault();
        if (!e.repeat) document.querySelector(`.opt[data-o="${po}"]`).click();
        return;
      }
      if (k == 'KeyS' && !e.repeat) {
        e.preventDefault();
        openSet();
        return;
      }
      if (k == 'KeyH' && !e.repeat) {
        e.preventDefault();
        openHelp();
        return;
      }
    }
    if ((game.mode == 'play' || game.mode == 'auto') && !game.paused) {
      if (e.code == 'ArrowUp') {
        nudge('hs', 0.25, 0.5, 10);
        e.preventDefault();
        return;
      }
      if (e.code == 'ArrowDown') {
        nudge('hs', -0.25, 0.5, 10);
        e.preventDefault();
        return;
      }
      if (e.code == 'ArrowRight') {
        nudge('sud', 5, 0, 80);
        e.preventDefault();
        return;
      }
      if (e.code == 'ArrowLeft') {
        nudge('sud', -5, 0, 80);
        e.preventDefault();
        return;
      }
    }
    if (game.mode != 'play' || game.paused) return;
    const l = keyLane(e);
    if (l == null) return;
    e.preventDefault();
    if (!e.repeat) press(l, tapTime(e));
  });
  addEventListener('keyup', e => {
    const l = keyLane(e);
    if (l != null && game.mode == 'play') release(l, tapTime(e));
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
