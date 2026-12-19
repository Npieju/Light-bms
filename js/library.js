// 譜面一覧: 目録 (data/catalog.json) と譜面の読み込み。
import {keyURL, settings, saveS} from './core.js';
import {vocab} from './words.js';
import {decodeText, parseBMS, hash} from './bms.js';
import {getBuf} from './audio.js';
import {MINE, renderMenu} from './menu.js';
import {renderSet} from './settings.js';
import {attract} from './screens.js';
export {charts, loadMsg, loadBuiltin, bmsMsg, clearImported, importFiles, cur, lvl};

const charts = [],
  files = new Map();
let loadMsg = ''; // 収録曲を読み込めなかったときの知らせ (選曲画面に出す)
function findFile(dir, name) {
  const base = (dir + name.replace(/\\/g, '/')).toLowerCase();
  if (files.has(base)) return files.get(base);
  const stem = base.replace(/\.[^./]+$/, '');
  for (const e of ['.wav', '.ogg', '.mp3', '.flac', '.m4a']) if (files.has(stem + e)) return files.get(stem + e);
  return null;
}
function addChart(text, key, group, getter) {
  const c = parseBMS(text, /\.pms$/i.test(key));
  if (!c.notes.length) return null;
  c.key = key;
  c.group = group;
  c.get = getter;
  const i = charts.findIndex(x => x.key == key);
  if (i >= 0) charts[i] = c;
  else charts.push(c);
  return c;
}
async function loadBuiltin() {
  try {
    const getter = name => getBuf('b:' + name, () => fetch(keyURL(name)).then(r => (r.ok ? r.arrayBuffer() : null)));
    // 起動時は目録 (data/catalog.json、tools/make_catalog.js が作る) だけを読む。譜面の本体は選んだときに読む (menu.js の loadFull)
    const r = await fetch('data/catalog.json');
    if (!r.ok) throw new Error('catalog ' + r.status);
    for (const e of await r.json()) {
      // key: 譜面のファイル名 (記録・選んだ曲に使う)、song: 曲 id (評価に使う)、path: 譜面の場所
      const c = {
        H: {...e.H, wav: {}, bpmx: {}, stopx: {}},
        keys: e.keys,
        scr: e.scr,
        notes: null,
        bgm: null,
        segs: null,
        _st: e.st,
        _nk: e.nk,
        _ns: e.ns,
        lazy: true,
        key: e.n,
        song: e.song,
        path: e.path,
        group: '収録曲',
        fd: e.fd || [],
        _o: charts.length,
        get: getter,
      };
      const i = charts.findIndex(x => x.key == c.key);
      if (i >= 0) charts[i] = c;
      else charts.push(c);
    }
  } catch (e) {
    loadMsg = `収録曲を読み込めませんでした。${vocab.t.myFiles}は「設定 → ${vocab.t.bmsTab}」から読み込めます。`;
  }
}
let bmsMsg = ''; // 手持ちの譜面を読み込んだ結果の知らせ (設定に出す)
// 読み込んだ (手持ちの) 譜面とファイルを消す
function clearImported() {
  for (let i = charts.length - 1; i >= 0; i--) if (charts[i].group != '収録曲') charts.splice(i, 1);
  files.clear();
  bmsMsg = '';
}
async function importFiles(list) {
  const bms = [];
  for (const f of list) {
    const p = (f.webkitRelativePath || f.name).replace(/\\/g, '/');
    files.set(p.toLowerCase(), f);
    if (/\.(bms|bme|bml|pms)$/i.test(p)) bms.push({f, p});
  }
  let first = null,
    ok = 0;
  for (const {f, p} of bms) {
    const text = decodeText(await f.arrayBuffer()),
      dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1).toLowerCase() : '';
    const c = addChart(text, 'u:' + hash(text) + (/\.pms$/i.test(p) ? '.pms' : ''), '読み込んだ曲', name =>
      getBuf('u:' + dir + name.toLowerCase(), () => {
        const f = findFile(dir, name);
        return f ? f.arrayBuffer() : Promise.resolve(null);
      }),
    );
    if (c) {
      ok++;
      first = first || c;
    }
  }
  if (first) {
    settings.sel = first.key;
    settings.folder = MINE;
    saveS();
  }
  bmsMsg = bms.length ? `${ok} 譜面を読み込みました。` : `${vocab.t.fileKinds}が見つかりませんでした。`;
  renderMenu();
  renderSet();
  attract();
}
const cur = () => charts.find(c => c.key == settings.sel) || charts[0];
const lvl = c => (c.H.diff == 5 ? '★' : '☆') + (c.H.level || '?');
