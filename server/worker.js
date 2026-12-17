// Klavierstück のテスター評価サーバ (Cloudflare Workers + D1)
// 開発者モード (?dev) で遊ぶテスターが、曲が音楽として聴けるかを nice / ok / garbage のボタンで付ける (押すたびに 1 票)。
//   POST /rate     {tester, name, votes: [{song, chart, rating: 'nice'|'ok'|'garbage', at}]}  (1 回に 50 票まで)
//                  本文は text/plain の JSON (CORS の事前確認を省くため)
//   GET  /summary  {曲 id: {nice, ok, garbage, testers}}  (testers は票を入れた人の数)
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
      if (text.length > 20000) return json({error: 'too large'}, 413);
      let b;
      try { b = JSON.parse(text) } catch (e) { return json({error: 'json'}, 400) }
      const tester = String(b.tester || ''), name = String(b.name || '').slice(0, 40);
      const votes = Array.isArray(b.votes) ? b.votes : [];
      if (!/^[A-Za-z0-9-]{8,64}$/.test(tester) || !votes.length || votes.length > 50) return json({error: 'bad request'}, 400);
      const now = new Date().toISOString();
      const rows = [];
      for (const v of votes) {
        const song = String(v.song || ''), chart = String(v.chart || '').slice(0, 64);
        if (!/^[A-Za-z0-9]{1,40}$/.test(song) || !RVAL.has(v.rating)) return json({error: 'bad vote'}, 400);
        const at = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v.at || '') ? v.at : now;
        rows.push(env.DB.prepare('INSERT INTO votes (tester, name, song, chart, rating, at) VALUES (?, ?, ?, ?, ?, ?)')
          .bind(tester, name, song, chart, v.rating, at));
      }
      await env.DB.batch(rows);
      return json({ok: true, n: rows.length});
    }

    if (url.pathname === '/summary' && req.method === 'GET') {
      const {results} = await env.DB.prepare('SELECT song, rating, COUNT(*) AS n FROM votes GROUP BY song, rating').all();
      const t = await env.DB.prepare('SELECT song, COUNT(DISTINCT tester) AS n FROM votes GROUP BY song').all();
      const out = {};
      for (const r of results) (out[r.song] = out[r.song] || {})[r.rating] = r.n;
      for (const r of t.results) (out[r.song] = out[r.song] || {}).testers = r.n;
      return json(out);
    }

    if (url.pathname === '/export' && req.method === 'GET') {
      if (!env.ADMIN_KEY || url.searchParams.get('key') !== env.ADMIN_KEY) return json({error: 'key'}, 403);
      const {results} = await env.DB.prepare('SELECT tester, name, song, chart, rating, at FROM votes ORDER BY song, at').all();
      const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const csv = 'tester,name,song,chart,rating,at\n' + results.map(r => [r.tester, r.name, r.song, r.chart, r.rating, r.at].map(q).join(',')).join('\n') + '\n';
      return new Response(csv, {headers: {...cors, 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store'}});
    }
    return json({error: 'not found'}, 404);
  },
};
