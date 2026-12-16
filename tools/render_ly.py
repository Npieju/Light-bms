#!/usr/bin/env python3
"""tools/ly/<曲>/ の楽譜 (Mutopia Project の LilyPond ソース) から演奏用の MIDI (tools/midi/<曲>.mid) を作る。
要 LilyPond 2.24 (convert-ly と articulate.ly を使う)。

  - convert-ly で今の LilyPond の書き方に直す (2.24 で使えない古い設定は消す。MIDI には影響しない)
  - \\articulate: スタッカート・テヌート・スラー・装飾音 (トリル・ターン・モルデント)・フェルマータを演奏に変える
  - \\unfoldRepeats: 繰り返し記号を展開する

使い方: python3 tools/render_ly.py [曲 ...]   (省略すると全部)
"""
import re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
# 曲: (メインの .ly, 出てくる MIDI のうち使うもの [, 楽譜のフォルダ (別の曲と同じ楽譜の別の楽章のとき)])
SRC = {
    'elise': ('fur_Elise_WoO59.ly', 'fur_Elise_WoO59.midi'),
    'menuet': ('anna-magdalena-04.ly', 'anna-magdalena-04.midi'),
    'prelude': ('wtk1-prelude1.ly', 'wtk1-prelude1.midi'),
    'joy': ('ode.ly', 'ode.midi'),
    'canon': ('canon_per_3_violini_e_basso.ly', 'canon_per_3_violini_e_basso.midi'),
    'mountain': ('Dans_l_antre_du_roi_de_la_montagne.ly', 'Dans_l_antre_du_roi_de_la_montagne.midi'),
    'twinkle': ('guitar-duo-complete.ly', 'guitar-duo-complete-13.midi'),
    'turkish': ('KV331_3_RondoAllaTurca.ly', 'KV331_3_RondoAllaTurca.midi'),
    'minute': ('chopin_valse_op64_no1.ly', 'chopin_valse_op64_no1.midi'),
    'fantaisie': ('chopin_fantaisie-impromptu.ly', 'chopin_fantaisie-impromptu.midi'),
    'revolution': ('op-10-12-wfi.ly', 'op-10-12-wfi.midi'),
    'moonlight': ('moonlight3-a4.ly', 'moonlight3-a4.midi'),
    'summer': ('summer-score.ly', 'summer-score-2.midi'),
    'winter': ('winter-score.ly', 'winter-score.midi'),
    'caprice24': ('Caprice_24.ly', 'Caprice_24-12.midi'),
    'toccata': ('ToccataFugue.ly', 'ToccataFugue.midi'),
    'gymnopedie': ('gymnopedie_1.ly', 'gymnopedie_1.midi'),
    'clairdelune': ('debussy_Ste_Bergamesq_Clair.ly', 'debussy_Ste_Bergamesq_Clair.midi'),
    'arabesque': ('debussy_Arabesque_1.ly', 'debussy_Arabesque_1.midi'),
    'nocturne': ('chopin_nocturne_op9_n2.ly', 'chopin_nocturne_op9_n2.midi'),
    'air': ('bach-air-score.ly', 'bach-air-score.midi'),
    'avemaria': ('AveMaria-PianoViolin.ly', 'AveMaria-PianoViolin-1.midi'),
    'moonlight1': ('moonlight1-a4.ly', 'moonlight1-a4.midi'),
    'nachtmusik': ('eine-kleine-nachtmusik-mvt1.ly', 'eine-kleine-nachtmusik-mvt1-5.midi'),
    'invention': ('bach-invention-01.ly', 'bach-invention-01.midi'),
    'entertainer': ('entertainer.ly', 'entertainer-1.midi'),
    'mapleleaf': ('maple.ly', 'maple-1.midi'),
    'danube': ('blue_danube.ly', 'blue_danube.midi'),
    'spring': ('spring-score.ly', 'spring-score.midi'),
    'wedding': ('Sommernachtstraum-wedding-march.ly', 'Sommernachtstraum-wedding-march-1.midi'),
    'fate': ('Symphony5_1.ly', 'Symphony5_1.midi'),
    'newworld': ('Mvt4_conFuoco.ly', 'Mvt4_conFuoco-1.midi'),
    'blackkey': ('chp-10-05-a4.ly', 'chp-10-05-a4-1.midi'),
    'prelude2': ('bwv847a.ly', 'bwv847a.midi'),
    'moonlight2': ('moonlight2-a4.ly', 'moonlight2-a4.midi'),
    'winter2': ('winter-score.ly', 'winter-score-1.midi', 'winter'),
    'winter3': ('winter-score.ly', 'winter-score-2.midi', 'winter'),
    'summer1': ('summer-score.ly', 'summer-score.midi', 'summer'),
    'spring3': ('spring-score.ly', 'spring-score-2.midi', 'spring'),
    'newworld2': ('Mvt2_Largo.ly', 'Mvt2_Largo-1.midi', 'newworld'),
}
# tools/ly/sources.json: 曲を増やすときに足した分 (曲: [メインの .ly, 使う MIDI, フォルダ])
_extra = Path(__file__).resolve().parent / 'ly' / 'sources.json'
if _extra.exists():
    import json
    SRC.update({k: tuple(v) for k, v in json.loads(_extra.read_text()).items()})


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
    main, want, *folder = SRC[song]
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        shutil.copytree(ROOT / 'ly' / (folder[0] if folder else song), d, dirs_exist_ok=True)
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
        shutil.copy(src, ROOT / 'midi' / f'{song}.mid')
        print(song, 'ok')


if __name__ == '__main__':
    (ROOT / 'midi').mkdir(exist_ok=True)
    for s in sys.argv[1:] or SRC:
        render(s)
