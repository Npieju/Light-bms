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

| 曲 | 4KEY 旋律 | 4KEY 旋律+バス | 5KEY 旋律 | 7KEY 旋律+バス | 7KEY 全部 | 7KEY+スクラッチ | 9KEY 旋律+バス | 9KEY 全部 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| アイネ・クライネ・ナハトムジーク（W.A.モーツァルト） | B☆3 | H☆7 | N☆5 | H☆7 | I★9 | — | H☆7 | I★9 |
| アヴェ・マリア（C.グノー） | B☆2 | N☆2 | B☆2 | B☆2 | H☆8 | — | B☆2 | H☆8 |
| 朝の祈り（P.チャイコフスキー） | B☆1 | N☆3 | B☆2 | B☆3 | N☆5 | — | B☆3 | — |
| アニトラの踊り（E.グリーグ） | B☆1 | N☆1 | B☆1 | B☆1 | N☆1 | — | B☆1 | N☆1 |
| 雨だれの前奏曲（F.ショパン） | B☆2 | N☆4 | B☆2 | N☆4 | H☆7 | — | N☆4 | — |
| アラベスク（J.F.F.ブルクミュラー） | B☆3 | N☆6 | B☆3 | H☆7 | A☆9 | — | H☆7 | A☆9 |
| アラベスク 第1番（C.ドビュッシー） | B☆2 | N☆5 | B☆3 | N☆5 | H☆7 | — | N☆5 | H☆7 |
| アラベスク 第2番（C.ドビュッシー） | N☆4 | H☆7 | N☆4 | H☆7 | A☆10 | — | H☆7 | A☆10 |
| 家路（新世界より 第2楽章）（A.ドヴォルザーク） | B☆2 | N☆3 | B☆2 | B☆3 | N☆5 | — | B☆3 | — |
| 勇ましい騎手（R.シューマン） | N☆4 | H☆9 | N☆4 | H☆9 | I★3 | — | H☆9 | I★3 |
| イタリア協奏曲 第1楽章（J.S.バッハ） | N☆4 | A☆10 | N☆5 | A☆10 | I★4 | — | A☆10 | I★4 |
| 1月「炉端にて」（P.チャイコフスキー） | B☆3 | N☆5 | B☆3 | N☆5 | H☆8 | — | N☆5 | — |
| インヴェンション 第1番（J.S.バッハ） | B☆3 | H☆7 | N☆4 | H☆7 | A☆10 | — | H☆7 | A☆10 |
| インヴェンション 第4番（J.S.バッハ） | N☆4 | A☆10 | N☆4 | A☆10 | I★3 | — | A☆10 | I★3 |
| インヴェンション 第8番（J.S.バッハ） | N☆5 | A☆10 | N☆5 | A☆10 | I★4 | — | A☆10 | I★4 |
| インパーティネンス（G.F.ヘンデル） | B☆2 | N☆4 | B☆2 | N☆4 | H☆4 | — | N☆4 | H☆4 |
| ヴァイオリン協奏曲 ニ長調 第1楽章（P.チャイコフスキー） | N☆4 | H☆7 | N☆4 | H☆7 | I★10 | — | H☆7 | I★10 |
| ヴァイオリン協奏曲 ニ長調 第3楽章（L.v.ベートーヴェン） | B☆3 | H☆7 | N☆6 | H☆7 | I★8 | — | H☆7 | I★8 |
| ヴェネツィアの舟歌（F.メンデルスゾーン） | B☆3 | N☆4 | B☆3 | N☆4 | H☆7 | — | N☆4 | — |
| 失われた小銭への怒り（L.v.ベートーヴェン） | N☆4 | H☆8 | N☆5 | H☆8 | I★3 | — | H☆8 | I★3 |
| 美しく青きドナウ（J.シュトラウス2世） | B☆3 | N☆4 | B☆3 | N☆6 | H☆7 | — | N☆6 | H☆7 |
| 海を越えた握手（J.P.スーザ） | N☆4 | H☆8 | N☆4 | A☆10 | I★3 | — | A☆10 | I★3 |
| 運命（L.v.ベートーヴェン） | N☆4 | H☆8 | N☆4 | H☆9 | I★4 | — | H☆9 | I★4 |
| エオリアン・ハープ（F.ショパン） | N☆5 | H☆9 | N☆5 | H☆9 | I★10 | — | H☆9 | — |
| エリーゼのために（L.v.ベートーヴェン） | B☆3 | N☆6 | N☆4 | N☆6 | A☆10 | — | N☆6 | A☆10 |
| エリート・シンコペーションズ（S.ジョプリン） | N☆4 | H☆8 | N☆4 | H☆8 | I★2 | — | H☆8 | I★2 |
| エル・カピタン（J.P.スーザ） | N☆4 | H☆8 | N☆4 | H☆8 | I★2 | — | H☆8 | I★2 |
| 王宮の花火の音楽より「歓喜」（G.F.ヘンデル） | N☆4 | H☆7 | N☆4 | H☆7 | I★6 | — | H☆7 | I★7 |
| おしゃべり（J.F.F.ブルクミュラー） | N☆4 | H☆8 | N☆4 | H☆8 | A☆11 | — | H☆8 | A☆11 |
| 鬼ごっこ（R.シューマン） | N☆4 | H☆8 | N☆5 | H☆8 | I★5 | — | H☆8 | I★5 |
| オリジナル・ラグズ（S.ジョプリン） | B☆3 | H☆7 | B☆3 | H☆7 | A☆12 | — | H☆7 | A☆12 |
| オーセの死（E.グリーグ） | B☆1 | N☆2 | B☆1 | B☆2 | N☆4 | — | B☆2 | — |
| ガヴォット（J.S.バッハ） | N☆4 | H☆5 | N☆4 | N☆5 | H☆6 | — | N☆5 | H☆6 |
| ガヴォット ト長調（G.F.ヘンデル） | B☆3 | N☆4 | B☆3 | N☆4 | H☆5 | — | N☆4 | H☆5 |
| 革命のエチュード（F.ショパン） | N☆5 | H☆9 | N☆5 | H☆9 | I★2 | — | H☆9 | I★2 |
| 楽興の時 第3番（F.シューベルト） | B☆3 | N☆6 | B☆3 | N☆6 | A☆10 | — | N☆6 | — |
| カノン（J.パッヘルベル） | B☆3 | N☆6 | B☆3 | N☆6 | A☆11 | — | N☆6 | A☆11 |
| カプリース第24番（N.パガニーニ） | N☆4 | H☆8 | N☆5 | H☆8 | A☆11 | — | H☆8 | A☆11 |
| 狩（J.F.F.ブルクミュラー） | N☆4 | H☆7 | N☆4 | H☆8 | A☆11 | — | H☆8 | A☆11 |
| 「カルメン」第2幕への間奏曲（G.ビゼー） | N☆4 | H☆6 | N☆4 | N☆6 | A☆12 | — | N☆6 | A☆12 |
| 歓喜の歌（L.v.ベートーヴェン） | B☆2 | N☆4 | B☆2 | N☆4 | H☆7 | — | N☆4 | H☆7 |
| 間奏曲 イ長調（J.ブラームス） | B☆2 | N☆4 | B☆2 | N☆4 | H☆7 | — | N☆4 | — |
| 乾杯の歌（G.ヴェルディ） | N☆4 | H☆7 | N☆4 | H☆7 | A☆12 | — | H☆7 | A☆12 |
| 木の兵隊の行進（P.チャイコフスキー） | B☆3 | N☆6 | B☆3 | N☆6 | H☆8 | — | N☆6 | H☆8 |
| 清い流れ（J.F.F.ブルクミュラー） | N☆4 | H☆7 | N☆5 | H☆8 | I★2 | — | H☆8 | I★2 |
| きらきら星変奏曲（W.A.モーツァルト） | N☆4 | H☆8 | N☆4 | H☆8 | A☆12 | — | H☆8 | A☆12 |
| グノシエンヌ 第1番（E.サティ） | B☆1 | N☆2 | B☆1 | B☆2 | N☆4 | — | B☆2 | — |
| グノシエンヌ 第2番（E.サティ） | B☆2 | N☆2 | B☆2 | B☆2 | N☆3 | — | B☆2 | — |
| グノシエンヌ 第3番（E.サティ） | B☆2 | N☆3 | B☆2 | B☆3 | N☆4 | — | B☆3 | — |
| クラリネット五重奏曲 第1楽章（W.A.モーツァルト） | N☆4 | H☆7 | N☆4 | H☆7 | I★3 | — | H☆7 | I★3 |
| グリーンスリーヴス（イングランド民謡） | B☆2 | N☆4 | B☆2 | N☆4 | H☆4 | — | N☆4 | — |
| クロイツェル・ソナタ 第3楽章（L.v.ベートーヴェン） | B☆3 | H☆8 | N☆4 | H☆9 | I★4 | — | H☆9 | I★4 |
| 軍隊行進曲（F.シューベルト） | B☆3 | H☆7 | N☆5 | H☆7 | I★10 | — | H☆7 | I★10 |
| 月光 第1楽章（L.v.ベートーヴェン） | B☆3 | N☆4 | B☆3 | N☆4 | H☆4 | — | N☆4 | H☆4 |
| 月光 第2楽章（L.v.ベートーヴェン） | B☆2 | N☆4 | B☆2 | N☆5 | H☆7 | — | N☆5 | H☆7 |
| 月光 第3楽章（L.v.ベートーヴェン） | N☆4 | H☆7 | N☆4 | H☆8 | I★8 | — | H☆8 | I★8 |
| 結婚行進曲（F.メンデルスゾーン） | B☆3 | N☆5 | B☆3 | N☆5 | I★2 | — | N☆5 | I★2 |
| 弦楽四重奏曲「アメリカ」第1楽章（A.ドヴォルザーク） | N☆4 | H☆7 | N☆4 | H☆7 | A☆10 | — | H☆7 | A☆10 |
| 弦楽四重奏曲「五度」第1楽章（F.J.ハイドン） | N☆4 | H☆6 | N☆4 | N☆6 | A☆10 | — | N☆6 | A☆10 |
| 弦楽四重奏曲第12番「四重奏断章」（F.シューベルト） | B☆3 | H☆7 | N☆5 | H☆7 | I★7 | — | H☆7 | I★7 |
| 弦楽八重奏曲 第1楽章（F.メンデルスゾーン） | B☆3 | N☆6 | B☆3 | N☆6 | H☆8 | — | N☆6 | H☆8 |
| 幻想曲 ニ短調（W.A.モーツァルト） | B☆3 | N☆5 | B☆3 | N☆5 | H☆7 | — | N☆5 | H☆7 |
| 幻想即興曲（F.ショパン） | N☆5 | H☆8 | N☆5 | A☆10 | I★10 | — | A☆10 | I★10 |
| 子犬のワルツ（F.ショパン） | N☆5 | A☆10 | N☆5 | A☆10 | I★4 | — | A☆10 | I★4 |
| 交響曲第3番「英雄」第1楽章（L.v.ベートーヴェン） | N☆4 | H☆7 | N☆4 | H☆8 | I★5 | — | H☆8 | I★5 |
| 交響曲第5番「運命」第2楽章（L.v.ベートーヴェン） | B☆2 | N☆4 | B☆3 | N☆4 | A☆11 | — | N☆4 | — |
| 交響曲第7番 第1楽章（L.v.ベートーヴェン） | N☆4 | H☆6 | N☆5 | N☆6 | I★11 | — | N☆6 | I★12 |
| 交響曲第7番 第2楽章（L.v.ベートーヴェン） | B☆2 | N☆3 | B☆2 | B☆3 | H☆7 | — | B☆3 | H☆7 |
| 交響曲第25番 第1楽章（W.A.モーツァルト） | N☆4 | H☆7 | N☆4 | H☆8 | I★11 | — | H☆8 | I★11 |
| 黒鍵のエチュード（F.ショパン） | N☆5 | A☆10 | N☆5 | A☆10 | I★10 | — | A☆10 | I★10 |
| 小人の行進（E.グリーグ） | N☆4 | H☆8 | N☆4 | H☆8 | I★4 | — | H☆8 | I★4 |
| ゴルトベルク変奏曲 アリア（J.S.バッハ） | B☆3 | N☆5 | N☆4 | N☆5 | H☆6 | — | N☆5 | — |
| コンソレーション 第3番（F.リスト） | B☆2 | N☆3 | B☆3 | B☆3 | H☆7 | — | B☆3 | — |
| コンソレーション 第4番（F.リスト） | B☆1 | N☆2 | B☆1 | B☆2 | N☆4 | — | B☆2 | — |
| サーチライト・ラグ（S.ジョプリン） | B☆3 | H☆7 | B☆3 | H☆7 | I★2 | — | H☆7 | I★2 |
| 四季「春」第1楽章（A.ヴィヴァルディ） | N☆4 | H☆7 | N☆4 | H☆7 | A☆10 | — | H☆7 | A☆10 |
| 四季「春」第3楽章（A.ヴィヴァルディ） | N☆4 | H☆5 | N☆4 | N☆5 | H☆9 | — | N☆5 | H☆9 |
| 四季「夏」第1楽章（A.ヴィヴァルディ） | N☆4 | H☆7 | N☆6 | H☆7 | I★5 | — | H☆7 | I★5 |
| 四季「夏」第3楽章（A.ヴィヴァルディ） | N☆4 | H☆9 | N☆6 | H☆9 | I★7 | — | H☆9 | I★7 |
| 四季「秋」第1楽章（A.ヴィヴァルディ） | N☆5 | H☆8 | N☆5 | H☆8 | I★6 | — | H☆8 | I★6 |
| 四季「冬」第1楽章（A.ヴィヴァルディ） | N☆5 | A☆11 | N☆5 | A☆11 | I★10 | — | A☆11 | I★10 |
| 四季「冬」第2楽章（A.ヴィヴァルディ） | N☆5 | H☆6 | N☆5 | N☆6 | I★2 | — | N☆6 | — |
| 四季「冬」第3楽章（A.ヴィヴァルディ） | N☆4 | H☆7 | N☆6 | H☆7 | I★5 | — | H☆7 | I★5 |
| ジムノペディ 第1番（E.サティ） | B☆1 | N☆2 | B☆1 | B☆2 | N☆3 | — | B☆2 | N☆3 |
| ジムノペディ 第2番（E.サティ） | B☆1 | N☆2 | B☆1 | B☆2 | N☆3 | — | B☆2 | — |
| ジムノペディ 第3番（E.サティ） | B☆1 | N☆2 | B☆1 | B☆2 | N☆3 | — | B☆2 | — |
| 重大な出来事（R.シューマン） | B☆3 | N☆6 | B☆3 | N☆6 | A☆12 | — | N☆6 | A☆12 |
| 自由の鐘（J.P.スーザ） | B☆3 | N☆6 | B☆3 | H☆7 | I★4 | — | H☆7 | I★4 |
| 新世界より 第4楽章（A.ドヴォルザーク） | B☆3 | H☆8 | N☆5 | H☆8 | I★5 | — | H☆8 | I★5 |
| 進歩（J.F.F.ブルクミュラー） | B☆3 | H☆7 | N☆5 | H☆7 | A☆9 | — | H☆7 | A☆9 |
| ジ・イージー・ウィナーズ（S.ジョプリン） | B☆3 | H☆7 | B☆3 | H☆7 | A☆12 | — | H☆7 | A☆12 |
| ジ・エンターテイナー（S.ジョプリン） | B☆3 | H☆7 | B☆3 | H☆7 | I★3 | — | H☆7 | I★3 |
| G線上のアリア（J.S.バッハ） | B☆2 | N☆4 | B☆2 | N☆4 | H☆9 | — | N☆4 | H☆9 |
| スケルツォ ホ短調（F.メンデルスゾーン） | B☆3 | H☆7 | N☆5 | H☆7 | I★2 | — | H☆7 | I★2 |
| スティリエンヌ（J.F.F.ブルクミュラー） | N☆4 | H☆6 | N☆4 | N☆6 | H☆8 | — | N☆6 | H☆8 |
| 素直な心（J.F.F.ブルクミュラー） | B☆3 | H☆7 | B☆3 | H☆7 | A☆8 | — | H☆7 | A☆8 |
| 星条旗よ永遠なれ（J.P.スーザ） | B☆3 | H☆7 | B☆3 | H☆9 | A☆11 | — | H☆9 | A☆11 |
| せきれい（J.F.F.ブルクミュラー） | B☆3 | H☆7 | B☆3 | H☆8 | A☆12 | — | H☆8 | A☆12 |
| 前奏曲 嬰ハ短調「鐘」（S.ラフマニノフ） | B☆3 | N☆4 | N☆4 | N☆4 | A☆12 | — | N☆4 | A☆12 |
| 前奏曲 第3番（F.ショパン） | B☆2 | N☆6 | B☆3 | N☆6 | A☆12 | — | N☆6 | A☆12 |
| 前奏曲 第4番（F.ショパン） | B☆1 | N☆3 | B☆1 | B☆3 | N☆4 | — | B☆3 | — |
| 前奏曲 第7番（F.ショパン） | B☆2 | N☆3 | B☆2 | B☆3 | N☆5 | — | B☆3 | — |
| 前奏曲 第16番（F.ショパン） | N☆5 | H☆9 | N☆5 | H☆9 | I★8 | — | H☆9 | I★8 |
| 前奏曲 第17番（F.ショパン） | N☆4 | H☆7 | N☆4 | H☆7 | I★3 | — | H☆7 | — |
| 前奏曲 第20番（F.ショパン） | B☆1 | N☆2 | B☆1 | B☆2 | N☆4 | — | B☆2 | — |
| 前奏曲 第24番（F.ショパン） | B☆3 | H☆7 | B☆3 | H☆7 | I★6 | — | H☆7 | I★6 |
| 前奏曲 ト短調（S.ラフマニノフ） | N☆4 | H☆9 | N☆4 | H☆9 | I★7 | — | H☆9 | I★7 |
| 前奏曲 ニ長調（S.ラフマニノフ） | B☆2 | N☆2 | B☆2 | B☆2 | N☆5 | — | B☆2 | — |
| 前奏曲 変ホ長調（S.ラフマニノフ） | B☆2 | N☆4 | B☆3 | N☆4 | A☆12 | — | N☆4 | — |
| 前奏曲 変ロ長調（S.ラフマニノフ） | N☆4 | H☆9 | N☆4 | H☆9 | I★9 | — | H☆9 | I★9 |
| 即興曲 ハ短調 Op.90-1（F.シューベルト） | B☆2 | N☆3 | B☆2 | B☆3 | H☆7 | — | B☆3 | — |
| 即興曲 変イ長調 Op.90-4（F.シューベルト） | B☆3 | N☆5 | N☆5 | N☆5 | I★2 | — | N☆5 | I★2 |
| 即興曲 変イ長調 Op.142-2（F.シューベルト） | B☆2 | N☆4 | B☆2 | N☆4 | H☆8 | — | N☆4 | — |
| 即興曲 変ト長調 Op.90-3（F.シューベルト） | B☆3 | H☆8 | B☆3 | H☆8 | A☆9 | — | H☆8 | — |
| 即興曲 変ホ長調 Op.90-2（F.シューベルト） | N☆4 | H☆7 | N☆5 | H☆8 | I★2 | — | H☆8 | I★2 |
| 即興曲 変ロ長調 Op.142-3（F.シューベルト） | B☆2 | N☆4 | B☆2 | N☆4 | H☆8 | — | N☆4 | H☆8 |
| ソナタ ト長調 K.455（D.スカルラッティ） | N☆5 | A☆12 | N☆5 | A☆12 | I★4 | — | A☆12 | I★4 |
| ソナタ ニ長調（D.スカルラッティ） | N☆4 | H☆8 | N☆4 | H☆8 | A☆12 | — | H☆8 | A☆12 |
| ソナタ・ファシーレ 第1楽章（W.A.モーツァルト） | B☆3 | H☆7 | N☆4 | H☆7 | A☆12 | — | H☆7 | A☆12 |
| ソナタ・ファシーレ 第2楽章（W.A.モーツァルト） | B☆2 | N☆5 | N☆4 | N☆5 | H☆9 | — | N☆5 | — |
| ソナタ・ファシーレ 第3楽章（W.A.モーツァルト） | N☆5 | A☆10 | N☆5 | A☆10 | I★4 | — | A☆10 | I★4 |
| ソナチネ 第1番 第1楽章（F.クーラウ） | N☆4 | H☆7 | N☆4 | H☆7 | A☆8 | — | H☆7 | A☆8 |
| ソナチネ 第1番 第1楽章（M.クレメンティ） | B☆3 | H☆7 | N☆4 | H☆8 | A☆8 | — | H☆8 | A☆8 |
| ソナチネ 第1番 第3楽章（F.クーラウ） | N☆5 | A☆10 | N☆5 | A☆10 | I★2 | — | A☆10 | I★2 |
| ソレース（S.ジョプリン） | B☆3 | N☆6 | N☆4 | N☆6 | A☆12 | — | N☆6 | — |
| 楽しき農夫（R.シューマン） | N☆4 | H☆5 | N☆4 | N☆5 | A☆11 | — | N☆5 | A☆11 |
| タンブラン（J.P.ラモー） | B☆3 | N☆6 | N☆4 | H☆7 | A☆7 | — | H☆7 | A☆7 |
| 「調和の霊感」第6番 第1楽章（A.ヴィヴァルディ） | N☆5 | A☆10 | N☆5 | A☆10 | I★3 | — | A☆10 | I★3 |
| 月の光（C.ドビュッシー） | B☆2 | N☆2 | B☆2 | B☆2 | N☆6 | — | B☆2 | N☆6 |
| 「椿姫」前奏曲（G.ヴェルディ） | B☆2 | N☆3 | B☆2 | B☆3 | N☆4 | — | B☆3 | — |
| テンペスト 第1楽章（L.v.ベートーヴェン） | B☆3 | H☆7 | B☆3 | H☆8 | A☆12 | — | H☆8 | A☆12 |
| ト調のメヌエット（L.v.ベートーヴェン） | B☆3 | N☆6 | N☆4 | N☆6 | A☆10 | — | N☆6 | — |
| トッカータとフーガ ニ短調（J.S.バッハ） | B☆3 | N☆6 | N☆4 | N☆6 | A☆12 | — | N☆6 | A☆12 |
| トルコ行進曲（W.A.モーツァルト） | B☆3 | H☆8 | N☆5 | H☆8 | I★4 | — | H☆8 | I★4 |
| トロイメライ（R.シューマン） | B☆3 | N☆4 | B☆3 | N☆4 | H☆6 | — | N☆4 | — |
| トロルドハウゲンの婚礼の日（E.グリーグ） | B☆3 | N☆4 | B☆3 | N☆4 | H☆9 | — | N☆4 | H☆9 |
| ナポリの踊り（P.チャイコフスキー） | N☆4 | H☆8 | N☆4 | H☆8 | I★6 | — | H☆8 | I★6 |
| 2月「謝肉祭」（P.チャイコフスキー） | N☆4 | H☆8 | N☆4 | H☆8 | A☆12 | — | H☆8 | A☆12 |
| 熱情 第2楽章（L.v.ベートーヴェン） | B☆2 | N☆3 | B☆2 | B☆3 | H☆7 | — | B☆3 | — |
| 熱情 第3楽章（L.v.ベートーヴェン） | N☆4 | H☆8 | N☆5 | H☆9 | I★7 | — | H☆9 | I★7 |
| ノクターン 第1番（F.ショパン） | B☆3 | N☆6 | B☆3 | N☆6 | H☆8 | — | N☆6 | — |
| ノクターン 第2番（F.ショパン） | B☆2 | N☆5 | N☆4 | N☆5 | H☆7 | — | N☆5 | H☆7 |
| ノクターン 第5番（J.フィールド） | B☆2 | N☆4 | B☆2 | N☆4 | H☆7 | — | N☆4 | — |
| ノクターン 第8番（F.ショパン） | B☆3 | N☆6 | N☆4 | N☆6 | I★3 | — | N☆6 | — |
| ノクターン 第20番 ホ短調（F.ショパン） | B☆2 | N☆3 | B☆2 | B☆3 | H☆8 | — | B☆3 | — |
| パイナップル・ラグ（S.ジョプリン） | N☆4 | H☆9 | N☆4 | H☆9 | I★5 | — | H☆9 | I★5 |
| 禿山の一夜（M.ムソルグスキー） | B☆3 | H☆7 | N☆4 | H☆8 | I★7 | — | H☆8 | I★7 |
| バラード（J.F.F.ブルクミュラー） | N☆4 | H☆5 | N☆4 | N☆5 | A☆12 | — | N☆5 | A☆12 |
| バラード 第1番（F.ショパン） | B☆3 | N☆6 | B☆3 | N☆6 | H☆9 | — | N☆6 | H☆9 |
| ピアノ・ソナタ ト長調 第1楽章（F.J.ハイドン） | N☆5 | H☆8 | N☆5 | H☆8 | I★3 | — | H☆8 | I★3 |
| ピアノ・ソナタ ト長調 第3楽章（F.J.ハイドン） | N☆5 | H☆7 | N☆5 | H☆7 | A☆9 | — | H☆7 | A☆9 |
| ピアノ・ソナタ ハ短調 第1楽章（W.A.モーツァルト） | B☆3 | N☆6 | N☆4 | H☆7 | A☆11 | — | H☆7 | A☆11 |
| ピアノ・ソナタ ハ短調 第3楽章（W.A.モーツァルト） | B☆2 | N☆5 | B☆3 | N☆5 | H☆8 | — | N☆5 | H☆8 |
| ピアノ・ソナタ 変ホ長調 第3楽章（F.J.ハイドン） | B☆3 | N☆6 | N☆4 | N☆6 | H☆9 | — | N☆6 | H☆9 |
| ピアノ・ソナタ第1番 第4楽章（L.v.ベートーヴェン） | N☆4 | H☆7 | N☆4 | H☆8 | I★4 | — | H☆8 | I★4 |
| ピアノ・ソナタ第5番 第3楽章（L.v.ベートーヴェン） | B☆3 | H☆7 | B☆3 | H☆7 | I★2 | — | H☆7 | I★2 |
| ピアノ・ソナタ第11番 第1楽章 主題（W.A.モーツァルト） | B☆2 | N☆4 | B☆3 | N☆4 | H☆6 | — | N☆4 | — |
| ピアノ・ソナタ第11番 第2楽章 メヌエット（W.A.モーツァルト） | B☆3 | N☆5 | N☆5 | N☆5 | A☆11 | — | N☆5 | A☆11 |
| ピアノ・ソナタ第19番 第2楽章（L.v.ベートーヴェン） | B☆3 | H☆7 | N☆5 | H☆7 | A☆11 | — | H☆7 | A☆11 |
| ピアノ・ソナタ第20番 第1楽章（L.v.ベートーヴェン） | B☆3 | H☆8 | N☆4 | H☆8 | A☆11 | — | H☆8 | A☆11 |
| ピアノ・ソナタ第25番 第1楽章（L.v.ベートーヴェン） | B☆3 | A☆12 | N☆5 | A☆12 | I★7 | — | A☆12 | I★7 |
| ピアノ・ソナタ第25番 第3楽章（L.v.ベートーヴェン） | B☆3 | H☆8 | N☆5 | H☆8 | I★2 | — | H☆8 | I★2 |
| 悲愴 第2楽章（L.v.ベートーヴェン） | B☆3 | N☆4 | N☆4 | N☆4 | H☆8 | — | N☆4 | — |
| 悲愴 第3楽章（L.v.ベートーヴェン） | N☆4 | H☆7 | N☆4 | H☆8 | I★2 | — | H☆8 | I★2 |
| 羊は安らかに草を食み（J.S.バッハ） | B☆2 | N☆5 | B☆3 | N☆5 | A☆11 | — | N☆5 | — |
| 2つのヴァイオリンのための協奏曲 第1楽章（J.S.バッハ） | N☆5 | A☆10 | N☆5 | A☆10 | I★4 | — | A☆10 | I★4 |
| ブランデンブルク協奏曲第2番 第1楽章（J.S.バッハ） | N☆5 | A☆11 | N☆5 | A☆11 | I★13 | — | A☆11 | I★14 |
| ブランデンブルク協奏曲第5番 第3楽章（J.S.バッハ） | N☆4 | A☆10 | N☆5 | A☆10 | I★10 | — | A☆10 | I★10 |
| 古いフランスの歌（P.チャイコフスキー） | B☆2 | N☆3 | B☆3 | B☆3 | N☆5 | — | B☆3 | — |
| プレリュード ホ長調（J.S.バッハ） | N☆4 | H☆9 | N☆4 | H☆9 | A☆12 | — | H☆9 | A☆12 |
| プロムナード（M.ムソルグスキー） | B☆3 | N☆4 | B☆3 | N☆4 | H☆8 | — | N☆4 | — |
| 平均律クラヴィーア曲集 第1巻 前奏曲 ハ短調（J.S.バッハ） | N☆5 | A☆11 | N☆5 | A☆11 | I★8 | — | A☆11 | I★8 |
| 平均律クラヴィーア曲集 第1巻 前奏曲 ハ長調（J.S.バッハ） | B☆3 | N☆5 | N☆5 | N☆5 | H☆6 | — | N☆5 | H☆6 |
| 兵士の行進（R.シューマン） | B☆3 | N☆6 | B☆3 | N☆6 | H☆8 | — | N☆6 | H☆8 |
| ベシーナ（S.ジョプリン） | B☆2 | N☆6 | N☆4 | N☆6 | A☆10 | — | N☆6 | — |
| 牧歌（J.F.F.ブルクミュラー） | B☆3 | N☆4 | B☆3 | N☆4 | H☆6 | — | N☆4 | — |
| ホルン協奏曲第4番 第3楽章（W.A.モーツァルト） | B☆3 | H☆7 | B☆3 | H☆8 | A☆11 | — | H☆8 | A☆11 |
| ポロネーズ ト短調（J.S.バッハ） | B☆3 | N☆6 | B☆3 | N☆6 | H☆7 | — | N☆6 | H☆7 |
| マグネティック・ラグ（S.ジョプリン） | B☆3 | N☆5 | B☆3 | N☆5 | H☆7 | — | N☆5 | H☆7 |
| 満足（R.シューマン） | N☆4 | H☆8 | N☆4 | H☆8 | I★2 | — | H☆8 | — |
| 未開人（J.P.ラモー） | N☆4 | H☆6 | N☆4 | N☆6 | H☆7 | — | N☆6 | H☆7 |
| ミュゼット ニ長調（J.S.バッハ） | N☆5 | H☆9 | N☆5 | H☆9 | A☆12 | — | H☆9 | A☆12 |
| 無邪気（J.F.F.ブルクミュラー） | N☆4 | H☆8 | N☆4 | H☆8 | A☆9 | — | H☆8 | — |
| 無伴奏チェロ組曲第1番 プレリュード（J.S.バッハ） | N☆4 | H☆7 | N☆4 | H☆7 | A☆7 | — | H☆7 | — |
| メイプル・リーフ・ラグ（S.ジョプリン） | N☆4 | H☆8 | N☆4 | H☆8 | I★3 | — | H☆8 | I★3 |
| 目覚めよと呼ぶ声あり（J.S.バッハ） | B☆3 | N☆5 | N☆4 | N☆5 | H☆7 | — | N☆5 | — |
| メヌエット ト長調（C.ペツォールト） | B☆3 | N☆6 | N☆4 | N☆6 | H☆6 | — | N☆6 | H☆6 |
| メロディー（R.シューマン） | B☆3 | N☆5 | B☆3 | N☆5 | H☆7 | — | N☆5 | — |
| やさしい嘆き（J.P.ラモー） | B☆3 | N☆5 | B☆3 | N☆5 | H☆9 | — | N☆5 | — |
| やさしい花（J.F.F.ブルクミュラー） | B☆3 | H☆7 | N☆4 | H☆7 | A☆8 | — | H☆7 | — |
| 山の魔王の宮殿にて（E.グリーグ） | B☆3 | H☆8 | N☆4 | H☆8 | A☆12 | I★4 | H☆8 | I★3 |
| 雷鳴と稲妻（J.シュトラウス2世） | B☆3 | N☆6 | B☆3 | H☆7 | I★3 | — | H☆7 | I★3 |
| 練習曲 嬰ハ短調（A.スクリャービン） | B☆3 | N☆4 | B☆3 | N☆4 | A☆10 | — | N☆4 | — |
| ロマンス 第1番（L.v.ベートーヴェン） | B☆3 | N☆4 | B☆3 | N☆4 | A☆11 | — | N☆4 | — |
| ロマンス 第2番（L.v.ベートーヴェン） | N☆4 | H☆6 | N☆4 | N☆6 | I★2 | — | N☆6 | — |
| 別れ（J.F.F.ブルクミュラー） | N☆4 | H☆6 | N☆5 | N☆6 | I★2 | — | N☆6 | I★2 |
| ワシントン・ポスト（J.P.スーザ） | B☆3 | N☆6 | B☆3 | H☆7 | I★2 | — | H☆7 | I★2 |
| ワルツ 第10番（F.ショパン） | B☆3 | H☆7 | B☆3 | H☆8 | A☆8 | — | H☆8 | — |
| ワルツ 第10番（J.ブラームス） | N☆4 | H☆8 | N☆4 | H☆9 | I★3 | — | H☆9 | I★3 |
| ワルツ 第15番（J.ブラームス） | N☆4 | H☆7 | N☆4 | H☆7 | A☆12 | — | H☆7 | — |

表の見出しは譜面の中身（自分で叩く音）、表の中は難易度とレベルです（B: BEGINNER、N: NORMAL、H: HYPER、A: ANOTHER、I: INSANE。楽譜スキンでは pp・p・mf・f・ff）。

- 旋律: メロディだけを叩く（速い音は間引いて自動演奏）。
- 旋律+バス: メロディ全部と左手のバス（4KEY は拍の頭のバス）。
- 全部: 伴奏も含めてほぼ全部の音。7KEY+スクラッチは全部の音で、バスはスクラッチ。
- 4KEY はスマホ向けの 4 列。1〜4 列（チャンネル 11〜14）だけを使うので、4KEY に対応していない BMS プレイヤーでは 5 列目が空の 5KEY として表示されます。
- 9KEY は PMS 形式（ポップン型の 9 ボタン）。音の高さ順に左（低い）から右（高い）へ鍵盤のように並べています。
- 難易度（BEGINNER〜INSANE）は譜面の名前ではなく実際の難しさ（1 秒あたりのノーツ数と一番密度の高い所）で付けています。
  レベル ☆1〜3 が BEGINNER、☆4〜6 が NORMAL、☆7〜9 が HYPER、☆10〜12 が ANOTHER、その上が INSANE（★1 から）。
  同じ曲・同じキー数の譜面どうしは、易しい順に必ず別の難易度になるように 1 段ずらします。
- どの曲も 7KEY と 4KEY の譜面を 2 つずつ以上作っています。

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
きらきら星変奏曲は主題・第1・2・12変奏で、楽譜はギター二重奏版（音はピアノ）。歓喜の歌は 4 声の賛美歌版、美しく青きドナウはピアノ版の主題です。
キー音は、ピアノ曲はピアノ、弦楽の曲はヴァイオリン・ヴィオラ・チェロ・コントラバス・弦楽合奏、オルガン曲はパイプオルガン。
交響曲（運命・新世界より）はフルート・オーボエ・クラリネット・ファゴット・ホルン・トランペット・トロンボーン・ティンパニと弦楽で鳴らし、
旋律は「その瞬間に旋律を受け持つ楽器のうち一番強く鳴っている音」を選んでいます。

曲を増やしたときの分（`tools/midi_songs.py` の `AUTO`・`AUTO2`）は、使う区間・弱起・トラックの役割を自動で決めています。
8 小節以上の同じ並びの繰り返しを省き、それでも 2 分を大きく超える曲はフレーズの区切り（4 小節単位）で頭とおしまいを残して中を切ります。
穏やかな曲は 9KEY を 1 譜面だけにしています（7KEY・4KEY は 2 譜面ずつ）。

難易度は「自分で叩く音」を変えています（叩かない音は自動で鳴ります）。
レーン配置はビームサーチで決めていて、音の高さと左右の対応、旋律の上下とレーンの動き、速い縦連の回避、ロングノーツ中のレーン占有を評価します。

譜面は Shift_JIS の標準的な BMS なので、他の BMS プレイヤー（beatoraja など）でもそのまま遊べます。

## オプション

- プレイ: RANDOM / MIRROR / R-RANDOM / S-RANDOM、ゲージ（ASSIST EASY / EASY / NORMAL / HARD / EX-HARD）、ハイスピード（見える時間を表示）、スクロール（BPM に合わせる／一定の速さ）、判定タイミング、オートスクラッチ、選曲画面の BGM、操作の効果音。
- 表示: スキン（楽譜 / LUMEN / CLASSIC）、レーンの横位置、スクラッチの左右、白鍵・黒鍵・スクラッチの幅（px 単位）、レーンの間隔、鍵盤の高さ、LIFT、SUDDEN+、ノーツの太さ、判定表示の高さ、レーンの暗さ、キービーム、FAST/SLOW、キー名表示。
- BMS: 手持ちの BMS / BME / BML をキー音と一緒に読み込み（ファイル選択・フォルダ選択・ドラッグ＆ドロップ）。

プレイヤーは BPM 変化、STOP、ロングノーツ（#LNTYPE 1, #LNOBJ）、スクラッチ、#RANDOM / #IF、#RANK、#TOTAL に対応。PMS（9KEY）も読み込めます。ダブルプレイは未対応です。

## 選曲画面とスキン

- 1 曲 1 行のリストで、行の右に難易度ごとのレベル（B / N / H / A / I）を並べています。列の見出しで難易度を切り替え、数字を押すとその譜面を選びます。
  列の見出しを押すとその難易度のレベル順（低い順）に並び、もう一度押すと高い順になります。その難易度がない曲は後ろです。左の「◯ SONGS」を押すと収録順に戻ります。
  数字の上には譜面のキー数（5K / 7K / 7K+S）を出しています。
- 右上の ALL と KEYS（7 / 5 …）で、そのキー数の譜面だけに絞り込めます。ボタンは読み込んだ譜面にあるキー数だけ出ます。
- 右上の ？（遊び方）で、操作・選曲・判定とスコア・ゲージとクリアの説明を出せます。
- 下の段で RANDOM・ゲージ（押すたびに切り替え）、ハイスピード・SUDDEN+（画面を見ながら調整）を変えられます。
- 横長の広い画面では、左に選んだ譜面の情報（BPM・ノーツ数・TOTAL・判定・長さ・密度グラフ・自己ベスト）と、譜面のプレビューを出します。
- キーボード: `↑ ↓` で曲、`← →` で難易度、`Enter` で演奏、`A` でオート。
- スキンは「設定 → 表示 → スキン」で選べます。
  - 楽譜（標準）: 紙とインクの見た目。BMS の呼び方を使わず、難易度は強弱記号（pp → p → mf → f → ff の順に難しい）、判定は「♢JUST / JUST / GOOD / NEAR / MISS」（プレイ中はどちらも同じインクの JUST と出し、♢JUST のときだけ金の光が文字を一度横切り、上に小さな金のひし形が浮かぶ）、ゲージは「クリア条件」（甘々 / 甘め / 普通 / 辛口 / 激辛）、評価は DJ LEVEL ではなく「正確さ（%）」で出します。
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
- `tools/make_catalog.js` — 選曲画面用の目録 `bms/catalog.json` を作る（起動時はこれだけを読み、譜面の本体は選んだときに読む。`gen_charts.py` の最後に自動で実行）
- `tools/make_bgm.py` — 選曲画面の BGM の音符データ `bms/bgm.json` を作る（ジムノペディ第1番の書き起こしと、鳴らすキー音の割り当て。キー音を作ったあとに実行）

選曲画面の標準の並びは曲名のよみの順です（`pip install pykakasi` でよみを作る。番号は数の順、四季は春・夏・秋・冬の順）。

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
| アイネ・クライネ・ナハトムジーク | [#900](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=900) | Mutopia Project | Public Domain |
| アヴェ・マリア | [#2167](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2167) | Yann Leprince | Public Domain |
| 朝の祈り | [#2032](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2032) | Rem Zolotykh | Public Domain |
| アニトラの踊り | [#281](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=281) | Deborah Lowrey | Public Domain |
| 雨だれの前奏曲 | [#471](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=471) | Magnus Lewis-Smith | Public Domain |
| アラベスク | [#203](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=203) | Bas Wassink | Public Domain |
| アラベスク 第1番 | [#1777](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1777) | Keith OHara | Public Domain |
| アラベスク 第2番 | [#1994](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1994) | Knute Snortum | CC BY-SA 4.0 |
| 家路（新世界より 第2楽章） | [#1793](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1793) | Keith OHara | CC BY-SA 3.0 |
| 勇ましい騎手 | [#655](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=655) | Philippe Hézaine | CC BY-SA 2.5 |
| イタリア協奏曲 第1楽章 | [#1826](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1826) | Boris Dušek and Jay Anderson | CC BY-SA 3.0 |
| 1月「炉端にて」 | [#1171](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1171) | Till Rettig | Public Domain |
| インヴェンション 第1番 | [#40](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=40) | jeff covey | CC BY-SA 3.0 |
| インヴェンション 第4番 | [#67](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=67) | Allen Garvin | Public Domain |
| インヴェンション 第8番 | [#61](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=61) | Allen Garvin | Public Domain |
| インパーティネンス | [#154](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=154) | Bas Wassink | Public Domain |
| ヴァイオリン協奏曲 ニ長調 第1楽章 | [#466](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=466) | Will Oram | Public Domain |
| ヴァイオリン協奏曲 ニ長調 第3楽章 | [#1165](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1165) | Stelios Samelis | Public Domain |
| ヴェネツィアの舟歌 | [#1679](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1679) | Ryan Prince | CC BY 3.0 |
| 失われた小銭への怒り | [#498](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=498) | Magnus Lewis-Smith | Public Domain |
| 美しく青きドナウ | [#519](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=519) | Nikos Kouremenos | CC BY-SA 4.0 |
| 海を越えた握手 | [#609](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=609) | Benjamin Bloomfield | Public Domain |
| 運命 | [#941](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=941) | Stelios Samelis, Johannes Heinecke | Public Domain |
| エオリアン・ハープ | [#489](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=489) | Roland Goretzki | Public Domain |
| エリーゼのために | [#931](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=931) | Stelios Samelis | Public Domain |
| エリート・シンコペーションズ | [#1540](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1540) | Benjamin Bloomfield | Public Domain |
| エル・カピタン | [#600](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=600) | Benjamin Bloomfield | Public Domain |
| 王宮の花火の音楽より「歓喜」 | [#1864](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1864) | Cyprien Lecourt | Public Domain |
| おしゃべり | [#229](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=229) | Bas Wassink | Public Domain |
| 鬼ごっこ | [#365](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=365) | Ying-Chun Liu | CC BY 3.0 |
| オリジナル・ラグズ | [#345](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=345) | Tom Harke | Public Domain |
| オーセの死 | [#247](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=247) | Deborah Lowrey | Public Domain |
| ガヴォット | [#1471](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1471) | Hajo Dezelski | CC BY-SA 3.0 |
| ガヴォット ト長調 | [#151](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=151) | Bas Wassink | Public Domain |
| 革命のエチュード | [#743](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=743) | Roland Goretzki | Public Domain |
| 楽興の時 第3番 | [#1023](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1023) | Claude Chaudron | Public Domain |
| カノン | [#2047](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2047) | Michael Fischer v. Mollard | CC BY 4.0 |
| カプリース第24番 | [#2000](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2000) | Samuel Rummel | CC BY-SA 4.0 |
| 狩 | [#220](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=220) | Bas Wassink | Public Domain |
| 「カルメン」第2幕への間奏曲 | [#649](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=649) | Alex O'S | CC BY-SA 2.5 |
| 歓喜の歌 | [#528](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=528) | Peter Chubb | Public Domain |
| 間奏曲 イ長調 | [#535](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=535) | Aron Fay | Public Domain |
| 乾杯の歌 | [#1215](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1215) | Alberto Corella | Public Domain |
| 木の兵隊の行進 | [#1806](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1806) | Anonymous | Public Domain |
| 清い流れ | [#216](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=216) | Bas Wassink | Public Domain |
| きらきら星変奏曲 | [#2236](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2236) | Jeffrey Olson, ギター二重奏版 | Public Domain |
| グノシエンヌ 第1番 | [#2035](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2035) | Knute Snortum | CC BY-SA 4.0 |
| グノシエンヌ 第2番 | [#2130](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2130) | Frédéric Duperray | CC BY-SA 4.0 |
| グノシエンヌ 第3番 | [#2131](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2131) | Frédéric Duperray | CC BY-SA 4.0 |
| クラリネット五重奏曲 第1楽章 | [#337](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=337) | Maurizio Tomasi | Public Domain |
| グリーンスリーヴス | [#1265](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1265) | Ralf Axel Gehlert | Public Domain |
| クロイツェル・ソナタ 第3楽章 | [#923](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=923) | Stelios Samelis | Public Domain |
| 軍隊行進曲 | [#1545](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1545) | Ph. Raynaud | Public Domain |
| 月光 第1楽章 | [#276](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=276) | Stewart Holmes | CC BY-SA 2.5 |
| 月光 第2楽章 | [#276](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=276) | Stewart Holmes | CC BY-SA 2.5 |
| 月光 第3楽章 | [#276](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=276) | Stewart Holmes | CC BY-SA 2.5 |
| 結婚行進曲 | [#2198](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2198) | Alexander Brock | CC BY-SA 4.0 |
| 弦楽四重奏曲「アメリカ」第1楽章 | [#2211](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2211) | Sébastien Manen | Public Domain |
| 弦楽四重奏曲「五度」第1楽章 | [#386](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=386) | Maurizio Tomasi | Public Domain |
| 弦楽四重奏曲第12番「四重奏断章」 | [#1196](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1196) | Ph. Raynaud | Public Domain |
| 弦楽八重奏曲 第1楽章 | [#612](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=612) | Alexander Klein | CC BY-SA 4.0 |
| 幻想曲 ニ短調 | [#2034](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2034) | Andrés Necochea | Public Domain |
| 幻想即興曲 | [#1693](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1693) | Guy D. Lederfein | Public Domain |
| 子犬のワルツ | [#483](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=483) | Magnus Lewis-Smith | Public Domain |
| 交響曲第3番「英雄」第1楽章 | [#1655](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1655) | Jay Anderson | CC BY-SA 3.0 |
| 交響曲第5番「運命」第2楽章 | [#1437](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1437) | Mutopia Project | (Stelios Samelis (adapted to v2.16 by Johannes Heinecke)) Public Domain |
| 交響曲第7番 第1楽章 | [#891](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=891) | Stelios Samelis | Public Domain |
| 交響曲第7番 第2楽章 | [#595](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=595) | Stelios Samelis | Public Domain |
| 交響曲第25番 第1楽章 | [#1380](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1380) | Stelios Samelis | Public Domain |
| 黒鍵のエチュード | [#926](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=926) | Roland Goretzki | Public Domain |
| 小人の行進 | [#2014](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2014) | Anonymous | Public Domain |
| ゴルトベルク変奏曲 アリア | [#979](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=979) | JD Erickson | CC BY-SA 3.0 |
| コンソレーション 第3番 | [#1647](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1647) | Ryan Prince | CC BY 3.0 |
| コンソレーション 第4番 | [#1650](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1650) | Ryan Prince | CC BY 3.0 |
| サーチライト・ラグ | [#275](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=275) | Chris Sawer | Public Domain |
| 四季「春」第1楽章 | [#301](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=301) | Mutopia Project | CC BY-SA 3.0 |
| 四季「春」第3楽章 | [#301](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=301) | Mutopia Project | CC BY-SA 3.0 |
| 四季「夏」第1楽章 | [#336](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=336) | Mutopia Project | CC BY-SA 3.0 |
| 四季「夏」第3楽章 | [#336](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=336) | Mutopia Project | CC BY-SA 3.0 |
| 四季「秋」第1楽章 | [#350](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=350) | Mutopia Project | CC BY-SA 3.0 |
| 四季「冬」第1楽章 | [#351](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=351) | Mutopia Project | CC BY-SA 3.0 |
| 四季「冬」第2楽章 | [#351](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=351) | Mutopia Project | CC BY-SA 3.0 |
| 四季「冬」第3楽章 | [#351](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=351) | Mutopia Project | CC BY-SA 3.0 |
| ジムノペディ 第1番 | [#37](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=37) | Evin Robertson | Public Domain |
| ジムノペディ 第2番 | [#38](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=38) | Evin Robertson | Public Domain |
| ジムノペディ 第3番 | [#39](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=39) | Evin Robertson | Public Domain |
| 重大な出来事 | [#374](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=374) | Ying-Chun Liu | CC BY 3.0 |
| 自由の鐘 | [#625](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=625) | Benjamin Bloomfield | Public Domain |
| 新世界より 第4楽章 | [#1793](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1793) | Keith OHara | CC BY-SA 3.0 |
| 進歩 | [#215](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=215) | Bas Wassink | Public Domain |
| ジ・イージー・ウィナーズ | [#352](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=352) | Tom Harke | Public Domain |
| ジ・エンターテイナー | [#263](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=263) | Chris Sawer | Public Domain |
| G線上のアリア | [#242](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=242) | jeff covey | CC BY-SA 3.0 |
| スケルツォ ホ短調 | [#1653](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1653) | Andrew C. Norman | Public Domain |
| スティリエンヌ | [#225](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=225) | Bas Wassink | Public Domain |
| 素直な心 | [#202](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=202) | Bas Wassink | Public Domain |
| 星条旗よ永遠なれ | [#626](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=626) | Benjamin Bloomfield | Public Domain |
| せきれい | [#222](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=222) | Bas Wassink | Public Domain |
| 前奏曲 嬰ハ短調「鐘」 | [#2033](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2033) | Petro Kostandy | CC BY-SA 4.0 |
| 前奏曲 第3番 | [#2159](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2159) | Knute Snortum | CC BY-SA 4.0 |
| 前奏曲 第4番 | [#468](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=468) | Magnus Lewis-Smith | Public Domain |
| 前奏曲 第7番 | [#470](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=470) | Magnus Lewis-Smith | Public Domain |
| 前奏曲 第16番 | [#2176](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2176) | Knute Snortum | CC BY-SA 4.0 |
| 前奏曲 第17番 | [#2190](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2190) | Knute Snortum | CC BY-SA 4.0 |
| 前奏曲 第20番 | [#472](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=472) | Magnus Lewis-Smith | Public Domain |
| 前奏曲 第24番 | [#2221](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2221) | Knute Snortum | CC BY-SA 4.0 |
| 前奏曲 ト短調 | [#2001](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2001) | Joram Berger | CC BY-SA 4.0 |
| 前奏曲 ニ長調 | [#1993](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1993) | Abel Cheung | CC BY-SA 4.0 |
| 前奏曲 変ホ長調 | [#1996](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1996) | Abel Cheung | CC BY-SA 4.0 |
| 前奏曲 変ロ長調 | [#1960](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1960) | Abel Cheung | CC BY-SA 4.0 |
| 即興曲 ハ短調 Op.90-1 | [#1192](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1192) | Ph. Raynaud | Public Domain |
| 即興曲 変イ長調 Op.90-4 | [#1552](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1552) | Ph. Raynaud | Public Domain |
| 即興曲 変イ長調 Op.142-2 | [#1195](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1195) | Ph. Raynaud | Public Domain |
| 即興曲 変ト長調 Op.90-3 | [#1193](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1193) | Ph. Raynaud | Public Domain |
| 即興曲 変ホ長調 Op.90-2 | [#1551](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1551) | Ph. Raynaud | Public Domain |
| 即興曲 変ロ長調 Op.142-3 | [#1721](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1721) | Simon Otten | Public Domain |
| ソナタ ト長調 K.455 | [#2104](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2104) | Knute Snortum | CC BY-SA 4.0 |
| ソナタ ニ長調 | [#2088](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2088) | Knute Snortum | CC BY-SA 4.0 |
| ソナタ・ファシーレ 第1楽章 | [#998](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=998) | Alejandro Sierra | CC BY-SA 3.0 |
| ソナタ・ファシーレ 第2楽章 | [#1007](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1007) | Alejandro Sierra | CC BY-SA 3.0 |
| ソナタ・ファシーレ 第3楽章 | [#1027](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1027) | Alejandro Sierra | CC BY-SA 3.0 |
| ソナチネ 第1番 第1楽章 | [#232](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=232) | Bas Wassink | Public Domain |
| ソナチネ 第1番 第1楽章 | [#804](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=804) | Brian D. Rude | Public Domain |
| ソナチネ 第1番 第3楽章 | [#234](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=234) | Bas Wassink | Public Domain |
| ソレース | [#482](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=482) | Magnus Lewis-Smith | Public Domain |
| 楽しき農夫 | [#659](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=659) | Philippe Hézaine | CC BY-SA 2.5 |
| タンブラン | [#487](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=487) | Ludovic Sardain | Public Domain |
| 「調和の霊感」第6番 第1楽章 | [#2048](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2048) | Felix Janda | Public Domain |
| 月の光 | [#1778](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1778) | Keith OHara | Public Domain |
| 「椿姫」前奏曲 | [#1213](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1213) | Alberto Corella | Public Domain |
| テンペスト 第1楽章 | [#1509](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1509) | Stelios Samelis | Public Domain |
| ト調のメヌエット | [#777](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=777) | Stelios Samelis | Public Domain |
| トッカータとフーガ ニ短調 | [#1780](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1780) | Mutopia Project | Public Domain |
| トルコ行進曲 | [#108](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=108) | Rune Zedeler, Chris Sawer | Public Domain |
| トロイメライ | [#504](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=504) | Ying-Chun Liu | Public Domain |
| トロルドハウゲンの婚礼の日 | [#781](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=781) | David Whipple | Public Domain |
| ナポリの踊り | [#896](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=896) | Laurence Sardain | Public Domain |
| 2月「謝肉祭」 | [#1398](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1398) | Till Rettig | Public Domain |
| 熱情 第2楽章 | [#288](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=288) | Andreas Scherer | Public Domain |
| 熱情 第3楽章 | [#937](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=937) | Stelios Samelis | Public Domain |
| ノクターン 第1番 | [#582](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=582) | Benjamin D. Esham | CC BY-SA 2.5 |
| ノクターン 第2番 | [#1590](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1590) | Renato Biolcati Rinaldi | CC BY-SA 3.0 |
| ノクターン 第5番 | [#2137](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2137) | Alex Schreiber | CC BY-SA 4.0 |
| ノクターン 第8番 | [#486](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=486) | Keith OHara | CC BY-SA 3.0 |
| ノクターン 第20番 ホ短調 | [#509](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=509) | Benjamin D. Esham | CC BY-SA 4.0 |
| パイナップル・ラグ | [#1899](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1899) | Coyau | Public Domain |
| 禿山の一夜 | [#1892](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1892) | Robert Clausecker | CC BY 3.0 |
| バラード | [#227](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=227) | Bas Wassink | Public Domain |
| バラード 第1番 | [#1959](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1959) | Javier Ruiz-Alma | CC BY-SA 4.0 |
| ピアノ・ソナタ ト長調 第1楽章 | [#185](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=185) | Bas Wassink | Public Domain |
| ピアノ・ソナタ ト長調 第3楽章 | [#187](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=187) | Bas Wassink | Public Domain |
| ピアノ・ソナタ ハ短調 第1楽章 | [#356](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=356) | Will Oram | Public Domain |
| ピアノ・ソナタ ハ短調 第3楽章 | [#358](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=358) | Will Oram | Public Domain |
| ピアノ・ソナタ 変ホ長調 第3楽章 | [#212](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=212) | Bas Wassink | Public Domain |
| ピアノ・ソナタ第1番 第4楽章 | [#1277](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1277) | Stelios Samelis | Public Domain |
| ピアノ・ソナタ第5番 第3楽章 | [#779](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=779) | Stelios Samelis | Public Domain |
| ピアノ・ソナタ第11番 第1楽章 主題 | [#614](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=614) | Stelios Samelis | Public Domain |
| ピアノ・ソナタ第11番 第2楽章 メヌエット | [#613](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=613) | Stelios Samelis | Public Domain |
| ピアノ・ソナタ第19番 第2楽章 | [#913](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=913) | Stelios Samelis | Public Domain |
| ピアノ・ソナタ第20番 第1楽章 | [#776](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=776) | Stelios Samelis | Public Domain |
| ピアノ・ソナタ第25番 第1楽章 | [#955](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=955) | Stelios Samelis | Public Domain |
| ピアノ・ソナタ第25番 第3楽章 | [#957](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=957) | Stelios Samelis | Public Domain |
| 悲愴 第2楽章 | [#295](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=295) | Chris Sawer | Public Domain |
| 悲愴 第3楽章 | [#296](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=296) | Chris Sawer | Public Domain |
| 羊は安らかに草を食み | [#1794](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1794) | Jeremy Visser | Public Domain |
| 2つのヴァイオリンのための協奏曲 第1楽章 | [#3](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=3) | David Chan | Public Domain |
| ブランデンブルク協奏曲第2番 第1楽章 | [#1680](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1680) | Andy Vaught | Public Domain |
| ブランデンブルク協奏曲第5番 第3楽章 | [#548](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=548) | Joshua Koo | Public Domain |
| 古いフランスの歌 | [#2080](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2080) | David McNamara | Public Domain |
| プレリュード ホ長調 | [#1476](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1476) | Hajo Dezelski | CC BY-SA 3.0 |
| プロムナード | [#475](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=475) | Knute Snortum | CC BY-SA 4.0 |
| 平均律クラヴィーア曲集 第1巻 前奏曲 ハ短調 | [#550](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=550) | Davide Castellone | Public Domain |
| 平均律クラヴィーア曲集 第1巻 前奏曲 ハ長調 | [#5](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=5) | Tobias Erbsland | Public Domain |
| 兵士の行進 | [#650](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=650) | Philippe Hézaine | CC BY-SA 2.5 |
| ベシーナ | [#463](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=463) | Magnus Lewis-Smith | Public Domain |
| 牧歌 | [#218](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=218) | Bas Wassink | Public Domain |
| ホルン協奏曲第4番 第3楽章 | [#1736](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1736) | Jay Anderson | CC BY-SA 3.0 |
| ポロネーズ ト短調 | [#1016](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1016) | Steven McDougall | Public Domain |
| マグネティック・ラグ | [#441](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=441) | Kurt Holtrop | Public Domain |
| 満足 | [#372](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=372) | Ying-Chun Liu | Public Domain |
| 未開人 | [#407](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=407) | Ludovic Sardain | Public Domain |
| ミュゼット ニ長調 | [#79](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=79) | Allen Garvin | Public Domain |
| 無邪気 | [#214](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=214) | Bas Wassink | Public Domain |
| 無伴奏チェロ組曲第1番 プレリュード | [#517](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=517) | Andreas Scherer | Public Domain |
| メイプル・リーフ・ラグ | [#23](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=23) | Chris Sawer | Public Domain |
| 目覚めよと呼ぶ声あり | [#601](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=601) | Bart Golsteijn | CC BY-SA 2.5 |
| メヌエット ト長調 | [#75](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=75) | Allen Garvin | Public Domain |
| メロディー | [#647](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=647) | Philippe Hézaine | CC BY-SA 2.5 |
| やさしい嘆き | [#414](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=414) | Ludovic Sardain | Public Domain |
| やさしい花 | [#221](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=221) | Bas Wassink | Public Domain |
| 山の魔王の宮殿にて | [#1888](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1888) | Coyau | Public Domain |
| 雷鳴と稲妻 | [#610](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=610) | Stan Sanderson | Public Domain |
| 練習曲 嬰ハ短調 | [#1029](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1029) | Guy D. Lederfein | Public Domain |
| ロマンス 第1番 | [#944](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=944) | Stelios Samelis | Public Domain |
| ロマンス 第2番 | [#911](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=911) | Stelios Samelis | Public Domain |
| 別れ | [#223](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=223) | Bas Wassink | Public Domain |
| ワシントン・ポスト | [#1321](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1321) | Renato Biolcati Rinaldi | CC BY-SA 3.0 |
| ワルツ 第10番 | [#511](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=511) | Roland Goretzki | Public Domain |
| ワルツ 第10番 | [#2164](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2164) | John Mamoun | Public Domain |
| ワルツ 第15番 | [#794](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=794) | Brian D. Rude | Public Domain |

CC BY-SA の楽譜を元にした 57 曲（アラベスク 第2番・家路（新世界より 第2楽章）・勇ましい騎手・イタリア協奏曲 第1楽章・インヴェンション 第1番・美しく青きドナウ・ガヴォット・カプリース第24番・「カルメン」第2幕への間奏曲・グノシエンヌ 第1番・グノシエンヌ 第2番・グノシエンヌ 第3番・月光 第1楽章・月光 第2楽章・月光 第3楽章・結婚行進曲・弦楽八重奏曲 第1楽章・交響曲第3番「英雄」第1楽章・ゴルトベルク変奏曲 アリア・四季「春」第1楽章・四季「春」第3楽章・四季「夏」第1楽章・四季「夏」第3楽章・四季「秋」第1楽章・四季「冬」第1楽章・四季「冬」第2楽章・四季「冬」第3楽章・新世界より 第4楽章・G線上のアリア・前奏曲 嬰ハ短調「鐘」・前奏曲 第3番・前奏曲 第16番・前奏曲 第17番・前奏曲 第24番・前奏曲 ト短調・前奏曲 ニ長調・前奏曲 変ホ長調・前奏曲 変ロ長調・ソナタ ト長調 K.455・ソナタ ニ長調・ソナタ・ファシーレ 第1楽章・ソナタ・ファシーレ 第2楽章・ソナタ・ファシーレ 第3楽章・楽しき農夫・ノクターン 第1番・ノクターン 第2番・ノクターン 第5番・ノクターン 第8番・ノクターン 第20番 ホ短調・バラード 第1番・プレリュード ホ長調・プロムナード・兵士の行進・ホルン協奏曲第4番 第3楽章・目覚めよと呼ぶ声あり・メロディー・ワシントン・ポスト）の譜面ファイル（`bms/arabesque2_*` `bms/newworld2_*` `bms/wildrider_*` `bms/italian_*` `bms/invention_*` `bms/danube_*` `bms/gavotte_*` `bms/caprice24_*` `bms/entracte_*` `bms/gnossienne_*` `bms/gnossienne2_*` `bms/gnossienne3_*` `bms/moonlight1_*` `bms/moonlight2_*` `bms/moonlight_*` `bms/wedding_*` `bms/octet_*` `bms/eroica_*` `bms/goldberg_*` `bms/spring_*` `bms/spring3_*` `bms/summer1_*` `bms/summer_*` `bms/autumn_*` `bms/winter_*` `bms/winter2_*` `bms/winter3_*` `bms/newworld_*` `bms/air_*` `bms/rachcsharp_*` `bms/cprelude3_*` `bms/cprelude16_*` `bms/cprelude17_*` `bms/cprelude24_*` `bms/rach235_*` `bms/rach234_*` `bms/rach236_*` `bms/rach232_*` `bms/scarlatti3_*` `bms/scarlatti_*` `bms/k545a_*` `bms/k545b_*` `bms/k545c_*` `bms/merrypeasant_*` `bms/nocturne91_*` `bms/nocturne_*` `bms/field_*` `bms/nocturne272_*` `bms/nocturne721_*` `bms/ballade1_*` `bms/prelude1006_*` `bms/promenade_*` `bms/soldiers_*` `bms/horn4_*` `bms/wachetauf_*` `bms/melodie_*` `bms/washingtonpost_*`）は、元データと同じ CC BY-SA（各曲の版）で配布します。ヴェネツィアの舟歌・鬼ごっこ・カノン・コンソレーション 第3番・コンソレーション 第4番・重大な出来事・禿山の一夜の譜面は CC BY 4.0 です。