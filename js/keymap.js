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
// MIDI キーボードの初期値: 画面の鍵盤と白鍵・黒鍵の並びが同じになる場所 (4・5 はド〜、7 はファ〜シ、14 は 2 オクターブ)。9 はドからの白鍵。
// 数字は MIDI の番号 (60 = 真ん中のド)。1 列から順に
const DEFAULT_MIDI = {
  4: [60, 61, 62, 63],
  5: [60, 61, 62, 63, 64],
  7: [65, 66, 67, 68, 69, 70, 71],
  9: [60, 62, 64, 65, 67, 69, 71, 72, 74],
  14: [53, 54, 55, 56, 57, 58, 59, 65, 66, 67, 68, 69, 70, 71],
};
const isMidi = code => code.startsWith('Midi');

// キー数 n の、レーン → キーの一覧 (覚えた割り当てがあればそれ)。MIDI キーボードを使わないあいだも、MIDI の割り当てを含む
function allLaneKeys(n) {
  const m = (settings.keymap && settings.keymap[n]) || DEFAULT_KEYS[n] || {};
  const out = {};
  for (const l of Object.keys(DEFAULT_KEYS[n] || {})) out[l] = [...(m[l] || [])];
  if (settings.midi && !Object.values(out).flat().some(isMidi))
    DEFAULT_MIDI[n].forEach((note, i) => out[i + 1].push('Midi' + note));
  return out;
}
// 同じ一覧で、今使えるキーだけ (MIDI キーボードを使わないときは MIDI の割り当てを除く)
function laneKeys(n) {
  const m = allLaneKeys(n);
  if (!settings.midi) for (const l in m) m[l] = m[l].filter(c => !isMidi(c));
  return m;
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
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const midiName = n => NOTE_NAMES[n % 12] + (Math.floor(n / 12) - 1); // 60 → C4
const keyName = code =>
  NAMES[code] ||
  (isMidi(code) && midiName(+code.slice(4))) ||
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
  const m = allLaneKeys(n);
  for (const k in m) m[k] = m[k].filter(c => c != code);
  m[l].push(code);
  setLaneKeys(n, m);
}
function removeLaneKey(n, l, code) {
  const m = allLaneKeys(n);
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
