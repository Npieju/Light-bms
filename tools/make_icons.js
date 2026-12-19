// アイコンとサムネイルを書き出す: tools/icons.html をブラウザで開いて PNG に保存する。
// 使い方 (リポジトリの直下で): node tools/make_icons.js   (Playwright が要る)
//   img/icon-180.png       iPhone のホーム画面 (apple-touch-icon)
//   img/icon-192.png / img/icon-512.png   Android などのホーム画面 (manifest)
//   img/icon-maskable-512.png             Android の丸や角丸に切られる用 (大事な所を内側に)
//   img/og.png             共有したときのサムネイル (1200x630)
//   img/favicon-32.png     ファビコン (SVG を使えないブラウザ用。SVG は img/favicon.svg)
const http = require('http'),
  fs = require('fs'),
  path = require('path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const types = {
  '.html': 'text/html',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript',
};
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    r.writeHead(404);
    return r.end();
  }
  r.writeHead(200, {'content-type': types[path.extname(f)] || 'application/octet-stream'});
  fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise(r => srv.listen(0, r));
  const port = srv.address().port;
  const b = await chromium.launch();
  const jobs = [
    ['app=180', 'icon-180.png'],
    ['app=192', 'icon-192.png'],
    ['app=512', 'icon-512.png'],
    ['mask=512', 'icon-maskable-512.png'],
    ['og', 'og.png'],
    ['fav=32', 'favicon-32.png'],
  ];
  for (const [h, out] of jobs) {
    const p = await b.newPage();
    await p.goto(`http://localhost:${port}/tools/icons.html#${h}`);
    await p.waitForFunction(() => document.title == 'done', null, {timeout: 60000});
    await (await p.$('#c')).screenshot({path: path.join(root, 'img', out), omitBackground: true});
    console.log('img/' + out);
    await p.close();
  }
  await b.close();
  srv.close();
})();
