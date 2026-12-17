-- テスターの評価: テスター 1 人につき曲ごとに 1 件 (付け直すと上書き)
CREATE TABLE IF NOT EXISTS ratings (
  tester TEXT NOT NULL,
  song   TEXT NOT NULL,
  rating TEXT NOT NULL CHECK (rating IN ('nice', 'ok', 'garbage')),
  chart  TEXT,
  name   TEXT,
  at     TEXT NOT NULL,
  PRIMARY KEY (tester, song)
);
