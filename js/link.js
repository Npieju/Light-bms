// 曲へのリンク: 選んでいる譜面のファイル名を、アドレスの # に入れておく (アドレスをそのまま送れば、同じ譜面が選ばれて開く)。
import {charts} from './library.js';
import {findable, reveal, renderMenu} from './menu.js';
import {attract} from './screens.js';
import {game} from './game.js';
export {syncLink, openLink, initLink};

let timer = 0;
// 選んだ譜面をアドレスに書く。続けて選んだときは最後のものだけ (ブラウザは短い時間に何度も書き換えると断る)
function syncLink(c) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      history.replaceState(null, '', c.song ? '#' + encodeURIComponent(c.key) : location.pathname + location.search);
    } catch (e) {} // 書けない場所 (ほかのページに埋め込まれたときなど) では何もしない
  }, 400);
}
// アドレスに譜面があれば、それを選ぶ (知らない譜面・ふつうの人に見せない譜面なら何もしない)。選んだら true
function openLink() {
  let key = '';
  try {
    key = decodeURIComponent(location.hash.slice(1));
  } catch (e) {} // 壊れた書き方
  const c = key && charts.find(x => x.song && x.key == key && findable(x));
  if (c) reveal(c);
  return !!c;
}

// 起動時に一度だけ main.js から呼ぶ: 開いたままアドレスを替えたとき
function initLink() {
  addEventListener('hashchange', () => {
    if (game.mode != 'menu' || !openLink()) return;
    renderMenu(true);
    attract();
  });
}
