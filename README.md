# LightKeys

キー音つき BMS プレイヤー型の音楽ゲーム。ブラウザ（スマホ・タブレット可）で動きます。
落ちてくるノーツを叩くと、ノーツごとのピアノのキー音が鳴り、クラシックの名曲を自分で弾けます。

公開ページ: https://npieju.github.io/Light-bms/

## 遊び方

`index.html` を HTTP サーバー経由で開きます（`file://` では譜面を読み込めません）。

```sh
python3 -m http.server 8000
# http://localhost:8000/ を開く
```

- タッチ: 列をタップ。空振りでもその列の次のノーツの音が鳴ります。
- キーボード: 7KEY は `S D F Space J K L`、5KEY は `D F Space J K`、4KEY は `D F J K`、9KEY は `A S D F Space J K L ;`、スクラッチは `A` か Shift。
  プレイ中は `↑ ↓` でハイスピード、`← →` で SUDDEN+、`Esc` で一時停止。

## 収録曲

| 曲 | 4KEY NORMAL | 4KEY HYPER | NORMAL (5KEY) | HYPER (7KEY) | ANOTHER (7KEY) | INSANE (7KEY+スクラッチ) | 9KEY HYPER | 9KEY ANOTHER |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| きらきら星（W.A.モーツァルト） | ☆4 | ☆6 | ☆4 | ☆6 | ☆10 | — | ☆6 | ☆10 |
| 歓喜の歌（L.v.ベートーヴェン） | ☆3 | ☆5 | ☆4 | ☆5 | ☆9 | — | ☆5 | ☆9 |
| カノン（J.パッヘルベル） | ☆3 | ☆6 | ☆3 | ☆6 | ☆9 | — | ☆6 | ☆9 |
| メヌエット ト長調（C.ペツォールト） | ☆3 | ☆5 | ☆4 | ☆5 | ☆11 | — | ☆5 | ☆11 |
| エリーゼのために（L.v.ベートーヴェン） | ☆2 | ☆5 | ☆4 | ☆5 | ☆6 | — | ☆5 | ☆6 |
| 平均律クラヴィーア曲集 第1巻 前奏曲 ハ長調（J.S.バッハ） | ☆2 | ☆6 | ☆2 | ☆6 | ☆7 | — | ☆6 | ☆7 |
| 山の魔王の宮殿にて（E.グリーグ） | ☆4 | ☆8 | ☆4 | ☆8 | ☆12 | ★5 | ☆8 | ☆12 |
| 熊蜂の飛行（N.リムスキー＝コルサコフ） | ☆5 | ☆9 | ☆5 | ☆9 | ☆12 | ★12 | ☆9 | ☆12 |
| トルコ行進曲（W.A.モーツァルト） | ☆3 | ☆8 | ☆5 | ☆8 | ☆12 | — | ☆8 | ☆12 |
| 子犬のワルツ（F.ショパン） | ☆5 | ☆10 | ☆5 | ☆10 | ☆12 | — | ☆10 | ☆12 |
| 幻想即興曲（F.ショパン） | ☆5 | ☆8 | ☆5 | ☆10 | ☆12 | — | ☆10 | ☆12 |
| 革命のエチュード（F.ショパン） | ☆5 | ☆9 | ☆5 | ☆9 | ☆12 | — | ☆9 | ☆12 |
| 月光 第3楽章（L.v.ベートーヴェン） | ☆4 | ☆7 | ☆4 | ☆9 | ☆12 | — | ☆9 | ☆12 |
| 四季「冬」第1楽章（A.ヴィヴァルディ） | ☆5 | ☆10 | ☆5 | ☆10 | ☆12 | — | ☆10 | ☆12 |
| 四季「夏」第3楽章（A.ヴィヴァルディ） | ☆4 | ☆9 | ☆6 | ☆9 | ☆12 | — | ☆9 | ☆12 |
| カプリース第24番（N.パガニーニ） | ☆4 | ☆8 | ☆5 | ☆8 | ☆11 | — | ☆8 | ☆11 |
| トッカータとフーガ ニ短調（J.S.バッハ） | ☆3 | ☆6 | ☆4 | ☆6 | ☆12 | — | ☆6 | ☆12 |

- 4KEY NORMAL / HYPER: スマホ向けの 4 列。NORMAL はメロディ、HYPER はメロディ全部と拍の頭のバス。4KEY の譜面は 1〜4 列（チャンネル 11〜14）だけを使うので、4KEY に対応していない BMS プレイヤーでは 5 列目が空の 5KEY として表示されます。
- NORMAL: メロディだけを叩く（速い音は間引いて自動演奏）。
- HYPER: メロディ全部と左手のバス。
- ANOTHER: 伴奏も含めてほぼ全部の音。
- INSANE: 全部の音、バスはスクラッチ。
- 9KEY HYPER / ANOTHER: PMS 形式（ポップン型の 9 ボタン）。叩く音は 7KEY の HYPER / ANOTHER と同じで、音の高さ順に左（低い）から右（高い）へ鍵盤のように並べています。

トルコ行進曲から下の 9 曲は高速クラシックです。[Mutopia Project](https://www.mutopiaproject.org/) の楽譜データ（MIDI）の音をそのまま使っていて、
難しさは曲そのものの速さから来ています（無理に音を足していません）。長い曲は区間をつないで 1〜2 分半にしています
（幻想即興曲・月光・カプリースは中間部や一部の変奏を省略、トッカータとフーガはトッカータ部分のみ）。
ヴィヴァルディとパガニーニはヴァイオリンと弦楽合奏、バッハはパイプオルガンのキー音です。

譜面は曲ごとに 1 つの編曲（右手メロディ／ハモり／左手バス／伴奏）から作り、難易度は「自分で叩く音」を変えています。
レーン配置はビームサーチで決めていて、音の高さと左右の対応、旋律の上下とレーンの動き、速い縦連の回避、ロングノーツ中のレーン占有を評価します。
エリーゼのためには、よく知られた A 部分（繰り返し込み）のみです。

譜面は Shift_JIS の標準的な BMS なので、他の BMS プレイヤー（beatoraja など）でもそのまま遊べます。

## オプション

- プレイ: RANDOM / MIRROR / R-RANDOM / S-RANDOM、ゲージ（ASSIST EASY / EASY / NORMAL / HARD / EX-HARD）、ハイスピード（見える時間を表示）、スクロール（BPM に合わせる／一定の速さ）、判定タイミング、オートスクラッチ、選曲画面の BGM、操作の効果音。
- 表示: スキン（楽譜 / LUMEN / CLASSIC）、レーンの横位置、スクラッチの左右、白鍵・黒鍵・スクラッチの幅（px 単位）、レーンの間隔、鍵盤の高さ、LIFT、SUDDEN+、ノーツの太さ、判定表示の高さ、レーンの暗さ、キービーム、FAST/SLOW、キー名表示。
- BMS: 手持ちの BMS / BME / BML をキー音と一緒に読み込み（ファイル選択・フォルダ選択・ドラッグ＆ドロップ）。

プレイヤーは BPM 変化、STOP、ロングノーツ（#LNTYPE 1, #LNOBJ）、スクラッチ、#RANDOM / #IF、#RANK、#TOTAL に対応。PMS（9KEY）も読み込めます。ダブルプレイは未対応です。

## 選曲画面とスキン

- 1 曲 1 行のリストで、行の右に難易度ごとのレベル（N / H / A / I）を並べています。列の見出しで難易度を切り替え、数字を押すとその譜面を選びます。
  列の見出しを押すとその難易度のレベル順（低い順）に並び、もう一度押すと高い順になります。その難易度がない曲は後ろです。左の「◯ SONGS」を押すと収録順に戻ります。
  数字の上には譜面のキー数（5K / 7K / 7K+S）を出しています。
- 右上の ALL と KEYS（7 / 5 …）で、そのキー数の譜面だけに絞り込めます。ボタンは読み込んだ譜面にあるキー数だけ出ます。
- 右上の ？（遊び方）で、操作・選曲・判定とスコア・ゲージとクリアの説明を出せます。
- 下の段で RANDOM・ゲージ（押すたびに切り替え）、ハイスピード・SUDDEN+（画面を見ながら調整）を変えられます。
- 横長の広い画面では、左に選んだ譜面の情報（BPM・ノーツ数・TOTAL・判定・長さ・密度グラフ・自己ベスト）と、譜面のプレビューを出します。
- キーボード: `↑ ↓` で曲、`← →` で難易度、`Enter` で演奏、`A` でオート。
- スキンは「設定 → 表示 → スキン」で選べます。
  - 楽譜（標準）: 紙とインクの見た目。BMS の呼び方を使わず、難易度は強弱記号（p → mf → f → ff の順に難しい）、判定は「♢JUST / JUST / GOOD / NEAR / MISS」（プレイ中はどちらも JUST と出し、♢JUST は白い文字で光らせる）、ゲージは「クリア条件」、評価は DJ LEVEL ではなく「正確さ（%）」で出します。
    見た目は古い本です。選曲画面は革の表紙の上に開いた羊皮紙の見開きで、ページには縁の焼け・しみ・折り目があり、右下の角は折ってあります。選んだ曲には蛍光ペンを引き、選んだ難易度は鉛筆で丸を付けます。プレイオプションは付箋です。ボタンの枠や表の罫線は手で描いた線で、難易度や設定のタブは枠ではなく下線、設定で選んでいる項目は鉛筆の丸で示します。
  - LUMEN: 墨色と罫線。CLASSIC: 最初の配色。この 2 つは NORMAL / HYPER / PGREAT などの BMS の呼び方です。
  スキンを足すときは、`index.html` の CSS に `html[data-skin=名前]{…}`（色・書体・角の丸み）を、スクリプトの `SKINS` にキャンバス（レーン・ノーツ・鍵盤・判定）の色と、使う言葉づかい（`VOCAB` の `bms` か `score`、または新しく足したもの）を 1 つ追加します。
- ボタンを押したとき、曲や難易度を選んだとき、パネルを開いたときに軽く動きます（OS の「視差効果を減らす」設定では動きません）。
- 選曲画面では BGM（サティ「ジムノペディ 第1番」）が流れます。収録曲と同じピアノのキー音で鳴らしていて、最初に画面に触れると始まり、演奏を始めると消えます。操作には「チッ」という軽い音、パネルの開閉にはページをめくる音、演奏開始にはピアノの和音が鳴ります。どちらも「設定 → プレイ」で切れます。

## ファイル構成

- `index.html` — プレイヤー本体（1 ファイル）
- `bms/` — 譜面（`*_4.bms`, `*_4h.bms`, `*_5.bms`, `*_7.bme`, `*_7a.bme`, `*_7i.bme`, `*_9.pms`, `*_9a.pms`）、キー音 wav、`index.json`（収録譜面の一覧）
- `tools/gen_charts.py` — 編曲と譜面の生成（`python3 tools/gen_charts.py`、要 `pip install mido`）
- `tools/midi_songs.py` — 高速クラシックの曲定義（使う区間・テンポ・トラックの役割と楽器）。MIDI は `tools/midi/`
- `tools/make_samples.py` — キー音 wav の生成（要 ffmpeg。Salamander の mp3 を置いたフォルダを引数に）
- `tools/make_gm_samples.py` — ピアノ以外のキー音の生成（要 fluidsynth と FluidR3_GM.sf2）
- `tools/make_paper.py` — 楽譜スキンの紙・革・蛍光ペンのテクスチャ `img/*.webp` を作る（手描きの枠・下線・罫線は `img/*.svg` に直接書いてある）（乱数の種は固定なので毎回同じ画像になる）
- `tools/make_bgm.py` — 選曲画面の BGM の音符データ `bms/bgm.json` を作る（ジムノペディ第1番の書き起こしと、鳴らすキー音の割り当て）

キー音の名前は `f<MIDI>.wav`（メロディ）、`h<MIDI>.wav`（ハモり）、`m<MIDI>.wav`（バス）、`a<MIDI>.wav`（伴奏）。
ピアノ以外は `<楽器><MIDI><長さ>.wav`（楽器: `vn` ヴァイオリン、`st` 弦楽合奏、`vc` チェロ、`og` オルガン。長さ: `a`=0.25 秒、`b`=0.8 秒、`c`=2.4 秒、`d`=4.8 秒）。

## クレジット

ピアノ音源: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm, CC BY 3.0。
`bms/*.wav` はこの音源を音程調整・トリミング・音量調整して作ったものです（同じく CC BY 3.0）。
ピアノ以外の音源: FluidR3_GM（Frank Wen, MIT ライセンス）。`bms/vn*.wav` `st*` `vc*` `og*` はこの音源で鳴らした音を切り出したものです。

きらきら星〜熊蜂の飛行の 8 曲はパブリックドメインの楽曲で、編曲と譜面は記憶をもとに書き起こしたものです。

選曲画面の BGM: E. サティ「ジムノペディ 第1番」（1888 年、パブリックドメイン）。原典にもとづく楽譜から音の高さと長さを書き起こしたものです（`tools/make_bgm.py`）。

高速クラシックの 9 曲は Mutopia Project の楽譜データ（`tools/midi/`）を元にしています。

| 曲 | Mutopia | 浄書 | ライセンス |
| --- | --- | --- | --- |
| トルコ行進曲 | [#108](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=108) | Rune Zedeler, Chris Sawer | Public Domain |
| 子犬のワルツ | [#483](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=483) | Magnus Lewis-Smith | Public Domain |
| 幻想即興曲 | [#1693](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1693) | Guy D. Lederfein | Public Domain |
| 革命のエチュード | [#743](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=743) | Roland Goretzki | Public Domain |
| 月光 第3楽章 | [#276](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=276) | Stewart Holmes | CC BY-SA 2.5 |
| 四季「冬」第1楽章 | [#351](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=351) | Mutopia Project | CC BY-SA 3.0 |
| 四季「夏」第3楽章 | [#336](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=336) | Mutopia Project | CC BY-SA 3.0 |
| カプリース第24番 | [#2000](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2000) | Samuel Rummel | CC BY-SA 4.0 |
| トッカータとフーガ ニ短調 | [#1780](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1780) | Mutopia Project | Public Domain |

CC BY-SA の 4 曲（月光・冬・夏・カプリース）の譜面ファイル（`bms/moonlight_*` `winter_*` `summer_*` `caprice24_*`）は、
元データと同じ CC BY-SA（各曲の版）で配布します。
