// 鍵盤のキーの割り当て (キーコンフィグ)。キー数ごとに、レーンごとに 1 つ以上のキー (KeyboardEvent.code) を割り当てる。
// 変えた割り当ては settings.keymap[キー数][レーン] = [code, …] に覚え、覚えていないキー数は初期値 (DEFAULT_KEYS) を使う。
import {settings, saveS} from './core.js';
export {
  KEY_COUNTS,
  laneKeys,
  keyLaneOf,
  laneLabel,
  keyName,
  addLaneKey,
  removeLaneKey,
  resetKeys,
  isEdited,
  refusedKey,
};

// 初期値: レーン → キー。レーン 0 はスクラッチ。14KEY は IIDX のダブルプレーと同じ並び (1P: Z S X D C F V、2P: M K , L . ; /)
const DEFAULT_KEYS = {
  4: {0: ['KeyA', 'KeyS', 'ShiftLeft', 'ShiftRight'], 1: ['KeyD'], 2: ['KeyF'], 3: ['KeyJ'], 4: ['KeyK']},
  5: {0: ['KeyA', 'KeyS', 'ShiftLeft', 'ShiftRight'], 1: ['KeyD'], 2: ['KeyF'], 3: ['Space'], 4: ['KeyJ'], 5: ['KeyK']},
  7: {
    0: ['KeyA', 'ShiftLeft', 'ShiftRight'],
    1: ['KeyS'],
    2: ['KeyD'],
    3: ['KeyF'],
    4: ['Space'],
    5: ['KeyJ'],
    6: ['KeyK'],
    7: ['KeyL'],
  },
  9: {
    1: ['KeyA'],
    2: ['KeyS'],
    3: ['KeyD'],
    4: ['KeyF'],
    5: ['Space'],
    6: ['KeyJ'],
    7: ['KeyK'],
    8: ['KeyL'],
    9: ['Semicolon'],
  },
  14: {
    1: ['KeyZ'],
    2: ['KeyS'],
    3: ['KeyX'],
    4: ['KeyD'],
    5: ['KeyC'],
    6: ['KeyF'],
    7: ['KeyV'],
    8: ['KeyM'],
    9: ['KeyK'],
    10: ['Comma'],
    11: ['KeyL'],
    12: ['Period'],
    13: ['Semicolon'],
    14: ['Slash'],
  },
};
const KEY_COUNTS = [4, 5, 7, 9, 14];

// キー数 n の、レーン → キーの一覧 (覚えた割り当てがあればそれ)
function laneKeys(n) {
  const m = (settings.keymap && settings.keymap[n]) || DEFAULT_KEYS[n] || {};
  const out = {};
  for (const l of Object.keys(DEFAULT_KEYS[n] || {})) out[l] = [...(m[l] || [])];
  return out;
}
// キー数 n で、キー code が割り当てられているレーン (なければ null)
function keyLaneOf(n, code) {
  const m = laneKeys(n);
  for (const l in m) if (m[l].includes(code)) return +l;
  return null;
}
// キーの短い名前 (鍵盤の上・遊び方・設定に出す)
const NAMES = {
  Space: 'SPC',
  Semicolon: ';',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Quote: "'",
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  IntlRo: '\\',
  IntlYen: '¥',
  ShiftLeft: 'L-SHIFT',
  ShiftRight: 'R-SHIFT',
  ControlLeft: 'L-CTRL',
  ControlRight: 'R-CTRL',
  AltLeft: 'L-ALT',
  AltRight: 'R-ALT',
  Enter: 'ENTER',
  Backspace: 'BS',
  CapsLock: 'CAPS',
};
const keyName = code =>
  NAMES[code] ||
  code
    .replace(/^(Key|Digit)/, '')
    .replace(/^Numpad/, 'N')
    .replace(/^Arrow/, '');
// レーンの鍵盤に出す名前 (キーが複数なら / でつなぐ。左右の SHIFT などは 1 つに)
const laneLabel = (n, l) => [...new Set((laneKeys(n)[l] || []).map(c => keyName(c).replace(/^[LR]-/, '')))].join('/');

// 演奏のキーにできないキー: 一時停止 (Esc・P)、流れる速さと上を隠す (矢印)、フォーカスの移動 (Tab)
const REFUSED = ['Escape', 'KeyP', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];
const refusedKey = code => REFUSED.includes(code) || /^(Meta|OS)/.test(code);

function setLaneKeys(n, m) {
  settings.keymap = {...(settings.keymap || {}), [n]: m};
  saveS();
}
// キー数 n のレーン l に code を足す (ほかのレーンにあったキーは、そのレーンから外す)
function addLaneKey(n, l, code) {
  const m = laneKeys(n);
  for (const k in m) m[k] = m[k].filter(c => c != code);
  m[l].push(code);
  setLaneKeys(n, m);
}
function removeLaneKey(n, l, code) {
  const m = laneKeys(n);
  m[l] = m[l].filter(c => c != code);
  setLaneKeys(n, m);
}
// キー数 n を初期値に戻す
function resetKeys(n) {
  if (!settings.keymap) return;
  const rest = {...settings.keymap};
  delete rest[n];
  settings.keymap = rest;
  saveS();
}
const isEdited = n => !!(settings.keymap && settings.keymap[n]);
