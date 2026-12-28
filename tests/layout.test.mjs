// 반응형 배치 검사: 어떤 세로 화면에서도 UI 가 화면 안에 있고 서로 겹치지 않는가 (렌더링 없이 계산만)
import test from 'node:test';
import assert from 'node:assert/strict';
import { V, LAYOUT as L, setView, HUD_H } from '../src/view/layout.js';

// 광고 칸을 뺀 게임 영역. 폭 280(폴드 바깥)~1024(태블릿), 비율 1:1 ~ 1:2.6 을 촘촘히 훑는다
const sizes = [];
for (const w of [280, 320, 360, 375, 393, 412, 430, 600, 768, 800, 884, 1024]) for (let r = 1; r <= 2.6; r += 0.02) sizes.push([w, Math.round(w * r)]);

test('세로 화면을 비율 그대로 꽉 채운다', () => {
  for (const [w, h] of sizes) {
    setView(w, h);
    assert.ok(Math.abs(V.W * V.scale - w) < 0.01 && Math.abs(V.H * V.scale - h) < 0.01, `${w}x${h}`);
    assert.ok(V.W >= 1079.99, `${w}x${h} 폭이 기준보다 좁다`);
  }
});

test('위에서 아래로: HUD, 적 보드, 시계, 내 보드, 손패, 바닥이 겹치지 않는다', () => {
  for (const [w, h] of sizes) {
    setView(w, h);
    const at = `${w}x${h}`, F = 137 * (L.frontScale / 0.9), B = 110 * (L.backScale / 0.725);
    const order = [HUD_H, L.zone.enemy[0] - 10, L.y.enemy.B - B, L.y.enemy.B + B, L.y.enemy.F - F, L.y.enemy.F + F, L.lineY - 40,
      L.lineY + 40, L.y.player.F - F, L.y.player.F + F, L.y.player.B - B, L.y.player.B + B, L.zone.player[1] + 10, L.hand.y - 140 * L.hand.scale];
    order.reduce((a, b, i) => { assert.ok(b >= a - 0.01, `${at}: ${i}번째 ${a.toFixed(0)} > ${b.toFixed(0)}`); return b; });
    assert.ok(L.hand.y + (140 + 18) * L.hand.scale <= (V.compact ? V.H : L.bottomY - 75), `${at}: 손패 아래`);
    assert.ok(L.deck.y + 100 <= V.H, `${at}: 덱 아래`);
    assert.ok(L.battle.barY + 18 < L.battle.roundY - 26 && L.battle.roundY + 26 < L.bottomY - 55, `${at}: 전투 글자`);
  }
});

test('좌우: 카드끼리, 버리기와 손패와 덱이 겹치지 않는다', () => {
  for (const [w, h] of sizes) {
    setView(w, h);
    const at = `${w}x${h}`;
    assert.ok(L.frontX[1] - L.frontX[0] >= 224 * L.frontScale, `${at}: 전열 간격`);
    assert.ok(L.frontX[0] - 112 * L.frontScale >= V.left && L.tray.x >= V.left - 0.01, `${at}: 보드 왼쪽`);
    assert.ok(L.discard.x - L.discard.w / 2 >= V.left && L.deck.x + 60 <= V.right, `${at}: 가장자리`);
    if (V.compact) {
      assert.ok(L.discard.x + L.discard.w / 2 <= L.hand.x - L.hand.w / 2, `${at}: 버리기와 손패`);
      assert.ok(L.hand.x + L.hand.w / 2 <= L.status.x - 230 * L.status.scale, `${at}: 손패와 상태판`);
      assert.ok(L.hand.w >= 600, `${at}: 손패 폭 ${L.hand.w}`);
    }
  }
});

test('선택 창의 내용(기준 화면 y 164~1880)이 화면 안에 들어온다', () => {
  for (const [w, h] of sizes) {
    setView(w, h);
    const o = V.overlay;
    assert.ok(o.y + 164 * o.scale >= 0 && o.y + 1880 * o.scale <= V.H + 0.01, `${w}x${h}`);
  }
});
