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
| ジムノペディ 第1番（E.サティ） | ☆1 | ☆2 | ☆1 | ☆2 | ☆3 | — | ☆2 | ☆3 |
| 月の光（C.ドビュッシー） | ☆2 | ☆2 | ☆2 | ☆2 | ☆5 | — | ☆2 | ☆5 |
| G線上のアリア（J.S.バッハ） | ☆2 | ☆4 | ☆2 | ☆4 | ☆9 | — | ☆4 | ☆9 |
| アヴェ・マリア（C.グノー） | ☆1 | ☆2 | ☆1 | ☆2 | ☆7 | — | ☆2 | ☆7 |
| ノクターン 第2番（F.ショパン） | ☆2 | ☆5 | ☆3 | ☆5 | ☆7 | — | ☆5 | ☆7 |
| 月光 第1楽章（L.v.ベートーヴェン） | ☆3 | ☆4 | ☆3 | ☆4 | ☆5 | — | ☆4 | ☆5 |
| 平均律クラヴィーア曲集 第1巻 前奏曲 ハ長調（J.S.バッハ） | ☆3 | ☆5 | ☆5 | ☆5 | ☆6 | — | ☆5 | ☆6 |
| カノン（J.パッヘルベル） | ☆4 | ☆6 | ☆4 | ☆6 | ☆11 | — | ☆6 | ☆11 |
| エリーゼのために（L.v.ベートーヴェン） | ☆3 | ☆6 | ☆5 | ☆6 | ☆10 | — | ☆6 | ☆10 |
| きらきら星変奏曲（W.A.モーツァルト） | ☆4 | ☆8 | ☆4 | ☆8 | ☆12 | — | ☆8 | ☆12 |
| 歓喜の歌（L.v.ベートーヴェン） | ☆2 | ☆4 | ☆2 | ☆4 | ☆7 | — | ☆4 | ☆7 |
| メヌエット ト長調（C.ペツォールト） | ☆3 | ☆6 | ☆4 | ☆6 | ☆6 | — | ☆6 | ☆6 |
| アラベスク 第1番（C.ドビュッシー） | ☆2 | ☆5 | ☆3 | ☆5 | ☆7 | — | ☆5 | ☆7 |
| インヴェンション 第1番（J.S.バッハ） | ☆3 | ☆7 | ☆4 | ☆7 | ☆10 | — | ☆7 | ☆10 |
| 美しく青きドナウ（J.シュトラウス2世） | ☆3 | ☆4 | ☆3 | ☆6 | ☆7 | — | ☆6 | ☆7 |
| アイネ・クライネ・ナハトムジーク（W.A.モーツァルト） | ☆3 | ☆7 | ☆5 | ☆7 | ☆12 | — | ☆7 | ☆12 |
| ジ・エンターテイナー（S.ジョプリン） | ☆3 | ☆7 | ☆3 | ☆7 | ☆12 | — | ☆7 | ☆12 |
| メイプル・リーフ・ラグ（S.ジョプリン） | ☆4 | ☆8 | ☆4 | ☆8 | ☆12 | — | ☆8 | ☆12 |
| 四季「春」第1楽章（A.ヴィヴァルディ） | ☆4 | ☆8 | ☆5 | ☆8 | ☆12 | — | ☆8 | ☆12 |
| 結婚行進曲（F.メンデルスゾーン） | ☆3 | ☆5 | ☆3 | ☆5 | ☆12 | — | ☆5 | ☆12 |
| トルコ行進曲（W.A.モーツァルト） | ☆3 | ☆8 | ☆5 | ☆8 | ☆12 | — | ☆8 | ☆12 |
| トッカータとフーガ ニ短調（J.S.バッハ） | ☆3 | ☆6 | ☆4 | ☆6 | ☆12 | — | ☆6 | ☆12 |
| 山の魔王の宮殿にて（E.グリーグ） | ☆3 | ☆7 | ☆4 | ☆8 | ☆12 | ★2 | ☆8 | ☆12 |
| 子犬のワルツ（F.ショパン） | ☆5 | ☆10 | ☆5 | ☆10 | ☆12 | — | ☆10 | ☆12 |
| 幻想即興曲（F.ショパン） | ☆5 | ☆8 | ☆5 | ☆10 | ☆12 | — | ☆10 | ☆12 |
| 四季「冬」第1楽章（A.ヴィヴァルディ） | ☆5 | ☆11 | ☆5 | ☆11 | ☆12 | — | ☆11 | ☆12 |
| 四季「夏」第3楽章（A.ヴィヴァルディ） | ☆4 | ☆9 | ☆7 | ☆9 | ☆12 | — | ☆9 | ☆12 |
| 月光 第3楽章（L.v.ベートーヴェン） | ☆4 | ☆7 | ☆4 | ☆8 | ☆12 | — | ☆8 | ☆12 |
| 革命のエチュード（F.ショパン） | ☆5 | ☆9 | ☆5 | ☆9 | ☆12 | — | ☆9 | ☆12 |
| カプリース第24番（N.パガニーニ） | ☆4 | ☆8 | ☆5 | ☆8 | ☆11 | — | ☆8 | ☆11 |
| 黒鍵のエチュード（F.ショパン） | ☆5 | ☆10 | ☆5 | ☆10 | ☆12 | — | ☆10 | ☆12 |
| 平均律クラヴィーア曲集 第1巻 前奏曲 ハ短調（J.S.バッハ） | ☆5 | ☆11 | ☆5 | ☆11 | ☆12 | — | ☆11 | ☆12 |
| 運命（L.v.ベートーヴェン） | ☆4 | ☆8 | ☆4 | ☆9 | ☆12 | — | ☆9 | ☆12 |
| 新世界より 第4楽章（A.ドヴォルザーク） | ☆3 | ☆8 | ☆5 | ☆8 | ☆12 | — | ☆8 | ☆12 |

- 4KEY NORMAL / HYPER: スマホ向けの 4 列。NORMAL はメロディ、HYPER はメロディ全部と拍の頭のバス。4KEY の譜面は 1〜4 列（チャンネル 11〜14）だけを使うので、4KEY に対応していない BMS プレイヤーでは 5 列目が空の 5KEY として表示されます。
- NORMAL: メロディだけを叩く（速い音は間引いて自動演奏）。
- HYPER: メロディ全部と左手のバス。
- ANOTHER: 伴奏も含めてほぼ全部の音。
- INSANE: 全部の音、バスはスクラッチ。
- 9KEY HYPER / ANOTHER: PMS 形式（ポップン型の 9 ボタン）。叩く音は 7KEY の HYPER / ANOTHER と同じで、音の高さ順に左（低い）から右（高い）へ鍵盤のように並べています。

全曲、[Mutopia Project](https://www.mutopiaproject.org/) の楽譜（LilyPond ソース）の音をそのまま使っています。
楽譜の LilyPond ソースを `tools/render_ly.py` で MIDI にするときに、繰り返し記号を展開し、
スタッカート・テヌート・スラー・装飾音（トリル・ターン・モルデント）・フェルマータを演奏に変えています（LilyPond の articulate）。
ただし articulate のトリルは速すぎる（速い曲では 1 秒に 30〜80 回）ので 1 秒 12 回以下に直し、前打音と分散和音は音だけ鳴らして譜面では叩かない音にしています。
楽譜にある強弱記号・クレッシェンドとペダル記号も使います。

楽譜に強弱が少ない曲も多いので、演奏でよく使われる規則で表情を補っています（`tools/midi_songs.py`）。

- 強弱: 旋律を伴奏より大きく、小節の頭を強く・裏拍を弱く、旋律の高い音ほど強く、フレーズの山に向かって膨らませて終わりで引く。
  キー音はピアノが 7 段階、弦とオルガンが 3 段階の強さ。ピアノは弱いほど柔らかい音色にしています
- テンポ: フレーズの区切りの手前で少しだけ遅くし、曲の最後の 2 小節でだんだん遅く（rit.）。譜面の BPM もそれに合わせて変わります
  （設定の「スクロール: 一定の速さ」にすると、ノーツの流れる速さは変わりません）
- 音の長さ: ピアノはペダル記号（無い曲は次のバスまで）で響かせ、スタッカートは短く止めます

長い曲は区間をつないでいます（どこを省いたかは各曲のサブタイトルに書いてあります）。
きらきら星変奏曲は主題・第1・2・12変奏で、楽譜はギター二重奏版（音はピアノ）。歓喜の歌は 4 声の賛美歌版を 2 回（2 節）、美しく青きドナウはピアノ版の主題を 2 回です。
キー音は、ピアノ曲はピアノ、弦楽の曲はヴァイオリン・ヴィオラ・チェロ・コントラバス・弦楽合奏、オルガン曲はパイプオルガン。
交響曲（運命・新世界より）はフルート・オーボエ・クラリネット・ファゴット・ホルン・トランペット・トロンボーン・ティンパニと弦楽で鳴らし、
旋律は「その瞬間に旋律を受け持つ楽器のうち一番強く鳴っている音」を選んでいます。

難易度は「自分で叩く音」を変えています（叩かない音は自動で鳴ります）。
レーン配置はビームサーチで決めていて、音の高さと左右の対応、旋律の上下とレーンの動き、速い縦連の回避、ロングノーツ中のレーン占有を評価します。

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
  - 楽譜（標準）: 紙とインクの見た目。BMS の呼び方を使わず、難易度は強弱記号（p → mf → f → ff の順に難しい）、判定は「♢JUST / JUST / GOOD / NEAR / MISS」（プレイ中はどちらも同じインクの JUST と出し、♢JUST のときだけ金の光が文字を一度横切り、上に小さな金のひし形が浮かぶ）、ゲージは「クリア条件」（甘々 / 甘め / 普通 / 辛口 / 激辛）、評価は DJ LEVEL ではなく「正確さ（%）」で出します。
    見た目は古い本です。選曲画面は革の表紙の上に開いた羊皮紙の見開きで、ページには縁の焼けとしみがあり、角には折れた跡があります。曲のリストは 1 枚の長い紙で、しみ・焼け・角の折れは紙と一緒にスクロールし、上端と下端はちぎれた縁です（曲数と難易度の見出しは、紙の上に置いた黒いリーディングルーラーで、スクロールしても上に残ります。端より先へ引っぱると紙の下が見えます）。選んだ曲には蛍光ペンを引き、選んだ難易度は鉛筆で丸を付けます。下段はピアノの下の部分で、プレイオプションは真鍮のペダル（押すと踏み込まれる）、「プレイ」は金文字の鍵盤蓋と鍵盤です。プレイ画面は譜面台に開いた楽譜で、レーンは五線のページに置いた譜面の紙（拍と小節の線がノーツと一緒に流れる）、下はレーンの外まで続くピアノの鍵盤です。上の帯は黒塗りに金、一時停止や結果のボタンは黒鍵・白鍵の形です。プレイ中は上の帯の下の細い線で曲の進み具合を出します。結果画面は判定名に合わせて英語で、数字を数え上げたあと「CLEAR」「NO MISS」「FAILED」を斜めの文字で出し、手書きの下線を引きます（クリア条件は「普通」以外のときだけ、下の行に添える）。ボタンの枠や表の罫線は手で描いた線で、難易度や設定のタブは枠ではなく下線、設定で選んでいる項目は鉛筆の丸で示します。
  - LUMEN: 墨色と罫線。CLASSIC: 最初の配色。この 2 つは NORMAL / HYPER / PGREAT などの BMS の呼び方です。
  スキンを足すときは、`index.html` の CSS に `html[data-skin=名前]{…}`（色・書体・角の丸み）を、スクリプトの `SKINS` にキャンバス（レーン・ノーツ・鍵盤・判定）の色と、使う言葉づかい（`VOCAB` の `bms` か `score`、または新しく足したもの）を 1 つ追加します。
- ボタンを押したとき、曲や難易度を選んだとき、パネルを開いたときに軽く動きます（OS の「視差効果を減らす」設定では動きません）。
- 選曲画面では BGM（サティ「ジムノペディ 第1番」）が流れます。収録曲と同じピアノのキー音で鳴らしていて、最初に画面に触れると始まり、演奏を始めると消えます。操作には「チッ」という軽い音、パネルの開閉にはページをめくる音、演奏開始にはピアノの和音が鳴ります。どちらも「設定 → プレイ」で切れます。

## ファイル構成

- `index.html` — プレイヤー本体（1 ファイル）
- `bms/` — 譜面（`*_4.bms`, `*_4h.bms`, `*_5.bms`, `*_7.bme`, `*_7a.bme`, `*_7i.bme`, `*_9.pms`, `*_9a.pms`）、キー音 FLAC、`index.json`（収録譜面の一覧）
- `tools/ly/` — 楽譜（Mutopia Project の LilyPond ソース、元のまま）
- `tools/render_ly.py` — 楽譜から演奏用の MIDI `tools/midi/*.mid` を作る（要 LilyPond 2.24）
- `tools/midi_songs.py` — 曲の定義（使う区間・テンポ・トラックの役割と楽器・ペダル）と表情付け
- `tools/gen_charts.py` — 譜面の生成（`python3 tools/gen_charts.py`、要 `pip install mido`）。使うキー音の一覧を `tools/samples.txt` に書く
- `tools/make_samples.py` — ピアノのキー音の生成（要 ffmpeg。Salamander の mp3 を置いたフォルダを引数に）
- `tools/make_gm_samples.py` — ピアノ以外のキー音の生成（要 fluidsynth と FluidR3_GM.sf2）
- `tools/make_paper.py` — 楽譜スキンの紙・革・蛍光ペンのテクスチャ `img/*.webp` を作る（手描きの枠・下線・罫線、ペダル、鍵盤は `img/*.svg` に直接書いてある）（乱数の種は固定なので毎回同じ画像になる）
- `tools/make_bgm.py` — 選曲画面の BGM の音符データ `bms/bgm.json` を作る（ジムノペディ第1番の書き起こしと、鳴らすキー音の割り当て。キー音を作ったあとに実行）

作り直す順番: `render_ly.py` → `gen_charts.py` → `make_samples.py` → `make_gm_samples.py` → `make_bgm.py`。
`gen_charts.py` は時間がかかる（全曲で 30 分ほど）ので、`python3 tools/gen_charts.py fate newworld` のように曲を指定して作り直せます。

キー音は FLAC（劣化なしで WAV の半分ほどの大きさ）。
ピアノは `p<強さ 0〜6><長さ><MIDI>.flac`（長さ: `a`=0.35 秒、`b`=1.0 秒、`c`=2.2 秒で止める、`d`=自然に減衰するまで）。
ピアノ以外は `<楽器><MIDI><長さ><強さ 0〜2>.flac`（楽器: `vn` ヴァイオリン、`va` ヴィオラ、`vc` チェロ、`cb` コントラバス、`st` 弦楽合奏、`og` オルガン、`fl` `ob` `cl` `bn` 木管、`hr` `tp` `tb` 金管、`ti` ティンパニ。長さ: `a`=0.25 秒、`b`=0.8 秒、`c`=2.4 秒、`d`=4.8 秒）。

## クレジット

ピアノ音源: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm, CC BY 3.0。
`bms/p*.flac` はこの音源を音程調整・トリミング・音量と音色の調整をして作ったものです（同じく CC BY 3.0）。
ピアノ以外の音源: FluidR3_GM（Frank Wen, MIT ライセンス）。`bms/vn*.flac` `st*` `vc*` `og*` はこの音源で鳴らした音を切り出したものです。

選曲画面の BGM: E. サティ「ジムノペディ 第1番」（1888 年、パブリックドメイン）。原典にもとづく楽譜から音の高さと長さを書き起こしたものです（`tools/make_bgm.py`）。

収録曲はすべて Mutopia Project の楽譜（`tools/ly/`）を元にしています。

| 曲 | Mutopia | 浄書 | ライセンス |
| --- | --- | --- | --- |
| ジムノペディ 第1番 | [#37](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=37) | Evin Robertson | Public Domain |
| 月の光 | [#1778](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1778) | Keith OHara | Public Domain |
| G線上のアリア | [#242](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=242) | jeff covey | CC BY-SA 3.0 |
| アヴェ・マリア | [#2167](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2167) | Yann Leprince | Public Domain |
| ノクターン 第2番 | [#1590](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1590) | Renato Biolcati Rinaldi | CC BY-SA 3.0 |
| 月光 第1楽章 | [#276](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=276) | Stewart Holmes | CC BY-SA 2.5 |
| 平均律クラヴィーア曲集 第1巻 前奏曲 ハ長調 | [#5](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=5) | Tobias Erbsland | Public Domain |
| カノン | [#2047](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2047) | Michael Fischer v. Mollard | CC BY 4.0 |
| エリーゼのために | [#931](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=931) | Stelios Samelis | Public Domain |
| きらきら星変奏曲 | [#2236](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2236) | Jeffrey Olson, ギター二重奏版 | Public Domain |
| 歓喜の歌 | [#528](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=528) | Peter Chubb | Public Domain |
| メヌエット ト長調 | [#75](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=75) | Allen Garvin | Public Domain |
| アラベスク 第1番 | [#1777](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1777) | Keith OHara | Public Domain |
| インヴェンション 第1番 | [#40](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=40) | jeff covey | CC BY-SA 3.0 |
| 美しく青きドナウ | [#519](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=519) | Nikos Kouremenos | CC BY-SA 4.0 |
| アイネ・クライネ・ナハトムジーク | [#900](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=900) | Mutopia Project | Public Domain |
| ジ・エンターテイナー | [#263](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=263) | Chris Sawer | Public Domain |
| メイプル・リーフ・ラグ | [#23](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=23) | Chris Sawer | Public Domain |
| 四季「春」第1楽章 | [#301](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=301) | Mutopia Project | CC BY-SA 3.0 |
| 結婚行進曲 | [#2198](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2198) | Alexander Brock | CC BY-SA 4.0 |
| トルコ行進曲 | [#108](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=108) | Rune Zedeler, Chris Sawer | Public Domain |
| トッカータとフーガ ニ短調 | [#1780](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1780) | Mutopia Project | Public Domain |
| 山の魔王の宮殿にて | [#1888](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1888) | Coyau | Public Domain |
| 子犬のワルツ | [#483](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=483) | Magnus Lewis-Smith | Public Domain |
| 幻想即興曲 | [#1693](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1693) | Guy D. Lederfein | Public Domain |
| 四季「冬」第1楽章 | [#351](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=351) | Mutopia Project | CC BY-SA 3.0 |
| 四季「夏」第3楽章 | [#336](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=336) | Mutopia Project | CC BY-SA 3.0 |
| 月光 第3楽章 | [#276](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=276) | Stewart Holmes | CC BY-SA 2.5 |
| 革命のエチュード | [#743](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=743) | Roland Goretzki | Public Domain |
| カプリース第24番 | [#2000](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2000) | Samuel Rummel | CC BY-SA 4.0 |
| 黒鍵のエチュード | [#926](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=926) | Roland Goretzki | Public Domain |
| 平均律クラヴィーア曲集 第1巻 前奏曲 ハ短調 | [#550](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=550) | Davide Castellone | Public Domain |
| 運命 | [#941](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=941) | Stelios Samelis, Johannes Heinecke | Public Domain |
| 新世界より 第4楽章 | [#1793](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1793) | Keith OHara | CC BY-SA 3.0 |

CC BY-SA の楽譜を元にした 12 曲（G線上のアリア・ノクターン 第2番・月光 第1楽章・インヴェンション 第1番・美しく青きドナウ・四季「春」第1楽章・結婚行進曲・四季「冬」第1楽章・四季「夏」第3楽章・月光 第3楽章・カプリース第24番・新世界より 第4楽章）の譜面ファイル（`bms/air_*` `bms/nocturne_*` `bms/moonlight1_*` `bms/invention_*` `bms/danube_*` `bms/spring_*` `bms/wedding_*` `bms/winter_*` `bms/summer_*` `bms/moonlight_*` `bms/caprice24_*` `bms/newworld_*`）は、元データと同じ CC BY-SA（各曲の版）で配布します。カノンの譜面は CC BY 4.0 です。