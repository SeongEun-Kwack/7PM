// 화면 텍스트에 가운뎃점(·) 재발 방지: 문자열 리터럴에 '·' 를 쓰지 않는다 (구분은 쉼표)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['src/data', 'src/view', 'src/scenes'];
const DOT = '\u00B7'; // 가운뎃점 ·

function jsFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return jsFiles(p);
    return name.endsWith('.js') ? [p] : [];
  });
}

// 주석 줄(//, *, /*로 시작)은 건너뛴다. 줄 끝 주석(` // ...`)도 주석으로 보고 잘라낸다
function codeLines(src) {
  return src.split('\n').flatMap((line, i) => {
    const t = line.trimStart();
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return [];
    const code = line.replace(/\s\/\/\s.*$/, '');
    return code.includes(DOT) ? [{ no: i + 1, text: line.trim() }] : [];
  });
}

test('src/data, src/view, src/scenes: 코드 문자열에 가운뎃점(·) 없음', () => {
  const hits = [];
  for (const d of DIRS) {
    for (const f of jsFiles(join(ROOT, d))) {
      for (const h of codeLines(readFileSync(f, 'utf8'))) {
        hits.push(`${f.slice(ROOT.length + 1)}:${h.no} ${h.text}`);
      }
    }
  }
  assert.deepEqual(hits, [], `가운뎃점 대신 쉼표를 쓰세요:\n${hits.join('\n')}`);
});
