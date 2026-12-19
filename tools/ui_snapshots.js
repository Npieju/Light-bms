// 画面の写真と、全要素の計算済みスタイル (getComputedStyle) を、場面ごとに書き出す。
// 作り替えの前後で見た目が変わっていないかを、tools/ui_compare.py で比べるため。
// 使い方:
//   node tools/ui_snapshots.js <出力フォルダ>                 リポジトリのファイルを自分で配信して撮る
//   URL=https://… node tools/ui_snapshots.js <出力フォルダ>   公開中のサイトなど、ほかの URL を撮る
//   SCENES=play node tools/ui_snapshots.js <出力フォルダ>      名前に play を含む場面だけ撮る (正規表現)
//   python3 tools/ui_compare.py <前のフォルダ> <後のフォルダ>  比べる
// 出力: <場面>.png (写真)、<場面>.styles.json.gz (要素ごとの計算済みスタイル)、errors.txt (ページのエラー・読めないファイル)
// 動きは止め (prefers-reduced-motion)、乱数と時刻は固定して、同じ状態なら同じ結果になるようにする。
// プレイ中の写真 (.nocompare.png) は時間で変わるので比べない (目で見る用)。
const {chromium, devices} = require('playwright');
const fs = require('fs'),
  path = require('path'),
  http = require('http'),
  zlib = require('zlib');
const out = process.argv[2] || 'snapshots';
const ROOT = path.resolve(__dirname, '..');
fs.mkdirSync(out, {recursive: true});

// ---- 画面の大きさ (CSS の @media の切り替わりをまたぐように選ぶ)
const VIEWS = {
  pc: {viewport: {width: 1280, height: 800}}, // 横長の広い画面 (見開き)
  pc1000: {viewport: {width: 1000, height: 800}}, // 横長の狭め (1099 以下: 左のページにプレビューを出さない)
  pc1150: {viewport: {width: 1150, height: 800}}, // 1199 以下: 下段のキーの案内を出さない
  pc1350: {viewport: {width: 1350, height: 800}}, // 1399 以下: キーの案内は文字なし
  pc1600: {viewport: {width: 1600, height: 900}}, // 1500 以上: 曲のリストに記録の欄
  tablet: {viewport: {width: 768, height: 1024}, hasTouch: true}, // 縦長のタブレット (縦の画面)
  phone: devices['iPhone 13'], // スマホの縦
  phoneSmall: {viewport: {width: 360, height: 640}, hasTouch: true, isMobile: true}, // 379 以下: 下段を詰める
  phoneLand: {viewport: {width: 844, height: 390}, hasTouch: true, isMobile: true}, // 背の低い画面: 1 段にまとめる
};
const SKINS = ['score', 'lumen', 'classic'];

// ---- 場面: [名前, 画面の大きさ, スキン, 手順]。手順はページを開いて落ち着いたあとに行う
const SCENES = [];
for (const skin of SKINS) {
  for (const view of ['pc', 'phone']) {
    SCENES.push([`${view}-menu`, view, skin, async () => {}]);
    for (const tab of ['play', 'detail', 'bms', 'other'])
      SCENES.push([`${view}-settings-${tab}`, view, skin, async p => openSettings(p, tab)]);
    for (const tab of ['0', '1', '2', '3'])
      SCENES.push([`${view}-help-${tab}`, view, skin, async p => openHelp(p, tab)]);
    SCENES.push([`${view}-pause`, view, skin, async p => pauseDuringAuto(p)]);
  }
  for (const view of ['pc1000', 'pc1150', 'pc1350', 'pc1600', 'tablet', 'phoneSmall', 'phoneLand'])
    SCENES.push([`${view}-menu`, view, skin, async () => {}]);
  SCENES.push(['pc-result', 'pc', skin, async p => playToResult(p)]);
  SCENES.push(['pc-adjust', 'pc', skin, async p => openAdjust(p)]);
  // 全要素を、マウスを乗せた / 押した / キーボードで選んだ状態にする (写真には写らない :hover などの指定を比べるため)
  for (const state of ['hover', 'active', 'focus-visible']) {
    SCENES.push([`pc-menu-${state}`, 'pc', skin, async p => forceState(p, state)]);
    SCENES.push([
      `pc-settings-detail-${state}`,
      'pc',
      skin,
      async p => (await openSettings(p, 'detail'), forceState(p, state)),
    ]);
    SCENES.push([`pc-pause-${state}`, 'pc', skin, async p => (await pauseDuringAuto(p), forceState(p, state))]);
  }
  // 動きを止めない: アニメーションは最初の瞬間で一時停止して、どの動きを何秒で、などの指定を比べる
  SCENES.push(['pc-menu-motion', 'pc', skin, async () => {}, '', 'motion']);
  SCENES.push(['pc-result-motion', 'pc', skin, async p => playToResult(p), '', 'motion']);
}
SCENES.push(['phone-menu-dev', 'phone', 'score', async () => {}, '?dev']); // 開発者モード (評価のボタン)
// プレイ中の画面 (キャンバス): ゲームの時計を止めて、始めてから 12 秒の瞬間を撮る (エリーゼのために、おてほん)
for (const skin of SKINS) SCENES.push(['pc-play-7key', 'pc', skin, async p => playFrame(p), '', false, 'elise_7a.bme']);
SCENES.push(['pc-play-14key', 'pc', 'score', async p => playFrame(p), '', false, 'elise_14a.bme']);
SCENES.push(['pc-play-9key', 'pc', 'score', async p => playFrame(p), '', false, 'elise_9a.pms']);
SCENES.push(['phone-play-4key', 'phone', 'score', async p => playFrame(p), '', false, 'elise_4.bms']);
SCENES.push(['pc-menu-hover-row', 'pc', 'score', async p => p.hover('.sr:nth-child(3)')]); // 曲の行にマウスを乗せたとき

async function openSettings(p, tab) {
  await p.click('#setb');
  await p.click(`#tabs [data-t="${tab}"]`);
  await p.waitForTimeout(800);
}
async function openHelp(p, tab) {
  await p.click('#helpb');
  // 遊び方のタブは楽譜スキンだけ (ほかのスキンは 1 ページに全部を並べる)。タブが無ければ最初の場面だけ撮る
  if (!(await p.isVisible('#htabs'))) return tab == '0' ? undefined : 'skip';
  await p.click(`#htabs [data-ht="${tab}"]`);
  await p.waitForTimeout(800);
}
async function pauseDuringAuto(p) {
  await p.keyboard.press('a'); // おてほん (自動演奏)
  await p.waitForTimeout(3000);
  await p.screenshot({path: `${out}/${p.sceneName}-play.nocompare.png`});
  await p.keyboard.press('Escape');
  await p.waitForTimeout(800);
}
async function openAdjust(p) {
  // 画面を見ながら調整 (小さな浮きパネル)
  await openSettings(p, 'detail');
  await p.click('[data-act="adj"]');
  await p.waitForTimeout(800);
}
async function forceState(p, state) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const {root} = await cdp.send('DOM.getDocument', {depth: -1});
  const {nodeIds} = await cdp.send('DOM.querySelectorAll', {nodeId: root.nodeId, selector: '*'});
  await Promise.all(nodeIds.map(nodeId => cdp.send('CSS.forcePseudoState', {nodeId, forcedPseudoClasses: [state]})));
  await p.waitForTimeout(500);
}
async function playFrame(p) {
  // 音の時計 (ゲームの時計) は 0 秒のまま止めてある。おてほんで始め、読み込みが終わったら 12 秒に進めて止める
  await p.keyboard.press('a');
  await p.waitForSelector('#load', {state: 'hidden', timeout: 30000});
  await p.waitForTimeout(500);
  await p.evaluate(() => (window.__audioTime = 12));
  await p.waitForTimeout(1500);
}
async function playToResult(p) {
  // 短い曲 (ハッシェマン 5 鍵、約 20 秒) をおてほんで最後まで流す。曲は開く前に設定に入れてある
  await p.keyboard.press('a');
  await p.waitForSelector('#res:not([hidden])', {timeout: 60000});
  await p.waitForTimeout(2500);
}

// ---- ページの中で動かす: 乱数と時刻を固定する (読み込みの前に入れる)
function fixRandomAndTime() {
  let s = 1;
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  Date.now = () => 1765000000000;
  performance.now = () => 1000; // プレビューのアニメーションを止める
  window.requestAnimationFrame = cb => setTimeout(() => cb(1000), 16);
}
// ---- ページの中で動かす: 音の時計 (AudioContext の currentTime = ゲームの時計) を window.__audioTime に止める
function fixAudioClock() {
  window.__audioTime = 0;
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', {get: () => window.__audioTime});
}
// ---- ページの中で動かす: 設定を入れる (スキン・選んだ曲・フォルダ)
function presetSettings(o) {
  try {
    const s = JSON.parse(localStorage.getItem('pf2-set') || '{}');
    localStorage.setItem('pf2-set', JSON.stringify({...s, ...o}));
  } catch (e) {}
}
// ---- ページの中で動かす: 全要素 (と ::before / ::after) の計算済みスタイル
function dumpStyles() {
  const out = {};
  const key = el => {
    const parts = [];
    for (let e = el; e && e.nodeType == 1; e = e.parentElement) {
      const i = e.parentElement ? [...e.parentElement.children].indexOf(e) : 0;
      parts.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ':' + i);
    }
    return parts.join('>');
  };
  const take = cs => {
    const o = {};
    // 画像の URL などからサーバの部分を外す (配信するたびに番号が変わるため)
    for (let i = 0; i < cs.length; i++) o[cs[i]] = cs.getPropertyValue(cs[i]).split(location.origin).join('');
    return o;
  };
  for (const el of document.querySelectorAll('*')) {
    const k = key(el);
    out[k] = take(getComputedStyle(el));
    for (const ps of ['::before', '::after']) {
      const cs = getComputedStyle(el, ps);
      if (cs.content && cs.content != 'none') out[k + ps] = take(cs);
    }
  }
  return out;
}

// ---- リポジトリのファイルをそのまま配信する小さなサーバ (URL を指定しないとき)
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.flac': 'audio/flac',
  '.webmanifest': 'application/manifest+json',
};
function serve() {
  const srv = http.createServer((req, res) => {
    let p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end();
    }
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
    fs.readFile(p, (err, data) => {
      if (err) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, {'content-type': TYPES[path.extname(p)] || 'application/octet-stream'});
      res.end(data);
    });
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok(srv)));
}

(async () => {
  const srv = process.env.URL ? null : await serve();
  const URL = process.env.URL || `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']});
  const errs = [];
  const only = process.env.SCENES ? new RegExp(process.env.SCENES) : null;
  for (const [name, view, skin, steps, query = '', motion, chart] of SCENES) {
    const scene = `${name}${skin == 'score' ? '' : '-' + skin}`;
    if (only && !only.test(scene)) continue;
    const ctx = await browser.newContext({reducedMotion: motion ? 'no-preference' : 'reduce', ...VIEWS[view]});
    const p = await ctx.newPage();
    let anim = null;
    if (motion) {
      // 動いているアニメーションを覚えておき、撮る直前に一時停止して最初の瞬間に戻す (毎回同じ結果にするため)
      anim = {cdp: await ctx.newCDPSession(p), ids: new Set()};
      anim.cdp.on('Animation.animationStarted', e => anim.ids.add(e.animation.id));
      await anim.cdp.send('Animation.enable');
    }
    p.sceneName = scene;
    p.on('pageerror', e => errs.push(`${scene}: ${e.message}`));
    p.on('console', m => m.type() == 'error' && errs.push(`${scene}: ${m.text()}`));
    p.on('response', r => r.status() >= 400 && errs.push(`${scene}: ${r.status()} ${r.url()}`)); // 読めないファイル
    await p.addInitScript(fixRandomAndTime);
    const preset = {skin, skinPicked: true};
    if (name.startsWith('pc-result')) Object.assign(preset, {folder: 'A', sel: 'haschemann_5.bms'});
    if (chart) {
      Object.assign(preset, {folder: 'A', sel: chart, kf: 'all'});
      await p.addInitScript(fixAudioClock);
    }
    await p.addInitScript(presetSettings, preset);
    // 評価サーバ (?dev のとき) には行かず、票のない決まった答えを返す (本番に触らない・毎回同じにする)
    await p.route(/workers\.dev\//, r =>
      r.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: {'access-control-allow-origin': '*'},
        body: r.request().method() == 'POST' ? '{"ok":true}' : '{}',
      }),
    );
    try {
      await p.goto(URL + query);
      await p.waitForTimeout(2500);
      if ((await steps(p)) != 'skip') {
        if (anim && anim.ids.size) {
          const animations = [...anim.ids];
          await anim.cdp.send('Animation.setPaused', {animations, paused: true}).catch(() => {});
          await anim.cdp.send('Animation.seekAnimations', {animations, currentTime: 0}).catch(() => {});
          await p.waitForTimeout(300);
        }
        // 実際の時間で変わるものは写真では塗りつぶす: 曲の進み具合の線 (#hprog)、一時停止したときのゲーム画面 (#cv。中身は CSS で決まらない)
        const mask = [p.locator('#hprog'), ...(name.includes('pause') ? [p.locator('#cv')] : [])];
        await p.screenshot({path: `${out}/${scene}.png`, mask});
        const styles = await p.evaluate(dumpStyles);
        fs.writeFileSync(`${out}/${scene}.styles.json.gz`, zlib.gzipSync(JSON.stringify(styles)));
      }
    } catch (e) {
      errs.push(`${scene}: 場面を作れなかった: ${e.message.split('\n')[0]}`); // 1 つの場面が失敗しても、ほかは続ける
    }
    await ctx.close();
  }
  fs.writeFileSync(`${out}/errors.txt`, errs.join('\n'));
  console.log(
    `${SCENES.filter(([n, , sk]) => !only || only.test(`${n}${sk == 'score' ? '' : '-' + sk}`)).length} 場面`,
    errs.length ? '\n' + errs.join('\n') : 'エラーなし',
    '→',
    out,
  );
  await browser.close();
  if (srv) srv.close();
})();
