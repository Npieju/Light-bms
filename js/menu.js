// 選曲画面。
import {RATE_API_DEFAULT} from './config.js';
import {$, fetchBuffer, canvas, esc, store, settings, bests, saveS} from './core.js';
import {GT} from './rules.js';
import {vocab, diffs} from './words.js';
import {decodeText, parseBMS, stats} from './bms.js';
import {sfx} from './audio.js';
import {charts, loadMsg, cur, lvl} from './library.js';
import {RN, vis, applyOpt, openSet, ADJ, openAdj} from './settings.js';
import {game} from './game.js';
import {attract} from './screens.js';
import {fitTitles} from './input.js';
import {playsMark} from './plays.js';
import {isFav, toggleFav} from './favorites.js';
import {syncLink} from './link.js';
export {
  subOf,
  full,
  MINE,
  DEV,
  RATE_API,
  RQ,
  showRate,
  sendRates,
  loadSum,
  renderMenu,
  placeCanvas,
  moveSong,
  moveDiff,
  omFollow,
  omResolve,
  findable,
  reveal,
  openFind,
  closeFind,
  markFav,
  initMenu,
};

/* ================= 選曲画面 =================
   1 曲 = 1 行。行の右に難易度ごとのレベルを列で並べ、列の見出しで難易度を切り替える。
   広い画面では左に選んだ譜面の情報と、キャンバスのデモ (プレビュー) を出す。 */
// 難易度の名前 (diffs) はスキンの言葉づかい (VOCAB) から applySkin で作る
const dOf = c => (c.H.diff > 0 && diffs[c.H.diff] ? c.H.diff : 0);
const lvN = c => (c.H.diff == 5 ? '★' : '') + (c.H.level || '?');
const lvH = c => `<span>${c.H.diff == 5 ? '<i class="st">★</i>' : ''}${esc(c.H.level || '?')}</span>`;
// 譜面ごとのキー数 (5K / 7K / 7K+S)。同じ曲でも難易度によって違う
const kOf = c => c.keys + vocab.k + (c.scr ? '+S' : ''),
  kName = c => c.keys + vocab.kName + (c.scr ? vocab.scr : '');
// BMS のサブタイトルが「[5KEY NORMAL]」のような付け札だけなら、楽譜スキンではそのスキンの呼び方で出す
const subOf = c =>
  !vocab.grade && /^\[\d+KEYS?[^\]]*\]$/i.test(c.H.sub || '') ? `${kOf(c)} ${diffs[dOf(c)].n}` : c.H.sub || '';
const LCOL = ['var(--dim)', 'var(--l1)', 'var(--l2)', 'var(--l3)', 'var(--l4)', 'var(--l5)', 'var(--l6)', 'var(--l7)'];
const maxEx = c =>
  2 *
  (c.notes
    ? c.notes.filter(n => n.l != 0 || (c.scr && !settings.asc)).length
    : c._nk + (c.scr && !settings.asc ? c._ns : 0));
// 目録から作った譜面 (lazy) は、遊ぶときやプレビューのときに本体を読んで中身を入れる
const fullP = new Map();
const unreadable = new Set(); // 読み直しても読めなかった譜面の key (選んだ行の下に知らせを出す。読めたら消す)
function full(c) {
  if (!c.lazy) return Promise.resolve(c);
  if (!fullP.has(c.key))
    fullP.set(
      c.key,
      fetchBuffer(c.path)
        .then(b => {
          if (!b) throw new Error('譜面を読めない: ' + c.path);
          const p = parseBMS(decodeText(b), /\.pms$/i.test(c.key));
          Object.assign(c, {
            H: p.H,
            notes: p.notes,
            bgm: p.bgm,
            segs: p.segs,
            ms: p.ms,
            keys: p.keys,
            scr: p.scr,
            lazy: false,
          });
          unreadable.delete(c.key);
          return c;
        })
        .catch(e => {
          fullP.delete(c.key); // 読めなかったときは覚えず、次に選んだときにもう一度読む
          unreadable.add(c.key);
          throw e;
        }),
    );
  return fullP.get(c.key);
}
const djOf = r => ['F', 'E', 'D', 'C', 'B', 'A', 'AA', 'AAA'][Math.max(0, Math.min(7, Math.floor(r * 9) - 1))];
const mmss = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const rate = b => (b && b.ex ? (b.r * 100).toFixed(2) + '%' : '—');
function bestOf(c) {
  const b = bests[c.key];
  if (!b) return null;
  const r = b.ex / Math.max(1, maxEx(c));
  return {lamp: b.lamp, ex: b.ex, r, dj: b.ex ? (vocab.grade ? djOf(r) : (r * 100).toFixed(1) + '%') : '—'};
}
// 同じ難易度の列には 7K → 5K → 9K → 4K の順で出す (ALL のとき 4K/9K が 5K/7K を隠さないように)
const kPref = c => ({7: 4, 5: 3, 9: 2, 4: 1})[c.keys] || 0;
function nearest(s, d) {
  let best = s.charts[0],
    bd = 99;
  for (const c of s.charts) {
    const x = Math.abs(dOf(c) - d);
    if (x < bd || (x == bd && kPref(c) > kPref(best))) {
      bd = x;
      best = c;
    }
  }
  return best;
}
// キー数の絞り込み: settings.kf は 'all' か キー数 (5, 7 …)。ボタンは読み込んだ譜面にあるキー数だけ出す
const inKf = c => settings.kf == 'all' || c.keys == settings.kf;
// 曲フォルダ: 収録曲は点検の判定 (tools/fame.json の grade) で A (破綻しにくい) / B (要確認) / C (危うい) に分け、
// A の中を有名な順に A-I (有名なピアノ曲 50) / A-II (次の 150) / A-III (残り) に分ける。
// 手持ちの BMS は Imported。settings.folder に覚える (標準は A-I。なくなったフォルダを覚えていたら A-I に戻す)
// しおりを付けた曲があれば、先頭にしおりのフォルダを出す (favorites.js)
const MINE = '読み込んだ曲',
  FAV = 'しおり';
// 開発者モード (URL に ?dev。?dev=0 で解除、ブラウザに覚える): 隔離した曲 (Quarantine) を出し、結果画面で曲の質を
// good / bad で付けて、設定の「その他」から書き出せる。ふつうの人には隔離した曲も評価のボタンも出さない
const DEV = (() => {
  const q = new URLSearchParams(location.search);
  if (q.has('dev')) {
    store.set('dev', q.get('dev') != '0');
  }
  return store.get('dev', false);
})();
const FOLDERS = [['A'], ['A-I'], ['A-II'], ['A-III'], ['B'], ['C'], ...(DEV ? [['Quarantine']] : [])];
// テスターの評価 (開発者モードだけ): 楽曲そのものではなく、こちらの再生 (演奏) の品質が聴くに堪えるかを nice / ok / garbage のボタンで付けてもらい、サーバ (server/) に集める。
// ボタンは押すたびに 1 票 (連打できる。画面には書かない)。右クリックかフリックで自分の票を 1 つ取り消す。結果画面・一時停止画面・選曲画面 (縦画面では選んだ曲の行の下) に出す。
// 押した票はまとめて送り、送れなかった分はブラウザに残して次に送る。曲は曲の id (譜面のファイル名の前半) で数える。
// Quarantine は再生 (演奏) がまともに聴けないと判断して隔離した曲 (tools/fame.json の q)。ALL などには出さない
const RATE_API = DEV
  ? (() => {
      const q = new URLSearchParams(location.search);
      if (q.has('api')) store.set('api', q.get('api'));
      return (store.get('api', '') || RATE_API_DEFAULT).replace(/\/$/, '');
    })()
  : '';
const TESTER = !DEV
  ? ''
  : store.get('tester') ||
    (() => {
      const id = crypto.randomUUID
        ? crypto.randomUUID()
        : Date.now().toString(36) + Math.random().toString(36).slice(2);
      store.set('tester', id);
      return id;
    })();
const RQ = DEV ? store.get('rateq', []) : []; // まだ送っていない票 [{song, chart, rating, where (result/pause/menu), at}]
let RSUM = {}; // みんなの票 (サーバの集計 + まだ届いていない自分の票)
const RVAL = ['nice', 'ok', 'garbage'];
function rateHTML(c) {
  const k = c.song,
    n = RSUM[k] || {},
    q = RQ.length;
  return (
    `<span class="rq">(debug) この再生の品質は？</span>` +
    RVAL.map(r => `<button data-r="${r}">${r}<small>${n[r] || 0}</small></button>`).join('') +
    (q ? `<span class="rs">${RATE_API ? `送信待ち ${q} 件` : `サーバ未設定（${q} 件をこの端末に保存）`}</span>` : '')
  );
}
const RIDS = ['rate', 'prate', 'drate', 'srate'];
function showRate(id, c) {
  const el = $(id);
  if (!el) return;
  el.hidden = !DEV || !c || c.group != '収録曲';
  if (!el.hidden) {
    el.dataset.k = c.key;
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', '再生の品質の評価');
    el.innerHTML = rateHTML(c);
  }
}
function refreshRates(k) {
  for (const id of RIDS) {
    const el = $(id),
      c = el && !el.hidden && charts.find(x => x.key == el.dataset.k);
    if (c && (!k || c.song == k)) el.innerHTML = rateHTML(c);
  }
}
let sending = false;
async function sendRates() {
  if (!DEV || !RATE_API || sending || !RQ.length) return;
  sending = true;
  try {
    while (RQ.length) {
      const batch = RQ.slice(0, 50);
      const r = await fetch(RATE_API + '/rate', {
        method: 'POST',
        headers: {'content-type': 'text/plain'},
        body: JSON.stringify({tester: TESTER, name: settings.tname || '', votes: batch}),
      });
      if (!r.ok) break;
      RQ.splice(0, batch.length);
      store.set('rateq', RQ);
    }
  } catch (e) {}
  sending = false;
  await loadSum();
  refreshRates();
}
let sendT = 0;
const sendSoon = () => {
  clearTimeout(sendT);
  sendT = setTimeout(sendRates, 800);
};

async function loadSum() {
  if (!DEV || !RATE_API) return;
  try {
    const r = await fetch(RATE_API + '/summary');
    if (r.ok) {
      RSUM = await r.json();
      for (const v of RQ) {
        const n = (RSUM[v.song] = RSUM[v.song] || {});
        n[v.rating] = Math.max(0, (n[v.rating] || 0) + (v.d || 1));
      }
    }
  } catch (e) {}
}
// 票を入れる (d=1) / 取り消す (d=-1)。取り消せるのは、この端末で入れた票 (MYV) の数まで
const MYV = DEV ? store.get('myv', {}) : {};
function vote(b, d) {
  const box = b.closest('.rate'),
    c = charts.find(x => x.key == box.dataset.k);
  if (!c) return;
  const k = c.song,
    r = b.dataset.r,
    mine = (MYV[k] = MYV[k] || {});
  if (d < 0 && !(mine[r] > 0)) return;
  mine[r] = (mine[r] || 0) + d;
  store.set('myv', MYV);
  const where = box.id == 'rate' ? 'result' : box.id == 'prate' ? 'pause' : 'menu';
  RQ.push({song: k, chart: c.key, rating: r, d, where, at: new Date().toISOString()});
  store.set('rateq', RQ);
  const n = (RSUM[k] = RSUM[k] || {});
  n[r] = Math.max(0, (n[r] || 0) + d);
  sfx(d > 0 ? 'tap' : 'back');
  bumpRate(k, r, b, d);
  sendSoon();
}
// 押す (クリック・タップ) と +1。右クリックか、ボタンの上で横にはじく (フリック) と -1
let flicked = 0;

let fl = null;

// 連打しても押したボタンを作り直さない。数字と送信待ちの行だけ書き換える
function bumpRate(k, r, b, d) {
  const n = RSUM[k] || {},
    q = RQ.length;
  for (const id of RIDS) {
    const el = $(id),
      c = el && !el.hidden && charts.find(x => x.key == el.dataset.k);
    if (!c || c.song != k) continue;
    const sm = el.querySelector(`[data-r="${r}"] small`);
    if (sm) {
      sm.textContent = n[r] || 0;
      sm.classList.remove('bump');
      void sm.offsetWidth;
      sm.classList.add('bump');
    }
    let rs = el.querySelector('.rs');
    if (!rs) {
      rs = document.createElement('span');
      rs.className = 'rs';
      el.append(rs);
    }
    rs.textContent = RATE_API ? `送信待ち ${q} 件` : `サーバ未設定（${q} 件をこの端末に保存）`;
  }
  const p = document.createElement('span');
  p.className = 'plus';
  p.textContent = d > 0 ? '+1' : '−1';
  p.style.left = 35 + Math.random() * 30 + '%';
  b.append(p);
  setTimeout(() => p.remove(), 650);
}
// 一覧に出してよい譜面か (隔離した曲は、開発者モードでなければどのフォルダにも入らない)
const findable = c => c.group != '収録曲' || FOLDERS.some(([id]) => (c.fd || []).includes(id));
const inFoldId = (c, id) =>
  id == MINE
    ? c.group != '収録曲'
    : id == FAV
      ? isFav(c) && findable(c)
      : c.group == '収録曲' && (c.fd || []).includes(id);
const inFold = c => inFoldId(c, settings.folder);
const foldName = id => (id == MINE ? 'Imported' : id == FAV ? vocab.t.fav : id);
function foldList() {
  const n = pred => new Set(charts.filter(c => pred(c) && inKf(c)).map(c => c.H.title + '\n' + c.H.artist)).size,
    out = [];
  for (const [id] of [[FAV], ...FOLDERS]) {
    const k = n(c => inFoldId(c, id));
    if (k) out.push([id, k]);
  }
  const m = n(c => c.group != '収録曲');
  if (m) out.push([MINE, m]);
  return out;
}
// 曲のリストの並び (settings.ls): 「◯ 曲」を押すたびに 作曲家 → 作曲家 (逆) → 曲名 → 曲名 (逆) → 長さ → 長さ (逆) と切り替える。
// 曲名の順は収録曲なら目録の順 (曲名のよみの順)、手持ちの BMS は曲名の文字の順。
// 作曲家は原語の綴りの姓の ABC 順 (曲名は和訳だが、カタカナの人名は音を写しただけなので、よみの順は使わない)。
// 表にない人 (手持ちの BMS など) は、ラテン文字の名前ならその姓で並べ、それ以外は後ろに回す
const LSORT = ['comp+', 'comp-', 'title+', 'title-', 'len+', 'len-'];
const LSN = {
  'comp+': 'composer ↑',
  'comp-': 'composer ↓',
  'title+': 'title ↑',
  'title-': 'title ↓',
  'len+': 'length ↑',
  'len-': 'length ↓',
};
const LSR = {
  'comp+': '作曲家の順',
  'comp-': '作曲家の逆順',
  'title+': '曲名の順',
  'title-': '曲名の逆順',
  'len+': '短い順',
  'len-': '長い順',
};
const JA = new Intl.Collator('ja'),
  EN = new Intl.Collator('en', {sensitivity: 'base'});
const surname = a => (a || '').replace(/^.*[.．]\s*/, '');
const COMPOSER_EN = {
  アダン: 'Adam',
  スクリャービン: 'Scriabin',
  ドヴォルザーク: 'Dvořák',
  ヴィヴァルディ: 'Vivaldi',
  'ルージェ・ド・リール': 'Rouget de Lisle',
  グノー: 'Gounod',
  'サン＝サーンス': 'Saint-Saëns',
  ドビュッシー: 'Debussy',
  ペツォールト: 'Petzold',
  スカルラッティ: 'Scarlatti',
  グリーグ: 'Grieg',
  サティ: 'Satie',
  ハイドン: 'Haydn',
  シューベルト: 'Schubert',
  ショパン: 'Chopin',
  タレガ: 'Tárrega',
  メンデルスゾーン: 'Mendelssohn',
  リスト: 'Liszt',
  ヘンデル: 'Handel',
  アレグリ: 'Allegri',
  ビゼー: 'Bizet',
  フォーレ: 'Fauré',
  ヴェルディ: 'Verdi',
  パーセル: 'Purcell',
  ブルクミュラー: 'Burgmüller',
  スーザ: 'Sousa',
  ラモー: 'Rameau',
  バッハ: 'Bach',
  シュトラウス2世: 'Strauss II',
  パッヘルベル: 'Pachelbel',
  フィールド: 'Field',
  ブラームス: 'Brahms',
  ベートーヴェン: 'Beethoven',
  ミンクス: 'Minkus',
  クレメンティ: 'Clementi',
  ムソルグスキー: 'Mussorgsky',
  パガニーニ: 'Paganini',
  'リムスキー＝コルサコフ': 'Rimsky-Korsakov',
  チャイコフスキー: 'Tchaikovsky',
  シューマン: 'Schumann',
  フォスター: 'Foster',
  ジョプリン: 'Joplin',
  ラフマニノフ: 'Rachmaninoff',
  タリス: 'Tallis',
  モーツァルト: 'Mozart',
};
// 並べるための鍵: [0=ABC で並べる / 1=後ろ, 姓, 名前全体]
const compKey = a => {
  const n = surname(a),
    en =
      COMPOSER_EN[n] ||
      (/^[\x20-\x7e\u00c0-\u024f]+$/.test(n) && /[A-Za-z]/.test(n) ? n.replace(/^.*\s(?=\S+$)/, '') : null);
  return en ? [0, en, a || ''] : [1, a || '', a || ''];
};
const compCmp = (a, b) => {
  const x = compKey(a),
    y = compKey(b);
  return x[0] - y[0] || (x[0] ? JA : EN).compare(x[1], y[1]) || EN.compare(x[2], y[2]);
};
/* 曲を探す: 一覧の見出しの虫めがねを押すと入力欄になり、曲名・作曲家 (原語の綴りでも)・曲 id で、どのフォルダの曲も探せる。
   空白で区切った言葉を全部含む曲だけを出す。閉じると元のフォルダに戻る (選んだ曲がほかのフォルダにあれば、そのフォルダへ移る) */
let query = []; // 探している言葉 (探していなければ空)
// 比べるための形: 全角・半角、大文字・小文字、アクセント記号、ひらがな・カタカナ、空白や記号の違いをなくす
const plain = s =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f\s・.,'’"“”「」『』()[\]＝=~〜-]/g, '')
    .replace(/[\u3041-\u3096]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60));
const words = c =>
  (c._find ??= plain([c.H.title, c.H.artist, COMPOSER_EN[surname(c.H.artist)], c.song].filter(Boolean).join(' ')));
const found = c => findable(c) && query.every(q => words(c).includes(q));
// 今の一覧に出す譜面か: キー数の絞り込みと、フォルダ (探しているあいだは、探している言葉)
const listed = c => inKf(c) && (query.length ? found(c) : inFold(c));
function search(text) {
  query = text.split(/\s+/).map(plain).filter(Boolean);
  renderMenu(true);
}
function openFind() {
  sfx('tap');
  $('lsh').classList.add('finding');
  $('find').focus();
}
function closeFind() {
  if (!$('lsh').classList.contains('finding')) return;
  $('lsh').classList.remove('finding');
  $('find').value = '';
  $('find').blur();
  if (query.length && cur()) reveal(cur());
  search('');
}
// 譜面 c を選び、一覧に出るようにする (出ていなければ、フォルダとキー数の絞り込みをその譜面に合わせる)
function reveal(c) {
  omSel = null;
  settings.sel = c.key;
  settings.dp = dOf(c);
  if (!inFold(c))
    settings.folder = c.group == '収録曲' ? FOLDERS.find(([id]) => inFoldId(c, id) && id != 'A')[0] : MINE;
  if (!inKf(c)) settings.kf = c.keys;
  saveS();
}
// 選んでいる曲にしおりを付ける・外す
function markFav() {
  const c = cur();
  if (!c || !c.song || omSel != null) return;
  toggleFav(c);
  sfx('tap');
  renderMenu();
}
const songLen = s => Math.max(...s.charts.map(c => (c._st || (c.notes ? stats(c) : {end: 0})).end || 0));
function sortSongs(songs) {
  const ls = LSORT.includes(settings.ls) ? settings.ls : 'comp+',
    dir = ls.endsWith('-') ? -1 : 1,
    o = s => s.charts[0]._o;
  const tc = (a, b) => (o(a) != null && o(b) != null ? o(a) - o(b) : JA.compare(a.t, b.t));
  const len = new Map(ls.startsWith('len') ? songs.map(s => [s, songLen(s)]) : []);
  songs.sort(
    ls.startsWith('comp')
      ? (a, b) => dir * compCmp(a.a, b.a) || tc(a, b)
      : ls.startsWith('len')
        ? (a, b) => dir * (len.get(a) - len.get(b)) || tc(a, b)
        : (a, b) => dir * tc(a, b),
  );
}
function groupsOf() {
  const groups = [];
  for (const c of charts) {
    if (!listed(c)) continue;
    let g = groups.find(x => x.name == c.group);
    if (!g) groups.push((g = {name: c.group, songs: []}));
    let s = g.songs.find(x => x.t == c.H.title && x.a == c.H.artist);
    if (!s) g.songs.push((s = {t: c.H.title, a: c.H.artist, charts: []}));
    s.charts.push(c);
  }
  for (const g of groups) sortSongs(g.songs);
  for (const g of groups)
    for (const s of g.songs)
      s.charts.sort((a, b) => dOf(a) - dOf(b) || a.keys - b.keys || (+a.H.level || 0) - (+b.H.level || 0));
  // 難易度の列の見出しを押したときは、その難易度のレベル順 (settings.sd: 難易度, settings.sdir: 1 低い順 / -1 高い順)。
  // その難易度がない曲は後ろ、同じレベルは収録順のまま。レベルは列に出している譜面 (同じ難易度ならキー数の多い方) で見る
  if (settings.sd >= 0)
    for (const g of groups) {
      const lv = s => {
        let b = null;
        for (const c of s.charts) if (dOf(c) == settings.sd && (!b || c.keys > b.keys)) b = c;
        return b ? parseFloat(b.H.level) : NaN;
      };
      const k = new Map(g.songs.map((s, i) => [s, [lv(s), i]]));
      g.songs.sort((a, b) => {
        const [x, i] = k.get(a),
          [y, j] = k.get(b),
          nx = isNaN(x),
          ny = isNaN(y);
        return nx - ny || (nx ? 0 : (x - y) * settings.sdir) || i - j;
      });
    }
  // スコアの列の見出しを押したときは、スコア (EX スコアの割合) の順 (settings.ss: 1 低い順 / -1 高い順 / 0 しない)。
  // スコアは列に出している譜面 (今の難易度にいちばん近い譜面) で見る。記録のない曲は 0% として並べる
  // (低い順にすると、まだ遊んでいない曲が先頭に集まる)。同じスコアは今の並びのまま
  if (settings.ss)
    for (const g of groups) {
      const r = new Map(g.songs.map(s => [s, bestOf(nearest(s, settings.dp))?.r || 0]));
      g.songs.sort((a, b) => (r.get(a) - r.get(b)) * settings.ss);
    }
  return groups;
}
// 一覧の下の出典と、手持ちの譜面を読み込むボタン
const credH = () =>
  `<p class="cred">ピアノ音源 <a href="https://archive.org/details/SalamanderGrandPianoV3" target="_blank" rel="noopener">Salamander Grand Piano</a>（Alexander Holm, CC BY 3.0）／ ピアノ以外の楽器 FluidR3_GM（Frank Wen, MIT）<br>楽譜 <a href="https://www.mutopiaproject.org/" target="_blank" rel="noopener">Mutopia Project</a>（一部の曲の譜面は CC BY-SA / CC BY。曲ごとの出典は CREDITS.md）<br>選曲画面の BGM：E. サティ「ジムノペディ 第1番」（1888、パブリックドメイン。原典にもとづき音符を書き起こし）<br><button data-act="bms">${vocab.t.myFiles}を読み込む</button></p>`;
let curSongs = [],
  curGroup = null, // 今出している一覧 (おまかせ選曲が選ぶ範囲)
  curCols = []; // 今出している難易度の列
// keepDp: 行をクリックしたとき (今の難易度の列のまま) / それ以外は選んだ譜面の難易度を次の基準にする
function select(c, keepDp) {
  if (!c) return;
  omSel = null;
  const p = cur(),
    same = p && p.H.title == c.H.title && p.H.artist == c.H.artist;
  if (c != p)
    same
      ? sfx('diff', dOf(c))
      : sfx(
          'move',
          Math.max(
            0,
            curSongs.findIndex(s => s.charts.includes(c)),
          ),
        );
  settings.sel = c.key;
  if (!keepDp) settings.dp = dOf(c);
  saveS();
  syncLink(c);
  renderMenu(true);
  attract();
}
let lastSelKey = '';
/* 選曲画面を描き直す。scroll: 選んだ行が見えるようにスクロールする。
   上から: キー数の絞り込み → フォルダ → (絞り込みで消えた譜面の付け替え) → 下段のオプション → 曲の一覧 → 広い画面の左の情報 */
function renderMenu(scroll) {
  renderKeyFilter();
  renderFolders();
  const groups = groupsOf(),
    sel = keepSelVisible(groups);
  $('play').disabled = $('autob').disabled = !sel;
  $('o-rand').textContent = vocab.rand[settings.rand];
  $('o-gauge').textContent = vocab.gauge[settings.gauge];
  $('o-hs').innerHTML = `${settings.hs.toFixed(2)}<small>${vis().toFixed(2)}s</small>`;
  if (!sel) {
    renderNoSongs();
    placeCanvas();
    return;
  }
  $('dt').hidden = false;
  const g = groups.find(x => x.songs.some(s => s.charts.includes(sel))) || groups[0];
  curSongs = g.songs;
  curGroup = g;
  $('foldn').textContent = foldName(settings.folder);
  const cols = [...new Set(g.songs.flatMap(s => s.charts.map(dOf)))].sort((a, b) => a - b), // 難易度の列
    sd = dOf(sel);
  curCols = cols;
  if (omSel != null && !cols.includes(omSel)) omSel = null; // フォルダ・キー数を変えて列がなくなった
  // おまかせ選曲を選んでいて、そのレベルの譜面がないときは始められない
  if (omSel != null && !omPool(g, omSel, omLevel()).length) $('play').disabled = $('autob').disabled = true;
  // 並べ替えている難易度がこのフォルダ (絞り込み) にない列なら、収録順に戻す
  if (settings.sd >= 0 && !cols.includes(settings.sd)) {
    settings.sd = -1;
    saveS();
  }
  renderListHead(g, cols, sd);
  const row = renderSongRows(g, cols, sel, scroll);
  // 選んだ譜面が変わったときだけ、行と左の情報を動かす (オプションを変えただけでは動かさない)
  if (sel.key != lastSelKey) {
    if (row) row.classList.add('in');
    const dt = $('dt');
    dt.classList.remove('chg');
    void dt.offsetWidth; // アニメーションを最初からやり直す
    dt.classList.add('chg');
  }
  lastSelKey = sel.key;
  $('dt').classList.toggle('om', omSel != null);
  if (omSel != null) renderOmDetail(g);
  else renderDetail(g, sel, sd);
  if (omSel != null) {
    const lv = omLevel();
    // キー数は絞り込みで決めてある (すべてのときは決まっていないので出さない)
    $('pdn').innerHTML =
      (settings.kf == 'all' ? '' : `<span>${settings.kf + vocab.k}</span>`) + `<span>${diffs[omSel].n}</span>`;
    $('plv').textContent = lv == 'all' ? '?' : lv;
  } else {
    $('pdn').innerHTML = `<span>${kOf(sel)}</span><span>${diffs[sd].n}</span>`;
    $('plv').textContent = lvN(sel);
  }
  placeCanvas();
}
// キー数の絞り込みのボタン (収録されているキー数が 2 種類以上のときだけ)
function renderKeyFilter() {
  const kl = [...new Set(charts.map(c => c.keys))].sort((a, b) => b - a);
  if (settings.kf != 'all' && !kl.includes(settings.kf)) settings.kf = 'all';
  $('kf').hidden = kl.length < 2;
  $('menu').dataset.kf = settings.kf;
  $('kf').innerHTML =
    `<button class="all" data-kf="all" aria-pressed="${settings.kf == 'all'}">${vocab.t.all}<i class="kh" aria-hidden="true">0</i></button><div class="kn"><span class="lb" aria-hidden="true">${vocab.t.keys}</span>` +
    kl
      .map(k => `<button data-kf="${k}" aria-pressed="${settings.kf == k}" aria-label="${k}KEY">${k}</button>`)
      .join('') +
    '</div>';
}
// フォルダの選択肢。選んでいたフォルダが無くなっていたら A-I (なければ最初のフォルダ) に
function renderFolders() {
  const fl = foldList();
  if (fl.length && !fl.some(f => f[0] == settings.folder)) {
    settings.folder = (fl.find(f => f[0] == 'A-I') || fl[0])[0];
    saveS();
  }
  $('folds').innerHTML = fl
    .map(
      ([id]) => `<option value="${esc(id)}"${id == settings.folder ? ' selected' : ''}>${esc(foldName(id))}</option>`,
    )
    .join('');
  $('folds').disabled = fl.length < 2;
  $('fold').classList.toggle('dis', fl.length < 2);
}
// 選んでいた譜面が絞り込みで消えたら、同じ曲の残っている譜面 (なければ先頭の曲) に移す。選んでいる譜面を返す
function keepSelVisible(groups) {
  let sel = cur();
  if (sel && !listed(sel)) {
    const s = groups.flatMap(g => g.songs).find(s => s.t == sel.H.title && s.a == sel.H.artist) || groups[0]?.songs[0];
    sel = s ? nearest(s, settings.dp) : null;
    if (sel) {
      settings.sel = sel.key;
      saveS();
      syncLink(sel);
      attract();
    }
  }
  return sel;
}
// 選べる譜面がないとき (読み込み中・絞り込みで 0 曲)
function renderNoSongs() {
  $('songs').innerHTML =
    `<p class="msg">${esc(loadMsg || (query.length ? '見つかりません' : '譜面を読み込み中…'))}</p>` + credH();
  $('cnt').textContent = '';
  $('colh').innerHTML = '';
  $('dt').hidden = true;
  $('foldn').textContent = '—';
  $('pdn').textContent = $('plv').textContent = '';
}
// 一覧の見出し: 曲数と並び順 (押すと並びを切り替える)、難易度の列 (押すとその難易度のレベル順)
function renderListHead(g, cols, sd) {
  const arw = settings.sdir > 0 ? '↑' : '↓';
  $('cnt').disabled = false;
  $('cnt').innerHTML =
    vocab.t.songs(g.songs.length) +
    (settings.sd >= 0
      ? `<span class="srt">${diffs[settings.sd].s} level ${arw}</span>`
      : settings.ss
        ? `<span class="srt">score ${settings.ss > 0 ? '↑' : '↓'}</span>`
        : `<span class="srt">${LSN[settings.ls] || LSN['comp+']}</span>`);
  $('cnt').setAttribute(
    'aria-label',
    settings.sd >= 0
      ? `${diffs[settings.sd].r} のレベル順（${settings.sdir > 0 ? '低い順' : '高い順'}）。押すと曲の並びに戻す`
      : settings.ss
        ? `スコア順（${settings.ss > 0 ? '低い順' : '高い順'}）。押すと曲の並びに戻す`
        : `${g.songs.length} 曲（${LSR[settings.ls] || LSR['comp+']}）。押すと並びを切り替える`,
  );
  // スコアの列 (広い画面の各行の右にある自己ベスト) の見出し: 押すとスコア順。同じ見出しをもう一度押すと低い順⇄高い順
  $('colh').innerHTML =
    `<button class="hc hsc${settings.ss ? ' on' : ''}" data-ss="1" aria-label="スコア順に並べる" aria-pressed="${!!settings.ss}">score${settings.ss ? `<small aria-hidden="true">${settings.ss > 0 ? '↑' : '↓'}</small>` : ''}</button>` +
    cols
      .map(
        d =>
          `<button class="hc${d == sd ? ' on' : ''}" data-d="${d}" style="--dc:var(--d${d})" aria-label="${diffs[d].r}（レベル順に並べる）" aria-pressed="${d == sd}">${diffs[d].s}${settings.sd == d ? `<small aria-hidden="true">${arw}</small>` : ''}</button>`,
      )
      .join('');
}
// 曲の一覧。選んでいる行を返す
function renderSongRows(g, cols, sel, scroll) {
  const focused = $('songs').contains(document.activeElement);
  $('songs').innerHTML = omRowHTML(g, cols) + g.songs.map(s => songRowHTML(s, cols, sel)).join('') + credH();
  showRate('srate', sel);
  const row = $('songs').querySelector('.sr.on');
  if (row) {
    if (scroll) row.scrollIntoView({block: 'nearest'});
    if (focused) row.querySelector('.rm').focus({preventScroll: true});
  }
  return row;
}
/* おまかせ選曲: 一覧の先頭の行。難易度の列を押すとこの行を選んだ状態になり (一覧は動かさない)、
   そのまま演奏を始めると、今の一覧 (フォルダ・キー数で絞り込んだもの) からその難易度の譜面を裏で 1 つ選んで始める (omResolve)。
   まだ遊んでいない譜面 (記録がない) を優先し、前に選んでいた譜面は避ける。
   行の中の − / ＋ でレベルを決められる (settings.omLv: 'all' か レベルの数)。列には決めたレベルを出し、「すべて」のときだけ「?」。
   そのレベルの譜面がない列は「–」。レベルは、譜面を演奏し始めるたびにその譜面のレベルに合わせる (omFollow) */
let omSel = null; // おまかせ選曲で選んでいる難易度 (選んでいなければ null)
const omLevelOf = c => parseInt(c.H.level, 10); // 数でないレベルは NaN (レベルを決めたときは選ばない)
// 一覧にあるレベルの最小と最大
function omRange(g) {
  const lv = g.songs.flatMap(s => s.charts.map(omLevelOf)).filter(v => v > 0);
  return lv.length ? [Math.min(...lv), Math.max(...lv)] : [1, 1];
}
const omLevel = () => (settings.omLv > 0 ? +settings.omLv : 'all');
// 難易度 d・レベル lv で選べる譜面
const omPool = (g, d, lv) =>
  g.songs.flatMap(s => s.charts).filter(c => dOf(c) == d && (lv == 'all' || omLevelOf(c) == lv));
/* 行: 曲の行と同じく、行のどこを押しても今の難易度のまま選べる (選んでいないときは行の左側が 1 つのボタン)。
   レベルの − / ＋ は行を選んでいるときだけ押せる (選んでいないときは見せるだけ) */
function omRowHTML(g, cols) {
  const lv = omLevel(),
    [, max] = omRange(g),
    on = omSel != null,
    step = (k, off) =>
      on
        ? `<button class="omb" data-oml="${k}" aria-label="${vocab.t.omLv}を${k > 0 ? '上げる' : '下げる'}"${off ? ' disabled' : ''}>${k > 0 ? '＋' : '−'}</button>`
        : `<span class="omb off" aria-hidden="true">${k > 0 ? '＋' : '−'}</span>`,
    head =
      `<span class="tt"><b>${vocab.t.om}</b><small class="oml">${vocab.t.omLv}${step(-1, lv == 'all')}` +
      `<b aria-live="polite">${lv == 'all' ? '?' : lv}</b>${step(1, lv != 'all' && lv >= max)}</small></span>` +
      '<span class="lm"></span><span class="dj"></span>';
  return (
    `<div class="sr om${on ? ' on' : ''}"><i class="lp" aria-hidden="true"></i>` +
    (on ? `<div class="rm">${head}</div>` : `<button class="rm" data-omrow="1">${head}</button>`) +
    cols
      .map(d =>
        omPool(g, d, lv).length
          ? `<button class="cl${d == omSel ? ' a' : ''}" data-om="${d}" style="--dc:var(--d${d})" aria-pressed="${d == omSel}" aria-label="${vocab.t.om}（${diffs[d].r}${lv == 'all' ? '' : ` ${vocab.t.omLv} ${lv}`}）"><span>${lv == 'all' ? '?' : lv}</span></button>`
          : '<span class="cl x" aria-hidden="true">–</span>',
      )
      .join('') +
    '</div>'
  );
}
// − / ＋: 「?」(すべて) ⇄ 一覧のいちばん低いレベル … いちばん高いレベル
function omStep(k) {
  if (!curGroup) return;
  const [min, max] = omRange(curGroup),
    lv = omLevel();
  settings.omLv = lv == 'all' ? (k > 0 ? min : 'all') : lv + k < min ? 'all' : Math.min(max, lv + k);
  // 選んでいる難易度にそのレベルの譜面がなければ、いちばん近い難易度へ移る
  if (omSel != null && !omPool(curGroup, omSel, omLevel()).length) omSel = omColNear(omSel) ?? omSel;
  sfx('tap');
  saveS();
  renderMenu();
}
// おまかせ選曲の難易度 d を選ぶ (一覧は動かさない)
function omChoose(d) {
  if (d == null) return;
  sfx(omSel == null ? 'move' : 'diff', omSel == null ? 0 : d);
  omSel = d;
  settings.dp = d;
  saveS();
  renderMenu();
}
// 選べる譜面がある難易度の列 (今の難易度に近い順に探す)
function omColNear(d) {
  const ok = curCols.filter(x => curGroup && omPool(curGroup, x, omLevel()).length);
  return ok.length ? ok.reduce((a, x) => (Math.abs(x - d) < Math.abs(a - d) ? x : a)) : null;
}
// 演奏を始める前に呼ぶ: おまかせ選曲を選んでいたら、譜面を 1 つ選んで settings.sel にする (画面は描き直さない)
function omResolve() {
  if (omSel == null || !curGroup) return;
  const pool = omPool(curGroup, omSel, omLevel()),
    others = pool.length > 1 ? pool.filter(c => c != cur()) : pool,
    fresh = others.filter(c => !bests[c.key]),
    from = fresh.length ? fresh : others;
  if (!from.length) return;
  const c = from[Math.floor(Math.random() * from.length)];
  settings.sel = c.key;
  saveS();
  syncLink(c);
}
// 譜面を演奏し始めたら、おまかせ選曲のレベルをその譜面のレベルに合わせる (どう選んだ譜面でも)
function omFollow(c) {
  const lv = omLevelOf(c);
  if (lv > 0) {
    settings.omLv = lv;
    saveS();
  }
}
/* 1 曲の行: ランプ、曲名 (選んでいる行は記録と譜面の数字も)、難易度の列ごとの譜面。
   行が表す譜面 rc は、選んでいる行なら選んでいる譜面、ほかの行は今の難易度にいちばん近い譜面 */
function songRowHTML(s, cols, sel) {
  const on = omSel == null && s.charts.includes(sel),
    rc = on ? sel : nearest(s, settings.dp),
    b = bestOf(rc),
    lamp = b ? b.lamp : 0,
    by = {}; // 難易度の列 → その列に出す譜面 (同じ難易度が何鍵もあれば、rc か、好みの鍵数のもの)
  for (const c of s.charts) {
    const d = dOf(c);
    if (!by[d] || c == rc || (by[d] != rc && kPref(c) > kPref(by[d]))) by[d] = c;
  }
  const fav = isFav(rc);
  let h = `<div class="sr${on ? ' on' : ''}${b && b.ex ? ' scored' : ''}${fav ? ' fv' : ''}"><i class="lp l${lamp}" aria-hidden="true"></i><button class="rm" data-k="${esc(rc.key)}"${on ? ' aria-current="true"' : ''}><span class="tt"><b>${esc(s.t || '（無題）')}</b><small>${esc(s.a)}</small>`;
  if (on) {
    const st = stats(rc);
    h += `<span class="meta">${vocab.lampS[lamp]}${b && b.ex ? `<em>${b.dj}</em>${vocab.grade ? `<i>${rate(b)}</i>` : ''}` : ''}<i>${[kOf(rc), mmss(st.end), 'BPM ' + st.bpm, st.n + ' ' + vocab.t.notes, ...(rc.song ? [playsMark(rc.song)] : [])].map((x, i, a) => `<span class="mi">${x}${i < a.length - 1 ? ' ·' : ''}</span>`).join(' ')}</i></span>`;
  }
  h += `</span><span class="lm" style="color:${LCOL[lamp]}">${vocab.lampS[lamp]}</span><span class="dj">${b && b.ex ? `${b.dj}${vocab.grade ? `<small>${rate(b)}</small>` : ''}` : ''}</span></button>`;
  // しおり: 選んでいる行では付け外しのボタン、ほかの行では付いている印だけ (CSS の .fv)
  if (on && rc.song)
    h += `<button class="fav" data-fav="1" aria-pressed="${fav}" aria-label="${vocab.t.fav}"><svg width="14" height="22" viewBox="0 0 14 22" aria-hidden="true"><path d="M1-2h12v22l-6-5-6 5z"/></svg></button>`;
  return (
    h +
    cols
      .map(d => {
        const c = by[d];
        return c
          ? `<button class="cl${c == rc ? ' a' : ''}" data-k="${esc(c.key)}" style="--dc:var(--d${d})" aria-label="${diffs[d].r} ${esc(lvl(c))} ${kName(c)}"><small>${kOf(c)}</small>${lvH(c)}</button>`
          : '<span class="cl x" aria-hidden="true">–</span>';
      })
      .join('') +
    '</div>' +
    (on && unreadable.has(rc.key)
      ? '<p class="msg">譜面を読み込めませんでした。もう一度押すと読み直します。</p>'
      : '') +
    (on && DEV ? '<div class="rate sm" id="srate" hidden></div>' : '')
  );
}
// 広い画面の左側 (おまかせ選曲を選んでいるとき): 譜面はまだ決まっていないので、難易度とレベルだけを出す
function renderOmDetail(g) {
  const lv = omLevel();
  $('dt').style.setProperty('--dc', `var(--d${omSel})`);
  $('dgen').textContent = g.name;
  $('dpos').textContent = '';
  $('dtt').textContent = vocab.t.om;
  $('dar').textContent = $('dsub').textContent = $('dkey').textContent = $('dlen').textContent = '';
  showRate('drate', null);
  $('dnm').innerHTML =
    diffs[omSel].n == diffs[omSel].r
      ? esc(diffs[omSel].n)
      : `<span class="dyn">${esc(diffs[omSel].n)}</span>　${esc(diffs[omSel].r)}`;
  $('dlv').textContent = lv == 'all' ? '?' : lv;
  $('dtbl').innerHTML = $('dsel').innerHTML = $('dhist').innerHTML = $('dpb').innerHTML = '';
  fitTitles();
}
// 広い画面の左側: 選んだ譜面の情報 (曲名、難易度、数字の表、同じ曲の譜面、ノーツの分布、自己ベスト)
function renderDetail(g, sel, sd) {
  const st = stats(sel),
    b = bestOf(sel),
    lamp = b ? b.lamp : 0,
    si = g.songs.findIndex(s => s.charts.includes(sel));
  $('dt').style.setProperty('--dc', `var(--d${sd})`);
  $('dgen').textContent = g.name;
  // 上の行の右: 曲のプレイ回数 (収録曲だけ) と、フォルダの中の位置
  $('dpos').textContent =
    (sel.song ? playsMark(sel.song) + '　' : '') +
    String(si + 1).padStart(2, '0') +
    ' / ' +
    String(g.songs.length).padStart(2, '0');
  $('dtt').textContent = sel.H.title || '（無題）';
  $('dar').textContent = sel.H.artist || '';
  $('dsub').textContent = subOf(sel);
  showRate('drate', sel);
  $('dnm').innerHTML =
    diffs[sd].n == diffs[sd].r ? esc(diffs[sd].n) : `<span class="dyn">${esc(diffs[sd].n)}</span>　${esc(diffs[sd].r)}`;
  $('dlv').innerHTML = (sel.H.diff == 5 ? '<i>★</i>' : '') + esc(sel.H.level || '?');
  $('dkey').textContent = kName(sel);
  $('dtbl').innerHTML = [
    st.bpm,
    st.n,
    Math.round(st.total),
    vocab.rank[sel.H.rank] ?? vocab.rank[2],
    mmss(st.end),
    st.avg.toFixed(1),
    st.peak,
    st.ln || '—',
  ]
    .map((v, i) => [vocab.tbl[i], v])
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
    .join('');
  $('dsel').innerHTML = g.songs[si].charts
    .map(
      c =>
        `<button data-k="${esc(c.key)}" style="--dc:var(--d${dOf(c)})" aria-pressed="${c == sel}"><span>${diffs[dOf(c)].n}</span><b>${lvH(c)}<i>${kOf(c)}</i></b></button>`,
    )
    .join('');
  $('dlen').textContent = mmss(st.end);
  fitTitles();
  $('dhist').innerHTML = st.bins
    .map(
      (v, i) =>
        `<i${v / st.bmax > 0.8 ? ' class="pk"' : ''} style="height:${((v / st.bmax) * 100).toFixed(1)}%;animation-delay:${i * 7}ms"></i>`,
    )
    .join('');
  $('dpb').innerHTML =
    `<span class="lb">${vocab.t.pb}</span>` +
    [
      [vocab.t.lampT, `<dd class="ln" style="color:${LCOL[lamp]}"><i class="lp l${lamp}"></i>${vocab.lamp[lamp]}</dd>`],
      ...(vocab.grade ? [[vocab.t.dj, `<dd>${b ? b.dj : '—'}</dd>`]] : []),
      [vocab.t.ex, `<dd>${b ? b.ex : 0}<small>/ ${maxEx(sel)}</small></dd>`],
      [vocab.t.rateT, `<dd>${rate(b)}</dd>`],
    ]
      .map(([k, v]) => `<div><dt>${k}</dt>${v}</div>`)
      .join('');
}
// 広い画面の選曲中だけ、キャンバスを左のプレビュー枠に入れる (レーンは枠の幅に収まるよう layout が縮める)
const wideMQ = matchMedia('(min-width:900px) and (min-aspect-ratio:1/1)');
function placeCanvas() {
  const pv = wideMQ.matches && !$('menu').hidden && game.mode == 'menu',
    host = pv ? $('pv') : $('app');
  if (canvas.parentNode !== host) host.insertBefore(canvas, host.firstChild);
}

// ↑↓: 一覧の先頭のおまかせ選曲の行も 1 行として、上下に移る (端から端へ回る)
function moveSong(k) {
  const n = curSongs.length;
  if (!n) return;
  const i = omSel != null ? -1 : curSongs.findIndex(s => s.charts.includes(cur()));
  const j = ((i + 1 + k + n + 1) % (n + 1)) - 1; // -1 はおまかせ選曲の行
  const d = j < 0 ? omColNear(settings.dp) : null;
  if (d != null) omChoose(d);
  else select(nearest(curSongs[j < 0 ? (k > 0 ? 0 : n - 1) : j], settings.dp), true); // 選べる列がなければ飛ばす
}
function moveDiff(k) {
  if (omSel != null) {
    const ok = curCols.filter(x => curGroup && omPool(curGroup, x, omLevel()).length),
      d = ok[ok.indexOf(omSel) + k];
    if (d != null) omChoose(d);
    return;
  }
  const s = curSongs.find(s => s.charts.includes(cur()));
  if (!s) return;
  const c = s.charts[s.charts.indexOf(cur()) + k];
  if (c) select(c);
}

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initMenu() {
  if (DEV) initRatingButtons();
  wideMQ.addEventListener('change', placeCanvas);
  initSongList();
  initMenuOptions();
}
// 曲の一覧のまわり: キー数の絞り込み、行と難易度の列、列の見出し、曲数 (並びの切り替え)、左の譜面の選択、フォルダ
function initSongList() {
  $('kf').addEventListener('click', e => {
    const b = e.target.closest('[data-kf]');
    if (!b) return;
    const v = b.dataset.kf;
    settings.kf = v == 'all' ? 'all' : +v;
    settings.kfPicked = true;
    sfx('tap', [...$('kf').querySelectorAll('button')].indexOf(b));
    saveS();
    renderMenu(true);
  });
  $('songs').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act == 'bms') {
      openSet('bms');
      return;
    }
    if (b.dataset.fav) {
      markFav();
      return;
    }
    if (b.dataset.om) {
      omChoose(+b.dataset.om);
      return;
    }
    if (b.dataset.omrow) {
      omChoose(omColNear(settings.dp)); // 今の難易度 (なければいちばん近い難易度) のまま選ぶ
      return;
    }
    if (b.dataset.oml) {
      omStep(+b.dataset.oml);
      return;
    }
    const c = charts.find(x => x.key == b.dataset.k);
    if (c) select(c, b.classList.contains('rm'));
  });
  // 列の見出し: その難易度に切り替えて、レベル順に並べる。同じ見出しをもう一度押すと低い順⇄高い順
  $('colh').addEventListener('click', e => {
    if (e.target.closest('[data-ss]')) {
      settings.ss = settings.ss > 0 ? -1 : 1;
      settings.sd = -1;
      sfx('tap');
      saveS();
      renderMenu(true);
      return;
    }
    const b = e.target.closest('[data-d]');
    if (!b) return;
    settings.ss = 0;
    const d = +b.dataset.d;
    if (settings.sd === d) settings.sdir = -settings.sdir;
    else {
      settings.sd = d;
      settings.sdir = 1;
    }
    settings.dp = d;
    const s = curSongs.find(s => s.charts.includes(cur())),
      c = s ? nearest(s, settings.dp) : cur();
    if (c == cur()) sfx('tap', d);
    select(c, true);
  });
  $('cnt').addEventListener('click', () => {
    if (settings.sd >= 0) settings.sd = -1;
    else if (settings.ss) settings.ss = 0;
    else {
      settings.ls = LSORT[(LSORT.indexOf(settings.ls) + 1) % LSORT.length];
      settings.lsPicked = true;
    }
    sfx('tap');
    saveS();
    renderMenu(true);
  });
  $('dsel').addEventListener('click', e => {
    const b = e.target.closest('[data-k]');
    if (b) select(charts.find(x => x.key == b.dataset.k));
  });
  $('findb').onclick = openFind;
  $('findx').onclick = closeFind;
  let wait = 0;
  $('find').addEventListener('input', e => {
    clearTimeout(wait);
    wait = setTimeout(() => search(e.target.value), 150);
  });
  // Enter・↓ で一覧へ (そのあとは曲の一覧のキー操作)、Esc でやめる。変換の途中のキーは文字の入力のもの
  $('find').addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.code == 'Escape') closeFind();
    else if (e.code == 'Enter' || e.code == 'NumpadEnter' || e.code == 'ArrowDown') $('find').blur();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  $('folds').onchange = e => {
    query = [];
    closeFind();
    settings.folder = e.target.value;
    settings.sd = -1;
    sfx('tap');
    saveS();
    renderMenu(true);
    attract();
    e.target.blur();
  };
}
// 下段: オプション (ランダム・ゲージは押すたびに次へ、ほかは調整のパネルか設定を開く) と、キーの案内
function initMenuOptions() {
  document.querySelector('.opts').addEventListener('click', e => {
    const b = e.target.closest('[data-o]');
    if (!b) return;
    const o = b.dataset.o;
    if (o == 'rand' || o == 'gauge') {
      const ks = Object.keys(o == 'rand' ? RN : GT),
        i = (ks.indexOf(settings[o]) + 1) % ks.length;
      settings[o] = ks[i];
      sfx('tap', i);
      applyOpt(o);
      b.classList.remove('tick');
      void b.offsetWidth;
      b.classList.add('tick');
      return;
    }
    if (o == 'set') {
      openSet('play');
      return;
    }
    sfx('open');
    openAdj(ADJ.indexOf(o), 'menu');
  });
  // 下段のキーの案内は、押してもそのキーと同じに動く (マウスで操作できるように)
  $('keys').addEventListener('click', e => {
    const b = e.target.closest('[data-key]');
    if (!b || !charts.length) return;
    const k = b.dataset.key;
    if (k == 'up' || k == 'down') moveSong(k == 'down' ? 1 : -1);
    else if (k == 'left' || k == 'right') moveDiff(k == 'right' ? 1 : -1);
    else $(k == 'play' ? 'play' : 'autob').click();
  });
}
/* テスターの評価のボタン (開発者モードだけ): 押すと +1、右クリック・横にはじくと -1。
   サーバの集計 (ほかのテスターの票も) を 30 秒ごとに読み直してボタンの数字に出す */
function initRatingButtons() {
  if (RATE_API)
    setInterval(() => {
      if (!document.hidden && game.mode != 'play') loadSum().then(() => refreshRates());
    }, 30000);
  document.addEventListener(
    'click',
    e => {
      const b = e.target.closest('.rate [data-r]');
      if (!b) return;
      e.stopPropagation();
      if (Date.now() - flicked < 400) return;
      vote(b, 1);
    },
    true,
  );
  document.addEventListener(
    'contextmenu',
    e => {
      const b = e.target.closest && e.target.closest('.rate [data-r]');
      if (!b) return;
      e.preventDefault();
      vote(b, -1);
    },
    true,
  );
  document.addEventListener(
    'pointerdown',
    e => {
      const b = e.target.closest && e.target.closest('.rate [data-r]');
      if (!b) return;
      b.classList.add('dn');
      fl = e.button == 0 ? {b, x: e.clientX, y: e.clientY, t: Date.now()} : null;
    },
    true,
  );
  document.addEventListener(
    'pointerup',
    e => {
      for (const x of document.querySelectorAll('.rate .dn')) x.classList.remove('dn');
      if (fl) {
        const dx = e.clientX - fl.x,
          dy = e.clientY - fl.y;
        if (Math.abs(dx) >= 28 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - fl.t < 600) {
          flicked = Date.now();
          vote(fl.b, -1);
        }
      }
      fl = null;
    },
    true,
  );
  document.addEventListener(
    'pointercancel',
    () => {
      fl = null;
      for (const x of document.querySelectorAll('.rate .dn')) x.classList.remove('dn');
    },
    true,
  );
}
