// スキンと言葉づかい (楽譜スキンの呼び方 / BMS の呼び方)。
import {settings} from './core.js';
import {VOCAB, SKINS} from './skins.js';
import {renderHelp} from './help.js';
import {game} from './game.js';
import {viewW, paintBg} from './render.js';
export {vocab, diffs, skin, IMG, applySkin, initWords};

let vocab = VOCAB.bms,
  diffs = [];
let skin = SKINS[settings.skin] || SKINS.score;
// 楽譜スキンのプレイ画面で使う紙の画像。読めたら背景を描き直す
const IMG = {};
function loadImgs() {
  for (const n of ['parch']) {
    if (IMG[n]) continue;
    const i = new Image();
    i.onload = () => {
      if (skin.deco && typeof viewW != 'undefined' && viewW && game.ch) paintBg();
    };
    i.src = 'img/' + n + '.webp';
    IMG[n] = i;
  }
}
function applySkin() {
  const k = SKINS[settings.skin] ? settings.skin : 'score';
  skin = SKINS[k];
  document.documentElement.dataset.skin = k;
  if (skin.deco) loadImgs();
  vocab = VOCAB[skin.v];
  diffs = vocab.diff.map((n, i) => ({n, s: vocab.ds[i], r: vocab.read[i]}));
  // 画面に書いてある言葉 (data-word="キー") を、今の言葉づかいのものに差し替える
  for (const e of document.querySelectorAll('[data-word]')) e.textContent = vocab.t[e.dataset.word];
  if (typeof renderHelp == 'function') renderHelp();
}

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initWords() {
  applySkin();
}
