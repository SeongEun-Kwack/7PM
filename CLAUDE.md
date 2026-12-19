# 7 Princess Match

9 Kings를 세로형으로 재해석한 로그라이크 카드 오토배틀러. 공주 7명 중 1명을 골라 14일을 버티고 자정 대관식 보스를 이긴다.
기준 빌드 v0.7.3 (2026-12-18). 이 저장소의 게임 코드는 아직 **이전 UI**다. 새 UI 적용이 다음 작업이다.

## 먼저 읽을 것

- `docs/TASKS.md`: 할 일, 순서, 담당, 수용 기준
- `docs/DECISIONS.md`: 확정된 결정, 열린 결정, 알려진 문제
- `design/reference/battle_v2.png`, `design/reference/cards_and_icons.png`: 새 UI의 기준 그림

## 명령

- `npm run dev`: http://localhost:8080 (`?fast=1` 연출 4배속, `?dummy=1` 더미 아트)
- `npm test`: 규칙 상수, 카드 데이터, 런 완주와 재현성 (Node 22에서 확인)
- `npm run build`: `dist/` 생성 (Pixi를 CDN 주소로 치환)

설치할 패키지는 없다. Pixi 8.23.0은 `vendor/`에 있다.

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
- 이미지 키와 파일명은 고정이다.
- 기존 게임(하스스톤, 매직, 발더스 게이트 3, 듀오링고)은 분위기 참고용이다. 캐릭터, 로고, 프레임을 베끼지 않는다.
- 카드·초상 그림은 사용자가 Gemini 나노바나나로 직접 만들어 `assets/inbox/`에 넣는다. 프롬프트와 제작 리스트는 `docs/ART_LIST.md`, 기준은 `docs/ART_GUIDE.md`.

## 구조

| 경로 | 내용 |
|---|---|
| `src/logic` | `run`(런 상태) · `combat`(전투) · `stats`(스탯·오라) · `enemy`(적 생성, `TUNE`) |
| `src/data` | 카드 49장, 공주, 키워드 16종, 이벤트, 대사 |
| `src/view` | `CardView` `BoardView` `HandView` `Hud` `CombatPlayer` `ClockDial` `overlays` `Tutorial` `SpeechBubble` `fx` `ui` `theme` `tween` |
| `src/scenes` | Boot, Title, Run(메인 루프, 약 1000줄), End |
| `src/assets` | `AssetLoader`(manifest의 `present` 목록만 로드) · `DummyArt`(없는 이미지를 코드로 생성) |
| `assets/` | 게임이 쓰는 이미지와 폰트 |
| `design/` | 새 디자인 원본. 게임은 아직 쓰지 않는다 |

논리 해상도는 1080×1920 세로, 빌드 도구 없는 ES modules다. `RunScene.js`를 고치기 전에는 전체를 읽는다.

## 완료 기준

1. `npm test` 통과
2. 브라우저에서 바뀐 화면을 직접 본다. 콘솔 오류 0개
3. 버그는 먼저 재현하고 원인을 고친다. 연출로 가리지 않는다
4. 전투 수치를 바꿨다면 공주별 승률을 다시 잰다 (목표 30~45%, 허용 25~50%). 시뮬은 `docs/TASKS.md` 참고
5. 확인하지 못한 것은 보고에 적는다
