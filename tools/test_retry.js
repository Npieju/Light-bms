// ファイルの読み込みに失敗したときの動きを確かめる (GitHub Pages がたまに 503 を返すため)。
//   1. 目録・譜面・キー音・BGM の、どのファイルも最初の 1 回は 503 を返す
//      → 読み直して、選曲画面が出て、プレイでキー音が 1 つも欠けない
//   2. 選んだ譜面だけ、読み直しても読めない (3 回続けて 503)
//      → 選んだ行の下に知らせが出る。もう一度押すと読み直して、プレイが始まる
// 使い方: node tools/test_retry.js   (npm run test:retry)
const {chromium} = require('playwright');
const {serve} = require('./serve.js');

const CHART = 'haschemann_5.bms'; // 短い曲 (ハッシェマン「鬼ごっこ」5 鍵)
const SETTINGS = {folder: 'A', sel: CHART, skinPicked: true};

// 決まったパスへのリクエストに、fails(パス) が true のあいだ 503 を返すサーバ
function failingServer(fails) {
  let count = 0;
  return serve({
    intercept: (url, res) => {
      if (!fails(url)) return false;
      count++;
      res.writeHead(503);
      res.end();
      return true;
    },
  }).then(srv => ({...srv, failed: () => count}));
}

async function openGame(browser, url) {
  const page = await browser.newPage({viewport: {width: 1280, height: 800}});
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.addInitScript(s => localStorage.setItem('pf2-set', JSON.stringify(s)), SETTINGS);
  await page.goto(url);
  await page.waitForTimeout(5000); // 読み直しの待ち (最大 2 秒) を含めて落ち着くまで
  return page;
}
// プレイを始めて、読み込みが終わるのを待つ。プレイの見出しを返す (キー音が欠けると「（音声 n 個なし）」が付く)
async function playAndTitle(page, key) {
  await page.keyboard.press(key);
  await page.waitForSelector('#load', {state: 'hidden', timeout: 30000});
  await page.waitForTimeout(500);
  return page.textContent('#ht');
}
const unreadableMsg = page =>
  page.$eval('#songs', el => (el.querySelector('.sr.on + p.msg') || {}).textContent || '').catch(() => '');

(async () => {
  const browser = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']});
  const problems = [];

  // 1. どのファイルも最初の 1 回は 503
  {
    const seen = new Set();
    const srv = await failingServer(url => {
      if (!/^\/(data|bms)\//.test(url) || seen.has(url)) return false;
      seen.add(url);
      return true;
    });
    const page = await openGame(browser, srv.url);
    const songs = await page.$$eval('#songs .sr', rs => rs.length);
    const title = await playAndTitle(page, 'a');
    console.log(`1. 503 を返したファイル ${srv.failed()} 個 / 曲のリスト ${songs} 行 / プレイの見出し「${title}」`);
    if (!songs) problems.push('1: 曲のリストが空');
    if (/音声 \d+ 個なし/.test(title)) problems.push('1: キー音が欠けた');
    problems.push(...page.errors.map(e => '1: ' + e));
    await page.close();
    srv.close();
  }

  // 2. 選んだ譜面だけ 3 回続けて 503 (起動したときのプレビューの読み込みが 3 回とも失敗する)
  {
    let n = 0;
    const srv = await failingServer(url => url.endsWith('/' + CHART) && n++ < 3);
    const page = await openGame(browser, srv.url);
    const msg = await unreadableMsg(page);
    const title = await playAndTitle(page, 'Enter');
    const playing = await page.$eval('#hud', e => !e.hidden && document.getElementById('menu').hidden);
    await page.keyboard.press('Escape'); // 一時停止 → 曲選択に戻る
    await page.keyboard.press('q');
    await page.waitForSelector('#menu:not([hidden])');
    const msgAfter = await unreadableMsg(page);
    console.log(`2. 譜面への 503 ${srv.failed()} 回 / 知らせ「${msg}」/ もう一度押した後のプレイの見出し「${title}」`);
    if (!msg) problems.push('2: 読めない譜面の知らせが出ない');
    if (!playing) problems.push('2: もう一度押してもプレイが始まらない');
    if (msgAfter) problems.push('2: 読めた後も知らせが残っている');
    problems.push(...page.errors.map(e => '2: ' + e));
    await page.close();
    srv.close();
  }

  await browser.close();
  if (problems.length) {
    console.log('失敗:\n' + problems.join('\n'));
    process.exit(1);
  }
  console.log('読み込みの失敗: 大丈夫');
})();
