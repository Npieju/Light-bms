#!/bin/sh
# 公開用 (claude.ai の artifact など): .bms/.bme/.pms は配信できない拡張子があり、ファイル数にも上限があるので、
# 全譜面を 1 つの JSON (bms/charts.json: {ファイル名: 本文}) にまとめ、index.json はその場所だけを指す。
# GitHub Pages では不要 (bms/ をそのまま配信する)。
set -e
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/bms
cp index.html dist/
cp bms/*.wav dist/bms/
python3 - <<'EOF'
import json
from pathlib import Path
names = json.loads(Path('bms/index.json').read_text())
bundle = {n: (Path('bms') / n).read_bytes().decode('cp932') for n in names}
Path('dist/bms/charts.json').write_text(json.dumps(bundle, ensure_ascii=False, separators=(',', ':')))
Path('dist/bms/index.json').write_text(json.dumps({'bundle': 'charts.json'}))
print(len(names), 'charts bundled')
EOF
