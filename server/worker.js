// Klavierstück のテスター評価サーバ (Cloudflare Workers + D1)
// 開発者モード (?dev) で遊ぶテスターが、曲の再生 (演奏) の品質を nice / ok / garbage のボタンで付ける (楽曲そのものではなく再生の評価) (押すたびに 1 票)。
//   POST /rate     {tester, name, votes: [{song, chart, rating: 'nice'|'ok'|'garbage', d: 1|-1, where, at}]}  (1 回に 50 件まで。d=-1 は取り消し)
//                  本文は text/plain の JSON (CORS の事前確認を省くため)。票ごとに受け取った時刻・押した時刻・
//                  接続元の IP と国・ブラウザ・押した画面も記録する
//   GET  /summary  {曲 id: {nice, ok, garbage, testers}}  (表示用の数。testers は票を入れた人の数)
//   GET  /export?key=ADMIN_KEY[&song=曲 id][&since=日時][&format=json]   票の記録 (既定は CSV)
// 曲ごとのプレイ回数 (公開しているサイトで遊ぶと数える。ゲームは選曲画面に出す):
//   POST /play     {song, chart}  スコアが記録されたとき (結果画面まで行ったとき)。その譜面の回数を 1 足すだけ (誰が遊んだかは記録しない: IP もブラウザも残さない)
//   GET  /plays    {譜面のファイル名: {song, n}}
// 受け付けるサイトは ORIGINS (カンマ区切り) だけ。
const RVAL = new Set(['nice', 'ok', 'garbage']);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const okOrigin = !allowed.length || allowed.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': okOrigin && origin ? origin : allowed[0] || '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'content-type',
      'Vary': 'Origin',
    };
    const json = (o, status = 200) => new Response(JSON.stringify(o), {
      status, headers: {...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}});
    if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});

    if (url.pathname === '/rate' && req.method === 'POST') {
      if (!okOrigin) return json({error: 'origin'}, 403);
      const text = await req.text();
      if (text.length > 20000) return json({error: 'too large'}, 413);
      let b;
      try { b = JSON.parse(text) } catch (e) { return json({error: 'json'}, 400) }
      const tester = String(b.tester || ''), name = String(b.name || '').slice(0, 40);
      const votes = Array.isArray(b.votes) ? b.votes : [];
      if (!/^[A-Za-z0-9-]{8,64}$/.test(tester) || !votes.length || votes.length > 50) return json({error: 'bad request'}, 400);
      const now = new Date().toISOString();
      const ip = req.headers.get('CF-Connecting-IP') || '', country = (req.cf && req.cf.country) || '';
      const ua = (req.headers.get('User-Agent') || '').slice(0, 300);
      const rows = [];
      for (const v of votes) {
        const song = String(v.song || ''), chart = String(v.chart || '').slice(0, 64);
        if (!/^[A-Za-z0-9]{1,40}$/.test(song) || !RVAL.has(v.rating)) return json({error: 'bad vote'}, 400);
        const at = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v.at || '') ? v.at : null;
        const place = ['result', 'pause', 'menu'].includes(v.where) ? v.where : null;
        const d = v.d === -1 ? -1 : 1;
        rows.push(env.DB.prepare(
          'INSERT INTO votes (received_at, at, ip, country, ua, tester, name, song, chart, rating, delta, place) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(now, at, ip, country, ua, tester, name, song, chart, v.rating, d, place));
      }
      await env.DB.batch(rows);
      return json({ok: true, n: rows.length});
    }

    if (url.pathname === '/play' && req.method === 'POST') {
      if (!okOrigin) return json({error: 'origin'}, 403);
      const text = await req.text();
      if (text.length > 500) return json({error: 'too large'}, 413);
      let b;
      try { b = JSON.parse(text) } catch (e) { return json({error: 'json'}, 400) }
      const song = String(b.song || ''), chart = String(b.chart || '');
      // 収録曲の譜面のファイル名は <曲 id>_<種類>.bms / .bme / .pms
      if (!/^[A-Za-z0-9]{1,40}$/.test(song) || !new RegExp(`^${song}_[A-Za-z0-9]{1,4}\\.(bms|bme|pms)$`).test(chart))
        return json({error: 'bad request'}, 400);
      await env.DB.prepare('INSERT INTO plays (chart, song, n) VALUES (?, ?, 1) ON CONFLICT (chart) DO UPDATE SET n = n + 1')
        .bind(chart, song).run();
      return json({ok: true});
    }

    if (url.pathname === '/plays' && req.method === 'GET') {
      const {results} = await env.DB.prepare('SELECT chart, song, n FROM plays ORDER BY chart').all();
      return json(Object.fromEntries(results.map(r => [r.chart, {song: r.song, n: r.n}])));
    }

    if (url.pathname === '/summary' && req.method === 'GET') {
      // テスターごとに 票 - 取り消し を数え (0 未満は 0)、それを足す。人数は票が残っているテスターの数
      const per = 'SELECT song, rating, tester, MAX(SUM(delta), 0) AS s FROM votes GROUP BY song, rating, tester';
      const {results} = await env.DB.prepare(`SELECT song, rating, SUM(s) AS n FROM (${per}) GROUP BY song, rating`).all();
      const t = await env.DB.prepare(`SELECT song, COUNT(DISTINCT tester) AS n FROM (${per}) WHERE s > 0 GROUP BY song`).all();
      const out = {};
      for (const r of results) (out[r.song] = out[r.song] || {})[r.rating] = r.n;
      for (const r of t.results) (out[r.song] = out[r.song] || {}).testers = r.n;
      return json(out);
    }

    if (url.pathname === '/export' && req.method === 'GET') {
      if (!env.ADMIN_KEY || url.searchParams.get('key') !== env.ADMIN_KEY) return json({error: 'key'}, 403);
      const cols = ['id', 'received_at', 'at', 'ip', 'country', 'ua', 'tester', 'name', 'song', 'chart', 'rating', 'delta', 'place'];
      const where = [], args = [];
      const song = url.searchParams.get('song'), since = url.searchParams.get('since');
      if (song) { where.push('song = ?'); args.push(song) }
      if (since) { where.push('received_at >= ?'); args.push(since) }
      const {results} = await env.DB.prepare(
        `SELECT ${cols.join(', ')} FROM votes ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY song, received_at, id`
      ).bind(...args).all();
      if (url.searchParams.get('format') === 'json') return json(results);
      const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const csv = cols.join(',') + '\n' + results.map(r => cols.map(c => q(r[c])).join(',')).join('\n') + '\n';
      return new Response(csv, {headers: {...cors, 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store'}});
    }
    return json({error: 'not found'}, 404);
  },
};
