#!/usr/bin/env python3
"""tools/ly/<曲>/ の楽譜 (Mutopia Project の LilyPond ソース) から演奏用の MIDI (tools/midi/<曲>.mid) を作る。
要 LilyPond 2.24 (convert-ly と articulate.ly を使う)。

  - convert-ly で今の LilyPond の書き方に直す (2.24 で使えない古い設定は消す。MIDI には影響しない)
  - \\articulate: スタッカート・テヌート・スラー・装飾音 (トリル・ターン・モルデント)・フェルマータを演奏に変える
  - \\unfoldRepeats: 繰り返し記号を展開する

使い方: python3 tools/render_ly.py [曲id …]   (省略すると全部。曲の楽譜の場所は tools/ly/sources.json)
"""
import argparse
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path


from paths import LY, MIDI

# 曲 → (メインの .ly, 出てくる MIDI のうち使うもの [, 楽譜のフォルダ (別の曲と同じ楽譜の別の楽章のとき)])。tools/ly/sources.json に書く
SOURCES = {k: tuple(v) for k, v in json.loads((LY / 'sources.json').read_text()).items()}


def skip_block(s, i):
    """s[i] は '{' か '<<'。対応する閉じの次の位置を返す"""
    depth, j = 0, i
    while j < len(s):
        if s.startswith('%{', j):
            j = s.index('%}', j) + 2; continue
        if s[j] == '%':
            j = s.find('\n', j); j = len(s) if j < 0 else j; continue
        if s[j] == '"':
            j += 1
            while s[j] != '"':
                j += 2 if s[j] == '\\' else 1
            j += 1; continue
        if s[j] == '{' or s.startswith('<<', j):
            depth += 1; j += 1 if s[j] == '{' else 2; continue
        if s[j] == '}' or s.startswith('>>', j):
            depth -= 1; j += 1 if s[j] == '}' else 2
            if depth == 0:
                return j
            continue
        j += 1
    raise ValueError('括弧が閉じていない')


def patch_scores(s):
    """各 \\score の音楽の前に \\articulate \\unfoldRepeats を入れ、\\midi が無ければ足す"""
    out, pos = [], 0
    for m in re.finditer(r'\\score\s*\{', s):
        if m.start() < pos:
            continue
        end = skip_block(s, m.end() - 1)
        body = s[m.end():end - 1]
        k = 0
        while True:  # 先頭の \header / \layout / \midi は飛ばす
            mm = re.match(r'\s*(%[^\n]*\n\s*)*\\(header|layout|midi)\s*\{', body[k:])
            if not mm:
                break
            k = skip_block(body, k + mm.end() - 1)
        body = body[:k] + ' \\articulate \\unfoldRepeats ' + body[k:]
        if '\\midi' not in body:
            body += '\n  \\midi { }\n'
        out.append(s[pos:m.end()] + body + '}')
        pos = end
    out.append(s[pos:])
    return '\\include "articulate.ly"\n' + ''.join(out)


def fix_old_syntax(t):
    """2.24 で使えなくなった古い書き方を直す (MIDI には関係しない設定は消す)"""
    t = re.sub(r"#\((?:override|revert)-auto-beam-setting\s+'\([^)]*\)[^)\n]*\)", '', t)
    t = '\n'.join(l for l in t.split('\n') if 'auto-beam-setting' not in l and 'obsolete-' not in l)
    t = t.replace('(unfold-repeats ', "(unfold-repeats '() ").replace('\\applyMusic #unfold-repeats', '')
    t = re.sub(r"(?<=[a-z0-9,'>)])-\|", '-!', t)             # 古いスタッカーティッシモ (-- の後の | は小節線)
    t = re.sub(r'\\repeat\s+"(\w+)"', r'\\repeat \1', t)      # \repeat "tremolo" → \repeat tremolo
    t = re.sub(r'\\context\s+Voice\s*=\s*"[^"]*"\s*\n', '\n', t)  # 中身の無い \context Voice = "..." (古い書き方)
    t = re.sub(r'\\context\s+Dynamics\s*=\s*\w+', r'\\new Dynamics', t)
    return t


def render(song):
    main, want, *folder = SOURCES[song]
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        shutil.copytree(LY / (folder[0] if folder else song), d, dirs_exist_ok=True)
        files = [f for f in d.iterdir() if f.suffix in ('.ly', '.ily', '.lyi', '.lyp')]
        for f in files:
            subprocess.run(['convert-ly', '-e', '-d', str(f)], capture_output=True)
        for f in files:
            b = f.read_bytes()
            try:
                t = b.decode('utf-8')
            except UnicodeDecodeError:
                t = b.decode('latin-1')  # 古いソースは Latin-1 のことがある
            t = fix_old_syntax(t)
            f.write_text(t, encoding='utf-8')
        mf = d / main
        mf.write_text(patch_scores(mf.read_text(encoding='utf-8')), encoding='utf-8')
        r = subprocess.run(['lilypond', '-dno-print-pages', '--loglevel=ERROR', main], cwd=d, capture_output=True,
                           text=True)
        src = d / want
        if not src.exists():
            errs = [l for l in r.stderr.split('\n') if 'error' in l][:5]
            raise SystemExit(f'{song}: {want} ができなかった\n' + '\n'.join(errs))
        shutil.copy(src, MIDI / f'{song}.mid')
        print(song, 'ok')


def main():
    ap = argparse.ArgumentParser(description='楽譜 (tools/ly/) から演奏用の MIDI (tools/midi/) を作る')
    ap.add_argument('songs', nargs='*', metavar='曲id', help='作る曲 (省略すると全部)')
    a = ap.parse_args()
    MIDI.mkdir(exist_ok=True)
    for s in a.songs or SOURCES:
        render(s)


if __name__ == '__main__':
    main()
