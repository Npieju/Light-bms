-- テスターの票: ボタンを押すたびに 1 行 (イベントの記録)。取り消し (右クリック・フリック) は delta = -1 の行
CREATE TABLE IF NOT EXISTS votes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  received_at TEXT NOT NULL,   -- サーバが受け取った時刻 (UTC)
  at          TEXT,            -- ボタンを押した時刻 (テスターの端末の時計、UTC)
  ip          TEXT,            -- 接続元の IP (CF-Connecting-IP)
  country     TEXT,            -- 接続元の国 (Cloudflare の推定)
  ua          TEXT,            -- ブラウザ (User-Agent)
  tester      TEXT NOT NULL,   -- テスターの id (端末ごと)
  name        TEXT,            -- テスターが入れた名前 (任意)
  song        TEXT NOT NULL,   -- 曲の id
  chart       TEXT,            -- 譜面のファイル名
  rating      TEXT NOT NULL CHECK (rating IN ('nice', 'ok', 'garbage')),
  delta       INTEGER NOT NULL DEFAULT 1 CHECK (delta IN (1, -1)),  -- 1 = 票、-1 = 取り消し
  place       TEXT             -- 押した画面 (result / pause / menu)
);
CREATE INDEX IF NOT EXISTS votes_song ON votes (song, received_at);

-- 曲ごとのプレイ回数: 譜面ごとに 1 行。プレイを始めるたびに n を 1 足す (誰が遊んだかは記録しない)
CREATE TABLE IF NOT EXISTS plays (
  chart TEXT PRIMARY KEY,      -- 譜面のファイル名 (例 elise_7.bme)
  song  TEXT NOT NULL,         -- 曲の id
  n     INTEGER NOT NULL DEFAULT 0
);
