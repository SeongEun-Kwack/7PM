#!/usr/bin/env bash
# 웹 배포용 dist/ 생성: Pixi는 jsdelivr 고정 버전, 이미지는 WebP 로 축소, 나머지는 로컬 파일 그대로.
# --app: 앱용 dist-app/ 생성. 인터넷 없이 켜지도록 Pixi 도 로컬 사본을 넣는다.
set -euo pipefail
cd "$(dirname "$0")/.."
out=dist
[ "${1:-}" = "--app" ] && out=dist-app
rm -rf "$out" && mkdir -p "$out/assets"
cp -r src "$out/src"
cp -r assets/fonts "$out/assets/fonts"
cp assets/manifest.json "$out/assets/"
[ -d assets/audio ] && cp -r assets/audio "$out/assets/audio"
[ -d assets/img ] && cp -r assets/img "$out/assets/img"

if [ "$out" = dist-app ]; then
  cp index.html "$out/"
  cp -r vendor "$out/vendor"
else
  # importmap 의 로컬 pixi 경로를 CDN 으로 치환 (작은/큰따옴표 모두)
  pixi_cdn='https://cdn.jsdelivr.net/npm/pixi.js@8.23.0/dist/pixi.min.mjs'
  sed -E "s#([\"'])\./vendor/pixi/pixi\.min\.mjs([\"'])#\1${pixi_cdn}\2#g" index.html > "$out/index.html"
  grep -q 'pixi.js@8.23.0' "$out/index.html"
  if grep -qE "[\"']\./vendor/pixi/" "$out/index.html"; then echo "pixi 경로 치환 실패" >&2; exit 1; fi
fi

# sharp 가 없으면 경고만 (CI 에서는 실패)
node scripts/optimize-images.mjs "$out"

node -e '
const fs = require("fs");
let n = 0, size = 0;
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  const p = d + "/" + e.name;
  if (e.isDirectory()) walk(p); else { n++; size += fs.statSync(p).size; }
} };
const out = process.argv[1];
walk(out);
console.log(`${out} ready: ${n} files, ${(size / 1048576).toFixed(1)} MB`);
' "$out"
