#!/usr/bin/env python3
"""tools/ の Python の道具が、決まりを守っているかを調べる。
使い方: python3 tools/check_py.py   (書き方の検査は ruff check tools)
決まり:
  1. 読み込んだだけでは何もしない: ファイルのトップレベルには import・定数・関数・クラス・説明文だけを書き、
     処理は main() に入れて `if __name__ == '__main__': main()` から呼ぶ (読み込んだだけでファイルを書き換えないように)
  2. 置き場所は paths.py から得る (Path(__file__) からリポジトリの場所を計算しない)
"""
import ast
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent


def main():
    problems = []
    for f in sorted(TOOLS.glob('*.py')):
        tree = ast.parse(f.read_text())
        for n in tree.body:
            ok = isinstance(n, (ast.Import, ast.ImportFrom, ast.FunctionDef, ast.ClassDef, ast.Assign, ast.AnnAssign))
            ok = ok or (isinstance(n, ast.Expr) and isinstance(n.value, ast.Constant))  # 説明文
            ok = ok or (isinstance(n, ast.If) and ast.unparse(n.test) == "__name__ == '__main__'")
            if not ok:
                problems.append(f'{f.name}:{n.lineno}: トップレベルで実行される文 ({ast.unparse(n)[:50]})。main() に入れる')
        if f.name != 'paths.py':
            for x in ast.walk(tree):  # Path(__file__)….parent.parent (tools/ の 1 つ上 = リポジトリ) を探す
                if (isinstance(x, ast.Attribute) and x.attr == 'parent' and isinstance(x.value, ast.Attribute)
                        and x.value.attr == 'parent' and any(isinstance(y, ast.Name) and y.id == '__file__' for y in ast.walk(x))):
                    problems.append(f'{f.name}:{x.lineno}: リポジトリの場所を自分で計算している。paths.py の ROOT を使う')
    if problems:
        print('\n'.join(problems))
        sys.exit(1)
    print(f'tools/ の {len(list(TOOLS.glob("*.py")))} ファイル: 決まりどおり')


if __name__ == '__main__':
    main()
