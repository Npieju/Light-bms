// 設定。
import {$, esc, VIEW, settings, saveS} from './core.js';
import {SKINS} from './skins.js';
import {GT} from './rules.js';
import {vocab, applySkin} from './words.js';
import {bgmUpdate, sfx, unlockAudio} from './audio.js';
import {charts, bmsMsg, clearImported, importFiles} from './library.js';
import {DEV, RATE_API, RQ, sendRates, renderMenu, placeCanvas} from './menu.js';
import {game} from './game.js';
import {viewW, wOf, layout} from './render.js';
import {attract, renderPause, start} from './screens.js';
import {renderHelp} from './help.js';
import {midiSupported, midiNames, startMidi, stopMidi} from './midi.js';
import {KEY_COUNTS, laneKeys, keyName, addLaneKey, removeLaneKey, resetKeys, isEdited, refusedKey} from './keymap.js';
export {
  RN,
  vis,
  OPTS,
  renderSet,
  applyOpt,
  setKey,
  openSet,
  closeSet,
  ADJ,
  ai,
  openAdj,
  closeAdj,
  setAdj,
  closeIntro,
  openHelp,
  closeHelp,
  keyCapture,
  keysChanged,
  initSettings,
};

const RN = {off: 'OFF', mirror: 'MIRROR', random: 'RANDOM', rran: 'R-RANDOM', sran: 'S-RANDOM'};
const vis = () => ((1 - settings.sud / 100) * 2.4) / settings.hs;
const OPTS = [
  {
    t: 'play',
    id: 'rand',
    get n() {
      return vocab.t.randN;
    },
    get seg() {
      return Object.keys(RN).map(k => [k, vocab.rand[k]]);
    },
  },
  {
    t: 'play',
    id: 'gauge',
    get n() {
      return vocab.t.gaugeN;
    },
    get seg() {
      return Object.keys(GT).map(k => [k, vocab.gauge[k]]);
    },
  },
  {
    t: 'play',
    id: 'hs',
    get n() {
      return vocab.t.hsN;
    },
    min: 0.5,
    max: 10,
    step: 0.25,
    f: v => `${v.toFixed(2)}（見える時間 ${vis().toFixed(2)} 秒）`,
  },
  {
    t: 'detail',
    id: 'scroll',
    n: 'スクロール',
    seg: [
      ['bpm', 'BPM に合わせる'],
      ['const', '一定の速さ'],
    ],
  },
  {
    t: 'detail',
    id: 'bpmBase',
    n: '速さの基準の BPM',
    seg: [
      ['start', '最初'],
      ['main', 'メイン'], // ノーツがいちばん多い BPM (bms.js の baseBpm)
      ['end', '最後'],
    ],
  },
  {
    t: 'detail',
    id: 'off',
    n: '判定タイミング',
    min: -200,
    max: 200,
    step: 1,
    f: v => (v > 0 ? '+' : '') + v + ' ms',
    note: '叩くのが遅れて SLOW が多いときは ＋ に',
  },
  {t: 'detail', id: 'asc', n: 'オートスクラッチ', tog: 1},
  {t: 'other', id: 'bgm', n: '選曲画面の BGM（ジムノペディ）', tog: 1},
  {t: 'other', id: 'sfx', n: '操作の効果音', tog: 1},
  {
    t: 'view',
    id: 'pos',
    n: 'レーンの横位置',
    min: 0,
    max: 100,
    step: 1,
    f: v => (v < 34 ? '左寄り ' + v : v > 66 ? '右寄り ' + v : '中央 ' + v),
  },
  {
    t: 'view',
    id: 'side',
    n: 'スクラッチの位置',
    seg: [
      ['L', '左（1P）'],
      ['R', '右（2P）'],
    ],
  },
  {t: 'view', id: 'ww', n: '白鍵の幅', min: 20, max: 200, step: 1, f: v => v + ' px'},
  {t: 'view', id: 'bw', n: '黒鍵の幅', min: 20, max: 200, step: 1, f: v => v + ' px'},
  {t: 'view', id: 'ww4', n: '4鍵のレーンの幅', min: 20, max: 200, step: 1, f: v => v + ' px'},
  {t: 'view', id: 'sw', n: 'スクラッチの幅', min: 24, max: 260, step: 1, f: v => v + ' px'},
  {t: 'view', id: 'gap', n: 'レーンの間隔', min: 0, max: 16, step: 1, f: v => v + ' px'},
  {t: 'view', id: 'kh', n: '鍵盤の高さ', min: 5, max: 40, step: 1, f: v => v + ' %'},
  {t: 'view', id: 'lift', n: 'LIFT（判定ラインを上げる）', min: 0, max: 50, step: 1, f: v => v + ' %'},
  {
    t: 'play',
    id: 'sud',
    get n() {
      return vocab.t.sudN;
    },
    min: 0,
    max: 80,
    step: 1,
    f: v => v + ' %',
  },
  {t: 'view', id: 'nh', n: 'ノーツの太さ', min: 4, max: 40, step: 1, f: v => v + ' px'},
  {t: 'view', id: 'jy', n: '判定表示の高さ', min: 10, max: 95, step: 1, f: v => v + ' %'},
  {t: 'view', id: 'dim', n: 'レーンの暗さ', min: 0, max: 100, step: 1, f: v => v + ' %'},
  {t: 'view', id: 'beam', n: 'キービーム', tog: 1},
  {t: 'view', id: 'fs', n: 'FAST / SLOW 表示', tog: 1},
  {t: 'view', id: 'klab', n: 'キーボードのキー名を表示', tog: 1},
];
const SKIN_OPT = {t: 'skin', id: 'skin', n: 'スキン', seg: Object.entries(SKINS).map(([k, v]) => [k, v.n])};
let tab = 'play';
function optHTML(o) {
  const v = settings[o.id];
  if (o.seg)
    return `<div class="o"><div><span>${o.n}</span></div><div class="seg">${o.seg.map(([k, n]) => `<button data-id="${o.id}" data-v="${k}" aria-pressed="${v == k}">${n}</button>`).join('')}</div></div>`;
  if (o.tog)
    return `<div class="o t"><span>${o.n}</span><button class="sw" data-id="${o.id}" aria-pressed="${!!v}" aria-label="${o.n}"></button></div>`;
  return `<div class="o"><div><label for="o-${o.id}">${o.n}</label><b id="v-${o.id}">${o.f(v)}</b></div><input type="range" id="o-${o.id}" data-id="${o.id}" min="${o.min}" max="${o.max}" step="${o.step}" value="${v}">${o.note ? `<small>${o.note}</small>` : ''}</div>`;
}
const valText = o =>
  o.seg
    ? (o.seg.find(([k]) => k == settings[o.id])?.[1] ?? '')
    : o.tog
      ? settings[o.id]
        ? 'ON'
        : 'OFF'
      : o.f(settings[o.id]).replace(/（.*）/, '');
function renderSet() {
  for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.t == tab);
  let h = OPTS.filter(o => o.t == tab)
    .map(optHTML)
    .join('');
  if (tab == 'other') {
    h =
      optHTML(SKIN_OPT) +
      h +
      (!DEV
        ? ''
        : `<div class="o"><div><span>テスター（再生の品質の評価）</span><b>送信待ち ${RQ.length} 票</b></div><small>${RATE_API ? `送信先 ${esc(RATE_API)}` : 'サーバ未設定（票はこの端末に保存。?api=URL で指定）'}</small></div><div class="o"><div><label for="tname">名前（任意）</label></div><input id="tname" maxlength="40" value="${esc(settings.tname || '')}" placeholder="票と一緒に送る名前"></div><div class="btns"><button class="btn sm" data-act="rsend">いま送る</button></div>`);
  }
  // 演奏詳細: 演奏のこまかな設定と、レーン・表示の調整 (速さと上を隠すは「演奏」にあるので除く)
  if (tab == 'detail')
    h +=
      `<button class="btn pri" data-act="adj">画面を見ながら調整する</button><p class="note">項目を選ぶと設定画面が閉じて、レーン全体を見ながら小さなパネルで 1 項目ずつ変えられます。</p>` +
      ADJ.map((id, i) => {
        if (id == 'hs' || id == 'sud') return '';
        const o = OPTS.find(x => x.id == id);
        return `<button class="vl" data-adj="${i}"><span>${o.n}</span><b>${esc(valText(o))}</b></button>`;
      }).join('') +
      `<div class="btns"><button class="btn sm" data-act="fit">画面幅に合わせる</button><button class="btn sm" data-act="reset">表示を初期値に戻す</button></div>`;
  if (tab == 'keys') h = keysTabHTML();
  if (tab == 'bms')
    h = `<p class="note">${vocab.t.pickFiles}を、キー音（wav / ogg / mp3）と一緒に選んでください。読み込んだ曲はページを閉じると消えます。</p><div class="btns"><button class="btn sm" data-act="fi">ファイルを選ぶ</button><button class="btn sm" data-act="fd">フォルダを選ぶ</button>${charts.some(c => c.group != '収録曲') ? '<button class="btn sm" data-act="clr">読み込んだ曲を消す</button>' : ''}</div><p class="note" role="status">${esc(bmsMsg)}</p><p class="note">対応: 4KEY / 5KEY / 7KEY / 9KEY（PMS）/ スクラッチ、BPM 変化、STOP、ロングノーツ（#LNTYPE 1, #LNOBJ）、#RANDOM。</p>`;
  $('sbody').innerHTML = h;
  markSet();
}
/* キー (キーコンフィグ): キー数を選び、レーンごとに割り当てたキーを出す。＋ を押してからキーを押すと足し、キーを押すと外す。
   1 つのレーンに何個でも割り当てられる。ほかのレーンにあったキーは、そのレーンから移る。初期値に戻す・試し弾き (前奏曲 第7番) */
let kmN = 0, // 編集しているキー数
  kmCap = null, // キーを待っているレーン (待っていなければ null)
  kmMsg = '';
const TRY_SONG = 'cprelude7'; // 試し弾きの曲: ショパン 前奏曲 第7番 (短くて易しい)
// 試し弾きの譜面: その曲の、キー数 n の譜面でいちばん易しいもの
const tryChart = n =>
  charts
    .filter(c => c.song == TRY_SONG && c.keys == n)
    .sort((a, b) => (a.H.diff || 0) - (b.H.diff || 0) || (+a.H.level || 0) - (+b.H.level || 0))[0];
function keysTabHTML() {
  if (!KEY_COUNTS.includes(kmN)) kmN = KEY_COUNTS.includes(game.ch?.keys) ? game.ch.keys : 7;
  const m = laneKeys(kmN),
    lanes = Object.keys(m)
      .map(Number)
      .sort((a, b) => a - b),
    lane = l =>
      `<div class="o km"><span class="kl">${l == 0 ? 'スクラッチ' : kmN == 14 ? (l <= 7 ? '左 ' + l : '右 ' + (l - 7)) : l}</span><span class="kks">` +
      m[l]
        .map(
          code =>
            `<button class="kk" data-kmrm="${esc(code)}" data-l="${l}" aria-label="${esc(keyName(code))} を外す">${esc(keyName(code))}<i aria-hidden="true">×</i></button>`,
        )
        .join('') +
      `<button class="kk add${kmCap === l ? ' on' : ''}" data-kmadd="${l}" aria-label="キーを足す">${kmCap === l ? 'キーを押す' : '＋'}</button></span></div>`;
  return (
    `<div class="o"><div><span>キー数</span></div><div class="seg kmn">${KEY_COUNTS.map(n => `<button data-km="${n}" aria-pressed="${n == kmN}">${n}</button>`).join('')}</div></div>` +
    lanes.map(lane).join('') +
    (midiSupported()
      ? `<div class="o t"><span>MIDI キーボード　<small>${esc(midiNames().join('、'))}</small></span><button class="sw" data-act="kmmidi" aria-pressed="${!!settings.midi}" aria-label="MIDI キーボード"></button></div>`
      : '') +
    `<p class="note" role="status">${esc(kmMsg)}</p>` +
    `<div class="btns"><button class="btn sm" data-act="kmtry"${tryChart(kmN) ? '' : ' disabled'}>試し弾き</button><button class="btn sm" data-act="kmreset"${isEdited(kmN) ? '' : ' disabled'}>初期値に戻す</button></div>`
  );
}
// キーを待っているときに押されたキー: そのレーンに足す (Esc でやめる)。キーを受け取ったら true
function keyCapture(e) {
  if (kmCap == null) return false;
  e.preventDefault();
  if (e.repeat) return true;
  if (e.code == 'Escape') kmMsg = '';
  else if (refusedKey(e.code)) {
    kmMsg = `${keyName(e.code)} は演奏に使えません`;
    renderSet();
    return true;
  } else {
    addLaneKey(kmN, kmCap, e.code);
    kmMsg = '';
    sfx('tap');
  }
  kmCap = null;
  keysChanged();
  return true;
}
// MIDI キーボードを使う・やめる
async function toggleMidi() {
  kmMsg = '';
  if (settings.midi) stopMidi();
  else if (!(await startMidi(keysChanged))) {
    kmMsg = 'MIDI キーボードを使えませんでした';
    keysChanged();
    return;
  }
  settings.midi = !settings.midi;
  saveS();
  keysChanged();
}
// 割り当てが変わったら、設定・遊び方・鍵盤のキーの名前を描き直す
function keysChanged() {
  if (!$('set').hidden) renderSet();
  renderHelp();
  layout();
}
// キーのタブのボタン。押したものを扱ったら true
function onKeysClick(b) {
  const d = b.dataset;
  if (d.km) {
    kmN = +d.km;
    kmCap = null;
    kmMsg = '';
  } else if (d.kmadd != null) {
    kmCap = kmCap === +d.kmadd ? null : +d.kmadd;
    kmMsg = '';
  } else if (d.kmrm) {
    removeLaneKey(kmN, +d.l, d.kmrm);
    kmCap = null;
  } else if (d.act == 'kmreset') {
    resetKeys(kmN);
    kmCap = null;
  } else if (d.act == 'kmmidi') {
    kmCap = null;
    toggleMidi();
  } else if (d.act == 'kmtry') {
    // 設定を閉じて、そのキー数の試し弾きの譜面をすぐに始める (選曲画面は出さない。選んでいる曲は変えない)
    const c = tryChart(kmN);
    if (!c) return true;
    kmCap = null;
    $('set').hidden = true;
    start('play', c);
    return true;
  } else return false;
  sfx('tap');
  keysChanged();
  return true;
}
const NOTES_OPT = ['rand', 'asc', 'side'];
function applyOpt(id) {
  saveS();
  if (id == 'skin') applySkin();
  if (id == 'bgm') bgmUpdate();
  if (NOTES_OPT.includes(id)) attract();
  else layout();
  renderMenu();
  if (id == 'sud' || id == 'hs') {
    const e = $('v-hs');
    if (e) e.textContent = OPTS.find(o => o.id == 'hs').f(settings.hs);
  }
  renderPause();
}

/* 設定のキー操作: ↑↓ で行を選び、←→ で値を変える (タブの行ではタブを切り替え)、ENTER / SPACE で押す、1 2 3 でタブ。
   キーで動かしている間だけ、選んでいる行に印を付ける (マウスで触ると消える) */
let sc = 0;
const setRows = () => [$('tabs'), ...$('sbody').querySelectorAll(':scope>.o,:scope>.vl,:scope>.btn,:scope>.btns>.btn')];
function markSet() {
  const rs = setRows();
  sc = Math.min(sc, rs.length - 1);
  rs.forEach((r, i) => r.classList.toggle('kc', i == sc));
}
function setKey(e) {
  const k = e.code,
    rs = setRows(),
    r = rs[sc],
    TABS = ['play', 'detail', 'keys', 'bms', 'other'];
  const go = t => {
    tab = t;
    sfx('tap');
    renderSet();
  };
  if (/^(Digit|Numpad)[1-5]$/.test(k)) {
    sc = 0;
    go(TABS[+k.slice(-1) - 1]);
    return true;
  }
  if (k == 'ArrowUp' || k == 'ArrowDown') {
    sc = (sc + (k == 'ArrowDown' ? 1 : rs.length - 1)) % rs.length;
    markSet();
    rs[sc].scrollIntoView({block: 'nearest'});
    sfx('move');
    return true;
  }
  const d = k == 'ArrowRight' ? 1 : k == 'ArrowLeft' ? -1 : 0,
    act = k == 'Enter' || k == 'NumpadEnter' || k == 'Space';
  if (!d && !act) return false;
  if (r == $('tabs')) {
    const i = TABS.indexOf(tab);
    go(TABS[(i + (d || 1) + TABS.length) % TABS.length]);
    return true;
  }
  const seg = r.querySelector('.seg'),
    rng = r.querySelector('input[type=range]'),
    sw = r.querySelector('.sw');
  if (seg) {
    const bs = [...seg.querySelectorAll('button')],
      i = bs.findIndex(b => b.getAttribute('aria-pressed') == 'true');
    const j = Math.min(bs.length - 1, Math.max(0, (i < 0 ? 0 : i) + (d || 1)));
    if (act && !d && i == bs.length - 1) bs[0].click();
    else if (j != i) bs[j].click();
    return true;
  }
  if (rng) {
    if (d) {
      const st = +rng.step || 1;
      rng.value = Math.min(+rng.max, Math.max(+rng.min, Math.round((+rng.value + d * st) / st) * st));
      rng.dispatchEvent(new Event('input', {bubbles: true}));
    }
    return true;
  }
  if (sw) {
    if (act || d > 0 != (sw.getAttribute('aria-pressed') == 'true')) sw.click();
    return true;
  }
  if (act && r.matches('.km')) {
    r.querySelector('[data-kmadd]').click(); // キーのタブのレーンの行: キーを足す
    return true;
  }
  if (act && r.matches('button')) {
    r.click();
    return true;
  }
  return d != 0;
}

function openSet(t) {
  if (t) tab = t;
  sc = 0;
  sfx('open');
  $('menu').hidden = true;
  $('set').hidden = false;
  placeCanvas();
  renderSet();
  $('setx').focus();
}
function closeSet() {
  kmCap = null;
  sfx('close');
  $('set').hidden = true;
  $('menu').hidden = false;
  renderMenu();
}
/* 画面を見ながら調整: 設定画面を閉じ、小さな浮きパネルで 1 項目ずつ変える */
const ADJ = [
  'hs',
  'sud',
  'lift',
  'kh',
  'ww',
  'bw',
  'ww4',
  'sw',
  'gap',
  'pos',
  'side',
  'nh',
  'jy',
  'dim',
  'beam',
  'fs',
  'klab',
];
// パネルを置く場所 (変える部分を隠さない位置)
const AT = {sud: 'bot', jy: 'bot', lift: 'top', kh: 'top'};
let ai = 0,
  aAt = null;
// from: 'menu' なら選曲画面のオプション欄から開いた (完了で選曲画面へ戻る)
let adjFrom = 'set';
function openAdj(i, from) {
  adjFrom = from || 'set';
  ai = i;
  aAt = null;
  $('set').hidden = true;
  $('menu').hidden = true;
  $('adj').hidden = false;
  placeCanvas();
  renderAdj();
  $('aok').focus();
}
function closeAdj() {
  $('adj').hidden = true;
  $('adj').classList.remove('ghost');
  if (adjFrom == 'menu') {
    $('menu').hidden = false;
    renderMenu();
  } else openSet('detail');
}
function renderAdj() {
  const o = OPTS.find(x => x.id == ADJ[ai]),
    v = settings[o.id];
  $('adj').dataset.at = aAt || AT[o.id] || 'top';
  $('aname').textContent = o.n;
  $('aidx').textContent = `${ai + 1} / ${ADJ.length}`;
  let h;
  if (o.seg)
    h = `<div class="seg">${o.seg.map(([k, n]) => `<button data-v="${k}" aria-pressed="${v == k}">${n}</button>`).join('')}</div>`;
  else if (o.tog)
    h = `<div class="seg"><button data-v="0" aria-pressed="${!v}">OFF</button><button data-v="1" aria-pressed="${!!v}">ON</button></div>`;
  else
    h = `<div class="ar"><button class="ib" data-d="-1" aria-label="減らす">−</button><b id="aval">${o.f(v)}</b><button class="ib" data-d="1" aria-label="増やす">＋</button></div><input type="range" id="arng" min="${o.min}" max="${o.max}" step="${o.step}" value="${v}" aria-label="${o.n}">`;
  $('actl').innerHTML = h;
  if (o.id == 'jy') game.jd = {j: 0, t: performance.now() + 1e9, f: 'FAST', c: 123};
  else if (game.jd && game.jd.t > performance.now()) game.jd = null;
}
function setAdj(val) {
  const o = OPTS.find(x => x.id == ADJ[ai]);
  if (!o.seg && !o.tog)
    val = Math.min(o.max, Math.max(o.min, Math.round(Math.round(val / o.step) * o.step * 100) / 100));
  settings[o.id] = val;
  applyOpt(o.id);
  if (!o.seg && !o.tog) {
    $('aval').textContent = o.f(val);
    $('arng').value = val;
  } else renderAdj();
}

// −/＋ は押し続けると連続で変わる
let rep = null;
const stopRep = () => {
  clearTimeout(rep);
  rep = null;
};

// 遊び方 (選曲画面の上に重ねて出す。外側を押すか Esc で閉じる)。呼び方はスキンの言葉づかいに合わせて作る
// 最初の画面: どこかに触れるかキーを押すと閉じる (その操作で音も鳴り始める)
function closeIntro() {
  if ($('intro').hidden) return;
  $('intro').hidden = true;
  unlockAudio();
  renderMenu();
}

function openHelp() {
  renderHelp();
  sfx('open');
  $('help').hidden = false;
  $('help').querySelector('.card').scrollTop = 0;
  $('helpx').focus();
}
function closeHelp() {
  sfx('close');
  $('help').hidden = true;
  $('helpb').focus();
}

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initSettings() {
  initSettingsScreen();
  initAdjustPanel();
  initHelpScreens();
  initFileDrop();
}
// 設定の画面: 値の変更、ボタン (onSettingsClick)、タブ、手持ちの譜面のファイルの選択、開く・閉じる
function initSettingsScreen() {
  $('sbody').addEventListener('change', e => {
    if (e.target.id == 'tname') {
      settings.tname = e.target.value.trim().slice(0, 40);
      saveS();
    }
  });
  $('sbody').addEventListener('input', e => {
    const id = e.target.dataset.id;
    if (!id) return;
    settings[id] = +e.target.value;
    const o = OPTS.find(x => x.id == id);
    $('v-' + id).textContent = o.f(settings[id]);
    applyOpt(id);
  });
  $('sbody').addEventListener('click', onSettingsClick);
  $('tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-t]');
    if (b) {
      tab = b.dataset.t;
      renderSet();
    }
  });
  $('set').addEventListener('pointerdown', () => $('set').classList.remove('kbd'));
  for (const id of ['fi', 'fd'])
    $(id).onchange = e => {
      importFiles([...e.target.files]);
      e.target.value = '';
    };
  $('setb').onclick = () => openSet();
  $('setx').onclick = closeSet;
}
/* 設定の画面のボタン: data-adj (調整のパネルをその項目で開く)、data-id と data-v (選択肢・スイッチ)、
   data-act (調整・評価の送信・ファイルの読み込み・手持ちの譜面を消す・見た目を初期値に・幅を画面に合わせる) */
function onSettingsClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  if (tab == 'keys' && onKeysClick(b)) return;
  const id = b.dataset.id,
    act = b.dataset.act;
  if (b.dataset.adj) {
    openAdj(+b.dataset.adj);
    return;
  }
  if (act == 'adj') {
    openAdj(0);
    return;
  }
  if (act == 'rsend') {
    sendRates().then(() => renderSet());
    return;
  }
  if (id) {
    const o = id == 'skin' ? SKIN_OPT : OPTS.find(x => x.id == id);
    settings[id] = o.tog ? !settings[id] : b.dataset.v;
    if (id == 'skin') {
      settings.skinPicked = true;
      applySkin();
    }
    sfx('tap');
    renderSet();
    applyOpt(id);
    return;
  }
  if (act == 'fi') $('fi').click();
  else if (act == 'fd') $('fd').click();
  else if (act == 'clr') {
    clearImported();
    if (!charts.some(c => c.key == settings.sel)) settings.sel = charts[0]?.key || '';
    renderMenu();
    renderSet();
    attract();
  } else if (act == 'reset') {
    Object.assign(settings, VIEW);
    renderSet();
    applyOpt('view');
  } else if (act == 'fit') {
    const tot = game.lanes.reduce((s, l) => s + wOf(l), 0),
      k = (viewW - settings.gap * (game.lanes.length - 1) - 4) / tot;
    for (const p of game.ch && game.ch.keys == 4 ? ['ww4', 'sw'] : ['ww', 'bw', 'sw'])
      settings[p] = Math.max(20, Math.round(settings[p] * k));
    renderSet();
    applyOpt('view');
  }
}
// 画面を見ながら調整する浮きパネル: 値のボタン・スライダー (触っている間は薄く)・−/＋ (押し続けると連続)、項目の移動、置き場所、初期値、完了
function initAdjustPanel() {
  $('actl').addEventListener('click', e => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    const o = OPTS.find(x => x.id == ADJ[ai]);
    setAdj(o.tog ? b.dataset.v == '1' : b.dataset.v);
  });
  $('actl').addEventListener('input', e => {
    if (e.target.id == 'arng') setAdj(+e.target.value);
  });
  // スライダーを触っている間はパネルを薄くして後ろを見やすく
  $('actl').addEventListener('pointerdown', e => {
    if (e.target.id == 'arng') $('adj').classList.add('ghost');
  });
  addEventListener('pointerup', () => $('adj').classList.remove('ghost'));
  addEventListener('pointercancel', () => $('adj').classList.remove('ghost'));
  $('actl').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    e.preventDefault();
    const o = OPTS.find(x => x.id == ADJ[ai]);
    const go = delay => {
      setAdj(settings[o.id] + +b.dataset.d * o.step);
      rep = setTimeout(() => go(Math.max(40, delay * 0.8)), delay);
    };
    stopRep();
    go(380);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) $('actl').addEventListener(ev, stopRep);
  $('actl').addEventListener('keydown', e => {
    const b = e.target.closest('[data-d]');
    if (b && (e.key == 'Enter' || e.key == ' ')) {
      e.preventDefault();
      const o = OPTS.find(x => x.id == ADJ[ai]);
      setAdj(settings[o.id] + +b.dataset.d * o.step);
    }
  });
  $('aprev').onclick = () => {
    ai = (ai + ADJ.length - 1) % ADJ.length;
    aAt = null;
    renderAdj();
  };
  $('anext').onclick = () => {
    ai = (ai + 1) % ADJ.length;
    aAt = null;
    renderAdj();
  };
  $('amove').onclick = () => {
    const order = ['top', 'mid', 'bot'];
    aAt = order[(order.indexOf($('adj').dataset.at) + 1) % 3];
    $('adj').dataset.at = aAt;
  };
  $('adef').onclick = () => {
    const id = ADJ[ai];
    setAdj(id == 'hs' ? 2 : VIEW[id]);
  };
  $('aok').onclick = closeAdj;
}
// 起動したときの遊び方と、遊び方の画面
function initHelpScreens() {
  $('intro').addEventListener('click', e => {
    e.stopPropagation();
    closeIntro();
  });
  $('helpb').onclick = openHelp;
  $('helpx').onclick = closeHelp;
  $('help').addEventListener('click', e => {
    if (e.target.id == 'help') closeHelp();
  });
  $('htabs').addEventListener('click', e => {
    const b = e.target.closest('[data-ht]');
    if (!b) return;
    for (const t of $('htabs').children) t.setAttribute('aria-selected', t == b);
    for (const d of $('help').querySelectorAll('[data-hp]')) d.hidden = d.dataset.hp != b.dataset.ht;
  });
}
// 譜面のファイルを画面に落とすと読み込む (選曲画面のときだけ)
function initFileDrop() {}
