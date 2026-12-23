// しおり: 気に入った曲の印。曲 id の一覧をブラウザに保存する (収録曲だけ。手持ちの譜面はページを閉じると消えるため)。
import {store} from './core.js';
export {isFav, toggleFav};

const favs = new Set(store.get('favs', []));
const isFav = c => !!c.song && favs.has(c.song);
// 印を付ける・外す
function toggleFav(c) {
  if (!c.song) return;
  if (!favs.delete(c.song)) favs.add(c.song);
  store.set('favs', [...favs]);
}
