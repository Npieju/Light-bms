// 起動。
import {$, settings} from './core.js';
import {ac, ensureAC, buses, bgmUpdate} from './audio.js';
import {loadBuiltin} from './library.js';
import {loadPlays} from './plays.js';
import {openLink} from './link.js';
import {DEV, sendRates, loadSum, renderMenu} from './menu.js';
import {game} from './game.js';
import {frame} from './render.js';
import {attract} from './screens.js';
export {initBoot};

const boot = async d => {
  if (d && d.sel) settings.sel = d.sel;
  requestAnimationFrame(frame);
  // 最初の画面 (遊び方) は、操作なしでは音を出せないときだけ出す。
  // よく訪れていて音を許されている環境 (ブラウザが覚えている) では、すぐ音が出るので出さない
  const canPlay = (async () => {
    try {
      ensureAC();
      if (navigator.getAutoplayPolicy && navigator.getAutoplayPolicy('audiocontext') == 'allowed') return true;
      await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 300))]);
    } catch (e) {}
    return !!ac && ac.state == 'running';
  })();
  canPlay.then(ok => {
    if (!ok) $('intro').hidden = false;
  });
  await loadBuiltin();
  renderMenu(openLink());
  attract();
  // 曲ごとのプレイ回数を読んで、選んだ曲の行に出す
  loadPlays().then(() => {
    if (game.mode == 'menu') renderMenu();
  });
  // テスター: 送れていない評価を送り、みんなの評価の数を読む
  if (DEV) {
    sendRates();
    loadSum().then(() => {
      if (game.mode == 'menu') renderMenu();
    });
  }
  // 音: ブラウザが許していれば (よく訪れるサイト、音を許可したサイト) 操作を待たずに BGM を流す。
  // 許されていなければ、最初の画面 (遊び方) を閉じる操作で鳴る (unlockAudio)
  try {
    ensureAC();
    buses();
    ac.addEventListener('statechange', () => {
      if (ac.state == 'running') bgmUpdate();
    });
    ac.resume().catch(() => {});
    if (ac.state == 'running') bgmUpdate();
  } catch (e) {}
};

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initBoot() {
  window.claude?.hot?.snapshot?.(() => ({sel: settings.sel}));
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
}
