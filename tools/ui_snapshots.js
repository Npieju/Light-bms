// 画面の写真を撮る (作り替えの前後で見た目が変わっていないかを比べるため)。
// 使い方:
//   node tools/ui_snapshots.js <出力フォルダ>                 リポジトリのファイルを自分で配信して写真を撮る
//   URL=https://… node tools/ui_snapshots.js <出力フォルダ>   公開中のサイトなど、ほかの URL の写真を撮る
//   python3 tools/ui_compare.py <前のフォルダ> <後のフォルダ>  比べる
// 動きは止め (prefers-reduced-motion)、乱数と時刻は固定して、同じ状態なら同じ写真になるようにする。
// プレイ中・一時停止は時間で変わるので比べず、エラーが出ないことだけを見る (写真は目で見る用)。
const {chromium, devices} = require('playwright');
const fs = require('fs'),
  path = require('path'),
  http = require('http');
const out = process.argv[2] || 'snapshots';
const ROOT = path.resolve(__dirname, '..');
fs.mkdirSync(out, {recursive: true});

// リポジトリのファイルをそのまま配信する小さなサーバ (URL を指定しないとき)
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

const FIX = () => {
  // 乱数と時刻を固定する (ページの読み込み前に入れる)
  let s = 1;
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const t0 = 1765000000000;
  Date.now = () => t0;
  performance.now = () => 1000; // プレビューのアニメーションを止める
  window.requestAnimationFrame = cb => setTimeout(() => cb(1000), 16);
};

(async () => {
  const srv = process.env.URL ? null : await serve();
  const URL = process.env.URL || `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']});
  const errs = [];
  const page = async (name, opt) => {
    const ctx = await b.newContext({reducedMotion: 'reduce', ...opt});
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(`${name}: ${e.message}`));
    p.on('console', m => {
      if (m.type() == 'error') errs.push(`${name}: ${m.text()}`);
    });
    p.on('response', r => {
      if (r.status() >= 400) errs.push(`${name}: ${r.status()} ${r.url()}`);
    }); // 読み込めないファイル
    await p.addInitScript(FIX);
    // 評価サーバ (?dev のとき) には行かず、票のない決まった答えを返す (本番に触らない・写真を毎回同じにする)
    await p.route(/workers\.dev\//, r =>
      r.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: {'access-control-allow-origin': '*'},
        body: r.request().method() == 'POST' ? '{"ok":true}' : '{}',
      }),
    );
    return p;
  };
  const shot = (p, n) => p.screenshot({path: `${out}/${n}.png`});
  const settle = p => p.waitForTimeout(1500);

  // 選曲画面 (PC・スマホ)、設定、遊び方
  for (const [n, opt] of [
    ['pc', {viewport: {width: 1280, height: 800}}],
    ['phone', devices['iPhone 13']],
  ]) {
    const p = await page(n, opt);
    await p.goto(URL);
    await p.waitForTimeout(2500);
    await shot(p, `${n}-menu`);
    await p.click('#setb');
    await settle(p);
    await shot(p, `${n}-settings`);
    await p.click('#setx');
    await settle(p);
    await p.click('#helpb');
    await settle(p);
    await shot(p, `${n}-help`);
    await p.click('#helpx');
    await settle(p);
    if (n == 'pc') {
      // おてほん (自動演奏) で数秒 → 一時停止
      await p.keyboard.press('a');
      await p.waitForTimeout(4000);
      await p.screenshot({path: `${out}/play-pc.nocompare.png`});
      await p.keyboard.press('Escape');
      await settle(p);
      await p.screenshot({path: `${out}/pause-pc.nocompare.png`});
    }
    await p.context().close();
  }
  // ほかのスキン (選曲画面と設定)
  for (const skin of ['lumen', 'classic']) {
    const p = await page(skin, {viewport: {width: 1280, height: 800}});
    await p.addInitScript(k => {
      try {
        const o = JSON.parse(localStorage.getItem('pf2-set') || '{}');
        o.skin = k;
        o.skinPicked = true;
        localStorage.setItem('pf2-set', JSON.stringify(o));
      } catch (e) {}
    }, skin);
    await p.goto(URL);
    await p.waitForTimeout(2500);
    await shot(p, `pc-menu-${skin}`);
    await p.click('#setb');
    await settle(p);
    await shot(p, `pc-settings-${skin}`);
    await p.context().close();
  }
  // 結果画面: 短い曲 (約 20 秒) をおてほんで最後まで流す
  {
    const p = await page('result', {viewport: {width: 1280, height: 800}});
    await p.addInitScript(() => {
      try {
        const o = JSON.parse(localStorage.getItem('pf2-set') || '{}');
        o.folder = 'A';
        o.sel = 'haschemann_5.bms';
        localStorage.setItem('pf2-set', JSON.stringify(o));
      } catch (e) {}
    });
    await p.goto(URL);
    await p.waitForTimeout(2500);
    await p.keyboard.press('a');
    await p.waitForSelector('#res:not([hidden])', {timeout: 60000});
    await p.waitForTimeout(2500);
    await shot(p, 'pc-result');
    await p.context().close();
  }
  // 開発者モード (評価のボタン)
  {
    const p = await page('dev', devices['iPhone 13']);
    await p.goto(URL + '?dev');
    await p.waitForTimeout(2500);
    await shot(p, 'phone-menu-dev');
    await p.context().close();
  }
  fs.writeFileSync(`${out}/errors.txt`, errs.join('\n'));
  console.log(errs.length ? errs.join('\n') : 'エラーなし', '→', out);
  await b.close();
  if (srv) srv.close();
})();
