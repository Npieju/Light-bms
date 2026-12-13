# ピアノ・フォール

キー音つき BMS プレイヤー型のピアノ音楽ゲーム。ブラウザ（スマホ可）で動きます。
落ちてくるノーツを叩くと、ノーツごとのピアノのキー音が鳴り、クラシックの名曲を自分で弾けます。

## 遊び方

`index.html` を HTTP サーバー経由で開きます（`file://` では譜面を読み込めません）。

```sh
python3 -m http.server 8000
# http://localhost:8000/ を開く
```

- スマホ: 列をタップ。空振りでもその列の次のノーツの音が鳴ります。
- キーボード: 7KEY は `S D F Space J K L`、5KEY は `D F Space J K`、スクラッチは `A` か左 Shift。`Esc` で一時停止。
- 手持ちの BMS（.bms / .bme / .bml）を音声ファイルと一緒に読み込めます。

## 収録曲

| 曲 | 5KEY NORMAL | 7KEY HYPER | 7KEY ANOTHER |
| --- | --- | --- | --- |
| きらきら星（モーツァルト「きらきら星変奏曲」主題） | ☆1 | ☆3 | ☆6 |
| 歓喜の歌（ベートーヴェン 交響曲第9番より） | ☆2 | ☆4 | ☆8 |
| カノン（パッヘルベル） | ☆2 | ☆5 | ☆9 |
| メヌエット ト長調（ペツォールト／伝 J.S.バッハ） | ☆4 | ☆6 | ☆9 |
| エリーゼのために（ベートーヴェン） | ☆4 | ☆7 | ☆10 |

- NORMAL: メロディだけを叩く。伴奏は自動演奏。
- HYPER: 左2列で左手の低音、右5列でメロディ。
- ANOTHER: 伴奏も含めてすべての音を叩く。音の高さ順に7列へ配置（低い音が左）。エリーゼは原曲に近いテンポ。

譜面は Shift_JIS の標準的な BMS なので、他の BMS プレイヤー（beatoraja など）でもそのまま遊べます。

## プレイヤーの対応範囲

BPM 変化（#03 / #08）、STOP（#09）、ロングノーツ（#LNTYPE 1 の 5x チャンネル、#LNOBJ）、スクラッチ、#RANDOM / #IF、
#RANK による判定幅、#TOTAL によるゲージ、EX スコア、DJ LEVEL、ハイスピード、判定タイミング調整、オートプレイ、オートスクラッチ。
PMS（9KEY）とダブルプレイは未対応です。

## ファイル構成

- `index.html` — プレイヤー本体（1ファイル）
- `bms/` — 譜面（`*_5.bms`, `*_7.bme`, `*_7a.bme`）とキー音 wav、`index.json`（収録譜面の一覧）
- `tools/gen_charts.py` — 譜面を生成する（`python3 tools/gen_charts.py`）
- `tools/make_samples.py` — キー音 wav を作る（要 ffmpeg、Salamander の mp3 を置いたフォルダを引数に）
- `tools/build_dist.sh` — 配信用フォルダ `dist/` を作る（`.bms` を配信できない環境向けに `.txt` を付ける）

キー音の名前は `f<MIDI番号>.wav`（メロディ）、`m<MIDI番号>.wav`（左手・やや弱め）、`p<MIDI番号>.wav`（伴奏和音・弱め）。

## クレジット

ピアノ音源: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm, CC BY 3.0。
`bms/*.wav` はこの音源を音程調整・トリミング・音量調整して作ったものです（同じく CC BY 3.0）。
収録曲はいずれもパブリックドメインの楽曲で、譜面は記憶をもとに書き起こしたものです。
