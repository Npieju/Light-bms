// ファイルの読み直しを確かめる: 目録・譜面・キー音・BGM の、どのファイルも最初の 1 回は 503 を返すようにして
// (GitHub Pages がたまに返すもの)、それでもプレイが始まり、キー音が 1 つも欠けないことを確かめる。
// 使い方: node tools/test_retry.js
const {chromium} = require('playwright');
const fs = require('fs'),
  path = require('path'),
  http = require('http');
const ROOT = path.resolve(__dirname, '..');

const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json'};
const failedOnce = new Set();
const srv = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x').pathname;
  let p = path.join(ROOT, decodeURIComponent(url));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  // 目録・譜面・キー音・BGM は、最初の 1 回だけ 503
  if (/^\/(data|bms)\//.test(url) && !failedOnce.has(url)) {
    failedOnce.add(url);
    res.writeHead(503);
    return res.end();
  }
  fs.readFile(p, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, {'content-type': TYPES[path.extname(p)] || 'application/octet-stream'});
    res.end(data);
  });
});

srv.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']});
  const page = await browser.newPage({viewport: {width: 1280, height: 800}});
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() =>
    localStorage.setItem('pf2-set', JSON.stringify({folder: 'A', sel: 'haschemann_5.bms', skinPicked: true})),
  );
  await page.goto(`http://127.0.0.1:${srv.address().port}/`);
  await page.waitForTimeout(4000);
  await page.keyboard.press('a'); // おてほん
  await page.waitForSelector('#load', {state: 'hidden', timeout: 30000});
  await page.waitForTimeout(500);
  const title = await page.textContent('#ht'); // 欠けたキー音があると「（音声 n 個なし）」が付く
  const songs = await page.$$eval('#songs .sr', rs => rs.length);
  await browser.close();
  srv.close();
  const missing = /音声 \d+ 個なし/.test(title);
  console.log(`503 を返したファイル ${failedOnce.size} 個 / 曲のリスト ${songs} 行 / プレイの見出し「${title}」`);
  if (errs.length || missing || !songs) {
    console.log('失敗:', missing ? 'キー音が欠けた' : '', errs.join('\n'));
    process.exit(1);
  }
  console.log('読み直し: 大丈夫');
});
