# AGENTS.md — このリポジトリで作業するエージェントへのメモ

作業を始める前に読み、作業で分かったこと・決めたことはここに書き足す。古くなった記述は消す（追記だけで膨らませない）。

## 何か

Klavierstück: ブラウザで遊ぶキー音つきの BMS 型音楽ゲーム。公開は GitHub Pages（https://npieju.github.io/Light-bms/）。
収録曲は Mutopia Project の楽譜（LilyPond → MIDI）から Python で譜面とキー音を作る。

## 方針

**他人に引き継いでも無理なく読める構成にする。暗黙のルールに頼らず、明白なコードにする**（ユーザーの方針、2026-12-18）。

- 依存はコードに書く（JS は `import`／`export`、Python は `import`）。「読む順番」「ファイル名の形」などの決まりに頼らない。
- 値の意味はデータに書く（例: 目録には譜面のファイル名から曲 id を推し量らせず、`song` と `path` を持たせる）。
- 決まりは検査できる形にする（`npm run check`）。決まりを足したら検査も足す。
- 長い処理は、名前の付いた関数に分ける（例: `render.js` の `draw` は拍の線・ノーツ・鍵盤・判定の文字…を順に呼ぶだけ）。関数の頭には、何をするか・引数と返すものを 1〜2 行で書く。

## 守ること

- **言葉**: ユーザーとの会話・画面の文言・コメント・コミットメッセージは日本語。
- **公開**: `main` に push したら同じものを `main:gh-pages` にも push する（Pages は gh-pages から出ている）。
- **ほかのセッション**: 別の Claude のセッションが同じリポジトリを同時に触ることがある（選曲画面・スキン・設定など）。push の前に必ず `git fetch` して `origin/main` に rebase し、ぶつかったら両方の変更を残す。
- **開発者モード** (`?dev`、`?dev=0` で解除): テスター用の評価ボタンと Quarantine フォルダ。`?dev` なしでは UI も通信もテスター id も一切出さない。
- **隔離**: `tools/fame.json` の `q` がある曲（再生がまともに聴けない）は Quarantine だけに入れ、ふつうの人には見せない。戻す仕組みは作らない。
- **個人情報**: ユーザーのメールアドレスなどを外部への通信に入れない。秘密（トークン・ADMIN_KEY）をコミットしない。
- **見た目の好み**（ユーザーから何度も言われていること）: 余計な説明文・案内・キャッチコピーを足さない。楽譜スキンは角丸にしない。立体的・光沢のあるボタンにしない（淡い平らな塗り）。文字は控えめな大きさ。無粋なものを嫌う。
- **譜面の決まり**（`tools/gen_charts.py` の assign）: 同じ音の連打は同じレーンの縦連にする。違う音が同じレーンに速く続く形（トリル型の縦連）は避ける。同時の音は左が低く右が高い。14KEY は左 7 列＝楽譜の左手、右 7 列＝右手（左手が高い音を弾いても左のまま。高低の決まりは片手の中で守る）。

## 構成

| 場所 | 中身 |
| --- | --- |
| `index.html` | ゲームの画面の骨組み（HTML）。`css/` と `js/main.js` を読む |
| `js/` | ゲームの処理（ES モジュール。下の「JS の決まり」） |
| `css/` | 見た目（下の「CSS の決まり」） |
| `bms/<曲id>/` | 譜面（`<曲id>_<種類>.bms/.bme/.pms`、350 曲・2,920 個） |
| `bms/keys/<楽器>/` | キー音 FLAC 6,469 個（全曲で共通。ピアノは `pf`、ほかは名前の頭 2 文字）。譜面の `#WAV` は `../keys/<楽器>/<名前>.flac` |
| `data/` | ゲームが読むデータ（下の「データの形」） |
| `img/` | スキンのテクスチャ、アイコン |
| `server/` | テスターの評価を集めるサーバ（Cloudflare Workers + D1）。公開済み。説明は `server/README.md` |
| `tools/paths.py` | ファイルの置き場所の決まり（譜面・キー音・データ・楽譜・MIDI）。Python の道具はここから場所を得る |
| `tools/songs.py` | 収録曲の定義（区間・テンポ・パートの役割と楽器）と、曲の並び（よみの順） |
| `tools/midi_songs.py` | MIDI から曲を組み立て、演奏の表情（強弱・テンポ・長さ）を付ける |
| `tools/keysounds.py` | キー音の決まり（名前の付け方、強さと長さの段、単音楽器）。譜面とキー音を作る道具がここから読む |
| `tools/render_ly.py` | 楽譜（`tools/ly/`、曲ごとの場所は `tools/ly/sources.json`）から演奏用の MIDI（`tools/midi/`）を作る |
| `tools/gen_charts.py` | 譜面・譜面の一覧・フォルダと、使うキー音の一覧 `tools/samples.txt` を作り、最後に目録（`make_catalog.js`）を作る。使い方は `--help`。全曲で数時間（`--jobs 4` で 2 時間ほど） |
| `tools/make_catalog.js` | 目録 `data/catalog.json` を作る（ゲームの `js/bms.js` を import して、ゲームと同じ読み方で数える） |
| `tools/fame.json` | 曲ごとの有名さ・分類・隔離の理由 `q`・点検の判定 `grade`（A/B/C） |
| `tools/make_samples.py` / `make_gm_samples.py` | `tools/samples.txt` のキー音を作る（ピアノは Salamander、ほかは FluidR3_GM） |
| `tools/make_bgm.py` | 選曲画面の BGM `data/bgm.json` を作る |
| `tools/ratings.py` | テスターの評価を評価サーバから集計する。`--apply` で、聴けないと判断された曲を `fame.json` の `q` に入れて隔離する（ユーザーが決めてから） |
| `tools/make_paper.py` | 楽譜スキンの紙のテクスチャ（`img/*.webp`） |
| `tools/make_icons.js` / `icons.html` | アイコンと共有用の画像（`icons.html` をブラウザで開いて PNG にする） |
| `tools/check_js.js` / `check_css.js` / `check_py.py` | `js/`・`css/`・`tools/` の Python が決まりを守っているかを調べる（まとめて `npm run check`） |
| `tools/requirements.txt` | Python の道具が使うもの（`pip install -r tools/requirements.txt`） |
| `tools/test_retry.js` | 読み込みに失敗したときの動きを確かめる: どのファイルも最初の 1 回は 503 でも、選曲画面が出てキー音が欠けない。選んだ譜面が読めないときは知らせが出て、もう一度押すと読み直す（`npm run test:retry`） |
| `tools/ui_snapshots.js` / `ui_compare.py` | 場面ごとに画面の写真と全要素の計算済みスタイルを書き出して、前後を比べる（見た目） |
| `tools/ui_actions.js` | 決まった操作の流れ（キー操作・結果画面・評価のボタン）を送り、1 手ごとの状態を書き出す。前後の出力を `diff` で比べる（動き。`npm run actions -- <出力>`） |
| `tools/compare_parse.js` | git の版の `js/bms.js` と今のもので、全部の譜面と手作りの変わった譜面を読み比べる（譜面の読み方。`npm run compare:parse [版]`） |
| `tools/serve.js` | 上の道具がゲームを開くときの、リポジトリのファイルをそのまま配信する小さなサーバ |
| `package.json` | 開発用の道具の依存（`npm install`）。ゲーム本体は依存なしで動く |

## JS の決まり（`node tools/check_js.js` で調べる）

- `js/` のファイルは ES モジュール。使う名前は `import`、外に出す名前は `export {…}` をファイルの頭に書く。
- ファイルのトップレベルには `import`・`export`・宣言（`const`／`let`／`function`）だけ。読み込んだときに実行すること（ボタンへの処理の割り当てなど）は `init…()` に入れ、`js/main.js` が順番に呼ぶ。起動の手順は `main.js` を読めば分かる。
- 選曲・設定・プレイなどの画面のファイルは互いに呼び合う（循環している）。そのため、宣言の初期値で import した名前を使うのは、循環していないファイル（`core.js`、データだけの `config.js`・`skins.js`・`rules.js`、`bms.js`）からだけにする。
- ほかのファイルの変数に代入しない。変えるのは宣言したファイルの関数で（例: `render.js` の `resetHud()`、`library.js` の `clearImported()`）。
- ゲームのファイル（目録・譜面・キー音・BGM）は `core.js` の `fetchBuffer`／`fetchJSON` で読む（`fetch` を直接使わない）。GitHub Pages がたまに返す 503 や通信の失敗のときに、間を空けて 2 回まで読み直す。
- `js/bms.js`（譜面の読み方）はブラウザの API 以外に依存しない。目録の道具が node から import する（`js/package.json` の `"type": "module"` は、node が js/ のファイルを ES モジュールとして読むためのもの）。

| ファイル | 中身 |
| --- | --- |
| `main.js` | 起動の手順（各ファイルの `init…()` を順に呼ぶ） |
| `core.js` | `$`（`document.getElementById`）、設定 `settings` の読み込み（`loadSettings`）と保存（`saveS`）、キャンバス `canvas`・`ctx`、キー音の場所（`keyURL`）、ファイルの読み込み（`fetchBuffer`・`fetchJSON`。失敗したら読み直す） |
| `config.js` / `skins.js` / `rules.js` | データ: 評価サーバの URL（`tools/ratings.py` も node で import して読む） / スキンの一覧と言葉づかい / ゲージの種類 |
| `words.js` | 今のスキンと言葉づかい（`applySkin`） |
| `help.js` | 遊び方の中身 |
| `bms.js` | BMS の読み方（`parseBMS`）と譜面の統計（`stats`） |
| `audio.js` | 音: キー音の読み込みと再生、選曲画面の BGM、操作の効果音 |
| `library.js` | 譜面の一覧（収録曲の目録、手持ちの譜面の読み込み） |
| `menu.js` | 選曲画面、テスターの評価（`?dev`） |
| `settings.js` | 設定、画面を見ながら調整、遊び方の画面 |
| `game.js` / `render.js` | ゲーム（判定・ゲージ・スコア） / 描画 |
| `screens.js` / `input.js` / `boot.js` | 画面遷移 / 入力 / 起動（目録を読んで選曲画面を出す） |

## CSS の決まり（`node tools/check_css.js` で調べる）

- `index.html` は css/ のファイルを、変数 → 土台 → 部品 → スキンの上書き → 動き の順に読む（CSS は後ろのものが前のものを上書きするので、この順番が決まり。順番は `tools/check_css.js` の `ORDER` と一致させる）。
- 部品のファイルには、全スキン共通の指定だけを書く。スキン別の指定は `skin-名前.css` に書き、どの規則も `html[data-skin='名前']` で始める（例外は `tokens.css` のスキンごとの変数）。
- LUMEN は `:root` の値そのもの（`tokens.css`）で、上書きのファイルは無い。
- 画像は `../img/`。CSS のファイルは全部 `css/` の直下に置く（変数の中の `url()` がどのファイルから見た相対パスになるかが、ブラウザによって違うため）。

| ファイル | 中身 |
| --- | --- |
| `tokens.css` | スキンごとの色・書体・画像の変数 |
| `base.css` | ページ全体と、要素（body・button・kbd など）の土台 |
| `controls.css` | 共通の操作部品: タブ・選択肢・スイッチ・ボタン・キーの印 |
| `menu.css` / `menu-wide.css` | 選曲画面（縦の画面・スマホ）/ 横の広い画面での見開き |
| `settings.css` | 設定と、画面を見ながら調整する浮きパネル |
| `play.css` | プレイ画面: 上の帯（HUD）、曲の進み具合の線、一時停止の調整 |
| `dialogs.css` | 画面に重ねる窓: 一時停止・結果・遊び方のカード、起動したときの遊び方 |
| `rating.css` | テスターの評価のボタン（開発者モードだけ） |
| `result.css` | 結果: 判定の内訳と、CLEAR / NO MISS / FAILED の文字 |
| `numerals.css` | 数字と強弱記号の書体（いくつもの画面にまたがる） |
| `skin-score.css` / `skin-classic.css` | 楽譜スキン / CLASSIC スキンの上書き |
| `motion.css` | 動き（OS で「視差効果を減らす」にしていれば止める） |

## Python の決まり（`python3 tools/check_py.py` で調べる）

- 読み込んだだけでは何もしない: トップレベルには import・定数・関数・クラス・説明文だけを書き、処理は `main()` に入れて `if __name__ == '__main__': main()` から呼ぶ（別の道具から import したときに、ファイルを書き換えないように）。
- ファイルの置き場所は `tools/paths.py` から得る（`Path(__file__)` からリポジトリの場所を計算しない）。
- キー音の名前と段は `keysounds.py`、曲の定義は `songs.py` の 1 か所にだけ書く。

## データの形

- `data/index.json`: 譜面の一覧 `[{song: 曲id, chart: 譜面のファイル名}]`（`gen_charts.py` が作る）。
- `data/catalog.json`: 選曲用の目録。譜面ごとに `n`（譜面のファイル名。ゲームの中の譜面の key）、`song`（曲 id）、`path`（譜面の場所）、`H`（見出し）、`keys`、`fd`（フォルダ）、`st`（統計）など。
- `data/folders.json`: 曲 id → フォルダ名の一覧。`data/bgm.json`: 選曲画面の BGM の音符とキー音（`#WAV` と同じ書き方）。
- 譜面のファイル名（例 `elise_7.bme`）は、ブラウザに保存した記録と選んだ曲の key になっている。**変えると保存した記録が消える**ので変えない。

## 作業の手順

- 初めに: `npm install` と `pip install -r tools/requirements.txt`（検査・写真・生成の道具が使う）。
- ローカルで見る: リポジトリの一番上で `python3 -m http.server 8767`、`http://localhost:8767/`（`?dev` で開発者モード）。
- JS・CSS を変えたら: `npm run format`（Prettier で書き方をそろえる。設定は `.prettierrc.json`）と `npm run check`（JS・CSS・Python の決まり、ESLint、Prettier、ruff を全部調べる）。読み込みを変えたら `npm run test:retry` も。
- 見た目・動きを変えない作り替えの確認（道具はどれもファイルを自分で配信し、評価サーバへの通信は差し替えて本物には送らない）:
  - 見た目: 作業前に `node tools/ui_snapshots.js <前>`、作業後に `node tools/ui_snapshots.js <後>`、`python3 tools/ui_compare.py <前> <後>` が全部「同じ」で、エラーなし。全部で 35 分ほどかかる（`SCENES=正規表現` で場面を絞れる）。プレイ中・一時停止の写真（`.nocompare.png`）は目で見る。
  - 動き: 作業前と後に `node tools/ui_actions.js <ファイル>`、`diff <前> <後>` で違いがない。
  - 譜面の読み方（`js/bms.js`）: `node tools/compare_parse.js`（コミットする前なら HEAD と比べる）が「全部同じ」。
- 譜面を作り直す: `python3 tools/gen_charts.py --songs 曲id …`（`--kinds dD` で種類を絞る）。全曲は `--all --jobs 4`（数時間）。一覧・フォルダ・目録だけなら `--index-only`。作り直した曲の譜面は上書きし、もう作らない種類だけを消す（途中で止めても譜面は消えない）。
- 評価サーバを更新: `server/` で `npx wrangler deploy`（`CLOUDFLARE_API_TOKEN` は環境の秘密として保存済み。値はこちらからは見えない）。

## 作り替えの計画

ユーザーの依頼（2026-12-18）: bms フォルダの中身と index.html が構造化されていないので、メモを取りながら確実に改善する。他人に引き継いでも読める、明白な構成にする。
1 段ずつ、写真で見た目が変わらないことを確かめて push する。

- [x] 1. 現状をこのファイルにまとめ、写真で前後を比べる道具を入れる
- [x] 2. 遊ぶためのデータを `bms/` から `data/` へ
- [x] 3. CSS を `css/` のファイルに分ける
- [x] 4. JS を `js/` のファイルに分ける
- [x] 5. `bms/` を曲ごとのフォルダと共通のキー音に分ける
- [x] 6. JS を ES モジュールにする（import／export、`main.js` の起動の手順、`tools/check_js.js`）。目録に曲 id と譜面の場所を持たせる
- [x] 7. `tools/` の整理（曲の定義を songs.py に、キー音の決まりを keysounds.py に、道具は main() で動かす、生成の道具の使い方を明示的に）
- [x] 8. css/・js/ の中身の整理: 書き方は Prettier でそろえた（済）。中心の変数の名前は付け替えた（済: `S`→`settings`、`G`→`game`、`V`→`vocab`、`SK`→`skin`、`DC`→`diffs`、`CH`→`charts`、`cv`/`cx`/`bg`→`canvas`/`ctx`/`bgCanvas`、画面の寸法 `W`/`H`/`HY`/`KH`/`AX`/`AW`→`viewW`/`viewH`/`judgeY`/`keyboardH`/`lanesX`/`lanesW`）。CSS は部品ごと・スキンごとのファイルに組み直した（済）。JS の長い関数を名前の付いた関数に分けた（済）
- [x] 9. ファイルの読み込みに失敗したとき（GitHub Pages がたまに 503 を返す）に読み直す

## 決めたこと・分かったこと（新しいものを上に）

- 2026-12-20: 流れる速さ（ハイスピード）の基準の BPM を設定で選べるようにした（演奏詳細 →「速さの基準の BPM」: 最初・メイン・最後。標準はメイン）。前は最初の BPM（`#BPM`）が基準で、ゆっくり始まって速くなる曲（前奏曲 嬰ハ短調など）では速い部分が流れすぎていた。メインは「いちばん多くのノーツが置かれている BPM」（BMS のプレイヤーでの一般的な決め方。いちばん長い時間続く BPM だと、この曲では最初と同じ 60 になって役に立たない）。計算は `bms.js` の `baseBpm`。スクロールが「一定の速さ」のときは関係しない。
- 2026-12-20: 直した不具合: スキンを変えると、設定のスキンの選択肢（楽譜・LUMEN・CLASSIC）の文字が消えた。スキンの言葉づかいで画面の言葉を差し替える印と、選択肢のボタンの値が、同じ `data-v` という名前だったため（差し替えで選択肢のボタンまで書き換わっていた）。差し替える言葉の印は `data-word` に分け、`check_js.js` でキーが言葉づかいにあることを調べる。
- 2026-12-20: 楽譜スキンの曲のリストの羊皮紙が、難易度を変えたときなどに動いていた。紙の模様を、スクロールする箱の背景に「中身と一緒に動く」指定（`background-attachment: local`）で描いていたため（Safari はスクロール中にこれを追いかけず、描き直したときに正しい位置へ飛ぶ。Chromium では起きない）。模様は曲のリストの要素（`.songs`）そのものに描くようにした。スクロールする中身に模様を付けるときは `local` を使わない。
- 2026-12-20: 読み直しても譜面を読めないときは、選んだ行の下に「譜面を読み込めませんでした。もう一度押すと読み直します。」を出す（前は何も起きなかった）。読み込みの途中にもう一度押されても、二重には始めない。作り替えの確かめに使った検査を道具として残した（`ui_actions.js`・`compare_parse.js`）。配信のサーバは `serve.js` 1 つにまとめた。
- 2026-12-20: 分かっている問題: 写真の道具の動きの場面（`pc-menu-motion`・`pc-result-motion`）は、ときどき前後で違いが出る（作り替え前のゲームでも出るので、ゲームの違いではない）。撮る前にアニメーションを最初の瞬間に戻す処理（Chrome の Animation.seekAnimations）をまとめて送っていて、そのあいだに消えたアニメーションが 1 つでも混じると全部が失敗するため。直すなら 1 つずつ送る。直すと、比べるための写真は撮り直しになる。それまでは、動きの場面だけ違うときは撮り直して確かめる。

- 2026-12-19: 長い関数（描画の `draw`・`paintScore`、譜面の `parseBMS`、キー入力、選曲画面の `renderMenu`、結果の `finish`、起動時の `initMenu`・`initSettings`）を名前の付いた関数に分けた。確かめ方: 譜面の読み方は前後の `parseBMS` で全 2,920 譜面と手作りの変わった譜面（#RANDOM・#LNOBJ・STOP・14KEY・PMS・小節の長さ）を読み比べて一致。キー操作は 55 手の操作の後の状態（見えている画面・設定・フォーカス）が一致。評価のボタンは通信を差し替えて票と通信が一致。画面は 128 場面の写真と計算済みスタイルが一致。評価のボタンの処理は、開発者モードのときだけ登録する（前は登録してから毎回 `DEV` を見ていた）。

- 2026-12-19: ファイルの読み込みを `core.js` の `fetchOk` にまとめ、503・429・通信の失敗のときは 0.5 秒・1.5 秒あけて読み直す（404 などは読み直さない）。前は失敗した譜面・キー音をキャッシュに残していたので、その音は鳴らないまま、その譜面は開けないままだった。今は失敗をキャッシュに残さず、次に要るときにまた読む。`tools/test_retry.js` で、直す前は選曲画面が空（目録の 503）、直した後はキー音も欠けないことを確かめた。

- 2026-12-19: CSS を部品ごと（controls・menu・settings・play・dialogs・rating・result・numerals）とスキンごと（skin-score・skin-classic）のファイルに組み直した。規則を postcss で 1 つずつ振り分け、行き先の中では元の順番を保った。128 場面の写真と全要素の計算済みスタイルが前後で同じ。スキンの変数として tokens.css に入れるのは `:root` と `html[data-skin=…]` そのものの規則だけ（`.ls` などに付けた変数は部品やスキンのファイルに置く。順番で効いているため）。

- 2026-12-19: 直した不具合: LUMEN・CLASSIC で遊び方のタブが表示されず、2 ページ目以降を開けなかった。グリッドのカードの中で `overflow: hidden` のタブの帯が高さ 0 まで縮められていた（`hidden` はスクロールする要素として扱われ、グリッドの中での最小の高さが 0 になる）。`overflow: clip` にした。見た目の検査（計算済みスタイル）を強くしたことで見つかった。

- 2026-12-18: 道具がゲームのソースを正規表現で探す作りはやめる（JS を動かしたら ratings.py が壊れた）。共有する値はデータだけのモジュールに置き、道具は node で import して読む（`js/config.js`、`js/bms.js`）。

- 2026-12-19: 中心の変数の名前を、名前の有効範囲を見る道具（eslint-scope）で付け替えた（1,017 か所、ぶつかりなし）。写真は前後で同じ。
- 2026-12-18: JS をモジュールにした。読み込み時に実行していた文は各ファイルの `init…()` に、元の順番のまま入れた（イベントの登録順も元と同じ）。設定を古い版から合わせる処理は `loadSettings()` にまとめた。スキンの一覧・言葉づかい・ゲージの種類はデータだけのファイルに分けた（宣言の初期値で使われ、循環の中にあると読む順番で壊れるため）。写真は前後で同じ。
- 2026-12-18: 目録が無いときに全部の譜面を直接読む古い道は消した（目録は必ず作る）。
- 2026-12-18: bms/ を分けたとき、譜面は作り直さず `#WAV` の行だけ書き換えて移し、`gen_charts.py` で作り直したものとバイト単位で一致することを確かめた。キー音のキャッシュは `#WAV` の文字列（`../keys/…`）で引くので、BGM も同じ書き方にしてある。
- 2026-12-18: ほかの BMS プレイヤーで遊ぶ場合、`#WAV` の `../` に対応している必要がある（beatoraja などでの確認はしていない）。
- 2026-12-18: GitHub Pages は、たくさんのファイルを一度に読むと、たまに 503 を返す（読み直せば 200）。
- 2026-12-18: 写真の道具: プレビューのアニメーションは `performance.now` と `requestAnimationFrame` を止め、乱数と `Date.now` も固定すると毎回同じ写真になる。結果画面はハッシェマン 5鍵をおてほんで最後まで流す。スキンを替えて撮るときは設定の `skin` と `skinPicked` の両方を入れる（設定はブラウザの `pf2-set` に保存）。
