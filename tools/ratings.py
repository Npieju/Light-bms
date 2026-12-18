#!/usr/bin/env python3
"""テスターによる再生 (演奏) の品質の評価 (server/ に集めた nice / ok / garbage の票。ボタンを押すたびに 1 票) を集計し、隔離する曲を決める。

使い方:
  python3 tools/ratings.py [--api URL]            集計を表示 (隔離の候補に印)
  python3 tools/ratings.py [--api URL] --apply    tools/fame.json の q (隔離) を書き換え、フォルダと目録を作り直す

決め方 (票が MIN_VOTES 以上の曲だけ): garbage が票の半分以上なら隔離する (一度隔離した曲は戻さない)
--api を省くと js/config.js の RATE_API_DEFAULT (ゲームと同じ URL) を使う。
"""
import argparse, json, re, subprocess, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MIN_VOTES = 3


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--api')
    ap.add_argument('--apply', action='store_true')
    a = ap.parse_args()
    # ゲームと同じ設定 (js/config.js) を node で import して読む
    js = "import('./js/config.js').then(m => console.log(m.RATE_API_DEFAULT))"
    api = a.api or subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
    if not api:
        sys.exit('評価のサーバが決まっていません (--api URL か、js/config.js の RATE_API_DEFAULT)')
    req = urllib.request.Request(api.rstrip('/') + '/summary', headers={'User-Agent': 'klavierstueck-ratings/1.0'})
    summary = json.load(urllib.request.urlopen(req, timeout=30))
    fame_p = ROOT / 'tools' / 'fame.json'
    fame = json.loads(fame_p.read_text())
    titles = {}
    for e in json.loads((ROOT / 'data' / 'catalog.json').read_text()):
        titles.setdefault(e['song'], e['H']['title'])
    rows, quar = [], []
    for sid, c in summary.items():
        if sid not in fame:
            continue
        n, o, g, t = c.get('nice', 0), c.get('ok', 0), c.get('garbage', 0), c.get('testers', 0)
        v = n + o + g
        q = bool(fame[sid].get('q'))
        mark = ''
        if v >= MIN_VOTES and g * 2 >= v and not q:
            mark = '→ 隔離'; quar.append(sid)
        rows.append((g / max(1, v), -v, sid, n, o, g, t, q, mark))
    rows.sort(reverse=True)
    print(f'{"曲":24s} {"nice":>4s} {"ok":>4s} {"garbage":>7s} {"人":>3s}  状態')
    for _, _, sid, n, o, g, t, q, mark in rows:
        print(f'{(titles.get(sid) or sid)[:24]:24s} {n:4d} {o:4d} {g:7d} {t:3d}  {"隔離中" if q else ""} {mark}')
    print(f'\n隔離する候補 {len(quar)} 曲 (票が {MIN_VOTES} 以上の曲だけ)')
    if a.apply and quar:
        for sid in quar:
            v = summary[sid]
            fame[sid]['q'] = f"テスターの評価 (nice {v.get('nice', 0)} / ok {v.get('ok', 0)} / garbage {v.get('garbage', 0)})"
        fame_p.write_text(json.dumps(fame, ensure_ascii=False, indent=0))
        # フォルダ (data/folders.json) と目録 (data/catalog.json) を作り直す (譜面は作り直さない)
        subprocess.run([sys.executable, str(ROOT / 'tools' / 'gen_charts.py'), '__none__'], check=True)
        print('tools/fame.json を書き換え、フォルダと目録を作り直しました')


if __name__ == '__main__':
    main()
