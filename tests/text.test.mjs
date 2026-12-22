// 재발 방지: src 아래 .js 의 화면 문자열에 가운뎃점(·)이 남지 않게 한다. 주석(줄 주석·블록 주석·줄 끝 주석)은 검사하지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const DOT = '\u00B7'; // 가운뎃점 ·

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.js')) out.push(p);
  }
  return out;
}

// 줄마다 코드·문자열 부분만 남긴다. 블록 주석(/* */, /** */)과 줄 끝 // 주석은 버리고, 문자열 안의 // 는 살린다.
// 여러 줄 템플릿 리터럴만 줄을 넘어 이어지고, 작은따옴표·큰따옴표 문자열은 줄마다 끊는다.
function codeOnly(lines) {
  let inBlock = false;
  let quote = null;
  return lines.map((line) => {
    let out = '';
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      const n = line[i + 1];
      if (inBlock) {
        if (c === '*' && n === '/') { inBlock = false; i++; }
        continue;
      }
      if (quote) {
        out += c;
        if (c === '\\') { out += n ?? ''; i++; }
        else if (c === quote) quote = null;
        continue;
      }
      if (c === '/' && n === '/') break;
      if (c === '/' && n === '*') { inBlock = true; i++; continue; }
      if (c === "'" || c === '"' || c === '`') quote = c;
      out += c;
    }
    if (quote !== '`') quote = null;
    return out;
  });
}

test('주석 제외 검사기: 주석의 · 는 무시하고 문자열의 · 는 잡는다', () => {
  const code = codeOnly([
    "const a = 'x · y'; // z · w",
    '/** 블록 · 주석 */ const b = `p · q`;',
    '/*', ' * 여러 줄 · 주석', ' */ const e = 1;',
    "const c = 'http://a';   /* · */ const d = '·';",
  ]);
  assert.equal(code[0].includes(DOT), true);
  assert.equal(code[0].includes('w'), false);
  assert.equal(code[1].includes(DOT), true);
  assert.equal(code[2].includes(DOT), false);
  assert.equal(code[3].includes(DOT), false);
  assert.equal(code[4].includes(DOT), false);
  assert.equal(code[5].includes(DOT), true);
  assert.ok(code[5].includes('http://a'));
});

test('src 의 .js 화면 문자열에 가운뎃점(·)이 없다 (주석 제외)', () => {
  const hits = [];
  for (const file of walk(SRC)) {
    const lines = readFileSync(file, 'utf8').split('\n');
    codeOnly(lines).forEach((code, i) => {
      if (code.includes(DOT)) hits.push(`${relative(SRC, file)}:${i + 1}: ${lines[i].trim()}`);
    });
  }
  assert.equal(hits.length, 0, `화면 문자열의 · 를 쉼표(또는 라벨은 콜론)로 바꿀 것:\n${hits.join('\n')}`);
});
