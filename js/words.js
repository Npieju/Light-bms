// スキンと言葉づかい (楽譜スキンの呼び方 / BMS の呼び方)。
import {S} from './core.js';
import {VOCAB, SKINS} from './skins.js';
import {renderHelp} from './help.js';
import {G} from './game.js';
import {W, paintBg} from './render.js';
export {V, DC, SK, IMG, applySkin, initWords};

let V = VOCAB.bms,
  DC = [];
let SK = SKINS[S.skin] || SKINS.score;
// 楽譜スキンのプレイ画面で使う紙の画像。読めたら背景を描き直す
const IMG = {};
function loadImgs() {
  for (const n of ['parch']) {
    if (IMG[n]) continue;
    const i = new Image();
    i.onload = () => {
      if (SK.deco && typeof W != 'undefined' && W && G.ch) paintBg();
    };
    i.src = 'img/' + n + '.webp';
    IMG[n] = i;
  }
}
function applySkin() {
  const k = SKINS[S.skin] ? S.skin : 'score';
  SK = SKINS[k];
  document.documentElement.dataset.skin = k;
  if (SK.deco) loadImgs();
  V = VOCAB[SK.v];
  DC = V.diff.map((n, i) => ({n, s: V.ds[i], r: V.read[i]}));
  // 画面に書いてある言葉 (data-v="キー") を差し替える
  for (const e of document.querySelectorAll('[data-v]')) e.textContent = V.t[e.dataset.v];
  if (typeof renderHelp == 'function') renderHelp();
}

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initWords() {
  applySkin();
}
