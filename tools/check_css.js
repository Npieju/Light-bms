// css/ が、見た目の決まりを守っているかを調べる。
// 使い方: npm install (初めだけ) → node tools/check_css.js
// 決まり:
//   1. index.html は css/ のファイルを全部、ちょうど 1 回ずつ、ORDER の順に読む
//      (CSS は後ろのものが前のものを上書きするので、順番がそのまま決まりになる)
//   2. スキン別の指定 (セレクタが html[data-skin='名前'] で始まるもの) は、skin-名前.css に書く。
//      例外は tokens.css (スキンごとの変数だけを書く)
//   3. skin-名前.css には、そのスキンの指定だけを書く (どの規則も html[data-skin='名前'] で始まる)
//   4. url() の画像は実在する (css/ からの相対パス)
const postcss = require('postcss');
const fs = require('fs'),
  path = require('path');
const ROOT = path.join(__dirname, '..');
const CSS = path.join(ROOT, 'css');
// 読む順番: 変数 → 土台 → 部品 → スキンの上書き → 動き
const ORDER = [
  'tokens',
  'base',
  'controls',
  'menu',
  'menu-wide',
  'settings',
  'play',
  'dialogs',
  'rating',
  'result',
  'numerals',
  'skin-score',
  'skin-classic',
  'motion',
];
const problems = [];
const bad = (f, msg) => problems.push(`${f}: ${msg}`);

// 1. 読む順番
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const linked = [...html.matchAll(/<link rel="stylesheet" href="css\/([^"]+)\.css">/g)].map(m => m[1]);
const files = fs
  .readdirSync(CSS)
  .filter(f => f.endsWith('.css'))
  .map(f => f.slice(0, -4));
if (linked.join() != ORDER.join()) bad('index.html', `css/ の読む順番が決まりと違う: ${linked.join(' → ')}`);
for (const f of files) if (!ORDER.includes(f)) bad(`css/${f}.css`, 'ORDER にない (tools/check_css.js の ORDER に足す)');

for (const f of files) {
  const root = postcss.parse(fs.readFileSync(path.join(CSS, f + '.css'), 'utf8'));
  const skinFile = (f.match(/^skin-(\w+)$/) || [])[1];
  root.walkRules(rule => {
    if (rule.parent.type == 'atrule' && rule.parent.name == 'keyframes') return;
    const line = rule.source.start.line;
    const skins = rule.selectors.map(s => (s.match(/^html\[data-skin='(\w+)'\]/) || [])[1] || null);
    const onlyVars = rule.nodes.every(d => d.type != 'decl' || d.prop.startsWith('--') || d.prop == 'color-scheme');
    if (skinFile) {
      // 3. スキンのファイルには、そのスキンの指定だけ
      if (skins.some(s => s != skinFile)) bad(`css/${f}.css:${line}`, `${skinFile} スキン以外の指定 ${rule.selector}`);
    } else if (skins.some(s => s)) {
      // 2. スキン別の指定はスキンのファイルに (変数だけは tokens.css に)
      if (!(f == 'tokens' && onlyVars))
        bad(`css/${f}.css:${line}`, `スキン別の指定は skin-名前.css に書く: ${rule.selector}`);
    }
  });
  // 4. url() の画像
  root.walkDecls(d => {
    for (const m of d.value.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
      if (/^(data:|https?:)/.test(m[1])) continue;
      if (!fs.existsSync(path.join(CSS, m[1]))) bad(`css/${f}.css:${d.source.start.line}`, `画像がない ${m[1]}`);
    }
  });
}

if (problems.length) {
  console.log(problems.join('\n'));
  process.exit(1);
}
console.log(`css/ の ${files.length} ファイル: 決まりどおり`);
