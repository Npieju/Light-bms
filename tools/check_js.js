// js/ のモジュールが、構成の決まりを守っているかを調べる。
// 使い方: npm install (初めだけ) → node tools/check_js.js
// 決まり:
//   1. 使う名前は、そのファイルで宣言するか import する (ブラウザの名前を除く)。どこにも宣言のない名前を使わない
//   2. import した名前はすべて使う。export した名前は、どこかのファイルが import する (main.js が呼ぶ init… を含む)
//   3. ファイルのトップレベルには import・export・宣言 (const / let / function) だけを書く。
//      読み込んだときに実行することは init…() に入れて、main.js から呼ぶ (main.js だけは起動の手順を書くファイルなので例外)
//   4. 宣言の初期値で import した名前を使うのは、循環していないファイル (core.js、skins.js、rules.js などデータだけのもの) からだけ
//      (循環しているファイルどうしでは、どちらが先に読まれるかで結果が変わるため)
//   5. ほかのファイルから import した変数に代入しない (変えるのは宣言したファイルの関数で)
//   6. fetch を直接呼ぶのは core.js (読み直しつきの fetchBuffer / fetchJSON) と、評価サーバ (RATE_API・RATE_API_DEFAULT から作る URL) への通信だけ。
//      ゲームのファイル (目録・譜面・キー音・BGM) は fetchBuffer / fetchJSON で読む
//   7. index.html の data-word="キー" (スキンの言葉づかいで差し替える言葉) のキーは、skins.js の VOCAB のどの言葉づかいの t にもある
//      (data-word は言葉の差し替えだけに使う。選択肢の値などには data-v など別の名前を使う)
const espree = require('espree'),
  escope = require('eslint-scope'),
  globals = require('globals');
const fs = require('fs'),
  path = require('path');
const DIR = path.join(__dirname, '..', 'js');
const files = fs
  .readdirSync(DIR)
  .filter(f => f.endsWith('.js'))
  .sort();
const browser = new Set([...Object.keys(globals.browser), ...Object.keys(globals.builtin)]);
const problems = [];
const bad = (f, msg) => problems.push(`${f}: ${msg}`);

const mods = {};
for (const f of files) {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  let ast;
  try {
    ast = espree.parse(src, {ecmaVersion: 2023, sourceType: 'module', loc: true, range: true});
  } catch (e) {
    bad(f, `読めない: ${e.message}`);
    continue;
  }
  const imports = {},
    exports = [];
  for (const n of ast.body) {
    if (n.type == 'ImportDeclaration')
      for (const s of n.specifiers) imports[s.local.name] = path.basename(n.source.value);
    else if (n.type == 'ExportNamedDeclaration' && !n.declaration && !n.source)
      exports.push(...n.specifiers.map(s => s.exported.name));
    else if (n.type == 'FunctionDeclaration' || n.type == 'VariableDeclaration') {
    } else if (f != 'main.js')
      bad(f, `${n.loc.start.line} 行目: トップレベルで実行される文 (${n.type})。init…() に入れる`);
  }
  mods[f] = {ast, imports, exports, scope: escope.analyze(ast, {ecmaVersion: 2023, sourceType: 'module'})};
}

// どのファイルが何を export しているか
const exporter = {};
for (const [f, m] of Object.entries(mods)) for (const n of m.exports) exporter[n] = f;
const importedAnywhere = new Set(Object.values(mods).flatMap(m => Object.keys(m.imports)));

// 循環 (強連結成分) を調べる
const edges = Object.fromEntries(Object.entries(mods).map(([f, m]) => [f, [...new Set(Object.values(m.imports))]]));
const comp = {};
{
  let i = 0,
    c = 0;
  const idx = {},
    low = {},
    st = [],
    on = new Set();
  const visit = v => {
    idx[v] = low[v] = i++;
    st.push(v);
    on.add(v);
    for (const w of edges[v] || []) {
      if (!(w in idx)) {
        visit(w);
        low[v] = Math.min(low[v], low[w]);
      } else if (on.has(w)) low[v] = Math.min(low[v], idx[w]);
    }
    if (low[v] == idx[v]) {
      let w;
      do {
        w = st.pop();
        on.delete(w);
        comp[w] = c;
      } while (w != v);
      c++;
    }
  };
  Object.keys(mods).forEach(f => {
    if (!(f in idx)) visit(f);
  });
}

for (const [f, m] of Object.entries(mods)) {
  const modScope = m.scope.globalScope.childScopes[0];
  // 1. 宣言も import もない名前
  for (const r of modScope.through) {
    const n = r.identifier.name;
    if (!browser.has(n)) bad(f, `${r.identifier.loc.start.line} 行目: 宣言も import もない名前 ${n}`);
  }
  // 2. 使っていない import、どこも import しない export
  for (const v of modScope.variables) {
    if (m.imports[v.name] && v.references.length == 0) bad(f, `使っていない import ${v.name}`);
    // 5. import した名前への代入
    if (m.imports[v.name])
      for (const r of v.references)
        if (r.isWrite()) bad(f, `${r.identifier.loc.start.line} 行目: import した ${v.name} に代入している`);
  }
  for (const n of m.exports) if (!importedAnywhere.has(n)) bad(f, `どこも import しない export ${n}`);
  for (const [n, g] of Object.entries(m.imports)) if (exporter[n] != g) bad(f, `${n} は ${g} から export されていない`);
  // 4. 宣言の初期値 (関数の中は除く) で、同じ循環にあるファイルの名前を使っている
  const walk = (node, cb) => {
    if (!node || typeof node.type != 'string' || /Function/.test(node.type)) return;
    cb(node);
    for (const k in node) {
      const v = node[k];
      if (k == 'parent') continue;
      if (Array.isArray(v)) v.forEach(x => walk(x, cb));
      else if (v && typeof v.type == 'string') walk(v, cb);
    }
  };
  for (const n of m.ast.body)
    if (n.type == 'VariableDeclaration')
      for (const d of n.declarations)
        walk(d.init, x => {
          if (x.type != 'Identifier' || !m.imports[x.name]) return;
          const g = m.imports[x.name];
          if (comp[g] == comp[f])
            bad(f, `${x.loc.start.line} 行目: 宣言の初期値で、循環しているファイル ${g} の ${x.name} を使っている`);
        });
  // 6. fetch を直接呼んでいる
  const walkAll = (node, cb) => {
    if (!node || typeof node.type != 'string') return;
    cb(node);
    for (const k in node) {
      const v = node[k];
      if (Array.isArray(v)) v.forEach(x => walkAll(x, cb));
      else if (v && typeof v.type == 'string') walkAll(v, cb);
    }
  };
  if (f != 'core.js')
    walkAll(m.ast, x => {
      if (x.type != 'CallExpression' || x.callee.type != 'Identifier' || x.callee.name != 'fetch') return;
      let a = x.arguments[0];
      while (a && a.type == 'BinaryExpression') a = a.left;
      if (!(a && a.type == 'Identifier' && ['RATE_API', 'RATE_API_DEFAULT'].includes(a.name)))
        bad(
          f,
          `${x.loc.start.line} 行目: fetch を直接呼んでいる。ゲームのファイルは core.js の fetchBuffer / fetchJSON で読む`,
        );
    });
}

// 7. 差し替える言葉のキー
async function checkWords() {
  const {pathToFileURL} = require('url');
  const {VOCAB} = await import(pathToFileURL(path.join(DIR, 'skins.js')).href);
  const html = fs.readFileSync(path.join(DIR, '..', 'index.html'), 'utf8');
  for (const [, key] of html.matchAll(/data-word="([^"]*)"/g))
    for (const [name, v] of Object.entries(VOCAB))
      if (v.t[key] === undefined) bad('index.html', `data-word="${key}" の言葉が VOCAB.${name}.t にない`);
}

checkWords().then(() => {
  if (problems.length) {
    console.log(problems.join('\n'));
    process.exit(1);
  }
  console.log(`js/ の ${files.length} ファイル: 決まりどおり`);
});
