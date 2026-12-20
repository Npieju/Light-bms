// 操作の流れを決まった順に送り、1 手ごとの状態 (見えている画面・設定・フォーカス・見出し・評価の票と通信) を書き出す。
// 入力や画面の処理を作り替えたときに、動きが変わっていないかを前後の出力の diff で確かめるため
// (見た目は ui_snapshots.js、譜面の読み方は compare_parse.js で確かめる)。
// 使い方: node tools/ui_actions.js <出力ファイル>   (npm run actions -- <出力ファイル>)
//   作業の前と後に 1 回ずつ書き出して diff <前> <後>。同じなら動きは変わっていない
// ゲームは自分で配信し、乱数を固定し、評価サーバ (?dev) への通信は差し替える (本物には送らない)。
const {chromium} = require('playwright');
const fs = require('fs');
const {serve} = require('./serve.js');

const out = process.argv[2];
if (!out) {
  console.log('使い方: node tools/ui_actions.js <出力ファイル>');
  process.exit(1);
}

// ---- 操作の流れ。キーの名前は Playwright の keyboard.press の書き方。'WAIT' は 2.5 秒待つ
const KEYS = [
  'x', // 起動したときの遊び方を閉じる
  ...['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowUp'], // 選曲: 曲と難易度 (最初の曲に戻る)
  ...['7', '0', '5', '0'], // キー数の絞り込み
  ...['h', 'ArrowRight', 'Escape'], // 遊び方
  ...['s', 'ArrowDown', 'ArrowDown', 'ArrowRight', 's'], // 設定 (キーで行を選んで値を変える)
  ...['q', 'w', 'w', 'w', 'w', 'e', 'Escape'], // 下段のオプション: ランダム、ゲージ (一周して NORMAL に戻す。演奏が途中で終わらないように)、速さの調整のパネル
  ...['r', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'Escape', 'Escape'], // 演奏設定
  ...['Alt+ArrowDown', 'Control+Enter'], // 修飾キーつきは選曲のキーにしない
  ...['Enter', 'WAIT'], // 演奏
  ...['ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'd'], // 速さ・SUDDEN+、鍵盤のキー
  ...['Escape', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'Escape'], // 一時停止: ↑↓ で選ぶ、Esc でつづける
  ...['p', 'r', 'WAIT'], // 一時停止して、はじめから
  ...['p', 'q', 'WAIT'], // 一時停止して、曲選択へ
  ...['a', 'WAIT', 'WAIT', 'WAIT', 'WAIT', 'WAIT', 'WAIT', 'WAIT', 'WAIT', 'WAIT', 'WAIT'], // おてほんで最後まで (約 20 秒)
  ...['ArrowDown', 'Enter', 'WAIT'], // 結果: Enter でもう一度
  ...['Escape', 'q', 'WAIT'], // 一時停止して、曲選択へ
];
const SETTINGS = {folder: 'A', sel: 'haschemann_5.bms', kf: 'all', skinPicked: true}; // 短い曲 (約 20 秒)

// ---- ページの中で動かす: 今の状態
function pageState() {
  const shown = ['intro', 'help', 'res', 'pause', 'set', 'adj', 'menu', 'load', 'hud'].filter(id => {
    const e = document.getElementById(id);
    return e && !e.hidden;
  });
  const s = JSON.parse(localStorage.getItem('pf2-set') || '{}'),
    ae = document.activeElement,
    text = id => (document.getElementById(id) || {}).textContent;
  return JSON.stringify({
    shown,
    settings: {sel: s.sel, kf: s.kf, folder: s.folder, dp: s.dp, rand: s.rand, gauge: s.gauge, hs: s.hs, sud: s.sud},
    focus: ae && (ae.id || ae.className),
    title: text('ht'),
    result: !document.getElementById('res').hidden ? [text('rt'), text('rl'), text('rs')] : null,
    setKbd: document.getElementById('set').classList.contains('kbd'),
  });
}
function fixRandom() {
  let s = 1;
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
}

async function openPage(browser, url, sent) {
  // 音を自動で鳴らせない設定で開く (起動したときの遊び方が出る)
  const page = await browser.newPage({viewport: {width: 1280, height: 800}});
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.addInitScript(fixRandom);
  await page.addInitScript(s => localStorage.setItem('pf2-set', JSON.stringify(s)), SETTINGS);
  await page.route(/workers\.dev\//, r => {
    sent.push(r.request().method() + ' ' + new URL(r.request().url()).pathname);
    r.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {'access-control-allow-origin': '*'},
      body: r.request().method() == 'POST' ? '{"ok":true}' : '{}',
    });
  });
  await page.goto(url);
  await page.waitForTimeout(3000);
  return page;
}

(async () => {
  const srv = await serve();
  const browser = await chromium.launch();
  const lines = [];

  // 1. キー操作
  {
    const page = await openPage(browser, srv.url, []);
    lines.push('# キー操作', 'start ' + (await page.evaluate(pageState)));
    for (const k of KEYS) {
      if (k == 'WAIT') await page.waitForTimeout(2500);
      else await page.keyboard.press(k);
      await page.waitForTimeout(350);
      await page.waitForSelector('#load', {state: 'hidden', timeout: 30000}); // キー音の読み込みの速さで結果が変わらないように
      lines.push(k + ' ' + (await page.evaluate(pageState)));
    }
    lines.push(...page.errors.map(e => 'ページのエラー: ' + e));
    await page.close();
  }

  // 2. 開発者モードの評価のボタン: 押す (+1)・右クリック (-1)・横にはじく (-1)
  {
    const sent = [];
    const page = await openPage(browser, srv.url + '?dev', sent);
    await page.keyboard.press('x');
    await page.waitForTimeout(500);
    const votes = () =>
      page.$$eval('#drate [data-r]', bs =>
        bs.map(b => `${b.dataset.r} ${b.querySelector('small').textContent}`).join(', '),
      );
    lines.push('# 評価のボタン (?dev)', 'start ' + (await votes()));
    const btn = '#drate [data-r="ok"]';
    await page.click(btn);
    await page.waitForTimeout(300);
    lines.push('押す ' + (await votes()));
    await page.click(btn, {button: 'right'});
    await page.waitForTimeout(300);
    lines.push('右クリック ' + (await votes()));
    await page.click(btn);
    await page.waitForTimeout(300);
    lines.push('押す ' + (await votes()));
    const box = await page.locator(btn).boundingBox();
    await page.mouse.move(box.x + 10, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 60, box.y + box.height / 2, {steps: 4});
    await page.mouse.up();
    await page.waitForTimeout(300);
    lines.push('横にはじく ' + (await votes()));
    await page.waitForTimeout(2500); // 票はまとめて送られる
    lines.push('評価サーバへの通信: ' + sent.sort().join(', '));
    lines.push(...page.errors.map(e => 'ページのエラー: ' + e));
    await page.close();
  }

  await browser.close();
  srv.close();
  fs.writeFileSync(out, lines.join('\n') + '\n');
  console.log(`${lines.length} 行 → ${out}`);
})();
