# テスター評価・プレイ回数のサーバ

開発者モード（`?dev`）で遊ぶテスターが付けた、曲の再生（演奏）の品質の評価（nice / ok / garbage のボタン。押すたびに 1 票。楽曲そのものの評価ではない）を集める、Cloudflare Workers + D1 のサーバです。
あわせて、曲ごとのプレイ回数も数えます（公開サイトで遊んでスコアが記録されるたびに 1 足す。誰が遊んだかは記録しない。ゲームは選曲画面に回数を出す）。
無料の範囲で動きます。

公開中: `https://klavierstueck-ratings.npieju.workers.dev`（D1 のデータベース `klavierstueck-ratings`）。ゲームの `js/config.js` の `RATE_API_DEFAULT` に設定済み。

## 公開の手順（最初の 1 回。済み）

Cloudflare のアカウントと Node.js が必要です。このフォルダ（`server/`）で:

```sh
npx wrangler login                                   # ブラウザで Cloudflare にログイン
npx wrangler d1 create klavierstueck-ratings         # 出てきた database_id を wrangler.toml に書く
npx wrangler d1 execute klavierstueck-ratings --remote --file schema.sql
npx wrangler secret put ADMIN_KEY                    # 全件の書き出し (/export) 用の合言葉を決めて入力
npx wrangler deploy                                  # https://klavierstueck-ratings.<名前>.workers.dev が出る
```

出てきた URL を `js/config.js` の `RATE_API_DEFAULT` に書いて公開します（それまでは `?dev&api=URL` で開くと使えます）。

## 使い方

- テスターには `https://npieju.github.io/Light-bms/?dev` を渡します。結果画面・一時停止画面・選曲画面（縦画面では選んだ曲の行の下）に nice / ok / garbage のボタンが出ます。押すたびに 1 票、右クリックかボタンの上で横にフリックすると自分の票を 1 つ取り消します。数字はサーバの集計（30 秒ごとに読み直し）です。
  名前は設定の「その他」で入れられます（任意）。
- 集計: `python3 tools/ratings.py`（隔離する候補に印）。`--apply` で `tools/fame.json` に隔離を書き足し、フォルダと目録を作り直します。
- 記録: `https://klavierstueck-ratings.npieju.workers.dev/export?key=<ADMIN_KEY>`（CSV）。票 1 つごとに、受け取った時刻・押した時刻（テスターの端末の時計）・接続元の IP と国・ブラウザ（User-Agent）・テスターの id と名前・曲・譜面・評価・票か取り消しか（delta が 1 / -1）・押した画面（result / pause / menu）。
  `&song=曲の id` で曲を、`&since=2026-12-01` で日時を絞り、`&format=json` で JSON。
- IP などは個人を特定しうる情報なので、テスターには記録することを伝えておいてください。

## API

| | |
| --- | --- |
| `POST /rate` | `{tester, name, votes: [{song, chart, rating: "nice"\|"ok"\|"garbage", d: 1\|-1, where, at}]}`（text/plain の JSON、1 回に 50 件まで。`d: -1` は取り消し）。サーバ側で受け取った時刻・IP・国・User-Agent を足して記録 |
| `GET /summary` | `{曲 id: {nice, ok, garbage, testers}}`（テスターごとに 票 − 取り消し（0 未満は 0）を足したもの。testers は票が残っている人数） |
| `GET /export?key=…[&song=…][&since=…][&format=json]` | 票の記録（既定は CSV） |
| `POST /play` | `{song, chart}`（text/plain の JSON）。その譜面のプレイ回数を 1 足す。譜面のファイル名は `<曲 id>_<種類>.bms/.bme/.pms` の形だけ受け付ける。IP なども記録しない |
| `GET /plays` | `{譜面のファイル名: {song, n}}`（プレイ回数） |

受け付けるサイトは `wrangler.toml` の `ORIGINS`。

サーバのプログラムを直したら、このフォルダで `npx wrangler deploy`（ログインの代わりに環境変数 `CLOUDFLARE_API_TOKEN` でも可）。
