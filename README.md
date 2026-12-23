# Klavierstück

ブラウザで遊ぶ、キー音つきの BMS 型音楽ゲーム。落ちてくるノーツを叩くとその音が鳴り、クラシックの曲を弾いていく。スマホ・タブレット・PC で動く。

https://npieju.github.io/Light-bms/

## 遊び方

キー数（4 / 5 / 7 / 9 / 14）と難易度（p / mf / f）を選んで「プレイ」。

| キー数 | キーボード |
| --- | --- |
| 4 | `D F J K` |
| 5 | `D F Space J K` |
| 7 | `S D F Space J K L` |
| 9 | `A S D F Space J K L ;` |
| 14 | `Z S X D C F V` と `M K , L . ; /` |

キーは設定 →「キー」で変えられる（レーンごとに何個でも。キー数ごとに初期値に戻せる。「試し弾き」で前奏曲 第7番をすぐ遊べる）。
同じところで「MIDI キーボード」を入れると、つないだ鍵盤でも弾ける（Chrome・Edge など、Web MIDI のあるブラウザ）。

タッチは列をタップ。プレイ中は `↑ ↓` でハイスピード、`← →` で SUDDEN+、`Esc` で一時停止。
選曲画面は `↑ ↓` で曲、`← →` で難易度、`Enter` で演奏、`A` でおてほん（オート）、`F` で曲名・作曲家から探す、`B` でしおり。

一時停止の「練習」で、小節の区間を選んで繰り返し弾ける（テンポは 30〜150%、14 キーは片手だけも。記録には残らない）。
叩くのが全体に早い・遅いときは、結果画面にずれが出て、「合わせる」で判定タイミングを直せる。

選んだ譜面はアドレスの `#` に入る。アドレスを送ると、同じ譜面が選ばれて開く。

手持ちの BMS / BME / BML / PMS もキー音ごと読み込める（設定 →「読み込み」）。

## 収録曲

[Mutopia Project](https://www.mutopiaproject.org/) の楽譜から、有名な順に 350 曲（有名さは英語版 Wikipedia の閲覧数で測った）。

- フォルダ: 曲ごとの実装の点検で、A（破綻しにくい）・B（要確認）・C（危うい）に分けている。A の中は有名な順に A-I（ピアノ曲の有名な 50 曲。最初はここ）・A-II・A-III
- 難易度: p はメロディだけ、mf はメロディとバス、f は伴奏も含めてほぼ全部の音を叩く。叩かない音は自動で鳴る
- 各曲 2 分前後。長い曲は区間を省いてつないでいる（省いた所はサブタイトルに書いてある）

譜面は標準的な BMS（Shift_JIS）。キー音は全曲で共通のフォルダにあり、譜面からは `../keys/…` の相対パスで指すので、ほかの BMS プレイヤーで遊ぶときは `bms/` フォルダごと置く（相対パスの `..` に対応したプレイヤーが要る）。

## テスター向け（開発者モード）

URL の末尾に `?dev` を付けて開く（`?dev=0` で戻す）。

- 結果・一時停止・選曲画面に、その曲の再生の品質を付けるボタン（nice / ok / garbage）が出る。押すたびに 1 票、右クリックか横にフリックで取り消し。票は評価サーバに集まる（`server/README.md`）
- 再生がまともに聴けないと判断して隔離した曲が、Quarantine フォルダに出る

`?dev` なしで開いたときは、どちらも出ず、評価のための通信もしない。

## プレイ回数

曲ごとのプレイ回数を数えて、選曲画面に出す（選んだ曲の行。広い画面では左のページの上）。公開しているサイトで収録曲を遊び、スコアが記録されたとき（結果画面まで行ったとき）にサーバで 1 足す。おてほん・途中でやめたとき・手持ちの譜面は数えない。送るのは曲と譜面の名前だけ。

## 開発

開発用の道具は `npm install` と `pip install -r tools/requirements.txt` で入る（ゲーム本体は依存なしで動く）。作業の決まりと構成の詳しい説明は [AGENTS.md](AGENTS.md)。

| 調べること | コマンド |
| --- | --- |
| JS・CSS・Python の決まりと書き方 | `npm run check`（直せる書き方は `npm run format`） |
| 読み込みに失敗したときの動き | `npm run test:retry` |
| 見た目が変わっていないか | `npm run snapshots -- <前>` と `npm run snapshots -- <後>`、`python3 tools/ui_compare.py <前> <後>` |
| 操作の動きが変わっていないか | `npm run actions -- <前>` と `npm run actions -- <後>`、`diff <前> <後>` |
| 譜面の読み方が変わっていないか | `npm run compare:parse`（git の版と比べる） |

## 作り直し方

| 作るもの | コマンド | 要るもの |
| --- | --- | --- |
| 楽譜 → MIDI | `python3 tools/render_ly.py` | LilyPond 2.24 |
| 譜面・フォルダ・目録 | `python3 tools/gen_charts.py --songs 曲id …`（全曲は `--all --jobs 4`） | `tools/requirements.txt`、Node.js |
| ピアノのキー音 | `python3 tools/make_samples.py <Salamander の mp3 のフォルダ>` | ffmpeg |
| ピアノ以外のキー音 | `python3 tools/make_gm_samples.py [--sf2 サウンドフォント]` | fluidsynth、FluidR3_GM.sf2 |
| 選曲画面の BGM | `python3 tools/make_bgm.py` | |
| 評価の集計と隔離 | `python3 tools/ratings.py [--apply]` | |

この順に実行する。`gen_charts.py` は全曲で数時間かかる（`--jobs 4` で 2 時間ほど）ので、ふだんは `--songs` で曲を指定して作り直す。

| 場所 | 中身 |
| --- | --- |
| `index.html` | ゲーム本体 |
| `css/` | 見た目（変数・土台・部品ごと・スキンごとの上書き・動き。決まりは AGENTS.md） |
| `js/` | ゲームの処理（ES モジュール。起動の手順は `js/main.js`、決まりは AGENTS.md） |
| `bms/<曲id>/` | 譜面（標準的な BMS。Shift_JIS） |
| `bms/keys/<楽器>/` | キー音（FLAC。全曲で共通。譜面の `#WAV` は `../keys/…` の相対パス） |
| `data/` | ゲームが読むデータ：目録 `catalog.json`、フォルダ分け `folders.json`、譜面の一覧 `index.json`、選曲画面の BGM `bgm.json` |
| `tools/songs.py` | 収録曲の定義（使う区間・テンポ・パートの役割と楽器） |
| `tools/midi_songs.py` | MIDI から曲を組み立て、演奏の表情を付ける |
| `tools/keysounds.py` | キー音の名前の付け方、強さと長さの段 |
| `tools/fame.json` | 曲の有名さ・楽器の分類・隔離の理由 |
| `tools/ly/` | 元の楽譜（Mutopia の LilyPond ソース） |
| `img/`、`tools/make_paper.py`、`tools/make_icons.js` | スキンの紙のテクスチャ、アイコンと共有用の画像 |
| `server/` | テスターの評価を集めるサーバ（Cloudflare Workers + D1） |

## クレジット

ピアノの音は Salamander Grand Piano V3（CC BY 3.0）、ほかの楽器は FluidR3_GM（MIT）。曲ごとの楽譜の出典とライセンスは [CREDITS.md](CREDITS.md)。
