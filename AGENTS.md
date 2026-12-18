# AGENTS.md — このリポジトリで作業するエージェントへのメモ

作業を始める前に読み、作業で分かったこと・決めたことはここに書き足す。古くなった記述は消す（追記だけで膨らませない）。

## 何か

Klavierstück: ブラウザで遊ぶキー音つきの BMS 型音楽ゲーム。公開は GitHub Pages（https://npieju.github.io/Light-bms/）。
収録曲は Mutopia Project の楽譜（LilyPond → MIDI）から Python で譜面とキー音を作る。

## 守ること

- **言葉**: ユーザーとの会話・画面の文言・コメント・コミットメッセージは日本語。
- **公開**: `main` に push したら同じものを `main:gh-pages` にも push する（Pages は gh-pages から出ている）。
- **ほかのセッション**: 別の Claude のセッションが同じリポジトリを同時に触ることがある（選曲画面・スキン・設定など）。push の前に必ず `git fetch` して `origin/main` に rebase し、ぶつかったら両方の変更を残す。
- **開発者モード** (`?dev`、`?dev=0` で解除): テスター用の評価ボタンと Quarantine フォルダ。`?dev` なしでは UI も通信もテスター id も一切出さない。
- **隔離**: `tools/fame.json` の `q` がある曲（再生がまともに聴けない）は Quarantine だけに入れ、ふつうの人には見せない。戻す仕組みは作らない。
- **個人情報**: ユーザーのメールアドレスなどを外部への通信に入れない。秘密（トークン・ADMIN_KEY）をコミットしない。
- **見た目の好み**（ユーザーから何度も言われていること）: 余計な説明文・案内・キャッチコピーを足さない。楽譜スキンは角丸にしない。立体的・光沢のあるボタンにしない（淡い平らな塗り）。文字は控えめな大きさ。無粋なものを嫌う。
- **譜面の決まり**（`tools/gen_charts.py` の assign）: 同じ音の連打は同じレーンの縦連にする。違う音が同じレーンに速く続く形（トリル型の縦連）は避ける。同時の音は左が低く右が高い。14KEY は左 7 列＝楽譜の左手、右 7 列＝右手（左手が高い音を弾いても左のまま。高低の決まりは片手の中で守る）。

## 構成（2026-12 時点。作り替え中、下の「作り替えの計画」を参照）

| 場所 | 中身 |
| --- | --- |
| `index.html` | ゲーム本体の HTML（画面の骨組み）。CSS と JS を読む |
| `js/` | ゲームの処理。`core` → `help` → `words` → `bms` → `audio` → `library` → `menu` → `settings` → `game` → `render` → `screens` → `input` → `boot` の順に、ふつうの `<script>`（モジュールではない）で読む。トップレベルの `const`・`function` は全ファイル共通の名前 |
| `css/` | 見た目。`index.html` から `base` → `menu` → `menu-wide` → `panels` → `skin-score` → `result` → `motion` の順に読む（順番で効き方が決まるので変えない）。画像は `../img/` |
| `bms/<曲id>/` | 譜面（`<曲id>_<種類>.bms/.bme/.pms`、350 曲・2,920 個） |
| `bms/keys/<楽器>/` | キー音 FLAC 6,469 個（全曲で共通。ピアノは `pf`、ほかは名前の頭 2 文字）。譜面の `#WAV` は `../keys/<楽器>/<名前>.flac`。置き場所の決まりは `tools/paths.py` |
| `data/` | ゲームが読むデータ: `catalog.json`（選曲用の目録。`tools/make_catalog.js`）、`folders.json`、`index.json`（譜面の一覧）、`bgm.json`（選曲画面の BGM。`tools/make_bgm.py`） |
| `img/` | スキンのテクスチャ、アイコン |
| `server/` | テスターの評価を集めるサーバ（Cloudflare Workers + D1）。公開済み。説明は `server/README.md` |
| `tools/midi_songs.py` | 曲の定義（区間・テンポ・パートの役割と楽器）と演奏の表情付け |
| `tools/gen_charts.py` | 譜面・フォルダ・目録を作る。全曲で数時間（4 並列で 2 時間ほど） |
| `tools/fame.json` | 曲ごとの有名さ・分類・隔離の理由 `q`・点検の判定 `grade`（A/B/C） |
| `tools/make_samples.py` / `make_gm_samples.py` | キー音を作る（Salamander / FluidR3_GM） |
| `tools/paths.py` | ファイルの置き場所の決まり（譜面・キー音・データ）。ツールはここから場所を得る |
| `tools/ui_snapshots.js` / `ui_compare.py` | 画面の写真を撮って前後を比べる（作り替えの確認用） |

譜面のファイル名（例 `elise_7.bme`）は、ゲームの中で譜面の key として使われ、ブラウザに保存した記録・選んだ曲・評価の曲 id（`_` より前）に使われている。**変えると保存した記録が消える**ので変えない。

## 作業の手順

- ローカルで見る: リポジトリの一番上で `python3 -m http.server 8767`、`http://localhost:8767/`（`?dev` で開発者モード）。
- 見た目を変えない作り替えの確認: 作業前に `node tools/ui_snapshots.js <前>`、作業後に `node tools/ui_snapshots.js <後>`、`python3 tools/ui_compare.py <前> <後>` が全部「同じ」で、エラーなし。プレイ中・一時停止の写真（`.nocompare.png`）は目で見る。
- 譜面を作り直す: `python3 tools/gen_charts.py [曲id …]`。全曲は時間がかかるので、曲 id を 4 つに分けて並べて走らせ、最後に `python3 tools/gen_charts.py __none__`（一覧・フォルダ・目録だけ作り直す）。**引数なしで実行すると最初に全部の譜面を消す**ので、途中で止めたら `git checkout -- bms` で戻す。
- 評価サーバを更新: `server/` で `npx wrangler deploy`（`CLOUDFLARE_API_TOKEN` は環境の秘密として保存済み。値はこちらからは見えない）。

## 作り替えの計画

ユーザーの依頼（2026-12-18）: bms フォルダの中身と index.html が構造化されていないので、メモを取りながら確実に改善する。
1 段ずつ、写真で見た目が変わらないことを確かめて push する。

- [x] 1. 現状をこのファイルにまとめ、写真で前後を比べる道具（`tools/ui_snapshots.js`・`ui_compare.py`）を入れる
- [x] 2. 遊ぶためのデータ（`catalog.json`・`folders.json`・`index.json`・`bgm.json`）を `bms/` から `data/` へ
- [x] 3. index.html の CSS を `css/` のファイルに分ける（今の節ごと）
- [x] 4. index.html の JS を `js/` の、順番に読むファイルに分ける。今は 1 つの `{ … }` の中にあり、グローバルに出すと `top`・`name`・`status` などの window の名前とぶつかるので、先に確かめる
- [x] 5. `bms/` を曲ごとのフォルダ（`bms/<曲id>/`）と、共通のキー音（`bms/keys/`）に分ける。譜面の `#WAV` は相対パス。譜面の key（ファイル名）は変えない
- [ ] 6. `tools/` の整理（曲の定義と処理を分ける、点検レポートのスクリプトを入れる など）

## 決めたこと・分かったこと（新しいものを上に）

- 2026-12-18: bms/ を曲ごとのフォルダと共通のキー音（`bms/keys/<楽器>/`）に分けた。譜面は作り直さず `#WAV` の行だけ書き換えて移し、`gen_charts.py` で作り直したもの（ハッシェマン 9 譜面）とバイト単位で一致することを確かめた。ゲームは `chartURL(key)`・`keyURL(#WAV の名前)`（js/core.js）で場所を出す。キー音のキャッシュは `#WAV` の文字列（`../keys/…`）で引くので、BGM（data/bgm.json）も同じ書き方にしてある。
- 2026-12-18: ほかの BMS プレイヤーで遊ぶ場合、`#WAV` の `../` に対応している必要がある（beatoraja などでの確認はしていない）。

- 2026-12-18: JS は元の節の切れ目で分けた（中身の整理はまだ）。**落とし穴**: 1 つの `{ … }` の中では後ろの `function` も最初から呼べた（巻き上げ）が、ファイルを分けると、**ファイルを読んでいる最中（トップレベル）に、後ろのファイルの関数は呼べない**。`typeof f=='function'` で守っていた所は黙って飛ばされる（遊び方が空になった）。新しく書くときは、トップレベルで呼ぶ関数は前のファイルに置くか、起動後（boot）に呼ぶ。`renderHelp` は words.js の `applySkin` から起動時に呼ばれるので `js/help.js` として words.js の前に読む。
- 2026-12-18: `tools/make_catalog.js` は index.html の `<script src>` の順に js/ のファイルをつなげて、`parseBMS` と `stats` を切り出す。
- 2026-12-18: 写真の道具に結果画面（ハッシェマン 5鍵 を、おてほんで最後まで）を入れた。乱数と時刻を固定しているので、結果の数字も毎回同じ。

- 2026-12-18: CSS は中身を並べ替えずに、元の節の切れ目でファイルに分けた（節の中身の整理はまだ）。写真は 3 つのスキンで前後同じ。
- 2026-12-18: スキンは設定の `skinPicked` が無いと楽譜に戻される（`S.skinPicked`）。写真の道具で別のスキンを撮るときは両方入れる。

- 2026-12-18: `data/bgm.json` のキー音の名前は `bms/` からの相対（ゲームは `'bms/'+名前` で読む）。キー音の場所を変えるとき（手順 5）は一緒に変える。

- 2026-12-18: 写真の比べ方。プレビューのアニメーションは `performance.now` と `requestAnimationFrame` を止めると毎回同じ写真になる。乱数と `Date.now` も固定。
