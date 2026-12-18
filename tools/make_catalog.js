// 選曲画面用の目録 data/catalog.json を作る (曲名・レベル・キー数・ノーツ数・BPM・密度グラフ、曲 id と譜面の場所)。
// ゲームは起動時に目録だけを読み、譜面の本体は選んだときに読む (2,900 譜面を起動時に全部読むと重いため)。
// 数字がゲームの表示と食い違わないよう、ゲームの譜面の読み方 (js/bms.js の parseBMS と stats) をそのまま使う。
// 使い方: node tools/make_catalog.js   (gen_charts.py の最後でも実行する)
// 入力: data/index.json (譜面の一覧: [{song, chart}])、data/folders.json (曲 id → フォルダ)、bms/<曲id>/<譜面>
const fs = require('fs'), path = require('path'), {pathToFileURL} = require('url');
const ROOT = path.resolve(__dirname, '..');
const readJSON = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

(async () => {
  const {decodeText, parseBMS, stats} = await import(pathToFileURL(path.join(ROOT, 'js', 'bms.js')).href);
  const list = readJSON('data/index.json');
  const folders = readJSON('data/folders.json');
  const out = [];
  for (const {song, chart} of list) {
    const file = `bms/${song}/${chart}`;
    const c = parseBMS(decodeText(fs.readFileSync(path.join(ROOT, file))), chart.endsWith('.pms'));
    if (!c.notes.length) continue;
    const st = stats(c);
    const {wav, bpmx, stopx, ...H} = c.H;  // キー音などの定義は目録には入れない (譜面を選んだときに読む)
    out.push({
      n: chart,          // 譜面のファイル名 (ゲームの中の譜面の key。記録・選んだ曲に使う)
      song,              // 曲 id (評価・フォルダに使う)
      path: file,        // 譜面の場所
      H, keys: c.keys, scr: c.scr, fd: folders[song] || [],
      nk: c.notes.filter(x => x.l != 0).length,   // 叩く音の数
      ns: c.notes.filter(x => x.l == 0).length,   // スクラッチの数
      st: {...st, end: Math.round(st.end * 100) / 100, avg: Math.round(st.avg * 1000) / 1000},
    });
  }
  fs.writeFileSync(path.join(ROOT, 'data', 'catalog.json'), JSON.stringify(out));
  console.log(out.length, 'charts in catalog');
})();
