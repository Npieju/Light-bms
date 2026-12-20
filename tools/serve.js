// 道具がブラウザでゲームを開くときに使う、リポジトリのファイルをそのまま配信する小さなサーバ
// (ui_snapshots.js・ui_actions.js・test_retry.js)。
// 使い方: const srv = await serve();            → srv.url (例 http://127.0.0.1:12345/)、srv.close()
//         await serve({intercept})             → intercept(パス, res) が true を返したリクエストは配信しない
//                                                  (わざと失敗を返すときなど。パスは /data/index.json の形)
const fs = require('fs'),
  path = require('path'),
  http = require('http');
const ROOT = path.resolve(__dirname, '..');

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

function serve({intercept} = {}) {
  const srv = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let p = path.join(ROOT, url);
    if (!p.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end();
    }
    if (intercept && intercept(url, res)) return;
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
  return new Promise(ok =>
    srv.listen(0, '127.0.0.1', () => ok({url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close()})),
  );
}

module.exports = {serve};
