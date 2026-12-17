# テスター評価サーバ

開発者モード（`?dev`）で遊ぶテスターが付けた曲の評価（nice / ok / garbage）を集める、Cloudflare Workers + D1 のサーバです。
無料の範囲で動きます。

## 公開の手順（最初の 1 回）

Cloudflare のアカウントと Node.js が必要です。このフォルダ（`server/`）で:

```sh
npx wrangler login                                   # ブラウザで Cloudflare にログイン
npx wrangler d1 create klavierstueck-ratings         # 出てきた database_id を wrangler.toml に書く
npx wrangler d1 execute klavierstueck-ratings --remote --file schema.sql
npx wrangler secret put ADMIN_KEY                    # 全件の書き出し (/export) 用の合言葉を決めて入力
npx wrangler deploy                                  # https://klavierstueck-ratings.<名前>.workers.dev が出る
```

出てきた URL を `index.html` の `RATE_API_DEFAULT` に書いて公開します（それまでは `?dev&api=URL` で開くと使えます）。

## 使い方

- テスターには `https://npieju.github.io/Light-bms/?dev` を渡します。結果画面・一時停止画面・選曲画面に nice / ok / garbage が出ます。
  名前は設定の「その他」で入れられます（任意）。
- 集計: `python3 tools/ratings.py`（隔離する候補・戻す候補に印）。`--apply` で `tools/fame.json` の隔離を書き換え、フォルダと目録を作り直します。
- 全件: `https://<サーバ>/export?key=<ADMIN_KEY>`（CSV。テスター、名前、曲、譜面、評価、日時）。

## API

| | |
| --- | --- |
| `POST /rate` | `{song, chart, rating: "nice"\|"ok"\|"garbage"\|null, tester, name}`（text/plain の JSON）。同じテスターの同じ曲は上書き、`null` で取り消し |
| `GET /summary` | `{曲 id: {nice, ok, garbage}}` |
| `GET /export?key=…` | 全件の CSV |

受け付けるサイトは `wrangler.toml` の `ORIGINS`。
