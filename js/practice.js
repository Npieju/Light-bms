// 練習: 選んだ小節の区間を、テンポを変えたり片手だけにしたりして、繰り返し弾く。結果は出さず、記録にもプレイ回数にも残さない。
// 決めたことはこのページを開いているあいだだけ覚える (知らないうちに記録が残らない状態で遊び続けないように、保存しない)。
import {beatToTime} from './bms.js';
export {practice, practicing, openPractice, closePractice, setPractice, practiceBars, practiceChart};

// key: 練習している譜面 (していなければ '')、tempo: テンポ (%)、hand: 弾く手 ('both' / 'left' / 'right'。14KEY だけ)、
// from・to: 区間 (小節の番号。0 から。to の小節は含まない)
const practice = {key: '', tempo: 100, hand: 'both', from: 0, to: 0};
const BARS = 8; // 始めに選んでおく区間の長さ (小節)
const practicing = c => !!c && practice.key == c.key;

// 小節の頭の時刻 (秒) の一覧。最後の要素は、最後の音がある小節の終わり
function barTimes(c) {
  if (!c._bars) {
    const t = c.ms.map(beatToTime(c.segs)),
      last = Math.max(...c.notes.map(n => n.t), ...c.bgm.map(n => n.t));
    let n = 1;
    while (n < t.length - 1 && t[n] <= last + 1e-4) n++;
    c._bars = t.slice(0, n + 1);
  }
  return c._bars;
}
const practiceBars = c => barTimes(c).length - 1; // 小節の数
// 譜面 c の練習を選ぶ。now: 今の時刻 (秒)。その少し前の小節から BARS 小節を区間にする
function openPractice(c, now) {
  const t = barTimes(c),
    n = t.length - 1;
  let from = 0;
  while (from < n - 1 && t[from + 1] <= now - 2) from++;
  Object.assign(practice, {key: c.key, tempo: 100, hand: 'both', from, to: Math.min(n, from + BARS)});
}
function closePractice() {
  practice.key = '';
}
// 値を変える。区間のはじめとおわりが入れ替わらないように、もう一方も動かす
function setPractice(o) {
  Object.assign(practice, o);
  if (practice.from < practice.to) return;
  if ('from' in o) practice.to = practice.from + 1;
  else practice.from = practice.to - 1;
}
/* 練習用に作り直した譜面: 区間の外の音を除き、弾かない手のノーツは自動で鳴る音にし、時刻と BPM をテンポに合わせる。
   range: 区間の始まりと終わり (テンポを変えたあとの秒) */
function practiceChart(c) {
  const k = 100 / practice.tempo,
    t = barTimes(c),
    [t0, t1] = [t[practice.from], t[practice.to]],
    inside = n => n.t >= t0 - 1e-4 && n.t < t1 - 1e-4,
    mine = n => practice.hand == 'both' || c.keys != 14 || (practice.hand == 'left') == n.l <= 7,
    stretch = n => ({...n, t: n.t * k, et: n.et == null ? null : n.et * k}),
    notes = c.notes.filter(inside);
  return {
    ...c,
    H: {...c.H, bpm: c.H.bpm / k, total: 0},
    notes: notes.filter(mine).map(stretch),
    bgm: [...c.bgm.filter(inside), ...notes.filter(n => !mine(n))].map(stretch).sort((a, b) => a.t - b.t),
    segs: c.segs.map(s => ({...s, t: s.t * k, bpm: s.bpm / k})),
    range: [t0 * k, t1 * k],
    _bpm: null, // 速さの基準の BPM は数え直す (bms.js の baseBpm)
  };
}
