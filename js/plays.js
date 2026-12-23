// 曲ごとのプレイ回数を、評価サーバ (server/) で数える。開発者モードでなくても数える。
// 送るのは曲の id と譜面のファイル名だけ (テスター id・名前など、誰が遊んだかが分かるものは送らない。サーバも IP などを残さない)。
// 数えるのは、公開しているサイト (config.js の SITE_ORIGIN) で、収録曲の譜面を自分で演奏し始めたとき (おてほんと手持ちの譜面は数えない)。
import {RATE_API_DEFAULT, SITE_ORIGIN} from './config.js';
export {countPlay};

function countPlay(c) {
  if (location.origin != SITE_ORIGIN || !c.song) return; // c.song があるのは収録曲の譜面だけ (目録から作ったもの)
  fetch(RATE_API_DEFAULT + '/play', {
    method: 'POST',
    body: JSON.stringify({song: c.song, chart: c.key}), // text/plain で送る (CORS の事前確認を省く)
    keepalive: true,
  }).catch(() => {}); // 数えられなくても遊ぶのには関係ない
}
