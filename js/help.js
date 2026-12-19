// 遊び方の中身 (遊び方の画面と、起動したときの小さな画面の 3 ステップ)。
import {$} from './core.js';
import {vocab} from './words.js';
export {renderHelp};

function renderHelp() {
  const ds = [2, 3, 4].map(d => vocab.ds[d]).join(' / '),
    row = ([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`,
    J = vocab.judge,
    g = vocab.gauge;
  $('hsteps').innerHTML = $('isteps').innerHTML =
    `<li><b>曲を選ぶ</b></li>` +
    `<li><b>難易度を選ぶ</b><span>${vocab.grade ? ds : `<span class="dyn">${ds}</span>（右ほど難しい）`}　<span class="nw">数字はレベル（大きいほど難しい）</span></span></li>` +
    `<li><b>${vocab.t.play} でスタート</b><span>${vocab.t.step3}</span></li>`;
  $('hplay').innerHTML =
    `<kbd>↑</kbd><kbd>↓</kbd> ${vocab.t.hs}　<kbd>←</kbd><kbd>→</kbd> ${vocab.t.sud}　<kbd>ESC</kbd> 一時停止`;
  $('hsel').innerHTML =
    `<kbd>↑</kbd><kbd>↓</kbd> 曲　<kbd>←</kbd><kbd>→</kbd> 難易度　<kbd>ENTER</kbd> 演奏　<kbd>A</kbd> ${vocab.t.autoJ}<br><kbd>0</kbd><kbd>4</kbd><kbd>5</kbd><kbd>7</kbd><kbd>9</kbd> キー数（0 は${vocab.t.all}）　<kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd><kbd>R</kbd> ${vocab.t.random}・${vocab.t.gauge}・${vocab.t.hs}・演奏設定　<kbd>S</kbd> 設定　<kbd>H</kbd> 遊び方`;
  $('hpause').innerHTML =
    `<kbd>ESC</kbd> つづける　<kbd>R</kbd> はじめから　<kbd>Q</kbd> 曲選択にもどる　<kbd>↑</kbd><kbd>↓</kbd> 選んで <kbd>ENTER</kbd>`;
  $('hres').innerHTML = `<kbd>ENTER</kbd> もう一度　<kbd>ESC</kbd> 曲選択`;
  $('hset').innerHTML =
    `<kbd>↑</kbd><kbd>↓</kbd> 項目　<kbd>←</kbd><kbd>→</kbd> 変える　<kbd>ENTER</kbd> 決定　<kbd>1</kbd>〜<kbd>4</kbd> タブ　<kbd>ESC</kbd> 閉じる`;
  $('hp1').innerHTML = [
    [J[0], '2 点'],
    [J[1], '1 点'],
    [J[2], '0 点、コンボは続く'],
    [J[3] + ' / ' + J[4], 'コンボが切れる'],
    [vocab.t.ex, vocab.t.exNote],
    [vocab.fast + ' / ' + vocab.slow, '早すぎ / 遅すぎ'],
  ]
    .map(row)
    .join('');
  $('hp2').innerHTML = [
    [g.aeasy, '終了時 60% 以上でクリア'],
    [g.easy + ' / ' + g.normal, '終了時 80% 以上でクリア'],
    [g.hard + ' / ' + g.exhard, '0% でその場で終了'],
    [vocab.t.lampT, vocab.lamp.slice(1).join(' ＜ ')],
  ]
    .map(row)
    .join('');
}
