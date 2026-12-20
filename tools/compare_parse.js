// 譜面の読み方 (js/bms.js の parseBMS) を変えたときに、読んだ結果が変わっていないかを確かめる。
// git の版の js/bms.js と今の js/bms.js で、全部の譜面と、変わった書き方を詰めた手作りの譜面を読み比べる。
// 使い方: node tools/compare_parse.js [比べる版 (省略すると HEAD)]   (npm run compare:parse)
//   例: node tools/compare_parse.js HEAD~3
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  {execFileSync} = require('child_process'),
  {pathToFileURL} = require('url');
const ROOT = path.resolve(__dirname, '..');

// 手作りの譜面: #RANDOM / #IF、#LNOBJ、一時停止 (#STOP)、テンポの変化 (03・08)、小節の長さ (02)、14KEY の 2P 側、
// 2P のスクラッチ (自動で鳴る音)、ロングノーツのチャンネル、自動で鳴る音
const EXTRA_BMS = [
  '#PLAYER 3',
  '#BPM 120',
  '#LNOBJ ZZ',
  '#STOP01 96',
  '#BPM02 90',
  '#RANDOM 2',
  '#IF 1',
  '#00111:01',
  '#ENDIF',
  '#IF 2',
  '#00112:01',
  '#ENDIF',
  '#ENDRANDOM',
  '#00102:0.75',
  '#00109:0001',
  '#00108:0200',
  '#00103:00FF',
  '#00211:01ZZ',
  '#00221:0101',
  '#00226:01',
  '#00261:0101',
  '#00351:01000001',
  '#00416:01',
  '#00401:0102',
].join('\n');
// PMS: 同じものの 2P 側をロングノーツ (52・56) にしたもの
const EXTRA_PMS = EXTRA_BMS.replace('#PLAYER 3\n', '').replace(/#002(2|6)/g, '#005$1');

async function main() {
  const rev = process.argv[2] || 'HEAD';
  const oldSrc = execFileSync('git', ['show', `${rev}:js/bms.js`], {cwd: ROOT});
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-parse-'));
  const oldFile = path.join(tmp, 'bms.mjs');
  fs.writeFileSync(oldFile, oldSrc);
  const oldM = await import(pathToFileURL(oldFile).href);
  const newM = await import(pathToFileURL(path.join(ROOT, 'js', 'bms.js')).href);
  fs.rmSync(tmp, {recursive: true});

  // #RANDOM の乱数は、前と後で同じ並びになるよう、読むたびに同じ種から始める
  let seed = 0;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const read = (m, text, pms) => {
    seed = 7;
    return JSON.stringify(m.parseBMS(text, pms));
  };

  const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'index.json'), 'utf8'));
  const charts = index.map(({song, chart}) => {
    const file = path.join(ROOT, 'bms', song, chart);
    return [`bms/${song}/${chart}`, newM.decodeText(fs.readFileSync(file)), chart.endsWith('.pms')];
  });
  charts.push(['(手作りの BMS)', EXTRA_BMS, false], ['(手作りの PMS)', EXTRA_PMS, true]);
  const diff = charts.filter(([, text, pms]) => read(oldM, text, pms) != read(newM, text, pms)).map(([name]) => name);
  console.log(
    `${rev} と今の parseBMS で ${charts.length} 譜面を読み比べた: ${diff.length ? diff.length + ' 個違う' : '全部同じ'}`,
  );
  if (diff.length) {
    console.log(diff.slice(0, 20).join('\n'));
    process.exit(1);
  }
}

main();
