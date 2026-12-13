#!/bin/sh
# 公開用: .bms/.bme は配信できる拡張子にするため .txt を付けてコピーする
set -e
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/bms
cp index.html dist/
cp bms/*.wav dist/bms/
for f in bms/*.bms bms/*.bme; do cp "$f" "dist/$f.txt"; done
python3 -c "import json;l=json.load(open('bms/index.json'));json.dump([n+'.txt' for n in l],open('dist/bms/index.json','w'))"
