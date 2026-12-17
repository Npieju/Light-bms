// Klavierstück のテスター評価サーバ (Cloudflare Workers + D1)
// 開発者モード (?dev) で遊ぶテスターが、曲が音楽として聴けるかを nice / ok / garbage で付ける。
//   POST /rate     {song, chart, rating: 'nice'|'ok'|'garbage'|null, tester, name}
//                  同じテスターの同じ曲は上書き。rating が null なら取り消し。本文は text/plain の JSON (CORS の事前確認を省くため)
//   GET  /summary  {曲 id: {nice, ok, garbage}}
//   GET  /export?key=ADMIN_KEY   全件の CSV (tester, name, song, chart, rating, at)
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
      if (text.length > 2000) return json({error: 'too large'}, 413);
      let b;
      try { b = JSON.parse(text) } catch (e) { return json({error: 'json'}, 400) }
      const song = String(b.song || ''), tester = String(b.tester || '');
      const chart = String(b.chart || '').slice(0, 64), name = String(b.name || '').slice(0, 40);
      if (!/^[A-Za-z0-9]{1,40}$/.test(song) || !/^[A-Za-z0-9-]{8,64}$/.test(tester)) return json({error: 'bad id'}, 400);
      if (b.rating === null) {
        await env.DB.prepare('DELETE FROM ratings WHERE tester = ? AND song = ?').bind(tester, song).run();
        return json({ok: true});
      }
      if (!RVAL.has(b.rating)) return json({error: 'bad rating'}, 400);
      await env.DB.prepare(
        `INSERT INTO ratings (tester, song, rating, chart, name, at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (tester, song) DO UPDATE SET rating = excluded.rating, chart = excluded.chart,
           name = excluded.name, at = excluded.at`
      ).bind(tester, song, b.rating, chart, name, new Date().toISOString()).run();
      return json({ok: true});
    }

    if (url.pathname === '/summary' && req.method === 'GET') {
      const {results} = await env.DB.prepare('SELECT song, rating, COUNT(*) AS n FROM ratings GROUP BY song, rating').all();
      const out = {};
      for (const r of results) (out[r.song] = out[r.song] || {})[r.rating] = r.n;
      return json(out);
    }

    if (url.pathname === '/export' && req.method === 'GET') {
      if (!env.ADMIN_KEY || url.searchParams.get('key') !== env.ADMIN_KEY) return json({error: 'key'}, 403);
      const {results} = await env.DB.prepare('SELECT tester, name, song, chart, rating, at FROM ratings ORDER BY song, at').all();
      const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const csv = 'tester,name,song,chart,rating,at\n' + results.map(r => [r.tester, r.name, r.song, r.chart, r.rating, r.at].map(q).join(',')).join('\n') + '\n';
      return new Response(csv, {headers: {...cors, 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store'}});
    }
    return json({error: 'not found'}, 404);
  },
};
