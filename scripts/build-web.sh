#!/usr/bin/env bash
# 웹 배포용 dist/ 생성: Pixi는 jsdelivr 고정 버전, 이미지는 WebP 로 축소, 나머지는 로컬 파일 그대로.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/assets
cp -r src dist/src
cp -r assets/fonts dist/assets/fonts
cp assets/manifest.json dist/assets/
[ -d assets/audio ] && cp -r assets/audio dist/assets/audio
[ -d assets/img ] && cp -r assets/img dist/assets/img

# importmap 의 로컬 pixi 경로를 CDN 으로 치환 (작은/큰따옴표 모두)
pixi_cdn='https://cdn.jsdelivr.net/npm/pixi.js@8.23.0/dist/pixi.min.mjs'
sed -E "s#([\"'])\./vendor/pixi/pixi\.min\.mjs([\"'])#\1${pixi_cdn}\2#g" index.html > dist/index.html
grep -q 'pixi.js@8.23.0' dist/index.html
if grep -qE "[\"']\./vendor/pixi/" dist/index.html; then echo "pixi 경로 치환 실패" >&2; exit 1; fi

# sharp 가 없으면 경고만 (CI 에서는 실패)
node scripts/optimize-images.mjs dist

node -e '
const fs = require("fs");
let n = 0, size = 0;
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  const p = d + "/" + e.name;
  if (e.isDirectory()) walk(p); else { n++; size += fs.statSync(p).size; }
} };
walk("dist");
console.log(`dist ready: ${n} files, ${(size / 1048576).toFixed(1)} MB`);
'
