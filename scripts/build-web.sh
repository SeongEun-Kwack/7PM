#!/usr/bin/env bash
# Build dist/ for web or app distribution.
# Usage: scripts/build-web.sh [web|app]   (default: web)
#   web: pixi is loaded from the pinned jsdelivr CDN; vendor/ is not copied.
#   app: vendor/ is copied into dist/ and the local pixi path is kept.
set -euo pipefail

cd "$(dirname "$0")/.."

MODE="${1:-web}"
case "$MODE" in
  web|app) ;;
  *) echo "usage: $0 [web|app]" >&2; exit 1 ;;
esac

LOCAL_PIXI='./vendor/pixi/pixi.min.mjs'
CDN_PIXI='https://cdn.jsdelivr.net/npm/pixi.js@8.23.0/dist/pixi.min.mjs'

rm -rf dist
mkdir -p dist/assets/img

cp index.html dist/
cp -r src dist/src
cp -r assets/fonts dist/assets/fonts
cp assets/manifest.json dist/assets/manifest.json

for sub in cards portraits ui fx; do
  if [ -d "assets/img/$sub" ]; then
    cp -r "assets/img/$sub" "dist/assets/img/$sub"
  fi
done

# Exclude zip archives (e.g. _backup_cards.zip) from the output.
find dist -type f -name '*.zip' -delete

rm -f dist/src/data/schema.md

if [ "$MODE" = "web" ]; then
  sed -i "s|'${LOCAL_PIXI}'|'${CDN_PIXI}'|g" dist/index.html
  if grep -qF "'${LOCAL_PIXI}'" dist/index.html; then
    echo "error: local pixi path was not replaced in dist/index.html" >&2
    exit 1
  fi
  if ! grep -qF "'${CDN_PIXI}'" dist/index.html; then
    echo "error: CDN pixi URL not found in dist/index.html" >&2
    exit 1
  fi
else
  mkdir -p dist/vendor
  cp -r vendor/. dist/vendor/
fi

FILES=$(find dist -type f | wc -l | tr -d ' ')
SIZE=$(du -sh dist | cut -f1)
echo "build ($MODE) complete: dist/ — ${FILES} files, ${SIZE} total"
