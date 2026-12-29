# 할 일: 새 UI(v2) 적용

순서대로 진행한다. 같은 묶음 안의 작업은 파일이 겹치지 않아 병렬로 돌릴 수 있다.
모든 작업의 공통 기준: `npm test` 통과, 콘솔 오류 0개, `src/logic`과 `src/data` 수치 변경 없음.

| # | 묶음 | 작업 | 담당 · 모델 | 소유 파일 | 선행 |
|---|---|---|---|---|---|
| 1 | 준비 | `git init`과 첫 커밋, 현재 화면 캡처 | 메인 | 없음 | 없음 |
| 2 | 준비 | 아이콘·보석·프레임을 게임 에셋으로 등록 | junior-art · Sonnet | `assets/img/ui`, `assets/manifest.json`, `AssetLoader.js` | 1 |
| 3 | 준비 | 새 색과 폰트 | junior-art · Sonnet | `theme.js`, `assets/fonts` | 1 |
| 4 | 카드 | 카드 새 프레임, 보석 위치, 키워드 배지 | junior-art · Sonnet | `CardView.js` | 2, 3 |
| 5 | 화면 | 보드 쟁반과 손패 레일 | junior-art · Sonnet | `BoardView.js`, `HandView.js` | 4 |
| 6 | 화면 | HUD, 버리기 버튼, 중앙 띠, 말풍선 자리 | 메인 · Opus | `Hud.js`, `ClockDial.js`, `SpeechBubble.js`, `RunScene.js` | 4 |
| 7 | 화면 | 나머지 화면의 문구를 아이콘으로 | junior-art · Sonnet | `overlays.js`, `Tutorial.js`, `ui.js`, `TitleScene.js`, `EndScene.js` | 5, 6 |
| 8 | 감각 | 카드 연기 동작을 새 크기에 맞춤 | animator · Sonnet | `CombatPlayer.js`, `tween.js` | 5, 6 |
| 9 | 감각 | 효과 색을 배지 색과 통일 | vfx · Sonnet | `fx.js`, `assets/img/fx` | 5, 6 |
| 10 | 감각 | 카드 집기·놓기·합치기 소리 | sound · Sonnet | `sfx.js` | 1 |
| 11 | 검토 | 전체 화면 비평, 지적마다 대안 1개 | sub-director · Opus | 읽기 전용 | 7, 8, 9 |
| 12 | 검토 | 통합 확인, 버전 0.8.0, 빌드 | 메인 | `package.json` | 11 |

## 수용 기준

**2.** 배지 16종(`kw_*`)과 공용 아이콘이 `getTexture()`로 나온다. 작은 화면에서 흐리지 않게 표시 크기의 2배 이상으로 굽는다. 키워드 키는 `keywords.js`와 같다 (치유탑 = `healAura`).

**3.** 시안의 둥근 글꼴은 Jua다. 구글 폰트에서 받아 OFL 라이선스 파일과 함께 넣는다. 받을 수 없으면 사용자에게 파일을 요청하고 Gowun Batang을 유지한다.

**4.** (12-21 완료, 손패 카드) 보석 4개의 위치와 색이 `design/reference/cards_and_icons.png`와 같다. `12.3K`가 보석 밖으로 나가지 않는다. 키워드 3개 이상도 겹치지 않는다. 공격 횟수 ×N 배지가 유지된다.

**5.** 손패 1장, 4장, 12장에서 모두 카드를 집을 수 있다. 놓을 수 있는 칸에 표시가 뜬다. 드래그와 길게 누르기가 이전처럼 동작한다.

**6.** 골드는 금화 아이콘과 숫자만 나온다. 말풍선이 하트와 골드를 가리지 않는다. `3장 더 쓰면 전투`는 카드 ×3 → 검 아이콘으로 바뀐다.

**7.** 아이콘을 처음 본 기록(`localStorage`, 런 상태와 분리)을 두고, 처음 나온 아이콘 위에 이름을 띄운다 (DECISIONS 12-21). 버튼과 보상은 아이콘 + 숫자를 우선 쓴다. 아이콘만으로 뜻이 모호한 곳은 짧은 글자를 남긴다. 튜토리얼에는 아이콘 사전이 들어간다. 타이틀은 `design/reference/title_direction_A.png`를 기준으로 한다.

**8.** 처음 나온 아이콘이 여러 개면 이름을 시간차로 하나씩 띄운다. 간격은 `[제안] 250ms`, 첫날 6개가 이어져도 2초를 넘지 않는다.

**8~9.** 전투 한 판의 길이가 이전보다 10% 넘게 늘지 않는다. `?fast=1`과 ×2/×4 배속에서 어긋나지 않는다.

**12.** 타이틀 → 3일 플레이 → 결과까지 직접 해 본다. 게시는 사용자가 요청할 때만 한다.

## 따로 진행: 카드 그림

| # | 작업 | 담당 |
|---|---|---|
| A1 | 나노바나나로 `honor_02`, `wealth_03`, `wisdom_02` 생성 (`docs/ART_LIST.md`, `docs/ART_GUIDE.md`) | 사용자 |
| A2 | `assets/inbox/`에 들어온 그림 검수, 크롭, `assets/img/` 교체 | senior-art · Opus |
| A3 | 통과하면 나머지 46장과 초상 8장 | 사용자 → senior-art |

그전까지 쓸 임시 그림으로 `design/cards/`에 SVG 14장, `design/characters/`에 공주 8명이 있다. 게임에 임시로 넣을지는 사용자에게 묻는다.

크기: 카드 450×520, 초상 800×900으로 로더가 자동으로 자른다. 원본은 사각형 그대로 넣으면 된다.
**카드 그림을 바꾸면 `node scripts/measure-card-crop.mjs`를 돌린다.** 얼굴과 물체 위치를 다시 재서 `src/assets/cardCrop.js`를 고친다.

## 나중에

- **밸런스 시뮬:** 이 저장소에는 `tests/sim.js`가 없다. 사용자가 가진 예전 `seven-princess-match.zip`에 원본이 있으니, 전투 수치를 바꾸기 전에 요청해서 가져온다. 새로 만들면 AI가 달라 이전 승률과 바로 비교할 수 없다.
- **`scripts/gen-manifest.js`, `docs/RULES.md`** 도 그 zip에만 있다. manifest는 `keys`와 `present`에 `card:<id>` 같은 키를 직접 추가한다. 빠뜨리면 `npm test`가 알려 준다.
