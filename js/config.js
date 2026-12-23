// 設定 (データだけ。ほかのファイルを使わない)。tools/ratings.py も node でこのファイルを import して読む。
export {RATE_API_DEFAULT, SITE_ORIGIN};

// テスターの評価のサーバ (server/ を公開した URL)。?dev&api=URL で開くと、その URL に替えられる (ブラウザに覚える)
const RATE_API_DEFAULT = 'https://klavierstueck-ratings.npieju.workers.dev';
// 公開しているサイト。曲ごとのプレイ回数はここで遊んだときだけ数える (手元の確認や検査の道具で数を汚さないように)
const SITE_ORIGIN = 'https://npieju.github.io';
