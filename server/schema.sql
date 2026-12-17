-- テスターの票: ボタンを押すたびに 1 行
CREATE TABLE IF NOT EXISTS votes (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  tester TEXT NOT NULL,
  name   TEXT,
  song   TEXT NOT NULL,
  chart  TEXT,
  rating TEXT NOT NULL CHECK (rating IN ('nice', 'ok', 'garbage')),
  at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS votes_song ON votes (song);
