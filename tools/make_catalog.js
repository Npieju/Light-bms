// 選曲画面用の目録 data/catalog.json を作る (曲名・レベル・キー数・ノーツ数・BPM・密度グラフ)。
// 起動時は目録だけを読み、譜面の本体は選んだときに読む (100 曲・600 譜面以上を起動時に全部読むと重いため)。
// 数字がプレイヤーの表示と食い違わないよう、ゲームの parseBMS と stats (js/ のファイル) をそのまま使う。
// 使い方: node tools/make_catalog.js   (gen_charts.py の最後でも実行する)
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
// index.html が読む順番に js/ のファイルをつなげ、その中から必要な部分を切り出す
const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const html = [...page.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => fs.readFileSync(path.join(ROOT, m[1]), 'utf8')).join('\n');
function grab(startRe, endRe) {
  const a = html.search(startRe);
  if (a < 0) throw new Error('not found: ' + startRe);
  const rest = html.slice(a), m = rest.match(endRe);
  return rest.slice(0, m.index + m[0].length);
}
const code = [
  grab(/const KEYMAP=/, /\n/), grab(/const PMSMAP=/, /\n/),
  grab(/function parseBMS\(text,pms\)\{/, /\n return \{H,notes[^\n]*\n\}\n/),
  grab(/function stats\(c\)\{/, /\n\}\n/),
].join('\n');
const ctx = {S: {asc: true}};
vm.createContext(ctx);
vm.runInContext(code + '\nthis.parseBMS=parseBMS;this.stats=stats;', ctx);
const decode = b => { try { return new TextDecoder('utf-8', {fatal: true}).decode(b) } catch (e) { return new TextDecoder('shift_jis').decode(b) } };
const list = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'index.json'), 'utf8'));
// 曲フォルダ (gen_charts.py が tools/fame.json から作る)
const fdf = path.join(ROOT, 'data', 'folders.json');
const folders = fs.existsSync(fdf) ? JSON.parse(fs.readFileSync(fdf, 'utf8')) : {};
const out = [];
for (const n of list) {
  const c = ctx.parseBMS(decode(fs.readFileSync(path.join(ROOT, 'bms', n.replace(/_[^_]*$/, ''), n))), /\.pms$/i.test(n));
  if (!c.notes.length) continue;
  const st = ctx.stats(c);
  const {wav, bpmx, stopx, ...H} = c.H;
  out.push({n, H, keys: c.keys, scr: c.scr, fd: folders[n.replace(/_[^_]*$/, '')] || [], nk: c.notes.filter(x => x.l != 0).length,
    ns: c.notes.filter(x => x.l == 0).length,
    st: {...st, end: Math.round(st.end * 100) / 100, avg: Math.round(st.avg * 1000) / 1000}});
}
fs.writeFileSync(path.join(ROOT, 'data', 'catalog.json'), JSON.stringify(out));
console.log(out.length, 'charts in catalog');
