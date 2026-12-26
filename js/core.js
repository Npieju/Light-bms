// 共通: $ ・設定 S と保存 (store)・調べもの用の表示 (?debug=1)・キャンバス。
export {$, keyURL, fetchBuffer, fetchJSON, canvas, ctx, bgCanvas, esc, store, VIEW, settings, bests, saveS, initCore};

const $ = id => document.getElementById(id);
// 収録曲のキー音の場所: 譜面の #WAV は譜面のフォルダ (bms/<曲id>/) からの相対パス (../keys/<楽器>/<名前>.flac)
const keyURL = name => new URL(name.replace(/\\/g, '/'), new URL('bms/_/', location.href)).href;
// ファイルを読む。サーバがたまに一時的に失敗する (GitHub Pages の 503 など) ので、少し待って 2 回まで読み直す。
// 無いファイル (404 など) は読み直しても同じなので、すぐあきらめる。読めなければ null
async function fetchOk(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
      if (r.status != 429 && r.status < 500) return null;
    } catch (e) {} // 通信の失敗
    if (i >= 2) return null;
    await new Promise(ok => setTimeout(ok, 500 * 3 ** i)); // 0.5 秒、1.5 秒待つ
  }
}
// ファイルの中身 (読めなければ null)
const fetchBuffer = url => fetchOk(url).then(r => (r ? r.arrayBuffer() : null));
// JSON (読めなければ失敗にする)
async function fetchJSON(url) {
  const r = await fetchOk(url);
  if (!r) throw new Error('読めない: ' + url);
  return r.json();
}

const canvas = $('cv'),
  ctx = canvas.getContext('2d'),
  bgCanvas = document.createElement('canvas');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem('pf2-' + k);
      return v == null ? d : JSON.parse(v);
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('pf2-' + k, JSON.stringify(v));
    } catch (e) {}
  },
};
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const VIEW = {
  pos: 50,
  side: 'L',
  ww: 64,
  bw: 56,
  ww4: 80, // 4KEY のレーンの幅 (白鍵・黒鍵とも同じ。4KEY は鍵が少ないので広め)
  sw: 96,
  gap: 2,
  kh: 16,
  lift: 0,
  sud: 0,
  nh: 14,
  jy: 62,
  dim: 55,
  beam: true,
  fs: true,
  klab: fine,
};
// 設定: 標準の値に、ブラウザに保存した値を重ね、古い版の値を今の版に合わせる
function loadSettings() {
  const s = Object.assign(
    {
      hs: 2,
      off: 0,
      asc: true,
      sel: '',
      rand: 'off',
      gauge: 'normal',
      scroll: 'bpm',
      bpmBase: 'main', // 速さの基準の BPM (render.js、bms.js の baseBpm)
      skin: 'score',
      dp: 2,
      kf: 'all',
      sd: -1,
      sdir: 1,
      ss: 0, // スコア順 (1 低い順 / -1 高い順 / 0 しない。menu.js の groupsOf)
      bgm: true,
      sfx: true,
      folder: 'A-I',
      ls: 'comp+',
      omLv: 'all', // おまかせ選曲のレベル ('all' か レベルの数)
    },
    VIEW,
    store.get('set', {}),
  );
  // 自分でスキンを選んだことがなければ標準 (楽譜) にする (以前は LUMEN が標準で、設定に保存されていたため)
  if (!s.skinPicked) s.skin = 'score';
  // 曲の並びは作曲家の順が標準 (以前は曲名の順が標準で、設定に保存されていたため、自分で選んだことがなければ作曲家の順にする)
  if (!s.lsPicked) s.ls = 'comp+';
  // スマホ (指で触る小さな画面) では、キー数を自分で選んだことがなければ 4 鍵で絞り込んで開く
  if (!s.kfPicked && matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600) s.kf = 4;
  // 前のフォルダ名を覚えている人は新しいフォルダへ
  const old = {ALL: 'A', I: 'A-I', II: 'A-II', III: 'A-III'}[s.folder];
  if (old) s.folder = old;
  return s;
}
const settings = loadSettings();
const bests = store.get('best3', {});
const saveS = () => store.set('set', settings);

// 起動時に一度だけ main.js から呼ぶ (ボタンなどへの処理の割り当て、起動時の準備)
function initCore() {
  {
    const pass = n => {
      if (n.tagName == 'CANVAS' && n.parentNode === document.body)
        n.style.setProperty('pointer-events', 'none', 'important');
    };
    const mo = new MutationObserver(ms => {
      for (const m of ms) for (const n of m.addedNodes) pass(n);
    });
    const watch = () => {
      for (const n of document.body.children) pass(n);
      mo.observe(document.body, {childList: true});
    };
    if (document.body) watch();
    else addEventListener('DOMContentLoaded', watch);
  }
  // 調べもの用: URL に ?debug=1 を付けると、ポインタが何に当たっているか・押したものの名前・エラーを左下に出す
  if (/[?&]debug=1/.test(location.search)) {
    const box = document.createElement('pre');
    box.style.cssText =
      'position:fixed;left:6px;bottom:6px;z-index:99999;margin:0;max-width:min(560px,96vw);padding:8px 10px;font:11px/1.45 ui-monospace,monospace;background:rgba(0,0,0,.82);color:#9f9;white-space:pre-wrap;pointer-events:none';
    const st = {ev: '-', move: '-', down: '-', click: '-', err: '-'},
      nm = e => {
        if (!e || !e.tagName) return String(e);
        const p = [];
        for (let n = e; n && n.tagName && p.length < 4; n = n.parentElement)
          p.push(
            n.tagName.toLowerCase() +
              (n.id ? '#' + n.id : '') +
              (typeof n.className == 'string' && n.className ? '.' + n.className.split(' ')[0] : ''),
          );
        return p.join(' < ');
      };
    const show = () => {
      box.textContent = `debug  ${innerWidth}x${innerHeight} dpr${devicePixelRatio}  pointer:fine=${matchMedia('(pointer:fine)').matches} hover=${matchMedia('(hover:hover)').matches} touch=${navigator.maxTouchPoints}\n${navigator.userAgent}\nmove : ${st.move}\ndown : ${st.down}\nclick: ${st.click}\nlast : ${st.ev}\nerror: ${st.err}`;
    };
    for (const t of ['pointermove', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart'])
      addEventListener(
        t,
        e => {
          st.ev = `${t} (${e.pointerType || ''}) x${Math.round(e.clientX || 0)} y${Math.round(e.clientY || 0)} prevented=${e.defaultPrevented}`;
          if (t == 'pointermove') st.move = nm(document.elementFromPoint(e.clientX, e.clientY));
          if (t == 'pointerdown') st.down = nm(e.target);
          if (t == 'click') st.click = nm(e.target);
          show();
        },
        {capture: true, passive: true},
      );
    addEventListener('error', e => {
      st.err = String(e.message || e.error).slice(0, 200);
      show();
    });
    addEventListener('unhandledrejection', e => {
      st.err = 'promise: ' + String(e.reason).slice(0, 200);
      show();
    });
    addEventListener('DOMContentLoaded', () => {
      document.body.appendChild(box);
      show();
    });
    if (document.body) {
      document.body.appendChild(box);
      show();
    }
  }
}
