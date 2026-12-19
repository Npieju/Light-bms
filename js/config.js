// 設定 (データだけ。ほかのファイルを使わない)。tools/ratings.py も node でこのファイルを import して読む。
export {RATE_API_DEFAULT};

// テスターの評価のサーバ (server/ を公開した URL)。?dev&api=URL で開くと、その URL に替えられる (ブラウザに覚える)
const RATE_API_DEFAULT = 'https://klavierstueck-ratings.npieju.workers.dev';
