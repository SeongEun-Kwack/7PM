#!/usr/bin/env bash
# 웹 배포용 dist/ 생성: Pixi는 jsdelivr 고정 버전, 나머지는 로컬 파일 그대로.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/assets
cp -r src dist/src
cp -r assets/fonts dist/assets/fonts
cp assets/manifest.json dist/assets/
[ -d assets/img ] && cp -r assets/img dist/assets/img
rm -f dist/src/data/schema.md
sed "s#'./vendor/pixi/pixi.min.mjs'#'https://cdn.jsdelivr.net/npm/pixi.js@8.23.0/dist/pixi.min.mjs'#" index.html > dist/index.html
grep -q 'pixi.js@8.23.0' dist/index.html
echo "dist ready: $(find dist -type f | wc -l) files"
