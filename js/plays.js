// 曲ごとのプレイ回数。サーバ (server/ の /play・/plays) で数え、選曲画面の選んだ曲の行に出す。
// 数えるのは、収録曲の譜面でスコアが記録されたとき (結果画面まで行ったとき。おてほん・途中でやめたとき・読み込み中の離脱は数えない)。
// 送るのは曲の id と譜面のファイル名だけ。公開しているサイト (config.js の SITE_ORIGIN) で遊んだときだけ送る (手元の確認や検査の道具で数を汚さないように)。
import {RATE_API_DEFAULT, SITE_ORIGIN} from './config.js';
export {loadPlays, countPlay, playsMark};

let counts = {}; // 譜面のファイル名 → {song, n}

// サーバの回数を読む (起動したときに 1 回)
async function loadPlays() {
  try {
    const r = await fetch(RATE_API_DEFAULT + '/plays');
    if (r.ok) counts = await r.json();
  } catch (e) {} // 読めなくても遊ぶのには関係ない
}
// スコアが記録されたとき (game.js の finish)。c.song があるのは収録曲の譜面だけ (目録から作ったもの)
function countPlay(c) {
  if (!c.song || location.origin != SITE_ORIGIN) return;
  const e = (counts[c.key] = counts[c.key] || {song: c.song, n: 0});
  e.n++; // 選曲画面に戻ったときに、自分の 1 回も出す
  fetch(RATE_API_DEFAULT + '/play', {
    method: 'POST',
    body: JSON.stringify({song: c.song, chart: c.key}), // text/plain で送る (CORS の事前確認を省く)
    keepalive: true,
  }).catch(() => {});
}
// 曲のプレイ回数 (その曲のすべての譜面の合計) を、選曲画面に出す形 (▷1290) で
function playsMark(song) {
  let n = 0;
  for (const e of Object.values(counts)) if (e.song == song) n += e.n;
  return '▷' + n;
}
