# 7 Princess Match

9 Kings를 세로형으로 재해석한 로그라이크 카드 오토배틀러. 공주 7명 중 1명을 골라 14일을 버티고 자정 대관식 보스를 이긴다.
v0.8.0부터 **새 UI**(남색 바탕 + 매트한 나무·놋쇠, Jua 글꼴)다. v0.9.0에서 반응형 세로 화면과 상단 광고 칸을 넣었다. 남은 UI 작업은 `docs/TASKS.md`.

## 먼저 읽을 것

- `docs/TASKS.md`: 할 일, 순서, 담당, 수용 기준
- `docs/DECISIONS.md`: 확정된 결정, 열린 결정, 알려진 문제
- `design/reference/battle_v2.png`, `design/reference/cards_and_icons.png`: UI의 기준 그림. 판과 테의 재질은 `theme.js`의 `M`(매트)이 우선한다

## 명령

- `npm run dev`: http://localhost:8080 (`?fast=1` 연출 4배속, `?dummy=1` 더미 아트)
- `npm test`: 규칙 상수, 카드 데이터, 이미지 목록, 숫자 표시, 기록 저장, 런 재현성 (1초 이내)
- `npm run fuzz`: 무작위 조작으로 700런. 로직의 예외와 불변식 위반을 찾는다 (약 4초). 실패하면 `node tests/fuzz.mjs 1 <시드>`로 재현
- `npm run smoke`: 실제 크롬에서 60초 동안 무작위 조작. 콘솔 오류와 멈춤을 찾는다. 배포본은 `npm run smoke -- --root dist`, 화면 저장은 `--shots <폴더>`. 화면 비율은 시드마다 바뀌고 `--size 390x844`로 고정한다
- `npm run build`: `dist/` 생성. Pixi를 CDN 주소로 바꾸고 이미지를 WebP로 줄인다 (약 10MB, 그중 배경음악 약 8MB)
- `npm run app:apk`: 안드로이드 시험용 APK. SDK, 광고 ID, 출시 준비는 `docs/APP.md`

게임 실행, `test`, `fuzz`에는 설치할 패키지가 없다. `smoke`와 이미지 축소에만 `npm install`이 필요하다 (playwright-core, sharp). 설치하지 않고 빌드하면 원본 이미지가 그대로 들어간다. Pixi 8.23.0은 `vendor/`에 있다.
PR과 main 푸시마다 GitHub Actions(`.github/workflows/ci.yml`)가 위 네 가지를 돌린다. 문서만 바꾸면 돌지 않는다.

## 응답과 진행 방식

- 한국어로, 짧게, 핵심과 다음 행동 위주로. 수치와 비교는 표로 쓴다.
- 코드나 기획을 바꾸기 전에 작업 분해표(작업 · 담당 · 모델 · 이유)를 먼저 보여준다. 두세 줄 수정은 바로 한다.
- 모델: Haiku는 정해진 단순 반복, Sonnet은 일반 구현(기본값), Opus는 여러 시스템에 걸친 통합과 원인을 모르는 버그, Fable은 아키텍처 결정과 시스템 전체를 바꾸는 재설계에만. 쓸 수 없는 모델이면 한 단계 낮춰 쓰고 밝힌다.
- 에이전트는 `.claude/agents/`에 6개 있다. **이름 없이 직무명으로 부른다.** 같은 파일을 건드리지 않는 작업만 병렬로 돌린다. 통합, 검수, 최종 확인은 메인 세션이 한다.
- 사용자가 정하지 않은 값은 `[제안]`으로 표시한다. 열린 결정은 혼자 정해서 구현하지 않는다.

## 바꾸면 안 되는 것

- **손패 상한 없음, 모든 수치 상한 없음.** 이 게임 재미의 핵심이다. 예외는 무한 루프를 막는 행동 7회와 30라운드뿐이다.
- `src/logic`은 렌더링과 분리된 순수 코드다. 전투는 시드 고정으로 이벤트 배열을 만들고, `CombatPlayer`가 재생만 한다. UI 작업에서는 `src/logic`과 `src/data`의 수치를 바꾸지 않는다.
- 숫자는 `format()` 하나로 표시한다 (12.3K → 1.23M).
- 이미지 키와 파일명은 고정이다. 저장소에는 PNG 원본을 두고, WebP 변환은 빌드가 `dist/` 안에서만 한다.
- 기존 게임(하스스톤, 매직, 발더스 게이트 3, 듀오링고)은 분위기 참고용이다. 캐릭터, 로고, 프레임을 베끼지 않는다.
- 카드·초상 그림은 사용자가 Gemini 나노바나나로 직접 만들어 `assets/inbox/`에 넣는다. 프롬프트와 제작 리스트는 `docs/ART_LIST.md`, 기준은 `docs/ART_GUIDE.md`.

## 구조

| 경로 | 내용 |
|---|---|
| `src/logic` | `run`(런 상태) · `combat`(전투) · `stats`(스탯·오라) · `enemy`(적 생성, `TUNE`) |
| `src/data` | 카드 49장, 공주, 키워드 16종, 이벤트, 대사 |
| `src/view` | `CardView` `press`(길게 누르기) `BoardView` `HandView` `Hud` `CombatPlayer` `ClockDial` `overlays` `versus`(매치 연출) `spellFocus`(주문 연출) `Tutorial` `SpeechBubble` `fx` `ui` `layout`(반응형 앵커) `matteArt`(프레임·보석·쟁반을 코드로 그림) `theme` `tween` |
| `src/core` | `SceneManager` `rng` `bignum`(`format`) `record`(최고 기록) `heartRule`(시험 규칙) `sfx`(효과음) `bgm`(배경음악) `adSlot`(상단 광고 칸) `ads`(앱의 AdMob 배너) |
| `src/scenes` | Boot, Title, Run(메인 루프, 약 1000줄), End |
| `src/assets` | `AssetLoader`(manifest의 `present` 목록만 로드) · `DummyArt`(없는 이미지를 코드로 생성) · `cardCrop`(카드별 자르는 범위. 그림을 바꾸면 `node scripts/measure-card-crop.mjs`) |
| `assets/` | 게임이 쓰는 이미지, 폰트, 배경음악(`audio/`, 반복 구간은 `tracks.json`) |
| `android/` | Capacitor 안드로이드 프로젝트. 게임 코드는 `app:sync`가 복사한다 |
| `design/` | 디자인 원본과 쓰지 않는 UI 이미지. 게임은 읽지 않는다 (테스트가 `icons/kw_*.svg`만 확인) |
| `tests/` | 단위 테스트, `fuzz.mjs`(로직 퍼징), `browser/monkey.mjs`(브라우저 퍼징) |

**화면은 세로 전용 반응형이다.** 폭 1080 기준으로 21:9부터 3:4(폴드 안쪽 포함)까지 빈틈없이 채운다. 가로 화면은 지원하지 않는다.
- 위치는 `src/view/layout.js`의 `V`(화면 가장자리)와 `LAYOUT`(앵커)에서만 가져온다. 화면에 붙는 값을 숫자로 박지 않는다. x=540이 늘 화면 가운데다.
- 화면 크기가 바뀌면 `main.js`가 `setView()` 뒤에 장면의 `layout()`을 부른다. 새 UI는 `layout()`에서 자리를 잡는다.
- 선택 창(오버레이)은 1080×1920 기준으로 짜고 `fitOverlay()`가 가운데에 맞춘다.
- 상단 배너 광고 칸은 `src/core/adSlot.js`와 `index.html`의 `#ad-top`이다. 캔버스 밖에 있고, 켜고 끄면 게임이 남은 높이로 다시 배치된다.

빌드 도구 없는 ES modules다. `RunScene.js`를 고치기 전에는 전체를 읽는다.

## 완료 기준

1. `npm test`와 `npm run fuzz` 통과. 화면 코드를 바꿨다면 `npm run smoke`도
2. 브라우저에서 바뀐 화면을 직접 본다. 콘솔 오류 0개
3. 버그는 먼저 재현하고 원인을 고친다. 연출로 가리지 않는다
4. 전투 수치를 바꿨다면 공주별 승률을 다시 잰다 (목표 30~45%, 허용 25~50%). 시뮬은 `docs/TASKS.md` 참고
5. 확인하지 못한 것은 보고에 적는다
